// Locked shared contract for Network Troubleshooting Simulator (v1).
// Workers must NOT modify this file without coordinator approval.

export type Language = 'th' | 'en';

export type DeviceType = 'pc' | 'switch' | 'router' | 'firewall' | 'server';

export type FirewallAction = 'allow' | 'deny';

export type TrafficProtocol = 'any' | 'icmp' | 'dns' | 'http';

export interface StaticRoute {
  id: string;
  enabled: boolean;
  destination: string; // IPv4 network address (e.g. '10.0.2.0')
  subnetMask: string;  // IPv4 subnet mask (e.g. '255.255.255.0')
  nextHop: string;     // Next-hop IPv4 address (e.g. '172.16.0.2')
}

export interface NetworkInterface {
  id: string;
  name: string;
  mac: string;
  ip?: string;
  subnetMask?: string;
  adminUp: boolean;
  vlan?: number; // L2 VLAN ID on switch ports (defaults to 1 when omitted)
}

export interface DnsRecord {
  hostname: string;
  ip: string;
}

export interface DhcpConfig {
  enabled: boolean;
  poolStart: string;
  poolEnd: string;
  subnetMask: string;
  gateway: string;
  dnsServer: string;
}

export interface FirewallRule {
  id: string;
  enabled: boolean;
  action: FirewallAction;
  protocol: TrafficProtocol;
  source: string;      // 'any', single IPv4, or CIDR (e.g. '192.168.1.0/24')
  destination: string; // 'any', single IPv4, or CIDR
  description: string;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  x: number; // SVG viewBox X coordinate (0..800)
  y: number; // SVG viewBox Y coordinate (0..400)
  interfaces: NetworkInterface[];
  gateway?: string;
  dnsServer?: string;
  dhcpEnabled?: boolean;
  dnsRecords?: DnsRecord[];
  dhcpConfig?: DhcpConfig;
  firewallRules?: FirewallRule[];
  firewallDefaultAction?: FirewallAction; // defaults to 'allow' if omitted
  staticRoutes?: StaticRoute[];
  notes?: string;
}

export interface NetworkLink {
  id: string;
  fromDeviceId: string;
  fromInterfaceId: string;
  toDeviceId: string;
  toInterfaceId: string;
  up: boolean; // physical cable state
  label?: string;
}

export interface NetworkTopology {
  devices: Device[];
  links: NetworkLink[];
  defaultTerminalDeviceId: string;
}

// --- Simulation results ---

export interface IpConflict {
  ip: string;
  deviceIds: string[];
  deviceNames: string[];
}

export interface DnsLookupResult {
  success: boolean;
  hostname: string;
  serverIp: string;
  serverName?: string;
  resolvedIp?: string;
  errorReason?: string;
}

export interface PingResult {
  success: boolean;
  targetInput: string;
  resolvedIp?: string;
  packetsSent: number;
  packetsReceived: number;
  rttMs?: number;
  ttl?: number;
  pathDeviceIds: string[];
  blockedByDeviceId?: string;
  blockedRuleId?: string;
  errorReason?: string;
}

export interface TracertHop {
  hop: number;
  ip?: string;
  deviceName?: string;
  rttMs?: number;
  timedOut: boolean;
  note?: string;
}

export interface TracertResult {
  success: boolean;
  targetInput: string;
  resolvedIp?: string;
  hops: TracertHop[];
  errorReason?: string;
}

export interface ArpEntry {
  ip: string;
  mac: string;
  type: 'dynamic' | 'static';
  deviceName?: string;
  conflict?: boolean;
}

export interface TrafficCheckResult {
  success: boolean;
  resolvedIp?: string;
  pathDeviceIds: string[];
  blockedByDeviceId?: string;
  blockedRuleId?: string;
  errorReason?: string;
}

export interface DhcpRenewResult {
  success: boolean;
  topology: NetworkTopology;
  assignedIp?: string;
  subnetMask?: string;
  gateway?: string;
  dnsServer?: string;
  dhcpServerName?: string;
  dhcpServerIp?: string;
  apipaFallback?: boolean;
  errorReason?: string;
}

export interface PacketTraceVisual {
  command: 'ping' | 'tracert' | 'curl';
  target: string;
  success: boolean;
  pathDeviceIds: string[];
  blockedByDeviceId?: string;
  errorReason?: string;
}

// --- Scenarios & Checks ---

export type ScenarioCategory =
  | 'layer1-link'
  | 'subnet-mask'
  | 'default-gateway'
  | 'dns'
  | 'ip-conflict'
  | 'firewall'
  | 'dhcp-apipa'
  | 'vlan'
  | 'static-routing'
  | 'multi-fault';

export interface ScenarioLocalizedText {
  title: string;
  ticket: string;
  goal: string;
  hints: string[];
  solutionSummary: string;
  checkDescriptions: Record<string, string>; // keyed by check.id
  deviceNotes?: Record<string, string>;      // keyed by device.id
  firewallRuleDescriptions?: Record<string, string>; // keyed by rule.id
}

export type ScenarioCheck =
  | {
      id: string;
      description: string;
      type: 'ping';
      fromDeviceId: string;
      target: string; // IP or hostname
      expectSuccess: boolean;
    }
  | {
      id: string;
      description: string;
      type: 'dns';
      fromDeviceId: string;
      hostname: string;
      expectedIp: string;
    }
  | {
      id: string;
      description: string;
      type: 'no-ip-conflict';
    }
  | {
      id: string;
      description: string;
      type: 'traffic';
      fromDeviceId: string;
      target: string;
      protocol: TrafficProtocol;
      expectSuccess: boolean;
    };

export interface ScenarioCheckOutcome {
  checkId: string;
  description: string;
  passed: boolean;
  detail: string;
}

export interface CheckFixResult {
  passed: boolean;
  outcomes: ScenarioCheckOutcome[];
  summary: string;
}

export interface Scenario {
  id: string;
  number: number;
  title: string;
  category: ScenarioCategory;
  difficulty: 'Beginner' | 'Intermediate';
  ticket: string;       // Realistic IT support ticket description
  goal: string;         // What the trainee must restore
  hints: string[];      // Progressive hints (revealed one by one)
  solutionSummary: string;
  initialTopology: NetworkTopology;
  checks: ScenarioCheck[];
  applySolution: (topology: NetworkTopology) => NetworkTopology;
  en?: ScenarioLocalizedText;
}

export type RoutineMode = 'daily-quick' | 'full-run' | 'unsolved-only' | 'category';

export interface RoutineSession {
  id: string;
  mode: RoutineMode;
  category?: ScenarioCategory;
  scenarioIds: string[];
  currentIndex: number;
  passedIds: string[];
  skippedIds: string[];
  startedAt: string;
  elapsedSeconds: number;
  finished: boolean;
  finishedAt?: string;
}

export interface RoutineHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD local date
  mode: RoutineMode;
  category?: ScenarioCategory;
  passedCount: number;
  totalCount: number;
  elapsedSeconds: number;
  completedAt: string;
}

export interface RoutineStore {
  history: RoutineHistoryEntry[];
  streakDays: number;
  lastPracticeDate?: string; // YYYY-MM-DD
}

export interface ScenarioProgress {
  solved: boolean;
  hintsUsed: number;
  elapsedSeconds: number;
  commandsRun: number;
  solvedAt?: string;
}

// --- Terminal / CLI ---

export interface TerminalLine {
  id: string;
  kind: 'command' | 'output' | 'error' | 'info';
  text: string;
}

export interface CommandResult {
  lines: string[];
  isError?: boolean;
  clearScreen?: boolean;
  updatedTopology?: NetworkTopology;
  packetTrace?: PacketTraceVisual;
}
