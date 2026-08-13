import { notFound } from "next/navigation";
import type { Metadata } from "next";
import ClusterCard from "@/components/ClusterCard";
import Masthead from "@/components/Masthead";
import { clusters, getCluster } from "@/lib/data";

/**
 * One prerendered page per cluster. This is the reason for choosing Next over a
 * plain SPA: a public reference site needs 146 crawlable URLs with real titles
 * and descriptions, not one route that renders everything client-side.
 */
export function generateStaticParams() {
  return clusters.map((c) => ({ id: c.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cluster = getCluster(id);
  if (!cluster) return {};
  return {
    title: cluster.name,
    description:
      cluster.definition ||
      `Ranked ${cluster.rank} of ${clusters.length} on the composite screen.`,
  };
}

export default async function ClusterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cluster = getCluster(id);
  if (!cluster) notFound();

  return (
    <>
      <Masthead compact />
      <main className="shell shell--single">
        <div className="panes" data-n={1}>
          <ClusterCard cluster={cluster} linkToPage={false} />
        </div>
      </main>
    </>
  );
}
