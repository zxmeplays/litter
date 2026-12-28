import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PERMISSIONS } from "@litter/shared";
import { api, ApiError, type ApiArticle } from "../api";
import { ArrowLeftIcon } from "../icons";
import { Avatar, NameWithBadges } from "../components/Verification";
import { PageLoader } from "../components/LoadingSpinner";
import { RichText } from "../components/RichText";
import { SeoHead } from "../components/SeoHead";
import { useSession } from "../hooks/useSession";
import { PROFILE_IMAGE_ACCEPT, validateProfileImage } from "../lib/profileMedia";

const MAX_TITLE = 150;
const MAX_BODY = 25_000;

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function Byline({ article }: { article: ApiArticle }) {
  const author = article.author;
  if (!author) return null;
  return (
    <div className="flex items-center gap-2 text-[15px] min-w-0">
      <Avatar shape={author.avatarShape} size={24} src={author.avatarUrl || "/assets/default-avatar.svg"} />
      <span className="font-bold flex min-w-0">
        <NameWithBadges
          displayName={author.displayName}
          verification={author.effectiveVerification}
          badgeClassName="w-4 h-4"
        />
      </span>
      <span className="truncate" style={{ color: "var(--color-text-secondary)" }}>
        @{author.username} · {day(article.createdAt)}
      </span>
    </div>
  );
}

function BackHeader({ title }: { title: string }) {
  return (
    <header className="x-header">
      <Link to="/articles" className="icon-btn -ml-2" aria-label="Back to articles">
        <ArrowLeftIcon className="w-5 h-5" />
      </Link>
      <h1 className="x-title">{title}</h1>
    </header>
  );
}

export function ArticlesPage() {
  const { active } = useSession();
  const [mine, setMine] = useState(false);
  const author = mine ? active?.username : undefined;
  const { data, isLoading, isError } = useQuery({
    queryKey: ["articles", author ?? null],
    queryFn: () => api.articles(author),
  });
  const articles = data?.articles ?? [];

  return (
    <div>
      <SeoHead title="Articles" url="/articles" />
      <header className="x-header justify-between">
        <h1 className="x-title">Articles</h1>
        <Link to={active ? "/articles/new" : "/login"} className="btn btn-primary">
          Write
        </Link>
      </header>
      {active ? (
        <div className="x-tabs" role="tablist" aria-label="Articles">
          {[
            { label: "Latest", on: !mine, pick: false },
            { label: "Yours", on: mine, pick: true },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={t.on}
              className="x-tab"
              onClick={() => setMine(t.pick)}
            >
              <span className="x-tab-label">{t.label}</span>
            </button>
          ))}
        </div>
      ) : null}
      {isLoading ? (
        <PageLoader label="Loading articles…" />
      ) : isError ? (
        <div className="empty-state">
          <h2>Couldn’t load articles</h2>
          <p>Refresh the page to try again.</p>
        </div>
      ) : articles.length === 0 ? (
        <div className="empty-state">
          <h2>{mine ? "You haven’t written any articles" : "No articles yet"}</h2>
          <p>Articles are for anything too long for a post.</p>
        </div>
      ) : (
        <ul>
          {articles.map((a) => (
            <li key={a.id}>
              <Link
                to={`/articles/${a.id}`}
                className="row-link flex gap-4 border-b"
                style={{ borderColor: "var(--color-border)" }}
              >
                <div className="min-w-0 flex-1">
                  <Byline article={a} />
                  <h2 className="mt-1.5 text-[17px] font-bold leading-6 break-words">{a.title}</h2>
                  <p
                    className="mt-0.5 text-[15px] leading-5 line-clamp-2 break-words"
                    style={{ color: "var(--color-text-secondary)" }}
                  >
                    {a.body}
                  </p>
                </div>
                {a.coverUrl ? (
                  <img src={a.coverUrl} alt="" className="w-[112px] h-[84px] rounded-xl object-cover shrink-0" />
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ArticlePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [confirming, setConfirming] = useState(false);
  const { data, isLoading } = useQuery({
    queryKey: ["article", id],
    queryFn: () => api.article(id),
    retry: false,
  });
  const remove = useMutation({
    mutationFn: () => api.deleteArticle(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      navigate("/articles", { replace: true });
    },
  });
  const article = data?.article;

  if (isLoading) return <PageLoader label="Loading article…" />;
  if (!article) {
    return (
      <div>
        <BackHeader title="Article" />
        <div className="empty-state">
          <h2>This article isn’t available</h2>
          <p>It may have been deleted, or the link is wrong.</p>
        </div>
      </div>
    );
  }
  const canDelete = article.mine || can(PERMISSIONS.POSTS_DELETE);

  return (
    <article>
      <SeoHead title={article.title} url={`/articles/${id}`} type="article" />
      <BackHeader title="Article" />
      {article.coverUrl ? (
        <img src={article.coverUrl} alt="" className="w-full max-h-[320px] object-cover" />
      ) : null}
      <div className="px-4 py-4">
        <h2 className="text-[31px] leading-9 font-extrabold tracking-tight break-words">{article.title}</h2>
        {article.author ? (
          <Link to={`/${article.author.username}`} className="block mt-3">
            <Byline article={article} />
          </Link>
        ) : null}
        <div className="mt-5 text-[17px] leading-7 whitespace-pre-wrap break-words">
          <RichText text={article.body} />
        </div>
        {canDelete ? (
          <div
            className="mt-6 pt-4 border-t flex flex-wrap items-center gap-2"
            style={{ borderColor: "var(--color-border)" }}
          >
            {article.mine ? (
              <Link to={`/articles/${id}/edit`} className="btn btn-outline">
                Edit
              </Link>
            ) : null}
            <button
              type="button"
              className="btn btn-outline"
              style={{ color: "var(--color-danger)" }}
              disabled={remove.isPending}
              onClick={() => (confirming ? remove.mutate() : setConfirming(true))}
            >
              {confirming ? "Delete this article?" : "Delete"}
            </button>
            {confirming ? (
              <button type="button" className="btn" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            ) : null}
            {remove.isError ? (
              <span role="alert" style={{ color: "var(--color-danger)" }}>
                Couldn’t delete it. Try again.
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ArticleEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { active, loading } = useSession();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [cover, setCover] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existing = useQuery({
    queryKey: ["article", id],
    queryFn: () => api.article(id!),
    enabled: Boolean(id),
    retry: false,
  });
  const loaded = existing.data?.article;
  useEffect(() => {
    if (!loaded) return;
    setTitle(loaded.title);
    setBody(loaded.body);
    setCover(loaded.coverUrl);
  }, [loaded]);

  const fail = (e: unknown) => setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
  const upload = useMutation({
    mutationFn: (file: File) => api.uploadMedia(file, "banner"),
    onSuccess: ({ url }) => setCover(url),
    onError: fail,
  });
  const save = useMutation({
    mutationFn: () => api.saveArticle({ title: title.trim(), body: body.trim(), coverUrl: cover }, id),
    onSuccess: ({ article }) => {
      queryClient.setQueryData(["article", article.id], { article });
      queryClient.invalidateQueries({ queryKey: ["articles"] });
      navigate(`/articles/${article.id}`, { replace: true });
    },
    onError: fail,
  });

  if (loading || (id && existing.isLoading)) return <PageLoader label="Loading…" />;
  if (!active || (id && !loaded?.mine)) {
    return (
      <div>
        <BackHeader title="Article" />
        <div className="empty-state">
          <h2>{active ? "You can’t edit this article" : "Sign in to write"}</h2>
          <p>{active ? "Only its author can." : "You need an account to publish articles."}</p>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        save.mutate();
      }}
    >
      <header className="x-header">
        <Link to={id ? `/articles/${id}` : "/articles"} className="icon-btn -ml-2" aria-label="Back">
          <ArrowLeftIcon className="w-5 h-5" />
        </Link>
        <h1 className="x-title flex-1">{id ? "Edit article" : "New article"}</h1>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!title.trim() || !body.trim() || save.isPending || upload.isPending}
        >
          {save.isPending ? "Saving…" : id ? "Save" : "Publish"}
        </button>
      </header>
      {cover ? <img src={cover} alt="" className="w-full max-h-[260px] object-cover" /> : null}
      <div className="px-4 py-4">
        <div className="flex gap-2 mb-4">
          <label className="btn btn-outline cursor-pointer">
            {upload.isPending ? "Uploading…" : cover ? "Change cover" : "Add cover"}
            <input
              type="file"
              className="sr-only"
              accept={PROFILE_IMAGE_ACCEPT}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                const checked = validateProfileImage(file, "banner");
                if (!checked.ok) return setError(checked.error);
                setError(null);
                upload.mutate(checked.file);
              }}
            />
          </label>
          {cover ? (
            <button type="button" className="btn" onClick={() => setCover(null)}>
              Remove cover
            </button>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="mb-3 text-[15px]" style={{ color: "var(--color-danger)" }}>
            {error}
          </p>
        ) : null}
        <input
          className="w-full bg-transparent outline-none text-[31px] font-extrabold tracking-tight placeholder:text-[var(--color-text-secondary)]"
          placeholder="Title"
          aria-label="Title"
          maxLength={MAX_TITLE}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <textarea
          className="mt-3 w-full min-h-[50vh] bg-transparent outline-none resize-y text-[17px] leading-7 placeholder:text-[var(--color-text-secondary)]"
          placeholder="Start writing"
          aria-label="Article text"
          maxLength={MAX_BODY}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <p className="text-[13px] text-right" style={{ color: "var(--color-text-secondary)" }}>
          {body.length.toLocaleString()} / {MAX_BODY.toLocaleString()}
        </p>
      </div>
    </form>
  );
}
