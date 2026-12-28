import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { PostCard } from "../components/PostCard";
import { ComposerModal, type ComposerTarget } from "../components/ComposerModal";
import { TimelineSkeleton } from "../components/LoadingSpinner";
import { SeoHead } from "../components/SeoHead";
import { useSession } from "../hooks/useSession";

const TABS = [
  { id: "bookmarks", label: "Bookmarks", to: "/history" },
  { id: "likes", label: "Likes", to: "/history/likes" },
] as const;

/** What you have saved and liked. Both lists are yours alone. */
export function HistoryPage({ tab }: { tab: "bookmarks" | "likes" }) {
  const { isAuthenticated } = useSession();
  const navigate = useNavigate();
  const [composing, setComposing] = useState<ComposerTarget>(null);
  // Likes sit under ["posts"], which every like already refreshes.
  const { data, isLoading } = useQuery({
    queryKey: tab === "likes" ? ["posts", "liked-by-me"] : ["bookmarks"],
    queryFn: tab === "likes" ? api.myLikes : api.bookmarks,
    enabled: isAuthenticated,
  });
  const posts = data?.posts ?? [];

  return (
    <div>
      <SeoHead title="History" url="/history" />
      <header className="x-header">
        <h1 className="x-title">History</h1>
      </header>
      <div className="x-tabs" role="tablist" aria-label="History">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            className="x-tab"
            onClick={() => navigate(t.to, { replace: true })}
          >
            <span className="x-tab-label">{t.label}</span>
          </button>
        ))}
      </div>
      {!isAuthenticated ? (
        <div className="empty-state">
          <h2>Sign in to see your history</h2>
          <p className="mb-6">Your bookmarks and likes are private to you.</p>
          <Link to="/login" className="btn btn-primary btn-lg">
            Sign in
          </Link>
        </div>
      ) : isLoading ? (
        <TimelineSkeleton />
      ) : posts.length === 0 ? (
        <div className="empty-state">
          <h2>{tab === "likes" ? "No likes yet" : "Save posts for later"}</h2>
          <p>
            {tab === "likes"
              ? "Posts you like appear here. Only you can see this list."
              : "Tap the bookmark under any post to keep it here. Only you can see your bookmarks."}
          </p>
        </div>
      ) : (
        <ul>
          {posts.map((post) => (
            <li key={post.id}>
              <PostCard
                post={post}
                onReply={(p) => setComposing({ mode: "reply", post: p })}
                onQuote={(p) => setComposing({ mode: "quote", post: p })}
              />
            </li>
          ))}
        </ul>
      )}
      <ComposerModal target={composing} onClose={() => setComposing(null)} />
    </div>
  );
}
