import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { content } from "@/lib/content";
import { dataset } from "@/lib/data";
import "./globals.css";

// next/font self-hosts these at build time, so the static export has no runtime
// dependency on fonts.googleapis.com and no flash of fallback text.
const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});
const display = Fraunces({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: content.title, template: `%s · ${content.title}` },
  description: content.tagline,
  openGraph: { title: content.title, description: content.tagline, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU" className={`${sans.variable} ${mono.variable} ${display.variable}`}>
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
