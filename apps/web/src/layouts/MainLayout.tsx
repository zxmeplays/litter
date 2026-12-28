import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PERMISSIONS } from "@litter/shared";
import { api } from "../api";
import { ComposeIcon, MoreIcon } from "../icons";
import {
  NavArticle,
  NavBell,
  NavBookmark,
  NavChat,
  NavFollow,
  NavHome,
  NavMore,
  NavPeople,
  NavProfile,
  NavSearch,
} from "../icons/nav";
import { useSession } from "../hooks/useSession";
import { MobileTopBar, MobileDrawer, MobileBottomNav } from "../components/MobileNav";
import { NewPostModal } from "../components/NewPostModal";
import { Avatar, NameWithBadges } from "../components/Verification";
import { RightColumn } from "./RightColumn";

const ITEM =
  "flex items-center gap-3 w-full px-4 py-3 text-left text-[15px] font-bold hover:bg-[var(--color-row-hover)]";

/** Closes on an outside press or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function Menu({ children }: { children: ReactNode }) {
  return (
    <div
      role="menu"
      className="absolute left-0 bottom-full mb-2 w-[300px] max-h-[70vh] overflow-y-auto rounded-2xl z-50 py-2 animate-pop-in"
      style={{ background: "var(--color-bg)", boxShadow: "var(--shadow-menu)" }}
    >
      {children}
    </div>
  );
}

export function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span
      className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold flex items-center justify-center"
      style={{ background: "var(--color-primary)", color: "#fff" }}
      aria-label={`${n} unread`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function MainLayout() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [composing, setComposing] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  const closeAccount = useCallback(() => setAccountOpen(false), []);
  const closeComposer = useCallback(() => setComposing(false), []);
  const moreRef = useDismiss(moreOpen, closeMore);
  const accountRef = useDismiss(accountOpen, closeAccount);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { accounts, active, logout, isAuthenticated, can, switchTo } = useSession();
  // Driven by the caller's own permissions, which only ever describe them —
  // the public user object must not say who the administrators are.
  const canAdminister = can(PERMISSIONS.SETTINGS_VIEW) || can(PERMISSIONS.VERIFICATION_GRANT);

  // One count each, polled while the tab is open, so the badges are current
  // without loading what they count.
  const { data: unread } = useQuery({
    queryKey: ["unread-notifications"],
    queryFn: api.unreadNotifications,
    enabled: isAuthenticated,
    refetchInterval: 60_000,
    retry: false,
  });
  const { data: unreadChat } = useQuery({
    queryKey: ["unread-messages"],
    queryFn: api.unreadMessages,
    enabled: isAuthenticated,
    refetchInterval: 60_000,
    retry: false,
  });

  const profile = active ? `/${active.username}` : "/login";
  const navItems = [
    { to: "/home", label: "Home", icon: NavHome },
    { to: "/explore", label: "Explore", icon: NavSearch },
    { to: "/notifications", label: "Notifications", icon: NavBell, badge: unread?.count },
    { to: "/follow", label: "Follow", icon: NavFollow },
    { to: "/messages", label: "Chat", icon: NavChat, badge: unreadChat?.count },
    { to: "/communities", label: "Communities", icon: NavPeople },
    { to: "/history", label: "History", icon: NavBookmark },
    { to: "/articles", label: "Articles", icon: NavArticle },
    { to: profile, label: "Profile", icon: NavProfile },
  ];
  const isHere = (to: string) =>
    to !== "/login" && (pathname === to || (to !== profile && pathname.startsWith(`${to}/`)));

  return (
    <div className="min-h-screen flex justify-center">
      <div className="hidden md:flex w-[88px] xl:w-[275px] shrink-0 px-2 sticky top-0 h-screen flex-col items-center xl:items-stretch z-30">
        <Link to="/home" className="rail-logo" aria-label="Litter home">
          <img src="/assets/logo.svg" alt="" className="w-[30px] h-[30px]" />
        </Link>

        <nav aria-label="Main" className="flex flex-col items-center xl:items-start">
          {navItems.map(({ to, label, icon: Icon, badge }) => {
            const here = isHere(to);
            return (
              <Link
                key={label}
                to={to}
                className={`nav-item ${here ? "font-bold" : ""}`}
                aria-current={here ? "page" : undefined}
                aria-label={label}
                title={label}
              >
                <span className="relative shrink-0">
                  <Icon filled={here} className="w-[26px] h-[26px]" />
                  <CountBadge n={badge ?? 0} />
                </span>
                <span className="hidden xl:inline pr-4">{label}</span>
              </Link>
            );
          })}

          <div className="relative" ref={moreRef}>
            <button
              type="button"
              className="nav-item"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-label="More"
              title="More"
              onClick={() => setMoreOpen((o) => !o)}
            >
              <NavMore className="w-[26px] h-[26px] shrink-0" />
              <span className="hidden xl:inline pr-4">More</span>
            </button>
            {moreOpen ? (
              <Menu>
                {[
                  { to: "/settings", label: "Settings and privacy" },
                  { to: "/settings/appearance", label: "Appearance" },
                  { to: "/notes", label: "Community Notes" },
                  ...(active ? [{ to: "/settings/affiliates", label: "Affiliates" }] : []),
                  ...(active ? [{ to: `/${active.username}/stats`, label: "Your statistics" }] : []),
                  ...(canAdminister ? [{ to: "/admin", label: "Admin panel" }] : []),
                  ...(can(PERMISSIONS.VERIFICATION_GRANT)
                    ? [{ to: "/admin/verification", label: "Verification" }]
                    : []),
                ].map(({ to, label }) => (
                  <Link key={to} role="menuitem" to={to} className={ITEM} onClick={closeMore}>
                    {label}
                  </Link>
                ))}
              </Menu>
            ) : null}
          </div>
        </nav>

        <button
          type="button"
          className="btn btn-primary mt-3 w-[50px] h-[50px] xl:w-[90%] xl:min-h-[52px] !p-0 text-[17px] shrink-0"
          aria-label="Post"
          onClick={() => (active ? setComposing(true) : navigate("/login"))}
        >
          <span className="hidden xl:inline">Post</span>
          <ComposeIcon className="w-6 h-6 xl:hidden" />
        </button>

        <div className="relative mt-auto mb-3 w-full flex justify-center" ref={accountRef}>
          {active ? (
            <button
              type="button"
              className="account-chip"
              onClick={() => setAccountOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              aria-label={`Account menu for @${active.username}`}
            >
              <Avatar
                shape={active.avatarShape}
                size={40}
                src={active.avatarUrl || "/assets/default-avatar.svg"}
              />
              <span className="hidden xl:block min-w-0 flex-1 text-left text-[15px] leading-5">
                <span className="flex font-bold min-w-0">
                  <NameWithBadges
                    displayName={active.displayName}
                    verification={active.effectiveVerification}
                    isProtected={active.isProtected}
                  />
                </span>
                <span className="block truncate" style={{ color: "var(--color-text-secondary)" }}>
                  @{active.username}
                </span>
              </span>
              <MoreIcon className="hidden xl:block w-[18px] h-[18px] shrink-0" />
            </button>
          ) : (
            <Link to="/login" className="btn btn-outline w-full xl:w-[90%] !px-2">
              Sign in
            </Link>
          )}
          {accountOpen && active ? (
            <Menu>
              {accounts.map((a) => (
                <button
                  key={a.userId}
                  type="button"
                  role="menuitem"
                  className={ITEM}
                  onClick={async () => {
                    closeAccount();
                    if (active.id === a.userId) return navigate(`/${a.username}`);
                    try {
                      await switchTo(a.userId);
                      navigate("/home");
                    } catch {
                      navigate(`/login?u=${encodeURIComponent(a.username)}`);
                    }
                  }}
                >
                  <img
                    src={a.avatarUrl || "/assets/default-avatar.svg"}
                    alt=""
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{a.displayName}</span>
                    <span
                      className="block truncate font-normal"
                      style={{ color: "var(--color-text-secondary)" }}
                    >
                      @{a.username}
                    </span>
                  </span>
                  {active.id === a.userId ? (
                    <span aria-label="Active" style={{ color: "var(--color-success)" }}>
                      ✓
                    </span>
                  ) : null}
                </button>
              ))}
              <Link role="menuitem" to="/login" className={ITEM} onClick={closeAccount}>
                Add an existing account
              </Link>
              <button
                type="button"
                role="menuitem"
                className={ITEM}
                onClick={async () => {
                  closeAccount();
                  await logout();
                  navigate("/login");
                }}
              >
                Log out @{active.username}
              </button>
            </Menu>
          ) : null}
        </div>
      </div>

      <main
        className="flex-1 min-w-0 w-full max-w-[600px] md:border-x md:!pb-0"
        style={{
          borderColor: "var(--color-border)",
          // Clear the fixed bottom bar plus the home-indicator area. The bar
          // is phone-only, so this is undone from md upward by md:!pb-0.
          paddingBottom: "calc(60px + env(safe-area-inset-bottom))",
        }}
      >
        <MobileTopBar onOpenDrawer={() => setDrawerOpen(true)} />
        <Outlet />
      </main>

      <RightColumn />

      {active && !pathname.startsWith("/messages") ? (
        <Link to="/messages" className="chat-fab" aria-label="Open chat" title="Chat">
          <span className="relative">
            <NavChat className="w-[26px] h-[26px]" />
            <CountBadge n={unreadChat?.count ?? 0} />
          </span>
        </Link>
      ) : null}

      <NewPostModal open={composing} onClose={closeComposer} />
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <MobileBottomNav />
    </div>
  );
}
