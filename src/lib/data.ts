import clustersJson from "@/data/clusters.json";
import analysisJson from "@/data/analysis.json";
import type { Analysis, Cluster, Dataset } from "./types";

/**
 * The JSON is produced by the Python builders and imported at build time, so it
 * is inlined into the bundle rather than fetched. 350 KB of JSON is well inside
 * what a single page can carry, and it removes the loading state entirely.
 *
 * The cast is the one unchecked seam in the app. `npm run data:check` guards the
 * other half of it by regenerating the JSON and failing if the committed copy
 * has drifted from the workbook.
 */
export const dataset = clustersJson as unknown as Dataset;
export const analysis = analysisJson as unknown as Analysis;

export const clusters: Cluster[] = dataset.clusters;

const index = new Map(clusters.map((c) => [c.id, c]));

export function getCluster(id: string): Cluster | undefined {
  return index.get(id);
}

export function bandLabel(band: number | null): string {
  return band === null ? "Unscored" : (dataset.bands[band] ?? "Unscored");
}

export function bandClass(band: number | null): string {
  return band === null ? "bna" : `b${band}`;
}

export function fmtScore(value: number | null): string {
  return value === null ? "\u2014" : value.toFixed(2);
}
