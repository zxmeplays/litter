import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PERMISSIONS, type VerificationType } from "@litter/shared";
import { api, ApiError, type ApiUser } from "../api";
import { Avatar, NameWithBadges } from "../components/Verification";
import { PageLoader } from "../components/LoadingSpinner";
import { useSession } from "../hooks/useSession";
import { PROFILE_IMAGE_ACCEPT, validateProfileImage } from "../lib/profileMedia";

const quiet = { color: "var(--color-text-secondary)" };
const line = { borderColor: "var(--color-border)" };
const bare = (handle: string) => handle.trim().replace(/^@/, "");

const KINDS: { value: VerificationType; label: string }[] = [
  { value: "BUSINESS", label: "Business (gold badge)" },
  { value: "GOVERNMENT_BUSINESS", label: "Government (grey badge)" },
];

/** Runs a change, then says what happened. */
type Run = (work: () => Promise<unknown>, done: string, after?: () => void) => void;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="relative block">
      <span className="x-label">{label}</span>
      {children}
    </label>
  );
}

/** Organisations and who belongs to them, all editable from one place. */
export function AdminAffiliatesPage() {
  const queryClient = useQueryClient();
  const { can } = useSession();
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [adding, setAdding] = useState<"new" | "existing" | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-organisations"],
    queryFn: api.adminOrganisations,
  });
  const organisations = data?.organisations ?? [];

  const change = useMutation({
    mutationFn: ({ work }: { work: () => Promise<unknown>; done: string; after?: () => void }) => work(),
    onMutate: () => setMessage(null),
    onSuccess: (_result, { done, after }) => {
      setMessage({ text: done, bad: false });
      after?.();
    },
    onError: (e) =>
      setMessage({
        text: e instanceof ApiError ? e.message : "Something went wrong. Try again.",
        bad: true,
      }),
    // Badges and marks show wherever a name does. After a failure too: an edit
    // of several parts can get some of the way.
    onSettled: () => queryClient.invalidateQueries(),
  });
  const run: Run = (work, done, after) => change.mutate({ work, done, after });
  const busy = change.isPending;

  return (
    <div className="animate-page max-w-[720px] mx-auto">
      <div className="flex flex-wrap items-start gap-3 mb-4">
        <div className="flex-1 min-w-[240px]">
          <h2 className="text-[20px] font-extrabold">Affiliates</h2>
          <p className="text-[14px]" style={quiet}>
            Accounts in an organisation show its picture beside their name. People you add here join
            straight away and get a notification.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline"
            aria-expanded={adding === "existing"}
            onClick={() => setAdding(adding === "existing" ? null : "existing")}
          >
            Use an existing account
          </button>
          {can(PERMISSIONS.SYSTEM_MANAGE) ? (
            <button
              type="button"
              className="btn btn-primary"
              aria-expanded={adding === "new"}
              onClick={() => setAdding(adding === "new" ? null : "new")}
            >
              New organisation
            </button>
          ) : null}
        </div>
      </div>

      {message ? (
        <p
          role={message.bad ? "alert" : "status"}
          className="card sticky top-2 z-20 mb-4 p-3 text-[14px]"
          style={{ background: "var(--color-bg)", color: message.bad ? "var(--color-danger)" : undefined }}
        >
          {message.text}
        </p>
      ) : null}

      {adding ? (
        <AddOrganisation key={adding} mode={adding} run={run} busy={busy} onDone={() => setAdding(null)} />
      ) : null}

      {isLoading ? (
        <PageLoader label="Loading organisations…" />
      ) : isError ? (
        <div className="empty-state">
          <h2>Couldn’t load organisations</h2>
          <p>Refresh the page to try again.</p>
        </div>
      ) : organisations.length === 0 ? (
        <div className="empty-state">
          <h2>No organisations yet</h2>
          <p>Create one, or turn an existing account into one, then add its affiliates.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {organisations.map(({ organisation, affiliates, canSetPassword }) => (
            <OrganisationCard
              key={organisation.id}
              organisation={organisation}
              affiliates={affiliates}
              canSetPassword={canSetPassword}
              others={organisations.map((o) => o.organisation).filter((o) => o.id !== organisation.id)}
              run={run}
              busy={busy}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function AddOrganisation({
  mode,
  run,
  busy,
  onDone,
}: {
  mode: "new" | "existing";
  run: Run;
  busy: boolean;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [kind, setKind] = useState<VerificationType>("BUSINESS");
  const username = bare(handle);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "new") {
      run(
        () =>
          api.createUser({
            username,
            displayName: name.trim(),
            bio: bio.trim() || undefined,
            verification: kind,
            manage: true,
          }),
        `@${username} is ready. To post as it, open Settings, Delegation.`,
        onDone,
      );
    } else {
      run(() => api.setVerification(username, kind), `@${username} is now an organisation.`, onDone);
    }
  };

  return (
    <form className="card mb-4 p-4 flex flex-col gap-3" onSubmit={submit}>
      <h3 className="text-[17px] font-bold">
        {mode === "new" ? "New organisation" : "Make an account an organisation"}
      </h3>
      {mode === "new" ? (
        <Field label="Name">
          <input
            className="x-field"
            value={name}
            maxLength={50}
            required
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
      ) : null}
      <Field label="Username">
        <input
          className="x-field"
          value={handle}
          maxLength={21}
          required
          autoFocus={mode === "existing"}
          autoCapitalize="none"
          onChange={(e) => setHandle(e.target.value)}
        />
      </Field>
      <Field label="Type">
        <select className="x-field" value={kind} onChange={(e) => setKind(e.target.value as VerificationType)}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      {mode === "new" ? (
        <Field label="Bio (optional)">
          <textarea
            className="x-field"
            rows={2}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </Field>
      ) : (
        <p className="text-[14px]" style={quiet}>
          Its picture becomes square and its badge changes to match.
        </p>
      )}
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn btn-outline" onClick={onDone}>
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={
            busy || !/^[a-zA-Z0-9_]{3,20}$/.test(username) || (mode === "new" && !name.trim())
          }
        >
          {mode === "new" ? "Create" : "Make organisation"}
        </button>
      </div>
    </form>
  );
}

function OrganisationCard({
  organisation,
  affiliates,
  canSetPassword,
  others,
  run,
  busy,
}: {
  organisation: ApiUser;
  affiliates: ApiUser[];
  canSetPassword: boolean;
  others: ApiUser[];
  run: Run;
  busy: boolean;
}) {
  const { can } = useSession();
  const [editing, setEditing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [handle, setHandle] = useState("");
  const org = organisation.username;

  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar
          shape={organisation.avatarShape}
          size={48}
          src={organisation.avatarUrl || "/assets/default-avatar.svg"}
        />
        <div className="min-w-0 flex-1">
          <div className="font-bold flex min-w-0">
            <NameWithBadges
              displayName={organisation.displayName}
              verification={organisation.effectiveVerification}
              affiliatedTo={organisation.affiliatedTo}
              nameHref={`/${org}`}
            />
          </div>
          <p className="text-[14px] truncate" style={quiet}>
            @{org} · {affiliates.length} {affiliates.length === 1 ? "affiliate" : "affiliates"}
            {organisation.status === "SUSPENDED" ? " · Suspended" : ""}
          </p>
        </div>
        {can(PERMISSIONS.MODERATION_MANAGE) ? (
          <button
            type="button"
            className="btn btn-outline"
            aria-expanded={editing}
            onClick={() => setEditing((e) => !e)}
          >
            {editing ? "Close" : "Edit"}
          </button>
        ) : null}
      </div>

      {editing ? (
        <EditOrganisation
          key={organisation.id}
          organisation={organisation}
          run={run}
          busy={busy}
          onDone={() => setEditing(false)}
        />
      ) : null}
      {editing && canSetPassword && can(PERMISSIONS.SYSTEM_MANAGE) ? (
        <PasswordForm username={org} run={run} busy={busy} />
      ) : null}

      <ul className="mt-3">
        {affiliates.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center gap-3 py-2 border-t" style={line}>
            <Avatar
              shape={member.avatarShape}
              size={32}
              src={member.avatarUrl || "/assets/default-avatar.svg"}
            />
            <div className="min-w-[120px] flex-1 leading-5">
              <span className="font-bold text-[15px] flex min-w-0">
                <NameWithBadges
                  displayName={member.displayName}
                  verification={member.effectiveVerification}
                  nameHref={`/${member.username}`}
                />
              </span>
              <span className="block truncate text-[14px]" style={quiet}>
                @{member.username}
                {member.status === "SUSPENDED" ? " · Suspended" : ""}
              </span>
            </div>
            {others.length ? (
              <select
                className="rounded-full border bg-transparent px-3 h-9 text-[14px] max-w-[160px]"
                style={{ borderColor: "var(--color-border-strong)", background: "var(--color-bg)" }}
                aria-label={`Move @${member.username} to another organisation`}
                value=""
                disabled={busy}
                onChange={(e) => {
                  const next = e.target.value;
                  run(
                    () => api.affiliate(next, member.username, true),
                    `@${member.username} moved from @${org} to @${next}.`,
                  );
                }}
              >
                <option value="">Move to…</option>
                {others.map((o) => (
                  <option key={o.id} value={o.username}>
                    @{o.username}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy}
              onClick={() =>
                run(
                  () => api.removeAffiliation(member.username),
                  `@${member.username} no longer belongs to @${org}.`,
                )
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <form
        className="flex gap-2 pt-3 border-t"
        style={line}
        onSubmit={(event) => {
          event.preventDefault();
          const username = bare(handle);
          run(() => api.affiliate(org, username), `@${username} now belongs to @${org}.`, () => setHandle(""));
        }}
      >
        <input
          className="flex-1 min-w-0 rounded-full border bg-transparent px-4 h-9 text-[15px]"
          style={{ borderColor: "var(--color-border-strong)" }}
          placeholder="@username"
          aria-label={`Username to add to @${org}`}
          autoCapitalize="none"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={busy || !bare(handle)}>
          Add
        </button>
      </form>

      {editing && can(PERMISSIONS.VERIFICATION_REVOKE) ? (
        <div className="mt-3 pt-3 border-t flex flex-wrap items-center gap-2" style={line}>
          {ending ? (
            <>
              <p className="flex-1 min-w-[200px] text-[14px]">
                @{org} loses its badge
                {affiliates.length
                  ? ` and its ${affiliates.length === 1 ? "affiliate is" : `${affiliates.length} affiliates are`} released`
                  : ""}
                . The account itself stays.
              </p>
              <button type="button" className="btn btn-outline" onClick={() => setEnding(false)}>
                Keep it
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ color: "var(--color-danger)" }}
                disabled={busy}
                onClick={() =>
                  run(() => api.setVerification(org, "NONE"), `@${org} is no longer an organisation.`)
                }
              >
                Yes, remove
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              style={{ color: "var(--color-danger)" }}
              onClick={() => setEnding(true)}
            >
              Remove organisation status
            </button>
          )}
        </div>
      ) : null}
      <p className="sr-only">
        <Link to={`/${org}/affiliates`}>See @{org}’s public affiliates page</Link>
      </p>
    </li>
  );
}

/** Lets the account be signed in to directly, as well as through its manager. */
function PasswordForm({ username, run, busy }: { username: string; run: Run; busy: boolean }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const differs = again.length > 0 && again !== password;

  return (
    <form
      className="mt-4 pt-4 border-t flex flex-col gap-3"
      style={line}
      onSubmit={(event) => {
        event.preventDefault();
        run(
          () => api.setManagedPassword(username, password),
          `Password set. You can now sign in as @${username}.`,
          () => {
            setPassword("");
            setAgain("");
          },
        );
      }}
    >
      <p className="text-[14px]" style={quiet}>
        Set a password to sign in as @{username} directly. Use at least 10 characters, and not one you
        use elsewhere.
      </p>
      <input type="text" className="hidden" autoComplete="username" value={username} readOnly />
      <Field label="New password">
        <input
          type="password"
          className="x-field"
          autoComplete="new-password"
          value={password}
          maxLength={200}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <Field label="New password again">
        <input
          type="password"
          className="x-field"
          autoComplete="new-password"
          value={again}
          maxLength={200}
          onChange={(e) => setAgain(e.target.value)}
        />
      </Field>
      {differs ? (
        <p className="text-[14px]" style={{ color: "var(--color-danger)" }}>
          The two passwords don’t match.
        </p>
      ) : null}
      <button
        type="submit"
        className="btn btn-outline self-end"
        disabled={busy || password.length < 10 || again !== password}
      >
        Set password
      </button>
    </form>
  );
}

function EditOrganisation({
  organisation,
  run,
  busy,
  onDone,
}: {
  organisation: ApiUser;
  run: Run;
  busy: boolean;
  onDone: () => void;
}) {
  const [name, setName] = useState(organisation.displayName);
  const [handle, setHandle] = useState(organisation.username);
  const [bio, setBio] = useState(organisation.bio ?? "");
  const [kind, setKind] = useState<VerificationType>(organisation.verification);
  const [picture, setPicture] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const username = bare(handle);

  const save = async () => {
    const current = organisation.username;
    const avatarUrl = picture ? (await api.uploadMedia(picture, "avatar")).url : undefined;
    await api.updateUser(current, {
      displayName: name.trim(),
      bio: bio.trim(),
      ...(avatarUrl ? { avatarUrl } : {}),
    });
    if (kind !== organisation.verification) await api.setVerification(current, kind);
    // Last, because everything above is addressed by the old one.
    if (username !== current) await api.setUsername(current, username);
  };

  return (
    <form
      className="mt-4 pt-4 border-t flex flex-col gap-3"
      style={line}
      onSubmit={(event) => {
        event.preventDefault();
        run(save, `Saved @${username}.`, onDone);
      }}
    >
      <Field label="Name">
        <input className="x-field" value={name} maxLength={50} required onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Username">
        <input
          className="x-field"
          value={handle}
          maxLength={21}
          required
          autoCapitalize="none"
          onChange={(e) => setHandle(e.target.value)}
        />
      </Field>
      <Field label="Type">
        <select className="x-field" value={kind} onChange={(e) => setKind(e.target.value as VerificationType)}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Bio">
        <textarea className="x-field" rows={2} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
      </Field>
      {problem ? (
        <p role="alert" className="text-[14px]" style={{ color: "var(--color-danger)" }}>
          {problem}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn btn-outline cursor-pointer">
          {picture ? "Picture chosen" : "Change picture"}
          <input
            type="file"
            className="sr-only"
            accept={PROFILE_IMAGE_ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const checked = validateProfileImage(file, "avatar");
              setProblem(checked.ok ? null : checked.error);
              if (checked.ok) setPicture(checked.file);
            }}
          />
        </label>
        <button
          type="submit"
          className="btn btn-primary ml-auto"
          disabled={busy || !name.trim() || !/^[a-zA-Z0-9_]{3,20}$/.test(username)}
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
