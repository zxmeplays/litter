import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { PageLoader } from "./LoadingSpinner";
import { PersonRow } from "./PersonRow";

/** The Affiliates tab: everyone who belongs to an organisation. */
export function AffiliatesList({ username, own }: { username: string; own: boolean }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["affiliates", username],
    queryFn: () => api.affiliates(username),
    enabled: Boolean(username),
    retry: false,
  });
  const list = data?.affiliates ?? [];

  if (isLoading) return <PageLoader label="Loading affiliates…" />;
  return (
    <div className="animate-fade-in">
      {own ? (
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border)" }}>
          <Link to="/settings/affiliates" className="btn btn-outline">
            Manage affiliates
          </Link>
        </div>
      ) : null}
      {isError ? (
        <div className="empty-state">
          <h2>Couldn’t load affiliates</h2>
          <p>Refresh the page to try again.</p>
        </div>
      ) : list.length === 0 ? (
        <div className="empty-state">
          <h2>No affiliates yet</h2>
          <p>
            {own
              ? "Invite the people and accounts that belong to you. They appear here once they accept."
              : `No accounts belong to @${username}.`}
          </p>
        </div>
      ) : (
        list.map((user) => <PersonRow key={user.id} user={user} bio />)
      )}
    </div>
  );
}
