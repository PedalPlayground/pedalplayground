import { ArrowLeft, Copy, Flag, Heart, MessageSquare, Pencil, SquareArrowOutUpRight, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { create } from "zustand";
import { track, withTool } from "../lib/analytics";
import {
  addComment,
  COMMENT_MAX,
  deleteComment,
  fetchBoardPanel,
  fetchComments,
  markCommentsSeen,
  timeAgo,
  type BoardComment,
  type BoardPanelInfo,
} from "../lib/boardSocial";
import { PLAYGROUND_TYPES } from "../lib/cloud";
import { setGalleryLike } from "../lib/gallery";
import { galleryReturnUrl, userGalleryUrl } from "../lib/gallery";
import { moderationError, shortDate } from "../lib/moderation";
import { hasProfanity, PROFANITY_MESSAGE } from "../lib/profanity";
import { useAllowedNames } from "../lib/useAllowedNames";
import { useIsEditor } from "../lib/useIsEditor";
import { useMediaQuery } from "../lib/viewport";
import { useRestriction } from "../store/standing";
import { ReportDialog } from "./ReportDialog";
import { useAuth } from "../store/auth";
import { useBilling } from "../store/billing";
import { useCloud } from "../store/cloud";
import { usePlayground } from "../store/playground";
import { useUi } from "../store/ui";
import { RoleBadges, RoleBadgesSlot, nameLink } from "./RoleBadge";
import { tip } from "./Tooltip";
import { barDivider, barGhostButton, barPanel } from "./toolbarStyles";

const TYPE_LABELS = Object.fromEntries(PLAYGROUND_TYPES) as Record<string, string>;

interface PanelState {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Owner only: comments from others they haven't seen. */
  unseen: number;
  setUnseen: (n: number) => void;
  /** Comments on the board, shown on the header button; null when it has no comments section (not in the gallery). */
  count: number | null;
  /** Likes on the board, for the canvas's top-right bar; null when it isn't in the gallery. */
  likes: number | null;
  /** Whether you've liked it. */
  liked: boolean;
  /** Bumped when the board's settings change elsewhere (the Playground Settings dialog), so the panel reloads. */
  version: number;
  refresh: () => void;
}

const OPEN_KEY = "pp:boardPanel";
/** The column's width on larger screens (sm:w-[300px] below), plus its border. */
const COLUMN_WIDTH = 301;
const isWide = () => window.matchMedia("(min-width: 640px)").matches;

/** Larger screens remember whether the column was left open. Phones always start with the sheet closed. */
function rememberedOpen() {
  try {
    return isWide() && localStorage.getItem(OPEN_KEY) === "1";
  } catch {
    return false;
  }
}
function remember(open: boolean) {
  try {
    if (isWide()) localStorage.setItem(OPEN_KEY, open ? "1" : "0");
  } catch {
    /* private mode: just don't remember */
  }
}

export const useBoardPanel = create<PanelState>((set) => ({
  open: rememberedOpen(),
  setOpen: (open) => {
    remember(open);
    if (open) track("panel_open", { panel: "Board Details" });
    set({ open });
  },
  unseen: 0,
  setUnseen: (unseen) => set({ unseen }),
  count: null,
  likes: null,
  liked: false,
  version: 0,
  refresh: () => set((s) => ({ version: s.version + 1 })),
}));

/**
 * The board the panel is about: a shared board being viewed, or your own board once it's shared.
 * Private boards have no panel; their settings are in the Playground Settings dialog.
 */
function usePanelTarget(): { id: string | null; viewing: boolean } {
  const viewingId = useUi((u) => u.viewing?.id ?? null);
  const ownShared = useCloud((c) => (c.isPublic ? c.cloudId : null));
  const signedIn = useAuth((s) => !!s.user);
  if (viewingId) return { id: viewingId, viewing: true };
  return { id: signedIn ? ownShared : null, viewing: false };
}

const field =
  "w-full rounded-control bg-surface-hover text-sm outline-none placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-brand focus:ring-2 focus:ring-brand";

/** Header button next to the board name: opens the board panel. Shows the comment count, and new comments on your own board. */
export function BoardInfoButton() {
  const { id, viewing } = usePanelTarget();
  const { open, setOpen, unseen, count } = useBoardPanel();

  // Load the counts when the board changes, and for your own board when you come back to the tab.
  useEffect(() => {
    useBoardPanel.setState({ unseen: 0, count: null, likes: null, liked: false });
    if (!id) return;
    const check = () =>
      fetchBoardPanel(id).then(
        (p) =>
          useBoardPanel.setState({
            unseen: viewing ? 0 : (p?.new_comments ?? 0),
            count: p?.in_gallery ? p.comment_count : null,
            likes: p?.in_gallery ? p.like_count : null,
            liked: !!p?.liked,
          }),
        () => undefined,
      );
    void check();
    if (viewing) return;
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [id, viewing]);

  // Someone else's board keeps the column open on larger screens, so the button is only for phones there.
  if (!id) return null;
  const label = count === null ? "Board info" : `Board info and ${count} ${count === 1 ? "comment" : "comments"}${unseen ? `, ${unseen} new` : ""}`;
  return (
    <button
      type="button"
      onClick={() => setOpen(!open)}
      aria-label={label}
      aria-pressed={open}
      {...tip(count === null ? "Board Info" : "Info & Comments", { side: "bottom" })}
      className={`press relative flex h-7 shrink-0 items-center gap-1 rounded-control ${viewing ? "sm:hidden" : ""} px-1.5 text-[13px] font-semibold tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand ${open ? "bg-brand/10 text-brand" : "text-icon-solo hover:bg-soft hover:text-ink"}`}
    >
      <MessageSquare size={16} strokeWidth={2.25} />
      {!!count && <span>{count}</span>}
      {unseen > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-brand ring-2 ring-canvas" />}
    </button>
  );
}

/**
 * The canvas's top-right bar (tablets and up): likes and comments once the board is in the gallery, then Share on your
 * own board. Comments open the board panel, like the comments button beside the board name does on phones. The counts
 * come from `BoardInfoButton`, which the board label always mounts.
 */
export function BoardActions({ onShare, onSignIn }: { onShare: () => void; onSignIn: () => void }) {
  const { id, viewing } = usePanelTarget();
  const { open, setOpen, unseen, count, likes, liked, refresh } = useBoardPanel();
  const user = useAuth((s) => s.user);
  const restriction = useRestriction();
  const own = !viewing;

  const like = async () => {
    if (!id || likes === null) return;
    if (!user) return onSignIn();
    if (restriction.restricted) return window.alert(moderationError("account_restricted", restriction.until));
    const next = !liked;
    useBoardPanel.setState({ liked: next, likes: Math.max(0, likes + (next ? 1 : -1)) });
    try {
      const n = await setGalleryLike(id, next, useUi.getState().viewing?.slug ?? useCloud.getState().slug ?? undefined);
      useBoardPanel.setState({ likes: n });
    } catch {
      useBoardPanel.setState({ liked, likes });
    }
    // The open panel shows the count too.
    refresh();
  };

  const parts: ReactNode[] = [];
  if (id && likes !== null) {
    const label = `${likes} ${likes === 1 ? "like" : "likes"}`;
    parts.push(
      <button
        key="like"
        type="button"
        onClick={() => void like()}
        disabled={own}
        aria-pressed={own ? undefined : liked}
        aria-label={own ? label : `${liked ? "Unlike" : "Like"}, ${label}`}
        {...tip(own ? "Likes" : liked ? "Unlike" : "Like", { side: "bottom" })}
        className={`${barGhostButton} tabular-nums disabled:cursor-default disabled:hover:bg-transparent ${liked ? "!text-danger" : ""}`}
      >
        <Heart size={16} fill={liked ? "currentColor" : "none"} />
        {likes}
      </button>,
    );
  }
  if (id) {
    const label = count === null ? "Board info" : `Board info and ${count} ${count === 1 ? "comment" : "comments"}${unseen ? `, ${unseen} new` : ""}`;
    parts.push(
      <button
        key="comments"
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={label}
        aria-pressed={open}
        {...tip(count === null ? "Board Info" : "Info & Comments", { side: "bottom" })}
        className={`${barGhostButton} relative tabular-nums ${open ? "bg-brand/10 !text-brand hover:bg-brand/15" : ""}`}
      >
        <MessageSquare size={16} />
        {count !== null && count}
        {unseen > 0 && <span aria-hidden className="absolute right-1 top-0.5 size-2 rounded-full bg-brand ring-2 ring-surface" />}
      </button>,
    );
  }
  if (own) {
    parts.push(
      <button key="share" type="button" onClick={withTool("share", "canvas", onShare)} className={barGhostButton}>
        <SquareArrowOutUpRight size={15} />
        Share
      </button>,
    );
  }
  if (!parts.length) return null;
  return (
    <div className={`flex items-center gap-0.5 ${barPanel}`}>
      {parts.flatMap((p, i) => (i ? [<span key={`d${i}`} className={barDivider} />, p] : [p]))}
    </div>
  );
}

/**
 * How a shared or gallery board reads: a summary (owner, type, description, likes) and its comments.
 * The same view for your own shared board, plus an Edit button for the Playground Settings dialog.
 * A column left of the canvas on larger screens, a sheet on phones.
 */
export function BoardPanel({ onSignIn, onEdit }: { onSignIn: () => void; onEdit: () => void }) {
  const { id, viewing } = usePanelTarget();
  const { open: wantOpen, setOpen, setUnseen, version } = useBoardPanel();
  const wide = useMediaQuery("(min-width: 640px)");
  /** Someone else's board always has the column on larger screens: it's how a shared board reads. */
  const pinned = viewing && wide;
  const open = (wantOpen || pinned) && !!id;
  const user = useAuth((s) => s.user);
  const boardName = usePlayground((s) => s.name);
  /** Known from the shared board itself, so the title is whole before the panel's data arrives. */
  const viewingOwner = useUi((u) => (u.viewing ? u.viewing.ownerName : null));
  const [info, setInfo] = useState<BoardPanelInfo | null | undefined>();
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!id) return setInfo(null);
    setFailed(false);
    try {
      const p = await fetchBoardPanel(id);
      setInfo(p);
      useBoardPanel.setState({ count: p?.in_gallery ? p.comment_count : null, likes: p?.in_gallery ? p.like_count : null, liked: !!p?.liked });
      setComments(p && (p.comments_open || (p.is_owner && p.in_gallery)) ? await fetchComments(id) : []);
    } catch {
      setFailed(true);
    }
  }, [id]);

  useEffect(() => {
    setInfo(undefined);
    setComments([]);
    if (open) void load();
  }, [open, load]);
  // Signing in or out (or the session settling on page load) refreshes in place, without blanking the panel.
  const firstUser = useRef(true);
  useEffect(() => {
    if (firstUser.current) {
      firstUser.current = false;
      return;
    }
    if (open) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  useEffect(() => {
    if (open && version) void load();
    // Only when the dialog saved something.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // The owner reading their comments clears the new-comment count.
  useEffect(() => {
    if (!open || viewing || !id || !info?.is_owner || !info.new_comments) return;
    setUnseen(0);
    void markCommentsSeen(id);
  }, [open, viewing, id, info, setUnseen]);

  useEffect(() => {
    if (!open || pinned) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !(e.target as HTMLElement).closest?.("input,textarea,select,[role=dialog]") && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pinned, setOpen]);
  // The column changes the canvas's width. A shared board is framed again to fit; your own board keeps its zoom
  // and shifts by half the column, so whatever was in the middle stays in the middle.
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      if (!viewing) return;
    }
    if (!isWide()) return;
    if (viewing) {
      const t = setTimeout(() => usePlayground.getState().fitToContent(), 0);
      return () => clearTimeout(t);
    }
    const { view, setView } = usePlayground.getState();
    setView({ x: view.x + (open ? -COLUMN_WIDTH / 2 : COLUMN_WIDTH / 2) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // A viewed board is framed to fit once its gear has loaded and the column is in place, on any screen.
  const viewingId = useUi((u) => u.viewing?.id ?? null);
  const hasItems = usePlayground((s) => s.items.length > 0);
  useEffect(() => {
    if (!viewingId || !hasItems) return;
    const t = setTimeout(() => usePlayground.getState().fitToContent(), 50);
    return () => clearTimeout(t);
  }, [viewingId, hasItems, pinned]);

  if (!open || !id) return null;

  const own = !viewing;

  return (
    <aside
      aria-label="Board info and comments"
      data-clarity-mask="True"
      className="max-sm:animate-enter fixed inset-x-0 bottom-0 z-40 flex max-h-[85dvh] flex-col rounded-t-panel bg-surface shadow-modal sm:static sm:z-auto sm:max-h-none sm:w-[300px] sm:shrink-0 sm:rounded-none sm:border-r sm:border-chrome-line sm:shadow-none"
    >
      {viewing && <BackToGallery />}
      <div className={`flex items-start gap-1 px-4 ${own ? "border-b border-line pb-3 pt-3.5" : "pt-1"}`}>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg/6 tracking-[-0.01em]">
            <span className="font-bold">{own ? boardName : (info?.name ?? boardName)}</span>
            {(info?.username ?? viewingOwner) && (
              <span className="text-base text-ink-muted">
                {" "}
                by{" "}
                <a href={userGalleryUrl((info?.username ?? viewingOwner)!)} {...tip("Their boards in the Gallery")} className={`hover:text-ink ${nameLink}`}>
                  {info?.username ?? viewingOwner}
                </a>
                <RoleBadgesSlot username={info?.username ?? viewingOwner} className="ml-1.5 inline-flex -translate-y-px align-middle" />
              </span>
            )}
          </h2>
          {info?.playground_type && <p className="mt-0.5 text-[13px] text-ink-muted">{TYPE_LABELS[info.playground_type]}</p>}
        </div>
        {own && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="Playground Settings"
            {...tip("Playground Settings", { side: "bottom" })}
            className="grid size-8 shrink-0 place-items-center rounded-control text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Pencil size={15} />
          </button>
        )}
        {!pinned && (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-control text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
        >
          <X size={16} />
        </button>
        )}
      </div>

      {failed ? (
        <p className="p-4 text-sm text-ink-muted">
          This didn't load.{" "}
          <button type="button" className="font-semibold text-brand" onClick={() => void load()}>
            Try again
          </button>
        </p>
      ) : info === undefined ? (
        <Loading />
      ) : info === null ? (
        <p className="p-4 text-sm text-ink-muted">This board isn't shared anymore.</p>
      ) : (
        <Social id={id} info={info} setInfo={setInfo} comments={comments} setComments={setComments} reload={load} onSignIn={onSignIn} onEdit={onEdit} own={own} />
      )}
    </aside>
  );
}

function Loading() {
  return (
    <div className="space-y-2 p-4" aria-hidden>
      <div className="h-3 w-full animate-pulse rounded-inner bg-surface-hover" />
      <div className="h-3 w-2/3 animate-pulse rounded-inner bg-surface-hover" />
    </div>
  );
}

/**
 * The engagement bar, like a social post's: like (with its count), comments (jumps to the comment box) and,
 * on someone else's board, Create a Copy. Your own board shows its counts.
 */
function Engagement({
  id,
  info,
  setInfo,
  own,
  showComments,
  onSignIn,
}: {
  id: string;
  info: BoardPanelInfo;
  setInfo: (i: BoardPanelInfo) => void;
  own: boolean;
  showComments: boolean;
  onSignIn: () => void;
}) {
  const user = useAuth((s) => s.user);
  const { billingEnabled, entitlements } = useBilling();
  const restriction = useRestriction();
  const [reporting, setReporting] = useState(false);
  const canCopy = !!user && (!billingEnabled || entitlements?.plan === "pro");
  const like = async () => {
    if (!user) return onSignIn();
    if (restriction.restricted) return window.alert(moderationError("account_restricted", restriction.until));
    const liked = !info.liked;
    const show = (i: BoardPanelInfo) => {
      setInfo(i);
      useBoardPanel.setState({ likes: i.like_count, liked: i.liked });
    };
    show({ ...info, liked, like_count: Math.max(0, info.like_count + (liked ? 1 : -1)) });
    try {
      show({ ...info, liked, like_count: await setGalleryLike(id, liked, useUi.getState().viewing?.slug ?? useCloud.getState().slug ?? undefined) });
    } catch {
      show(info);
    }
  };
  const copy = () => {
    if (!user) onSignIn();
    else if (!canCopy) useUi.getState().openUpgrade("copy");
    else useCloud.getState().copyShared();
  };
  const toComments = () => {
    if (!user && info.comments_open) return onSignIn();
    const box = document.getElementById("board-comment");
    if (box) box.focus();
    else document.getElementById("board-comments")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  if (!info.in_gallery && own) return null;
  const btn =
    "press -mx-1.5 flex h-9 items-center gap-1.5 rounded-control px-1.5 text-sm tabular-nums text-ink-muted outline-none transition-colors hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand disabled:pointer-events-none";
  const likes = `${info.like_count} ${info.like_count === 1 ? "like" : "likes"}`;
  return (
    <div className="mt-3 flex items-center gap-6 border-y border-line py-1">
      {info.in_gallery && (
        <button
          type="button"
          onClick={() => void like()}
          disabled={own}
          aria-pressed={own ? undefined : info.liked}
          aria-label={own ? likes : `${info.liked ? "Unlike" : "Like"}, ${likes}`}
          {...(own ? {} : tip(info.liked ? "Unlike" : "Like", { side: "bottom" }))}
          className={`${btn} ${info.liked ? "!text-danger" : ""}`}
        >
          <Heart size={20} strokeWidth={1.75} fill={info.liked ? "currentColor" : "none"} />
          {info.like_count}
        </button>
      )}
      {showComments && (
        <button type="button" onClick={toComments} aria-label={`${info.comment_count} comments`} {...tip("Comment", { side: "bottom" })} className={btn}>
          <MessageSquare size={20} strokeWidth={1.75} />
          {info.comment_count}
        </button>
      )}
      {!own && (
        <button type="button" onClick={copy} aria-label="Create a Copy" {...tip(canCopy || !user ? "Create a Copy" : "Create a Copy (Supporter Perk)", { side: "bottom" })} className={`${btn} ml-auto`}>
          <Copy size={20} strokeWidth={1.75} />
        </button>
      )}
      {!own && (
        <button type="button" onClick={() => (user ? setReporting(true) : onSignIn())} aria-label="Report Board" {...tip("Report Board", { side: "bottom" })} className={btn}>
          <Flag size={18} strokeWidth={1.75} />
        </button>
      )}
      {reporting && <ReportDialog kind="board" target={id} what={info.name} onClose={() => setReporting(false)} />}
    </div>
  );
}

/** The board's description, the engagement bar (like, comment, copy) and comments. */
function Social({
  id,
  info,
  setInfo,
  comments,
  setComments,
  reload,
  onSignIn,
  onEdit,
  own,
}: {
  id: string;
  info: BoardPanelInfo;
  setInfo: (i: BoardPanelInfo) => void;
  comments: BoardComment[];
  setComments: (c: BoardComment[]) => void;
  reload: () => Promise<void>;
  onSignIn: () => void;
  onEdit: () => void;
  own: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const user = useAuth((s) => s.user);
  const editor = useIsEditor();
  const [reporting, setReporting] = useState<BoardComment | null>(null);


  const remove = async (c: BoardComment) => {
    if (!window.confirm("Delete this comment?")) return;
    try {
      await deleteComment(c.id);
      setComments(comments.filter((x) => x.id !== c.id));
    } catch {
      window.alert("That comment couldn't be deleted.");
    }
  };

  const showComments = info.comments_open || (own && info.in_gallery);
  // From an Explore card's Comments button (#comments): go straight to them, once.
  useEffect(() => {
    if (window.location.hash !== "#comments" || !showComments) return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    requestAnimationFrame(() => document.getElementById("board-comments")?.scrollIntoView({ block: "start" }));
  }, [showComments, comments.length]);

  return (
    <>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3">
        {info.description ? (
          <p className="whitespace-pre-wrap break-words text-sm">{info.description}</p>
        ) : (
          own && (
            <button type="button" onClick={onEdit} className="text-sm text-ink-muted hover:text-ink">
              Add a description…
            </button>
          )
        )}
        <Engagement id={id} info={info} setInfo={setInfo} own={own} showComments={showComments} onSignIn={onSignIn} />
        {own && !info.in_gallery && (
          <p className="mt-4 border-t border-line pt-4 text-[13px] text-ink-muted">
            Shared by link. Add it to the Public Gallery (
            <button type="button" onClick={onEdit} className="font-semibold text-brand">
              Playground Settings
            </button>
            ) for likes and comments.
          </p>
        )}

        {reporting && (
          <ReportDialog kind="comment" target={reporting.id} what={`${reporting.username ? `${reporting.username}: ` : ""}${reporting.body}`} onClose={() => setReporting(null)} />
        )}
        {showComments && (
          <section id="board-comments" className="mt-4" aria-label="Comments">
            <h3 className="text-sm font-semibold">
              Comments <span className="font-normal text-ink-muted">{comments.length || ""}</span>
            </h3>
            {own && info.comments_off && <p className="mb-2 text-xs text-ink-muted">Comments are off. Only you can see these.</p>}
            {comments.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">{own ? "No comments yet." : "No comments yet. Say something nice."}</p>
            ) : (
              <ul className="mt-2 space-y-3">
                {comments.map((c) => (
                  <li key={c.id} className="group/comment">
                    <div className="flex items-center gap-2 text-xs">
                      {c.username ? (
                        <a href={userGalleryUrl(c.username)} {...tip("Their boards in the Gallery")} className={`font-semibold ${nameLink}`}>
                          {c.username}
                        </a>
                      ) : (
                        <span className="font-semibold">Member</span>
                      )}
                      <RoleBadges username={c.username} builder={(own && c.mine) || (!!c.username && c.username === info.username)} />
                      <span className="text-ink-muted" title={new Date(c.created_at).toLocaleString()}>
                        {timeAgo(c.created_at)}
                      </span>
                      <span className="ml-auto flex items-center gap-0.5 opacity-0 focus-within:opacity-100 group-hover/comment:opacity-100 [@media(hover:none)]:opacity-100">
                        {editor && !c.mine && c.username && (
                          <a
                            href={`/editor/#moderation?user=${encodeURIComponent(c.username)}`}
                            target="_blank"
                            rel="noreferrer"
                            {...tip("Flag User")}
                            className="rounded-control px-1.5 py-0.5 text-[11px] font-semibold text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            Flag User
                          </a>
                        )}
                        {!c.mine && (
                          <button
                            type="button"
                            onClick={() => (user ? setReporting(c) : onSignIn())}
                            aria-label="Report comment"
                            {...tip("Report")}
                            className="grid size-6 place-items-center rounded-control text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            <Flag size={13} />
                          </button>
                        )}
                        {c.can_delete && (
                          <button
                            type="button"
                            onClick={() => void remove(c)}
                            aria-label="Delete comment"
                            {...tip("Delete")}
                            className="grid size-6 place-items-center rounded-control text-ink-muted outline-none hover:bg-danger/10 hover:text-danger focus-visible:ring-2 focus-visible:ring-brand"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{c.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      {info.comments_open && (
        <Composer
          id={id}
          onSignIn={onSignIn}
          onPosted={async () => {
            await reload();
            requestAnimationFrame(() => list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }));
          }}
        />
      )}
    </>
  );
}

/** Top of someone else's board: back to the gallery where you left it (filters and scroll), or to the gallery when you came by link. */
function BackToGallery() {
  const back = galleryReturnUrl();
  return (
    <a
      href="/gallery/"
      className="mx-2.5 mt-2 flex h-8 w-fit items-center gap-1.5 rounded-control px-1.5 text-[13px] font-semibold text-ink-muted outline-none hover:bg-surface-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-brand"
    >
      <ArrowLeft size={14} strokeWidth={2.25} />
      {back ? "Back to Gallery" : "Browse the Gallery"}
    </a>
  );
}

function Composer({ id, onSignIn, onPosted }: { id: string; onSignIn: () => void; onPosted: () => Promise<void> }) {
  const user = useAuth((s) => s.user);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restriction = useRestriction();
  const allowed = useAllowedNames();

  if (user && restriction.restricted)
    return (
      <p className="border-t border-line px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-sm text-ink-muted sm:pb-3">
        {restriction.until ? `Your account is in a timeout. You can comment again on ${shortDate(restriction.until)}.` : "This account can't comment."}
      </p>
    );

  if (!user)
    return (
      <div className="border-t border-line px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
        <button type="button" onClick={onSignIn} className="btn-primary h-9 w-full rounded-control text-sm">
          Sign in to comment
        </button>
      </div>
    );

  const post = async () => {
    if (!text.trim() || posting) return;
    if (hasProfanity(text, allowed)) return setError(PROFANITY_MESSAGE);
    setPosting(true);
    setError(null);
    try {
      await addComment(id, text);
      setText("");
      await onPosted();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPosting(false);
    }
  };

  return (
    <form
      className="border-t border-line px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        void post();
      }}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, COMMENT_MAX))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void post();
        }}
        id="board-comment"
        rows={2}
        placeholder="Add a comment"
        aria-label="Add a comment"
        className={`block resize-none px-3 py-2 ${field}`}
      />
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      <div className="mt-1.5 flex items-center justify-between">
        <span className="text-[11px] text-ink-muted">{text.length > COMMENT_MAX - 100 ? `${COMMENT_MAX - text.length} left` : ""}</span>
        <button type="submit" disabled={!text.trim() || posting} className="btn-primary h-8 rounded-control px-3 text-[13px] disabled:opacity-50">
          Post
        </button>
      </div>
    </form>
  );
}
