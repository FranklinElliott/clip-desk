import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clapperboard,
  Copy,
  ExternalLink,
  Flame,
  Heart,
  ListPlus,
  Loader2,
  RefreshCw,
  Scissors,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Twitter,
  Check,
  Play,
  X,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  DEMO_CLIPS,
  type ClipItem,
  type DeskSettings,
  type HookStyle,
  type Platform,
  type QueueItem,
  buildCaption,
  editTips,
  formatDuration,
  formatViews,
  loadDeskState,
  relativeTime,
  saveDeskState,
  scoreLabel,
  suggestHooks,
  viralScore,
  DEFAULT_SETTINGS,
} from "@/lib/clips";
import { fetchChannelClips } from "@/lib/twitch";

type SortKey = "viral" | "views" | "newest" | "shortest";
type Mode = "demo" | "live";

const HOOK_STYLES: { id: HookStyle; label: string }[] = [
  { id: "shock", label: "Shock" },
  { id: "curiosity", label: "Curiosity" },
  { id: "clutch", label: "Clutch" },
  { id: "fail", label: "Fail" },
  { id: "reaction", label: "Reaction" },
  { id: "challenge", label: "Challenge" },
];

const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "x", label: "X" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "Shorts" },
  { id: "instagram", label: "Reels" },
];

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function Thumb({ clip }: { clip: ClipItem }) {
  const [broken, setBroken] = useState(!clip.thumbnailUrl);
  if (broken) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-3 to-bg">
        <Play className="h-8 w-8 text-subtle" />
        <span className="max-w-[90%] truncate px-2 text-center text-[11px] text-subtle">
          {clip.gameName || clip.broadcasterName}
        </span>
      </div>
    );
  }
  return (
    <img
      src={clip.thumbnailUrl}
      alt=""
      className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100"
      loading="lazy"
      onError={() => setBroken(true)}
    />
  );
}

export function ClipDesk() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<DeskSettings>(DEFAULT_SETTINGS);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("demo");
  const [channel, setChannel] = useState("creeationally");
  const [clips, setClips] = useState<ClipItem[]>(DEMO_CLIPS);
  const [selectedId, setSelectedId] = useState<string | null>(DEMO_CLIPS[0]?.id ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<SortKey>("viral");
  const [query, setQuery] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [hookStyle, setHookStyle] = useState<HookStyle>("shock");
  const [platform, setPlatform] = useState<Platform>("x");
  const [hook, setHook] = useState("");
  const [caption, setCaption] = useState("");
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(100);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const s = loadDeskState();
    setSettings(s.settings);
    setQueue(s.queue);
    setFavorites(s.favorites);
    if (s.settings.defaultChannel) setChannel(s.settings.defaultChannel);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDeskState({ settings, queue, favorites });
  }, [hydrated, settings, queue, favorites]);

  const selected = useMemo(
    () => clips.find((c) => c.id === selectedId) ?? null,
    [clips, selectedId],
  );

  const sorted = useMemo(() => {
    let list = [...clips];
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.gameName?.toLowerCase().includes(q) ||
          c.creatorName.toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => {
      if (sort === "views") return b.viewCount - a.viewCount;
      if (sort === "newest")
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === "shortest") return a.duration - b.duration;
      return viralScore(b) - viralScore(a);
    });
    return list;
  }, [clips, sort, query]);

  const rebuildCaption = useCallback(
    (clip: ClipItem, h: string, p: Platform) => {
      setCaption(
        buildCaption({
          clip,
          platform: p,
          hook: h,
          settings,
          includeLink: p === "x" || p === "instagram",
        }),
      );
    },
    [settings],
  );

  useEffect(() => {
    if (!selected) return;
    const hooks = suggestHooks(selected, hookStyle);
    const h = hooks[0] ?? selected.title;
    setHook(h);
    setTrimStart(0);
    setTrimEnd(100);
    rebuildCaption(selected, h, platform);
  }, [selected?.id, hookStyle, platform, rebuildCaption]);

  async function loadLive() {
    if (!settings.clientId || !settings.clientSecret) {
      setError("Add Twitch Client ID + Secret in Settings for live mode.");
      setShowSettings(true);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetchChannelClips({
        data: {
          clientId: settings.clientId.trim(),
          clientSecret: settings.clientSecret.trim(),
          channelLogin: channel.trim(),
          first: 30,
        },
      });
      setClips(res.clips);
      setMode("live");
      setSelectedId(res.clips[0]?.id ?? null);
      if (!res.clips.length) setError("No clips found for this channel.");
      toast.success(`Loaded ${res.clips.length} clips from ${channel}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load clips";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  function loadDemo() {
    setMode("demo");
    setClips(DEMO_CLIPS);
    setSelectedId(DEMO_CLIPS[0]?.id ?? null);
    setError("");
    toast.message("Demo clips loaded");
  }

  function pickHook(h: string) {
    setHook(h);
    if (selected) rebuildCaption(selected, h, platform);
  }

  async function copyText(text: string, label = "Copied") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(label);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      toast.error("Could not copy — select and copy manually");
    }
  }

  function addToQueue() {
    if (!selected) return;
    const item: QueueItem = {
      clip: selected,
      hook,
      caption,
      platform,
      notes: `Trim ${trimStart}%–${trimEnd}% · ${scoreLabel(viralScore(selected))} score`,
      trimStart,
      trimEnd,
      addedAt: Date.now(),
    };
    setQueue((q) => [item, ...q.filter((x) => x.clip.id !== selected.id)]);
    toast.success("Added to post queue");
  }

  function toggleFavorite(id: string) {
    setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  }

  const tips = selected ? editTips(selected) : [];

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <Toaster theme="dark" position="top-center" richColors />
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2">
              <Clapperboard className="h-4 w-4 text-fg" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                Clip Desk
              </h1>
              <p className="truncate text-xs text-muted">
                Find peaks · draft posts · ship shorts
              </p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span
              className={cn(
                "hidden rounded-full border px-2.5 py-1 text-xs font-medium sm:inline-flex",
                mode === "demo" ? "border-border text-muted" : "border-border-strong text-fg",
              )}
            >
              {mode === "demo" ? "Demo mode" : "Live Twitch"}
            </span>
            <button
              type="button"
              onClick={() => setShowQueue(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-fg transition hover:bg-surface-2"
            >
              <ListPlus className="h-4 w-4" />
              <span className="hidden sm:inline">Queue</span>
              {queue.length > 0 && (
                <span className="tabular rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-fg">
                  {queue.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-fg transition hover:bg-surface-2"
              aria-label="Settings"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1400px] gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[1fr_380px] lg:gap-6 lg:py-6">
        <section className="min-w-0 space-y-4">
          <div className="animate-fade-up rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block min-w-0 flex-1">
                <span className="mb-1.5 block text-xs font-medium text-muted">
                  Channel login
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
                  <input
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void loadLive();
                    }}
                    placeholder="creeationally"
                    className="h-11 w-full rounded-xl border border-border bg-bg pl-10 pr-3 text-sm text-fg outline-none placeholder:text-subtle focus:border-border-strong"
                  />
                </div>
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void loadLive()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-fg transition active:scale-[0.98] disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Load clips
                </button>
                <button
                  type="button"
                  onClick={loadDemo}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-4 text-sm font-medium text-fg transition hover:bg-surface-3"
                >
                  Demo
                </button>
              </div>
            </div>
            {error && (
              <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative max-w-md flex-1">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter title, game, creator…"
                  className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-sm text-fg outline-none placeholder:text-subtle focus:border-border-strong"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["viral", "Viral score"],
                    ["views", "Views"],
                    ["newest", "Newest"],
                    ["shortest", "Shortest"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSort(k)}
                    className={cn(
                      "h-9 rounded-lg px-3 text-xs font-medium transition",
                      sort === k
                        ? "bg-primary text-primary-fg"
                        : "border border-border bg-bg text-muted hover:text-fg",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {sorted.map((clip, i) => {
              const score = viralScore(clip);
              const active = clip.id === selectedId;
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={() => setSelectedId(clip.id)}
                  className={cn(
                    "animate-fade-up group overflow-hidden rounded-2xl border text-left transition",
                    active
                      ? "border-border-strong bg-surface-2 ring-1 ring-border-strong"
                      : "border-border bg-surface hover:border-border-strong hover:bg-surface-2",
                    i < 3 && `stagger-${i + 1}`,
                  )}
                >
                  <div className="relative aspect-video bg-surface-3">
                    <Thumb clip={clip} />
                    <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
                      <span className="rounded-md bg-bg/85 px-1.5 py-0.5 text-[11px] font-medium tabular text-fg backdrop-blur-sm">
                        {formatDuration(clip.duration)}
                      </span>
                      <span className="rounded-md bg-bg/85 px-1.5 py-0.5 text-[11px] font-medium tabular text-fg backdrop-blur-sm">
                        {formatViews(clip.viewCount)} views
                      </span>
                    </div>
                    <div
                      className={cn(
                        "absolute right-2 top-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm",
                        score >= 70 ? "bg-fg text-bg" : "bg-bg/85 text-fg",
                      )}
                    >
                      <Flame className="h-3 w-3" />
                      {score}
                    </div>
                  </div>
                  <div className="space-y-1.5 p-3">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-fg">
                      {clip.title}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="truncate">
                        {clip.gameName || "Game"} · {relativeTime(clip.createdAt)}
                      </span>
                      <span className="shrink-0 text-subtle">{scoreLabel(score)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {!sorted.length && (
            <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
              <p className="text-sm font-medium text-fg">No clips match</p>
              <p className="mt-1 text-sm text-muted">
                Try another channel, clear the filter, or load demo data.
              </p>
            </div>
          )}
        </section>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-[4.5rem] lg:self-start">
          {selected ? (
            <>
              <div className="animate-fade-up rounded-2xl border border-border bg-surface p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-subtle">
                      Selected
                    </p>
                    <h2 className="mt-0.5 text-base font-semibold leading-snug text-fg">
                      {selected.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selected.id)}
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition",
                      favorites.includes(selected.id)
                        ? "border-border-strong bg-surface-2 text-fg"
                        : "border-border text-muted hover:text-fg",
                    )}
                    aria-label="Favorite"
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={favorites.includes(selected.id) ? "currentColor" : "none"}
                    />
                  </button>
                </div>

                <div className="mb-3 flex flex-wrap gap-2 text-xs text-muted">
                  <span className="rounded-md border border-border bg-bg px-2 py-1 tabular">
                    {formatDuration(selected.duration)}
                  </span>
                  <span className="rounded-md border border-border bg-bg px-2 py-1 tabular">
                    {formatViews(selected.viewCount)} views
                  </span>
                  <span className="rounded-md border border-border bg-bg px-2 py-1">
                    Score {viralScore(selected)} · {scoreLabel(viralScore(selected))}
                  </span>
                </div>

                <div className="mb-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Scissors className="h-3.5 w-3.5" />
                      Suggested trim window
                    </span>
                    <span className="tabular">
                      {trimStart}% – {trimEnd}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-xs text-subtle">
                      Start
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={trimStart}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setTrimStart(v);
                          if (v >= trimEnd) setTrimEnd(Math.min(100, v + 10));
                        }}
                        className="mt-1 w-full accent-zinc-200"
                      />
                    </label>
                    <label className="text-xs text-subtle">
                      End
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={trimEnd}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setTrimEnd(v);
                          if (v <= trimStart) setTrimStart(Math.max(0, v - 10));
                        }}
                        className="mt-1 w-full accent-zinc-200"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={selected.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-bg px-3 text-sm font-medium text-fg transition hover:bg-surface-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open clip
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyText(selected.url, "Clip URL copied")}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-bg px-3 text-sm font-medium text-fg transition hover:bg-surface-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy URL
                  </button>
                </div>
              </div>

              <div className="animate-fade-up stagger-1 rounded-2xl border border-border bg-surface p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-muted" />
                  <h3 className="text-sm font-semibold text-fg">Viral draft</h3>
                </div>

                <p className="mb-2 text-xs font-medium text-muted">Hook style</p>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {HOOK_STYLES.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHookStyle(h.id)}
                      className={cn(
                        "h-8 rounded-lg px-2.5 text-xs font-medium transition",
                        hookStyle === h.id
                          ? "bg-primary text-primary-fg"
                          : "border border-border bg-bg text-muted hover:text-fg",
                      )}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>

                <p className="mb-2 text-xs font-medium text-muted">Suggested hooks</p>
                <div className="mb-3 space-y-1.5">
                  {suggestHooks(selected, hookStyle).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => pickHook(h)}
                      className={cn(
                        "w-full rounded-lg border px-3 py-2 text-left text-sm transition",
                        hook === h
                          ? "border-border-strong bg-surface-2 text-fg"
                          : "border-border bg-bg text-muted hover:text-fg",
                      )}
                    >
                      {h}
                    </button>
                  ))}
                </div>

                <label className="mb-3 block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">
                    Custom hook
                  </span>
                  <input
                    value={hook}
                    onChange={(e) => {
                      setHook(e.target.value);
                      rebuildCaption(selected, e.target.value, platform);
                    }}
                    className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-sm text-fg outline-none focus:border-border-strong"
                  />
                </label>

                <p className="mb-2 text-xs font-medium text-muted">Platform</p>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPlatform(p.id);
                        rebuildCaption(selected, hook, p.id);
                      }}
                      className={cn(
                        "h-8 rounded-lg px-2.5 text-xs font-medium transition",
                        platform === p.id
                          ? "bg-primary text-primary-fg"
                          : "border border-border bg-bg text-muted hover:text-fg",
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <label className="mb-3 block">
                  <span className="mb-1.5 block text-xs font-medium text-muted">
                    Caption draft
                  </span>
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    rows={7}
                    className="w-full resize-y rounded-xl border border-border bg-bg px-3 py-2 font-mono text-xs leading-relaxed text-fg outline-none focus:border-border-strong"
                  />
                  <span className="mt-1 block text-right text-[11px] tabular text-subtle">
                    {caption.length}
                    {platform === "x" ? " / 280" : " chars"}
                  </span>
                </label>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        caption,
                        platform === "x" ? "X post copied" : "Caption copied",
                      )
                    }
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-fg transition active:scale-[0.98]"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    Copy caption
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={addToQueue}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-sm font-medium text-fg transition hover:bg-surface-3"
                    >
                      <ListPlus className="h-4 w-4" />
                      Queue
                    </button>
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(caption)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-sm font-medium text-fg transition hover:bg-surface-3"
                    >
                      <Twitter className="h-4 w-4" />
                      Open X
                    </a>
                  </div>
                </div>
              </div>

              <div className="animate-fade-up stagger-2 rounded-2xl border border-border bg-surface p-4">
                <h3 className="mb-2 text-sm font-semibold text-fg">Make it scroll-proof</h3>
                <ul className="space-y-2">
                  {tips.map((t) => (
                    <li key={t} className="flex gap-2 text-sm leading-snug text-muted">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-border-strong" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-surface px-5 py-12 text-center text-sm text-muted">
              Select a clip to draft posts
            </div>
          )}
        </aside>
      </main>

      {showSettings && (
        <Modal title="Settings" onClose={() => setShowSettings(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Create an app at{" "}
              <a
                className="text-fg underline decoration-border-strong underline-offset-2"
                href="https://dev.twitch.tv/console/apps"
                target="_blank"
                rel="noreferrer"
              >
                Twitch Developer Console
              </a>
              . Client secret stays in your browser and is only sent to this app's
              server when loading clips — never commit secrets.
            </p>
            <Field
              label="Twitch Client ID"
              value={settings.clientId}
              onChange={(v) => setSettings((s) => ({ ...s, clientId: v }))}
              placeholder="Your client id"
            />
            <Field
              label="Twitch Client Secret"
              value={settings.clientSecret}
              onChange={(v) => setSettings((s) => ({ ...s, clientSecret: v }))}
              placeholder="Your client secret"
              type="password"
            />
            <Field
              label="Default channel"
              value={settings.defaultChannel}
              onChange={(v) => setSettings((s) => ({ ...s, defaultChannel: v }))}
            />
            <Field
              label="Twitch handle (for captions)"
              value={settings.channelHandle}
              onChange={(v) => setSettings((s) => ({ ...s, channelHandle: v }))}
            />
            <Field
              label="X handle"
              value={settings.xHandle}
              onChange={(v) => setSettings((s) => ({ ...s, xHandle: v }))}
            />
            <Field
              label="Hashtag pack"
              value={settings.hashtagPack}
              onChange={(v) => setSettings((s) => ({ ...s, hashtagPack: v }))}
            />
            <button
              type="button"
              onClick={() => {
                setShowSettings(false);
                toast.success("Settings saved");
              }}
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-fg"
            >
              Done
            </button>
          </div>
        </Modal>
      )}

      {showQueue && (
        <Modal title={`Post queue (${queue.length})`} onClose={() => setShowQueue(false)}>
          {queue.length === 0 ? (
            <p className="text-sm text-muted">
              Queue is empty. Draft a caption and hit Queue on a clip.
            </p>
          ) : (
            <ul className="clip-scroll max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {queue.map((item) => (
                <li
                  key={`${item.clip.id}-${item.addedAt}`}
                  className="rounded-xl border border-border bg-bg p-3"
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-fg">{item.clip.title}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setQueue((q) =>
                          q.filter(
                            (x) =>
                              !(x.clip.id === item.clip.id && x.addedAt === item.addedAt),
                          ),
                        )
                      }
                      className="text-muted hover:text-danger"
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mb-2 text-xs text-muted">
                    {item.platform.toUpperCase()} · {item.notes}
                  </p>
                  <p className="mb-2 whitespace-pre-wrap font-mono text-xs text-subtle">
                    {item.caption.slice(0, 160)}
                    {item.caption.length > 160 ? "…" : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copyText(item.caption, "Queue caption copied")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-fg"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      <footer className="border-t border-border py-6 text-center text-xs text-subtle">
        Clip Desk · pick the peak · caption for mute · post while it's hot
      </footer>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-bg/70 p-0 sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-border bg-surface p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm text-fg outline-none focus:border-border-strong"
      />
    </label>
  );
}
