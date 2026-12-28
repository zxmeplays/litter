import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon } from "../icons";
import { api } from "../api";
import { PostCard } from "../components/PostCard";
import { PageLoader } from "../components/LoadingSpinner";
import { useSession } from "../hooks/useSession";
import { useEffect, useState } from "react";
import { PROFILE_IMAGE_ACCEPT, previewUrl, validateProfileImage } from "../lib/profileMedia";

export function CommunityPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { active } = useSession();
  const qc = useQueryClient();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["community", slug],
    queryFn: () => api.getCommunity(slug!),
    enabled: Boolean(slug),
  });

  const community = data?.community;

  const { data: postData, isLoading: postsLoading } = useQuery({
    queryKey: ["community-posts", slug],
    queryFn: () => api.listCommunityPosts(slug!),
    enabled: Boolean(slug),
  });
  const posts = postData?.posts ?? [];

  const join = useMutation({
    mutationFn: () => api.joinCommunity(slug!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community", slug] }),
  });
  const leave = useMutation({
    mutationFn: () => api.leaveCommunity(slug!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community", slug] }),
  });

  const isOwner = active && community && active.username === community.owner.username;

  return (
    <div className="animate-page">
      <header className="x-header gap-6">
        <button type="button" onClick={() => navigate(-1)} className="icon-btn -ml-2" aria-label="Back">
          <ArrowLeftIcon className="w-5 h-5" />
        </button>
        <h1 className="x-title truncate">{community?.name ?? "Community"}</h1>
      </header>

      {isLoading ? (
        <PageLoader />
      ) : !community ? (
        <div className="empty-state">
          <h2>Community not found</h2>
        </div>
      ) : (
        <>
          <div className="relative h-[160px] z-0" style={{ background: "var(--color-bg-secondary)" }}>
            {community.bannerUrl ? (
              <img src={community.bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
            ) : null}
          </div>
          <div className="px-4 pb-3 relative z-[1]">
            <div className="flex justify-between items-start">
              <div className="profile-avatar-overlap -mt-[40px] shrink-0">
                <img
                  src={community.avatarUrl || "/assets/default-avatar.svg"}
                  alt=""
                  className="w-[80px] h-[80px] rounded-2xl object-cover border-4"
                  style={{ borderColor: "var(--color-bg)", background: "var(--color-bg-secondary)" }}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-3">
                {isOwner ? (
                  <button type="button" className="btn btn-outline" onClick={() => setSettingsOpen(true)}>
                    Settings
                  </button>
                ) : null}
                {isOwner ? (
                  <Link to={`/communities/${community.slug}/requests`} className="btn btn-outline">
                    Requests
                  </Link>
                ) : null}
                {active ? (
                  community.joinedByViewer ? (
                    <button type="button" className="btn btn-outline" onClick={() => leave.mutate()} disabled={leave.isPending}>
                      Leave
                    </button>
                  ) : community.pendingRequestByViewer ? (
                    <button type="button" className="btn btn-outline" disabled>
                      Requested
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => join.mutate()}
                      disabled={join.isPending}
                    >
                      {community.joinMode === "REQUEST" ? "Request to join" : "Join"}
                    </button>
                  )
                ) : null}
              </div>
            </div>
            <h2 className="mt-3 text-[20px] font-extrabold inline-flex items-center gap-1.5">
              {community.name}
              {community.verification === "STANDARD" ? (
                <img
                  src="/assets/verified.svg"
                  alt="Verified"
                  title="Verified community"
                  className="w-5 h-5"
                />
              ) : null}
            </h2>
            <p className="text-[15px]" style={{ color: "var(--color-text-secondary)" }}>
              c/{community.slug} · {community.memberCount} members
              {community.joinMode === "REQUEST" ? " · Request to join" : ""}
            </p>
            {community.description ? <p className="mt-2 text-[15px]">{community.description}</p> : null}
            <p className="mt-1 text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
              Owned by{" "}
              <Link to={`/${community.owner.username}`} className="link">
                @{community.owner.username}
              </Link>
            </p>
          </div>

          <div className="x-tabs" role="tablist">
            <button type="button" role="tab" aria-selected className="x-tab">
              Posts
            </button>
          </div>

          {postsLoading ? (
            <PageLoader label="Loading posts…" />
          ) : posts.length === 0 ? (
            <div className="empty-state">
              <h2>No posts yet</h2>
              <p>Posts shared in this community will appear here.</p>
            </div>
          ) : (
            <ul>
              {posts.map((post) => (
                <li key={post.id}>
                  <PostCard post={post} showCommunity={false} />
                </li>
              ))}
            </ul>
          )}

          {settingsOpen && isOwner ? (
            <CommunitySettingsModal
              slug={community.slug}
              avatarUrl={community.avatarUrl}
              bannerUrl={community.bannerUrl}
              joinMode={community.joinMode ?? "OPEN"}
              verification={community.verification ?? "NONE"}
              onClose={() => setSettingsOpen(false)}
              name={community.name}
              onDeleted={() => {
                navigate("/communities", { replace: true });
                qc.removeQueries({ queryKey: ["community", slug] });
                qc.removeQueries({ queryKey: ["community-posts", slug] });
                qc.invalidateQueries();
              }}
              onSaved={() => {
                setSettingsOpen(false);
                qc.invalidateQueries({ queryKey: ["community", slug] });
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

type Picture = { url: string | null; file: File | null };

/** One picture: what it looks like now, with ways to swap it or take it off. */
function PictureField({
  kind,
  label,
  value,
  onChange,
  onProblem,
}: {
  kind: "avatar" | "banner";
  label: string;
  value: Picture;
  onChange: (next: Picture) => void;
  onProblem: (message: string | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!value.file) {
      setPreview(null);
      return;
    }
    const url = previewUrl(value.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value.file]);
  const shown = preview ?? value.url;
  const shape = kind === "avatar" ? "w-14 h-14 rounded-xl" : "w-28 h-14 rounded-lg";

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      {shown ? (
        <img src={shown} alt="" className={`${shape} object-cover shrink-0`} />
      ) : (
        <div className={`${shape} shrink-0`} style={{ background: "var(--color-bg-secondary)" }} />
      )}
      <span className="font-bold text-[15px] flex-1">{label}</span>
      <div className="flex gap-2">
        <label className="btn btn-outline cursor-pointer">
          {shown ? "Change" : "Upload"}
          <input
            type="file"
            className="sr-only"
            aria-label={`Choose a ${label.toLowerCase()}`}
            accept={PROFILE_IMAGE_ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const checked = validateProfileImage(file, kind);
              onProblem(checked.ok ? null : checked.error);
              if (checked.ok) onChange({ url: value.url, file: checked.file });
            }}
          />
        </label>
        {shown ? (
          <button
            type="button"
            className="btn btn-outline"
            aria-label={`Remove ${label.toLowerCase()}`}
            onClick={() => onChange({ url: null, file: null })}
          >
            Remove
          </button>
        ) : null}
      </div>
    </div>
  );
}

function CommunitySettingsModal({
  slug,
  avatarUrl,
  bannerUrl,
  joinMode: initialJoinMode = "OPEN",
  verification: initialVerification = "NONE",
  name,
  onClose,
  onSaved,
  onDeleted,
}: {
  slug: string;
  name: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  joinMode?: "OPEN" | "REQUEST";
  verification?: "NONE" | "STANDARD";
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const [avatar, setAvatar] = useState<Picture>({ url: avatarUrl ?? null, file: null });
  const [banner, setBanner] = useState<Picture>({ url: bannerUrl ?? null, file: null });
  const [joinMode, setJoinMode] = useState<"OPEN" | "REQUEST">(initialJoinMode);
  const [verification, setVerification] = useState<"NONE" | "STANDARD">(initialVerification);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[8vh] px-4 animate-backdrop overscroll-contain-y">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close" onClick={onClose} />
      <form
        className="relative w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-2xl border p-4 shadow-xl"
        style={{ background: "var(--color-bg)", borderColor: "var(--color-border)" }}
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          setError(null);
          try {
            const [newAvatar, newBanner] = await Promise.all([
              avatar.file ? api.uploadMedia(avatar.file, "avatar").then((m) => m.url) : avatar.url,
              banner.file ? api.uploadMedia(banner.file, "banner").then((m) => m.url) : banner.url,
            ]);
            await api.updateCommunity(slug, {
              avatarUrl: newAvatar,
              bannerUrl: newBanner,
              joinMode,
              verification,
            });
            onSaved();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not save");
          } finally {
            setSaving(false);
          }
        }}
      >
        <h2 className="text-[20px] font-extrabold mb-4">Community settings</h2>

        <PictureField kind="avatar" label="Picture" value={avatar} onChange={setAvatar} onProblem={setError} />
        <PictureField kind="banner" label="Banner" value={banner} onChange={setBanner} onProblem={setError} />

        <h3 className="text-[15px] font-bold mt-4 mb-2">Who can join</h3>
        <fieldset className="space-y-2 mb-4">
          {(
            [
              { value: "OPEN" as const, label: "Anyone can join", hint: "Membership is immediate" },
              {
                value: "REQUEST" as const,
                label: "Request to join",
                hint: "You approve each request",
              },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer border"
              style={{
                borderColor: joinMode === opt.value ? "var(--color-primary)" : "var(--color-border)",
              }}
            >
              <input
                type="radio"
                name="joinMode"
                checked={joinMode === opt.value}
                onChange={() => setJoinMode(opt.value)}
                className="accent-[var(--color-primary)]"
              />
              <span>
                <span className="block font-bold text-[14px]">{opt.label}</span>
                <span className="block text-[12px]" style={{ color: "var(--color-text-secondary)" }}>
                  {opt.hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <h3 className="text-[15px] font-bold mt-2 mb-2">Verification</h3>
        <p className="text-[13px] mb-2" style={{ color: "var(--color-text-secondary)" }}>
          Communities may only use the normal (blue) verification badge.
        </p>
        <fieldset className="space-y-2 mb-4">
          {(
            [
              { value: "NONE" as const, label: "Not verified" },
              { value: "STANDARD" as const, label: "Verified (blue badge)" },
            ] as const
          ).map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer border"
              style={{
                borderColor: verification === opt.value ? "var(--color-primary)" : "var(--color-border)",
              }}
            >
              <input
                type="radio"
                name="verification"
                checked={verification === opt.value}
                onChange={() => setVerification(opt.value)}
                className="accent-[var(--color-primary)]"
              />
              <span className="font-bold text-[14px]">{opt.label}</span>
            </label>
          ))}
        </fieldset>

        {error ? <p className="text-red-500 text-[14px] mb-2">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>

        <div className="mt-4 pt-4 border-t" style={{ borderColor: "var(--color-border)" }}>
          {confirming ? (
            <>
              <p className="text-[14px] mb-3">
                Delete {name}? This can’t be undone. Members lose the community, and its posts stay on
                their authors’ profiles.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-outline" onClick={() => setConfirming(false)}>
                  Keep it
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ color: "var(--color-danger)" }}
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    setError(null);
                    try {
                      await api.deleteCommunity(slug);
                      onDeleted();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not delete");
                      setSaving(false);
                    }
                  }}
                >
                  Yes, delete
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              style={{ color: "var(--color-danger)" }}
              onClick={() => setConfirming(true)}
            >
              Delete community
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
