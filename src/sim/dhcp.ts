import type {
  Device,
  DhcpRenewResult,
  NetworkInterface,
  NetworkTopology,
} from '../types';
import {
  cloneTopology,
  intToIpv4,
  ipv4ToInt,
  isValidIpv4,
  isValidSubnetMask,
} from './ip';
import {
  discoverL2Endpoints,
  getDeviceById,
  isInterfaceLinkUp,
} from './topology';
import { simulateTraffic } from './traffic';

function getPrimaryInterface(device: Device): NetworkInterface | undefined {
  return device.interfaces.find((i) => i.adminUp) ?? device.interfaces[0];
}

function collectOtherAssignedIps(
  topology: NetworkTopology,
  excludeDeviceId: string,
  excludeInterfaceId: string
): Set<string> {
  const used = new Set<string>();
  for (const d of topology.devices) {
    for (const i of d.interfaces) {
      if (d.id === excludeDeviceId && i.id === excludeInterfaceId) {
        continue;
      }
      if (i.ip && isValidIpv4(i.ip)) {
        used.add(i.ip);
      }
    }
  }
  return used;
}

function computeDeterministicApipaIp(mac: string, usedIps: Set<string>): string {
  const bytes = mac
    .split(/[:-]/)
    .map((part) => Number.parseInt(part, 16))
    .filter((n) => !Number.isNaN(n));

  let hash = 0;
  for (let idx = 0; idx < bytes.length; idx++) {
    hash = (hash * 31 + bytes[idx] + idx) >>> 0;
  }

  // Deterministic octet in 1..254 avoiding .0, .255, and any collision
  const startOctet = (hash % 254) + 1;
  for (let offset = 0; offset < 254; offset++) {
    const octet = ((startOctet - 1 + offset) % 254) + 1;
    const candidate = `169.254.10.${octet}`;
    if (!usedIps.has(candidate)) {
      return candidate;
    }
  }
  return `169.254.10.${startOctet}`;
}

interface DhcpServerCandidate {
  server: Device;
  iface: NetworkInterface;
}

function findReachableDhcpServer(
  topology: NetworkTopology,
  clientDevice: Device,
  clientIface: NetworkInterface
): {
  enabled?: DhcpServerCandidate;
  disabled?: DhcpServerCandidate;
} {
  const l2Endpoints = discoverL2Endpoints(
    topology,
    clientDevice.id,
    clientIface.id
  );

  let disabledCandidate: DhcpServerCandidate | undefined;

  // 1. Check local L2 broadcast domain (respecting switch VLANs).
  for (const ep of l2Endpoints) {
    if (ep.device.id === clientDevice.id) {
      continue;
    }
    if (ep.device.type === 'server' && ep.device.dhcpConfig) {
      if (ep.device.dhcpConfig.enabled) {
        return { enabled: { server: ep.device, iface: ep.iface } };
      }
      if (!disabledCandidate) {
        disabledCandidate = { server: ep.device, iface: ep.iface };
      }
    }
  }

  // 2. Check DHCP relay via a router/firewall on the same L2 segment whose
  //    interface IP matches a link-up server's dhcpConfig.gateway.
  const l2Routers = l2Endpoints.filter(
    (ep) =>
      ep.device.id !== clientDevice.id &&
      (ep.device.type === 'router' || ep.device.type === 'firewall') &&
      ep.iface.ip !== undefined &&
      isValidIpv4(ep.iface.ip)
  );

  for (const gwEp of l2Routers) {
    const relayGwIp = gwEp.iface.ip!;
    for (const candidate of topology.devices) {
      if (
        candidate.type !== 'server' ||
        !candidate.dhcpConfig ||
        candidate.dhcpConfig.gateway !== relayGwIp
      ) {
        continue;
      }
      const srvIface = candidate.interfaces.find(
        (i) =>
          i.ip !== undefined &&
          isValidIpv4(i.ip) &&
          isInterfaceLinkUp(topology, candidate.id, i.id)
      );
      if (!srvIface || !srvIface.ip) {
        continue;
      }
      const reachable = simulateTraffic(
        topology,
        gwEp.device.id,
        srvIface.ip,
        'any'
      );
      if (!reachable.success) {
        continue;
      }
      if (candidate.dhcpConfig.enabled) {
        return { enabled: { server: candidate, iface: srvIface } };
      }
      if (!disabledCandidate) {
        disabledCandidate = { server: candidate, iface: srvIface };
      }
    }
  }

  return disabledCandidate ? { disabled: disabledCandidate } : {};
}

export function simulateDhcpRelease(
  topology: NetworkTopology,
  deviceId: string
): DhcpRenewResult {
  const next = cloneTopology(topology);
  const device = getDeviceById(next, deviceId);
  if (!device) {
    return {
      success: false,
      topology: next,
      errorReason: `Device "${deviceId}" not found`,
    };
  }
  if (device.type === 'switch') {
    return {
      success: false,
      topology: next,
      errorReason: `Layer 2 switch ${device.name} does not support DHCP release`,
    };
  }
  const iface = getPrimaryInterface(device);
  if (!iface) {
    return {
      success: false,
      topology: next,
      errorReason: `No network interface configured on ${device.name}`,
    };
  }

  iface.ip = '';
  iface.subnetMask = '';
  device.gateway = '';
  device.dnsServer = '';
  device.dhcpEnabled = true;

  return {
    success: true,
    topology: next,
    assignedIp: '',
    subnetMask: '',
    gateway: '',
    dnsServer: '',
  };
}

export function simulateDhcpRenew(
  topology: NetworkTopology,
  deviceId: string
): DhcpRenewResult {
  const next = cloneTopology(topology);
  const device = getDeviceById(next, deviceId);
  if (!device) {
    return {
      success: false,
      topology: next,
      errorReason: `Device "${deviceId}" not found`,
    };
  }
  if (device.type === 'switch') {
    return {
      success: false,
      topology: next,
      errorReason: `Layer 2 switch ${device.name} does not support DHCP renew`,
    };
  }
  const iface = getPrimaryInterface(device);
  if (!iface) {
    return {
      success: false,
      topology: next,
      errorReason: `No network interface configured on ${device.name}`,
    };
  }
  if (!isInterfaceLinkUp(next, device.id, iface.id)) {
    return {
      success: false,
      topology: next,
      errorReason: `Media disconnected: interface ${iface.name} on ${device.name} is down`,
    };
  }

  const usedIps = collectOtherAssignedIps(next, device.id, iface.id);
  const { enabled, disabled } = findReachableDhcpServer(next, device, iface);

  if (enabled && enabled.server.dhcpConfig) {
    const cfg = enabled.server.dhcpConfig;
    if (
      isValidIpv4(cfg.poolStart) &&
      isValidIpv4(cfg.poolEnd) &&
      isValidSubnetMask(cfg.subnetMask)
    ) {
      const startInt = ipv4ToInt(cfg.poolStart);
      const endInt = ipv4ToInt(cfg.poolEnd);

      if (startInt <= endInt) {
        for (let ipInt = startInt; ipInt <= endInt; ipInt++) {
          const candidate = intToIpv4(ipInt);
          if (!usedIps.has(candidate)) {
            iface.ip = candidate;
            iface.subnetMask = cfg.subnetMask;
            device.gateway = cfg.gateway;
            device.dnsServer = cfg.dnsServer;
            device.dhcpEnabled = true;

            return {
              success: true,
              topology: next,
              assignedIp: candidate,
              subnetMask: cfg.subnetMask,
              gateway: cfg.gateway,
              dnsServer: cfg.dnsServer,
              dhcpServerName: enabled.server.name,
              ...(enabled.iface.ip ? { dhcpServerIp: enabled.iface.ip } : {}),
            };
          }
        }
      }

      // Pool exhausted -> APIPA fallback
      const apipaIp = computeDeterministicApipaIp(iface.mac, usedIps);
      iface.ip = apipaIp;
      iface.subnetMask = '255.255.0.0';
      device.gateway = '';
      device.dnsServer = '';
      device.dhcpEnabled = true;

      return {
        success: false,
        topology: next,
        assignedIp: apipaIp,
        subnetMask: '255.255.0.0',
        apipaFallback: true,
        errorReason: `DHCP pool exhausted on ${enabled.server.name} (${cfg.poolStart}-${cfg.poolEnd}); fell back to APIPA ${apipaIp}`,
      };
    }
  }

  // No enabled DHCP server reachable -> APIPA fallback
  const apipaIp = computeDeterministicApipaIp(iface.mac, usedIps);
  iface.ip = apipaIp;
  iface.subnetMask = '255.255.0.0';
  device.gateway = '';
  device.dnsServer = '';
  device.dhcpEnabled = true;

  const errorReason = disabled
    ? `DHCP server ${disabled.server.name}${disabled.iface.ip ? ` (${disabled.iface.ip})` : ''} is disabled; assigned APIPA ${apipaIp}`
    : `Unable to contact a DHCP server; assigned APIPA ${apipaIp}`;

  return {
    success: false,
    topology: next,
    assignedIp: apipaIp,
    subnetMask: '255.255.0.0',
    apipaFallback: true,
    errorReason,
  };
}
