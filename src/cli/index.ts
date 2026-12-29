import type {
  CommandResult,
  Device,
  NetworkTopology,
  PacketTraceVisual,
} from '../types';
import {
  detectIpConflicts,
  isInterfaceLinkUp,
  isValidIpv4,
  simulateArpTable,
  simulateDhcpRelease,
  simulateDhcpRenew,
  simulateDnsLookup,
  simulatePing,
  simulateTracert,
  simulateTraffic,
} from '../sim';

function formatMac(mac: string): string {
  return mac.replace(/:/g, '-').toUpperCase();
}

function handleHelp(): CommandResult {
  return {
    lines: [
      'Available Network Diagnostic Commands:',
      '  ipconfig                       Display IPv4 address, subnet mask, and default gateway',
      '  ipconfig /all                  Display full adapter details (MAC, DHCP, DNS, IP conflicts)',
      '  ipconfig /release              Release current DHCP IPv4 lease',
      '  ipconfig /renew                Request or renew IPv4 configuration from DHCP server',
      '  ping <ip | hostname>           Send 4 ICMP echo requests (e.g. ping 192.168.10.1)',
      '  tracert <ip | hostname>        Trace Layer 3 route hop-by-hop (e.g. tracert 10.0.1.10)',
      '  nslookup <host> [dns-server]   Query DNS server (e.g. nslookup intranet.corp.local)',
      '  arp -a                         Show local ARP cache table and flag IP conflicts',
      '  clear                          Clear terminal output',
      '  help                           Show this command reference',
    ],
  };
}

function handleIpconfigRelease(
  topology: NetworkTopology,
  device: Device
): CommandResult {
  const res = simulateDhcpRelease(topology, device.id);
  const ifaceName = device.interfaces[0]?.name ?? 'eth0';

  if (!res.success) {
    return {
      lines: [
        '',
        'Windows IP Configuration',
        '',
        `An error occurred while releasing interface ${ifaceName}: ${res.errorReason ?? 'Unable to release IP address.'}`,
      ],
      isError: true,
    };
  }

  return {
    lines: [
      '',
      'Windows IP Configuration',
      '',
      `Ethernet adapter ${ifaceName}:`,
      '',
      '   IPv4 Address. . . . . . . . . . . : (released)',
      '   Subnet Mask . . . . . . . . . . . : ',
      '   Default Gateway . . . . . . . . . : ',
      '',
    ],
    isError: false,
    updatedTopology: res.topology,
  };
}

function handleIpconfigRenew(
  topology: NetworkTopology,
  device: Device
): CommandResult {
  const res = simulateDhcpRenew(topology, device.id);
  const ifaceName = device.interfaces[0]?.name ?? 'eth0';

  if (res.success) {
    const serverLabel = res.dhcpServerName
      ? `${res.dhcpServerName} (${res.dhcpServerIp ?? ''})`
      : (res.dhcpServerIp ?? 'DHCP Server');
    return {
      lines: [
        '',
        'Windows IP Configuration',
        '',
        `DHCP lease renewed from ${serverLabel}.`,
        '',
        `Ethernet adapter ${ifaceName}:`,
        '',
        `   IPv4 Address. . . . . . . . . . . : ${res.assignedIp ?? ''}`,
        `   Subnet Mask . . . . . . . . . . . : ${res.subnetMask ?? ''}`,
        `   Default Gateway . . . . . . . . . : ${res.gateway ?? ''}`,
        `   DNS Servers . . . . . . . . . . . : ${res.dnsServer ?? '(not configured)'}`,
        '',
      ],
      isError: false,
      updatedTopology: res.topology,
    };
  }

  if (res.apipaFallback) {
    return {
      lines: [
        '',
        'Windows IP Configuration',
        '',
        `An error occurred while renewing interface ${ifaceName}: unable to contact your DHCP server. Request has timed out.`,
        `Diagnostic: ${res.errorReason ?? 'No active DHCP server reachable.'}`,
        '',
        `Ethernet adapter ${ifaceName} (APIPA Fallback):`,
        '',
        `   Autoconfiguration IPv4 Address. . : ${res.assignedIp ?? ''}`,
        `   Subnet Mask . . . . . . . . . . . : ${res.subnetMask ?? '255.255.0.0'}`,
        '   Default Gateway . . . . . . . . . : ',
        '',
      ],
      isError: true,
      updatedTopology: res.topology,
    };
  }

  return {
    lines: [
      '',
      'Windows IP Configuration',
      '',
      `An error occurred while renewing interface ${ifaceName}: ${res.errorReason ?? 'Media disconnected.'}`,
    ],
    isError: true,
  };
}

function handleIpconfig(
  topology: NetworkTopology,
  device: Device,
  args: string[]
): CommandResult {
  let showAll = false;
  if (args.length === 1) {
    const flag = args[0].toLowerCase();
    if (flag === '/all' || flag === '-all' || flag === '--all') {
      showAll = true;
    } else if (flag === '/release' || flag === '-release' || flag === '--release') {
      return handleIpconfigRelease(topology, device);
    } else if (flag === '/renew' || flag === '-renew' || flag === '--renew') {
      return handleIpconfigRenew(topology, device);
    } else {
      return {
        lines: [
          `Error: Unrecognized option '${args[0]}'.`,
          'Usage: ipconfig [/all | /release | /renew]',
        ],
        isError: true,
      };
    }
  } else if (args.length > 1) {
    return {
      lines: ['Usage: ipconfig [/all | /release | /renew]'],
      isError: true,
    };
  }

  const conflicts = detectIpConflicts(topology);
  const lines: string[] = ['', 'Windows IP Configuration', ''];

  if (showAll) {
    lines.push(`   Host Name . . . . . . . . . . . . : ${device.name}`);
    lines.push(`   Device Role . . . . . . . . . . . : ${device.type.toUpperCase()}`);
    lines.push('');
  }

  if (device.interfaces.length === 0) {
    lines.push('No network interfaces found on this device.');
    return { lines };
  }

  for (const iface of device.interfaces) {
    const linkUp = isInterfaceLinkUp(topology, device.id, iface.id);
    const conflict = iface.ip
      ? conflicts.find(
          (c) => c.ip === iface.ip && c.deviceIds.includes(device.id)
        )
      : undefined;

    lines.push(`Ethernet adapter ${iface.name}:`);
    lines.push('');

    if (!linkUp) {
      lines.push('   Media State . . . . . . . . . . . : Media disconnected');
      if (showAll) {
        lines.push(
          `   Physical Address. . . . . . . . . : ${formatMac(iface.mac)}`
        );
        lines.push(
          `   Admin State . . . . . . . . . . . : ${iface.adminUp ? 'Enabled' : 'Disabled (Port Down)'}`
        );
        lines.push(
          `   DHCP Enabled. . . . . . . . . . . : ${device.dhcpEnabled ? 'Yes' : 'No'}`
        );
      }
      lines.push('');
      continue;
    }

    if (showAll) {
      lines.push(
        `   Physical Address. . . . . . . . . : ${formatMac(iface.mac)}`
      );
      lines.push(
        `   DHCP Enabled. . . . . . . . . . . : ${device.dhcpEnabled ? 'Yes' : 'No'}`
      );
    }

    if (iface.ip) {
      const ipDisplay = conflict ? `${iface.ip} (Duplicate)` : iface.ip;
      const isApipa = iface.ip.startsWith('169.254.');
      const ipLabel = isApipa
        ? '   Autoconfiguration IPv4 Address. . : '
        : '   IPv4 Address. . . . . . . . . . . : ';
      lines.push(`${ipLabel}${ipDisplay}`);
      lines.push(
        `   Subnet Mask . . . . . . . . . . . : ${iface.subnetMask ?? '(not set)'}`
      );
    } else {
      lines.push('   IPv4 Address. . . . . . . . . . . : (not configured)');
    }

    lines.push(
      `   Default Gateway . . . . . . . . . : ${device.gateway ?? ''}`
    );

    if (showAll) {
      lines.push(
        `   DNS Servers . . . . . . . . . . . : ${device.dnsServer || '(not configured)'}`
      );
      if (conflict) {
        const peers = conflict.deviceNames.filter((n) => n !== device.name);
        const peerList = peers.length > 0 ? peers.join(', ') : 'another host';
        lines.push(
          `   [WARNING] IP address conflict detected for ${iface.ip} (duplicate with: ${peerList})`
        );
      }
      if (iface.ip?.startsWith('169.254.')) {
        lines.push(
          '   [WARNING] APIPA address (169.254.x.x) assigned — DHCP server unreachable or disabled.'
        );
      }
    }

    lines.push('');
  }

  return { lines };
}

function handlePing(
  topology: NetworkTopology,
  sourceDeviceId: string,
  args: string[]
): CommandResult {
  if (args.length !== 1) {
    return {
      lines: [
        'Usage: ping <ip-address | hostname>',
        'Example: ping 192.168.10.1',
      ],
      isError: true,
    };
  }

  const target = args[0];
  const res = simulatePing(topology, sourceDeviceId, target);
  const packetTrace: PacketTraceVisual = {
    command: 'ping',
    target,
    success: res.success,
    pathDeviceIds:
      res.pathDeviceIds.length > 0 ? res.pathDeviceIds : [sourceDeviceId],
    blockedByDeviceId: res.blockedByDeviceId,
    errorReason: res.errorReason,
  };

  if (!res.success && !res.resolvedIp) {
    if (!isValidIpv4(target)) {
      const lines = [
        `Ping request could not find host ${target}. Please check the name and try again.`,
      ];
      if (res.errorReason) {
        lines.push(`Reason: ${res.errorReason}`);
      }
      return { lines, isError: true, packetTrace };
    }

    return {
      lines: [
        '',
        `Pinging ${target} with 32 bytes of data:`,
        res.errorReason ?? 'PING: transmit failed. General failure.',
      ],
      isError: true,
      packetTrace,
    };
  }

  const resolvedIp = res.resolvedIp ?? target;
  const header =
    res.targetInput !== resolvedIp
      ? `Pinging ${res.targetInput} [${resolvedIp}] with 32 bytes of data:`
      : `Pinging ${resolvedIp} with 32 bytes of data:`;

  const lines: string[] = ['', header];
  const sent = res.packetsSent > 0 ? res.packetsSent : 4;
  const received = res.packetsReceived;
  const lost = Math.max(0, sent - received);
  const lossPct = Math.round((lost / sent) * 100);

  if (res.success) {
    const baseRtt = Math.max(1, Math.round(res.rttMs ?? 1));
    const ttl = res.ttl ?? 64;
    const rtts = Array.from({ length: sent }, (_, idx) =>
      idx === 2 ? baseRtt + 1 : baseRtt
    );

    for (const rtt of rtts) {
      lines.push(
        `Reply from ${resolvedIp}: bytes=32 time=${rtt}ms TTL=${ttl}`
      );
    }

    const minRtt = Math.min(...rtts);
    const maxRtt = Math.max(...rtts);
    const avgRtt = Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length);

    lines.push('');
    lines.push(`Ping statistics for ${resolvedIp}:`);
    lines.push(
      `    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${lossPct}% loss),`
    );
    lines.push('Approximate round trip times in milli-seconds:');
    lines.push(
      `    Minimum = ${minRtt}ms, Maximum = ${maxRtt}ms, Average = ${avgRtt}ms`
    );

    return { lines, isError: false, packetTrace };
  }

  const lowerReason = (res.errorReason ?? '').toLowerCase();
  let packetFailureLine = 'Request timed out.';
  if (
    lowerReason.includes('disconnected') ||
    lowerReason.includes('link down') ||
    lowerReason.includes('no active') ||
    lowerReason.includes('media') ||
    lowerReason.includes('admin')
  ) {
    packetFailureLine = 'PING: transmit failed. General failure.';
  } else if (
    lowerReason.includes('unreachable') ||
    lowerReason.includes('subnet') ||
    lowerReason.includes('gateway')
  ) {
    packetFailureLine = 'Destination host unreachable.';
  }

  for (let i = 0; i < sent; i += 1) {
    lines.push(packetFailureLine);
  }

  if (res.errorReason) {
    lines.push('');
    lines.push(`Diagnostic: ${res.errorReason}`);
  }

  lines.push('');
  lines.push(`Ping statistics for ${resolvedIp}:`);
  lines.push(
    `    Packets: Sent = ${sent}, Received = ${received}, Lost = ${lost} (${lossPct}% loss),`
  );

  return { lines, isError: true, packetTrace };
}

function handleTracert(
  topology: NetworkTopology,
  sourceDeviceId: string,
  args: string[]
): CommandResult {
  if (args.length !== 1) {
    return {
      lines: [
        'Usage: tracert <ip-address | hostname>',
        'Example: tracert 10.0.1.10',
      ],
      isError: true,
    };
  }

  const target = args[0];
  const res = simulateTracert(topology, sourceDeviceId, target);
  const traffic = simulateTraffic(topology, sourceDeviceId, target, 'icmp');
  const packetTrace: PacketTraceVisual = {
    command: 'tracert',
    target,
    success: res.success,
    pathDeviceIds:
      traffic.pathDeviceIds.length > 0
        ? traffic.pathDeviceIds
        : [sourceDeviceId],
    blockedByDeviceId: traffic.blockedByDeviceId,
    errorReason: res.errorReason ?? traffic.errorReason,
  };

  if (!res.success && !res.resolvedIp && res.hops.length === 0) {
    if (!isValidIpv4(target)) {
      const lines = [`Unable to resolve target system name ${target}.`];
      if (res.errorReason) {
        lines.push(`Reason: ${res.errorReason}`);
      }
      return { lines, isError: true, packetTrace };
    }

    return {
      lines: [
        '',
        `Tracing route to ${target} over a maximum of 15 hops:`,
        `Error: ${res.errorReason ?? 'Transmit failed.'}`,
      ],
      isError: true,
      packetTrace,
    };
  }

  const headerTarget =
    res.resolvedIp && res.targetInput !== res.resolvedIp
      ? `${res.targetInput} [${res.resolvedIp}]`
      : (res.resolvedIp ?? res.targetInput);

  const lines: string[] = [
    '',
    `Tracing route to ${headerTarget}`,
    'over a maximum of 15 hops:',
    '',
  ];

  for (const hop of res.hops) {
    const hopNum = String(hop.hop).padStart(3, ' ');
    if (hop.timedOut) {
      const noteText = hop.note ? `  (${hop.note})` : '';
      lines.push(`${hopNum}     *        *        *     Request timed out.${noteText}`);
    } else {
      const ms = hop.rttMs !== undefined ? `${Math.max(1, Math.round(hop.rttMs))} ms` : '<1 ms';
      const msCol = ms.padStart(6, ' ');
      const hostDisplay =
        hop.deviceName && hop.ip
          ? `${hop.deviceName} [${hop.ip}]`
          : (hop.ip ?? hop.deviceName ?? 'unknown');
      lines.push(`${hopNum}  ${msCol}   ${msCol}   ${msCol}  ${hostDisplay}`);
    }
  }

  lines.push('');
  if (res.success) {
    lines.push('Trace complete.');
  } else {
    lines.push(
      `Trace incomplete: ${res.errorReason ?? 'Destination unreachable.'}`
    );
  }

  return { lines, isError: !res.success, packetTrace };
}

function handleNslookup(
  topology: NetworkTopology,
  sourceDeviceId: string,
  args: string[]
): CommandResult {
  if (args.length < 1 || args.length > 2) {
    return {
      lines: [
        'Usage: nslookup <hostname> [dns-server-ip]',
        'Example: nslookup intranet.corp.local',
      ],
      isError: true,
    };
  }

  const hostname = args[0];
  const overrideDns = args[1];

  if (overrideDns && !isValidIpv4(overrideDns)) {
    return {
      lines: [`Error: Invalid DNS server IP address '${overrideDns}'.`],
      isError: true,
    };
  }

  const res = simulateDnsLookup(topology, sourceDeviceId, hostname, overrideDns);
  const serverLabel = res.serverName ?? (res.serverIp || 'Unknown');
  const addressLabel = res.serverIp || '(not configured)';

  const lines: string[] = [
    `Server:  ${serverLabel}`,
    `Address:  ${addressLabel}`,
    '',
  ];

  if (res.success && res.resolvedIp) {
    lines.push('Non-authoritative answer:');
    lines.push(`Name:    ${res.hostname}`);
    lines.push(`Address:  ${res.resolvedIp}`);
    return { lines, isError: false };
  }

  const reason = res.errorReason ?? 'DNS request timed out.';
  const lower = reason.toLowerCase();
  if (
    lower.includes('nxdomain') ||
    lower.includes('not found') ||
    lower.includes('no record') ||
    lower.includes('non-existent')
  ) {
    lines.push(`*** ${serverLabel} can't find ${res.hostname}: Non-existent domain`);
  } else {
    lines.push('DNS request timed out.');
    lines.push(`*** Request to ${serverLabel} failed: ${reason}`);
  }

  return { lines, isError: true };
}

function handleArp(
  topology: NetworkTopology,
  device: Device,
  args: string[]
): CommandResult {
  if (args.length !== 1 || args[0].toLowerCase() !== '-a') {
    return {
      lines: [
        'Usage: arp -a',
        'Displays current ARP entries for the active interface.',
      ],
      isError: true,
    };
  }

  const activeIface = device.interfaces.find(
    (iface) => iface.ip && isInterfaceLinkUp(topology, device.id, iface.id)
  );

  if (!activeIface || !activeIface.ip) {
    return {
      lines: ['No ARP Entries Found (network interface is disconnected).'],
      isError: false,
    };
  }

  const entries = simulateArpTable(topology, device.id);
  const lines: string[] = ['', `Interface: ${activeIface.ip}`];

  if (entries.length === 0) {
    lines.push('  No ARP Entries Found.');
    return { lines, isError: false };
  }

  lines.push('  Internet Address      Physical Address      Type');
  let hasConflict = false;

  for (const entry of entries) {
    const ipCol = entry.ip.padEnd(22, ' ');
    const macCol = formatMac(entry.mac).padEnd(22, ' ');
    const typeCol = entry.type.padEnd(10, ' ');
    const conflictTag = entry.conflict ? '[CONFLICT]' : '';
    if (entry.conflict) {
      hasConflict = true;
    }
    lines.push(`  ${ipCol}${macCol}${typeCol}${conflictTag}`.trimEnd());
  }

  if (hasConflict) {
    lines.push('');
    lines.push(
      '[WARNING] Duplicate IP address detected on local network segment ([CONFLICT]).'
    );
  }

  return { lines, isError: false };
}

export function executeCommand(
  topology: NetworkTopology,
  sourceDeviceId: string,
  rawInput: string
): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { lines: [] };
  }

  const device = topology.devices.find((d) => d.id === sourceDeviceId);
  if (!device) {
    return {
      lines: [`Error: Device '${sourceDeviceId}' not found in topology.`],
      isError: true,
    };
  }

  const tokens = trimmed.split(/\s+/);
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  switch (command) {
    case 'clear':
    case 'cls':
      return { lines: [], clearScreen: true };
    case 'help':
    case '?':
      return handleHelp();
    case 'ipconfig':
      return handleIpconfig(topology, device, args);
    case 'ping':
      return handlePing(topology, sourceDeviceId, args);
    case 'tracert':
      return handleTracert(topology, sourceDeviceId, args);
    case 'nslookup':
      return handleNslookup(topology, sourceDeviceId, args);
    case 'arp':
      return handleArp(topology, device, args);
    default:
      return {
        lines: [
          `'${tokens[0]}' is not recognized as an internal or external command.`,
          "Type 'help' to see available commands.",
        ],
        isError: true,
      };
  }
}
