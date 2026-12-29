import type {
  ArpEntry,
  Device,
  IpConflict,
  NetworkInterface,
  NetworkLink,
  NetworkTopology,
} from '../types';
import { ipv4ToInt, isSameSubnet, isValidIpv4, isValidSubnetMask } from './ip';

export interface LinkPeer {
  device: Device;
  iface: NetworkInterface;
  link: NetworkLink;
}

export interface L2Endpoint {
  device: Device;
  iface: NetworkInterface;
  /** Physical device IDs traversed from the starting device (inclusive) to this endpoint (inclusive). */
  pathDeviceIds: string[];
}

export function getDeviceById(
  topology: NetworkTopology,
  deviceId: string
): Device | undefined {
  return topology.devices.find((d) => d.id === deviceId);
}

export function getInterfaceById(
  device: Device,
  interfaceId: string
): NetworkInterface | undefined {
  return device.interfaces.find((i) => i.id === interfaceId);
}

export function getUpLinkPeers(
  topology: NetworkTopology,
  deviceId: string,
  interfaceId: string
): LinkPeer[] {
  const device = getDeviceById(topology, deviceId);
  if (!device) {
    return [];
  }
  const iface = getInterfaceById(device, interfaceId);
  if (!iface || !iface.adminUp) {
    return [];
  }

  const peers: LinkPeer[] = [];
  for (const link of topology.links) {
    if (!link.up) {
      continue;
    }
    let peerDeviceId: string | undefined;
    let peerInterfaceId: string | undefined;

    if (link.fromDeviceId === deviceId && link.fromInterfaceId === interfaceId) {
      peerDeviceId = link.toDeviceId;
      peerInterfaceId = link.toInterfaceId;
    } else if (
      link.toDeviceId === deviceId &&
      link.toInterfaceId === interfaceId
    ) {
      peerDeviceId = link.fromDeviceId;
      peerInterfaceId = link.fromInterfaceId;
    } else {
      continue;
    }

    const peerDevice = getDeviceById(topology, peerDeviceId);
    if (!peerDevice) {
      continue;
    }
    const peerIface = getInterfaceById(peerDevice, peerInterfaceId);
    if (!peerIface || !peerIface.adminUp) {
      continue;
    }

    peers.push({ device: peerDevice, iface: peerIface, link });
  }
  return peers;
}

export function isInterfaceLinkUp(
  topology: NetworkTopology,
  deviceId: string,
  interfaceId: string
): boolean {
  return getUpLinkPeers(topology, deviceId, interfaceId).length > 0;
}

function portKey(deviceId: string, interfaceId: string): string {
  return `${deviceId}::${interfaceId}`;
}

function switchVlanKey(switchId: string, vlan: number): string {
  return `${switchId}::${vlan}`;
}

function getPortVlan(iface: NetworkInterface): number {
  return iface.vlan ?? 1;
}

/**
 * BFS across an L2 broadcast domain starting from (startDeviceId, startInterfaceId).
 * Bridges through `switch` devices ONLY across adminUp interfaces on the same VLAN
 * (defaulting to VLAN 1 when `vlan` is omitted) and up links.
 * Does NOT bridge across non-switch devices (pc, server, router, firewall).
 * Returns all reachable non-switch endpoints (including the starting endpoint if it is non-switch).
 */
export function discoverL2Endpoints(
  topology: NetworkTopology,
  startDeviceId: string,
  startInterfaceId: string
): L2Endpoint[] {
  const startDevice = getDeviceById(topology, startDeviceId);
  if (!startDevice) {
    return [];
  }
  const startIface = getInterfaceById(startDevice, startInterfaceId);
  if (!startIface || !isInterfaceLinkUp(topology, startDeviceId, startInterfaceId)) {
    return [];
  }

  const endpoints: L2Endpoint[] = [];
  const visitedPorts = new Set<string>();
  const visitedSwitchVlans = new Set<string>();

  interface QueueItem {
    device: Device;
    iface: NetworkInterface;
    pathDeviceIds: string[];
  }

  const queue: QueueItem[] = [
    {
      device: startDevice,
      iface: startIface,
      pathDeviceIds: [startDevice.id],
    },
  ];
  visitedPorts.add(portKey(startDevice.id, startIface.id));

  if (startDevice.type !== 'switch') {
    endpoints.push({
      device: startDevice,
      iface: startIface,
      pathDeviceIds: [startDevice.id],
    });
  } else {
    const startVlan = getPortVlan(startIface);
    visitedSwitchVlans.add(switchVlanKey(startDevice.id, startVlan));
    for (const swIface of startDevice.interfaces) {
      if (!swIface.adminUp || getPortVlan(swIface) !== startVlan) {
        continue;
      }
      const key = portKey(startDevice.id, swIface.id);
      if (!visitedPorts.has(key)) {
        visitedPorts.add(key);
        queue.push({
          device: startDevice,
          iface: swIface,
          pathDeviceIds: [startDevice.id],
        });
      }
    }
  }

  while (queue.length > 0) {
    const current = queue.shift()!;
    const peers = getUpLinkPeers(topology, current.device.id, current.iface.id);

    for (const peer of peers) {
      const key = portKey(peer.device.id, peer.iface.id);
      if (visitedPorts.has(key)) {
        continue;
      }
      visitedPorts.add(key);

      const nextPath =
        current.pathDeviceIds[current.pathDeviceIds.length - 1] ===
        peer.device.id
          ? current.pathDeviceIds
          : [...current.pathDeviceIds, peer.device.id];

      if (peer.device.type === 'switch') {
        const ingressVlan = getPortVlan(peer.iface);
        const svKey = switchVlanKey(peer.device.id, ingressVlan);
        if (!visitedSwitchVlans.has(svKey)) {
          visitedSwitchVlans.add(svKey);
          for (const swIface of peer.device.interfaces) {
            if (!swIface.adminUp || getPortVlan(swIface) !== ingressVlan) {
              continue;
            }
            const swKey = portKey(peer.device.id, swIface.id);
            if (!visitedPorts.has(swKey)) {
              visitedPorts.add(swKey);
              queue.push({
                device: peer.device,
                iface: swIface,
                pathDeviceIds: nextPath,
              });
            }
          }
        }
      } else {
        endpoints.push({
          device: peer.device,
          iface: peer.iface,
          pathDeviceIds: nextPath,
        });
      }
    }
  }

  return endpoints;
}

export function detectIpConflicts(topology: NetworkTopology): IpConflict[] {
  const visitedEndpoints = new Set<string>();
  const conflicts: IpConflict[] = [];

  for (const device of topology.devices) {
    if (device.type === 'switch') {
      continue;
    }
    for (const iface of device.interfaces) {
      const key = portKey(device.id, iface.id);
      if (visitedEndpoints.has(key)) {
        continue;
      }
      if (!isInterfaceLinkUp(topology, device.id, iface.id)) {
        continue;
      }

      const domainEndpoints = discoverL2Endpoints(topology, device.id, iface.id);
      const byIp = new Map<string, Map<string, string>>();

      for (const ep of domainEndpoints) {
        visitedEndpoints.add(portKey(ep.device.id, ep.iface.id));
        if (ep.iface.ip && isValidIpv4(ep.iface.ip)) {
          let devMap = byIp.get(ep.iface.ip);
          if (!devMap) {
            devMap = new Map<string, string>();
            byIp.set(ep.iface.ip, devMap);
          }
          devMap.set(ep.device.id, ep.device.name);
        }
      }

      for (const [ip, devMap] of byIp.entries()) {
        if (devMap.size > 1) {
          conflicts.push({
            ip,
            deviceIds: Array.from(devMap.keys()),
            deviceNames: Array.from(devMap.values()),
          });
        }
      }
    }
  }

  conflicts.sort((a, b) => ipv4ToInt(a.ip) - ipv4ToInt(b.ip));
  return conflicts;
}

export function simulateArpTable(
  topology: NetworkTopology,
  sourceDeviceId: string
): ArpEntry[] {
  const sourceDevice = getDeviceById(topology, sourceDeviceId);
  if (!sourceDevice || sourceDevice.type === 'switch') {
    return [];
  }

  const conflicts = detectIpConflicts(topology);
  const entryMap = new Map<string, ArpEntry>();

  for (const srcIface of sourceDevice.interfaces) {
    if (
      !srcIface.ip ||
      !srcIface.subnetMask ||
      !isValidIpv4(srcIface.ip) ||
      !isValidSubnetMask(srcIface.subnetMask) ||
      !isInterfaceLinkUp(topology, sourceDevice.id, srcIface.id)
    ) {
      continue;
    }

    const endpoints = discoverL2Endpoints(topology, sourceDevice.id, srcIface.id);
    for (const ep of endpoints) {
      if (ep.device.id === sourceDevice.id && ep.iface.id === srcIface.id) {
        continue;
      }
      const peerIp = ep.iface.ip;
      if (!peerIp || !isValidIpv4(peerIp)) {
        continue;
      }
      const inLocalSubnet =
        peerIp === srcIface.ip ||
        isSameSubnet(srcIface.ip, peerIp, srcIface.subnetMask);
      if (!inLocalSubnet) {
        continue;
      }

      const isConflict = conflicts.some(
        (c) => c.ip === peerIp && c.deviceIds.includes(ep.device.id)
      );

      const dedupKey = `${peerIp}::${ep.iface.mac}`;
      const existing = entryMap.get(dedupKey);
      if (!existing) {
        const entry: ArpEntry = {
          ip: peerIp,
          mac: ep.iface.mac,
          type: 'dynamic',
          deviceName: ep.device.name,
        };
        if (isConflict) {
          entry.conflict = true;
        }
        entryMap.set(dedupKey, entry);
      } else if (isConflict) {
        existing.conflict = true;
      }
    }
  }

  const entries = Array.from(entryMap.values());
  entries.sort((a, b) => {
    const diff = ipv4ToInt(a.ip) - ipv4ToInt(b.ip);
    if (diff !== 0) {
      return diff;
    }
    return a.mac.localeCompare(b.mac);
  });
  return entries;
}
