import { describe, expect, it } from 'vitest';
import { getScenarioById, SCENARIOS } from './index';
import {
  cloneTopology,
  detectIpConflicts,
  evaluateScenario,
  getDeviceRoutes,
  simulateDhcpRenew,
  simulateDnsLookup,
  simulatePing,
  simulateTraffic,
} from '../sim';
import type { DeviceType } from '../types';

describe('IT Support Troubleshooting Scenarios', () => {
  it('provides exactly 16 well-formed scenarios covering all 5 device types', () => {
    expect(SCENARIOS).toHaveLength(16);

    const seenIds = new Set<string>();
    const seenDeviceTypes = new Set<DeviceType>();
    let hasDhcpServer = false;
    let hasDnsServer = false;

    SCENARIOS.forEach((scenario, idx) => {
      expect(scenario.number).toBe(idx + 1);
      expect(seenIds.has(scenario.id)).toBe(false);
      seenIds.add(scenario.id);
      expect(getScenarioById(scenario.id)).toBe(scenario);

      expect(scenario.title.trim().length).toBeGreaterThan(0);
      expect(scenario.ticket.trim().length).toBeGreaterThan(0);
      expect(scenario.goal.trim().length).toBeGreaterThan(0);
      expect(scenario.solutionSummary.trim().length).toBeGreaterThan(0);
      expect(scenario.hints).toHaveLength(3);

      // Verify full English localization
      expect(scenario.en).toBeDefined();
      const en = scenario.en!;
      expect(en.title.trim().length).toBeGreaterThan(0);
      expect(en.ticket.trim().length).toBeGreaterThan(0);
      expect(en.goal.trim().length).toBeGreaterThan(0);
      expect(en.solutionSummary.trim().length).toBeGreaterThan(0);
      expect(en.hints).toHaveLength(3);
      for (const hint of en.hints) {
        expect(hint.trim().length).toBeGreaterThan(0);
      }
      for (const check of scenario.checks) {
        expect(en.checkDescriptions[check.id]?.trim().length).toBeGreaterThan(0);
      }

      const { devices, links, defaultTerminalDeviceId } =
        scenario.initialTopology;
      expect(devices.some((d) => d.id === defaultTerminalDeviceId)).toBe(true);

      const macs = new Set<string>();
      for (const device of devices) {
        seenDeviceTypes.add(device.type);
        expect(device.x).toBeGreaterThanOrEqual(70);
        expect(device.x).toBeLessThanOrEqual(730);
        expect(device.y).toBeGreaterThanOrEqual(70);
        expect(device.y).toBeLessThanOrEqual(330);

        if (device.dhcpConfig) hasDhcpServer = true;
        if (device.dnsRecords && device.dnsRecords.length > 0) {
          hasDnsServer = true;
        }

        if (device.notes && device.notes.trim().length > 0) {
          expect(en.deviceNotes?.[device.id]?.trim().length).toBeGreaterThan(0);
        }
        if (device.firewallRules) {
          for (const rule of device.firewallRules) {
            if (rule.description && rule.description.trim().length > 0) {
              expect(
                en.firewallRuleDescriptions?.[rule.id]?.trim().length
              ).toBeGreaterThan(0);
            }
          }
        }
        for (const iface of device.interfaces) {
          expect(macs.has(iface.mac)).toBe(false);
          macs.add(iface.mac);
        }
      }

      for (const link of links) {
        const fromDev = devices.find((d) => d.id === link.fromDeviceId);
        const toDev = devices.find((d) => d.id === link.toDeviceId);
        expect(fromDev).toBeDefined();
        expect(toDev).toBeDefined();
        expect(
          fromDev?.interfaces.some((i) => i.id === link.fromInterfaceId)
        ).toBe(true);
        expect(
          toDev?.interfaces.some((i) => i.id === link.toInterfaceId)
        ).toBe(true);
      }
    });

    expect(seenDeviceTypes).toEqual(
      new Set<DeviceType>(['pc', 'switch', 'router', 'firewall', 'server'])
    );
    expect(hasDhcpServer).toBe(true);
    expect(hasDnsServer).toBe(true);
    expect(getScenarioById('non-existent')).toBeUndefined();
  });

  describe.each(SCENARIOS)(
    'Scenario $number: $title',
    (scenario) => {
      it('fails evaluateScenario on initialTopology', () => {
        const result = evaluateScenario(scenario.initialTopology, scenario);
        expect(result.passed).toBe(false);
        expect(result.outcomes.some((o) => !o.passed)).toBe(true);
      });

      it('passes evaluateScenario after applying applySolution without mutating input', () => {
        const inputCopy = cloneTopology(scenario.initialTopology);
        const beforeSnapshot = JSON.stringify(inputCopy);
        const solved = scenario.applySolution(inputCopy);

        // Must be pure (no mutation of inputCopy or initialTopology)
        expect(JSON.stringify(inputCopy)).toBe(beforeSnapshot);
        expect(inputCopy).toEqual(scenario.initialTopology);
        expect(solved).not.toBe(inputCopy);

        const result = evaluateScenario(solved, scenario);
        expect(result.passed).toBe(true);
        expect(result.outcomes.every((o) => o.passed)).toBe(true);
      });
    }
  );

  it('verifies scenario-specific diagnostic behaviors', () => {
    // Scenario 3: local LAN ping works while remote fails
    const s3 = getScenarioById('scenario-3-default-gateway')!;
    expect(simulatePing(s3.initialTopology, 'pc-1', '192.168.20.16').success).toBe(true);
    expect(simulatePing(s3.initialTopology, 'pc-1', '10.0.2.10').success).toBe(false);

    // Scenario 4: ping by IP works while hostname fails
    const s4 = getScenarioById('scenario-4-dns')!;
    expect(simulatePing(s4.initialTopology, 'pc-1', '10.0.3.80').success).toBe(true);
    expect(simulatePing(s4.initialTopology, 'pc-1', 'intranet.corp.local').success).toBe(false);

    // Scenario 5: IP conflict detected on 192.168.40.10
    const s5 = getScenarioById('scenario-5-ip-conflict')!;
    const conflicts = detectIpConflicts(s5.initialTopology);
    expect(conflicts.some((c) => c.ip === '192.168.40.10')).toBe(true);

    // Scenario 6: DNS works while ping is blocked by fw-1; switching fw-r2 to allow also passes
    const s6 = getScenarioById('scenario-6-firewall')!;
    const dnsRes = simulateDnsLookup(s6.initialTopology, 'pc-1', 'app.corp.local');
    expect(dnsRes.success).toBe(true);
    expect(dnsRes.resolvedIp).toBe('10.0.5.10');

    const pingBlocked = simulatePing(s6.initialTopology, 'pc-1', 'app.corp.local');
    expect(pingBlocked.success).toBe(false);
    expect(pingBlocked.blockedByDeviceId).toBe('fw-1');
    expect(pingBlocked.blockedRuleId).toBe('fw-r2');

    const allowFix = cloneTopology(s6.initialTopology);
    const fwRule = allowFix.devices
      .find((d) => d.id === 'fw-1')
      ?.firewallRules?.find((r) => r.id === 'fw-r2');
    expect(fwRule).toBeDefined();
    fwRule!.action = 'allow';
    expect(evaluateScenario(allowFix, s6).passed).toBe(true);

    // Scenario 7: PC-1 starts with APIPA and DHCP-1 disabled
    const s7 = getScenarioById('scenario-7-dhcp-apipa')!;
    expect(
      s7.initialTopology.devices.find((d) => d.id === 'pc-1')?.interfaces[0].ip
    ).toBe('169.254.10.15');
    expect(
      s7.initialTopology.devices.find((d) => d.id === 'dhcp-1')?.dhcpConfig?.enabled
    ).toBe(false);

    // Scenario 8: DNS resolves stale .99 while direct ping to CRM-1 (.20) works
    const s8 = getScenarioById('scenario-8-stale-dns')!;
    const staleDns = simulateDnsLookup(s8.initialTopology, 'pc-1', 'crm.corp.local');
    expect(staleDns.success).toBe(true);
    expect(staleDns.resolvedIp).toBe('10.0.8.99');
    expect(simulatePing(s8.initialTopology, 'pc-1', '10.0.8.20').success).toBe(true);
    expect(simulatePing(s8.initialTopology, 'pc-1', 'crm.corp.local').success).toBe(false);

    // Scenario 9: PC-2 (VLAN 10) works while PC-1 (VLAN 20) is isolated from VLAN 10
    const s9 = getScenarioById('scenario-9-vlan-mismatch')!;
    expect(simulatePing(s9.initialTopology, 'pc-2', '192.168.90.1').success).toBe(true);
    expect(simulatePing(s9.initialTopology, 'pc-2', '10.0.9.10').success).toBe(true);
    expect(simulatePing(s9.initialTopology, 'pc-1', '192.168.90.11').success).toBe(false);
    expect(simulatePing(s9.initialTopology, 'pc-1', '192.168.90.1').success).toBe(false);

    // Scenario 10: Fixing PC-1 alone breaks on renew; applySolution persists across renew
    const s10 = getScenarioById('scenario-10-wrong-dhcp-options')!;
    const pcOnlyFix = cloneTopology(s10.initialTopology);
    const pc10 = pcOnlyFix.devices.find((d) => d.id === 'pc-1')!;
    pc10.gateway = '192.168.100.1';
    pc10.dnsServer = '10.0.10.10';
    expect(evaluateScenario(pcOnlyFix, s10).passed).toBe(true);
    const afterBadRenew = simulateDhcpRenew(pcOnlyFix, 'pc-1').topology;
    expect(evaluateScenario(afterBadRenew, s10).passed).toBe(false);
    const s10Solved = s10.applySolution(s10.initialTopology);
    expect(evaluateScenario(simulateDhcpRenew(s10Solved, 'pc-1').topology, s10).passed).toBe(true);

    // Scenario 11: Return path fails on SRV-1 while healthy SRV-2 works
    const s11 = getScenarioById('scenario-11-return-path')!;
    expect(simulatePing(s11.initialTopology, 'pc-1', '10.0.11.20').success).toBe(true);
    const s11Fail = simulatePing(s11.initialTopology, 'pc-1', '10.0.11.10');
    expect(s11Fail.success).toBe(false);
    expect(s11Fail.errorReason).toContain('Return path failed');

    // Scenario 12: ICMP works while HTTP is blocked; least-privilege rejects allow-all firewall
    const s12 = getScenarioById('scenario-12-firewall-protocol')!;
    expect(simulatePing(s12.initialTopology, 'pc-1', 'portal.corp.local').success).toBe(true);
    const s12HttpFail = simulateTraffic(s12.initialTopology, 'pc-1', 'portal.corp.local', 'http');
    expect(s12HttpFail.success).toBe(false);
    expect(s12HttpFail.blockedRuleId).toBe('fw12-r3');
    const allowAllFw = cloneTopology(s12.initialTopology);
    const fw12 = allowAllFw.devices.find((d) => d.id === 'fw-1')!;
    fw12.firewallDefaultAction = 'allow';
    fw12.firewallRules = [];
    expect(evaluateScenario(allowAllFw, s12).passed).toBe(false);

    // Scenario 13: Changing uplink to VLAN 99 exposes FIN-1 to GUEST-1 and fails isolation check
    const s13 = getScenarioById('scenario-13-vlan-isolation')!;
    const badUplink = cloneTopology(s13.initialTopology);
    const sw13 = badUplink.devices.find((d) => d.id === 'sw-1')!;
    sw13.interfaces.find((i) => i.id === 'fa0/24')!.vlan = 99;
    expect(simulatePing(badUplink, 'pc-1', '10.0.13.10').success).toBe(true);
    expect(simulatePing(badUplink, 'guest-1', '10.0.13.10').success).toBe(true);
    expect(evaluateScenario(badUplink, s13).passed).toBe(false);

    // Scenario 14: Local LAN ping between PC-1 and PC-2 still works while gateway fails
    const s14 = getScenarioById('scenario-14-router-if-down')!;
    expect(simulatePing(s14.initialTopology, 'pc-1', '192.168.140.11').success).toBe(true);
    expect(simulatePing(s14.initialTopology, 'pc-1', '192.168.140.1').success).toBe(false);

    // Scenario 15: Static routing fails when forward or return route is missing/disabled
    const s15 = getScenarioById('scenario-15-static-routing')!;
    expect(simulatePing(s15.initialTopology, 'pc-1', '10.0.15.10').errorReason).toContain(
      'Destination host unreachable'
    );
    const onlyForward = cloneTopology(s15.initialTopology);
    onlyForward.devices
      .find((d) => d.id === 'rtr-1')!
      .staticRoutes!.find((r) => r.id === 'r1-to-branch')!.enabled = true;
    expect(evaluateScenario(onlyForward, s15).passed).toBe(false);
    expect(simulatePing(onlyForward, 'pc-1', '10.0.15.10').errorReason).toContain(
      'Return path failed'
    );
    const s15Solved = s15.applySolution(s15.initialTopology);
    expect(
      getDeviceRoutes(s15Solved, 'rtr-2').some(
        (r) => r.destination === '192.168.150.0' && r.enabled
      )
    ).toBe(true);

    // Scenario 16: Multi-fault capstone fails with only 1 or 2 faults fixed
    const s16 = getScenarioById('scenario-16-multi-fault-capstone')!;
    const fixVlan = cloneTopology(s16.initialTopology);
    fixVlan.devices
      .find((d) => d.id === 'sw-1')!
      .interfaces.find((i) => i.id === 'fa0/1')!.vlan = 10;
    expect(evaluateScenario(fixVlan, s16).passed).toBe(false);
    expect(simulateDnsLookup(fixVlan, 'pc-1', 'ops.corp.local').resolvedIp).toBe('10.0.16.99');
    const fixVlanAndDns = cloneTopology(fixVlan);
    fixVlanAndDns.devices.find((d) => d.id === 'dns-1')!.dnsRecords![0].ip = '10.0.16.20';
    expect(simulatePing(fixVlanAndDns, 'pc-1', 'ops.corp.local').success).toBe(true);
    expect(simulateTraffic(fixVlanAndDns, 'pc-1', 'ops.corp.local', 'http').blockedRuleId).toBe(
      'fw16-r3'
    );
    expect(evaluateScenario(fixVlanAndDns, s16).passed).toBe(false);
  });
});
