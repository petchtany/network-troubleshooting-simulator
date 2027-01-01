import type {
  Device,
  NetworkLink,
  NetworkTopology,
} from '../types';

const IPV4_REGEX = /^(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/;

export function cloneTopology(topology: NetworkTopology): NetworkTopology {
  const devices: Device[] = topology.devices.map((device) => ({
    ...device,
    interfaces: device.interfaces.map((iface) => ({ ...iface })),
    ...(device.dnsRecords
      ? { dnsRecords: device.dnsRecords.map((rec) => ({ ...rec })) }
      : {}),
    ...(device.dhcpConfig ? { dhcpConfig: { ...device.dhcpConfig } } : {}),
    ...(device.firewallRules
      ? { firewallRules: device.firewallRules.map((rule) => ({ ...rule })) }
      : {}),
    ...(device.staticRoutes
      ? { staticRoutes: device.staticRoutes.map((route) => ({ ...route })) }
      : {}),
  }));

  const links: NetworkLink[] = topology.links.map((link) => ({ ...link }));

  return {
    devices,
    links,
    defaultTerminalDeviceId: topology.defaultTerminalDeviceId,
  };
}

export function isValidIpv4(ip: string): boolean {
  const match = IPV4_REGEX.exec(ip);
  if (!match) {
    return false;
  }
  for (let i = 1; i <= 4; i++) {
    const octet = Number(match[i]);
    if (octet < 0 || octet > 255) {
      return false;
    }
  }
  return true;
}

export function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  );
}

export function intToIpv4(num: number): string {
  const unsigned = num >>> 0;
  return [
    (unsigned >>> 24) & 255,
    (unsigned >>> 16) & 255,
    (unsigned >>> 8) & 255,
    unsigned & 255,
  ].join('.');
}

export function isValidSubnetMask(mask: string): boolean {
  if (!isValidIpv4(mask)) {
    return false;
  }
  const maskInt = ipv4ToInt(mask);
  if (maskInt === 0) {
    return false;
  }
  const inverted = (~maskInt) >>> 0;
  return (((inverted + 1) & inverted) >>> 0) === 0;
}

export function maskToCidr(mask: string): number {
  if (!isValidSubnetMask(mask)) {
    return -1;
  }
  let value = ipv4ToInt(mask);
  let bits = 0;
  while (value !== 0) {
    bits += value & 1;
    value >>>= 1;
  }
  return bits;
}

export function isSameSubnet(ipA: string, ipB: string, mask: string): boolean {
  if (!isValidIpv4(ipA) || !isValidIpv4(ipB) || !isValidSubnetMask(mask)) {
    return false;
  }
  const maskInt = ipv4ToInt(mask);
  return (
    ((ipv4ToInt(ipA) & maskInt) >>> 0) === ((ipv4ToInt(ipB) & maskInt) >>> 0)
  );
}

export function matchesIpOrCidr(ip: string, pattern: string): boolean {
  if (!isValidIpv4(ip)) {
    return false;
  }
  const normalized = pattern.trim().toLowerCase();
  if (normalized === 'any' || normalized === '*') {
    return true;
  }
  if (normalized.includes('/')) {
    const parts = normalized.split('/');
    if (parts.length !== 2) {
      return false;
    }
    const [networkIp, prefixRaw] = parts;
    if (!isValidIpv4(networkIp) || !/^\d+$/.test(prefixRaw)) {
      return false;
    }
    const prefix = Number(prefixRaw);
    if (prefix < 0 || prefix > 32) {
      return false;
    }
    if (prefix === 0) {
      return true;
    }
    const maskInt = (0xffffffff << (32 - prefix)) >>> 0;
    return (
      ((ipv4ToInt(ip) & maskInt) >>> 0) ===
      ((ipv4ToInt(networkIp) & maskInt) >>> 0)
    );
  }
  if (!isValidIpv4(normalized)) {
    return false;
  }
  return ip === normalized;
}
