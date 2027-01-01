import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CheckFixResult,
  Device,
  DnsRecord,
  FirewallAction,
  Language,
  NetworkInterface,
  NetworkTopology,
  PacketTraceVisual,
  RoutineMode,
  RoutineSession,
  RoutineStore,
  Scenario,
  ScenarioCategory,
  ScenarioProgress,
  StaticRoute,
  TerminalLine,
} from './types';
import {
  getLocalizedScenarioTitle,
  getStoredLanguage,
  getUiText,
  setStoredLanguage,
} from './i18n';
import {
  ROUTINE_STORAGE_KEY,
  advanceRoutineSession,
  buildRoutineQueue,
  createRoutineSession,
  loadRoutineStore,
  recordRoutineCompletion,
  saveRoutineStore,
} from './routine';
import { cloneTopology, detectIpConflicts, evaluateScenario } from './sim';
import { executeCommand } from './cli';
import { SCENARIOS } from './scenarios';
import { ScenarioHeader } from './components/ScenarioHeader';
import { RoutineBar } from './components/RoutineBar';
import { TopologyCanvas } from './components/TopologyCanvas';
import type { SelectionTarget } from './components/TopologyCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { TerminalPanel } from './components/TerminalPanel';
import { ScorecardModal } from './components/ScorecardModal';

const PROGRESS_STORAGE_KEY = 'nts_progress_v2';

interface ScenarioState {
  topology: NetworkTopology;
  terminalDeviceId: string;
  selection: SelectionTarget;
  terminalLines: TerminalLine[];
  checkResult: CheckFixResult | null;
  revealedHints: number;
  packetTrace: PacketTraceVisual | null;
}

function defaultProgress(): ScenarioProgress {
  return {
    solved: false,
    hintsUsed: 0,
    elapsedSeconds: 0,
    commandsRun: 0,
  };
}

function loadProgressFromStorage(): Record<string, ScenarioProgress> {
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, ScenarioProgress> = {};
    for (const [id, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (val && typeof val === 'object') {
        const rec = val as Partial<ScenarioProgress>;
        out[id] = {
          solved: Boolean(rec.solved),
          hintsUsed: typeof rec.hintsUsed === 'number' ? rec.hintsUsed : 0,
          elapsedSeconds: typeof rec.elapsedSeconds === 'number' ? rec.elapsedSeconds : 0,
          commandsRun: typeof rec.commandsRun === 'number' ? rec.commandsRun : 0,
          solvedAt: typeof rec.solvedAt === 'string' ? rec.solvedAt : undefined,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function createInitialTerminalLines(
  scenario: Scenario,
  hostName: string,
  lang: Language,
): TerminalLine[] {
  const t = getUiText(lang);
  return [
    {
      id: `init-${scenario.id}-1`,
      kind: 'info',
      text: t.terminalWelcome1(scenario.number, getLocalizedScenarioTitle(scenario, lang)),
    },
    {
      id: `init-${scenario.id}-2`,
      kind: 'info',
      text: t.terminalWelcome2(hostName),
    },
  ];
}

function createScenarioState(scenario: Scenario, lang: Language): ScenarioState {
  const topology = cloneTopology(scenario.initialTopology);
  const terminalDeviceId = topology.defaultTerminalDeviceId;
  const host = topology.devices.find((d) => d.id === terminalDeviceId);
  return {
    topology,
    terminalDeviceId,
    selection: { kind: 'device', id: terminalDeviceId },
    terminalLines: createInitialTerminalLines(scenario, host?.name ?? terminalDeviceId, lang),
    checkResult: null,
    revealedHints: 0,
    packetTrace: null,
  };
}

export default function App() {
  const firstScenario = SCENARIOS[0];
  const lineCounterRef = useRef(1);
  const routeCounterRef = useRef(1);
  const recordedRoutineIdsRef = useRef<Set<string>>(new Set());

  const [lang, setLang] = useState<Language>(() => getStoredLanguage());
  const [activeScenarioId, setActiveScenarioId] = useState<string>(firstScenario.id);
  const [progressMap, setProgressMap] = useState<Record<string, ScenarioProgress>>(() =>
    loadProgressFromStorage(),
  );
  const [routineStore, setRoutineStore] = useState<RoutineStore>(() => loadRoutineStore());
  const [routineSession, setRoutineSession] = useState<RoutineSession | null>(null);
  const [routineCurrentPassed, setRoutineCurrentPassed] = useState(false);
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [scenarioStates, setScenarioStates] = useState<Record<string, ScenarioState>>(() => ({
    [firstScenario.id]: createScenarioState(firstScenario, getStoredLanguage()),
  }));

  const activeScenario =
    SCENARIOS.find((s) => s.id === activeScenarioId) ?? firstScenario;

  const currentState =
    scenarioStates[activeScenario.id] ?? createScenarioState(activeScenario, lang);

  const {
    topology,
    terminalDeviceId,
    selection,
    terminalLines,
    checkResult,
    revealedHints,
    packetTrace,
  } = currentState;

  // Keep <html lang> in sync on mount and change
  useEffect(() => {
    setStoredLanguage(lang);
  }, [lang]);

  // Persist progressMap to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progressMap));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, [progressMap]);

  // Persist routineStore to localStorage
  useEffect(() => {
    saveRoutineStore(routineStore);
  }, [routineStore]);

  // 1s timer while active scenario is not yet solved
  const activeSolved = Boolean(progressMap[activeScenario.id]?.solved);
  useEffect(() => {
    if (activeSolved) return;
    const scenarioId = activeScenario.id;
    const timer = window.setInterval(() => {
      setProgressMap((prev) => {
        const cur = prev[scenarioId] ?? defaultProgress();
        if (cur.solved) return prev;
        return {
          ...prev,
          [scenarioId]: {
            ...cur,
            elapsedSeconds: cur.elapsedSeconds + 1,
          },
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeScenario.id, activeSolved]);

  // 1s timer for active unfinished routine session
  const routineActive = Boolean(routineSession && !routineSession.finished);
  useEffect(() => {
    if (!routineActive) return;
    const timer = window.setInterval(() => {
      setRoutineSession((prev) => {
        if (!prev || prev.finished) return prev;
        return {
          ...prev,
          elapsedSeconds: prev.elapsedSeconds + 1,
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [routineActive]);

  // Record finished routine session once (guarded against double-recording)
  useEffect(() => {
    if (!routineSession || !routineSession.finished) return;
    if (recordedRoutineIdsRef.current.has(routineSession.id)) return;
    recordedRoutineIdsRef.current.add(routineSession.id);
    setRoutineStore((prev) => recordRoutineCompletion(prev, routineSession));
  }, [routineSession]);

  const conflicts = useMemo(() => detectIpConflicts(topology), [topology]);

  const hostDevices = useMemo(
    () => topology.devices.filter((d) => d.type === 'pc' || d.type === 'server'),
    [topology.devices],
  );

  const activeHost =
    topology.devices.find((d) => d.id === terminalDeviceId) ?? hostDevices[0];

  const updateCurrentState = (updater: (prev: ScenarioState) => ScenarioState) => {
    setScenarioStates((prevMap) => {
      const existing = prevMap[activeScenario.id] ?? createScenarioState(activeScenario, lang);
      return {
        ...prevMap,
        [activeScenario.id]: updater(existing),
      };
    });
  };

  const updateTopology = (updater: (prev: NetworkTopology) => NetworkTopology) => {
    updateCurrentState((prev) => ({
      ...prev,
      topology: updater(prev.topology),
      checkResult: null,
      packetTrace: null,
    }));
  };

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    setStoredLanguage(nextLang);
  };

  const handleSelectScenario = (scenarioId: string) => {
    const target = SCENARIOS.find((s) => s.id === scenarioId);
    if (!target) return;
    setScenarioStates((prevMap) => {
      if (prevMap[scenarioId]) return prevMap;
      return {
        ...prevMap,
        [scenarioId]: createScenarioState(target, lang),
      };
    });
    setActiveScenarioId(scenarioId);
  };

  const handleStartRoutine = (mode: RoutineMode, category?: ScenarioCategory): boolean => {
    const queue = buildRoutineQueue(SCENARIOS, mode, progressMap, category);
    if (queue.length === 0) return false;
    const session = createRoutineSession(mode, queue, category);
    setRoutineSession(session);
    setRoutineCurrentPassed(false);
    handleSelectScenario(queue[0]);
    return true;
  };

  const handleRoutineNext = () => {
    if (!routineSession || routineSession.finished || !routineCurrentPassed) return;
    const next = advanceRoutineSession(routineSession, 'passed');
    setRoutineSession(next);
    setRoutineCurrentPassed(false);
    if (!next.finished) {
      const nextId = next.scenarioIds[next.currentIndex];
      if (nextId) handleSelectScenario(nextId);
    }
  };

  const handleRoutineSkip = () => {
    if (!routineSession || routineSession.finished) return;
    const next = advanceRoutineSession(routineSession, 'skipped');
    setRoutineSession(next);
    setRoutineCurrentPassed(false);
    if (!next.finished) {
      const nextId = next.scenarioIds[next.currentIndex];
      if (nextId) handleSelectScenario(nextId);
    }
  };

  const handleRoutineRestart = () => {
    if (!routineSession) return;
    let queue = buildRoutineQueue(
      SCENARIOS,
      routineSession.mode,
      progressMap,
      routineSession.category,
    );
    if (queue.length === 0) {
      queue = [...routineSession.scenarioIds];
    }
    if (queue.length === 0) return;
    const session = createRoutineSession(routineSession.mode, queue, routineSession.category);
    setRoutineSession(session);
    setRoutineCurrentPassed(false);
    handleSelectScenario(queue[0]);
  };

  const handleRoutineExit = () => {
    setRoutineSession(null);
    setRoutineCurrentPassed(false);
  };

  const handleCheckFix = () => {
    const result = evaluateScenario(topology, activeScenario);
    updateCurrentState((prev) => ({
      ...prev,
      checkResult: result,
    }));
    if (result.passed) {
      setProgressMap((prev) => {
        const cur = prev[activeScenario.id] ?? defaultProgress();
        return {
          ...prev,
          [activeScenario.id]: {
            ...cur,
            solved: true,
            solvedAt: cur.solvedAt ?? new Date().toISOString(),
          },
        };
      });
      if (
        routineSession &&
        !routineSession.finished &&
        routineSession.scenarioIds[routineSession.currentIndex] === activeScenario.id
      ) {
        setRoutineCurrentPassed(true);
      }
    }
  };

  const handleRevealHint = () => {
    const nextHints = Math.min(activeScenario.hints.length, revealedHints + 1);
    updateCurrentState((prev) => ({
      ...prev,
      revealedHints: Math.min(activeScenario.hints.length, prev.revealedHints + 1),
    }));
    if (nextHints > revealedHints) {
      setProgressMap((prev) => {
        const cur = prev[activeScenario.id] ?? defaultProgress();
        return {
          ...prev,
          [activeScenario.id]: {
            ...cur,
            hintsUsed: Math.max(cur.hintsUsed, nextHints),
          },
        };
      });
    }
  };

  const handleReset = () => {
    setScenarioStates((prevMap) => ({
      ...prevMap,
      [activeScenario.id]: createScenarioState(activeScenario, lang),
    }));
  };

  const handleResetAllProgress = () => {
    setProgressMap({});
    setRoutineStore({ history: [], streakDays: 0 });
    setRoutineSession(null);
    setRoutineCurrentPassed(false);
    recordedRoutineIdsRef.current.clear();
    try {
      window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
      window.localStorage.removeItem(ROUTINE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    setScenarioStates({
      [activeScenario.id]: createScenarioState(activeScenario, lang),
    });
  };

  const handleSetTerminalDevice = (deviceId: string) => {
    const host = topology.devices.find((d) => d.id === deviceId);
    if (!host) return;
    const t = getUiText(lang);
    const nextId = `switch-${lineCounterRef.current++}`;
    updateCurrentState((prev) => ({
      ...prev,
      terminalDeviceId: deviceId,
      terminalLines: [
        ...prev.terminalLines,
        {
          id: nextId,
          kind: 'info',
          text: t.terminalSwitchedHost(host.name),
        },
      ],
    }));
  };

  const runCommandOnDevice = (deviceId: string, rawInput: string) => {
    const host = topology.devices.find((d) => d.id === deviceId);
    const hostName = host?.name ?? deviceId;
    const result = executeCommand(topology, deviceId, rawInput);

    if (rawInput.trim()) {
      setProgressMap((prev) => {
        const cur = prev[activeScenario.id] ?? defaultProgress();
        return {
          ...prev,
          [activeScenario.id]: {
            ...cur,
            commandsRun: cur.commandsRun + 1,
          },
        };
      });
    }

    if (result.clearScreen) {
      updateCurrentState((prev) => ({
        ...prev,
        terminalLines: [],
      }));
      return;
    }

    const newLines: TerminalLine[] = [
      {
        id: `cmd-${lineCounterRef.current++}`,
        kind: 'command',
        text: `C:\\Users\\ITSupport [${hostName}]> ${rawInput}`,
      },
      ...result.lines.map((line) => ({
        id: `out-${lineCounterRef.current++}`,
        kind: (result.isError ? 'error' : 'output') as TerminalLine['kind'],
        text: line,
      })),
    ];

    updateCurrentState((prev) => ({
      ...prev,
      topology: result.updatedTopology ?? prev.topology,
      checkResult: result.updatedTopology ? null : prev.checkResult,
      packetTrace:
        result.packetTrace !== undefined
          ? result.packetTrace
          : result.updatedTopology
            ? null
            : prev.packetTrace,
      terminalLines: [...prev.terminalLines, ...newLines],
    }));
  };

  const handleExecuteCommand = (rawInput: string) => {
    runCommandOnDevice(terminalDeviceId, rawInput);
  };

  const handleRenewDhcp = (deviceId: string) => {
    runCommandOnDevice(deviceId, 'ipconfig /renew');
  };

  const handleUpdateInterface = (
    deviceId: string,
    interfaceId: string,
    patch: Partial<NetworkInterface>,
  ) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) =>
        dev.id !== deviceId
          ? dev
          : {
              ...dev,
              interfaces: dev.interfaces.map((iface) =>
                iface.id !== interfaceId ? iface : { ...iface, ...patch },
              ),
            },
      ),
    }));
  };

  const handleUpdateDevice = (deviceId: string, patch: Partial<Device>) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) =>
        dev.id !== deviceId ? dev : { ...dev, ...patch },
      ),
    }));
  };

  const handleToggleDhcpService = (deviceId: string) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.dhcpConfig) return dev;
        return {
          ...dev,
          dhcpConfig: {
            ...dev.dhcpConfig,
            enabled: !dev.dhcpConfig.enabled,
          },
        };
      }),
    }));
  };

  const handleUpdateDnsRecord = (deviceId: string, index: number, record: DnsRecord) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.dnsRecords) return dev;
        const nextRecords = dev.dnsRecords.map((r, i) => (i === index ? record : r));
        return { ...dev, dnsRecords: nextRecords };
      }),
    }));
  };

  const handleAddDnsRecord = (deviceId: string) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId) return dev;
        const existing = dev.dnsRecords ?? [];
        return {
          ...dev,
          dnsRecords: [...existing, { hostname: '', ip: '' }],
        };
      }),
    }));
  };

  const handleRemoveDnsRecord = (deviceId: string, index: number) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.dnsRecords) return dev;
        return {
          ...dev,
          dnsRecords: dev.dnsRecords.filter((_, i) => i !== index),
        };
      }),
    }));
  };

  const handleToggleFirewallRule = (deviceId: string, ruleId: string) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.firewallRules) return dev;
        return {
          ...dev,
          firewallRules: dev.firewallRules.map((rule) =>
            rule.id !== ruleId ? rule : { ...rule, enabled: !rule.enabled },
          ),
        };
      }),
    }));
  };

  const handleSetFirewallRuleAction = (
    deviceId: string,
    ruleId: string,
    action: FirewallAction,
  ) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.firewallRules) return dev;
        return {
          ...dev,
          firewallRules: dev.firewallRules.map((rule) =>
            rule.id !== ruleId ? rule : { ...rule, action },
          ),
        };
      }),
    }));
  };

  const handleAddStaticRoute = (deviceId: string) => {
    const newRoute: StaticRoute = {
      id: `route-${Date.now()}-${routeCounterRef.current++}`,
      enabled: true,
      destination: '',
      subnetMask: '255.255.255.0',
      nextHop: '',
    };
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId) return dev;
        const existing = dev.staticRoutes ?? [];
        return {
          ...dev,
          staticRoutes: [...existing, newRoute],
        };
      }),
    }));
  };

  const handleUpdateStaticRoute = (
    deviceId: string,
    routeId: string,
    patch: Partial<StaticRoute>,
  ) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.staticRoutes) return dev;
        return {
          ...dev,
          staticRoutes: dev.staticRoutes.map((route) =>
            route.id !== routeId ? route : { ...route, ...patch },
          ),
        };
      }),
    }));
  };

  const handleRemoveStaticRoute = (deviceId: string, routeId: string) => {
    updateTopology((prev) => ({
      ...prev,
      devices: prev.devices.map((dev) => {
        if (dev.id !== deviceId || !dev.staticRoutes) return dev;
        return {
          ...dev,
          staticRoutes: dev.staticRoutes.filter((route) => route.id !== routeId),
        };
      }),
    }));
  };

  const handleToggleLink = (linkId: string) => {
    updateTopology((prev) => ({
      ...prev,
      links: prev.links.map((link) =>
        link.id !== linkId ? link : { ...link, up: !link.up },
      ),
    }));
  };

  return (
    <div className="app-shell">
      <ScenarioHeader
        lang={lang}
        onChangeLang={handleChangeLang}
        scenarios={SCENARIOS}
        activeScenario={activeScenario}
        progressMap={progressMap}
        checkResult={checkResult}
        revealedHints={revealedHints}
        routineSlot={
          <RoutineBar
            lang={lang}
            scenarios={SCENARIOS}
            session={routineSession}
            routineStore={routineStore}
            currentLabPassedInSession={routineCurrentPassed}
            onStart={handleStartRoutine}
            onNext={handleRoutineNext}
            onSkip={handleRoutineSkip}
            onRestart={handleRoutineRestart}
            onExit={handleRoutineExit}
          />
        }
        onSelectScenario={handleSelectScenario}
        onCheckFix={handleCheckFix}
        onRevealHint={handleRevealHint}
        onReset={handleReset}
        onOpenScorecard={() => setScorecardOpen(true)}
      />

      <main className="workspace-grid">
        <div className="workspace-left">
          <TopologyCanvas
            lang={lang}
            topology={topology}
            conflicts={conflicts}
            selection={selection}
            terminalDeviceId={terminalDeviceId}
            packetTrace={packetTrace}
            onClearTrace={() =>
              updateCurrentState((prev) => ({ ...prev, packetTrace: null }))
            }
            onSelectDevice={(id) =>
              updateCurrentState((prev) => ({
                ...prev,
                selection: { kind: 'device', id },
              }))
            }
            onSelectLink={(id) =>
              updateCurrentState((prev) => ({
                ...prev,
                selection: { kind: 'link', id },
              }))
            }
          />

          <TerminalPanel
            key={activeScenario.id}
            lang={lang}
            hostDevices={hostDevices}
            activeHost={activeHost}
            lines={terminalLines}
            onChangeHost={handleSetTerminalDevice}
            onExecute={handleExecuteCommand}
          />
        </div>

        <InspectorPanel
          topology={topology}
          conflicts={conflicts}
          selection={selection}
          terminalDeviceId={terminalDeviceId}
          lang={lang}
          scenario={activeScenario}
          onSelectDevice={(id) =>
            updateCurrentState((prev) => ({
              ...prev,
              selection: { kind: 'device', id },
            }))
          }
          onSetTerminalDevice={handleSetTerminalDevice}
          onUpdateInterface={handleUpdateInterface}
          onUpdateDevice={handleUpdateDevice}
          onUpdateDnsRecord={handleUpdateDnsRecord}
          onAddDnsRecord={handleAddDnsRecord}
          onRemoveDnsRecord={handleRemoveDnsRecord}
          onToggleFirewallRule={handleToggleFirewallRule}
          onSetFirewallRuleAction={handleSetFirewallRuleAction}
          onAddStaticRoute={handleAddStaticRoute}
          onUpdateStaticRoute={handleUpdateStaticRoute}
          onRemoveStaticRoute={handleRemoveStaticRoute}
          onToggleLink={handleToggleLink}
          onToggleDhcpService={handleToggleDhcpService}
          onRenewDhcp={handleRenewDhcp}
        />
      </main>

      <ScorecardModal
        open={scorecardOpen}
        lang={lang}
        scenarios={SCENARIOS}
        progressMap={progressMap}
        routineStore={routineStore}
        onClose={() => setScorecardOpen(false)}
        onResetAllProgress={handleResetAllProgress}
      />
    </div>
  );
}
