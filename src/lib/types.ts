/**
 * Shapes emitted by scripts/build_data.py and scripts/build_analysis.py.
 *
 * These are hand-written rather than generated. If you change the Python
 * builders, change these too — `npm run typecheck` will not catch a drift
 * between the JSON on disk and the types here, because the JSON is imported
 * with a cast in src/lib/data.ts.
 *
 * The unit is a row of the workbook's 'Opportunities-SizeOfPrize' sheet: an
 * opportunity grouping several domains, a single domain, or a wider-set row the
 * source named without scoring.
 */

/** The four supply-side pillars. Demand is reported beside them, not inside them. */
export type PillarKey = "complexity" | "research" | "industry" | "invention";

/** Everything with a value, a band and a rank: the pillars, demand, and the composite. */
export type MetricKey = PillarKey | "demand" | "emergence";

export type Level = "opportunity" | "domain" | "wider";

/** 0 = very weak … 4 = very strong, as a quintile of the scored rows. null = unscored. */
export type Band = 0 | 1 | 2 | 3 | 4 | null;

export interface Score {
  value: number | null;
  band: Band;
  /** 1 = strongest. null when this row carries no value for the metric. */
  rank: number | null;
}

export interface Flags {
  /** Three binary digits, e.g. "101". Decoded from the source workbook. */
  code: string;
  research: boolean;
  capability: boolean;
  demand: boolean;
}

/** A constituent research cluster: its name and its place in the source's 1-146 ranking. */
export interface SubdomainRef {
  name: string;
  publishedRank: number;
}

export interface Opportunity {
  id: string;
  name: string;
  level: Level;
  definition: string;
  /** Position on the emergence score across the scored rows. null for the wider set. */
  rank: number | null;
  scores: Record<MetricKey, Score>;
  /** T-shirt band, with the workbook's dagger kept where it inferred the band. */
  size: string | null;
  priority: boolean;
  scoreBasis: string | null;
  sectors: string[];
  domains: string[];
  subdomains: SubdomainRef[];
  themes: string[];
  /** null for wider-set rows: the source never put them through the screen. */
  flags: Flags | null;
  archetype: { name: string; text: string };
}

export interface Metric {
  key: MetricKey;
  label: string;
  help: string;
}

export interface LevelMeta {
  key: Level;
  label: string;
  help: string;
  count: number;
}

export interface Dataset {
  generated: string;
  units: Opportunity[];
  pillars: Metric[];
  demand: Metric;
  emergence: Metric;
  bands: [string, string, string, string, string];
  cuts: Record<MetricKey, number[]>;
  counts: Record<MetricKey, number>;
  levels: LevelMeta[];
  sectors: string[];
  domains: { name: string; sector: string }[];
  subdomains: { name: string; domain: string; publishedRank: number }[];
  themes: string[];
  sizeDefs: Record<string, { turnover: string; reading: string }>;
  archetypes: Record<string, { name: string; text: string }>;
}

export type BlurbSource = "derived" | "ai";

export interface Blurb {
  source: BlurbSource;
  text: string;
  reviewed?: boolean;
}

export type Analysis = Record<string, { capability: Blurb; market: Blurb }>;

/** An inclusive [min, max] filter on one metric, in the metric's own 0-1 space. */
export type MetricRange = [number, number];

/** Everything the URL can encode, so a comparison is shareable. */
export interface ViewState {
  q: string;
  level: Level | "";
  sector: string;
  domain: string;
  subdomain: string;
  theme: string;
  flags: { R: boolean; C: boolean; D: boolean };
  metrics: Partial<Record<MetricKey, MetricRange>>;
  sort: SortKey;
  picked: string[];
}

export type SortKey = "rank" | "name" | "size" | MetricKey;
