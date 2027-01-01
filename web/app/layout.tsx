import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { ArrowUpRight, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { BrandMark } from "@/components/BrandMark";
import { Nav } from "@/components/nav";
import { GITHUB_URL, NAV_LINKS } from "@/components/nav-links";
import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CricScope · T20 player intelligence",
    template: "%s · CricScope",
  },
  description:
    "Player-first T20 cricket analytics built on the Cricsheet ball-by-ball record. Career profiles, phase analysis, leaderboards, comparisons and match scorecards across T20Is and five franchise leagues.",
};

/**
 * Adds the `js` class before paint so scroll reveals only run when JS is live,
 * and restores a saved warm-light preference before first paint to avoid a
 * dark flash. Blue (dark) remains the default when nothing is stored.
 */
const revealScript = `(function(){try{var t=localStorage.getItem("cricscope-theme");if(t==="light"){document.documentElement.dataset.theme="light";}}catch(e){}document.documentElement.classList.add("js");})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: revealScript }} />
      </head>
      <body suppressHydrationWarning>
        <div className="field-backdrop" aria-hidden="true" />
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <Nav />
        <main id="main-content" className="main-content">
          {children}
        </main>
        <footer className="site-footer">
          <div className="container">
            <div className="footer-inner">
              <div className="stack-8">
                <div className="row-8" style={{ alignItems: "center" }}>
                  <BrandMark size={36} />
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: 15,
                      lineHeight: "20px",
                      letterSpacing: "-0.01em",
                    }}
                  >
                    CricScope
                  </span>
                </div>
                <p className="caption-2 muted" style={{ maxWidth: 420 }}>
                  Player-first T20 analytics built on the Cricsheet ball-by-ball record.
                </p>
                <p className="caption-2" style={{ maxWidth: 420 }}>
                  Made with{" "}
                  <span aria-hidden="true" style={{ color: "var(--saffron)" }}>
                    ♥
                  </span>
                  <span className="sr-only">love</span> for cricket by{" "}
                  <span style={{ color: "var(--text-1)", fontWeight: 600 }}>
                    Jayashri Utrankar
                  </span>
                </p>
              </div>
              <nav className="footer-links" aria-label="Footer">
                {NAV_LINKS.map((item) => (
                  <Link key={item.href} href={item.href} className="footer-link">
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="footer-bottom">
              <div className="row-wrap" style={{ justifyContent: "space-between", gap: 8 }}>
                <span className="caption-3 faint">
                  Data provided by Cricsheet. CricScope is an independent project and is not
                  affiliated with the ICC, BCCI, IPL or Cricsheet.
                </span>
                <div className="row-8" style={{ alignItems: "center" }}>
                  <Link href="/about" className="footer-link">
                    About / Data
                  </Link>
                  <a
                    className="footer-link row-4"
                    style={{ alignItems: "center" }}
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <GithubLogo size={14} aria-hidden />
                    GitHub
                    <ArrowUpRight size={12} aria-hidden />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
