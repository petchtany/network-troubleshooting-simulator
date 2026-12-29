import type {
  CheckFixResult,
  NetworkTopology,
  Scenario,
  ScenarioCheck,
  ScenarioCheckOutcome,
} from '../types';
import { detectIpConflicts } from './topology';
import { simulateDnsLookup, simulatePing, simulateTraffic } from './traffic';

function evaluateCheck(
  topology: NetworkTopology,
  check: ScenarioCheck
): ScenarioCheckOutcome {
  switch (check.type) {
    case 'ping': {
      const res = simulatePing(topology, check.fromDeviceId, check.target);
      const passed = res.success === check.expectSuccess;
      const targetLabel =
        res.resolvedIp && res.resolvedIp !== check.target
          ? `${check.target} (${res.resolvedIp})`
          : check.target;

      let detail: string;
      if (passed && check.expectSuccess) {
        detail = `Ping to ${targetLabel} succeeded (${res.rttMs ?? 1}ms).`;
      } else if (passed && !check.expectSuccess) {
        detail = `Ping to ${targetLabel} failed as expected (${res.errorReason ?? 'unreachable'}).`;
      } else if (!passed && check.expectSuccess) {
        detail = `Ping to ${targetLabel} failed: ${res.errorReason ?? 'unreachable'}.`;
      } else {
        detail = `Ping to ${targetLabel} unexpectedly succeeded.`;
      }

      return {
        checkId: check.id,
        description: check.description,
        passed,
        detail,
      };
    }

    case 'dns': {
      const res = simulateDnsLookup(
        topology,
        check.fromDeviceId,
        check.hostname
      );
      const passed = res.success && res.resolvedIp === check.expectedIp;

      let detail: string;
      if (passed) {
        detail = `Resolved ${check.hostname} -> ${res.resolvedIp} via ${res.serverIp}.`;
      } else if (res.success) {
        detail = `Resolved ${check.hostname} -> ${res.resolvedIp}, expected ${check.expectedIp}.`;
      } else {
        detail = `DNS lookup for ${check.hostname} failed: ${res.errorReason ?? 'request timed out'}.`;
      }

      return {
        checkId: check.id,
        description: check.description,
        passed,
        detail,
      };
    }

    case 'no-ip-conflict': {
      const conflicts = detectIpConflicts(topology);
      const passed = conflicts.length === 0;
      const detail = passed
        ? 'No IP address conflicts detected.'
        : `IP conflict(s) detected: ${conflicts
            .map((c) => `${c.ip} (${c.deviceNames.join(', ')})`)
            .join('; ')}.`;

      return {
        checkId: check.id,
        description: check.description,
        passed,
        detail,
      };
    }

    case 'traffic': {
      const res = simulateTraffic(
        topology,
        check.fromDeviceId,
        check.target,
        check.protocol
      );
      const passed = res.success === check.expectSuccess;
      const targetLabel =
        res.resolvedIp && res.resolvedIp !== check.target
          ? `${check.target} (${res.resolvedIp})`
          : check.target;

      let detail: string;
      if (passed && check.expectSuccess) {
        detail = `${check.protocol.toUpperCase()} traffic to ${targetLabel} succeeded.`;
      } else if (passed && !check.expectSuccess) {
        detail = `${check.protocol.toUpperCase()} traffic to ${targetLabel} blocked/failed as expected (${res.errorReason ?? 'unreachable'}).`;
      } else if (!passed && check.expectSuccess) {
        detail = `${check.protocol.toUpperCase()} traffic to ${targetLabel} failed: ${res.errorReason ?? 'unreachable'}.`;
      } else {
        detail = `${check.protocol.toUpperCase()} traffic to ${targetLabel} unexpectedly succeeded.`;
      }

      return {
        checkId: check.id,
        description: check.description,
        passed,
        detail,
      };
    }
  }
}

export function evaluateScenario(
  topology: NetworkTopology,
  scenario: Scenario
): CheckFixResult {
  const outcomes = scenario.checks.map((check) =>
    evaluateCheck(topology, check)
  );
  const passedCount = outcomes.filter((o) => o.passed).length;
  const passed = passedCount === outcomes.length;

  const summary = passed
    ? `All ${outcomes.length} checks passed.`
    : `${passedCount}/${outcomes.length} checks passed. Failed: ${outcomes
        .filter((o) => !o.passed)
        .map((o) => o.description)
        .join('; ')}.`;

  return {
    passed,
    outcomes,
    summary,
  };
}
