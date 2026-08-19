import Link from "next/link";
import { units } from "@/lib/data";

export default function NotFound() {
  return (
    <main className="shell shell--single">
      <div className="blank">
        <h2>No sector at that address</h2>
        <p>
          The link may be from an older build, or the sector id may have changed when the
          workbook was rebuilt.
        </p>
        <p>
          <Link href="/">Browse all {units.length} sectors</Link>
        </p>
      </div>
    </main>
  );
}
