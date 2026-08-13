import Link from "next/link";

export default function NotFound() {
  return (
    <main className="shell shell--single">
      <div className="blank">
        <h2>No cluster at that address</h2>
        <p>
          The link may be from an older build, or the cluster id may have changed when the
          workbook was rebuilt.
        </p>
        <p>
          <Link href="/">Browse all 146 clusters</Link>
        </p>
      </div>
    </main>
  );
}
