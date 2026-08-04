# Clip Desk

**Find Twitch peaks. Draft viral captions. Ship shorts.**

[![GitHub](https://img.shields.io/badge/repo-clip--desk-181717?logo=github)](https://github.com/FranklinElliott/clip-desk)

Default streamer: **Lacy** (`lacy` on Twitch).

Clip Desk is a streamer / clipping-channel workbench: browse clips, score scroll-stop potential, generate platform-ready captions (X, TikTok, YouTube Shorts, Instagram Reels), mark trim windows, and queue posts.

## Live demo (static / GitHub Pages)

After Pages is enabled on the `docs/` folder:

**https://franklinelliott.github.io/clip-desk/**

Demo mode works instantly. Live Helix loading needs the full app deployed (Vercel) with server functions.

## Features

| Area | What you get |
|------|----------------|
| **Clip browser** | Demo catalog or live channel clips via Twitch Helix |
| **Viral score** | Length + views + title energy + freshness |
| **Hook studio** | Shock / curiosity / clutch / fail / reaction / challenge |
| **Multi-platform drafts** | X (280-aware), TikTok, Shorts, Reels |
| **Trim window** | Start/end % for peak-only edits |
| **Post queue** | Save drafts locally |
| **Settings** | Handles + hashtags in `localStorage` |

## Quick start

```bash
npm install
npm run dev
```

Open the app → **Demo** for sample clips, or **Settings** → Twitch Client ID + Secret → **Load clips**.

```bash
npm run build
npm run typecheck
```

## Twitch API (live mode)

1. [Twitch Developer Console](https://dev.twitch.tv/console/apps) → register app  
2. Copy Client ID + create Client Secret  
3. Paste into Clip Desk **Settings**  
4. Enter channel login → **Load clips**

Secrets stay in the browser and are only sent to *this* app’s server when fetching — never commit them.

## Stack

React 19 · TypeScript · TanStack Start · Tailwind v4 · Twitch Helix (server proxy)

## License

MIT
