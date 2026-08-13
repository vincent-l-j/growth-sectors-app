"use client";

import FlagStamp from "./FlagStamp";
import { dataset } from "@/lib/data";
import type { Cluster, SortKey, ViewState } from "@/lib/types";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "rank", label: "Sort: overall rank" },
  { key: "name", label: "Sort: name A–Z" },
  { key: "size", label: "Sort: size of prize" },
  ...dataset.pillars.map((p) => ({ key: p.key as SortKey, label: `Sort: ${p.label}` })),
];

const FLAG_HELP = {
  R: "Research is emerging",
  C: "Industrial and IP capability exists",
  D: "Global demand signal present",
} as const;

export function Controls({
  state,
  onChange,
  onReset,
}: {
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
  onReset: () => void;
}) {
  return (
    <div className="controls">
      <div className="controls-in">
        <div className="search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            id="q"
            type="search"
            autoComplete="off"
            value={state.q}
            onChange={(e) => onChange({ q: e.target.value })}
            placeholder="Search a cluster, sector, or a theme like &ldquo;semiconductors&rdquo;"
            aria-label="Search clusters"
          />
        </div>

        <select
          value={state.sector}
          onChange={(e) => onChange({ sector: e.target.value })}
          aria-label="Filter by sector"
        >
          <option value="">All sectors</option>
          {dataset.sectors.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>

        <select
          value={state.theme}
          onChange={(e) => onChange({ theme: e.target.value })}
          aria-label="Filter by cross-cutting theme"
        >
          <option value="">All themes</option>
          {dataset.themes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>

        <div className="flagfilter" role="group" aria-label="Filter by the three-flag screen">
          <span>Flags</span>
          {(["R", "C", "D"] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="fbtn"
              aria-pressed={state.flags[k]}
              title={FLAG_HELP[k]}
              onClick={() => onChange({ flags: { ...state.flags, [k]: !state.flags[k] } })}
            >
              {k}
            </button>
          ))}
        </div>

        <select
          value={state.sort}
          onChange={(e) => onChange({ sort: e.target.value as SortKey })}
          aria-label="Sort clusters"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>

        <button className="btn" type="button" onClick={onReset}>
          Clear
        </button>
      </div>
    </div>
  );
}

export function ClusterList({
  rows,
  picked,
  onToggle,
}: {
  rows: Cluster[];
  picked: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <aside className="listwrap">
      <div className="listhead">
        <b>Clusters</b>
        <span>
          {rows.length} of {dataset.clusters.length}
        </span>
      </div>
      <ul className="list">
        {rows.length === 0 && (
          <li className="empty">No cluster matches those filters. Try clearing one.</li>
        )}
        {rows.map((c) => {
          const meta = [c.sector, c.size].filter(Boolean).join(" \u00b7 ");
          return (
            <li key={c.id}>
              <button
                type="button"
                className="row"
                aria-pressed={picked.includes(c.id)}
                onClick={() => onToggle(c.id)}
              >
                <span className="rnum">{c.rank}</span>
                <span className="rname">
                  {c.name}
                  {meta && <span className="rmeta">{meta}</span>}
                </span>
                <FlagStamp flags={c.flags} />
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
