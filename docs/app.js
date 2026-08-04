(function () {
  "use strict";
  var STORE = "clip-desk-pages-v2";
  var DEFAULT_CHANNEL = "lacy";
  var DEFAULT_HANDLE = "Lacy";

  var DEMO = [
    { id: "d1", url: "https://www.twitch.tv/lacy", title: "1v3 clutch with 3 HP left - chat lost it", broadcasterName: "Lacy", creatorName: "Lacy", gameName: "Call of Duty", viewCount: 12840, duration: 18.4, createdAt: new Date(Date.now() - 5 * 3600e3).toISOString() },
    { id: "d2", url: "https://www.twitch.tv/lacy", title: "Perfect setup... and then THIS happens", broadcasterName: "Lacy", creatorName: "mod_clip", gameName: "Black Ops", viewCount: 9201, duration: 12.1, createdAt: new Date(Date.now() - 22 * 3600e3).toISOString() },
    { id: "d3", url: "https://www.twitch.tv/lacy", title: "The most confident push of the night", broadcasterName: "Lacy", creatorName: "viewer42", gameName: "Warzone", viewCount: 5402, duration: 24.8, createdAt: new Date(Date.now() - 2 * 86400e3).toISOString() },
    { id: "d4", url: "https://www.twitch.tv/lacy", title: "When the plan meets reality", broadcasterName: "Lacy", creatorName: "Lacy", gameName: "Variety", viewCount: 21003, duration: 15.0, createdAt: new Date(Date.now() - 8 * 3600e3).toISOString() },
    { id: "d5", url: "https://www.twitch.tv/lacy", title: "Insane ace - no audio needed", broadcasterName: "Lacy", creatorName: "clip_bot", gameName: "FPS", viewCount: 3310, duration: 29.2, createdAt: new Date(Date.now() - 30 * 3600e3).toISOString() },
    { id: "d6", url: "https://www.twitch.tv/lacy", title: "Full fight - needs a hard trim for Shorts", broadcasterName: "Lacy", creatorName: "editor", gameName: "Battle Royale", viewCount: 890, duration: 52.0, createdAt: new Date(Date.now() - 4 * 86400e3).toISOString() }
  ];

  var HOOKS = {
    shock: function () { return ["This moment should not be legal", "Nobody was ready for this", "I rewound this 4 times"]; },
    curiosity: function () { return ["Watch the last few seconds", "You will not guess how this ends", "The setup is quiet. The ending is not."]; },
    clutch: function () { return ["Clutch or kick?", "One life. One chance.", "This is why we watch live"]; },
    fail: function () { return ["The confidence was unmatched", "Almost legendary... almost", "Peak gaming right here"]; },
    reaction: function (c) { return [c.broadcasterName + "'s face says everything", "Chat broke for a reason", "The reaction is the content"]; },
    challenge: function () { return ["Try not to scream", "Rate this play 1-10", "Would you take this fight?"]; }
  };

  var state = {
    settings: {
      defaultChannel: DEFAULT_CHANNEL,
      channelHandle: DEFAULT_HANDLE,
      xHandle: "Lacy",
      hashtagPack: "#Twitch #Gaming #Clips #Streamer #Lacy"
    },
    queue: [],
    favorites: [],
    clips: DEMO.slice(),
    selectedId: DEMO[0].id,
    sort: "viral",
    filter: "",
    hookStyle: "shock",
    platform: "x",
    hook: "",
    caption: "",
    trimStart: 0,
    trimEnd: 100,
    mode: "demo"
  };

  try {
    var raw = JSON.parse(localStorage.getItem(STORE) || "null");
    if (raw) {
      state.settings = Object.assign({}, state.settings, raw.settings || {});
      state.queue = raw.queue || [];
      state.favorites = raw.favorites || [];
    }
  } catch (e) {}

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        settings: state.settings,
        queue: state.queue,
        favorites: state.favorites
      }));
    } catch (e) {}
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("show"); }, 1600);
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&" + "amp;")
      .replace(/</g, "&" + "lt;")
      .replace(/>/g, "&" + "gt;")
      .replace(/"/g, "&" + "quot;")
      .replace(/'/g, "&#39;");
  }

  function formatViews(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }
  function formatDuration(sec) {
    var s = Math.max(0, Math.round(sec));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function relativeTime(iso) {
    var h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600e3);
    if (h < 1) return "just now";
    if (h < 24) return h + "h ago";
    return Math.floor(h / 24) + "d ago";
  }
  function viralScore(c) {
    var len = c.duration;
    var lengthScore = len >= 7 && len <= 28 ? 35 : len > 28 && len <= 45 ? 25 : len < 7 ? 10 : 12;
    var viewScore = Math.min(40, Math.log10(Math.max(c.viewCount, 1) + 1) * 12);
    var t = c.title.toLowerCase();
    var words = ["clutch", "insane", "wtf", "fail", "win", "rage", "almost", "perfect", "crazy", "no way", "1v", "ace", "comeback"];
    var energy = words.some(function (w) { return t.indexOf(w) !== -1; }) ? 20 : 8;
    var fresh = Date.now() - new Date(c.createdAt).getTime() < 48 * 3600e3 ? 5 : 0;
    return Math.round(Math.min(99, lengthScore + viewScore + energy + fresh));
  }
  function scoreLabel(s) {
    if (s >= 80) return "Hot";
    if (s >= 65) return "Strong";
    if (s >= 50) return "Solid";
    if (s >= 35) return "OK";
    return "Raw";
  }
  function buildCaption(clip, platform, hook) {
    var tags = state.settings.hashtagPack;
    var streamer = state.settings.channelHandle || clip.broadcasterName;
    var link = "\n\n" + (clip.url || ("https://twitch.tv/" + String(streamer).toLowerCase()));
    var handle = String(streamer).replace(/^@/, "");
    if (platform === "x") {
      return (hook + "\n\n" + clip.title + "\n\n@" + handle + link + "\n" + tags).slice(0, 280);
    }
    if (platform === "tiktok") {
      return hook + "\n\n" + clip.title + "\n\nFull stream: twitch.tv/" + handle + "\n\n" + tags + " #FYP #GamingClips #TwitchClips";
    }
    if (platform === "youtube") {
      return hook + " | " + clip.title + "\n\nClipped from " + clip.broadcasterName + "'s stream.\nWatch live: https://twitch.tv/" + handle + "\n\n" + tags + "\n\n#Shorts #Twitch #Gaming";
    }
    return hook + "\n\n" + clip.title + "\n\nFrom @" + handle + " on Twitch" + link + "\n\n" + tags + " #Reels #Gaming #Clips";
  }
  function tips(clip) {
    var t = [];
    if (clip.duration > 35) t.push("Trim to the peak 12-25s - cut setup, end on the punchline.");
    else if (clip.duration < 8) t.push("Short is good - burn a bold hook on-screen in the first second.");
    else t.push("Length is in the sweet zone. Keep the first 1-2s high-energy.");
    t.push("Add burned-in captions - most people watch muted.");
    t.push("Export 9:16 for TikTok / Reels / Shorts; keep action centered.");
    t.push("One idea per clip. If there are two jokes, make two posts.");
    return t;
  }

  function selected() {
    return state.clips.find(function (c) { return c.id === state.selectedId; }) || null;
  }

  function sortedClips() {
    var list = state.clips.slice();
    var q = state.filter.trim().toLowerCase();
    if (q) {
      list = list.filter(function (c) {
        return c.title.toLowerCase().indexOf(q) !== -1 ||
          String(c.gameName || "").toLowerCase().indexOf(q) !== -1 ||
          String(c.creatorName || "").toLowerCase().indexOf(q) !== -1;
      });
    }
    list.sort(function (a, b) {
      if (state.sort === "views") return b.viewCount - a.viewCount;
      if (state.sort === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
      if (state.sort === "shortest") return a.duration - b.duration;
      return viralScore(b) - viralScore(a);
    });
    return list;
  }

  function reseedCaption() {
    var clip = selected();
    if (!clip) return;
    var hooks = HOOKS[state.hookStyle](clip);
    state.hook = hooks[0];
    state.caption = buildCaption(clip, state.platform, state.hook);
  }

  function copy(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast(label || "Copied");
      }).catch(function () {
        window.prompt("Copy:", text);
      });
    } else {
      window.prompt("Copy:", text);
    }
  }

  function renderGrid() {
    var list = sortedClips();
    var grid = document.getElementById("grid");
    var empty = document.getElementById("empty");
    empty.style.display = list.length ? "none" : "block";
    grid.innerHTML = list.map(function (c) {
      var score = viralScore(c);
      return '<button type="button" class="clip ' + (c.id === state.selectedId ? "active" : "") + '" data-id="' + esc(c.id) + '">' +
        '<div class="thumb">' +
          '<span style="color:var(--subtle);font-size:12px">' + esc(c.gameName || "Clip") + "</span>" +
          '<div class="meta">' +
            '<span class="badge">' + formatDuration(c.duration) + "</span>" +
            '<span class="badge">' + formatViews(c.viewCount) + " views</span>" +
          "</div>" +
          '<div class="score ' + (score >= 70 ? "hot" : "") + '">' + score + "</div>" +
        "</div>" +
        '<div class="clip-body">' +
          "<h3>" + esc(c.title) + "</h3>" +
          '<div class="sub"><span>' + esc(c.gameName || "Game") + " · " + relativeTime(c.createdAt) + "</span><span>" + scoreLabel(score) + "</span></div>" +
        "</div>" +
      "</button>";
    }).join("");
    Array.prototype.forEach.call(grid.querySelectorAll(".clip"), function (btn) {
      btn.onclick = function () {
        state.selectedId = btn.getAttribute("data-id");
        state.trimStart = 0;
        state.trimEnd = 100;
        reseedCaption();
        render();
      };
    });
  }

  function renderAside() {
    var clip = selected();
    var aside = document.getElementById("aside");
    if (!clip) {
      aside.innerHTML = '<div class="empty">Select a clip to draft posts</div>';
      return;
    }
    var score = viralScore(clip);
    var hooks = HOOKS[state.hookStyle](clip);
    var platforms = [["x", "X"], ["tiktok", "TikTok"], ["youtube", "Shorts"], ["instagram", "Reels"]];
    var styles = [["shock", "Shock"], ["curiosity", "Curiosity"], ["clutch", "Clutch"], ["fail", "Fail"], ["reaction", "Reaction"], ["challenge", "Challenge"]];
    var fav = state.favorites.indexOf(clip.id) !== -1;

    aside.innerHTML =
      '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:start">' +
          "<div>" +
            '<div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--subtle);font-weight:600">Selected</div>' +
            '<h2 style="margin:4px 0 0;font-size:16px;line-height:1.3">' + esc(clip.title) + "</h2>" +
          "</div>" +
          '<button type="button" class="btn btn-icon" id="btnFav">' + (fav ? "Yes" : "Fav") + "</button>" +
        "</div>" +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;font-size:12px;color:var(--muted)">' +
          '<span class="badge" style="position:static">' + formatDuration(clip.duration) + "</span>" +
          '<span class="badge" style="position:static">' + formatViews(clip.viewCount) + " views</span>" +
          '<span class="badge" style="position:static">Score ' + score + " · " + scoreLabel(score) + "</span>" +
        "</div>" +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Suggested trim ' + state.trimStart + "% - " + state.trimEnd + "%</div>" +
        '<div class="row">' +
          '<label class="field grow"><span>Start</span><input type="range" class="range" id="trimS" min="0" max="90" value="' + state.trimStart + '" /></label>' +
          '<label class="field grow"><span>End</span><input type="range" class="range" id="trimE" min="10" max="100" value="' + state.trimEnd + '" /></label>' +
        "</div>" +
        '<div class="row" style="margin-top:12px">' +
          '<a class="btn" href="' + esc(clip.url) + '" target="_blank" rel="noreferrer">Open clip</a>' +
          '<button type="button" class="btn" id="btnCopyUrl">Copy URL</button>' +
        "</div>" +
      "</div>" +
      '<div class="card">' +
        '<div style="font-weight:600;margin-bottom:10px">Viral draft</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Hook style</div>' +
        '<div class="row" style="margin-bottom:12px">' + styles.map(function (pair) {
          return '<button type="button" class="chip ' + (state.hookStyle === pair[0] ? "on" : "") + '" data-style="' + pair[0] + '">' + pair[1] + "</button>";
        }).join("") + "</div>" +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Suggested hooks</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px">' +
          hooks.map(function (h) {
            return '<button type="button" class="hook-btn ' + (state.hook === h ? "on" : "") + '" data-hook="' + esc(h) + '">' + esc(h) + "</button>";
          }).join("") +
        "</div>" +
        '<label class="field" style="margin-bottom:12px"><span>Custom hook</span>' +
          '<input class="input" id="hookIn" value="' + esc(state.hook) + '" style="height:40px" />' +
        "</label>" +
        '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">Platform</div>' +
        '<div class="row" style="margin-bottom:12px">' + platforms.map(function (pair) {
          return '<button type="button" class="chip ' + (state.platform === pair[0] ? "on" : "") + '" data-plat="' + pair[0] + '">' + pair[1] + "</button>";
        }).join("") + "</div>" +
        '<label class="field"><span>Caption draft</span>' +
          '<textarea class="input" id="capIn" rows="7">' + esc(state.caption) + "</textarea>" +
          '<div class="count">' + state.caption.length + (state.platform === "x" ? " / 280" : " chars") + "</div>" +
        "</label>" +
        '<button type="button" class="btn btn-primary" style="width:100%;height:44px;margin-top:8px" id="btnCopyCap">Copy caption</button>' +
        '<div class="row" style="margin-top:8px">' +
          '<button type="button" class="btn grow" id="btnAddQ">Queue</button>' +
          '<a class="btn grow" id="btnOpenX" target="_blank" rel="noreferrer" href="https://twitter.com/intent/tweet?text=' + encodeURIComponent(state.caption) + '">Open X</a>' +
        "</div>" +
      "</div>" +
      '<div class="card">' +
        '<div style="font-weight:600;margin-bottom:8px">Make it scroll-proof</div>' +
        '<ul class="tips">' + tips(clip).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
      "</div>";

    document.getElementById("btnFav").onclick = function () {
      if (fav) state.favorites = state.favorites.filter(function (x) { return x !== clip.id; });
      else state.favorites = state.favorites.concat([clip.id]);
      save();
      renderAside();
    };
    document.getElementById("trimS").oninput = function (e) {
      state.trimStart = +e.target.value;
      if (state.trimStart >= state.trimEnd) state.trimEnd = Math.min(100, state.trimStart + 10);
      renderAside();
    };
    document.getElementById("trimE").oninput = function (e) {
      state.trimEnd = +e.target.value;
      if (state.trimEnd <= state.trimStart) state.trimStart = Math.max(0, state.trimEnd - 10);
      renderAside();
    };
    document.getElementById("btnCopyUrl").onclick = function () { copy(clip.url, "Clip URL copied"); };
    Array.prototype.forEach.call(aside.querySelectorAll("[data-style]"), function (b) {
      b.onclick = function () {
        state.hookStyle = b.getAttribute("data-style");
        reseedCaption();
        renderAside();
      };
    });
    Array.prototype.forEach.call(aside.querySelectorAll("[data-hook]"), function (b) {
      b.onclick = function () {
        state.hook = b.getAttribute("data-hook");
        state.caption = buildCaption(clip, state.platform, state.hook);
        renderAside();
      };
    });
    Array.prototype.forEach.call(aside.querySelectorAll("[data-plat]"), function (b) {
      b.onclick = function () {
        state.platform = b.getAttribute("data-plat");
        state.caption = buildCaption(clip, state.platform, state.hook);
        renderAside();
      };
    });
    document.getElementById("hookIn").oninput = function (e) {
      state.hook = e.target.value;
      state.caption = buildCaption(clip, state.platform, state.hook);
      document.getElementById("capIn").value = state.caption;
    };
    document.getElementById("capIn").oninput = function (e) { state.caption = e.target.value; };
    document.getElementById("btnCopyCap").onclick = function () {
      copy(state.caption, state.platform === "x" ? "X post copied" : "Caption copied");
    };
    document.getElementById("btnAddQ").onclick = function () {
      state.queue = [{
        clip: clip,
        hook: state.hook,
        caption: state.caption,
        platform: state.platform,
        notes: "Trim " + state.trimStart + "%-" + state.trimEnd + "% · " + scoreLabel(score),
        addedAt: Date.now()
      }].concat(state.queue.filter(function (x) { return x.clip.id !== clip.id; }));
      save();
      document.getElementById("qCount").textContent = state.queue.length ? "(" + state.queue.length + ")" : "";
      toast("Added to post queue");
    };
  }

  function render() {
    document.getElementById("modePill").textContent = state.mode === "demo" ? "Demo mode" : "Custom list";
    document.getElementById("qCount").textContent = state.queue.length ? "(" + state.queue.length + ")" : "";
    Array.prototype.forEach.call(document.querySelectorAll("[data-sort]"), function (b) {
      b.classList.toggle("on", b.getAttribute("data-sort") === state.sort);
    });
    renderGrid();
    renderAside();
  }

  document.getElementById("btnDemo").onclick = function () {
    state.mode = "demo";
    state.clips = DEMO.slice();
    state.selectedId = DEMO[0].id;
    reseedCaption();
    document.getElementById("err").style.display = "none";
    toast("Demo clips loaded");
    render();
  };

  document.getElementById("btnLoad").onclick = function () {
    var err = document.getElementById("err");
    err.style.display = "block";
    err.textContent = "This GitHub Pages build is demo-first (no server proxy for Twitch API). Use Demo, or run the full app from the repo with your Twitch Client ID/Secret.";
  };

  document.getElementById("filter").oninput = function (e) {
    state.filter = e.target.value;
    renderGrid();
  };
  Array.prototype.forEach.call(document.querySelectorAll("[data-sort]"), function (b) {
    b.onclick = function () {
      state.sort = b.getAttribute("data-sort");
      render();
    };
  });
  document.getElementById("channel").value = state.settings.defaultChannel || DEFAULT_CHANNEL;

  document.getElementById("btnSettings").onclick = function () {
    var m = document.getElementById("modals");
    m.innerHTML =
      '<div class="modal-bg"><div class="modal">' +
        '<div class="modal-head"><h2>Settings</h2><button type="button" class="btn btn-icon" id="closeM">X</button></div>' +
        '<p style="font-size:13px;color:var(--muted);margin:0 0 12px">Default streamer is Lacy. Handles power caption templates.</p>' +
        '<label class="field" style="margin-bottom:10px"><span>Default channel</span><input class="input" id="sCh" value="' + esc(state.settings.defaultChannel) + '" /></label>' +
        '<label class="field" style="margin-bottom:10px"><span>Twitch handle (captions)</span><input class="input" id="sTh" value="' + esc(state.settings.channelHandle) + '" /></label>' +
        '<label class="field" style="margin-bottom:10px"><span>X handle</span><input class="input" id="sXh" value="' + esc(state.settings.xHandle) + '" /></label>' +
        '<label class="field" style="margin-bottom:14px"><span>Hashtag pack</span><input class="input" id="sTags" value="' + esc(state.settings.hashtagPack) + '" /></label>' +
        '<button type="button" class="btn btn-primary" style="width:100%;height:44px" id="saveS">Done</button>' +
      "</div></div>";
    function close() { m.innerHTML = ""; }
    m.querySelector(".modal-bg").onclick = function (e) {
      if (e.target.classList.contains("modal-bg")) close();
    };
    document.getElementById("closeM").onclick = close;
    document.getElementById("saveS").onclick = function () {
      state.settings.defaultChannel = document.getElementById("sCh").value.trim() || DEFAULT_CHANNEL;
      state.settings.channelHandle = document.getElementById("sTh").value.trim() || DEFAULT_HANDLE;
      state.settings.xHandle = document.getElementById("sXh").value.trim();
      state.settings.hashtagPack = document.getElementById("sTags").value.trim();
      save();
      var clip = selected();
      if (clip) state.caption = buildCaption(clip, state.platform, state.hook);
      toast("Settings saved");
      close();
      render();
    };
  };

  document.getElementById("btnQueue").onclick = function () {
    var m = document.getElementById("modals");
    if (!state.queue.length) {
      m.innerHTML =
        '<div class="modal-bg"><div class="modal">' +
          '<div class="modal-head"><h2>Post queue</h2><button type="button" class="btn btn-icon" id="closeM">X</button></div>' +
          '<p style="color:var(--muted);font-size:14px">Queue is empty. Draft a caption and hit Queue.</p>' +
        "</div></div>";
    } else {
      m.innerHTML =
        '<div class="modal-bg"><div class="modal">' +
          '<div class="modal-head"><h2>Post queue (' + state.queue.length + ')</h2><button type="button" class="btn btn-icon" id="closeM">X</button></div>' +
          '<div style="display:flex;flex-direction:column;gap:12px">' +
          state.queue.map(function (item, i) {
            return '<div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--bg)">' +
              '<div style="display:flex;justify-content:space-between;gap:8px">' +
                '<strong style="font-size:13px">' + esc(item.clip.title) + "</strong>" +
                '<button type="button" class="btn btn-icon rm" data-i="' + i + '">Del</button>' +
              "</div>" +
              '<div style="font-size:11px;color:var(--muted);margin:6px 0">' + esc(String(item.platform).toUpperCase()) + " · " + esc(item.notes) + "</div>" +
              '<pre style="white-space:pre-wrap;font-family:var(--mono);font-size:11px;color:var(--subtle);margin:0 0 8px">' +
                esc(item.caption.slice(0, 160)) + (item.caption.length > 160 ? "..." : "") +
              "</pre>" +
              '<button type="button" class="btn cp" data-i="' + i + '">Copy</button>' +
            "</div>";
          }).join("") +
          "</div></div></div>";
      Array.prototype.forEach.call(m.querySelectorAll(".rm"), function (b) {
        b.onclick = function () {
          state.queue.splice(+b.getAttribute("data-i"), 1);
          save();
          document.getElementById("btnQueue").click();
        };
      });
      Array.prototype.forEach.call(m.querySelectorAll(".cp"), function (b) {
        b.onclick = function () {
          copy(state.queue[+b.getAttribute("data-i")].caption, "Queue caption copied");
        };
      });
    }
    function close() { m.innerHTML = ""; }
    m.querySelector(".modal-bg").onclick = function (e) {
      if (e.target.classList.contains("modal-bg")) close();
    };
    document.getElementById("closeM").onclick = close;
  };

  reseedCaption();
  render();
})();
