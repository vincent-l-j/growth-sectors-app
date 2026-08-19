import type { Metadata } from "next";
import { content } from "@/lib/content";
import { dataset } from "@/lib/data";
import "./globals.css";

/**
 * No web fonts. The design this implements is a plain system sans throughout —
 * no serif display face, no monospace figures — so loading three Google faces
 * would cost bytes to look less like the target. `font-variant-numeric:
 * tabular-nums` in globals.css does the column alignment the monospace was for.
 */
export const metadata: Metadata = {
  title: { default: content.title, template: `%s · ${content.title}` },
  description: content.tagline,
  openGraph: { title: content.title, description: content.tagline, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body>
        {children}
        <footer className="footer">
          <p>
            {content.footerNote} Built {dataset.generated}.
          </p>
        </footer>
      </body>
    </html>
  );
}
