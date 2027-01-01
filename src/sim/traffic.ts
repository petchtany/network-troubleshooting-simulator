import type {
  Device,
  DnsLookupResult,
  FirewallRule,
  IpConflict,
  NetworkInterface,
  NetworkTopology,
  PingResult,
  StaticRoute,
  TracertHop,
  TracertResult,
  TrafficCheckResult,
  TrafficProtocol,
} from '../types';
import {
  intToIpv4,
  ipv4ToInt,
  isSameSubnet,
  isValidIpv4,
  isValidSubnetMask,
  maskToCidr,
  matchesIpOrCidr,
} from './ip';
import {
  detectIpConflicts,
  discoverL2Endpoints,
  getDeviceById,
  isInterfaceLinkUp,
  type L2Endpoint,
} from './topology';

const MAX_L3_HOPS = 15;

interface L3HopRecord {
  deviceId: string;
  deviceName: string;
  ip: string;
}

interface InternalTraceResult extends TrafficCheckResult {
  l3Hops: L3HopRecord[];
  reachedDestinationDeviceId?: string;
}

function isL3Forwarder(device: Device): boolean {
  return device.type === 'router' || device.type === 'firewall';
}

function isLoopbackIp(ip: string): boolean {
  return isValidIpv4(ip) && ip.startsWith('127.');
}

function appendPath(base: string[], addition: string[]): string[] {
  if (addition.length === 0) {
    return base;
  }
  const result = [...base];
  for (const id of addition) {
    if (result[result.length - 1] !== id) {
      result.push(id);
    }
  }
  return result;
}

function findConflictForDeviceIp(
  conflicts: IpConflict[],
  deviceId: string,
  ip: string
): IpConflict | undefined {
  return conflicts.find(
    (c) => c.ip === ip && c.deviceIds.includes(deviceId)
  );
}

interface FirewallEvaluation {
  allowed: boolean;
  blockedRuleId?: string;
  reason?: string;
}

function evaluateFirewall(
  firewall: Device,
  protocol: TrafficProtocol,
  sourceIp: string,
  destIp: string
): FirewallEvaluation {
  const rules: FirewallRule[] = firewall.firewallRules ?? [];
  for (const rule of rules) {
    if (!rule.enabled) {
      continue;
    }
    const protoMatches =
      rule.protocol === 'any' || rule.protocol === protocol;
    if (!protoMatches) {
      continue;
    }
    if (
      matchesIpOrCidr(sourceIp, rule.source) &&
      matchesIpOrCidr(destIp, rule.destination)
    ) {
      if (rule.action === 'allow') {
        return { allowed: true };
      }
      const desc = rule.description ? ` (${rule.description})` : '';
      return {
        allowed: false,
        blockedRuleId: rule.id,
        reason: `Blocked by firewall ${firewall.name} rule ${rule.id}${desc}`,
      };
    }
  }

  const defaultAction = firewall.firewallDefaultAction ?? 'allow';
  if (defaultAction === 'deny') {
    return {
      allowed: false,
      reason: `Blocked by firewall ${firewall.name} (default deny policy)`,
    };
  }
  return { allowed: true };
}

interface SourceSelection {
  iface?: NetworkInterface;
  errorReason?: string;
}

function selectSourceInterface(
  topology: NetworkTopology,
  sourceDevice: Device,
  destIp: string
): SourceSelection {
  if (sourceDevice.interfaces.length === 0) {
    return {
      errorReason: `No network interface configured on ${sourceDevice.name}`,
    };
  }

  const upValidIfaces: NetworkInterface[] = [];
  let hasAdminUp = false;
  let hasLinkUp = false;

  for (const iface of sourceDevice.interfaces) {
    if (iface.adminUp) {
      hasAdminUp = true;
    }
    if (!isInterfaceLinkUp(topology, sourceDevice.id, iface.id)) {
      continue;
    }
    hasLinkUp = true;
    if (
      iface.ip &&
      iface.subnetMask &&
      isValidIpv4(iface.ip) &&
      isValidSubnetMask(iface.subnetMask)
    ) {
      upValidIfaces.push(iface);
    }
  }

  if (upValidIfaces.length === 0) {
    if (!hasAdminUp) {
      return {
        errorReason: `Media disconnected: interface on ${sourceDevice.name} is administratively down`,
      };
    }
    if (!hasLinkUp) {
      return {
        errorReason: `Media disconnected: link or peer port is down on ${sourceDevice.name}`,
      };
    }
    return {
      errorReason: `Invalid IPv4 address or subnet mask configured on ${sourceDevice.name}`,
    };
  }

  // Prefer an interface owning destIp directly.
  const exactMatch = upValidIfaces.find((i) => i.ip === destIp);
  if (exactMatch) {
    return { iface: exactMatch };
  }

  // Prefer an interface on the same subnet as destIp.
  const sameSubnetMatch = upValidIfaces.find((i) =>
    isSameSubnet(i.ip!, destIp, i.subnetMask!)
  );
  if (sameSubnetMatch) {
    return { iface: sameSubnetMatch };
  }

  // Prefer an interface on the same subnet as the configured default gateway.
  if (sourceDevice.gateway && isValidIpv4(sourceDevice.gateway)) {
    const gwSubnetMatch = upValidIfaces.find((i) =>
      isSameSubnet(i.ip!, sourceDevice.gateway!, i.subnetMask!)
    );
    if (gwSubnetMatch) {
      return { iface: gwSubnetMatch };
    }
  }

  return { iface: upValidIfaces[0] };
}

/**
 * Checks whether a destination on the same L2 segment as `sourceIp` can reply back to `sourceIp`.
 */
function canSameSubnetDestinationReply(
  topology: NetworkTopology,
  destEp: L2Endpoint,
  sourceIp: string,
  l2Endpoints: L2Endpoint[]
): { ok: boolean; errorReason?: string } {
  const destIp = destEp.iface.ip;
  const destMask = destEp.iface.subnetMask;
  if (!destIp || !destMask || !isValidIpv4(destIp) || !isValidSubnetMask(destMask)) {
    return {
      ok: false,
      errorReason: `Destination ${destEp.device.name} has an invalid IPv4 address or subnet mask`,
    };
  }

  if (isSameSubnet(destIp, sourceIp, destMask)) {
    return { ok: true };
  }

  // Destination considers sourceIp remote: it must have a valid reachable L3 gateway on this segment.
  const gw = destEp.device.gateway;
  if (!gw || !isValidIpv4(gw) || !isSameSubnet(destIp, gw, destMask)) {
    return {
      ok: false,
      errorReason: `Return path failed: ${destEp.device.name} (${destIp}/${maskToCidr(destMask)}) cannot reach ${sourceIp} (subnet mask mismatch)`,
    };
  }

  const gwEp = l2Endpoints.find(
    (ep) =>
      ep.iface.ip === gw &&
      isL3Forwarder(ep.device) &&
      ep.iface.subnetMask !== undefined &&
      isValidSubnetMask(ep.iface.subnetMask) &&
      isSameSubnet(gw, sourceIp, ep.iface.subnetMask) &&
      isInterfaceLinkUp(topology, ep.device.id, ep.iface.id)
  );
  if (!gwEp) {
    return {
      ok: false,
      errorReason: `Return path failed: ${destEp.device.name} gateway ${gw} cannot route back to ${sourceIp}`,
    };
  }

  return { ok: true };
}

/**
 * Checks whether a destination reached via a last-hop router/firewall interface can reply back.
 */
function canRemoteDestinationReply(
  destEp: L2Endpoint,
  lastHopRouterIface: NetworkInterface,
  l2Endpoints: L2Endpoint[]
): { ok: boolean; errorReason?: string } {
  const destIp = destEp.iface.ip;
  const destMask = destEp.iface.subnetMask;
  const routerIp = lastHopRouterIface.ip!;

  if (!destIp || !destMask || !isValidIpv4(destIp) || !isValidSubnetMask(destMask)) {
    return {
      ok: false,
      errorReason: `Destination ${destEp.device.name} has an invalid IPv4 address or subnet mask`,
    };
  }

  const sameAsRouter = isSameSubnet(destIp, routerIp, destMask);

  // If destination explicitly specifies a gateway, validate it.
  if (destEp.device.gateway !== undefined && destEp.device.gateway.trim() !== '') {
    const gw = destEp.device.gateway.trim();
    if (!isValidIpv4(gw)) {
      return {
        ok: false,
        errorReason: `Return path failed: ${destEp.device.name} has an invalid default gateway (${gw})`,
      };
    }
    if (!isSameSubnet(destIp, gw, destMask)) {
      return {
        ok: false,
        errorReason: `Return path failed: ${destEp.device.name} default gateway ${gw} is outside its subnet ${destIp}/${maskToCidr(destMask)}`,
      };
    }
    if (gw === routerIp) {
      return { ok: true };
    }
    const altRouter = l2Endpoints.find(
      (ep) => ep.iface.ip === gw && isL3Forwarder(ep.device)
    );
    if (altRouter) {
      return { ok: true };
    }
    return {
      ok: false,
      errorReason: `Return path failed: ${destEp.device.name} default gateway ${gw} is unreachable`,
    };
  }

  // No explicit gateway configured (e.g., router/firewall or default-less server on the router's subnet).
  if (sameAsRouter) {
    return { ok: true };
  }

  return {
    ok: false,
    errorReason: `Return path failed: ${destEp.device.name} (${destIp}/${maskToCidr(destMask)}) cannot reach router ${routerIp}`,
  };
}

interface NextL3Step {
  outIface: NetworkInterface;
  nextDevice: Device;
  nextIngressIface: NetworkInterface;
  l2Path: string[];
}

function getAdjacentL3Neighbors(
  topology: NetworkTopology,
  curDevice: Device
): NextL3Step[] {
  const neighbors: NextL3Step[] = [];
  for (const outIface of curDevice.interfaces) {
    if (
      !outIface.ip ||
      !outIface.subnetMask ||
      !isValidIpv4(outIface.ip) ||
      !isValidSubnetMask(outIface.subnetMask) ||
      !isInterfaceLinkUp(topology, curDevice.id, outIface.id)
    ) {
      continue;
    }
    const endpoints = discoverL2Endpoints(topology, curDevice.id, outIface.id);
    for (const ep of endpoints) {
      if (ep.device.id === curDevice.id || !isL3Forwarder(ep.device)) {
        continue;
      }
      if (
        !ep.iface.ip ||
        !ep.iface.subnetMask ||
        !isValidIpv4(ep.iface.ip) ||
        !isValidSubnetMask(ep.iface.subnetMask)
      ) {
        continue;
      }
      if (
        isSameSubnet(outIface.ip, ep.iface.ip, outIface.subnetMask) &&
        isSameSubnet(ep.iface.ip, outIface.ip, ep.iface.subnetMask)
      ) {
        neighbors.push({
          outIface,
          nextDevice: ep.device,
          nextIngressIface: ep.iface,
          l2Path: ep.pathDeviceIds,
        });
      }
    }
  }
  return neighbors;
}

function deviceHasDirectSubnetFor(
  topology: NetworkTopology,
  device: Device,
  destIp: string
): boolean {
  for (const iface of device.interfaces) {
    if (
      !iface.ip ||
      !iface.subnetMask ||
      !isValidIpv4(iface.ip) ||
      !isValidSubnetMask(iface.subnetMask)
    ) {
      continue;
    }
    if (iface.ip === destIp && iface.adminUp) {
      return true;
    }
    if (
      isInterfaceLinkUp(topology, device.id, iface.id) &&
      isSameSubnet(iface.ip, destIp, iface.subnetMask)
    ) {
      return true;
    }
  }
  return false;
}

function getRoutePrefixLength(mask: string): number {
  const trimmed = mask.trim();
  if (trimmed === '0.0.0.0') {
    return 0;
  }
  return maskToCidr(trimmed);
}

function matchesStaticRoute(destIp: string, route: StaticRoute): boolean {
  if (!route.enabled) {
    return false;
  }
  const dst = route.destination.trim();
  const mask = route.subnetMask.trim();
  const nextHop = route.nextHop.trim();
  if (!isValidIpv4(dst) || !isValidIpv4(nextHop)) {
    return false;
  }
  if (mask === '0.0.0.0') {
    return dst === '0.0.0.0';
  }
  return isValidSubnetMask(mask) && isSameSubnet(destIp, dst, mask);
}

function findBestStaticRoute(
  routes: StaticRoute[],
  destIp: string
): StaticRoute | undefined {
  let bestRoute: StaticRoute | undefined;
  let bestPrefix = -1;
  for (const route of routes) {
    if (!matchesStaticRoute(destIp, route)) {
      continue;
    }
    const prefix = getRoutePrefixLength(route.subnetMask);
    if (prefix > bestPrefix) {
      bestPrefix = prefix;
      bestRoute = route;
    }
  }
  return bestRoute;
}

interface NextHopLookup {
  step?: NextL3Step;
  errorReason?: string;
}

function topologyUsesStaticRouting(topology: NetworkTopology): boolean {
  return topology.devices.some(
    (d) => isL3Forwarder(d) && d.staticRoutes !== undefined
  );
}

/**
 * Finds the best next L3 neighbor from `curDevice` toward `destIp`.
 * If `curDevice.staticRoutes` is defined, requires a matching enabled static route
 * (longest-prefix match) and never falls back to BFS auto-discovery.
 * Otherwise uses BFS over the router/firewall graph (preserving Labs #1-#9 behavior).
 */
function findNextL3Hop(
  topology: NetworkTopology,
  curDevice: Device,
  destIp: string,
  visitedL3: Set<string>,
  remainingHops: number
): NextHopLookup {
  if (curDevice.staticRoutes !== undefined) {
    const matchedRoute = findBestStaticRoute(curDevice.staticRoutes, destIp);
    if (!matchedRoute) {
      return {
        errorReason: `Destination host unreachable (no route to ${destIp} on ${curDevice.name})`,
      };
    }
    const nextHopIp = matchedRoute.nextHop.trim();
    // Do not filter out visitedL3 here so routing loops follow the route and are detected.
    const step = getAdjacentL3Neighbors(topology, curDevice).find(
      (n) => n.nextIngressIface.ip === nextHopIp
    );
    if (!step) {
      return {
        errorReason: `Destination host unreachable (next-hop ${nextHopIp} unreachable from ${curDevice.name})`,
      };
    }
    return { step };
  }

  const directNeighbors = getAdjacentL3Neighbors(topology, curDevice).filter(
    (n) => !visitedL3.has(n.nextDevice.id)
  );
  if (directNeighbors.length === 0) {
    return {
      errorReason: `Destination net unreachable (no route to ${destIp} from ${curDevice.name})`,
    };
  }

  // BFS from each direct neighbor to see which reaches a device with a direct subnet for destIp.
  interface SearchNode {
    device: Device;
    firstStep: NextL3Step;
    depth: number;
  }
  const seen = new Set<string>(visitedL3);
  const queue: SearchNode[] = [];

  for (const step of directNeighbors) {
    seen.add(step.nextDevice.id);
    queue.push({ device: step.nextDevice, firstStep: step, depth: 1 });
  }

  while (queue.length > 0) {
    const node = queue.shift()!;
    if (deviceHasDirectSubnetFor(topology, node.device, destIp)) {
      return { step: node.firstStep };
    }
    if (node.depth >= remainingHops) {
      continue;
    }
    for (const next of getAdjacentL3Neighbors(topology, node.device)) {
      if (!seen.has(next.nextDevice.id)) {
        seen.add(next.nextDevice.id);
        queue.push({
          device: next.nextDevice,
          firstStep: node.firstStep,
          depth: node.depth + 1,
        });
      }
    }
  }

  // Fallback: follow curDevice's default gateway if configured and matches an unvisited neighbor.
  if (curDevice.gateway && isValidIpv4(curDevice.gateway)) {
    const gwStep = directNeighbors.find(
      (n) => n.nextIngressIface.ip === curDevice.gateway
    );
    if (gwStep) {
      return { step: gwStep };
    }
  }

  return {
    errorReason: `Destination net unreachable (no route to ${destIp} from ${curDevice.name})`,
  };
}

/**
 * Verifies L3 return-path reachability from `startL3Device` back to `sourceIp`
 * when any router/firewall on the topology uses explicit `staticRoutes`.
 */
function checkReturnL3Path(
  topology: NetworkTopology,
  startL3Device: Device,
  sourceIp: string
): { ok: boolean; errorReason?: string } {
  if (!topologyUsesStaticRouting(topology)) {
    return { ok: true };
  }

  const visited = new Set<string>();
  let cur = startL3Device;

  for (let hop = 0; hop <= MAX_L3_HOPS; hop++) {
    if (visited.has(cur.id)) {
      return {
        ok: false,
        errorReason: `Return path failed: routing loop detected at ${cur.name}`,
      };
    }
    visited.add(cur.id);

    if (deviceHasDirectSubnetFor(topology, cur, sourceIp)) {
      return { ok: true };
    }

    if (hop === MAX_L3_HOPS) {
      return {
        ok: false,
        errorReason: `Return path failed: TTL expired in transit (exceeded ${MAX_L3_HOPS} hops)`,
      };
    }

    const nextLookup = findNextL3Hop(
      topology,
      cur,
      sourceIp,
      visited,
      MAX_L3_HOPS - hop
    );
    if (!nextLookup.step) {
      return {
        ok: false,
        errorReason: `Return path failed: ${nextLookup.errorReason ?? `no route back to ${sourceIp} from ${cur.name}`}`,
      };
    }
    cur = nextLookup.step.nextDevice;
  }

  return {
    ok: false,
    errorReason: `Return path failed: no route back to ${sourceIp}`,
  };
}

function traceIpv4Traffic(
  topology: NetworkTopology,
  sourceDeviceId: string,
  destIp: string,
  protocol: TrafficProtocol
): InternalTraceResult {
  const sourceDevice = getDeviceById(topology, sourceDeviceId);
  if (!sourceDevice) {
    return {
      success: false,
      resolvedIp: destIp,
      pathDeviceIds: [],
      l3Hops: [],
      errorReason: `Source device "${sourceDeviceId}" not found`,
    };
  }

  if (sourceDevice.type === 'switch') {
    return {
      success: false,
      resolvedIp: destIp,
      pathDeviceIds: [sourceDevice.id],
      l3Hops: [],
      errorReason: `Layer 2 switch ${sourceDevice.name} cannot originate IP traffic`,
    };
  }

  // 1. Loopback always succeeds locally.
  if (isLoopbackIp(destIp)) {
    return {
      success: true,
      resolvedIp: destIp,
      pathDeviceIds: [sourceDevice.id],
      l3Hops: [
        {
          deviceId: sourceDevice.id,
          deviceName: sourceDevice.name,
          ip: destIp,
        },
      ],
      reachedDestinationDeviceId: sourceDevice.id,
    };
  }

  // 2. Validate source active L3 interface.
  const sourceSel = selectSourceInterface(topology, sourceDevice, destIp);
  if (!sourceSel.iface) {
    return {
      success: false,
      resolvedIp: destIp,
      pathDeviceIds: [sourceDevice.id],
      l3Hops: [],
      errorReason: sourceSel.errorReason,
    };
  }

  const srcIface = sourceSel.iface;
  const sourceIp = srcIface.ip!;
  const sourceMask = srcIface.subnetMask!;

  // 3. Check IP conflicts on source interface.
  const conflicts = detectIpConflicts(topology);
  const srcConflict = findConflictForDeviceIp(
    conflicts,
    sourceDevice.id,
    sourceIp
  );
  if (srcConflict) {
    return {
      success: false,
      resolvedIp: destIp,
      pathDeviceIds: [sourceDevice.id],
      l3Hops: [],
      errorReason: `IP address conflict detected for ${sourceIp} (${srcConflict.deviceNames.join(', ')})`,
    };
  }

  // 4. Self IP check (on an active up interface of sourceDevice).
  const ownIface = sourceDevice.interfaces.find(
    (i) => i.ip === destIp && isInterfaceLinkUp(topology, sourceDevice.id, i.id)
  );
  if (ownIface) {
    return {
      success: true,
      resolvedIp: destIp,
      pathDeviceIds: [sourceDevice.id],
      l3Hops: [
        {
          deviceId: sourceDevice.id,
          deviceName: sourceDevice.name,
          ip: destIp,
        },
      ],
      reachedDestinationDeviceId: sourceDevice.id,
    };
  }

  // 5. Same-subnet delivery.
  if (isSameSubnet(sourceIp, destIp, sourceMask)) {
    const l2Endpoints = discoverL2Endpoints(
      topology,
      sourceDevice.id,
      srcIface.id
    );
    const destEp = l2Endpoints.find(
      (ep) => ep.device.id !== sourceDevice.id && ep.iface.ip === destIp
    );

    if (!destEp) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: [sourceDevice.id],
        l3Hops: [],
        errorReason: `Destination host unreachable (no ARP response for ${destIp} on local subnet)`,
      };
    }

    const destConflict = findConflictForDeviceIp(
      conflicts,
      destEp.device.id,
      destIp
    );
    if (destConflict) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: destEp.pathDeviceIds,
        l3Hops: [],
        errorReason: `IP address conflict detected at destination ${destIp} (${destConflict.deviceNames.join(', ')})`,
      };
    }

    const replyCheck = canSameSubnetDestinationReply(
      topology,
      destEp,
      sourceIp,
      l2Endpoints
    );
    if (!replyCheck.ok) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: destEp.pathDeviceIds,
        l3Hops: [],
        errorReason: replyCheck.errorReason,
      };
    }

    return {
      success: true,
      resolvedIp: destIp,
      pathDeviceIds: destEp.pathDeviceIds,
      l3Hops: [
        {
          deviceId: destEp.device.id,
          deviceName: destEp.device.name,
          ip: destIp,
        },
      ],
      reachedDestinationDeviceId: destEp.device.id,
    };
  }

  // 6. Remote-subnet delivery.
  let pathDeviceIds: string[] = [sourceDevice.id];
  const l3Hops: L3HopRecord[] = [];
  const visitedL3 = new Set<string>();
  let currentL3Device: Device;

  if (isL3Forwarder(sourceDevice)) {
    // Source itself is a router/firewall forwarding from one of its other links.
    visitedL3.add(sourceDevice.id);
    const firstLookup = findNextL3Hop(
      topology,
      sourceDevice,
      destIp,
      visitedL3,
      MAX_L3_HOPS
    );
    if (!firstLookup.step) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason:
          firstLookup.errorReason ??
          `Destination net unreachable (no route to ${destIp} from ${sourceDevice.name})`,
      };
    }
    const firstStep = firstLookup.step;
    pathDeviceIds = appendPath(pathDeviceIds, firstStep.l2Path);
    l3Hops.push({
      deviceId: firstStep.nextDevice.id,
      deviceName: firstStep.nextDevice.name,
      ip: firstStep.nextIngressIface.ip!,
    });
    currentL3Device = firstStep.nextDevice;
  } else {
    // Host must use its default gateway.
    const gateway = sourceDevice.gateway?.trim();
    if (!gateway || !isValidIpv4(gateway)) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason: `No valid default gateway configured on ${sourceDevice.name}`,
      };
    }

    if (!isSameSubnet(sourceIp, gateway, sourceMask)) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason: `Default gateway ${gateway} is not in the same subnet as ${sourceIp}/${maskToCidr(sourceMask)} (check subnet mask or default gateway)`,
      };
    }

    const l2Endpoints = discoverL2Endpoints(
      topology,
      sourceDevice.id,
      srcIface.id
    );
    const gwEp = l2Endpoints.find(
      (ep) => ep.device.id !== sourceDevice.id && ep.iface.ip === gateway
    );
    if (!gwEp) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason: `Default gateway ${gateway} is unreachable (no ARP response on local subnet)`,
      };
    }

    const gwConflict = findConflictForDeviceIp(
      conflicts,
      gwEp.device.id,
      gateway
    );
    if (gwConflict) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: appendPath(pathDeviceIds, gwEp.pathDeviceIds),
        l3Hops,
        errorReason: `IP address conflict detected at gateway ${gateway} (${gwConflict.deviceNames.join(', ')})`,
      };
    }

    if (!isL3Forwarder(gwEp.device)) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: appendPath(pathDeviceIds, gwEp.pathDeviceIds),
        l3Hops,
        errorReason: `Default gateway ${gateway} (${gwEp.device.name}) does not support IP routing`,
      };
    }

    if (
      !gwEp.iface.subnetMask ||
      !isValidSubnetMask(gwEp.iface.subnetMask) ||
      !isSameSubnet(gateway, sourceIp, gwEp.iface.subnetMask)
    ) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: appendPath(pathDeviceIds, gwEp.pathDeviceIds),
        l3Hops,
        errorReason: `Gateway ${gwEp.device.name} (${gateway}) subnet mask mismatch with ${sourceIp}`,
      };
    }

    pathDeviceIds = appendPath(pathDeviceIds, gwEp.pathDeviceIds);
    l3Hops.push({
      deviceId: gwEp.device.id,
      deviceName: gwEp.device.name,
      ip: gateway,
    });
    currentL3Device = gwEp.device;
  }

  // 7. Route hop-by-hop across routers and firewalls (max 15 hops, cycle-safe).
  for (let hop = 1; hop <= MAX_L3_HOPS; hop++) {
    if (visitedL3.has(currentL3Device.id)) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason: `Routing loop detected at ${currentL3Device.name}`,
      };
    }
    visitedL3.add(currentL3Device.id);

    // Evaluate firewall rules when traversing a firewall.
    if (currentL3Device.type === 'firewall') {
      const fwEval = evaluateFirewall(
        currentL3Device,
        protocol,
        sourceIp,
        destIp
      );
      if (!fwEval.allowed) {
        return {
          success: false,
          resolvedIp: destIp,
          pathDeviceIds,
          l3Hops,
          blockedByDeviceId: currentL3Device.id,
          ...(fwEval.blockedRuleId ? { blockedRuleId: fwEval.blockedRuleId } : {}),
          errorReason: fwEval.reason,
        };
      }
    }

    // Check if destIp belongs to one of currentL3Device's own active/adminUp interfaces.
    const ownedDestIface = currentL3Device.interfaces.find(
      (i) => i.ip === destIp && i.adminUp
    );
    if (ownedDestIface) {
      const ownedConflict = findConflictForDeviceIp(
        conflicts,
        currentL3Device.id,
        destIp
      );
      if (ownedConflict) {
        return {
          success: false,
          resolvedIp: destIp,
          pathDeviceIds,
          l3Hops,
          errorReason: `IP address conflict detected at destination ${destIp} (${ownedConflict.deviceNames.join(', ')})`,
        };
      }
      const ownedReturnCheck = checkReturnL3Path(
        topology,
        currentL3Device,
        sourceIp
      );
      if (!ownedReturnCheck.ok) {
        return {
          success: false,
          resolvedIp: destIp,
          pathDeviceIds,
          l3Hops,
          errorReason: ownedReturnCheck.errorReason,
        };
      }
      return {
        success: true,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        reachedDestinationDeviceId: currentL3Device.id,
      };
    }

    // Check directly connected subnets on currentL3Device.
    const matchingOutIfaces = currentL3Device.interfaces.filter(
      (i) =>
        i.ip &&
        i.subnetMask &&
        isValidIpv4(i.ip) &&
        isValidSubnetMask(i.subnetMask) &&
        isInterfaceLinkUp(topology, currentL3Device.id, i.id) &&
        isSameSubnet(i.ip, destIp, i.subnetMask)
    );

    if (matchingOutIfaces.length > 0) {
      for (const outIface of matchingOutIfaces) {
        const l2Endpoints = discoverL2Endpoints(
          topology,
          currentL3Device.id,
          outIface.id
        );
        const destEp = l2Endpoints.find(
          (ep) => ep.device.id !== currentL3Device.id && ep.iface.ip === destIp
        );
        if (!destEp) {
          continue;
        }

        const fullPath = appendPath(pathDeviceIds, destEp.pathDeviceIds);

        const destConflict = findConflictForDeviceIp(
          conflicts,
          destEp.device.id,
          destIp
        );
        if (destConflict) {
          return {
            success: false,
            resolvedIp: destIp,
            pathDeviceIds: fullPath,
            l3Hops,
            errorReason: `IP address conflict detected at destination ${destIp} (${destConflict.deviceNames.join(', ')})`,
          };
        }

        const returnCheck = canRemoteDestinationReply(
          destEp,
          outIface,
          l2Endpoints
        );
        if (!returnCheck.ok) {
          return {
            success: false,
            resolvedIp: destIp,
            pathDeviceIds: fullPath,
            l3Hops,
            errorReason: returnCheck.errorReason,
          };
        }

        const returnGatewayDevice = (() => {
          const gw = destEp.device.gateway?.trim();
          if (gw && gw !== outIface.ip) {
            const alt = l2Endpoints.find(
              (ep) => ep.iface.ip === gw && isL3Forwarder(ep.device)
            );
            if (alt) {
              return alt.device;
            }
          }
          return currentL3Device;
        })();

        const returnL3Check = checkReturnL3Path(
          topology,
          returnGatewayDevice,
          sourceIp
        );
        if (!returnL3Check.ok) {
          return {
            success: false,
            resolvedIp: destIp,
            pathDeviceIds: fullPath,
            l3Hops,
            errorReason: returnL3Check.errorReason,
          };
        }

        const finalHops: L3HopRecord[] = [
          ...l3Hops,
          {
            deviceId: destEp.device.id,
            deviceName: destEp.device.name,
            ip: destIp,
          },
        ];

        return {
          success: true,
          resolvedIp: destIp,
          pathDeviceIds: fullPath,
          l3Hops: finalHops,
          reachedDestinationDeviceId: destEp.device.id,
        };
      }

      // Subnet is directly attached to currentL3Device, but destination didn't answer ARP.
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason: `Destination host unreachable (${destIp} not reachable on subnet attached to ${currentL3Device.name})`,
      };
    }

    // Not directly connected: find next L3 router/firewall hop.
    if (hop === MAX_L3_HOPS) {
      break;
    }
    const nextLookup = findNextL3Hop(
      topology,
      currentL3Device,
      destIp,
      visitedL3,
      MAX_L3_HOPS - hop
    );
    if (!nextLookup.step) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds,
        l3Hops,
        errorReason:
          nextLookup.errorReason ??
          `Destination net unreachable (no route to ${destIp} from ${currentL3Device.name})`,
      };
    }
    const nextStep = nextLookup.step;

    const nextConflict = findConflictForDeviceIp(
      conflicts,
      nextStep.nextDevice.id,
      nextStep.nextIngressIface.ip!
    );
    if (nextConflict) {
      return {
        success: false,
        resolvedIp: destIp,
        pathDeviceIds: appendPath(pathDeviceIds, nextStep.l2Path),
        l3Hops,
        errorReason: `IP address conflict detected at hop ${nextStep.nextIngressIface.ip!} (${nextConflict.deviceNames.join(', ')})`,
      };
    }

    pathDeviceIds = appendPath(pathDeviceIds, nextStep.l2Path);
    l3Hops.push({
      deviceId: nextStep.nextDevice.id,
      deviceName: nextStep.nextDevice.name,
      ip: nextStep.nextIngressIface.ip!,
    });
    currentL3Device = nextStep.nextDevice;
  }

  return {
    success: false,
    resolvedIp: destIp,
    pathDeviceIds,
    l3Hops,
    errorReason: `TTL expired in transit (exceeded ${MAX_L3_HOPS} hops)`,
  };
}

export function simulateDnsLookup(
  topology: NetworkTopology,
  sourceDeviceId: string,
  hostname: string,
  overrideDnsIp?: string
): DnsLookupResult {
  const cleanHost = hostname.trim();
  const sourceDevice = getDeviceById(topology, sourceDeviceId);
  const serverIp = (overrideDnsIp ?? sourceDevice?.dnsServer ?? '').trim();

  if (!sourceDevice) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      errorReason: `Source device "${sourceDeviceId}" not found`,
    };
  }

  if (!cleanHost) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      errorReason: 'Hostname is required',
    };
  }

  if (!serverIp) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp: '',
      errorReason: `No DNS server configured on ${sourceDevice.name}`,
    };
  }

  if (!isValidIpv4(serverIp)) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      errorReason: `Invalid DNS server IP address: ${serverIp}`,
    };
  }

  const traffic = traceIpv4Traffic(topology, sourceDeviceId, serverIp, 'dns');
  if (!traffic.success || !traffic.reachedDestinationDeviceId) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      errorReason: `DNS server ${serverIp} unreachable: ${traffic.errorReason ?? 'Request timed out'}`,
    };
  }

  const dnsServer = getDeviceById(topology, traffic.reachedDestinationDeviceId);
  if (!dnsServer || !dnsServer.dnsRecords) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      ...(dnsServer ? { serverName: dnsServer.name } : {}),
      errorReason: `No DNS service running on ${serverIp}${dnsServer ? ` (${dnsServer.name})` : ''}`,
    };
  }

  const normalizedHost = cleanHost.replace(/\.$/, '').toLowerCase();
  const record = dnsServer.dnsRecords.find(
    (r) => r.hostname.trim().replace(/\.$/, '').toLowerCase() === normalizedHost
  );

  if (!record) {
    return {
      success: false,
      hostname: cleanHost,
      serverIp,
      serverName: dnsServer.name,
      errorReason: `DNS server ${dnsServer.name} (${serverIp}) could not find ${cleanHost} (NXDOMAIN)`,
    };
  }

  return {
    success: true,
    hostname: cleanHost,
    serverIp,
    serverName: dnsServer.name,
    resolvedIp: record.ip,
  };
}

function resolveTarget(
  topology: NetworkTopology,
  sourceDeviceId: string,
  target: string
): { ip?: string; errorReason?: string } {
  const trimmed = target.trim();
  if (!trimmed) {
    return { errorReason: 'Target host is required' };
  }
  if (isValidIpv4(trimmed)) {
    return { ip: trimmed };
  }
  if (trimmed.toLowerCase() === 'localhost') {
    return { ip: '127.0.0.1' };
  }
  const dns = simulateDnsLookup(topology, sourceDeviceId, trimmed);
  if (!dns.success || !dns.resolvedIp) {
    return {
      errorReason:
        dns.errorReason ?? `Could not resolve hostname ${trimmed}`,
    };
  }
  return { ip: dns.resolvedIp };
}

function stripInternal(trace: InternalTraceResult): TrafficCheckResult {
  const result: TrafficCheckResult = {
    success: trace.success,
    pathDeviceIds: trace.pathDeviceIds,
  };
  if (trace.resolvedIp !== undefined) {
    result.resolvedIp = trace.resolvedIp;
  }
  if (trace.blockedByDeviceId !== undefined) {
    result.blockedByDeviceId = trace.blockedByDeviceId;
  }
  if (trace.blockedRuleId !== undefined) {
    result.blockedRuleId = trace.blockedRuleId;
  }
  if (trace.errorReason !== undefined) {
    result.errorReason = trace.errorReason;
  }
  return result;
}

export function simulateTraffic(
  topology: NetworkTopology,
  sourceDeviceId: string,
  target: string,
  protocol: TrafficProtocol
): TrafficCheckResult {
  const resolved = resolveTarget(topology, sourceDeviceId, target);
  if (!resolved.ip) {
    const sourceExists = getDeviceById(topology, sourceDeviceId) !== undefined;
    return {
      success: false,
      pathDeviceIds: sourceExists ? [sourceDeviceId] : [],
      errorReason: resolved.errorReason,
    };
  }

  const trace = traceIpv4Traffic(
    topology,
    sourceDeviceId,
    resolved.ip,
    protocol
  );
  return stripInternal(trace);
}

export function simulatePing(
  topology: NetworkTopology,
  sourceDeviceId: string,
  target: string
): PingResult {
  const resolved = resolveTarget(topology, sourceDeviceId, target);
  if (!resolved.ip) {
    const sourceExists = getDeviceById(topology, sourceDeviceId) !== undefined;
    return {
      success: false,
      targetInput: target,
      packetsSent: 4,
      packetsReceived: 0,
      pathDeviceIds: sourceExists ? [sourceDeviceId] : [],
      errorReason: resolved.errorReason,
    };
  }

  const trace = traceIpv4Traffic(topology, sourceDeviceId, resolved.ip, 'icmp');

  if (!trace.success) {
    const failed: PingResult = {
      success: false,
      targetInput: target,
      resolvedIp: trace.resolvedIp,
      packetsSent: 4,
      packetsReceived: 0,
      pathDeviceIds: trace.pathDeviceIds,
    };
    if (trace.blockedByDeviceId !== undefined) {
      failed.blockedByDeviceId = trace.blockedByDeviceId;
    }
    if (trace.blockedRuleId !== undefined) {
      failed.blockedRuleId = trace.blockedRuleId;
    }
    if (trace.errorReason !== undefined) {
      failed.errorReason = trace.errorReason;
    }
    return failed;
  }

  // Deterministic, realistic RTT and TTL based on L2/L3 hops.
  const physicalHops = Math.max(0, trace.pathDeviceIds.length - 1);
  const l3TransitHops = Math.max(0, trace.l3Hops.length - 1);
  const rttMs =
    physicalHops === 0 ? 1 : physicalHops + l3TransitHops * 2;
  const ttl = Math.max(1, 64 - l3TransitHops);

  return {
    success: true,
    targetInput: target,
    resolvedIp: trace.resolvedIp,
    packetsSent: 4,
    packetsReceived: 4,
    rttMs,
    ttl,
    pathDeviceIds: trace.pathDeviceIds,
  };
}

export function simulateTracert(
  topology: NetworkTopology,
  sourceDeviceId: string,
  target: string
): TracertResult {
  const resolved = resolveTarget(topology, sourceDeviceId, target);
  if (!resolved.ip) {
    return {
      success: false,
      targetInput: target,
      hops: [],
      errorReason: resolved.errorReason,
    };
  }

  const trace = traceIpv4Traffic(topology, sourceDeviceId, resolved.ip, 'icmp');

  const hops: TracertHop[] = trace.l3Hops.map((hop, idx) => ({
    hop: idx + 1,
    ip: hop.ip,
    deviceName: hop.deviceName,
    rttMs: idx === 0 && trace.pathDeviceIds.length <= 1 ? 1 : (idx + 1) * 2,
    timedOut: false,
  }));

  if (trace.success) {
    return {
      success: true,
      targetInput: target,
      resolvedIp: trace.resolvedIp,
      hops,
    };
  }

  hops.push({
    hop: hops.length + 1,
    timedOut: true,
    note: trace.errorReason ?? 'Request timed out',
  });

  return {
    success: false,
    targetInput: target,
    resolvedIp: trace.resolvedIp,
    hops,
    errorReason: trace.errorReason,
  };
}

export interface RouteTableEntry {
  destination: string;
  subnetMask: string;
  gateway: string;
  ifaceIp: string;
  ifaceName: string;
  metric: number;
  type: 'connected' | 'default' | 'static';
  enabled: boolean;
}

/**
 * Returns connected, default-gateway, and static routes configured on a device
 * for display in CLI commands such as `route print`.
 */
export function getDeviceRoutes(
  topology: NetworkTopology,
  deviceId: string
): RouteTableEntry[] {
  const device = getDeviceById(topology, deviceId);
  if (!device) {
    return [];
  }

  const entries: RouteTableEntry[] = [];
  const activeIfaces = device.interfaces.filter(
    (iface) =>
      iface.adminUp &&
      iface.ip &&
      iface.subnetMask &&
      isValidIpv4(iface.ip) &&
      isValidSubnetMask(iface.subnetMask)
  );

  // Default gateway route (PC / server / host with explicit gateway).
  const gw = device.gateway?.trim();
  if (gw && isValidIpv4(gw)) {
    const matchingIface =
      activeIfaces.find((i) => isSameSubnet(i.ip!, gw, i.subnetMask!)) ??
      activeIfaces[0];
    entries.push({
      destination: '0.0.0.0',
      subnetMask: '0.0.0.0',
      gateway: gw,
      ifaceIp: matchingIface?.ip ?? '-',
      ifaceName: matchingIface?.name ?? '-',
      metric: 25,
      type: 'default',
      enabled: true,
    });
  }

  // Directly connected routes from adminUp interfaces.
  for (const iface of activeIfaces) {
    const networkIp = intToIpv4(
      (ipv4ToInt(iface.ip!) & ipv4ToInt(iface.subnetMask!)) >>> 0
    );
    entries.push({
      destination: networkIp,
      subnetMask: iface.subnetMask!,
      gateway: 'On-link',
      ifaceIp: iface.ip!,
      ifaceName: iface.name,
      metric: 256,
      type: 'connected',
      enabled: true,
    });
  }

  // Explicit static routes.
  for (const route of device.staticRoutes ?? []) {
    const nextHop = route.nextHop.trim();
    const matchingIface = isValidIpv4(nextHop)
      ? activeIfaces.find((i) => isSameSubnet(i.ip!, nextHop, i.subnetMask!))
      : undefined;
    entries.push({
      destination: route.destination.trim(),
      subnetMask: route.subnetMask.trim(),
      gateway: nextHop,
      ifaceIp: matchingIface?.ip ?? '-',
      ifaceName: matchingIface?.name ?? '-',
      metric: 10,
      type: 'static',
      enabled: route.enabled,
    });
  }

  return entries;
}
