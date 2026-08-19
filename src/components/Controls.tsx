"use client";

import { useState } from "react";
import ArchetypeMark, { archetypeTone } from "./ArchetypeMark";
import { bandClass, dataset, domainsIn, metric, subdomainsIn } from "@/lib/data";
import { METRIC_KEYS, activeFilterCount } from "@/lib/filter";
import type {
  Level,
  MetricKey,
  MetricRange,
  Opportunity,
  SortKey,
  ViewState,
} from "@/lib/types";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "rank", label: "Sort: emergence rank" },
  { key: "name", label: "Sort: name A–Z" },
  { key: "size", label: "Sort: size of prize" },
  ...METRIC_KEYS.map((k) => ({ key: k as SortKey, label: `Sort: ${metric(k).label}` })),
];

const FLAG_HELP = {
  R: "Research is emerging",
  C: "Industrial and IP capability exists",
  D: "Global demand signal present",
} as const;

const STEP = 0.05;

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Two sliders per metric rather than one: the interesting questions at this level
 * are as often "what is weak on demand but strong on capability" as "what is
 * strongest overall", and a single minimum cannot ask that.
 */
function RangeRow({
  keyName,
  range,
  onChange,
}: {
  keyName: MetricKey;
  range: MetricRange | undefined;
  onChange: (next: MetricRange | undefined) => void;
}) {
  const m = metric(keyName);
  const [min, max] = range ?? [0, 1];
  const active = range !== undefined;
  const cuts = dataset.cuts[keyName] ?? [];

  const set = (next: MetricRange) => {
    const clamped: MetricRange = [Math.min(next[0], next[1]), Math.max(next[0], next[1])];
    onChange(clamped[0] === 0 && clamped[1] === 1 ? undefined : clamped);
  };

  return (
    <div className={`mrow${active ? " on" : ""}`}>
      <span className="mrow-name" title={m.help}>
        {m.label}
      </span>
      <span className="mrow-val">
        {active ? `${fmt(min)} – ${fmt(max)}` : "any"}
        <span className="mrow-n">{dataset.counts[keyName]} scored</span>
      </span>
      <span className="mrow-track">
        {cuts.map((c) => (
          <u key={c} style={{ left: `${c * 100}%` }} />
        ))}
        <input
          type="range"
          min={0}
          max={1}
          step={STEP}
          value={min}
          aria-label={`${m.label} minimum`}
          onChange={(e) => set([Number(e.target.value), max])}
        />
        <input
          type="range"
          min={0}
          max={1}
          step={STEP}
          value={max}
          aria-label={`${m.label} maximum`}
          onChange={(e) => set([min, Number(e.target.value)])}
        />
      </span>
    </div>
  );
}

export function Controls({
  state,
  onChange,
  onReset,
  shown,
  total,
}: {
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
  onReset: () => void;
  shown: number;
  total: number;
}) {
  const [openMetrics, setOpenMetrics] = useState(false);
  const active = activeFilterCount(state);
  const rangeCount = METRIC_KEYS.filter((k) => state.metrics[k]).length;
  const domains = domainsIn(state.sector);
  const subdomains = subdomainsIn(state.sector, state.domain);

  const setRange = (key: MetricKey, next: MetricRange | undefined) => {
    const metricsNext = { ...state.metrics };
    if (next) metricsNext[key] = next;
    else delete metricsNext[key];
    onChange({ metrics: metricsNext });
  };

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
            placeholder="Search sectors by name, definition, domain, research cluster or theme…"
            aria-label="Search sectors"
          />
        </div>

        <div className="controls-row">
          <select
            value={state.level}
            onChange={(e) => onChange({ level: e.target.value as Level | "" })}
            aria-label="Filter by level"
          >
            <option value="">All levels ({total})</option>
            {dataset.levels.map((l) => (
              <option key={l.key} value={l.key} title={l.help}>
                {l.label} ({l.count})
              </option>
            ))}
          </select>

          <select
            value={state.sector}
            onChange={(e) => onChange({ sector: e.target.value })}
            aria-label="Filter by major sector"
          >
            <option value="">All sectors</option>
            {dataset.sectors.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>

          <select
            value={state.domain}
            onChange={(e) => onChange({ domain: e.target.value })}
            aria-label="Filter by domain"
          >
            <option value="">All domains ({domains.length})</option>
            {domains.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>

          <select
            value={state.subdomain}
            onChange={(e) => onChange({ subdomain: e.target.value })}
            aria-label="Filter by research cluster"
          >
            <option value="">All research clusters ({subdomains.length})</option>
            {subdomains.map((s) => (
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

          <div className="metricwrap">
            <button
              className="btn"
              type="button"
              aria-expanded={openMetrics}
              aria-controls="metricPanel"
              onClick={() => setOpenMetrics((o) => !o)}
            >
              Metrics{rangeCount > 0 ? ` (${rangeCount})` : ""}
            </button>
            <div className="metricpop" id="metricPanel" hidden={!openMetrics}>
              <div className="metricpop-head">
                <b>Filter by metric</b>
                <button
                  className="linkish"
                  type="button"
                  onClick={() => onChange({ metrics: {} })}
                  disabled={rangeCount === 0}
                >
                  Reset
                </button>
              </div>
              {METRIC_KEYS.map((k) => (
                <RangeRow
                  key={k}
                  keyName={k}
                  range={state.metrics[k]}
                  onChange={(next) => setRange(k, next)}
                />
              ))}
              <p className="srcline">
                Rows with no score for a metric are excluded while that range is narrowed,
                rather than being treated as a zero they did not earn.
              </p>
            </div>
          </div>

          <select
            value={state.sort}
            onChange={(e) => onChange({ sort: e.target.value as SortKey })}
            aria-label="Sort sectors"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>

          <button className="btn" type="button" onClick={onReset} disabled={active === 0}>
            Clear{active > 0 ? ` (${active})` : ""}
          </button>

          <span className="hitcount" aria-live="polite">
            {shown} of {total}
          </span>
        </div>
      </div>
    </div>
  );
}

/** The active filters, restated so nothing is narrowing the list invisibly. */
export function FilterChips({
  state,
  onChange,
  onReset,
}: {
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
  onReset: () => void;
}) {
  const chips: { label: string; clear: Partial<ViewState> }[] = [];
  if (state.q) chips.push({ label: `“${state.q}”`, clear: { q: "" } });
  if (state.level)
    chips.push({
      label: dataset.levels.find((l) => l.key === state.level)?.label ?? state.level,
      clear: { level: "" },
    });
  if (state.sector) chips.push({ label: state.sector, clear: { sector: "" } });
  if (state.domain) chips.push({ label: `Domain: ${state.domain}`, clear: { domain: "" } });
  if (state.subdomain)
    chips.push({ label: `Cluster: ${state.subdomain}`, clear: { subdomain: "" } });
  if (state.theme) chips.push({ label: state.theme, clear: { theme: "" } });
  for (const k of (["R", "C", "D"] as const).filter((k) => state.flags[k])) {
    chips.push({ label: `Flag ${k}`, clear: { flags: { ...state.flags, [k]: false } } });
  }
  for (const k of METRIC_KEYS) {
    const range = state.metrics[k];
    if (!range) continue;
    const next = { ...state.metrics };
    delete next[k];
    chips.push({
      label: `${metric(k).label} ${fmt(range[0])}–${fmt(range[1])}`,
      clear: { metrics: next },
    });
  }

  if (chips.length === 0) return null;
  return (
    <div className="chips">
      {chips.map((c) => (
        <button key={c.label} className="chip" type="button" onClick={() => onChange(c.clear)}>
          {c.label}
          <span aria-hidden="true">×</span>
          <span className="sr">— remove this filter</span>
        </button>
      ))}
      <button className="linkish" type="button" onClick={onReset}>
        Clear all
      </button>
    </div>
  );
}

export function UnitList({
  rows,
  picked,
  onToggle,
  total,
}: {
  rows: Opportunity[];
  picked: string[];
  onToggle: (id: string) => void;
  total: number;
}) {
  return (
    <aside className="listwrap">
      <div className="listhead">
        <b>Sectors</b>
        <span>
          {rows.length} of {total}
        </span>
      </div>
      <ul className="list">
        {rows.length === 0 && (
          <li className="empty">No sector matches those filters. Try clearing one.</li>
        )}
        {rows.map((u) => (
          <li key={u.id}>
            <button
              type="button"
              className="row"
              aria-pressed={picked.includes(u.id)}
              onClick={() => onToggle(u.id)}
            >
              <span className="rname">{u.name}</span>
              <span className="rmeta">
                <span className="rnum">{u.rank === null ? "—" : `#${u.rank}`}</span>
                <span className={`tag tag--arch tone-${archetypeTone(u.flags)}`}>
                  <ArchetypeMark flags={u.flags} />
                  {u.archetype.name}
                </span>
                <span
                  className={`dot ${bandClass(u.scores.emergence.band)}`}
                  aria-hidden="true"
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
