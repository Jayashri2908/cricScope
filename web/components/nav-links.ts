/** Shared navigation model — plain module so server and client components can import it. */
export type NavItem = {
  href: string;
  label: string;
};

export const NAV_LINKS: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/player", label: "Player Profile" },
  { href: "/leaderboards", label: "Leaderboards" },
  { href: "/compare", label: "Compare Players" },
  { href: "/scorecard", label: "Match Scorecard" },
  { href: "/teams", label: "Teams" },
  { href: "/tournament", label: "Tournament Report" },
  { href: "/about", label: "About / Data" },
];

export const GITHUB_URL = "https://github.com/Jayashri2908/cricScope";

/** Home matches exactly; every other route matches itself and nested paths. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
