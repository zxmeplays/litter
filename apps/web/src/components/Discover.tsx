import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { useSession } from "../hooks/useSession";
import { PersonRow } from "./PersonRow";

const FRESH = 5 * 60_000;

export function useSuggestions(limit: number) {
  const { active, loading } = useSession();
  return useQuery({
    queryKey: ["suggestions", active?.username ?? null, limit],
    queryFn: () => api.suggestions(limit),
    enabled: !loading,
    staleTime: FRESH,
    retry: false,
  });
}

function useTrends(limit: number) {
  return useQuery({
    queryKey: ["trends", limit],
    queryFn: () => api.trends(limit),
    staleTime: FRESH,
    retry: false,
  });
}

function TrendRows({ limit }: { limit: number }) {
  const { data } = useTrends(limit);
  const trends = data?.trends ?? [];
  if (data && trends.length === 0) {
    return (
      <p className="px-4 pb-4 text-[15px]" style={{ color: "var(--color-text-secondary)" }}>
        Nothing is trending yet. Add a #hashtag to a post and it can show up here.
      </p>
    );
  }
  return (
    <>
      {trends.map((t) => (
        <Link
          key={t.tag}
          to={`/hashtag/${encodeURIComponent(t.tag)}`}
          className="block px-4 py-3 transition-colors hover:bg-[var(--color-row-hover)]"
        >
          <span className="block text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
            Trending this week
          </span>
          <span className="block text-[15px] font-bold truncate">#{t.tag}</span>
          <span className="block text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
            {t.posts.toLocaleString()} {t.posts === 1 ? "post" : "posts"}
          </span>
        </Link>
      ))}
    </>
  );
}

/** "You might like". Absent when there is nobody left to suggest. */
export function SuggestionsCard() {
  const { data } = useSuggestions(3);
  const users = data?.users ?? [];
  if (users.length === 0) return null;
  return (
    <section className="card mt-4 overflow-hidden" aria-labelledby="suggestions-heading">
      <h2 id="suggestions-heading" className="text-[20px] font-extrabold px-4 py-3">
        You might like
      </h2>
      {users.map((u) => (
        <PersonRow key={u.id} user={u} />
      ))}
      <Link to="/follow" className="block px-4 py-4 text-[15px] link hover:bg-[var(--color-row-hover)]">
        Show more
      </Link>
    </section>
  );
}

export function TrendsCard() {
  const { data } = useTrends(4);
  return (
    <section className="card mt-4 overflow-hidden" aria-labelledby="trends-heading">
      <h2 id="trends-heading" className="text-[20px] font-extrabold px-4 py-3">
        What’s happening
      </h2>
      <TrendRows limit={4} />
      {data?.trends.length ? (
        <Link to="/explore" className="block px-4 py-4 text-[15px] link hover:bg-[var(--color-row-hover)]">
          Show more
        </Link>
      ) : null}
    </section>
  );
}

/** Explore before a search: everything trending, at full width. */
export function TrendsList() {
  return (
    <section aria-label="Trends" className="pt-2">
      <TrendRows limit={20} />
    </section>
  );
}
