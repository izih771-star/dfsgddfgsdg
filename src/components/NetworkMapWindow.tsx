import { useState } from 'react';
import { GameState, HostNode } from '../game/types';

interface NetworkMapWindowProps {
  state: GameState;
  onRunCommand: (cmd: string) => void;
}

export function NetworkMapWindow({ state, onRunCommand }: NetworkMapWindowProps) {
  const [selectedIp, setSelectedIp] = useState<string>('192.168.10.24');
  const hosts = Object.values(state.hosts);
  const selected: HostNode | undefined =
    state.hosts[selectedIp] ?? state.hosts[state.currentHostIp];

  // Build deduplicated link pairs where both endpoints are discovered
  const edges: { a: HostNode; b: HostNode; key: string }[] = [];
  const seen = new Set<string>();
  for (const h of hosts) {
    if (!h.discovered) continue;
    for (const targetIp of h.links) {
      const t = state.hosts[targetIp];
      if (!t || !t.discovered) continue;
      const key = [h.ip, t.ip].sort().join('--');
      if (!seen.has(key)) {
        seen.add(key);
        edges.push({ a: h, b: t, key });
      }
    }
  }

  const knownCredForSelected = selected
    ? state.discoveredCreds.find((c) => c.hostIp === selected.ip)
    : undefined;

  return (
    <div className="@container flex h-full flex-col bg-[#0e1216]">
      <div className="flex flex-1 min-h-0 flex-col @[700px]:flex-row">
      {/* Topology SVG Map */}
      <div className="relative flex flex-1 min-h-[195px] flex-col overflow-hidden border-b @[700px]:border-b-0 @[700px]:border-r border-line">
        <div className="flex-1 min-h-0">
        <svg
          viewBox="55 110 895 360"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full select-none"
          role="img"
          aria-label="Топология корпоративных узлов"
        >
          {/* Subtle architectural grid */}
          <defs>
            <pattern id="net-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#182028"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="1000" height="560" fill="url(#net-grid)" />

          {/* Edges */}
          {edges.map(({ a, b, key }) => {
            const isActivePath =
              (a.ip === state.currentHostIp || b.ip === state.currentHostIp) &&
              !state.hosts[state.currentHostIp]?.isLocal;
            return (
              <line
                key={key}
                x1={a.mapX}
                y1={a.mapY}
                x2={b.mapX}
                y2={b.mapY}
                stroke={isActivePath ? '#e5a23e' : '#2d3945'}
                strokeWidth={isActivePath ? 2.5 : 1.75}
                strokeDasharray={a.compromised && b.compromised ? undefined : '6 6'}
              />
            );
          })}

          {/* Nodes */}
          {hosts.map((host) => {
            if (!host.discovered) {
              return (
                <g key={host.ip} opacity="0.35">
                  <rect
                    x={host.mapX - 58}
                    y={host.mapY - 24}
                    width="116"
                    height="48"
                    rx="6"
                    fill="#12171c"
                    stroke="#26303a"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={host.mapX}
                    y={host.mapY + 4}
                    textAnchor="middle"
                    fill="#667380"
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="12"
                  >
                    Скрытый узел
                  </text>
                </g>
              );
            }

            const isSelected = selected?.ip === host.ip;
            const isCurrent = state.currentHostIp === host.ip;
            const statusText = host.isLocal
              ? 'БАЗА'
              : host.compromised
                ? host.accessObtained === 'root'
                  ? 'ROOT'
                  : 'ДОСТУП'
                : host.scanned
                  ? 'ИЗУЧЕН'
                  : 'ОТКРЫТ';

            const strokeColor = isSelected
              ? '#e5a23e'
              : host.compromised && !host.isLocal
                ? '#3fb97a'
                : isCurrent
                  ? '#e5a23e'
                  : '#34414f';

            return (
              <g
                key={host.ip}
                transform={`translate(${host.mapX}, ${host.mapY})`}
                onClick={() => setSelectedIp(host.ip)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${host.org} ${host.ip} ${statusText}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedIp(host.ip);
                  }
                }}
              >
                <rect
                  x="-84"
                  y="-34"
                  width="168"
                  height="68"
                  rx="6"
                  fill={isSelected ? '#1d242b' : '#141a20'}
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2.2 : 1.5}
                />
                <text
                  x="-70"
                  y="-10"
                  fill="#e5eaef"
                  fontFamily="Manrope, system-ui, sans-serif"
                  fontWeight="600"
                  fontSize="12.5"
                >
                  {host.isLocal ? 'Станция Слетар' : host.org}
                </text>
                <text
                  x="-70"
                  y="11"
                  fill="#8f9ba8"
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="11.5"
                >
                  {host.ip}
                </text>
                <text
                  x="-70"
                  y="26"
                  fill={
                    host.compromised && !host.isLocal
                      ? '#3fb97a'
                      : isCurrent
                        ? '#e5a23e'
                        : '#7c8896'
                  }
                  fontFamily="IBM Plex Mono, monospace"
                  fontSize="10"
                  fontWeight="600"
                >
                  {statusText}
                  {!host.isLocal ? ` · T${host.tier}` : ''}
                </text>
              </g>
            );
          })}
        </svg>
        </div>

        <div className="shrink-0 border-t border-line/60 bg-[#0b0f13] px-3 py-1.5 text-[11px] font-mono text-ink-dim flex items-center justify-between">
          <span>Нажми на узел для разведки</span>
          <span className="tabular-nums">
            Узлы: {hosts.filter((h) => h.discovered).length}/{hosts.length}
          </span>
        </div>
      </div>

      {/* Inspector sidebar */}
      {selected && (
        <aside className="w-full @[700px]:w-[270px] shrink-0 overflow-y-auto bg-graphite px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-ink-muted">
                {selected.isLocal ? 'Локальный узел' : `Tier ${selected.tier}`}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="text-amber-sig">{selected.ip}</span>
              </div>
              <h3 className="text-sm font-semibold text-ink mt-0.5">{selected.org}</h3>
            </div>
            <div className="text-[11px] font-mono text-right tabular-nums text-ink-muted">
              <div>
                IDS:{' '}
                <span className="text-ink">
                  {selected.traceRatePerSec > 0
                    ? `${(selected.traceRatePerSec * state.stealthFactor).toFixed(2)}%/с`
                    : 'Выкл'}
                </span>
              </div>
              {!selected.isLocal && (
                <div>
                  Логи:{' '}
                  <span
                    className={
                      selected.logsWiped
                        ? 'text-sage-sig'
                        : selected.logsDirty
                          ? 'text-crimson-sig'
                          : 'text-ink-muted'
                    }
                  >
                    {selected.logsWiped
                      ? 'Чисты'
                      : selected.logsDirty
                        ? 'Есть следы'
                        : 'Нет входа'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="hidden @[700px]:block border-t border-line pt-2.5 text-xs space-y-1">
            <p className="text-ink-muted leading-relaxed">{selected.description}</p>
            <div className="flex justify-between gap-2 pt-1">
              <span className="text-ink-dim">Хост</span>
              <span className="font-mono text-ink truncate">{selected.hostname}</span>
            </div>
          </div>

          {/* Discovered Ports */}
          {selected.scanned && (
            <div className="border-t border-line pt-2">
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11.5px]">
                {selected.ports.map((p) => (
                  <span key={p.port} className="whitespace-nowrap">
                    <span className="text-sage-sig tabular-nums">{p.port}</span>{' '}
                    <span className="text-ink-muted">{p.service}</span>
                    {selected.vulnScanned && p.vuln && (
                      <span className="text-amber-sig ml-1">({p.vuln.cve})</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          {!selected.isLocal && (
            <div className="border-t border-line pt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onRunCommand(`nmap ${selected.ip}`)}
                className="flex-1 min-w-[120px] rounded-md border border-line-strong bg-panel px-2.5 py-1.5 text-xs font-mono text-ink hover:border-amber-sig hover:text-amber-sig transition-colors cursor-pointer whitespace-nowrap"
              >
                nmap {selected.ip}
              </button>
              <button
                type="button"
                onClick={() => onRunCommand(`scan ${selected.ip}`)}
                className="flex-1 min-w-[120px] rounded-md border border-line-strong bg-panel px-2.5 py-1.5 text-xs font-mono text-ink hover:border-amber-sig hover:text-amber-sig transition-colors cursor-pointer whitespace-nowrap"
              >
                scan {selected.ip}
              </button>
              {knownCredForSelected && state.currentHostIp !== selected.ip && (
                <button
                  type="button"
                  onClick={() =>
                    onRunCommand(`ssh ${knownCredForSelected.username}@${selected.ip}`)
                  }
                  className="w-full rounded-md bg-sage-sig px-3 py-1.5 text-xs font-mono font-semibold text-[#0d1411] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  ssh {knownCredForSelected.username}@{selected.ip}
                </button>
              )}
            </div>
          )}
        </aside>
      )}
      </div>
    </div>
  );
}
