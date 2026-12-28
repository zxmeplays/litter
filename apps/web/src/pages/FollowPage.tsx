import { useSuggestions } from "../components/Discover";
import { PersonRow } from "../components/PersonRow";
import { PageLoader } from "../components/LoadingSpinner";
import { SeoHead } from "../components/SeoHead";

export function FollowPage() {
  const { data, isLoading } = useSuggestions(30);
  const users = data?.users ?? [];
  return (
    <div>
      <SeoHead title="Follow" url="/follow" />
      <header className="x-header">
        <h1 className="x-title">Follow</h1>
      </header>
      {isLoading ? (
        <PageLoader label="Finding people…" />
      ) : users.length === 0 ? (
        <div className="empty-state">
          <h2>You’re all caught up</h2>
          <p>There’s nobody new to suggest. People who join Litter will show up here.</p>
        </div>
      ) : (
        <section aria-label="Suggested for you">
          <h2 className="text-[20px] font-extrabold px-4 py-3">Suggested for you</h2>
          {users.map((u) => (
            <PersonRow key={u.id} user={u} bio />
          ))}
        </section>
      )}
    </div>
  );
}
