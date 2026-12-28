import { Link } from "react-router-dom";
import type { ApiUser } from "../api";
import { Avatar, NameWithBadges } from "./Verification";
import { FollowButton } from "./FollowButton";

/** An account with a Follow button: suggestions, wherever they are shown. */
export function PersonRow({ user, bio = false }: { user: ApiUser; bio?: boolean }) {
  return (
    <div className="flex gap-2 px-4 py-3 transition-colors hover:bg-[var(--color-row-hover)]">
      <Link to={`/${user.username}`} className="shrink-0" aria-label={`@${user.username}`}>
        <Avatar shape={user.avatarShape} size={40} src={user.avatarUrl || "/assets/default-avatar.svg"} />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 leading-5">
            <div className="font-bold text-[15px] flex min-w-0">
              <NameWithBadges
                displayName={user.displayName}
                verification={user.effectiveVerification}
                affiliatedTo={user.affiliatedTo}
                nameHref={`/${user.username}`}
              />
            </div>
            <Link
              to={`/${user.username}`}
              className="block truncate text-[15px]"
              style={{ color: "var(--color-text-secondary)" }}
            >
              @{user.username}
            </Link>
          </div>
          <FollowButton username={user.username} className="btn-sm" />
        </div>
        {bio && user.bio ? <p className="mt-1 text-[15px] leading-5">{user.bio}</p> : null}
      </div>
    </div>
  );
}
