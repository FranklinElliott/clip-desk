import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Clip Desk — Twitch clips to viral posts" },
      {
        name: "description",
        content:
          "Find Twitch clips, score scroll-stop potential, draft X/TikTok/Shorts/Reels captions, and queue posts for your clipping channel.",
      },
      { name: "theme-color", content: "#0a0a0b" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  component: RootDocument,
});

function RootDocument() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh antialiased">
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
