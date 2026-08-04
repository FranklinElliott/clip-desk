import { createServerFn } from "@tanstack/react-start";
import type { ClipItem } from "./clips";

type TokenCache = { token: string; expiresAt: number; key: string };
let tokenCache: TokenCache | null = null;

type Creds = { clientId: string; clientSecret: string };

async function getAppToken(clientId: string, clientSecret: string): Promise<string> {
  const key = `${clientId}:${clientSecret.slice(0, 6)}`;
  if (tokenCache && tokenCache.key === key && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token;
  }
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Twitch token failed (${res.status}): ${t.slice(0, 180)}`);
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
    key,
  };
  return data.access_token;
}

async function helix(
  path: string,
  clientId: string,
  token: string,
  query: Record<string, string | undefined>,
) {
  const url = new URL(`https://api.twitch.tv/helix${path}`);
  for (const [k, v] of Object.entries(query)) {
    if (v != null && v !== "") url.searchParams.set(k, v);
  }
  const res = await fetch(url, {
    headers: {
      "Client-Id": clientId,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Twitch API ${path} (${res.status}): ${t.slice(0, 200)}`);
  }
  return res.json();
}

type ClipRaw = {
  id: string;
  url: string;
  embed_url: string;
  title: string;
  broadcaster_name: string;
  broadcaster_id: string;
  creator_name: string;
  game_id: string;
  view_count: number;
  duration: number;
  created_at: string;
  thumbnail_url: string;
};

function mapClip(c: ClipRaw, gameNames: Record<string, string> = {}): ClipItem {
  return {
    id: c.id,
    url: c.url,
    embedUrl: c.embed_url,
    title: c.title || "Untitled clip",
    broadcasterName: c.broadcaster_name,
    broadcasterId: c.broadcaster_id,
    creatorName: c.creator_name,
    gameId: c.game_id,
    gameName: gameNames[c.game_id],
    viewCount: c.view_count,
    duration: c.duration,
    createdAt: c.created_at,
    thumbnailUrl:
      c.thumbnail_url?.replace("%{width}", "480").replace("%{height}", "272") ?? "",
  };
}

export const fetchChannelClips = createServerFn({ method: "POST" })
  .validator(
    (data: Creds & { channelLogin: string; first?: number; startedAt?: string; endedAt?: string }) =>
      data,
  )
  .handler(async ({ data }): Promise<{ clips: ClipItem[]; broadcasterId: string }> => {
    const { clientId, clientSecret, channelLogin, first = 24 } = data;
    if (!clientId?.trim() || !clientSecret?.trim()) {
      throw new Error("Client ID and secret are required");
    }
    const token = await getAppToken(clientId.trim(), clientSecret.trim());

    const users = await helix("/users", clientId, token, {
      login: channelLogin.replace(/^@/, "").toLowerCase(),
    });
    const user = users?.data?.[0];
    if (!user) throw new Error(`Channel not found: ${channelLogin}`);

    const clipsRes = await helix("/clips", clientId, token, {
      broadcaster_id: user.id,
      first: String(first),
      started_at: data.startedAt,
      ended_at: data.endedAt,
    });

    const gameIds = [
      ...new Set(
        (clipsRes.data as Array<{ game_id?: string }>)
          .map((c) => c.game_id)
          .filter(Boolean) as string[],
      ),
    ].slice(0, 20);

    const gameNames: Record<string, string> = {};
    if (gameIds.length) {
      const gUrl = new URL("https://api.twitch.tv/helix/games");
      for (const id of gameIds) gUrl.searchParams.append("id", id);
      const gRes = await fetch(gUrl, {
        headers: {
          "Client-Id": clientId,
          Authorization: `Bearer ${token}`,
        },
      });
      if (gRes.ok) {
        const gJson = (await gRes.json()) as {
          data: Array<{ id: string; name: string }>;
        };
        for (const g of gJson.data ?? []) gameNames[g.id] = g.name;
      }
    }

    const clips: ClipItem[] = ((clipsRes.data ?? []) as ClipRaw[]).map((c) =>
      mapClip(c, gameNames),
    );

    return { clips, broadcasterId: user.id };
  });

export const fetchGameClips = createServerFn({ method: "POST" })
  .validator((data: Creds & { gameId: string; first?: number }) => data)
  .handler(async ({ data }): Promise<{ clips: ClipItem[] }> => {
    const token = await getAppToken(data.clientId.trim(), data.clientSecret.trim());
    const clipsRes = await helix("/clips", data.clientId, token, {
      game_id: data.gameId,
      first: String(data.first ?? 24),
    });
    const clips: ClipItem[] = ((clipsRes.data ?? []) as ClipRaw[]).map((c) => mapClip(c));
    return { clips };
  });
