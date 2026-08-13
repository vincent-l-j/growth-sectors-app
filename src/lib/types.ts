/**
 * Shapes emitted by scripts/build_data.py and scripts/build_analysis.py.
 *
 * These are hand-written rather than generated. If you change the Python
 * builders, change these too — `npm run typecheck` will not catch a drift
 * between the JSON on disk and the types here, because the JSON is imported
 * with a cast in src/lib/data.ts.
 */

export type PillarKey = "research" | "invention" | "industry" | "complexity" | "demand";
export type ScoreKey = PillarKey | "attractiveness";

/** 0 = very weak … 4 = very strong, as a quintile of this set. null = unscored. */
export type Band = 0 | 1 | 2 | 3 | 4 | null;

export interface Score {
  value: number | null;
  band: Band;
  /** 1 = strongest. null when the cluster carries no value for this pillar. */
  rank: number | null;
}

export interface Flags {
  /** Three binary digits, e.g. "101". Decoded from the source workbook. */
  code: string;
  research: boolean;
  capability: boolean;
  demand: boolean;
}

export interface DomainScores {
  research: number | null;
  invention: number | null;
  industry: number | null;
  complexity: number | null;
  demand: number | null;
  basis: string;
}

export interface Cluster {
  id: string;
  name: string;
  rank: number;
  definition: string;
  themes: string[];
  scores: Record<ScoreKey, Score>;
  flags: Flags;
  archetype: { name: string; text: string };
  priority: boolean;
  dataNote: string | null;
  sector: string | null;
  size: string | null;
  opportunity: string | null;
  inDomainTaxonomy: boolean;
  domainScores: DomainScores | null;
}

export interface Pillar {
  key: PillarKey;
  label: string;
  help: string;
}

export interface Dataset {
  generated: string;
  clusters: Cluster[];
  pillars: Pillar[];
  composite: { key: "attractiveness"; label: string; help: string };
  bands: [string, string, string, string, string];
  cuts: Record<ScoreKey, number[]>;
  counts: Record<ScoreKey, number>;
  sectors: string[];
  themes: string[];
  sizeDefs: Record<string, { turnover: string; reading: string }>;
  opportunities: Record<string, { name: string; members: string[]; size: string | null }>;
  widerSet: string[];
  archetypes: Record<string, { name: string; text: string }>;
}

export type BlurbSource = "derived" | "ai";

export interface Blurb {
  source: BlurbSource;
  text: string;
  reviewed?: boolean;
}

export type Analysis = Record<string, { capability: Blurb; market: Blurb }>;

/** Everything the URL can encode, so a comparison is shareable. */
export interface ViewState {
  q: string;
  sector: string;
  theme: string;
  flags: { R: boolean; C: boolean; D: boolean };
  sort: SortKey;
  picked: string[];
}

export type SortKey = "rank" | "name" | "size" | PillarKey;
