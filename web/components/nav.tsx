"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { GlobalSearch } from "./GlobalSearch";
import { GITHUB_URL, NAV_LINKS, isActivePath } from "./nav-links";

/**
 * Floating glass nav: brand + pill links + GitHub meta on desktop,
 * full-height staggered menu under 1120px.
 */
export function Nav() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const closeMenu = useCallback(() => setOpen(false), []);

  // Route changes close the menu; Escape closes it; scroll locks while open.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="nav-wrap">
      <nav className="nav-pill" aria-label="Primary">
        <Link
          href="/"
          className="row-8"
          style={{ alignItems: "center", flexShrink: 0 }}
          aria-label="CricScope home"
        >
          <span className="brand-mark" aria-hidden>
            CS
          </span>
          <span
            style={{
              fontWeight: 600,
              fontSize: 15,
              lineHeight: "20px",
              letterSpacing: "-0.01em",
              color: "var(--text-1)",
            }}
          >
            CricScope
          </span>
        </Link>

        <div className="nav-links">
          {NAV_LINKS.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${active ? " nav-link-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="nav-actions">
          <GlobalSearch onOpen={closeMenu} />
          <div className="nav-meta">
            <a className="quick-link" href={GITHUB_URL} target="_blank" rel="noreferrer">
              <GithubLogo size={14} weight="bold" aria-hidden />
              GitHub
              <ArrowUpRight size={12} weight="bold" aria-hidden />
            </a>
          </div>

          <button
            type="button"
            className={`nav-toggle${open ? " menu-open" : ""}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            <span className="menu-bars" aria-hidden>
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </nav>

      {open ? (
        <div className="menu-panel" id="mobile-menu">
          <ul className="stack-8">
            {NAV_LINKS.map((item, index) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li
                  key={item.href}
                  className="menu-anim"
                  style={{ "--d": `${index * 45}ms` } as CSSProperties}
                >
                  <Link
                    href={item.href}
                    className={`menu-link${active ? " menu-link-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.label}
                    <ArrowUpRight
                      size={20}
                      weight="bold"
                      aria-hidden
                      style={{ color: active ? "var(--accent)" : "var(--text-3)" }}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="menu-anim" style={{ "--d": "420ms" } as CSSProperties}>
            <a className="quick-link" href={GITHUB_URL} target="_blank" rel="noreferrer">
              <GithubLogo size={14} weight="bold" aria-hidden />
              View the repository
              <ArrowUpRight size={12} weight="bold" aria-hidden />
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
