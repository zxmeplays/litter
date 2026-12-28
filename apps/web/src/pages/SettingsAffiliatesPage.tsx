import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api, ApiError, type ApiUser } from "../api";
import { Avatar, NameWithBadges } from "../components/Verification";
import { useSession } from "../hooks/useSession";

const quiet = { color: "var(--color-text-secondary)" };

function Row({ user, note, children }: { user: ApiUser; note?: string; children: ReactNode }) {
  return (
    <li
      className="flex items-center gap-3 rounded-2xl border p-3"
      style={{ borderColor: "var(--color-border)" }}
    >
      <Avatar shape={user.avatarShape} size={40} src={user.avatarUrl || "/assets/default-avatar.svg"} />
      <div className="min-w-0 flex-1">
        <span className="font-bold flex min-w-0">
          <NameWithBadges
            displayName={user.displayName}
            verification={user.effectiveVerification}
            affiliatedTo={user.affiliatedTo}
            nameHref={`/${user.username}`}
          />
        </span>
        <span className="block truncate text-[14px]" style={quiet}>
          @{user.username}
          {note ? ` · ${note}` : ""}
        </span>
      </div>
      <div className="flex gap-2 shrink-0">{children}</div>
    </li>
  );
}

/** Both sides of affiliation: the organisation's list, and what you belong to. */
export function SettingsAffiliatesPage() {
  const { active, isAuthenticated } = useSession();
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const username = active?.username ?? "";

  const me = useQuery({
    queryKey: ["user", username],
    queryFn: () => api.getUser(username),
    enabled: Boolean(username),
  });
  const invites = useQuery({
    queryKey: ["affiliation-invites"],
    queryFn: api.affiliationInvites,
    enabled: isAuthenticated,
  });
  const affiliates = useQuery({
    queryKey: ["affiliates", username],
    queryFn: () => api.affiliates(username),
    enabled: Boolean(username),
  });

  // The mark and the badge show wherever a name does, so everything is stale.
  const act = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onMutate: () => setError(null),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => setError(e instanceof ApiError ? e.message : "Something went wrong. Try again."),
  });

  if (!isAuthenticated) {
    return (
      <div className="px-4 py-6">
        <p style={quiet}>Sign in to manage affiliates.</p>
      </div>
    );
  }

  const user = me.data?.user;
  const received = invites.data?.received ?? [];
  const sent = invites.data?.sent ?? [];
  const list = affiliates.data?.affiliates ?? [];

  return (
    <div className="px-4 py-6">
      <h2 className="text-[20px] font-extrabold mb-1">Affiliates</h2>
      <p className="text-[14px] mb-6" style={quiet}>
        An organisation’s affiliates show its picture beside their name and appear on its profile.
        Either side can end it at any time.
      </p>

      {error ? (
        <p role="alert" className="mb-3 text-[14px]" style={{ color: "var(--color-danger)" }}>
          {error}
        </p>
      ) : null}

      <section className="mb-8">
        <h3 className="text-[17px] font-bold mb-2">You belong to</h3>
        {user && !user.affiliatedTo && received.length === 0 ? (
          <p className="text-[14px]" style={quiet}>
            No organisation. Invitations show up here.
          </p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {user?.affiliatedTo ? (
            <li
              className="flex items-center gap-3 rounded-2xl border p-3"
              style={{ borderColor: "var(--color-border)" }}
            >
              <Avatar
                shape={user.affiliatedTo.avatarShape}
                size={40}
                src={user.affiliatedTo.avatarUrl || "/assets/default-avatar.svg"}
              />
              <Link to={`/${user.affiliatedTo.username}`} className="min-w-0 flex-1 font-bold truncate">
                {user.affiliatedTo.displayName}
              </Link>
              <button
                type="button"
                className="btn btn-outline"
                disabled={act.isPending}
                onClick={() => act.mutate(() => api.removeAffiliation(username))}
              >
                Leave
              </button>
            </li>
          ) : null}
          {received.map(({ organisation }) =>
            organisation ? (
              <Row key={organisation.id} user={organisation} note="Invited you">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={act.isPending}
                  onClick={() => act.mutate(() => api.respondToAffiliation(organisation.username, false))}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={act.isPending}
                  onClick={() => act.mutate(() => api.respondToAffiliation(organisation.username, true))}
                >
                  Accept
                </button>
              </Row>
            ) : null,
          )}
        </ul>
      </section>

      <section>
        <h3 className="text-[17px] font-bold mb-2">Your affiliates</h3>
        {user?.canAffiliate ? (
          <form
            className="flex gap-2 mb-3"
            onSubmit={(event) => {
              event.preventDefault();
              const name = handle.trim().replace(/^@/, "");
              act.mutate(() => api.inviteAffiliate(name).then(() => setHandle("")));
            }}
          >
            <input
              className="x-field flex-1"
              placeholder="@username"
              aria-label="Username to invite"
              value={handle}
              onChange={(event) => setHandle(event.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={act.isPending || handle.trim().replace(/^@/, "").length < 1}
            >
              Invite
            </button>
          </form>
        ) : user ? (
          <p className="text-[14px]" style={quiet}>
            Only verified organisations, the accounts with a gold or square grey badge, can have
            affiliates. An administrator grants that badge.
          </p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {sent.map(({ user: invited }) =>
            invited ? (
              <Row key={invited.id} user={invited} note="Invited">
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={act.isPending}
                  onClick={() => act.mutate(() => api.cancelAffiliateInvite(invited.username))}
                >
                  Cancel
                </button>
              </Row>
            ) : null,
          )}
          {list.map((member) => (
            <Row key={member.id} user={member}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={act.isPending}
                onClick={() => act.mutate(() => api.removeAffiliation(member.username))}
              >
                Remove
              </button>
            </Row>
          ))}
        </ul>
      </section>
    </div>
  );
}
