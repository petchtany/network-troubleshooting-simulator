import { useEffect, useState } from 'react';
import type {
  Device,
  DnsRecord,
  FirewallAction,
  IpConflict,
  Language,
  NetworkInterface,
  NetworkLink,
  NetworkTopology,
  Scenario,
  StaticRoute,
} from '../types';
import {
  getLocalizedDeviceNotes,
  getLocalizedFirewallRuleDesc,
  getUiText,
} from '../i18n';
import { isInterfaceLinkUp, isValidIpv4, isValidSubnetMask } from '../sim';
import type { SelectionTarget } from './TopologyCanvas';

interface InspectorPanelProps {
  topology: NetworkTopology;
  conflicts: IpConflict[];
  selection: SelectionTarget;
  terminalDeviceId: string;
  lang: Language;
  scenario: Scenario;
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
  onAddStaticRoute: (deviceId: string) => void;
  onUpdateStaticRoute: (
    deviceId: string,
    routeId: string,
    patch: Partial<StaticRoute>,
  ) => void;
  onRemoveStaticRoute: (deviceId: string, routeId: string) => void;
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

function isValidRouteMask(mask: string): boolean {
  return mask === '0.0.0.0' || isValidSubnetMask(mask);
}

function getRouteCidrHint(mask?: string): string | null {
  if (mask === '0.0.0.0') return '/0';
  return getCidrHint(mask);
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
  lang,
  scenario,
  onSelectDevice,
  onSetTerminalDevice,
  onUpdateInterface,
  onUpdateDevice,
  onUpdateDnsRecord,
  onAddDnsRecord,
  onRemoveDnsRecord,
  onToggleFirewallRule,
  onSetFirewallRuleAction,
  onAddStaticRoute,
  onUpdateStaticRoute,
  onRemoveStaticRoute,
  onToggleLink,
  onToggleDhcpService,
  onRenewDhcp,
}: InspectorPanelProps) {
  const t = getUiText(lang);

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
          <h3 className="panel-title">{t.inspectorTitle}</h3>
        </div>
        <div className="inspector-empty">
          <p>{t.inspectorEmpty}</p>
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
            <h3 className="panel-title">{t.cableTitle}</h3>
            <span className={`status-pill ${effectiveUp ? 'is-up' : 'is-down'}`}>
              {effectiveUp ? t.linkUp : selectedLink.up ? t.portDown : t.unplugged}
            </span>
          </div>
        </div>

        <div className="inspector-body">
          <div className="inspector-section">
            <h4 className="section-title">{t.endpointsTitle}</h4>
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
                  {fromIf?.adminUp ? t.portUp : 'Port Down'}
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
                  {toIf?.adminUp ? t.portUp : 'Port Down'}
                </span>
              </div>
            </div>
          </div>

          <div className="inspector-section">
            <h4 className="section-title">{t.physicalCableTitle}</h4>
            <button
              type="button"
              data-testid={`btn-toggle-link-${selectedLink.id}`}
              className={`btn btn-full ${selectedLink.up ? 'btn-danger-outline' : 'btn-success'}`}
              onClick={() => onToggleLink(selectedLink.id)}
            >
              {selectedLink.up ? t.unplugCable : t.plugInCable}
            </button>

            {selectedLink.up && !effectiveUp && (
              <div className="alert-banner is-warning">
                {t.cablePluggedPortDownWarn}
              </div>
            )}
          </div>
        </div>
      </aside>
    );
  }

  // Device Inspector
  const device = selectedDevice!;
  const localizedNotes = getLocalizedDeviceNotes(scenario, device, lang);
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
  const showRoutingTable = device.type === 'router' || device.staticRoutes !== undefined;
  const staticRoutes = device.staticRoutes ?? [];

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
          {localizedNotes && <p className="inspector-notes">{localizedNotes}</p>}
        </div>

        {isTerminalCapable && (
          <button
            type="button"
            data-testid="btn-use-terminal"
            className={`btn btn-sm ${isCurrentTerminal ? 'btn-active-terminal' : 'btn-secondary'}`}
            onClick={() => onSetTerminalDevice(device.id)}
            disabled={isCurrentTerminal}
          >
            {isCurrentTerminal ? t.currentTerminalBtn : t.useTerminalBtn}
          </button>
        )}
      </div>

      <div className="inspector-body">
        {deviceConflicts.length > 0 && (
          <div className="alert-banner is-warning" role="alert">
            <strong>{t.ipConflictAlert}</strong>{' '}
            {deviceConflicts
              .map((c) => `${c.ip} (${c.deviceNames.join(', ')})`)
              .join(' | ')}
          </div>
        )}

        {hasApipaIp && (
          <div className="alert-banner is-warning" role="alert">
            <strong>{t.apipaAlertTitle}</strong> {t.apipaAlertBody}
          </div>
        )}

        {/* Interfaces */}
        <section className="inspector-section">
          <h4 className="section-title">{t.interfacesTitle(device.interfaces.length)}</h4>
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
                        {connected ? t.connected : t.disconnected}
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
                      {iface.adminUp ? t.portUp : 'Port Down'}
                    </button>
                  </div>

                  <div className="interface-mac">
                    <span className="field-meta-label">MAC:</span>
                    <span className="mono">{iface.mac}</span>
                  </div>

                  {device.type === 'switch' && (
                    <div className="vlan-row">
                      <label className="vlan-label">
                        <span className="field-label">{t.vlanIdLabel}</span>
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
                          {ipVal && !ipValid && (
                            <span className="val-err">{t.invalidFormat}</span>
                          )}
                          {ipValid && ipConflict && (
                            <span className="val-warn">{t.ipConflictShort}</span>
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
                          {t.subnetMaskLabel}
                          {maskVal && !maskValid && (
                            <span className="val-err">{t.invalidMask}</span>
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
              <h4 className="section-title">{t.networkSettingsTitle}</h4>
              {isTerminalCapable && device.dhcpEnabled && (
                <button
                  type="button"
                  className="btn btn-xs btn-primary"
                  data-testid={`btn-renew-dhcp-${device.id}`}
                  onClick={() => onRenewDhcp(device.id)}
                >
                  {t.renewDhcpBtn}
                </button>
              )}
            </div>
            <div className="field-grid">
              {showGateway && (
                <label className="field">
                  <span className="field-label">
                    {t.defaultGatewayLabel}
                    {gatewayValue && !gatewayValid && (
                      <span className="val-err">{t.invalidIp}</span>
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
                    {t.dnsServerLabel}
                    {dnsValue && !dnsValid && <span className="val-err">{t.invalidIp}</span>}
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

        {/* Routing Table (Static Routes) */}
        {showRoutingTable && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">{t.routingTableTitle(staticRoutes.length)}</h4>
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                data-testid={`btn-add-route-${device.id}`}
                onClick={() => onAddStaticRoute(device.id)}
              >
                {t.addRouteBtn}
              </button>
            </div>

            {staticRoutes.length > 0 ? (
              <div className="fw-rules-list">
                {staticRoutes.map((route) => {
                  const destValid =
                    route.destination === '' || isValidIpv4(route.destination);
                  const maskValid =
                    route.subnetMask === '' || isValidRouteMask(route.subnetMask);
                  const nextHopValid =
                    route.nextHop === '' || isValidIpv4(route.nextHop);
                  const routeCidr = getRouteCidrHint(route.subnetMask);

                  return (
                    <div
                      key={route.id}
                      className={`fw-rule-card ${route.enabled ? '' : 'is-disabled'}`}
                      data-testid={`route-row-${route.id}`}
                    >
                      <div className="fw-rule-top">
                        <label className="fw-enable-label">
                          <input
                            type="checkbox"
                            checked={route.enabled}
                            data-testid={`route-enable-${route.id}`}
                            onChange={() =>
                              onUpdateStaticRoute(device.id, route.id, {
                                enabled: !route.enabled,
                              })
                            }
                          />
                          <span className="mono fw-rule-id">{route.id}</span>
                          <span className="field-meta-label">{t.routeEnableLabel}</span>
                        </label>

                        <button
                          type="button"
                          className="btn-icon-remove"
                          title={t.removeRouteTitle}
                          aria-label={t.removeRouteTitle}
                          data-testid={`route-remove-${route.id}`}
                          onClick={() => onRemoveStaticRoute(device.id, route.id)}
                        >
                          ✕
                        </button>
                      </div>

                      <div className="field-grid">
                        <label className="field">
                          <span className="field-label">
                            {t.routeDestLabel}
                            {route.destination && !destValid && (
                              <span className="val-err">{t.invalidIp}</span>
                            )}
                            {route.destination && destValid && (
                              <span className="val-ok">✓</span>
                            )}
                          </span>
                          <input
                            type="text"
                            className={`input mono input-sm ${!destValid ? 'is-invalid' : ''}`}
                            data-testid={`route-dest-${route.id}`}
                            value={route.destination}
                            placeholder="10.0.2.0"
                            onChange={(e) =>
                              onUpdateStaticRoute(device.id, route.id, {
                                destination: e.target.value.trim(),
                              })
                            }
                          />
                        </label>

                        <label className="field">
                          <span className="field-label">
                            {t.routeMaskLabel}
                            {route.subnetMask && !maskValid && (
                              <span className="val-err">{t.invalidMask}</span>
                            )}
                            {routeCidr && <span className="val-ok">{routeCidr}</span>}
                          </span>
                          <input
                            type="text"
                            className={`input mono input-sm ${!maskValid ? 'is-invalid' : ''}`}
                            data-testid={`route-mask-${route.id}`}
                            value={route.subnetMask}
                            placeholder="255.255.255.0"
                            onChange={(e) =>
                              onUpdateStaticRoute(device.id, route.id, {
                                subnetMask: e.target.value.trim(),
                              })
                            }
                          />
                        </label>
                      </div>

                      <label className="field">
                        <span className="field-label">
                          {t.routeNextHopLabel}
                          {route.nextHop && !nextHopValid && (
                            <span className="val-err">{t.routeInvalidNextHop}</span>
                          )}
                          {route.nextHop && nextHopValid && (
                            <span className="val-ok">✓</span>
                          )}
                        </span>
                        <input
                          type="text"
                          className={`input mono input-sm ${!nextHopValid ? 'is-invalid' : ''}`}
                          data-testid={`route-nexthop-${route.id}`}
                          value={route.nextHop}
                          placeholder="172.16.0.2"
                          onChange={(e) =>
                            onUpdateStaticRoute(device.id, route.id, {
                              nextHop: e.target.value.trim(),
                            })
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted-text">{t.noStaticRoutes}</p>
            )}
          </section>
        )}

        {/* DHCP Pool (with interactive Enabled/Disabled toggle) */}
        {device.dhcpConfig && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">{t.dhcpServiceTitle}</h4>
              <button
                type="button"
                data-testid={`btn-toggle-dhcp-${device.id}`}
                className={`port-toggle ${device.dhcpConfig.enabled ? 'is-on' : 'is-off'}`}
                onClick={() => onToggleDhcpService(device.id)}
              >
                {device.dhcpConfig.enabled ? t.dhcpEnabled : t.dhcpDisabled}
              </button>
            </div>
            <div className="info-card">
              <div className="info-row">
                <span>{t.poolRangeLabel}</span>
                <span className="mono">
                  {device.dhcpConfig.poolStart} – {device.dhcpConfig.poolEnd}
                </span>
              </div>
              <div className="info-row">
                <span>{t.subnetMaskLabel}</span>
                <span className="mono">{device.dhcpConfig.subnetMask}</span>
              </div>
              <div className="info-row">
                <span>{t.gatewayLabel}</span>
                <span className="mono">{device.dhcpConfig.gateway}</span>
              </div>
              <div className="info-row">
                <span>{t.dnsServerLabel}</span>
                <span className="mono">{device.dhcpConfig.dnsServer}</span>
              </div>
            </div>
          </section>
        )}

        {/* DNS Records */}
        {device.dnsRecords && (
          <section className="inspector-section">
            <div className="section-head-row">
              <h4 className="section-title">{t.dnsRecordsTitle(device.dnsRecords.length)}</h4>
              <button
                type="button"
                className="btn btn-xs btn-secondary"
                onClick={() => onAddDnsRecord(device.id)}
              >
                {t.addRecordBtn}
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
                      title={t.removeRecordTitle}
                      aria-label={t.removeRecordTitle}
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
                {t.firewallRulesTitle(device.firewallRules?.length ?? 0)}
              </h4>
              <span className="mini-badge is-neutral">
                {t.defaultActionLabel((device.firewallDefaultAction ?? 'allow').toUpperCase())}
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

                    <p className="fw-rule-desc">
                      {getLocalizedFirewallRuleDesc(scenario, rule, lang)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted-text">{t.noFirewallRules}</p>
            )}
          </section>
        )}
      </div>
    </aside>
  );
}
