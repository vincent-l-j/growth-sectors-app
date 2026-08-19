/**
 * Turns a score into the sentence the card shows beside it.
 *
 * Pure functions over the copy table in content.ts, so the wording lives in one
 * place and the components hold no editorial text. Everything returns null when
 * a row carries no value for the metric, which is what makes the panels degrade
 * to "not scored" without any component branching on nulls twice.
 */

import { content } from "./content";
import { dataset } from "./data";
import type { MetricKey, Opportunity } from "./types";

/** Where a rank sits in the field, as the phrase that opens an emergence reading. */
export function percentilePhrase(rank: number, total: number): string {
  const p = content.percentile;
  if (total <= 1) return p.middle;
  // Fraction of the field at or above this rank: 1/81 -> 0.012, 81/81 -> 1.
  const share = rank / total;
  if (share <= 0.15) return p.top;
  if (share <= 1 / 3) return p.upper;
  if (share <= 2 / 3) return p.middle;
  if (share <= 0.85) return p.lower;
  return p.bottom;
}

/** The band sentence for one metric on one row. */
export function metricReading(unit: Opportunity, key: MetricKey): string | null {
  const band = unit.scores[key].band;
  if (band === null) return null;
  return content.readings[key][band];
}

/**
 * The emergence panel's paragraph: position first, then what the band means.
 * "Ranked 9 of 81 — top 15%. Australia has a well-developed …"
 */
export function emergenceReading(unit: Opportunity): string | null {
  const score = unit.scores.emergence;
  const total = dataset.counts.emergence;
  const band = metricReading(unit, "emergence");
  if (score.value === null || score.rank === null) return null;
  return `Ranked ${score.rank} of ${total} — ${percentilePhrase(score.rank, total)}. ${band}`;
}

/** "a", "a or b", "a, b or c" — four measures joined by "or" four times reads badly. */
function orList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}

/** Why a figure is missing, when it is. */
export function unscoredNote(unit: Opportunity, key: MetricKey): string | null {
  if (unit.scores[key].value !== null) return null;
  if (unit.level === "wider") {
    return "Outside the 87-domain taxonomy, so the source never scored this row.";
  }
  return "No score is published for this measure at this level.";
}

/** The caveats that apply to this row, in one place, most specific first. */
export function caveats(unit: Opportunity): string[] {
  const notes: string[] = [];

  if (unit.level === "wider") {
    notes.push(
      "The source names this as a growth area but leaves it outside the 87-domain taxonomy. " +
        "It carries no pillar scores, no size band and no ranking.",
    );
  }
  if (unit.scores.emergence.value !== null) {
    notes.push(
      "The emergence score and the ranking it drives are this site's own mean of the four " +
        "pillars. The source publishes no composite at this level.",
    );
  }
  // For the wider set the note above already says nothing is scored.
  const missing =
    unit.level === "wider"
      ? []
      : dataset.pillars
          .filter((p) => unit.scores[p.key].value === null)
          .map((p) => p.label.toLowerCase());
  if (missing.length > 0) {
    notes.push(
      `No score is published for ${orList(missing)}, so the emergence score is the mean ` +
        "of the pillars that do carry one.",
    );
  }
  if (unit.level === "opportunity" && unit.scoreBasis) {
    notes.push(
      "Pillar scores are the maximum across the domains this row groups, so they read higher " +
        "than any single domain would on its own.",
    );
  }
  if (unit.size?.includes("†")) {
    notes.push(
      "Size band marked with a dagger: inferred by the workbook from market evidence, not " +
        "taken from the original report's own sizing.",
    );
  }
  if (unit.flags === null && unit.level !== "wider") {
    notes.push("No three-flag screen is published for this row, so no prescription follows.");
  }
  return notes;
}
