import opportunitiesJson from "@/data/opportunities.json";
import analysisJson from "@/data/analysis.json";
import type { Analysis, Dataset, Metric, MetricKey, Opportunity } from "./types";

/**
 * The JSON is produced by the Python builders and imported at build time, so it
 * is inlined into the bundle rather than fetched. It removes the loading state
 * entirely, and there is no server to fetch from anyway.
 *
 * The cast is the one unchecked seam in the app. `npm run data:check` guards the
 * other half of it by regenerating the JSON and failing if the committed copy
 * has drifted from the workbook.
 */
export const dataset = opportunitiesJson as unknown as Dataset;
export const analysis = analysisJson as unknown as Analysis;

export const units: Opportunity[] = dataset.units;

/** The four pillars, then demand, then the composite: the order the card reads in. */
export const metrics: Metric[] = [...dataset.pillars, dataset.demand, dataset.emergence];

const byKey = new Map(metrics.map((m) => [m.key, m]));

export function metric(key: MetricKey): Metric {
  const m = byKey.get(key);
  if (!m) throw new Error(`unknown metric: ${key}`);
  return m;
}

const index = new Map(units.map((u) => [u.id, u]));

export function getUnit(id: string): Opportunity | undefined {
  return index.get(id);
}

export function bandLabel(band: number | null): string {
  return band === null ? "Unscored" : (dataset.bands[band] ?? "Unscored");
}

export function bandClass(band: number | null): string {
  return band === null ? "bna" : `b${band}`;
}

export function fmtScore(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(3);
}

export function levelLabel(level: string): string {
  return dataset.levels.find((l) => l.key === level)?.label ?? level;
}

/** Domains inside one sector, for the cascading selects. No sector = all of them. */
export function domainsIn(sector: string): string[] {
  return dataset.domains.filter((d) => !sector || d.sector === sector).map((d) => d.name);
}

/** Subdomains inside one domain, or inside a whole sector when no domain is chosen. */
export function subdomainsIn(sector: string, domain: string): string[] {
  const allowed = new Set(domain ? [domain] : domainsIn(sector));
  return dataset.subdomains.filter((s) => allowed.has(s.domain)).map((s) => s.name);
}
