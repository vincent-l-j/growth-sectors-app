import { bandClass, bandLabel, dataset, fmtScore } from "@/lib/data";
import { metricReading, unscoredNote } from "@/lib/readings";
import type { Metric, Opportunity } from "@/lib/types";

/**
 * The bar shows the raw 0-1 score, with the quintile boundaries of the scored
 * rows drawn as ticks. Two things are true at once here — the decimal means
 * little on its own, and the position is what matters — so both are on the line.
 */
export function MetricBar({
  value,
  band,
  cuts,
}: {
  value: number | null;
  band: number | null;
  cuts: number[];
}) {
  // Minimum 2% so a near-zero score still renders as a visible sliver.
  const width = value === null ? 0 : Math.max(2, Math.min(100, value * 100));
  return (
    <span className="bar">
      {cuts.map((cut) => (
        <u key={cut} style={{ left: `${cut * 100}%` }} />
      ))}
      {value !== null && (
        <i className={`fill ${bandClass(band)}`} style={{ width: `${width}%` }} />
      )}
    </span>
  );
}

/** One sub-pillar inside the emergence panel. */
export default function ScoreRow({ unit, pillar }: { unit: Opportunity; pillar: Metric }) {
  const score = unit.scores[pillar.key];
  const cuts = dataset.cuts[pillar.key] ?? [];
  const reading = metricReading(unit, pillar.key) ?? unscoredNote(unit, pillar.key);

  return (
    <li className="prow">
      <span className="prow-name" title={pillar.help}>
        {pillar.label}
      </span>
      <span className="prow-fig">
        <span className={`band ${bandClass(score.band)}`}>{bandLabel(score.band)}</span>
        <span className="prow-val">{fmtScore(score.value)}</span>
      </span>
      <MetricBar value={score.value} band={score.band} cuts={cuts} />
      {reading && <span className="prow-read">{reading}</span>}
    </li>
  );
}
