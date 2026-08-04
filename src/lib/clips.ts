export type ClipItem = {
  id: string;
  url: string;
  embedUrl: string;
  title: string;
  broadcasterName: string;
  broadcasterId: string;
  creatorName: string;
  gameId: string;
  gameName?: string;
  viewCount: number;
  duration: number;
  createdAt: string;
  thumbnailUrl: string;
};

export type Platform = "x" | "tiktok" | "youtube" | "instagram";

export type HookStyle =
  | "shock"
  | "curiosity"
  | "challenge"
  | "reaction"
  | "clutch"
  | "fail";

export type QueueItem = {
  clip: ClipItem;
  hook: string;
  caption: string;
  platform: Platform;
  notes: string;
  trimStart: number;
  trimEnd: number;
  addedAt: number;
};

const STORAGE_KEY = "clip-desk-v1";

export type DeskSettings = {
  clientId: string;
  clientSecret: string;
  defaultChannel: string;
  xHandle: string;
  channelHandle: string;
  hashtagPack: string;
};

export type DeskState = {
  settings: DeskSettings;
  queue: QueueItem[];
  favorites: string[];
};

export const DEFAULT_SETTINGS: DeskSettings = {
  clientId: "",
  clientSecret: "",
  defaultChannel: "creeationally",
  xHandle: "dies_nox",
  channelHandle: "creeationally",
  hashtagPack: "#Twitch #Gaming #Clips #Streamer",
};

export function loadDeskState(): DeskState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { settings: DEFAULT_SETTINGS, queue: [], favorites: [] };
    const parsed = JSON.parse(raw) as Partial<DeskState>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    };
  } catch {
    return { settings: DEFAULT_SETTINGS, queue: [], favorites: [] };
  }
}

export function saveDeskState(state: DeskState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore quota */
  }
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 14) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Rough “scroll-stop” score from length + views + title energy */
export function viralScore(clip: ClipItem): number {
  const len = clip.duration;
  const lengthScore =
    len >= 7 && len <= 28 ? 35 : len > 28 && len <= 45 ? 25 : len < 7 ? 10 : 12;
  const views = clip.viewCount;
  const viewScore = Math.min(40, Math.log10(Math.max(views, 1) + 1) * 12);
  const title = clip.title.toLowerCase();
  const energyWords = [
    "clutch",
    "insane",
    "wtf",
    "fail",
    "win",
    "rage",
    "almost",
    "perfect",
    "crazy",
    "no way",
    "1v",
    "ace",
    "come back",
    "comeback",
  ];
  const energy = energyWords.some((w) => title.includes(w)) ? 20 : 8;
  const fresh =
    Date.now() - new Date(clip.createdAt).getTime() < 48 * 3_600_000 ? 5 : 0;
  return Math.round(Math.min(99, lengthScore + viewScore + energy + fresh));
}

export function scoreLabel(score: number): string {
  if (score >= 80) return "Hot";
  if (score >= 65) return "Strong";
  if (score >= 50) return "Solid";
  if (score >= 35) return "OK";
  return "Raw";
}

const HOOKS: Record<HookStyle, (c: ClipItem) => string[]> = {
  shock: (c) => [
    `This ${c.duration < 20 ? "clip" : "moment"} should not be legal`,
    `Nobody was ready for this`,
    `I rewound this 4 times`,
  ],
  curiosity: (c) => [
    `Watch the last ${Math.min(5, Math.max(2, Math.round(c.duration * 0.2)))} seconds`,
    `You will not guess how this ends`,
    `The setup is quiet. The ending is not.`,
  ],
  challenge: () => [
    `Try not to scream`,
    `Rate this play 1–10`,
    `Would you take this fight?`,
  ],
  reaction: (c) => [
    `${c.broadcasterName}'s face says everything`,
    `Chat broke for a reason`,
    `The reaction is the content`,
  ],
  clutch: () => [
    `Clutch or kick?`,
    `One life. One chance.`,
    `This is why we watch live`,
  ],
  fail: () => [
    `The confidence was unmatched`,
    `Almost legendary… almost`,
    `Peak gaming right here`,
  ],
};

export function suggestHooks(clip: ClipItem, style: HookStyle = "shock"): string[] {
  return HOOKS[style](clip);
}

export function buildCaption(opts: {
  clip: ClipItem;
  platform: Platform;
  hook: string;
  settings: DeskSettings;
  includeLink?: boolean;
}): string {
  const { clip, platform, hook, settings, includeLink = true } = opts;
  const tags = settings.hashtagPack.trim();
  const streamer = settings.channelHandle || clip.broadcasterName;
  const link = includeLink ? `\n\n${clip.url}` : "";

  if (platform === "x") {
    const base = `${hook}\n\n${clip.title}\n\n@${streamer.replace(/^@/, "")}${link}\n${tags}`;
    return base.slice(0, 280);
  }

  if (platform === "tiktok") {
    return `${hook}\n\n${clip.title}\n\nFull stream: twitch.tv/${streamer.replace(/^@/, "")}\n\n${tags} #FYP #GamingClips #TwitchClips`;
  }

  if (platform === "youtube") {
    return `${hook} | ${clip.title}\n\nClipped from ${clip.broadcasterName}'s stream.\nWatch live: https://twitch.tv/${streamer.replace(/^@/, "")}\n\n${tags}\n\n#Shorts #Twitch #Gaming`;
  }

  // instagram
  return `${hook}\n\n${clip.title}\n\nFrom @${streamer.replace(/^@/, "")} on Twitch${link}\n\n${tags} #Reels #Gaming #Clips`;
}

export function editTips(clip: ClipItem): string[] {
  const tips: string[] = [];
  if (clip.duration > 35) {
    tips.push("Trim to the peak 12–25s — cut setup, end on the punchline.");
  } else if (clip.duration < 8) {
    tips.push("Short is good — burn a bold hook on-screen in the first second.");
  } else {
    tips.push("Length is in the sweet zone. Keep the first 1–2s high-energy.");
  }
  tips.push("Add burned-in captions — most people watch muted.");
  tips.push("Export 9:16 for TikTok / Reels / Shorts; keep action centered.");
  if (clip.viewCount < 50) {
    tips.push("Low views now is fine — post while the stream energy is fresh.");
  }
  tips.push("One idea per clip. If there are two jokes, make two posts.");
  return tips;
}

/** Demo catalog so the app is usable without Twitch credentials */
export const DEMO_CLIPS: ClipItem[] = [
  {
    id: "demo-clutch-01",
    url: "https://clips.twitch.tv/demo-clutch-01",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-clutch-01&parent=localhost",
    title: "1v3 clutch with 3 HP left — chat lost it",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "Creeationally",
    gameId: "0",
    gameName: "Call of Duty",
    viewCount: 12840,
    duration: 18.4,
    createdAt: new Date(Date.now() - 5 * 3_600_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
  {
    id: "demo-fail-02",
    url: "https://clips.twitch.tv/demo-fail-02",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-fail-02&parent=localhost",
    title: "Perfect setup… and then THIS happens",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "mod_clip",
    gameId: "0",
    gameName: "Black Ops",
    viewCount: 9201,
    duration: 12.1,
    createdAt: new Date(Date.now() - 22 * 3_600_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
  {
    id: "demo-rage-03",
    url: "https://clips.twitch.tv/demo-rage-03",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-rage-03&parent=localhost",
    title: "The most confident push of the night",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "viewer42",
    gameId: "0",
    gameName: "Warzone",
    viewCount: 5402,
    duration: 24.8,
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
  {
    id: "demo-funny-04",
    url: "https://clips.twitch.tv/demo-funny-04",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-funny-04&parent=localhost",
    title: "When the plan meets reality",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "Creeationally",
    gameId: "0",
    gameName: "Variety",
    viewCount: 21003,
    duration: 15.0,
    createdAt: new Date(Date.now() - 8 * 3_600_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
  {
    id: "demo-ace-05",
    url: "https://clips.twitch.tv/demo-ace-05",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-ace-05&parent=localhost",
    title: "Insane ace — no audio needed",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "clip_bot",
    gameId: "0",
    gameName: "FPS",
    viewCount: 3310,
    duration: 29.2,
    createdAt: new Date(Date.now() - 30 * 3_600_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
  {
    id: "demo-long-06",
    url: "https://clips.twitch.tv/demo-long-06",
    embedUrl: "https://clips.twitch.tv/embed?clip=demo-long-06&parent=localhost",
    title: "Full fight — needs a hard trim for Shorts",
    broadcasterName: "Creeationally",
    broadcasterId: "demo",
    creatorName: "editor",
    gameId: "0",
    gameName: "Battle Royale",
    viewCount: 890,
    duration: 52.0,
    createdAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
    thumbnailUrl:
      "https://static-cdn.jtvnw.net/ttv-static/404_preview-480x272.jpg",
  },
];
