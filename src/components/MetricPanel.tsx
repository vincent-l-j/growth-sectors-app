import ScoreRow, { MetricBar } from "./ScoreRow";
import { bandClass, bandLabel, dataset, fmtScore } from "@/lib/data";
import { emergenceReading, metricReading, unscoredNote } from "@/lib/readings";
import type { Metric, Opportunity } from "@/lib/types";

/**
 * One boxed figure: the headline number, where it sits, and what that means —
 * used twice per card, for the emergence score and for global demand. The
 * emergence panel carries the four pillars it is the mean of; the demand panel
 * carries nothing below it, because demand is one published number.
 */
export default function MetricPanel({
  unit,
  metric,
  subPillars = false,
}: {
  unit: Opportunity;
  metric: Metric;
  subPillars?: boolean;
}) {
  const score = unit.scores[metric.key];
  const total = dataset.counts[metric.key];
  const reading =
    metric.key === "emergence"
      ? emergenceReading(unit)
      : (metricReading(unit, metric.key) ?? null);
  const note = unscoredNote(unit, metric.key);

  return (
    <section className="panel">
      <p className="eyebrow" title={metric.help}>
        {metric.label}
      </p>

      <p className={`bignum${score.value === null ? " na" : ""}`}>{fmtScore(score.value)}</p>

      <div className="panel-meta">
        {score.rank !== null && (
          <span className="rankline">
            Rank #{score.rank} of {total}
          </span>
        )}
        <span className={`band ${bandClass(score.band)}`}>{bandLabel(score.band)}</span>
      </div>

      <MetricBar value={score.value} band={score.band} cuts={dataset.cuts[metric.key] ?? []} />

      {(reading ?? note) && <p className="panel-read">{reading ?? note}</p>}

      {subPillars && (
        <ul className="pillars">
          {dataset.pillars.map((p) => (
            <ScoreRow key={p.key} unit={unit} pillar={p} />
          ))}
        </ul>
      )}
    </section>
  );
}
