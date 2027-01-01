import { describe, expect, it } from 'vitest';
import {
  getCategoryLabel,
  getLocalizedCheckDescription,
  getLocalizedDeviceNotes,
  getLocalizedFirewallRuleDesc,
  getLocalizedScenarioGoal,
  getLocalizedScenarioHints,
  getLocalizedScenarioSolution,
  getLocalizedScenarioTitle,
  getLocalizedScenarioTicket,
  getUiText,
  localizeCheckResult,
  type UiDictionary,
} from './index';
import { SCENARIOS } from '../scenarios';
import type { CheckFixResult, Language, Scenario, ScenarioCategory } from '../types';

const ALL_CATEGORIES: ScenarioCategory[] = [
  'layer1-link',
  'subnet-mask',
  'default-gateway',
  'dns',
  'ip-conflict',
  'firewall',
  'dhcp-apipa',
  'vlan',
  'static-routing',
  'multi-fault',
];

function sampleFunctionValue(dict: UiDictionary, key: keyof UiDictionary): string {
  switch (key) {
    case 'progressPassed':
      return dict.progressPassed(3, 16);
    case 'hintBtn':
      return dict.hintBtn(1, 3);
    case 'hintsTitle':
      return dict.hintsTitle(1, 3);
    case 'checkSummaryPassed':
      return dict.checkSummaryPassed(2);
    case 'checkSummaryFailed':
      return dict.checkSummaryFailed(1, 2, 'Ping failed');
    case 'terminalWelcome1':
      return dict.terminalWelcome1(1, 'Test Lab');
    case 'terminalWelcome2':
      return dict.terminalWelcome2('PC-1');
    case 'terminalSwitchedHost':
      return dict.terminalSwitchedHost('PC-2');
    case 'interfacesTitle':
      return dict.interfacesTitle(2);
    case 'dnsRecordsTitle':
      return dict.dnsRecordsTitle(1);
    case 'firewallRulesTitle':
      return dict.firewallRulesTitle(2);
    case 'defaultActionLabel':
      return dict.defaultActionLabel('deny');
    case 'routingTableTitle':
      return dict.routingTableTitle(1);
    case 'reportScore':
      return dict.reportScore(5, 16, 31);
    case 'reportTotals':
      return dict.reportTotals('02:30', 1, 10);
    case 'routineStreakLabel':
      return dict.routineStreakLabel(3);
    case 'routineProgress':
      return dict.routineProgress(1, 3);
    case 'routineCompleteSummary':
      return dict.routineCompleteSummary(2, 3, 1, '05:00');
    case 'routineStreakBadge':
      return dict.routineStreakBadge(3);
    default:
      throw new Error(`Unhandled function key in UiDictionary: ${String(key)}`);
  }
}

describe('i18n utilities', () => {
  it('returns complete th and en UI dictionaries with non-empty strings and functions', () => {
    const th = getUiText('th');
    const en = getUiText('en');

    const thKeys = Object.keys(th).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys).toEqual(thKeys);

    for (const lang of ['th', 'en'] as Language[]) {
      const dict = getUiText(lang);
      for (const key of thKeys as Array<keyof UiDictionary>) {
        const value = dict[key];
        if (typeof value === 'string') {
          expect(value.trim().length, `${lang}.${key}`).toBeGreaterThan(0);
        } else if (typeof value === 'function') {
          const out = sampleFunctionValue(dict, key);
          expect(typeof out, `${lang}.${key}()`).toBe('string');
          expect(out.trim().length, `${lang}.${key}()`).toBeGreaterThan(0);
        } else if (value && typeof value === 'object') {
          expect(Object.keys(value).sort()).toEqual([
            'category',
            'daily-quick',
            'full-run',
            'unsolved-only',
          ]);
          for (const [subKey, subVal] of Object.entries(value)) {
            expect(subVal.trim().length, `${lang}.${key}.${subKey}`).toBeGreaterThan(0);
          }
        } else {
          throw new Error(`Unexpected type for ${lang}.${key}`);
        }
      }
    }
  });

  it('returns a non-empty label for all 10 ScenarioCategory values in both th and en', () => {
    expect(ALL_CATEGORIES).toHaveLength(10);
    for (const lang of ['th', 'en'] as Language[]) {
      for (const category of ALL_CATEGORIES) {
        const label = getCategoryLabel(category, lang);
        expect(label.trim().length, `${lang}:${category}`).toBeGreaterThan(0);
      }
    }
  });

  it('localizes all 16 scenarios in en and th and falls back to th when en is missing', () => {
    expect(SCENARIOS).toHaveLength(16);

    for (const scenario of SCENARIOS) {
      expect(scenario.en, `missing en for ${scenario.id}`).toBeDefined();
      const en = scenario.en!;

      expect(getLocalizedScenarioTitle(scenario, 'th')).toBe(scenario.title);
      expect(getLocalizedScenarioTitle(scenario, 'en')).toBe(en.title);

      expect(getLocalizedScenarioTicket(scenario, 'th')).toBe(scenario.ticket);
      expect(getLocalizedScenarioTicket(scenario, 'en')).toBe(en.ticket);

      expect(getLocalizedScenarioGoal(scenario, 'th')).toBe(scenario.goal);
      expect(getLocalizedScenarioGoal(scenario, 'en')).toBe(en.goal);

      expect(getLocalizedScenarioHints(scenario, 'th')).toEqual(scenario.hints);
      expect(getLocalizedScenarioHints(scenario, 'en')).toEqual(en.hints);

      expect(getLocalizedScenarioSolution(scenario, 'th')).toBe(scenario.solutionSummary);
      expect(getLocalizedScenarioSolution(scenario, 'en')).toBe(en.solutionSummary);

      for (const check of scenario.checks) {
        expect(
          getLocalizedCheckDescription(scenario, check.id, check.description, 'th'),
        ).toBe(check.description);
        expect(
          getLocalizedCheckDescription(scenario, check.id, check.description, 'en'),
        ).toBe(en.checkDescriptions[check.id]);
      }

      for (const device of scenario.initialTopology.devices) {
        if (device.notes && device.notes.trim().length > 0) {
          expect(getLocalizedDeviceNotes(scenario, device, 'th')).toBe(device.notes);
          expect(getLocalizedDeviceNotes(scenario, device, 'en')).toBe(
            en.deviceNotes?.[device.id],
          );
        }
        if (device.firewallRules) {
          for (const rule of device.firewallRules) {
            if (rule.description && rule.description.trim().length > 0) {
              expect(getLocalizedFirewallRuleDesc(scenario, rule, 'th')).toBe(
                rule.description,
              );
              expect(getLocalizedFirewallRuleDesc(scenario, rule, 'en')).toBe(
                en.firewallRuleDescriptions?.[rule.id],
              );
            }
          }
        }
      }

      // Fallback when `en` is missing
      const noEnScenario: Scenario = { ...scenario, en: undefined };
      expect(getLocalizedScenarioTitle(noEnScenario, 'en')).toBe(scenario.title);
      expect(getLocalizedScenarioTicket(noEnScenario, 'en')).toBe(scenario.ticket);
      expect(getLocalizedScenarioGoal(noEnScenario, 'en')).toBe(scenario.goal);
      expect(getLocalizedScenarioHints(noEnScenario, 'en')).toEqual(scenario.hints);
      expect(getLocalizedScenarioSolution(noEnScenario, 'en')).toBe(
        scenario.solutionSummary,
      );
      const firstCheck = scenario.checks[0];
      expect(
        getLocalizedCheckDescription(
          noEnScenario,
          firstCheck.id,
          firstCheck.description,
          'en',
        ),
      ).toBe(firstCheck.description);

      const notedDevice = scenario.initialTopology.devices.find((d) => d.notes);
      if (notedDevice) {
        expect(getLocalizedDeviceNotes(noEnScenario, notedDevice, 'en')).toBe(
          notedDevice.notes,
        );
      }

      const fwRule = scenario.initialTopology.devices
        .flatMap((d) => d.firewallRules ?? [])
        .find((r) => r.description);
      if (fwRule) {
        expect(getLocalizedFirewallRuleDesc(noEnScenario, fwRule, 'en')).toBe(
          fwRule.description,
        );
      }
    }
  });

  it('localizes CheckFixResult outcomes and summaries for both th and en', () => {
    const scenario = SCENARIOS.find((s) => s.checks.length >= 2)!;
    const [c1, c2] = scenario.checks;

    const failedResult: CheckFixResult = {
      passed: false,
      outcomes: [
        { checkId: c1.id, description: c1.description, passed: true, detail: 'OK' },
        { checkId: c2.id, description: c2.description, passed: false, detail: 'Timeout' },
      ],
      summary: 'raw summary',
    };

    const failEn = localizeCheckResult(failedResult, scenario, 'en');
    expect(failEn.passed).toBe(false);
    expect(failEn.outcomes[0].description).toBe(scenario.en!.checkDescriptions[c1.id]);
    expect(failEn.outcomes[1].description).toBe(scenario.en!.checkDescriptions[c2.id]);
    expect(failEn.summary).toContain('1/2');
    expect(failEn.summary).toContain(scenario.en!.checkDescriptions[c2.id]);

    const failTh = localizeCheckResult(failedResult, scenario, 'th');
    expect(failTh.passed).toBe(false);
    expect(failTh.outcomes[0].description).toBe(c1.description);
    expect(failTh.outcomes[1].description).toBe(c2.description);
    expect(failTh.summary).toContain('1/2');
    expect(failTh.summary).toContain(c2.description);

    const passedResult: CheckFixResult = {
      passed: true,
      outcomes: [
        { checkId: c1.id, description: c1.description, passed: true, detail: 'OK' },
        { checkId: c2.id, description: c2.description, passed: true, detail: 'OK' },
      ],
      summary: 'raw summary',
    };

    const passEn = localizeCheckResult(passedResult, scenario, 'en');
    expect(passEn.passed).toBe(true);
    expect(passEn.summary).toBe(getUiText('en').checkSummaryPassed(2));

    const passTh = localizeCheckResult(passedResult, scenario, 'th');
    expect(passTh.passed).toBe(true);
    expect(passTh.summary).toBe(getUiText('th').checkSummaryPassed(2));
  });
});
