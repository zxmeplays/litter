import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { SOURCE_URL } from "@litter/shared";
import { SearchIcon } from "../icons";
import { SuggestionsCard, TrendsCard } from "../components/Discover";

const footer = [
  { to: "/terms", label: "Terms" },
  { to: "/privacy", label: "Privacy" },
  { to: "/rules", label: "Rules" },
  { to: "/about", label: "About" },
  { to: "/settings", label: "Settings" },
];

export function RightColumn() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Explore has its own search box and its own trends; repeating them beside
  // it is the same thing twice.
  const exploring = pathname === "/explore";

  return (
    <aside className="hidden lg:block w-[380px] shrink-0 pl-[30px] sticky top-0 h-screen overflow-y-auto no-scrollbar">
      {exploring ? null : (
        <div className="sticky top-0 pt-1 pb-1 z-10" style={{ background: "var(--color-bg)" }}>
          <form
            role="search"
            className="relative"
            onSubmit={(event) => {
              event.preventDefault();
              const q = search.trim();
              if (q) navigate(`/explore?q=${encodeURIComponent(q)}`);
            }}
          >
            <SearchIcon
              className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--color-text-secondary)" }}
            />
            <input
              type="search"
              placeholder="Search"
              className="x-search"
              aria-label="Search Litter"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </form>
        </div>
      )}

      {pathname === "/follow" ? null : <SuggestionsCard />}
      {exploring ? null : <TrendsCard />}

      <nav
        className="flex flex-wrap gap-x-3 gap-y-1 px-4 py-4 text-[13px]"
        style={{ color: "var(--color-text-secondary)" }}
        aria-label="Footer"
      >
        {footer.map(({ to, label }) => (
          <Link key={to} to={to} className="hover:underline">
            {label}
          </Link>
        ))}
        <a href={SOURCE_URL} className="hover:underline">
          Source
        </a>
        <span>AGPL-3.0</span>
      </nav>
    </aside>
  );
}
