import { describe, expect, it } from 'vitest';
import { getScenarioById, SCENARIOS } from './index';
import {
  cloneTopology,
  detectIpConflicts,
  evaluateScenario,
  simulateDnsLookup,
  simulatePing,
} from '../sim';
import type { DeviceType } from '../types';

describe('IT Support Troubleshooting Scenarios', () => {
  it('provides exactly 9 well-formed scenarios covering all 5 device types', () => {
    expect(SCENARIOS).toHaveLength(9);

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
  });
});
