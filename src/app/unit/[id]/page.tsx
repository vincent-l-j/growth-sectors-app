import { notFound } from "next/navigation";
import type { Metadata } from "next";
import UnitCard from "@/components/UnitCard";
import Masthead from "@/components/Masthead";
import { dataset, getUnit, units } from "@/lib/data";

/**
 * One prerendered page per sector. This is the reason for choosing Next over a
 * plain SPA: a public reference site needs 90 crawlable URLs with real titles
 * and descriptions, not one route that renders everything client-side.
 */
export function generateStaticParams() {
  return units.map((u) => ({ id: u.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const unit = getUnit(id);
  if (!unit) return {};
  const position =
    unit.rank === null
      ? "Named by the source as a growth area but left outside the scored taxonomy."
      : `Ranked ${unit.rank} of ${dataset.counts.emergence} on the sector emergence score.`;
  return {
    title: unit.name,
    description: unit.definition || position,
  };
}

export default async function UnitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const unit = getUnit(id);
  if (!unit) notFound();

  return (
    <>
      <Masthead compact />
      <main className="shell shell--single">
        <div className="panes" data-n={1}>
          <UnitCard unit={unit} linkToPage={false} />
        </div>
      </main>
    </>
  );
}
