import { describe, expect, it } from 'vitest';
import { executeCommand } from './index';
import { getScenarioById, SCENARIOS } from '../scenarios';
import { cloneTopology } from '../sim';

describe('CLI command executor', () => {
  const s1 = SCENARIOS[0]; // Link down
  const s3 = SCENARIOS[2]; // Wrong gateway
  const s4 = SCENARIOS[3]; // Wrong DNS
  const s5 = SCENARIOS[4]; // IP conflict
  const s6 = SCENARIOS[5]; // Firewall block
  const s7 = SCENARIOS[6]; // DHCP / APIPA

  it('handles empty and whitespace-only input gracefully', () => {
    expect(executeCommand(s1.initialTopology, 'pc-1', '')).toEqual({
      lines: [],
    });
    expect(executeCommand(s1.initialTopology, 'pc-1', '   \t  ')).toEqual({
      lines: [],
    });
  });

  it('handles clear and help commands (case-insensitive)', () => {
    expect(executeCommand(s1.initialTopology, 'pc-1', 'CLEAR')).toEqual({
      lines: [],
      clearScreen: true,
    });

    const helpRes = executeCommand(s1.initialTopology, 'pc-1', '  HeLp  ');
    expect(helpRes.isError).toBeFalsy();
    const joined = helpRes.lines.join('\n');
    expect(joined).toContain('ipconfig');
    expect(joined).toContain('ipconfig /release');
    expect(joined).toContain('ipconfig /renew');
    expect(joined).toContain('ping');
    expect(joined).toContain('tracert');
    expect(joined).toContain('nslookup');
    expect(joined).toContain('curl');
    expect(joined).toContain('route print');
    expect(joined).toContain('arp -a');
    expect(joined).toContain('clear');
  });

  it('returns error for unknown command, missing args, and unknown device', () => {
    const unknownCmd = executeCommand(s1.initialTopology, 'pc-1', 'foobar');
    expect(unknownCmd.isError).toBe(true);
    expect(unknownCmd.lines.join('\n')).toContain('foobar');

    expect(executeCommand(s1.initialTopology, 'pc-1', 'ping').isError).toBe(true);
    expect(executeCommand(s1.initialTopology, 'pc-1', 'tracert').isError).toBe(true);
    expect(executeCommand(s1.initialTopology, 'pc-1', 'nslookup').isError).toBe(true);
    expect(executeCommand(s1.initialTopology, 'pc-1', 'arp').isError).toBe(true);
    expect(executeCommand(s1.initialTopology, 'pc-1', 'ipconfig /bad').isError).toBe(true);

    const badDev = executeCommand(s1.initialTopology, 'no-such-pc', 'ipconfig');
    expect(badDev.isError).toBe(true);
  });

  it('formats ipconfig and ipconfig /all for disconnected and connected states', () => {
    const downRes = executeCommand(s1.initialTopology, 'pc-1', 'ipconfig');
    expect(downRes.isError).toBeFalsy();
    expect(downRes.lines.join('\n')).toContain('Media disconnected');

    const fixedS1 = s1.applySolution(cloneTopology(s1.initialTopology));
    const upRes = executeCommand(fixedS1, 'pc-1', 'ipconfig');
    const upText = upRes.lines.join('\n');
    expect(upText).toContain('192.168.1.10');
    expect(upText).toContain('255.255.255.0');
    expect(upText).toContain('192.168.1.1');

    const allRes = executeCommand(fixedS1, 'pc-1', 'IPCONFIG /ALL');
    const allText = allRes.lines.join('\n');
    expect(allText).toContain('00-1A-2B-01-00-01');
    expect(allText).toContain('DHCP Enabled');
    expect(allText).toContain('10.0.0.10');
  });

  it('shows IP conflict warning in ipconfig /all and [CONFLICT] in arp -a', () => {
    const ipAll = executeCommand(s5.initialTopology, 'pc-1', 'ipconfig /all');
    const ipAllText = ipAll.lines.join('\n');
    expect(ipAllText).toContain('(Duplicate)');
    expect(ipAllText).toContain('[WARNING]');
    expect(ipAllText).toContain('PC-2');

    const arpRes = executeCommand(s5.initialTopology, 'pc-1', 'ARP -A');
    expect(arpRes.isError).toBeFalsy();
    const arpText = arpRes.lines.join('\n');
    expect(arpText).toContain('Interface: 192.168.40.10');
    expect(arpText).toContain('Internet Address');
    expect(arpText).toContain('[CONFLICT]');
  });

  it('formats ping success and failure outputs accurately', () => {
    // Local LAN ping succeeds in Scenario 3
    const okPing = executeCommand(s3.initialTopology, 'pc-1', 'ping 192.168.20.16');
    expect(okPing.isError).toBe(false);
    const okText = okPing.lines.join('\n');
    expect(okText).toContain('Pinging 192.168.20.16 with 32 bytes of data:');
    expect(okText).toContain('Reply from 192.168.20.16: bytes=32');
    expect(okText).toContain('Sent = 4, Received = 4, Lost = 0 (0% loss)');

    // Remote ping fails in Scenario 3 (wrong gateway)
    const failPing = executeCommand(s3.initialTopology, 'pc-1', 'ping 10.0.2.10');
    expect(failPing.isError).toBe(true);
    expect(failPing.lines.join('\n')).toContain('Sent = 4, Received = 0, Lost = 4 (100% loss)');

    // Hostname ping fails in Scenario 4 (wrong DNS), succeeds after fix
    const dnsFailPing = executeCommand(s4.initialTopology, 'pc-1', 'ping intranet.corp.local');
    expect(dnsFailPing.isError).toBe(true);
    expect(dnsFailPing.lines.join('\n')).toContain('could not find host intranet.corp.local');

    const fixedS4 = s4.applySolution(cloneTopology(s4.initialTopology));
    const dnsOkPing = executeCommand(fixedS4, 'pc-1', 'ping intranet.corp.local');
    expect(dnsOkPing.isError).toBe(false);
    expect(dnsOkPing.lines.join('\n')).toContain('Pinging intranet.corp.local [10.0.3.80]');
  });

  it('formats tracert hops on success and timed-out hops on failure', () => {
    const blockedTrace = executeCommand(s6.initialTopology, 'pc-1', 'tracert 10.0.5.10');
    expect(blockedTrace.isError).toBe(true);
    const blockedText = blockedTrace.lines.join('\n');
    expect(blockedText).toContain('Tracing route to 10.0.5.10');
    expect(blockedText).toContain('Request timed out.');

    const fixedS6 = s6.applySolution(cloneTopology(s6.initialTopology));
    const okTrace = executeCommand(fixedS6, 'pc-1', 'tracert app.corp.local');
    expect(okTrace.isError).toBe(false);
    const okText = okTrace.lines.join('\n');
    expect(okText).toContain('Tracing route to app.corp.local [10.0.5.10]');
    expect(okText).toContain('FW-1');
    expect(okText).toContain('SRV-1');
    expect(okText).toContain('Trace complete.');
  });

  it('formats nslookup with default DNS, override DNS, timeout, and NXDOMAIN', () => {
    // Scenario 4 initial: default DNS 10.0.3.99 fails
    const failNs = executeCommand(s4.initialTopology, 'pc-1', 'nslookup intranet.corp.local');
    expect(failNs.isError).toBe(true);
    expect(failNs.lines.join('\n')).toContain('10.0.3.99');

    // Override DNS server 10.0.3.53 succeeds even before fix
    const overrideNs = executeCommand(
      s4.initialTopology,
      'pc-1',
      'nslookup intranet.corp.local 10.0.3.53'
    );
    expect(overrideNs.isError).toBe(false);
    const overrideText = overrideNs.lines.join('\n');
    expect(overrideText).toContain('Non-authoritative answer:');
    expect(overrideText).toContain('intranet.corp.local');
    expect(overrideText).toContain('10.0.3.80');

    // Unknown hostname returns Non-existent domain
    const nxNs = executeCommand(
      s4.initialTopology,
      'pc-1',
      'nslookup unknown.corp.local 10.0.3.53'
    );
    expect(nxNs.isError).toBe(true);
    expect(nxNs.lines.join('\n')).toContain('Non-existent domain');

    // Invalid override DNS server IP
    const badDnsIp = executeCommand(
      s4.initialTopology,
      'pc-1',
      'nslookup intranet.corp.local not-an-ip'
    );
    expect(badDnsIp.isError).toBe(true);
  });

  it('reports empty ARP message when interface is disconnected', () => {
    const s1ById = getScenarioById('scenario-1-link-down');
    expect(s1ById).toBeDefined();
    const res = executeCommand(s1ById!.initialTopology, 'pc-1', 'arp -a');
    expect(res.isError).toBe(false);
    expect(res.lines.join('\n')).toContain('disconnected');
  });

  it('supports ipconfig /release and ipconfig /renew (APIPA fallback & lease success)', () => {
    // Initial Scenario 7: APIPA warning in ipconfig /all
    const apipaAll = executeCommand(s7.initialTopology, 'pc-1', 'ipconfig /all');
    expect(apipaAll.lines.join('\n')).toContain('169.254.10.15');
    expect(apipaAll.lines.join('\n')).toContain('APIPA');

    // Release clears IP/mask/gateway/dns and returns updatedTopology
    const releaseRes = executeCommand(s7.initialTopology, 'pc-1', 'ipconfig /release');
    expect(releaseRes.isError).toBe(false);
    expect(releaseRes.updatedTopology).toBeDefined();
    const releasedPc = releaseRes.updatedTopology!.devices.find((d) => d.id === 'pc-1')!;
    expect(releasedPc.interfaces[0].ip).toBe('');
    expect(releasedPc.gateway).toBe('');

    // Renew while DHCP-1 is disabled -> APIPA fallback error + updatedTopology
    const failRenew = executeCommand(releaseRes.updatedTopology!, 'pc-1', 'ipconfig /renew');
    expect(failRenew.isError).toBe(true);
    expect(failRenew.updatedTopology).toBeDefined();
    expect(failRenew.lines.join('\n')).toContain('169.254.');
    const apipaPc = failRenew.updatedTopology!.devices.find((d) => d.id === 'pc-1')!;
    expect(apipaPc.interfaces[0].ip?.startsWith('169.254.')).toBe(true);

    // Enable DHCP-1, then ipconfig /renew obtains a real lease
    const dhcpEnabledTopo = cloneTopology(failRenew.updatedTopology!);
    dhcpEnabledTopo.devices.find((d) => d.id === 'dhcp-1')!.dhcpConfig!.enabled = true;
    const okRenew = executeCommand(dhcpEnabledTopo, 'pc-1', 'IPCONFIG /RENEW');
    expect(okRenew.isError).toBe(false);
    expect(okRenew.updatedTopology).toBeDefined();
    expect(okRenew.lines.join('\n')).toContain('192.168.70.50');
    expect(okRenew.lines.join('\n')).toContain('192.168.70.1');
    const leasedPc = okRenew.updatedTopology!.devices.find((d) => d.id === 'pc-1')!;
    expect(leasedPc.interfaces[0].ip).toBe('192.168.70.50');
    expect(leasedPc.gateway).toBe('192.168.70.1');
    expect(leasedPc.dnsServer).toBe('10.0.7.10');
  });

  it('attaches packetTrace metadata to both ping and tracert results', () => {
    // Blocked ping in Scenario 6
    const blockedPing = executeCommand(s6.initialTopology, 'pc-1', 'ping 10.0.5.10');
    expect(blockedPing.packetTrace).toBeDefined();
    expect(blockedPing.packetTrace?.command).toBe('ping');
    expect(blockedPing.packetTrace?.target).toBe('10.0.5.10');
    expect(blockedPing.packetTrace?.success).toBe(false);
    expect(blockedPing.packetTrace?.blockedByDeviceId).toBe('fw-1');
    expect(blockedPing.packetTrace?.pathDeviceIds).toContain('pc-1');
    expect(blockedPing.packetTrace?.pathDeviceIds).toContain('fw-1');

    // Blocked tracert in Scenario 6
    const blockedTracert = executeCommand(s6.initialTopology, 'pc-1', 'tracert 10.0.5.10');
    expect(blockedTracert.packetTrace).toBeDefined();
    expect(blockedTracert.packetTrace?.command).toBe('tracert');
    expect(blockedTracert.packetTrace?.success).toBe(false);
    expect(blockedTracert.packetTrace?.blockedByDeviceId).toBe('fw-1');
    expect(blockedTracert.packetTrace?.pathDeviceIds).toContain('fw-1');

    // Successful ping & tracert after Scenario 6 fix
    const fixedS6 = s6.applySolution(cloneTopology(s6.initialTopology));
    const okPing = executeCommand(fixedS6, 'pc-1', 'ping app.corp.local');
    expect(okPing.packetTrace?.command).toBe('ping');
    expect(okPing.packetTrace?.success).toBe(true);
    expect(okPing.packetTrace?.pathDeviceIds).toEqual([
      'pc-1',
      'sw-1',
      'fw-1',
      'sw-2',
      'srv-1',
    ]);

    const okTracert = executeCommand(fixedS6, 'pc-1', 'tracert app.corp.local');
    expect(okTracert.packetTrace?.command).toBe('tracert');
    expect(okTracert.packetTrace?.success).toBe(true);
    expect(okTracert.packetTrace?.pathDeviceIds).toEqual([
      'pc-1',
      'sw-1',
      'fw-1',
      'sw-2',
      'srv-1',
    ]);
  });

  it('supports curl with URL stripping, firewall blocking, DNS failure, and packetTrace', () => {
    // Missing arg -> usage error
    expect(executeCommand(s6.initialTopology, 'pc-1', 'curl').isError).toBe(true);

    // Blocked by firewall in Scenario 6
    const blocked = executeCommand(
      s6.initialTopology,
      'pc-1',
      'curl http://app.corp.local:8080/health?v=1'
    );
    expect(blocked.isError).toBe(true);
    expect(blocked.lines.join('\n')).toContain('Failed to connect to app.corp.local [10.0.5.10]');
    expect(blocked.packetTrace).toMatchObject({
      command: 'curl',
      target: 'app.corp.local',
      success: false,
      blockedByDeviceId: 'fw-1',
    });

    // Allowed after Scenario 6 fix (also strips https://, port, path)
    const fixedS6 = s6.applySolution(cloneTopology(s6.initialTopology));
    const ok = executeCommand(fixedS6, 'pc-1', 'curl https://app.corp.local:443/index.html');
    expect(ok.isError).toBe(false);
    expect(ok.lines.join('\n')).toContain('HTTP/1.1 200 OK');
    expect(ok.lines.join('\n')).toContain('app.corp.local (10.0.5.10)');
    expect(ok.packetTrace).toMatchObject({
      command: 'curl',
      target: 'app.corp.local',
      success: true,
    });
    expect(ok.packetTrace?.pathDeviceIds).toEqual([
      'pc-1',
      'sw-1',
      'fw-1',
      'sw-2',
      'srv-1',
    ]);

    // DNS failure in Scenario 4
    const dnsFail = executeCommand(s4.initialTopology, 'pc-1', 'curl http://intranet.corp.local/login');
    expect(dnsFail.isError).toBe(true);
    expect(dnsFail.lines.join('\n')).toContain('Could not resolve host: intranet.corp.local');
    expect(dnsFail.packetTrace).toMatchObject({
      command: 'curl',
      target: 'intranet.corp.local',
      success: false,
    });
  });

  it('formats route print for PCs and routers with connected, default, and static routes', () => {
    expect(executeCommand(s3.initialTopology, 'pc-1', 'route').isError).toBe(true);
    expect(executeCommand(s3.initialTopology, 'pc-1', 'route show').isError).toBe(true);

    // PC shows default gateway 0.0.0.0 and connected subnet
    const pcRes = executeCommand(s3.initialTopology, 'pc-1', 'ROUTE PRINT');
    expect(pcRes.isError).toBe(false);
    const pcText = pcRes.lines.join('\n');
    expect(pcText).toContain('IPv4 Route Table');
    expect(pcText).toContain('0.0.0.0');
    expect(pcText).toContain('192.168.20.0');
    expect(pcText).toContain('On-link');

    // Router shows connected routes plus enabled & disabled static routes
    const rtrTopo = cloneTopology(s3.initialTopology);
    const rtr = rtrTopo.devices.find((d) => d.type === 'router')!;
    rtr.staticRoutes = [
      {
        id: 'sr-en',
        enabled: true,
        destination: '172.20.0.0',
        subnetMask: '255.255.0.0',
        nextHop: '10.0.2.1',
      },
      {
        id: 'sr-dis',
        enabled: false,
        destination: '172.30.0.0',
        subnetMask: '255.255.0.0',
        nextHop: '10.0.2.1',
      },
    ];
    const rtrRes = executeCommand(rtrTopo, rtr.id, 'route print');
    expect(rtrRes.isError).toBe(false);
    const rtrText = rtrRes.lines.join('\n');
    expect(rtrText).toContain('172.20.0.0');
    expect(rtrText).toContain('172.30.0.0');
    expect(rtrText).toContain('[disabled]');
  });
});
