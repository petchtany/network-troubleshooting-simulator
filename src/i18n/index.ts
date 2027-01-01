import type {
  CheckFixResult,
  Device,
  FirewallRule,
  Language,
  RoutineMode,
  Scenario,
  ScenarioCategory,
} from '../types';

export const LANGUAGE_STORAGE_KEY = 'nts_language_v1';

const CATEGORY_LABELS: Record<Language, Record<ScenarioCategory, string>> = {
  th: {
    'layer1-link': 'Layer 1 / Link',
    'subnet-mask': 'Subnet Mask',
    'default-gateway': 'Default Gateway',
    dns: 'DNS',
    'ip-conflict': 'IP Conflict',
    firewall: 'Firewall',
    'dhcp-apipa': 'DHCP / APIPA',
    vlan: 'VLAN',
    'static-routing': 'Static Routing',
    'multi-fault': 'Multi-Fault',
  },
  en: {
    'layer1-link': 'Layer 1 / Link',
    'subnet-mask': 'Subnet Mask',
    'default-gateway': 'Default Gateway',
    dns: 'DNS',
    'ip-conflict': 'IP Conflict',
    firewall: 'Firewall',
    'dhcp-apipa': 'DHCP / APIPA',
    vlan: 'VLAN',
    'static-routing': 'Static Routing',
    'multi-fault': 'Multi-Fault',
  },
};

export interface UiDictionary {
  appSubtitle: string;
  scorecardBtn: string;
  progressLabel: string;
  progressPassed: (solved: number, total: number) => string;
  labTimerTitle: string;
  passedBadge: string;
  ticketLabel: string;
  goalLabel: string;
  checkFixBtn: string;
  hintBtn: (used: number, total: number) => string;
  resetBtn: string;
  hintsTitle: (used: number, total: number) => string;
  checkPassedTitle: string;
  checkFailedTitle: string;
  solutionSummaryLabel: string;
  checkSummaryPassed: (count: number) => string;
  checkSummaryFailed: (passed: number, total: number, failedLabels: string) => string;
  // Terminal
  terminalWelcome1: (num: number, title: string) => string;
  terminalWelcome2: (hostName: string) => string;
  terminalSwitchedHost: (hostName: string) => string;
  terminalPlaceholder: string;
  copyLog: string;
  copied: string;
  // Topology
  topologyTitle: string;
  topologyHint: string;
  traceSuccess: string;
  traceFailed: string;
  clearTrace: string;
  // Inspector
  inspectorTitle: string;
  inspectorEmpty: string;
  cableTitle: string;
  linkUp: string;
  portDown: string;
  unplugged: string;
  endpointsTitle: string;
  portUp: string;
  physicalCableTitle: string;
  unplugCable: string;
  plugInCable: string;
  cablePluggedPortDownWarn: string;
  currentTerminalBtn: string;
  useTerminalBtn: string;
  ipConflictAlert: string;
  apipaAlertTitle: string;
  apipaAlertBody: string;
  interfacesTitle: (count: number) => string;
  connected: string;
  disconnected: string;
  vlanIdLabel: string;
  invalidFormat: string;
  ipConflictShort: string;
  invalidMask: string;
  invalidIp: string;
  networkSettingsTitle: string;
  renewDhcpBtn: string;
  defaultGatewayLabel: string;
  dnsServerLabel: string;
  dhcpServiceTitle: string;
  dhcpEnabled: string;
  dhcpDisabled: string;
  poolRangeLabel: string;
  subnetMaskLabel: string;
  gatewayLabel: string;
  dnsRecordsTitle: (count: number) => string;
  addRecordBtn: string;
  removeRecordTitle: string;
  firewallRulesTitle: (count: number) => string;
  defaultActionLabel: (action: string) => string;
  noFirewallRules: string;
  routingTableTitle: (count: number) => string;
  addRouteBtn: string;
  removeRouteTitle: string;
  noStaticRoutes: string;
  routeDestLabel: string;
  routeMaskLabel: string;
  routeNextHopLabel: string;
  routeInvalidNextHop: string;
  routeEnableLabel: string;
  // Scorecard
  scorecardTitle: string;
  scorecardSubtitle: string;
  closeBtn: string;
  kpiOverallScore: string;
  kpiTotalTime: string;
  kpiHintsUsed: string;
  kpiCommandsRun: string;
  tableColStatus: string;
  tableColTime: string;
  statusPassed: string;
  statusTodo: string;
  copySummaryBtn: string;
  copiedExclaim: string;
  downloadReportBtn: string;
  resetAllProgressBtn: string;
  reportGenerated: string;
  reportScore: (solved: number, total: number, pct: number) => string;
  reportTotals: (time: string, hints: number, cmds: number) => string;
  routineHistoryTitle: string;
  routineStreakLabel: (days: number) => string;
  routineHistoryEmpty: string;
  routineColDate: string;
  routineColMode: string;
  routineColResult: string;
  routineColTime: string;
  // Routine
  routineTitle: string;
  routineModeLabel: Record<RoutineMode, string>;
  routineCategoryLabel: string;
  routineStartBtn: string;
  routineProgress: (current: number, total: number) => string;
  routineNextBtn: string;
  routineFinishBtn: string;
  routineSkipBtn: string;
  routineExitBtn: string;
  routineRestartBtn: string;
  routineCompleteTitle: string;
  routineCompleteSummary: (passed: number, total: number, skipped: number, time: string) => string;
  routineEmptyError: string;
  routineStreakBadge: (days: number) => string;
}

const DICTIONARIES: Record<Language, UiDictionary> = {
  th: {
    appSubtitle: 'IT Support Practical Lab Console',
    scorecardBtn: '📊 Scorecard',
    progressLabel: 'ความคืบหน้า',
    progressPassed: (solved, total) => `${solved}/${total} ผ่านแล้ว`,
    labTimerTitle: 'เวลาที่ใช้ในแล็บนี้',
    passedBadge: '✓ ผ่านแล้ว',
    ticketLabel: 'Ticket:',
    goalLabel: 'เป้าหมาย:',
    checkFixBtn: '✓ Check Fix',
    hintBtn: (used, total) => `💡 Hint (${used}/${total})`,
    resetBtn: '↺ Reset',
    hintsTitle: (used, total) => `คำใบ้ (${used}/${total})`,
    checkPassedTitle: 'แก้ไขสำเร็จ!',
    checkFailedTitle: 'ยังไม่ผ่านการตรวจสอบ',
    solutionSummaryLabel: 'สรุปแนวทางแก้ไข:',
    checkSummaryPassed: (count) => `ผ่านทั้งหมด ${count} รายการ`,
    checkSummaryFailed: (passed, total, failedLabels) =>
      `ผ่าน ${passed}/${total} รายการ ยังไม่ผ่าน: ${failedLabels}`,
    terminalWelcome1: (num, title) =>
      `Network Troubleshooting Simulator — Lab #${num}: ${title}`,
    terminalWelcome2: (hostName) =>
      `Connected to ${hostName}. พิมพ์ "help" เพื่อดูคำสั่งที่ใช้ได้ (ipconfig, ping, tracert, nslookup, arp -a, curl, route print)`,
    terminalSwitchedHost: (hostName) => `--- เปลี่ยนเครื่อง Terminal ไปที่ ${hostName} ---`,
    terminalPlaceholder:
      'พิมพ์คำสั่ง เช่น ipconfig /renew, ping, tracert, nslookup, arp -a, curl, route print, help',
    copyLog: '📋 Copy Log',
    copied: '✓ Copied!',
    topologyTitle: 'Network Topology',
    topologyHint: 'คลิกอุปกรณ์หรือสายเพื่อตรวจสอบและแก้ไข',
    traceSuccess: '✓ เส้นทางสำเร็จ',
    traceFailed: '✕ เส้นทางถูกขัดขวาง/ล้มเหลว',
    clearTrace: 'ล้างเส้นทาง',
    inspectorTitle: 'Inspector',
    inspectorEmpty:
      'เลือกอุปกรณ์หรือสายเคเบิลบนแผนผัง Topology เพื่อดูรายละเอียดและแก้ไขค่าคอนฟิก',
    cableTitle: 'Cable / Link',
    linkUp: 'LINK UP',
    portDown: 'PORT DOWN',
    unplugged: 'UNPLUGGED',
    endpointsTitle: 'การเชื่อมต่อ (Endpoints)',
    portUp: 'Port Up',
    physicalCableTitle: 'สถานะสายเคเบิล (Physical Cable)',
    unplugCable: '🔌 Unplug Cable (ถอดสาย LAN)',
    plugInCable: '🔌 Plug In Cable (เสียบสาย LAN)',
    cablePluggedPortDownWarn:
      'สายเคเบิลเสียบอยู่แล้ว แต่พอร์ตของอุปกรณ์ปลายทางยังถูกปิด (Port Down) กรุณาคลิกที่อุปกรณ์ด้านบนเพื่อเปิดพอร์ต',
    currentTerminalBtn: '>_ Terminal ปัจจุบัน',
    useTerminalBtn: '>_ ใช้ Terminal เครื่องนี้',
    ipConflictAlert: 'ตรวจพบ IP ชนกัน (IP Conflict):',
    apipaAlertTitle: 'ตรวจพบ IP แบบ APIPA (169.254.x.x):',
    apipaAlertBody:
      'เครื่องไม่สามารถรับ IP จาก DHCP Server ได้ ตรวจสอบบริการ DHCP แล้วลองกด Renew DHCP หรือรัน ipconfig /renew',
    interfacesTitle: (count) => `Interfaces (${count})`,
    connected: 'Connected',
    disconnected: 'Disconnected',
    vlanIdLabel: 'VLAN ID',
    invalidFormat: 'รูปแบบไม่ถูกต้อง',
    ipConflictShort: 'IP ชนกัน!',
    invalidMask: 'Mask ไม่ถูกต้อง',
    invalidIp: 'IP ไม่ถูกต้อง',
    networkSettingsTitle: 'Network Settings',
    renewDhcpBtn: '↻ Renew DHCP (ipconfig /renew)',
    defaultGatewayLabel: 'Default Gateway',
    dnsServerLabel: 'DNS Server',
    dhcpServiceTitle: 'DHCP Service & Pool',
    dhcpEnabled: 'DHCP Enabled',
    dhcpDisabled: 'DHCP Disabled',
    poolRangeLabel: 'Pool Range',
    subnetMaskLabel: 'Subnet Mask',
    gatewayLabel: 'Gateway',
    dnsRecordsTitle: (count) => `DNS Records (${count})`,
    addRecordBtn: '+ เพิ่ม Record',
    removeRecordTitle: 'ลบ record',
    firewallRulesTitle: (count) => `Firewall Rules (${count})`,
    defaultActionLabel: (action) => `Default: ${action}`,
    noFirewallRules: 'ไม่มี Firewall Rule',
    routingTableTitle: (count) => `Routing Table (${count})`,
    addRouteBtn: '+ เพิ่ม Route',
    removeRouteTitle: 'ลบ route',
    noStaticRoutes: 'ยังไม่มี Static Route',
    routeDestLabel: 'Destination',
    routeMaskLabel: 'Subnet Mask',
    routeNextHopLabel: 'Next Hop',
    routeInvalidNextHop: 'Next Hop ไม่ถูกต้อง',
    routeEnableLabel: 'เปิดใช้งาน',
    scorecardTitle: 'Diagnostic Scorecard',
    scorecardSubtitle: 'สรุปผลการฝึกปฏิบัติการแก้ปัญหาเครือข่าย',
    closeBtn: '✕ ปิด',
    kpiOverallScore: 'คะแนนรวม',
    kpiTotalTime: 'เวลารวม',
    kpiHintsUsed: 'คำใบ้ที่ใช้',
    kpiCommandsRun: 'คำสั่งที่รัน',
    tableColStatus: 'สถานะ',
    tableColTime: 'เวลา',
    statusPassed: '✓ ผ่านแล้ว',
    statusTodo: 'ยังไม่ผ่าน',
    copySummaryBtn: '📋 Copy Summary',
    copiedExclaim: '✓ คัดลอกแล้ว!',
    downloadReportBtn: '⬇ Download .txt Report',
    resetAllProgressBtn: '🗑 ล้างความคืบหน้าทั้งหมด',
    reportGenerated: 'สร้างเมื่อ',
    reportScore: (solved, total, pct) => `คะแนนรวม: ${solved}/${total} แล็บผ่านแล้ว (${pct}%)`,
    reportTotals: (time, hints, cmds) =>
      `เวลารวม: ${time} | คำใบ้ที่ใช้: ${hints} | คำสั่งที่รัน: ${cmds}`,
    routineHistoryTitle: 'ประวัติการฝึก Routine',
    routineStreakLabel: (days) => `ฝึกต่อเนื่อง ${days} วัน`,
    routineHistoryEmpty: 'ยังไม่มีประวัติการฝึก Routine',
    routineColDate: 'วันที่',
    routineColMode: 'ชุดฝึก',
    routineColResult: 'ผลลัพธ์',
    routineColTime: 'เวลา',
    routineTitle: 'Routine Mode',
    routineModeLabel: {
      'daily-quick': 'Daily Quick (สุ่ม 3 Lab)',
      'full-run': 'Full Run (ครบทั้งหมด)',
      'unsolved-only': 'เฉพาะที่ยังไม่ผ่าน',
      category: 'เลือกตามหมวดหมู่',
    },
    routineCategoryLabel: 'หมวดหมู่',
    routineStartBtn: '▶ เริ่ม Routine',
    routineProgress: (current, total) => `Lab ${current}/${total}`,
    routineNextBtn: 'ถัดไป →',
    routineFinishBtn: 'ดูสรุปรอบ',
    routineSkipBtn: 'ข้าม',
    routineExitBtn: 'ออก',
    routineRestartBtn: 'เริ่มรอบใหม่',
    routineCompleteTitle: 'จบ Routine แล้ว!',
    routineCompleteSummary: (passed, total, skipped, time) =>
      `ผ่าน ${passed}/${total} Lab (ข้าม ${skipped}) • เวลารวม ${time}`,
    routineEmptyError: 'ไม่มี Lab ที่ตรงกับเงื่อนไขนี้',
    routineStreakBadge: (days) => `🔥 ${days} วันติด`,
  },
  en: {
    appSubtitle: 'IT Support Practical Lab Console',
    scorecardBtn: '📊 Scorecard',
    progressLabel: 'Progress',
    progressPassed: (solved, total) => `${solved}/${total} passed`,
    labTimerTitle: 'Time spent in this lab',
    passedBadge: '✓ Passed',
    ticketLabel: 'Ticket:',
    goalLabel: 'Goal:',
    checkFixBtn: '✓ Check Fix',
    hintBtn: (used, total) => `💡 Hint (${used}/${total})`,
    resetBtn: '↺ Reset',
    hintsTitle: (used, total) => `Hints (${used}/${total})`,
    checkPassedTitle: 'Issue resolved!',
    checkFailedTitle: 'Checks not yet passing',
    solutionSummaryLabel: 'Solution Summary:',
    checkSummaryPassed: (count) => `All ${count} checks passed.`,
    checkSummaryFailed: (passed, total, failedLabels) =>
      `${passed}/${total} checks passed. Failed: ${failedLabels}.`,
    terminalWelcome1: (num, title) =>
      `Network Troubleshooting Simulator — Lab #${num}: ${title}`,
    terminalWelcome2: (hostName) =>
      `Connected to ${hostName}. Type "help" for available commands (ipconfig, ping, tracert, nslookup, arp -a, curl, route print).`,
    terminalSwitchedHost: (hostName) => `--- Switched terminal host to ${hostName} ---`,
    terminalPlaceholder:
      'Enter command e.g. ipconfig /renew, ping, tracert, nslookup, arp -a, curl, route print, help',
    copyLog: '📋 Copy Log',
    copied: '✓ Copied!',
    topologyTitle: 'Network Topology',
    topologyHint: 'Click a device or cable to inspect and edit',
    traceSuccess: '✓ Route succeeded',
    traceFailed: '✕ Route blocked / failed',
    clearTrace: 'Clear Trace',
    inspectorTitle: 'Inspector',
    inspectorEmpty:
      'Select a device or cable on the Topology canvas to inspect details and edit configuration.',
    cableTitle: 'Cable / Link',
    linkUp: 'LINK UP',
    portDown: 'PORT DOWN',
    unplugged: 'UNPLUGGED',
    endpointsTitle: 'Endpoints',
    portUp: 'Port Up',
    physicalCableTitle: 'Physical Cable',
    unplugCable: '🔌 Unplug Cable',
    plugInCable: '🔌 Plug In Cable',
    cablePluggedPortDownWarn:
      'The cable is plugged in, but one of the connected ports is administratively down (Port Down). Click a device above to enable the port.',
    currentTerminalBtn: '>_ Active Terminal',
    useTerminalBtn: '>_ Open Terminal Here',
    ipConflictAlert: 'IP Conflict detected:',
    apipaAlertTitle: 'APIPA address detected (169.254.x.x):',
    apipaAlertBody:
      'Unable to obtain an IP from a DHCP server. Check DHCP service and try Renew DHCP or run ipconfig /renew.',
    interfacesTitle: (count) => `Interfaces (${count})`,
    connected: 'Connected',
    disconnected: 'Disconnected',
    vlanIdLabel: 'VLAN ID',
    invalidFormat: 'Invalid format',
    ipConflictShort: 'IP Conflict!',
    invalidMask: 'Invalid mask',
    invalidIp: 'Invalid IP',
    networkSettingsTitle: 'Network Settings',
    renewDhcpBtn: '↻ Renew DHCP (ipconfig /renew)',
    defaultGatewayLabel: 'Default Gateway',
    dnsServerLabel: 'DNS Server',
    dhcpServiceTitle: 'DHCP Service & Pool',
    dhcpEnabled: 'DHCP Enabled',
    dhcpDisabled: 'DHCP Disabled',
    poolRangeLabel: 'Pool Range',
    subnetMaskLabel: 'Subnet Mask',
    gatewayLabel: 'Gateway',
    dnsRecordsTitle: (count) => `DNS Records (${count})`,
    addRecordBtn: '+ Add Record',
    removeRecordTitle: 'Remove record',
    firewallRulesTitle: (count) => `Firewall Rules (${count})`,
    defaultActionLabel: (action) => `Default: ${action}`,
    noFirewallRules: 'No firewall rules configured',
    routingTableTitle: (count) => `Routing Table (${count})`,
    addRouteBtn: '+ Add Route',
    removeRouteTitle: 'Remove route',
    noStaticRoutes: 'No static routes configured',
    routeDestLabel: 'Destination',
    routeMaskLabel: 'Subnet Mask',
    routeNextHopLabel: 'Next Hop',
    routeInvalidNextHop: 'Invalid next hop',
    routeEnableLabel: 'Enabled',
    scorecardTitle: 'Diagnostic Scorecard',
    scorecardSubtitle: 'Summary of your network troubleshooting lab progress',
    closeBtn: '✕ Close',
    kpiOverallScore: 'Overall Score',
    kpiTotalTime: 'Total Time',
    kpiHintsUsed: 'Hints Used',
    kpiCommandsRun: 'Commands Run',
    tableColStatus: 'Status',
    tableColTime: 'Time',
    statusPassed: '✓ Passed',
    statusTodo: 'Pending',
    copySummaryBtn: '📋 Copy Summary',
    copiedExclaim: '✓ Copied!',
    downloadReportBtn: '⬇ Download .txt Report',
    resetAllProgressBtn: '🗑 Reset All Progress',
    reportGenerated: 'Generated',
    reportScore: (solved, total, pct) => `Score: ${solved}/${total} Labs Passed (${pct}%)`,
    reportTotals: (time, hints, cmds) =>
      `Total Time: ${time} | Hints Used: ${hints} | Commands Run: ${cmds}`,
    routineHistoryTitle: 'Routine History',
    routineStreakLabel: (days) => `${days}-day streak`,
    routineHistoryEmpty: 'No completed routine sessions yet.',
    routineColDate: 'Date',
    routineColMode: 'Mode',
    routineColResult: 'Result',
    routineColTime: 'Time',
    routineTitle: 'Routine Mode',
    routineModeLabel: {
      'daily-quick': 'Daily Quick (Random 3)',
      'full-run': 'Full Run (All Labs)',
      'unsolved-only': 'Unsolved Only',
      category: 'By Category',
    },
    routineCategoryLabel: 'Category',
    routineStartBtn: '▶ Start Routine',
    routineProgress: (current, total) => `Lab ${current}/${total}`,
    routineNextBtn: 'Next Lab →',
    routineFinishBtn: 'View Summary',
    routineSkipBtn: 'Skip',
    routineExitBtn: 'Exit',
    routineRestartBtn: 'Restart Routine',
    routineCompleteTitle: 'Routine Complete!',
    routineCompleteSummary: (passed, total, skipped, time) =>
      `Passed ${passed}/${total} labs (skipped ${skipped}) • Total time ${time}`,
    routineEmptyError: 'No labs match this filter.',
    routineStreakBadge: (days) => `🔥 ${days}d streak`,
  },
};

export function getUiText(lang: Language): UiDictionary {
  return DICTIONARIES[lang] ?? DICTIONARIES.th;
}

export function getCategoryLabel(category: ScenarioCategory, lang: Language): string {
  return CATEGORY_LABELS[lang]?.[category] ?? CATEGORY_LABELS.th[category] ?? category;
}

export function getStoredLanguage(): Language {
  try {
    const raw = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return raw === 'en' ? 'en' : 'th';
  } catch {
    return 'th';
  }
}

export function setStoredLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

export function getLocalizedScenarioTitle(scenario: Scenario, lang: Language): string {
  return lang === 'en' && scenario.en?.title ? scenario.en.title : scenario.title;
}

export function getLocalizedScenarioTicket(scenario: Scenario, lang: Language): string {
  return lang === 'en' && scenario.en?.ticket ? scenario.en.ticket : scenario.ticket;
}

export function getLocalizedScenarioGoal(scenario: Scenario, lang: Language): string {
  return lang === 'en' && scenario.en?.goal ? scenario.en.goal : scenario.goal;
}

export function getLocalizedScenarioHints(scenario: Scenario, lang: Language): string[] {
  if (lang === 'en' && scenario.en?.hints && scenario.en.hints.length > 0) {
    return scenario.en.hints;
  }
  return scenario.hints;
}

export function getLocalizedScenarioSolution(scenario: Scenario, lang: Language): string {
  return lang === 'en' && scenario.en?.solutionSummary
    ? scenario.en.solutionSummary
    : scenario.solutionSummary;
}

export function getLocalizedCheckDescription(
  scenario: Scenario,
  checkId: string,
  fallback: string,
  lang: Language,
): string {
  if (lang === 'en' && scenario.en?.checkDescriptions?.[checkId]) {
    return scenario.en.checkDescriptions[checkId];
  }
  return fallback;
}

export function getLocalizedDeviceNotes(
  scenario: Scenario,
  device: Device,
  lang: Language,
): string | undefined {
  if (lang === 'en' && scenario.en?.deviceNotes?.[device.id]) {
    return scenario.en.deviceNotes[device.id];
  }
  return device.notes;
}

export function getLocalizedFirewallRuleDesc(
  scenario: Scenario,
  rule: FirewallRule,
  lang: Language,
): string {
  if (lang === 'en' && scenario.en?.firewallRuleDescriptions?.[rule.id]) {
    return scenario.en.firewallRuleDescriptions[rule.id];
  }
  return rule.description;
}

export function localizeCheckResult(
  result: CheckFixResult,
  scenario: Scenario,
  lang: Language,
): CheckFixResult {
  const t = getUiText(lang);
  const outcomes = result.outcomes.map((o) => ({
    ...o,
    description: getLocalizedCheckDescription(scenario, o.checkId, o.description, lang),
  }));
  const passedCount = outcomes.filter((o) => o.passed).length;
  const passed = passedCount === outcomes.length;
  const failedLabels = outcomes
    .filter((o) => !o.passed)
    .map((o) => o.description)
    .join('; ');
  return {
    passed,
    outcomes,
    summary: passed
      ? t.checkSummaryPassed(outcomes.length)
      : t.checkSummaryFailed(passedCount, outcomes.length, failedLabels),
  };
}
