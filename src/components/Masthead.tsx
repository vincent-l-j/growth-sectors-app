"use client";

import { useState } from "react";
import Link from "next/link";
import { content } from "@/lib/content";

export default function Masthead({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <header className="masthead">
        <div className="masthead-in">
          <div>
            <h1>{compact ? <Link href="/">{content.title}</Link> : content.title}</h1>
            <p className="tagline">{content.tagline}</p>
          </div>
          <div className="masthead-actions">
            {compact && (
              <Link className="btn" href="/">
                Back to all clusters
              </Link>
            )}
            <button
              className="btn"
              type="button"
              aria-expanded={open}
              aria-controls="aboutPanel"
              onClick={() => setOpen((o) => !o)}
            >
              About the data
            </button>
          </div>
        </div>
      </header>
      <div className="about" id="aboutPanel" hidden={!open}>
        <div className="about-in">
          {content.about.map((s) => (
            <section key={s.h}>
              <h3>{s.h}</h3>
              <p>{s.p}</p>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
