import { useEffect, useState } from 'react';
import type {
  Device,
  DnsRecord,
  FirewallAction,
  IpConflict,
  NetworkInterface,
  NetworkLink,
  NetworkTopology,
} from '../types';
import { isInterfaceLinkUp, isValidIpv4, isValidSubnetMask } from '../sim';
import type { SelectionTarget } from './TopologyCanvas';

interface InspectorPanelProps {
  topology: NetworkTopology;
  conflicts: IpConflict[];
  selection: SelectionTarget;
  terminalDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onSetTerminalDevice: (deviceId: string) => void;
  onUpdateInterface: (
    deviceId: string,
    interfaceId: string,
    patch: Partial<NetworkInterface>,
  ) => void;
  onUpdateDevice: (deviceId: string, patch: Partial<Device>) => void;
  onUpdateDnsRecord: (deviceId: string, index: number, record: DnsRecord) => void;
  onAddDnsRecord: (deviceId: string) => void;
  onRemoveDnsRecord: (deviceId: string, index: number) => void;
  onToggleFirewallRule: (deviceId: string, ruleId: string) => void;
  onSetFirewallRuleAction: (deviceId: string, ruleId: string, action: FirewallAction) => void;
  onToggleLink: (linkId: string) => void;
  onToggleDhcpService: (deviceId: string) => void;
  onRenewDhcp: (deviceId: string) => void;
}

const DEVICE_TYPE_LABELS: Record<Device['type'], string> = {
  pc: 'PC',
  switch: 'SWITCH',
  router: 'ROUTER',
  firewall: 'FIREWALL',
  server: 'SERVER',
};

function getCidrHint(mask?: string): string | null {
  if (!mask || !isValidSubnetMask(mask)) return null;
  let bits = 0;
  for (const octet of mask.split('.').map(Number)) {
    let n = octet;
    while (n > 0) {
      bits += n & 1;
      n >>= 1;
    }
  }
  return `/${bits}`;
}

function VlanInput({
  testId,
  value,
  onChange,
}: {
  testId: string;
  value: number;
  onChange: (vlan: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  return (
    <input
      type="number"
      min={1}
      max={4094}
      className="input mono input-sm vlan-input"
      data-testid={testId}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = Number.parseInt(raw, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 4094) {
          onChange(parsed);
        }
      }}
      onBlur={() => {
        const parsed = Number.parseInt(draft, 10);
        if (Number.isNaN(parsed) || parsed < 1 || parsed > 4094) {
          setDraft(String(value));
        }
      }}
    />
  );
}

export function InspectorPanel({
  topology,
  conflicts,
  selection,
  terminalDeviceId,
  onSelectDevice,
  onSetTerminalDevice,
  onUpdateInterface,
  onUpdateDevice,
  onUpdateDnsRecord,
  onAddDnsRecord,
  onRemoveDnsRecord,
  onToggleFirewallRule,
  onSetFirewallRuleAction,
  onToggleLink,
  onToggleDhcpService,
  onRenewDhcp,
}: InspectorPanelProps) {
  const selectedDevice: Device | undefined =
    selection?.kind === 'device'
      ? topology.devices.find((d) => d.id === selection.id)
      : undefined;

  const selectedLink: NetworkLink | undefined =
    selection?.kind === 'link'
      ? topology.links.find((l) => l.id === selection.id)
      : undefined;

  if (!selectedDevice && !selectedLink) {
    return (
      <aside className="panel inspector-panel" data-testid="inspector-panel">
        <div className="panel-header">
          <h3 className="panel-title">Inspector</h3>
        </div>
        <div className="inspector-empty">
          <p>เลือกอุปกรณ์หรือสายเคเบิลบนแผนผัง Topology เพื่อดูรายละเอียดและแก้ไขค่าคอนฟิก</p>
        </div>
      </aside>
    );
  }

  if (selectedLink) {
    const fromDev = topology.devices.find((d) => d.id === selectedLink.fromDeviceId);
    const toDev = topology.devices.find((d) => d.id === selectedLink.toDeviceId);
    const fromIf = fromDev?.interfaces.find((i) => i.id === selectedLink.fromInterfaceId);
    const toIf = toDev?.interfaces.find((i) => i.id === selectedLink.toInterfaceId);
    const effectiveUp = Boolean(selectedLink.up && fromIf?.adminUp && toIf?.adminUp);

    return (
      <aside className="panel inspector-panel" data-testid="inspector-panel">
        <div className="panel-header">
          <div className="inspector-title-row">
            <h3 className="panel-title">Cable / Link</h3>
            <span className={`status-pill ${effectiveUp ? 'is-up' : 'is-down'}`}>
              {effectiveUp ? 'LINK UP' : selectedLink.up ? 'PORT DOWN' : 'UNPLUGGED'}
            </span>
          </div>
        </div>

        <div className="inspector-body">
          <div className="inspector-section">
            <h4 className="section-title">การเชื่อมต่อ (Endpoints)</h4>
            <div className="link-endpoints-card">
              <div className="link-endpoint">
                <button
                  type="button"
                  className="endpoint-link-btn"
                  onClick={() => fromDev && onSelectDevice(fromDev.id)}
                >
                  {fromDev?.name ?? selectedLink.fromDeviceId}
                </button>
                <span className="mono">{fromIf?.name ?? selectedLink.fromInterfaceId}</span>
                <span className={`mini-badge ${fromIf?.adminUp ? 'is-up' : 'is-down'}`}>
                  {fromIf?.adminUp ? 'Port Up' : 'Port Down'}
                </span>
              </div>

              <div className="link-connector-arrow" aria-hidden="true">
                ↕
              </div>

              <div className="link-endpoint">
                <button
                  type="button"
                  className="endpoint-link-btn"
                  onClick={() => toDev && onSelectDevice(toDev.id)}
                >
                  {toDev?.name ?? selectedLink.toDeviceId}
                </button>
                <span className="mono">{toIf?.name ?? selectedLink.toInterfaceId}</span>
                <span className={`mini-badge ${toIf?.adminUp ? 'is-up' : 'is-down'}`}>
                  {toIf?.adminUp ? 'Port Up' : 'Port Down'}
                </span>
              </div>
            </div>
          </div>

          <div className="inspector-section">
            <h4 className="section-title">สถานะสายเคเบิล (Physical Cable)</h4>
            <button
              type="button"
              data-testid={`btn-toggle-link-${selectedLink.id}`}
              className={`btn btn-full ${selectedLink.up ? 'btn-danger-outline' : 'btn-success'}`}
              onClick={() => onToggleLink(selectedLink.id)}
            >
              {selectedLink.up ? '🔌 Unplug Cable (ถอดสาย LAN)' : '🔌 Plug In Cable (เสียบสาย LAN)'}
            </button>

            {selectedLink.up && !effectiveUp && (
              <div className="alert-banner is-warning">
                สายเคเบิลเสียบอยู่แล้ว แต่พอร์ตของอุปกรณ์ปลายทางยังถูกปิด (Port Down)
                กรุณาคลิกที่อุปกรณ์ด้านบนเพื่อเปิดพอร์ต
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  // Device Inspector
  const device = selectedDevice!;
  const isTerminalCapable = device.type === 'pc' || device.type === 'server';
  const isCurrentTerminal = device.id === terminalDeviceId;
  const deviceConflicts = conflicts.filter((c) => c.deviceIds.includes(device.id));
  const conflictIpSet = new Set(conflicts.map((c) => c.ip));
  const hasApipaIp = device.interfaces.some((i) => i.ip?.startsWith('169.254.'));

  const showGateway =
    device.type === 'pc' || device.type === 'server' || device.gateway !== undefined;
  const showDns =
    device.type === 'pc' || device.type === 'server' || device.dnsServer !== undefined;
  const gatewayValue = device.gateway ?? '';
  const dnsValue = device.dnsServer ?? '';
  const gatewayValid = gatewayValue === '' || isValidIpv4(gatewayValue);
  const dnsValid = dnsValue === '' || isValidIpv4(dnsValue);

  return (
    <aside className="panel inspector-panel" data-testid="inspector-panel">
      <div className="panel-header inspector-device-header">
        <div>
          <div className="inspector-title-row">
            <h3 className="panel-title">{device.name}</h3>
            <span className={`badge badge-type-${device.type}`}>
              {DEVICE_TYPE_LABELS[device.type]}
            </span>
          </div>
          {device.notes && <p className="inspector-notes">{device.notes}</p>}
        </div>

        {isTerminalCapable && (
          <button
            type="button"
            data-testid="btn-use-terminal"
            className={`btn btn-sm ${isCurrentTerminal ? 'btn-active-terminal' : 'btn-secondary'}`}
            onClick={() => onSetTerminalDevice(device.id)}
            disabled={isCurrentTerminal}
          >
            {isCurrentTerminal ? '>_ Terminal ปัจจุบัน' : '>_ ใช้ Terminal เครื่องนี้'}
          </button>
        )}
      </div>

      <div className="inspector-body">
        {deviceConflicts.length > 0 && (
          <div className="alert-banner is-warning" role="alert">
            <strong>ตรวจพบ IP ชนกัน (IP Conflict):</strong>{' '}
            {deviceConflicts
              .map((c) => `${c.ip} (${c.deviceNames.join(', ')})`)
              .join(' | ')}
          </div>
        )}

        {hasApipaIp && (
          <div className="alert-banner is-warning" role="alert">
            <strong>ตรวจพบ IP แบบ APIPA (169.254.x.x):</strong> เครื่องไม่สามารถรับ IP จาก DHCP Server ได้
            ตรวจสอบบริการ DHCP แล้วลองกด <code>Renew DHCP</code> หรือรัน <code>ipconfig /renew</code>
          </div>
        )}

        {/* Interfaces */}
        <section className="inspector-section">
          <h4 className="section-title">Interfaces ({device.interfaces.length})</h4>
          <div className="interface-list">
            {device.interfaces.map((iface) => {
              const connected = isInterfaceLinkUp(topology, device.id, iface.id);
              const editableL3 =
                device.type !== 'switch' ||
                iface.ip !== undefined ||
                iface.subnetMask !== undefined;

              const ipVal = iface.ip ?? '';
              const maskVal = iface.subnetMask ?? '';
              const ipValid = ipVal === '' || isValidIpv4(ipVal);
              const maskValid = maskVal === '' || isValidSubnetMask(maskVal);
              const ipConflict = Boolean(ipVal && conflictIpSet.has(ipVal));
              const cidrHint = getCidrHint(maskVal);

              return (
                <div key={iface.id} className="interface-card">
                  <div className="interface-head">
                    <div className="interface-id">
                      <span className="mono iface-name">{iface.name}</span>
                      <span className={`mini-badge ${connected ? 'is-up' : 'is-down'}`}>
                        {connected ? 'Connected' : 'Disconnected'}
                      </span>
                      {iface.vlan !== undefined && (
                        <span className="mini-badge is-vlan mono">VLAN {iface.vlan}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      data-testid={`iface-toggle-${device.id}-${iface.id}`}
                      className={`port-toggle ${iface.adminUp ? 'is-on' : 'is-off'}`}
                      onClick={() =>
                        onUpdateInterface(device.id, iface.id, { adminUp: !iface.adminUp })
                      }
                    >
                      {iface.adminUp ? 'Port Up' : 'Port Down'}
                    </button>
                  </div>

                  <div className="interface-mac">
                    <span className="field-meta-label">MAC:</span>
                    <span className="mono">{iface.mac}</span>
                  </div>

                  {device.type === 'switch' && (
                    <div className="vlan-row">
                      <label className="vlan-label">
                        <span className="field-label">VLAN ID</span>
                        <VlanInput
                          testId={`input-vlan-${device.id}-${iface.id}`}
                          value={iface.vlan ?? 1}
                          onChange={(vlan) =>
                            onUpdateInterface(device.id, iface.id, { vlan })
                          }
                        />
                      </label>
                    </div>
                  )}

                  {editableL3 && (
                    <div className="field-grid">
                      <label className="field">
                        <span className="field-label">
                          IP Address
                          {ipVal && !ipValid && <span className="val-err">รูปแบบไม่ถูกต้อง</span>}
                          {ipValid && ipConflict && (
                            <span className="val-warn">IP ชนกัน!</span>
                          )}
                          {ipVal && ipValid && !ipConflict && (
                            <span className="val-ok">✓</span>
                          )}
                        </span>
                        <input
                          type="text"
                          className={`input mono ${!ipValid ? 'is-invalid' : ipConflict ? 'is-warning' : ''}`}
                          data-testid={`input-ip-${device.id}-${iface.id}`}
                          value={ipVal}
                          placeholder="e.g. 192.168.10.20"
                          onChange={(e) =>
                            onUpdateInterface(device.id, iface.id, {
                              ip: e.target.value.trim(),
                            })
                          }
                        />
                      </label>

                      <label className="field">
                        <span className="field-label">
                          Subnet Mask
                          {maskVal && !maskValid && (
                            <span className="val-err">Mask ไม่ถูกต้อง</span>
                          )}
                          {cidrHint && <span className="val-ok">{cidrHint}</span>}
                        </span>
                        <input
                          type="text"
                          className={`input mono ${!maskValid ? 'is-invalid' : ''}`}
                          data-testid={`input-mask-${device.id}-${iface.id}`}
                          value={maskVal}
                          placeholder="e.g. 255.255.255.0"
                          onChange={(e) =>
                            onUpdateInterface(device.id, iface.id, {
                              subnetMask: e.target.value.trim(),
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Network Settings (Gateway & DNS) */}
        {(showGateway || showDns) && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">Network Settings</h4>
              {isTerminalCapable && device.dhcpEnabled && (
                <button
                  type="button"
                  className="btn btn-xs btn-primary"
                  data-testid={`btn-renew-dhcp-${device.id}`}
                  onClick={() => onRenewDhcp(device.id)}
                >
                  ↻ Renew DHCP (ipconfig /renew)
                </button>
              )}
            </div>
            <div className="field-grid">
              {showGateway && (
                <label className="field">
                  <span className="field-label">
                    Default Gateway
                    {gatewayValue && !gatewayValid && (
                      <span className="val-err">IP ไม่ถูกต้อง</span>
                    )}
                    {gatewayValue && gatewayValid && <span className="val-ok">✓</span>}
                  </span>
                  <input
                    type="text"
                    className={`input mono ${!gatewayValid ? 'is-invalid' : ''}`}
                    data-testid={`input-gateway-${device.id}`}
                    value={gatewayValue}
                    placeholder="e.g. 192.168.10.1"
                    onChange={(e) =>
                      onUpdateDevice(device.id, { gateway: e.target.value.trim() })
                    }
                  />
                </label>
              )}

              {showDns && (
                <label className="field">
                  <span className="field-label">
                    DNS Server
                    {dnsValue && !dnsValid && <span className="val-err">IP ไม่ถูกต้อง</span>}
                    {dnsValue && dnsValid && <span className="val-ok">✓</span>}
                  </span>
                  <input
                    type="text"
                    className={`input mono ${!dnsValid ? 'is-invalid' : ''}`}
                    data-testid={`input-dns-${device.id}`}
                    value={dnsValue}
                    placeholder="e.g. 10.0.3.53"
                    onChange={(e) =>
                      onUpdateDevice(device.id, { dnsServer: e.target.value.trim() })
                    }
                  />
                </label>
              )}
            </div>
          </section>
        )}

        {/* DHCP Pool (with interactive Enabled/Disabled toggle) */}
        {device.dhcpConfig && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">DHCP Service &amp; Pool</h4>
              <button
                type="button"
                data-testid={`btn-toggle-dhcp-${device.id}`}
                className={`port-toggle ${device.dhcpConfig.enabled ? 'is-on' : 'is-off'}`}
                onClick={() => onToggleDhcpService(device.id)}
              >
                {device.dhcpConfig.enabled ? 'DHCP Enabled' : 'DHCP Disabled'}
              </button>
            </div>
            <div className="info-card">
              <div className="info-row">
                <span>Pool Range</span>
                <span className="mono">
                  {device.dhcpConfig.poolStart} – {device.dhcpConfig.poolEnd}
                </span>
              </div>
              <div className="info-row">
                <span>Subnet Mask</span>
                <span className="mono">{device.dhcpConfig.subnetMask}</span>
              </div>
              <div className="info-row">
                <span>Gateway</span>
                <span className="mono">{device.dhcpConfig.gateway}</span>
              </div>
              <div className="info-row">
                <span>DNS Server</span>
                <span className="mono">{device.dhcpConfig.dnsServer}</span>
              </div>
            </div>
          </section>
        )}

        {/* DNS Records */}
        {device.dnsRecords && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">DNS Records ({device.dnsRecords.length})</h4>
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                onClick={() => onAddDnsRecord(device.id)}
              >
                + เพิ่ม Record
              </button>
            </div>
            <div className="dns-list">
              {device.dnsRecords.map((rec, idx) => {
                const recIpValid = rec.ip === '' || isValidIpv4(rec.ip);
                return (
                  <div key={idx} className="dns-row">
                    <input
                      type="text"
                      className="input mono input-sm"
                      data-testid={`input-dns-host-${device.id}-${idx}`}
                      value={rec.hostname}
                      placeholder="host.corp.local"
                      aria-label={`DNS hostname ${idx + 1}`}
                      onChange={(e) =>
                        onUpdateDnsRecord(device.id, idx, {
                          ...rec,
                          hostname: e.target.value.trim(),
                        })
                      }
                    />
                    <input
                      type="text"
                      className={`input mono input-sm ${!recIpValid ? 'is-invalid' : ''}`}
                      data-testid={`input-dns-ip-${device.id}-${idx}`}
                      value={rec.ip}
                      placeholder="10.0.0.10"
                      aria-label={`DNS IP ${idx + 1}`}
                      onChange={(e) =>
                        onUpdateDnsRecord(device.id, idx, {
                          ...rec,
                          ip: e.target.value.trim(),
                        })
                      }
                    />
                    <button
                      type="button"
                      className="btn-icon-remove"
                      title="ลบ record"
                      aria-label="Remove DNS record"
                      onClick={() => onRemoveDnsRecord(device.id, idx)}
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Firewall Rules */}
        {(device.type === 'firewall' || device.firewallRules) && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">
                Firewall Rules ({device.firewallRules?.length ?? 0})
              </h4>
              <span className="mini-badge is-neutral">
                Default: {(device.firewallDefaultAction ?? 'allow').toUpperCase()}
              </span>
            </div>

            {device.firewallRules && device.firewallRules.length > 0 ? (
              <div className="fw-rules-list">
                {device.firewallRules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`fw-rule-card ${rule.enabled ? '' : 'is-disabled'}`}
                    data-testid={`fw-rule-${rule.id}`}
                  >
                    <div className="fw-rule-top">
                      <label className="fw-enable-label">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          data-testid={`fw-enable-${rule.id}`}
                          onChange={() => onToggleFirewallRule(device.id, rule.id)}
                        />
                        <span className="mono fw-rule-id">{rule.id}</span>
                      </label>

                      <span className="fw-proto">{rule.protocol.toUpperCase()}</span>

                      <button
                        type="button"
                        data-testid={`fw-action-${rule.id}`}
                        className={`fw-action-btn ${rule.action === 'allow' ? 'is-allow' : 'is-deny'}`}
                        onClick={() =>
                          onSetFirewallRuleAction(
                            device.id,
                            rule.id,
                            rule.action === 'allow' ? 'deny' : 'allow',
                          )
                        }
                      >
                        {rule.action.toUpperCase()}
                      </button>
                    </div>

                    <div className="fw-rule-flow mono">
                      <span>{rule.source}</span>
                      <span className="fw-arrow">→</span>
                      <span>{rule.destination}</span>
                    </div>

                    <p className="fw-rule-desc">{rule.description}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-text">ไม่มี Firewall Rule</p>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
