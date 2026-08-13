import { bandClass, bandLabel, dataset, fmtScore } from "@/lib/data";
import type { Cluster, Pillar } from "@/lib/types";

export default function ScoreRow({ cluster, pillar }: { cluster: Cluster; pillar: Pillar }) {
  const score = cluster.scores[pillar.key];
  const cuts = dataset.cuts[pillar.key] ?? [];
  const total = dataset.counts[pillar.key];
  // Minimum 2% so a near-zero score still renders as a visible sliver.
  const width = score.value === null ? 0 : Math.max(2, Math.min(100, score.value * 100));

  return (
    <li className="pill-row">
      <span className="pill-name">{pillar.label}</span>
      <span className="pill-val">
        <span className={`band ${bandClass(score.band)}`}>{bandLabel(score.band)}</span>{" "}
        {score.value === null ? <span className="na">n/a</span> : fmtScore(score.value)}
      </span>
      <span className="bar">
        {cuts.map((cut) => (
          <u key={cut} style={{ left: `${cut * 100}%` }} />
        ))}
        <i
          style={{
            width: `${width}%`,
            background: `var(--${score.band === null ? "b0" : `b${score.band}`})`,
          }}
        />
      </span>
      <span className="pill-sub">
        {score.rank !== null ? `Rank ${score.rank} of ${total}. ` : "Not scored. "}
        {pillar.help}
      </span>
    </li>
  );
}
