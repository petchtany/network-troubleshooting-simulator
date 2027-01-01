import type {
  Device,
  IpConflict,
  Language,
  NetworkLink,
  NetworkTopology,
  PacketTraceVisual,
} from '../types';
import { getUiText } from '../i18n';
import { isInterfaceLinkUp, isValidSubnetMask } from '../sim';

export type SelectionTarget =
  | { kind: 'device'; id: string }
  | { kind: 'link'; id: string }
  | null;

interface TopologyCanvasProps {
  lang: Language;
  topology: NetworkTopology;
  conflicts: IpConflict[];
  selection: SelectionTarget;
  terminalDeviceId: string;
  packetTrace: PacketTraceVisual | null;
  onClearTrace: () => void;
  onSelectDevice: (deviceId: string) => void;
  onSelectLink: (linkId: string) => void;
}

function subnetMaskToCidrLocal(mask?: string): number | null {
  if (!mask || !isValidSubnetMask(mask)) return null;
  const parts = mask.split('.').map(Number);
  let bits = 0;
  for (const octet of parts) {
    let n = octet;
    while (n > 0) {
      bits += n & 1;
      n >>= 1;
    }
  }
  return bits;
}

function getPrimaryIpLabel(device: Device): string {
  const iface = device.interfaces.find((i) => i.ip);
  if (!iface?.ip) {
    return device.type === 'switch' ? 'L2 Switch' : 'No IP';
  }
  const cidr = subnetMaskToCidrLocal(iface.subnetMask);
  if (cidr !== null) {
    return `${iface.ip}/${cidr}`;
  }
  if (iface.subnetMask) {
    return `${iface.ip} (${iface.subnetMask})`;
  }
  return iface.ip;
}

function isLinkOperational(topology: NetworkTopology, link: NetworkLink): boolean {
  if (!link.up) return false;
  const fromDev = topology.devices.find((d) => d.id === link.fromDeviceId);
  const toDev = topology.devices.find((d) => d.id === link.toDeviceId);
  const fromIf = fromDev?.interfaces.find((i) => i.id === link.fromInterfaceId);
  const toIf = toDev?.interfaces.find((i) => i.id === link.toInterfaceId);
  return Boolean(fromIf?.adminUp && toIf?.adminUp);
}

function getDeviceStatus(
  topology: NetworkTopology,
  device: Device,
  conflictedDeviceIds: Set<string>,
): 'up' | 'down' | 'conflict' {
  if (conflictedDeviceIds.has(device.id)) return 'conflict';
  const hasUpLink = device.interfaces.some((iface) =>
    isInterfaceLinkUp(topology, device.id, iface.id),
  );
  return hasUpLink ? 'up' : 'down';
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function DeviceGlyph({ type }: { type: Device['type'] }) {
  switch (type) {
    case 'pc':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-13" y="-11" width="26" height="17" rx="2" fill="#0f172a" />
          <line x1="-10" y1="-6" x2="2" y2="-6" strokeOpacity="0.6" />
          <line x1="-10" y1="-2" x2="6" y2="-2" strokeOpacity="0.4" />
          <path d="M-4 6v4M4 6v4M-9 10h18" />
        </g>
      );
    case 'switch':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-15" y="-9" width="30" height="18" rx="2.5" fill="#0f172a" />
          <path d="M-9 -3h7m-2 -2l2 2l-2 2" />
          <path d="M9 3h-7m2 -2l-2 2l2 2" />
          <circle cx="-10" cy="4" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="10" cy="-4" r="1.2" fill="currentColor" stroke="none" />
        </g>
      );
    case 'router':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="0" cy="0" r="14" fill="#0f172a" />
          <path d="M0 -9v5m-2.5 -2.5L0 -9l2.5 2.5" />
          <path d="M0 9V4m-2.5 2.5L0 9l2.5 -2.5" />
          <path d="M-9 0h5m-2.5 -2.5L-9 0l2.5 2.5" />
          <path d="M9 0H4m2.5 -2.5L9 0l-2.5 2.5" />
        </g>
      );
    case 'firewall':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 -14L12 -9v8c0 6.5-5 11-12 13C-7 10 -12 5.5 -12 -1v-8L0 -14z" fill="#0f172a" />
          <line x1="-8" y1="-2" x2="8" y2="-2" />
          <line x1="-6" y1="3" x2="6" y2="3" />
          <line x1="0" y1="-8" x2="0" y2="-2" />
          <line x1="-3" y1="-2" x2="-3" y2="3" />
          <line x1="3" y1="-2" x2="3" y2="3" />
        </g>
      );
    case 'server':
      return (
        <g stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-12" y="-13" width="24" height="8" rx="1.5" fill="#0f172a" />
          <rect x="-12" y="-3" width="24" height="8" rx="1.5" fill="#0f172a" />
          <rect x="-12" y="7" width="24" height="7" rx="1.5" fill="#0f172a" />
          <circle cx="-7" cy="-9" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="-7" cy="1" r="1.3" fill="currentColor" stroke="none" />
          <circle cx="-7" cy="10.5" r="1.3" fill="currentColor" stroke="none" />
          <line x1="1" y1="-9" x2="8" y2="-9" />
          <line x1="1" y1="1" x2="8" y2="1" />
          <line x1="1" y1="10.5" x2="8" y2="10.5" />
        </g>
      );
  }
}

export function TopologyCanvas({
  lang,
  topology,
  conflicts,
  selection,
  terminalDeviceId,
  packetTrace,
  onClearTrace,
  onSelectDevice,
  onSelectLink,
}: TopologyCanvasProps) {
  const t = getUiText(lang);
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const conflictedDeviceIds = new Set(conflicts.flatMap((c) => c.deviceIds));

  // Build traversed link & device sets from active packetTrace
  const tracedDeviceIds = new Set<string>(packetTrace?.pathDeviceIds ?? []);
  const tracedLinkDirections = new Map<string, { from: string; to: string }>();
  if (packetTrace && packetTrace.pathDeviceIds.length > 1) {
    for (let i = 0; i < packetTrace.pathDeviceIds.length - 1; i++) {
      const a = packetTrace.pathDeviceIds[i];
      const b = packetTrace.pathDeviceIds[i + 1];
      tracedLinkDirections.set(pairKey(a, b), { from: a, to: b });
    }
  }
  const traceBlockedId =
    packetTrace && !packetTrace.success ? packetTrace.blockedByDeviceId : undefined;
  const traceStopId =
    packetTrace && !packetTrace.success && !traceBlockedId && packetTrace.pathDeviceIds.length > 0
      ? packetTrace.pathDeviceIds[packetTrace.pathDeviceIds.length - 1]
      : undefined;

  const tracePathNames =
    packetTrace?.pathDeviceIds
      .map((id) => deviceMap.get(id)?.name ?? id)
      .join(' → ') ?? '';

  return (
    <section className="panel topology-panel" aria-label="Network Topology">
      <div className="panel-header">
        <div className="panel-title-group">
          <h3 className="panel-title">{t.topologyTitle}</h3>
          <span className="panel-hint">{t.topologyHint}</span>
        </div>
        <div className="topology-legend">
          <span className="legend-item">
            <span className="legend-dot is-up" /> Up
          </span>
          <span className="legend-item">
            <span className="legend-dot is-down" /> Down
          </span>
          <span className="legend-item">
            <span className="legend-dot is-conflict" /> IP Conflict
          </span>
        </div>
      </div>

      {packetTrace && (
        <div
          className={`trace-banner ${packetTrace.success ? 'is-success' : 'is-fail'}`}
          data-testid="packet-trace-banner"
        >
          <div className="trace-banner-info">
            <span className="trace-badge mono">
              {packetTrace.command.toUpperCase()} {packetTrace.target}
            </span>
            <span className="trace-status">
              {packetTrace.success ? t.traceSuccess : t.traceFailed}
            </span>
            {tracePathNames && <span className="trace-path mono">{tracePathNames}</span>}
            {!packetTrace.success && packetTrace.errorReason && (
              <span className="trace-reason">({packetTrace.errorReason})</span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-xs btn-secondary"
            data-testid="btn-clear-trace"
            onClick={onClearTrace}
          >
            {t.clearTrace}
          </button>
        </div>
      )}

      <div className="topology-viewport">
        <svg
          viewBox="0 0 800 400"
          className="topology-svg"
          data-testid="topology-svg"
          role="img"
          aria-label="Interactive network topology diagram"
        >
          <defs>
            <pattern id="topo-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="#1e293b"
                strokeWidth="0.7"
                strokeOpacity="0.65"
              />
            </pattern>
            <filter id="selected-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38bdf8" floodOpacity="0.7" />
            </filter>
            <filter id="trace-glow-ok" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#38bdf8" floodOpacity="0.85" />
            </filter>
            <filter id="trace-glow-fail" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#f59e0b" floodOpacity="0.85" />
            </filter>
          </defs>

          <rect x="0" y="0" width="800" height="400" fill="url(#topo-grid)" />

          {/* Links layer */}
          <g className="topology-links">
            {topology.links.map((link) => {
              const from = deviceMap.get(link.fromDeviceId);
              const to = deviceMap.get(link.toDeviceId);
              if (!from || !to) return null;

              const up = isLinkOperational(topology, link);
              const isSelected = selection?.kind === 'link' && selection.id === link.id;
              const tracedDir = tracedLinkDirections.get(
                pairKey(link.fromDeviceId, link.toDeviceId),
              );
              const traceFrom = tracedDir ? deviceMap.get(tracedDir.from) ?? from : from;
              const traceTo = tracedDir ? deviceMap.get(tracedDir.to) ?? to : to;
              const midX = (from.x + to.x) / 2;
              const midY = (from.y + to.y) / 2;

              return (
                <g
                  key={link.id}
                  className={`topo-link ${up ? 'is-up' : 'is-down'} ${isSelected ? 'is-selected' : ''} ${tracedDir ? 'is-traced' : ''}`}
                  data-testid={`topo-link-${link.id}`}
                  onClick={() => onSelectLink(link.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Wide invisible click target */}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="transparent"
                    strokeWidth="18"
                  />
                  {/* Selection highlight */}
                  {isSelected && (
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke="#38bdf8"
                      strokeWidth="7"
                      strokeOpacity="0.35"
                      strokeLinecap="round"
                    />
                  )}
                  {/* Base cable */}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={up ? '#22c55e' : '#ef4444'}
                    strokeWidth={isSelected ? '3.5' : '2.6'}
                    strokeDasharray={up ? undefined : '7 5'}
                    strokeLinecap="round"
                    strokeOpacity={tracedDir ? 0.45 : 1}
                  />

                  {/* Packet trace animated flow overlay */}
                  {tracedDir && packetTrace && (
                    <g>
                      <line
                        x1={traceFrom.x}
                        y1={traceFrom.y}
                        x2={traceTo.x}
                        y2={traceTo.y}
                        stroke={packetTrace.success ? '#38bdf8' : '#f59e0b'}
                        strokeWidth="6"
                        strokeOpacity="0.28"
                        strokeLinecap="round"
                      />
                      <line
                        className="trace-flow-line"
                        x1={traceFrom.x}
                        y1={traceFrom.y}
                        x2={traceTo.x}
                        y2={traceTo.y}
                        stroke={packetTrace.success ? '#38bdf8' : '#fb923c'}
                        strokeWidth="3.4"
                        strokeDasharray="9 7"
                        strokeLinecap="round"
                        filter={
                          packetTrace.success ? 'url(#trace-glow-ok)' : 'url(#trace-glow-fail)'
                        }
                      />
                    </g>
                  )}

                  {/* DOWN badge or link label */}
                  {!up ? (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x="-24"
                        y="-10"
                        width="48"
                        height="20"
                        rx="5"
                        fill="#450a0a"
                        stroke="#ef4444"
                        strokeWidth="1.2"
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill="#fca5a5"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        ✕ DOWN
                      </text>
                    </g>
                  ) : link.label ? (
                    <g transform={`translate(${midX}, ${midY - 10})`}>
                      <rect
                        x="-32"
                        y="-8"
                        width="64"
                        height="15"
                        rx="4"
                        fill="#0f172a"
                        fillOpacity="0.85"
                        stroke="#334155"
                        strokeWidth="0.8"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {link.label}
                      </text>
                    </g>
                  ) : null}
                </g>
              );
            })}
          </g>

          {/* Devices layer */}
          <g className="topology-devices">
            {topology.devices.map((device) => {
              const status = getDeviceStatus(topology, device, conflictedDeviceIds);
              const isSelected = selection?.kind === 'device' && selection.id === device.id;
              const isTerminalHost = device.id === terminalDeviceId;
              const isTracedNode = tracedDeviceIds.has(device.id);
              const isBlockedNode = traceBlockedId === device.id;
              const isStopNode = traceStopId === device.id;
              const ipLabel = getPrimaryIpLabel(device);

              const statusColor =
                status === 'conflict'
                  ? '#f59e0b'
                  : status === 'up'
                    ? '#22c55e'
                    : '#ef4444';

              const glyphColor =
                device.type === 'firewall'
                  ? '#fb923c'
                  : device.type === 'router'
                    ? '#818cf8'
                    : device.type === 'switch'
                      ? '#34d399'
                      : device.type === 'server'
                        ? '#a78bfa'
                        : '#38bdf8';

              const labelWidth = Math.max(76, Math.min(184, ipLabel.length * 6.4 + 16));
              const halfW = labelWidth / 2;
              const labelOffsetX = Math.max(8 + halfW - device.x, Math.min(792 - halfW - device.x, 0));
              // Keep label safely inside viewBox bottom edge (y <= 340)
              const labelBelow = device.y <= 340;
              const nameY = labelBelow ? 42 : -44;
              const ipBoxY = labelBelow ? 48 : -64;

              return (
                <g
                  key={device.id}
                  transform={`translate(${device.x}, ${device.y})`}
                  className={`topo-node ${isSelected ? 'is-selected' : ''} ${isTracedNode ? 'is-traced' : ''}`}
                  data-testid={`topo-device-${device.id}`}
                  onClick={() => onSelectDevice(device.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <title>{`${device.name} (${device.type.toUpperCase()}) — ${ipLabel}`}</title>

                  {/* Packet trace halo */}
                  {isTracedNode && packetTrace && (
                    <circle
                      cx="0"
                      cy="0"
                      r="32"
                      fill={
                        isBlockedNode
                          ? '#ef4444'
                          : packetTrace.success
                            ? '#38bdf8'
                            : '#f59e0b'
                      }
                      fillOpacity="0.14"
                      stroke={
                        isBlockedNode
                          ? '#ef4444'
                          : packetTrace.success
                            ? '#38bdf8'
                            : '#f59e0b'
                      }
                      strokeWidth="2.2"
                      strokeDasharray={packetTrace.success ? undefined : '5 3'}
                    />
                  )}

                  {/* Selection ring */}
                  {isSelected && (
                    <circle
                      cx="0"
                      cy="0"
                      r="30"
                      fill="#38bdf8"
                      fillOpacity="0.12"
                      stroke="#38bdf8"
                      strokeWidth="2.2"
                      filter="url(#selected-glow)"
                    />
                  )}

                  {/* Conflict pulse ring */}
                  {status === 'conflict' && (
                    <circle
                      cx="0"
                      cy="0"
                      r="29"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                  )}

                  {/* Node container circle */}
                  <circle
                    className="node-body"
                    cx="0"
                    cy="0"
                    r="24"
                    fill="#111827"
                    stroke={
                      isBlockedNode
                        ? '#ef4444'
                        : isSelected
                          ? '#38bdf8'
                          : status === 'conflict'
                            ? '#f59e0b'
                            : isTracedNode && packetTrace
                              ? packetTrace.success
                                ? '#38bdf8'
                                : '#f59e0b'
                              : '#334155'
                    }
                    strokeWidth="2"
                  />

                  {/* Icon */}
                  <g color={glyphColor}>
                    <DeviceGlyph type={device.type} />
                  </g>

                  {/* Status dot */}
                  <circle
                    cx="17"
                    cy="-17"
                    r="5.5"
                    fill={statusColor}
                    stroke="#0b1120"
                    strokeWidth="2"
                  />

                  {/* Conflict exclamation badge */}
                  {status === 'conflict' && (
                    <g transform="translate(-18, -18)">
                      <circle cx="0" cy="0" r="8" fill="#f59e0b" stroke="#0b1120" strokeWidth="1.6" />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#0b1120"
                        fontSize="10"
                        fontWeight="800"
                      >
                        !
                      </text>
                    </g>
                  )}

                  {/* BLOCKED or STOP badge from packet trace */}
                  {(isBlockedNode || isStopNode) && (
                    <g
                      transform="translate(0, -38)"
                      data-testid={
                        isBlockedNode ? `trace-blocked-${device.id}` : `trace-stop-${device.id}`
                      }
                    >
                      <rect
                        x={isBlockedNode ? -34 : -26}
                        y="-9"
                        width={isBlockedNode ? 68 : 52}
                        height="18"
                        rx="5"
                        fill={isBlockedNode ? '#450a0a' : '#451a03'}
                        stroke={isBlockedNode ? '#ef4444' : '#f59e0b'}
                        strokeWidth="1.3"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill={isBlockedNode ? '#fca5a5' : '#fde68a'}
                        fontSize="9"
                        fontWeight="800"
                        fontFamily="monospace"
                      >
                        {isBlockedNode ? '✕ BLOCKED' : '✕ STOP'}
                      </text>
                    </g>
                  )}

                  {/* Active terminal badge */}
                  {isTerminalHost && (
                    <g transform="translate(18, 17)">
                      <rect
                        x="-12"
                        y="-8"
                        width="24"
                        height="16"
                        rx="4"
                        fill="#0ea5e9"
                        stroke="#0b1120"
                        strokeWidth="1.5"
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fill="#082f49"
                        fontSize="9.5"
                        fontWeight="800"
                        fontFamily="monospace"
                      >
                        &gt;_
                      </text>
                    </g>
                  )}

                  {/* Device name */}
                  <text
                    x="0"
                    y={nameY}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {device.name}
                  </text>

                  {/* Primary IP / mask pill */}
                  <g transform={`translate(${labelOffsetX}, ${ipBoxY})`}>
                    <rect
                      x={-labelWidth / 2}
                      y="0"
                      width={labelWidth}
                      height="17"
                      rx="4"
                      fill="#0f172a"
                      fillOpacity="0.92"
                      stroke={status === 'conflict' ? '#f59e0b' : '#253248'}
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="11.5"
                      textAnchor="middle"
                      fill={status === 'conflict' ? '#fcd34d' : '#94a3b8'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {ipLabel}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </section>
  );
}
