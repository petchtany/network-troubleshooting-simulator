import { describe, expect, it } from 'vitest';
import type { NetworkTopology, Scenario } from '../types';
import {
  cloneTopology,
  detectIpConflicts,
  evaluateScenario,
  getDeviceRoutes,
  isInterfaceLinkUp,
  isSameSubnet,
  isValidIpv4,
  isValidSubnetMask,
  maskToCidr,
  simulateArpTable,
  simulateDhcpRelease,
  simulateDhcpRenew,
  simulateDnsLookup,
  simulatePing,
  simulateTracert,
  simulateTraffic,
} from './index';

function buildBaseTopology(): NetworkTopology {
  return {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 100,
        y: 200,
        gateway: '192.168.10.1',
        dnsServer: '10.0.1.53',
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:11:22:33:44:01',
            ip: '192.168.10.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 100,
        y: 320,
        gateway: '192.168.10.1',
        dnsServer: '10.0.1.53',
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:11:22:33:44:02',
            ip: '192.168.10.11',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 250,
        y: 200,
        interfaces: [
          { id: 'fa0/1', name: 'Fa0/1', mac: 'AA:BB:CC:00:01:01', adminUp: true },
          { id: 'fa0/2', name: 'Fa0/2', mac: 'AA:BB:CC:00:01:02', adminUp: true },
          { id: 'fa0/3', name: 'Fa0/3', mac: 'AA:BB:CC:00:01:03', adminUp: true },
        ],
      },
      {
        id: 'rtr-1',
        name: 'RTR-1',
        type: 'router',
        x: 420,
        y: 200,
        interfaces: [
          {
            id: 'g0/0',
            name: 'Gig0/0',
            mac: 'AA:BB:CC:00:02:01',
            ip: '192.168.10.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'g0/1',
            name: 'Gig0/1',
            mac: 'AA:BB:CC:00:02:02',
            ip: '10.0.1.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 560,
        y: 200,
        interfaces: [
          { id: 'fa0/1', name: 'Fa0/1', mac: 'AA:BB:CC:00:03:01', adminUp: true },
          { id: 'fa0/2', name: 'Fa0/2', mac: 'AA:BB:CC:00:03:02', adminUp: true },
          { id: 'fa0/3', name: 'Fa0/3', mac: 'AA:BB:CC:00:03:03', adminUp: true },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 700,
        y: 130,
        gateway: '10.0.1.1',
        dnsRecords: [
          { hostname: 'intranet.corp.local', ip: '10.0.1.80' },
          { hostname: 'dns.corp.local', ip: '10.0.1.53' },
        ],
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:11:22:33:44:53',
            ip: '10.0.1.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'web-1',
        name: 'WEB-1',
        type: 'server',
        x: 700,
        y: 270,
        gateway: '10.0.1.1',
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:11:22:33:44:80',
            ip: '10.0.1.80',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'l-pc1-sw1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'l-pc2-sw1',
        fromDeviceId: 'pc-2',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/2',
        up: true,
      },
      {
        id: 'l-sw1-rtr1',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/3',
        toDeviceId: 'rtr-1',
        toInterfaceId: 'g0/0',
        up: true,
      },
      {
        id: 'l-rtr1-sw2',
        fromDeviceId: 'rtr-1',
        fromInterfaceId: 'g0/1',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'l-sw2-dns1',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'l-sw2-web1',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/3',
        toDeviceId: 'web-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  };
}

function buildFirewallTopology(): NetworkTopology {
  return {
    defaultTerminalDeviceId: 'pc-1',
    devices: [
      {
        id: 'pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 100,
        y: 200,
        gateway: '192.168.50.1',
        dnsServer: '10.0.5.53',
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:50:56:00:00:01',
            ip: '192.168.50.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-1',
        name: 'SW-1',
        type: 'switch',
        x: 240,
        y: 200,
        interfaces: [
          { id: 'fa0/1', name: 'Fa0/1', mac: 'AA:BB:50:00:01:01', adminUp: true },
          { id: 'fa0/2', name: 'Fa0/2', mac: 'AA:BB:50:00:01:02', adminUp: true },
        ],
      },
      {
        id: 'fw-1',
        name: 'FW-1',
        type: 'firewall',
        x: 400,
        y: 200,
        firewallDefaultAction: 'deny',
        firewallRules: [
          {
            id: 'r-dns',
            enabled: true,
            action: 'allow',
            protocol: 'dns',
            source: '192.168.50.0/24',
            destination: '10.0.5.53',
            description: 'Allow LAN DNS queries',
          },
          {
            id: 'r-block-app',
            enabled: true,
            action: 'deny',
            protocol: 'any',
            source: '192.168.50.0/24',
            destination: '10.0.5.10',
            description: 'Temporary block to APP server',
          },
          {
            id: 'r-allow-servers',
            enabled: true,
            action: 'allow',
            protocol: 'any',
            source: '192.168.50.0/24',
            destination: '10.0.5.0/24',
            description: 'Allow LAN to Server subnet',
          },
        ],
        interfaces: [
          {
            id: 'inside',
            name: 'Inside',
            mac: 'AA:BB:50:00:02:01',
            ip: '192.168.50.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
          {
            id: 'dmz',
            name: 'DMZ',
            mac: 'AA:BB:50:00:02:02',
            ip: '10.0.5.1',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'sw-2',
        name: 'SW-2',
        type: 'switch',
        x: 540,
        y: 200,
        interfaces: [
          { id: 'fa0/1', name: 'Fa0/1', mac: 'AA:BB:50:00:03:01', adminUp: true },
          { id: 'fa0/2', name: 'Fa0/2', mac: 'AA:BB:50:00:03:02', adminUp: true },
          { id: 'fa0/3', name: 'Fa0/3', mac: 'AA:BB:50:00:03:03', adminUp: true },
        ],
      },
      {
        id: 'dns-1',
        name: 'DNS-1',
        type: 'server',
        x: 680,
        y: 120,
        gateway: '10.0.5.1',
        dnsRecords: [{ hostname: 'app.corp.local', ip: '10.0.5.10' }],
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:50:56:00:00:53',
            ip: '10.0.5.53',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
      {
        id: 'srv-1',
        name: 'SRV-1',
        type: 'server',
        x: 680,
        y: 280,
        gateway: '10.0.5.1',
        interfaces: [
          {
            id: 'eth0',
            name: 'Ethernet0',
            mac: '00:50:56:00:00:10',
            ip: '10.0.5.10',
            subnetMask: '255.255.255.0',
            adminUp: true,
          },
        ],
      },
    ],
    links: [
      {
        id: 'l1',
        fromDeviceId: 'pc-1',
        fromInterfaceId: 'eth0',
        toDeviceId: 'sw-1',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'l2',
        fromDeviceId: 'sw-1',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'fw-1',
        toInterfaceId: 'inside',
        up: true,
      },
      {
        id: 'l3',
        fromDeviceId: 'fw-1',
        fromInterfaceId: 'dmz',
        toDeviceId: 'sw-2',
        toInterfaceId: 'fa0/1',
        up: true,
      },
      {
        id: 'l4',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/2',
        toDeviceId: 'dns-1',
        toInterfaceId: 'eth0',
        up: true,
      },
      {
        id: 'l5',
        fromDeviceId: 'sw-2',
        fromInterfaceId: 'fa0/3',
        toDeviceId: 'srv-1',
        toInterfaceId: 'eth0',
        up: true,
      },
    ],
  };
}

describe('IPv4, Subnet Mask, CIDR & Clone Utilities', () => {
  it('validates IPv4 addresses accurately', () => {
    expect(isValidIpv4('192.168.1.1')).toBe(true);
    expect(isValidIpv4('0.0.0.0')).toBe(true);
    expect(isValidIpv4('255.255.255.255')).toBe(true);
    expect(isValidIpv4('10.0.0.255')).toBe(true);

    expect(isValidIpv4('256.0.0.1')).toBe(false);
    expect(isValidIpv4('192.168.1')).toBe(false);
    expect(isValidIpv4('192.168.01.1')).toBe(false);
    expect(isValidIpv4('192.168.1.1.1')).toBe(false);
    expect(isValidIpv4('intranet.corp.local')).toBe(false);
    expect(isValidIpv4('')).toBe(false);
  });

  it('validates contiguous subnet masks and rejects non-contiguous masks', () => {
    expect(isValidSubnetMask('255.255.255.0')).toBe(true);
    expect(isValidSubnetMask('255.255.255.240')).toBe(true);
    expect(isValidSubnetMask('255.255.0.0')).toBe(true);
    expect(isValidSubnetMask('255.0.0.0')).toBe(true);
    expect(isValidSubnetMask('255.255.255.252')).toBe(true);
    expect(isValidSubnetMask('255.255.255.255')).toBe(true);
    expect(isValidSubnetMask('128.0.0.0')).toBe(true);

    expect(isValidSubnetMask('255.0.255.0')).toBe(false);
    expect(isValidSubnetMask('255.255.255.1')).toBe(false);
    expect(isValidSubnetMask('0.0.0.0')).toBe(false);
    expect(isValidSubnetMask('192.168.1.0')).toBe(false);
    expect(isValidSubnetMask('not-a-mask')).toBe(false);
  });

  it('converts valid subnet masks to CIDR prefix lengths', () => {
    expect(maskToCidr('255.255.255.0')).toBe(24);
    expect(maskToCidr('255.255.255.240')).toBe(28);
    expect(maskToCidr('255.255.0.0')).toBe(16);
    expect(maskToCidr('255.0.0.0')).toBe(8);
    expect(maskToCidr('255.255.255.252')).toBe(30);
    expect(maskToCidr('255.255.255.255')).toBe(32);
    expect(maskToCidr('255.0.255.0')).toBe(-1);
  });

  it('checks subnet membership accurately', () => {
    expect(isSameSubnet('192.168.10.20', '192.168.10.1', '255.255.255.0')).toBe(true);
    expect(isSameSubnet('192.168.10.20', '192.168.10.1', '255.255.255.240')).toBe(false);
    expect(isSameSubnet('192.168.10.20', '192.168.10.30', '255.255.255.240')).toBe(true);
    expect(isSameSubnet('192.168.10.20', '10.0.1.10', '255.255.255.0')).toBe(false);
    expect(isSameSubnet('invalid', '192.168.10.1', '255.255.255.0')).toBe(false);
    expect(isSameSubnet('192.168.10.20', '192.168.10.1', '255.0.255.0')).toBe(false);
  });

  it('deep-clones topologies without sharing mutable references', () => {
    const original = buildFirewallTopology();
    const copy = cloneTopology(original);

    copy.devices[0].interfaces[0].ip = '1.2.3.4';
    copy.devices[2].firewallRules![0].enabled = false;
    copy.devices[4].dnsRecords![0].ip = '9.9.9.9';
    copy.links[0].up = false;

    expect(original.devices[0].interfaces[0].ip).toBe('192.168.50.10');
    expect(original.devices[2].firewallRules![0].enabled).toBe(true);
    expect(original.devices[4].dnsRecords![0].ip).toBe('10.0.5.10');
    expect(original.links[0].up).toBe(true);
  });
});

describe('Layer 1 Link State & Connectivity', () => {
  it('checks adminUp, physical link state, and peer port adminUp', () => {
    const topo = buildBaseTopology();
    expect(isInterfaceLinkUp(topo, 'pc-1', 'eth0')).toBe(true);

    // Cable unplugged
    const unplugged = cloneTopology(topo);
    unplugged.links[0].up = false;
    expect(isInterfaceLinkUp(unplugged, 'pc-1', 'eth0')).toBe(false);
    expect(isInterfaceLinkUp(unplugged, 'sw-1', 'fa0/1')).toBe(false);

    const pingUnplugged = simulatePing(unplugged, 'pc-1', '192.168.10.1');
    expect(pingUnplugged.success).toBe(false);
    expect(pingUnplugged.packetsReceived).toBe(0);
    expect(pingUnplugged.errorReason).toMatch(/media disconnected/i);

    // Loopback still works even when link is down
    const pingLoopback = simulatePing(unplugged, 'pc-1', '127.0.0.1');
    expect(pingLoopback.success).toBe(true);
    expect(pingLoopback.packetsReceived).toBe(4);

    // Switch port administratively down
    const portDown = cloneTopology(topo);
    portDown.devices.find((d) => d.id === 'sw-1')!.interfaces[0].adminUp = false;
    expect(isInterfaceLinkUp(portDown, 'pc-1', 'eth0')).toBe(false);

    // PC interface administratively down
    const pcDown = cloneTopology(topo);
    pcDown.devices.find((d) => d.id === 'pc-1')!.interfaces[0].adminUp = false;
    expect(isInterfaceLinkUp(pcDown, 'pc-1', 'eth0')).toBe(false);
    expect(simulatePing(pcDown, 'pc-1', '192.168.10.11').success).toBe(false);
  });
});

describe('Routing, Subnet Mask & Default Gateway', () => {
  it('supports self IP, same-subnet LAN, and routed remote traffic', () => {
    const topo = buildBaseTopology();

    const selfPing = simulatePing(topo, 'pc-1', '192.168.10.10');
    expect(selfPing.success).toBe(true);
    expect(selfPing.packetsSent).toBe(4);
    expect(selfPing.packetsReceived).toBe(4);

    const lanPing = simulatePing(topo, 'pc-1', '192.168.10.11');
    expect(lanPing.success).toBe(true);
    expect(lanPing.pathDeviceIds).toEqual(['pc-1', 'sw-1', 'pc-2']);

    const remotePing = simulatePing(topo, 'pc-1', '10.0.1.80');
    expect(remotePing.success).toBe(true);
    expect(remotePing.pathDeviceIds).toEqual([
      'pc-1',
      'sw-1',
      'rtr-1',
      'sw-2',
      'web-1',
    ]);
    expect(remotePing.rttMs).toBeGreaterThan(0);
    expect(remotePing.ttl).toBe(63);
  });

  it('fails cleanly on wrong subnet mask putting gateway outside subnet', () => {
    const topo = buildBaseTopology();
    const pc1 = topo.devices.find((d) => d.id === 'pc-1')!;
    pc1.interfaces[0].ip = '192.168.10.20';
    pc1.interfaces[0].subnetMask = '255.255.255.240'; // .16-.31, excludes .1

    const gwPing = simulatePing(topo, 'pc-1', '192.168.10.1');
    expect(gwPing.success).toBe(false);
    expect(gwPing.errorReason).toMatch(/subnet/i);

    const srvPing = simulatePing(topo, 'pc-1', '10.0.1.80');
    expect(srvPing.success).toBe(false);
    expect(srvPing.errorReason).toMatch(/subnet/i);

    // Fixing mask restores connectivity
    pc1.interfaces[0].subnetMask = '255.255.255.0';
    expect(simulatePing(topo, 'pc-1', '10.0.1.80').success).toBe(true);
  });

  it('fails remote traffic on wrong default gateway while keeping local LAN working', () => {
    const topo = buildBaseTopology();
    const pc1 = topo.devices.find((d) => d.id === 'pc-1')!;
    pc1.gateway = '192.168.10.254';

    // Local LAN still works
    expect(simulatePing(topo, 'pc-1', '192.168.10.11').success).toBe(true);

    // Remote server fails
    const remotePing = simulatePing(topo, 'pc-1', '10.0.1.80');
    expect(remotePing.success).toBe(false);
    expect(remotePing.errorReason).toMatch(/gateway/i);
  });

  it('fails when destination server has an unreachable wrong gateway', () => {
    const topo = buildBaseTopology();
    const web1 = topo.devices.find((d) => d.id === 'web-1')!;
    web1.gateway = '10.0.1.254';

    const remotePing = simulatePing(topo, 'pc-1', '10.0.1.80');
    expect(remotePing.success).toBe(false);
    expect(remotePing.errorReason).toMatch(/return path/i);
  });
});

describe('DNS Lookup & Hostname Resolution', () => {
  it('resolves hostnames case-insensitively and supports overrideDnsIp', () => {
    const topo = buildBaseTopology();

    const lookup = simulateDnsLookup(topo, 'pc-1', 'INTRANET.CORP.LOCAL');
    expect(lookup.success).toBe(true);
    expect(lookup.serverIp).toBe('10.0.1.53');
    expect(lookup.serverName).toBe('DNS-1');
    expect(lookup.resolvedIp).toBe('10.0.1.80');

    // Ping by hostname works end-to-end
    const pingHost = simulatePing(topo, 'pc-1', 'intranet.corp.local');
    expect(pingHost.success).toBe(true);
    expect(pingHost.resolvedIp).toBe('10.0.1.80');

    // Non-existent domain returns NXDOMAIN
    const missing = simulateDnsLookup(topo, 'pc-1', 'unknown.corp.local');
    expect(missing.success).toBe(false);
    expect(missing.errorReason).toMatch(/NXDOMAIN/i);

    // Wrong DNS server fails default lookup, succeeds with overrideDnsIp
    const pc1 = topo.devices.find((d) => d.id === 'pc-1')!;
    pc1.dnsServer = '10.0.1.99';
    const failDefault = simulateDnsLookup(topo, 'pc-1', 'intranet.corp.local');
    expect(failDefault.success).toBe(false);
    expect(simulatePing(topo, 'pc-1', 'intranet.corp.local').success).toBe(false);
    // Ping by IP still succeeds
    expect(simulatePing(topo, 'pc-1', '10.0.1.80').success).toBe(true);

    const overrideOk = simulateDnsLookup(
      topo,
      'pc-1',
      'intranet.corp.local',
      '10.0.1.53'
    );
    expect(overrideOk.success).toBe(true);
    expect(overrideOk.resolvedIp).toBe('10.0.1.80');
  });
});

describe('IP Conflict Detection & ARP Table', () => {
  it('detects duplicate IPs on the same L2 segment, blocks traffic, and marks ARP conflicts', () => {
    const topo = buildBaseTopology();
    const pc2 = topo.devices.find((d) => d.id === 'pc-2')!;
    pc2.interfaces[0].ip = '192.168.10.10'; // Duplicate of PC-1

    const conflicts = detectIpConflicts(topo);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].ip).toBe('192.168.10.10');
    expect(conflicts[0].deviceIds).toEqual(['pc-1', 'pc-2']);
    expect(conflicts[0].deviceNames).toEqual(['PC-1', 'PC-2']);

    // Traffic from PC-1 fails due to conflict
    const pingRes = simulatePing(topo, 'pc-1', '10.0.1.80');
    expect(pingRes.success).toBe(false);
    expect(pingRes.errorReason).toMatch(/conflict/i);

    // ARP table on PC-1 includes router and conflicting PC-2 flagged with conflict: true
    const arp = simulateArpTable(topo, 'pc-1');
    const routerEntry = arp.find((e) => e.ip === '192.168.10.1');
    const conflictEntry = arp.find((e) => e.ip === '192.168.10.10');
    expect(routerEntry).toBeDefined();
    expect(routerEntry?.conflict).toBeUndefined();
    expect(conflictEntry).toBeDefined();
    expect(conflictEntry?.mac).toBe('00:11:22:33:44:02');
    expect(conflictEntry?.conflict).toBe(true);

    // Disconnecting PC-2 clears the conflict on the L2 broadcast domain
    topo.links.find((l) => l.id === 'l-pc2-sw1')!.up = false;
    expect(detectIpConflicts(topo)).toHaveLength(0);
    expect(simulatePing(topo, 'pc-1', '10.0.1.80').success).toBe(true);
  });
});

describe('Firewall Rule Evaluation & Multi-Hop Tracert', () => {
  it('evaluates firewall rules in order (allow/deny/disabled/CIDR/protocol/defaultAction)', () => {
    const topo = buildFirewallTopology();

    // DNS is allowed by rule r-dns
    const dnsRes = simulateDnsLookup(topo, 'pc-1', 'app.corp.local');
    expect(dnsRes.success).toBe(true);
    expect(dnsRes.resolvedIp).toBe('10.0.5.10');

    // Traffic to app.corp.local (10.0.5.10) is blocked by r-block-app
    const httpBlocked = simulateTraffic(topo, 'pc-1', 'app.corp.local', 'http');
    expect(httpBlocked.success).toBe(false);
    expect(httpBlocked.resolvedIp).toBe('10.0.5.10');
    expect(httpBlocked.blockedByDeviceId).toBe('fw-1');
    expect(httpBlocked.blockedRuleId).toBe('r-block-app');

    // Disabling the deny rule lets r-allow-servers permit traffic
    const fw = topo.devices.find((d) => d.id === 'fw-1')!;
    fw.firewallRules!.find((r) => r.id === 'r-block-app')!.enabled = false;
    const httpAllowed = simulateTraffic(topo, 'pc-1', 'app.corp.local', 'http');
    expect(httpAllowed.success).toBe(true);
    expect(httpAllowed.pathDeviceIds).toEqual([
      'pc-1',
      'sw-1',
      'fw-1',
      'sw-2',
      'srv-1',
    ]);

    // Disabling all rules falls back to firewallDefaultAction ('deny')
    for (const r of fw.firewallRules!) {
      r.enabled = false;
    }
    const defaultDenied = simulateTraffic(topo, 'pc-1', '10.0.5.10', 'icmp');
    expect(defaultDenied.success).toBe(false);
    expect(defaultDenied.blockedByDeviceId).toBe('fw-1');
    expect(defaultDenied.blockedRuleId).toBeUndefined();

    // Switching default action to 'allow' allows traffic
    fw.firewallDefaultAction = 'allow';
    expect(simulateTraffic(topo, 'pc-1', '10.0.5.10', 'icmp').success).toBe(true);
  });

  it('produces L3-only tracert hops and records timed-out hop when blocked or unreachable', () => {
    const topo = buildFirewallTopology();

    // While blocked by FW-1: hop 1 is FW-1, hop 2 times out with firewall note
    const blockedTrace = simulateTracert(topo, 'pc-1', 'app.corp.local');
    expect(blockedTrace.success).toBe(false);
    expect(blockedTrace.resolvedIp).toBe('10.0.5.10');
    expect(blockedTrace.hops).toHaveLength(2);
    expect(blockedTrace.hops[0]).toMatchObject({
      hop: 1,
      ip: '192.168.50.1',
      deviceName: 'FW-1',
      timedOut: false,
    });
    expect(blockedTrace.hops[1].timedOut).toBe(true);
    expect(blockedTrace.hops[1].note).toMatch(/FW-1/);

    // After disabling block rule: hop 1 is FW-1, hop 2 is SRV-1 (switches omitted)
    const fw = topo.devices.find((d) => d.id === 'fw-1')!;
    fw.firewallRules!.find((r) => r.id === 'r-block-app')!.enabled = false;

    const okTrace = simulateTracert(topo, 'pc-1', 'app.corp.local');
    expect(okTrace.success).toBe(true);
    expect(okTrace.hops).toHaveLength(2);
    expect(okTrace.hops[0].deviceName).toBe('FW-1');
    expect(okTrace.hops[1]).toMatchObject({
      hop: 2,
      ip: '10.0.5.10',
      deviceName: 'SRV-1',
      timedOut: false,
    });
  });

  it('routes cleanly across multiple L3 hops (router -> firewall -> server)', () => {
    const topo: NetworkTopology = {
      defaultTerminalDeviceId: 'pc-1',
      devices: [
        {
          id: 'pc-1',
          name: 'PC-1',
          type: 'pc',
          x: 80,
          y: 200,
          gateway: '192.168.1.1',
          interfaces: [
            {
              id: 'eth0',
              name: 'Eth0',
              mac: '00:00:00:00:01:01',
              ip: '192.168.1.10',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'rtr-1',
          name: 'RTR-1',
          type: 'router',
          x: 260,
          y: 200,
          interfaces: [
            {
              id: 'g0/0',
              name: 'G0/0',
              mac: '00:00:00:00:02:01',
              ip: '192.168.1.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
            {
              id: 'g0/1',
              name: 'G0/1',
              mac: '00:00:00:00:02:02',
              ip: '172.16.0.1',
              subnetMask: '255.255.255.252',
              adminUp: true,
            },
          ],
        },
        {
          id: 'fw-1',
          name: 'FW-1',
          type: 'firewall',
          x: 460,
          y: 200,
          firewallDefaultAction: 'allow',
          interfaces: [
            {
              id: 'e0',
              name: 'E0',
              mac: '00:00:00:00:03:01',
              ip: '172.16.0.2',
              subnetMask: '255.255.255.252',
              adminUp: true,
            },
            {
              id: 'e1',
              name: 'E1',
              mac: '00:00:00:00:03:02',
              ip: '10.10.0.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'srv-1',
          name: 'SRV-1',
          type: 'server',
          x: 660,
          y: 200,
          gateway: '10.10.0.1',
          interfaces: [
            {
              id: 'eth0',
              name: 'Eth0',
              mac: '00:00:00:00:04:01',
              ip: '10.10.0.10',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
      ],
      links: [
        {
          id: 'l1',
          fromDeviceId: 'pc-1',
          fromInterfaceId: 'eth0',
          toDeviceId: 'rtr-1',
          toInterfaceId: 'g0/0',
          up: true,
        },
        {
          id: 'l2',
          fromDeviceId: 'rtr-1',
          fromInterfaceId: 'g0/1',
          toDeviceId: 'fw-1',
          toInterfaceId: 'e0',
          up: true,
        },
        {
          id: 'l3',
          fromDeviceId: 'fw-1',
          fromInterfaceId: 'e1',
          toDeviceId: 'srv-1',
          toInterfaceId: 'eth0',
          up: true,
        },
      ],
    };

    const trace = simulateTracert(topo, 'pc-1', '10.10.0.10');
    expect(trace.success).toBe(true);
    expect(trace.hops.map((h) => h.deviceName)).toEqual([
      'RTR-1',
      'FW-1',
      'SRV-1',
    ]);
    expect(trace.hops.map((h) => h.ip)).toEqual([
      '192.168.1.1',
      '172.16.0.2',
      '10.10.0.10',
    ]);

    const ping = simulatePing(topo, 'pc-1', '10.10.0.10');
    expect(ping.success).toBe(true);
    expect(ping.ttl).toBe(62);
  });
});

describe('evaluateScenario', () => {
  it('evaluates ping, dns, no-ip-conflict, and traffic checks', () => {
    const initial = buildFirewallTopology();
    const scenario: Scenario = {
      id: 'test-fw',
      number: 6,
      title: 'Firewall Test',
      category: 'firewall',
      difficulty: 'Intermediate',
      ticket: 'Cannot access app.corp.local',
      goal: 'Restore HTTP and ping access to app.corp.local',
      hints: ['Hint 1', 'Hint 2', 'Hint 3'],
      solutionSummary: 'Disable r-block-app on FW-1',
      initialTopology: initial,
      checks: [
        {
          id: 'c-conflict',
          description: 'No IP conflicts',
          type: 'no-ip-conflict',
        },
        {
          id: 'c-dns',
          description: 'Resolve app.corp.local',
          type: 'dns',
          fromDeviceId: 'pc-1',
          hostname: 'app.corp.local',
          expectedIp: '10.0.5.10',
        },
        {
          id: 'c-ping',
          description: 'Ping app.corp.local',
          type: 'ping',
          fromDeviceId: 'pc-1',
          target: 'app.corp.local',
          expectSuccess: true,
        },
        {
          id: 'c-http',
          description: 'HTTP traffic to app.corp.local',
          type: 'traffic',
          fromDeviceId: 'pc-1',
          target: 'app.corp.local',
          protocol: 'http',
          expectSuccess: true,
        },
      ],
      applySolution: (topo) => {
        const next = cloneTopology(topo);
        const fw = next.devices.find((d) => d.id === 'fw-1')!;
        fw.firewallRules!.find((r) => r.id === 'r-block-app')!.enabled = false;
        return next;
      },
    };

    const before = evaluateScenario(initial, scenario);
    expect(before.passed).toBe(false);
    expect(before.outcomes.find((o) => o.checkId === 'c-conflict')?.passed).toBe(true);
    expect(before.outcomes.find((o) => o.checkId === 'c-dns')?.passed).toBe(true);
    expect(before.outcomes.find((o) => o.checkId === 'c-ping')?.passed).toBe(false);
    expect(before.outcomes.find((o) => o.checkId === 'c-http')?.passed).toBe(false);

    const fixed = scenario.applySolution(initial);
    const after = evaluateScenario(fixed, scenario);
    expect(after.passed).toBe(true);
    expect(after.outcomes.every((o) => o.passed)).toBe(true);
    expect(after.summary).toMatch(/4 checks passed/i);
  });
});

describe('Switch VLAN Isolation', () => {
  it('isolates switch ports on different VLANs and restores connectivity when VLAN matches', () => {
    const topo = buildBaseTopology();
    const sw1 = topo.devices.find((d) => d.id === 'sw-1')!;
    // Put PC-1 port on VLAN 20 while PC-2 and RTR-1 are on VLAN 10
    sw1.interfaces[0].vlan = 20; // fa0/1 -> PC-1
    sw1.interfaces[1].vlan = 10; // fa0/2 -> PC-2
    sw1.interfaces[2].vlan = 10; // fa0/3 -> RTR-1

    // PC-1 cannot reach PC-2, RTR-1, or remote WEB-1
    expect(simulatePing(topo, 'pc-1', '192.168.10.11').success).toBe(false);
    expect(simulatePing(topo, 'pc-1', '192.168.10.1').success).toBe(false);
    expect(simulatePing(topo, 'pc-1', '10.0.1.80').success).toBe(false);
    expect(simulateArpTable(topo, 'pc-1')).toHaveLength(0);

    // PC-2 on VLAN 10 can still reach RTR-1 and WEB-1
    expect(simulatePing(topo, 'pc-2', '192.168.10.1').success).toBe(true);
    expect(simulatePing(topo, 'pc-2', '10.0.1.80').success).toBe(true);

    // Duplicate IP across different VLANs does NOT conflict on L2
    const dupCrossVlan = cloneTopology(topo);
    dupCrossVlan.devices.find((d) => d.id === 'pc-2')!.interfaces[0].ip =
      '192.168.10.10';
    expect(detectIpConflicts(dupCrossVlan)).toHaveLength(0);

    // Fixing PC-1's switch port to VLAN 10 restores full connectivity
    sw1.interfaces[0].vlan = 10;
    expect(simulatePing(topo, 'pc-1', '192.168.10.11').success).toBe(true);
    expect(simulatePing(topo, 'pc-1', '192.168.10.1').success).toBe(true);
    expect(simulatePing(topo, 'pc-1', '10.0.1.80').success).toBe(true);
  });
});

describe('DHCP Release, Renew & APIPA Fallback', () => {
  function buildDhcpTopology(): NetworkTopology {
    return {
      defaultTerminalDeviceId: 'pc-1',
      devices: [
        {
          id: 'pc-1',
          name: 'PC-1',
          type: 'pc',
          x: 100,
          y: 200,
          dhcpEnabled: true,
          gateway: '',
          dnsServer: '',
          interfaces: [
            {
              id: 'eth0',
              name: 'Ethernet0',
              mac: '00:70:00:00:00:01',
              ip: '169.254.10.15',
              subnetMask: '255.255.0.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'sw-1',
          name: 'SW-1',
          type: 'switch',
          x: 260,
          y: 200,
          interfaces: [
            { id: 'fa0/1', name: 'Fa0/1', mac: 'AA:70:00:00:01:01', adminUp: true },
            { id: 'fa0/2', name: 'Fa0/2', mac: 'AA:70:00:00:01:02', adminUp: true },
            { id: 'fa0/3', name: 'Fa0/3', mac: 'AA:70:00:00:01:03', adminUp: true },
          ],
        },
        {
          id: 'dhcp-1',
          name: 'DHCP-1',
          type: 'server',
          x: 420,
          y: 120,
          gateway: '192.168.70.1',
          dhcpConfig: {
            enabled: true,
            poolStart: '192.168.70.50',
            poolEnd: '192.168.70.52',
            subnetMask: '255.255.255.0',
            gateway: '192.168.70.1',
            dnsServer: '10.0.7.10',
          },
          interfaces: [
            {
              id: 'eth0',
              name: 'Ethernet0',
              mac: '00:70:00:00:00:02',
              ip: '192.168.70.2',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'rtr-1',
          name: 'RTR-1',
          type: 'router',
          x: 420,
          y: 260,
          interfaces: [
            {
              id: 'g0/0',
              name: 'Gig0/0',
              mac: 'AA:70:00:00:02:01',
              ip: '192.168.70.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
            {
              id: 'g0/1',
              name: 'Gig0/1',
              mac: 'AA:70:00:00:02:02',
              ip: '10.0.7.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'srv-1',
          name: 'SRV-1',
          type: 'server',
          x: 620,
          y: 260,
          gateway: '10.0.7.1',
          interfaces: [
            {
              id: 'eth0',
              name: 'Ethernet0',
              mac: '00:70:00:00:00:10',
              ip: '10.0.7.10',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
      ],
      links: [
        {
          id: 'l1',
          fromDeviceId: 'pc-1',
          fromInterfaceId: 'eth0',
          toDeviceId: 'sw-1',
          toInterfaceId: 'fa0/1',
          up: true,
        },
        {
          id: 'l2',
          fromDeviceId: 'sw-1',
          fromInterfaceId: 'fa0/2',
          toDeviceId: 'dhcp-1',
          toInterfaceId: 'eth0',
          up: true,
        },
        {
          id: 'l3',
          fromDeviceId: 'sw-1',
          fromInterfaceId: 'fa0/3',
          toDeviceId: 'rtr-1',
          toInterfaceId: 'g0/0',
          up: true,
        },
        {
          id: 'l4',
          fromDeviceId: 'rtr-1',
          fromInterfaceId: 'g0/1',
          toDeviceId: 'srv-1',
          toInterfaceId: 'eth0',
          up: true,
        },
      ],
    };
  }

  it('releases and renews DHCP lease cleanly without mutating original topology', () => {
    const topo = buildDhcpTopology();
    const renew = simulateDhcpRenew(topo, 'pc-1');

    expect(renew.success).toBe(true);
    expect(renew.assignedIp).toBe('192.168.70.50');
    expect(renew.subnetMask).toBe('255.255.255.0');
    expect(renew.gateway).toBe('192.168.70.1');
    expect(renew.dnsServer).toBe('10.0.7.10');
    expect(renew.dhcpServerName).toBe('DHCP-1');
    expect(renew.dhcpServerIp).toBe('192.168.70.2');

    // Original untouched
    expect(topo.devices[0].interfaces[0].ip).toBe('169.254.10.15');
    // Renewed topology can now reach gateway and remote server
    expect(simulatePing(renew.topology, 'pc-1', '10.0.7.10').success).toBe(true);

    // Release clears IP, mask, gateway, dns
    const rel = simulateDhcpRelease(renew.topology, 'pc-1');
    expect(rel.success).toBe(true);
    const releasedPc = rel.topology.devices.find((d) => d.id === 'pc-1')!;
    expect(releasedPc.interfaces[0].ip).toBe('');
    expect(releasedPc.interfaces[0].subnetMask).toBe('');
    expect(releasedPc.gateway).toBe('');
    expect(releasedPc.dnsServer).toBe('');
    expect(releasedPc.dhcpEnabled).toBe(true);
  });

  it('falls back to deterministic APIPA when DHCP server is disabled', () => {
    const topo = buildDhcpTopology();
    topo.devices.find((d) => d.id === 'dhcp-1')!.dhcpConfig!.enabled = false;

    const res = simulateDhcpRenew(topo, 'pc-1');
    expect(res.success).toBe(false);
    expect(res.apipaFallback).toBe(true);
    expect(res.assignedIp).toMatch(/^169\.254\.10\.(\d+)$/);
    expect(res.subnetMask).toBe('255.255.0.0');
    expect(res.errorReason).toMatch(/disabled/i);

    const pc1 = res.topology.devices.find((d) => d.id === 'pc-1')!;
    expect(pc1.interfaces[0].ip).toBe(res.assignedIp);
    expect(pc1.interfaces[0].subnetMask).toBe('255.255.0.0');
    expect(pc1.gateway).toBe('');
    expect(pc1.dnsServer).toBe('');

    // Deterministic across repeated calls
    const res2 = simulateDhcpRenew(topo, 'pc-1');
    expect(res2.assignedIp).toBe(res.assignedIp);
  });

  it('falls back to APIPA when DHCP pool is exhausted', () => {
    const topo = buildDhcpTopology();
    const dhcp = topo.devices.find((d) => d.id === 'dhcp-1')!;
    // Restrict pool to a single IP already occupied by DHCP-1 itself
    dhcp.dhcpConfig!.poolStart = '192.168.70.2';
    dhcp.dhcpConfig!.poolEnd = '192.168.70.2';

    const res = simulateDhcpRenew(topo, 'pc-1');
    expect(res.success).toBe(false);
    expect(res.apipaFallback).toBe(true);
    expect(res.assignedIp).toMatch(/^169\.254\.10\./);
    expect(res.errorReason).toMatch(/exhausted/i);
  });

  it('falls back to APIPA when DHCP server is isolated on another VLAN', () => {
    const topo = buildDhcpTopology();
    const sw1 = topo.devices.find((d) => d.id === 'sw-1')!;
    sw1.interfaces[0].vlan = 20; // PC-1 on VLAN 20
    sw1.interfaces[1].vlan = 10; // DHCP-1 on VLAN 10
    sw1.interfaces[2].vlan = 10; // RTR-1 on VLAN 10

    const blocked = simulateDhcpRenew(topo, 'pc-1');
    expect(blocked.success).toBe(false);
    expect(blocked.apipaFallback).toBe(true);
    expect(blocked.assignedIp).toMatch(/^169\.254\.10\./);

    // Move PC-1 port to VLAN 10 -> DHCP succeeds
    sw1.interfaces[0].vlan = 10;
    const ok = simulateDhcpRenew(topo, 'pc-1');
    expect(ok.success).toBe(true);
    expect(ok.assignedIp).toBe('192.168.70.50');
  });

  it('supports DHCP relay across a router when remote server gateway matches router LAN IP', () => {
    const topo = buildDhcpTopology();
    // Move DHCP config from local dhcp-1 to remote srv-1 (behind rtr-1)
    topo.devices.find((d) => d.id === 'dhcp-1')!.dhcpConfig = undefined;
    topo.devices.find((d) => d.id === 'srv-1')!.dhcpConfig = {
      enabled: true,
      poolStart: '192.168.70.60',
      poolEnd: '192.168.70.70',
      subnetMask: '255.255.255.0',
      gateway: '192.168.70.1',
      dnsServer: '10.0.7.10',
    };

    const res = simulateDhcpRenew(topo, 'pc-1');
    expect(res.success).toBe(true);
    expect(res.assignedIp).toBe('192.168.70.60');
    expect(res.dhcpServerName).toBe('SRV-1');
    expect(res.dhcpServerIp).toBe('10.0.7.10');
  });

  it('fails cleanly without APIPA when primary interface link is down', () => {
    const topo = buildDhcpTopology();
    topo.links[0].up = false;

    const res = simulateDhcpRenew(topo, 'pc-1');
    expect(res.success).toBe(false);
    expect(res.apipaFallback).toBeUndefined();
    expect(res.errorReason).toMatch(/media disconnected/i);
  });
});

describe('Static Routing & getDeviceRoutes', () => {
  function buildTwoRouterStaticTopology(): NetworkTopology {
    return {
      defaultTerminalDeviceId: 'pc-1',
      devices: [
        {
          id: 'pc-1',
          name: 'PC-1',
          type: 'pc',
          x: 60,
          y: 200,
          gateway: '192.168.1.1',
          interfaces: [
            {
              id: 'eth0',
              name: 'Eth0',
              mac: '00:10:00:00:00:01',
              ip: '192.168.1.10',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'rtr-1',
          name: 'RTR-1',
          type: 'router',
          x: 240,
          y: 200,
          staticRoutes: [
            {
              id: 'sr-1',
              enabled: true,
              destination: '10.0.2.0',
              subnetMask: '255.255.255.0',
              nextHop: '172.16.0.2',
            },
          ],
          interfaces: [
            {
              id: 'g0/0',
              name: 'G0/0',
              mac: 'AA:10:00:00:01:01',
              ip: '192.168.1.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
            {
              id: 'g0/1',
              name: 'G0/1',
              mac: 'AA:10:00:00:01:02',
              ip: '172.16.0.1',
              subnetMask: '255.255.255.252',
              adminUp: true,
            },
          ],
        },
        {
          id: 'rtr-2',
          name: 'RTR-2',
          type: 'router',
          x: 440,
          y: 200,
          staticRoutes: [
            {
              id: 'sr-2',
              enabled: true,
              destination: '192.168.1.0',
              subnetMask: '255.255.255.0',
              nextHop: '172.16.0.1',
            },
          ],
          interfaces: [
            {
              id: 'g0/0',
              name: 'G0/0',
              mac: 'AA:10:00:00:02:01',
              ip: '172.16.0.2',
              subnetMask: '255.255.255.252',
              adminUp: true,
            },
            {
              id: 'g0/1',
              name: 'G0/1',
              mac: 'AA:10:00:00:02:02',
              ip: '10.0.2.1',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
        {
          id: 'srv-1',
          name: 'SRV-1',
          type: 'server',
          x: 640,
          y: 200,
          gateway: '10.0.2.1',
          interfaces: [
            {
              id: 'eth0',
              name: 'Eth0',
              mac: '00:10:00:00:00:10',
              ip: '10.0.2.10',
              subnetMask: '255.255.255.0',
              adminUp: true,
            },
          ],
        },
      ],
      links: [
        {
          id: 'l1',
          fromDeviceId: 'pc-1',
          fromInterfaceId: 'eth0',
          toDeviceId: 'rtr-1',
          toInterfaceId: 'g0/0',
          up: true,
        },
        {
          id: 'l2',
          fromDeviceId: 'rtr-1',
          fromInterfaceId: 'g0/1',
          toDeviceId: 'rtr-2',
          toInterfaceId: 'g0/0',
          up: true,
        },
        {
          id: 'l3',
          fromDeviceId: 'rtr-2',
          fromInterfaceId: 'g0/1',
          toDeviceId: 'srv-1',
          toInterfaceId: 'eth0',
          up: true,
        },
      ],
    };
  }

  it('routes multi-hop traffic when both routers have valid static routes', () => {
    const topo = buildTwoRouterStaticTopology();
    const ping = simulatePing(topo, 'pc-1', '10.0.2.10');
    expect(ping.success).toBe(true);
    expect(ping.pathDeviceIds).toEqual(['pc-1', 'rtr-1', 'rtr-2', 'srv-1']);
    expect(ping.ttl).toBe(62);

    const trace = simulateTracert(topo, 'pc-1', '10.0.2.10');
    expect(trace.success).toBe(true);
    expect(trace.hops.map((h) => h.deviceName)).toEqual(['RTR-1', 'RTR-2', 'SRV-1']);
  });

  it('fails with Destination host unreachable when route is missing or disabled (no BFS fallback)', () => {
    const topo = buildTwoRouterStaticTopology();
    const rtr1 = topo.devices.find((d) => d.id === 'rtr-1')!;

    // Disabled route
    rtr1.staticRoutes![0].enabled = false;
    const disabledRes = simulatePing(topo, 'pc-1', '10.0.2.10');
    expect(disabledRes.success).toBe(false);
    expect(disabledRes.errorReason).toMatch(/Destination host unreachable/i);

    // Empty explicit staticRoutes array
    rtr1.staticRoutes = [];
    const emptyRes = simulatePing(topo, 'pc-1', '10.0.2.10');
    expect(emptyRes.success).toBe(false);
    expect(emptyRes.errorReason).toMatch(/Destination host unreachable/i);

    // Directly connected subnet still works even with empty staticRoutes
    expect(simulatePing(topo, 'pc-1', '172.16.0.1').success).toBe(true);
  });

  it('fails when return-path static route is missing on remote router', () => {
    const topo = buildTwoRouterStaticTopology();
    const rtr2 = topo.devices.find((d) => d.id === 'rtr-2')!;
    rtr2.staticRoutes = [];

    const res = simulatePing(topo, 'pc-1', '10.0.2.10');
    expect(res.success).toBe(false);
    expect(res.errorReason).toMatch(/return path/i);
    expect(res.errorReason).toMatch(/unreachable/i);
  });

  it('selects longest-prefix match among multiple static routes', () => {
    const topo = buildTwoRouterStaticTopology();
    // Add a decoy router R-BAD (172.16.1.2) on a second link from RTR-1.
    topo.devices.find((d) => d.id === 'rtr-1')!.interfaces.push({
      id: 'g0/2',
      name: 'G0/2',
      mac: 'AA:10:00:00:01:03',
      ip: '172.16.1.1',
      subnetMask: '255.255.255.252',
      adminUp: true,
    });
    topo.devices.push({
      id: 'rtr-bad',
      name: 'RTR-BAD',
      type: 'router',
      x: 240,
      y: 340,
      staticRoutes: [],
      interfaces: [
        {
          id: 'g0/0',
          name: 'G0/0',
          mac: 'AA:10:00:00:09:01',
          ip: '172.16.1.2',
          subnetMask: '255.255.255.252',
          adminUp: true,
        },
      ],
    });
    topo.links.push({
      id: 'l-bad',
      fromDeviceId: 'rtr-1',
      fromInterfaceId: 'g0/2',
      toDeviceId: 'rtr-bad',
      toInterfaceId: 'g0/0',
      up: true,
    });

    const rtr1 = topo.devices.find((d) => d.id === 'rtr-1')!;
    // Broader /0 and /16 point to RTR-BAD; more specific /24 points to RTR-2.
    rtr1.staticRoutes = [
      {
        id: 'sr-default',
        enabled: true,
        destination: '0.0.0.0',
        subnetMask: '0.0.0.0',
        nextHop: '172.16.1.2',
      },
      {
        id: 'sr-16',
        enabled: true,
        destination: '10.0.0.0',
        subnetMask: '255.255.0.0',
        nextHop: '172.16.1.2',
      },
      {
        id: 'sr-24',
        enabled: true,
        destination: '10.0.2.0',
        subnetMask: '255.255.255.0',
        nextHop: '172.16.0.2',
      },
    ];

    // /24 wins over /16 and /0 -> succeeds via RTR-2.
    const ok = simulatePing(topo, 'pc-1', '10.0.2.10');
    expect(ok.success).toBe(true);
    expect(ok.pathDeviceIds).toEqual(['pc-1', 'rtr-1', 'rtr-2', 'srv-1']);

    // Unlisted destination falls back to 0.0.0.0/0 -> hits RTR-BAD and fails there.
    const fallback = simulatePing(topo, 'pc-1', '8.8.8.8');
    expect(fallback.success).toBe(false);
    expect(fallback.pathDeviceIds).toContain('rtr-bad');
    expect(fallback.errorReason).toMatch(/RTR-BAD/);
  });

  it('detects routing loops between static routes', () => {
    const topo = buildTwoRouterStaticTopology();
    const rtr1 = topo.devices.find((d) => d.id === 'rtr-1')!;
    const rtr2 = topo.devices.find((d) => d.id === 'rtr-2')!;
    rtr1.staticRoutes = [
      {
        id: 'sr-loop-1',
        enabled: true,
        destination: '10.99.0.0',
        subnetMask: '255.255.255.0',
        nextHop: '172.16.0.2',
      },
    ];
    rtr2.staticRoutes = [
      {
        id: 'sr-loop-2',
        enabled: true,
        destination: '10.99.0.0',
        subnetMask: '255.255.255.0',
        nextHop: '172.16.0.1',
      },
    ];

    const res = simulatePing(topo, 'pc-1', '10.99.0.5');
    expect(res.success).toBe(false);
    expect(res.errorReason).toMatch(/routing loop/i);
  });

  it('returns default, connected, and static routes from getDeviceRoutes', () => {
    const topo = buildTwoRouterStaticTopology();
    const pcRoutes = getDeviceRoutes(topo, 'pc-1');
    expect(pcRoutes.some((r) => r.type === 'default' && r.destination === '0.0.0.0' && r.gateway === '192.168.1.1')).toBe(true);
    expect(pcRoutes.some((r) => r.type === 'connected' && r.destination === '192.168.1.0' && r.gateway === 'On-link')).toBe(true);

    const rtr1 = topo.devices.find((d) => d.id === 'rtr-1')!;
    rtr1.staticRoutes!.push({
      id: 'sr-off',
      enabled: false,
      destination: '10.9.9.0',
      subnetMask: '255.255.255.0',
      nextHop: '172.16.0.2',
    });
    const rtrRoutes = getDeviceRoutes(topo, 'rtr-1');
    expect(rtrRoutes.some((r) => r.type === 'connected' && r.destination === '192.168.1.0')).toBe(true);
    expect(rtrRoutes.some((r) => r.type === 'connected' && r.destination === '172.16.0.0')).toBe(true);
    expect(rtrRoutes.some((r) => r.type === 'static' && r.destination === '10.0.2.0' && r.enabled)).toBe(true);
    expect(rtrRoutes.some((r) => r.type === 'static' && r.destination === '10.9.9.0' && !r.enabled)).toBe(true);
  });
});
