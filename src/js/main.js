/* a quiet room — ambient dust + gentle reveals */

(function () {
  "use strict";

  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  // Live loudness of the ambient track (0..1), shared with the dust.
  let audioLevel = 0;

  /* ---- Reveal elements as they settle in ---- */
  function reveal() {
    const items = document.querySelectorAll("[data-reveal]");
    if (!("IntersectionObserver" in window) || reduceMotion) {
      items.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const delay = e.target.dataset.reveal || 0;
            setTimeout(() => e.target.classList.add("is-in"), delay * 90);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---- Drifting dust motes ---- */
  function ambient() {
    if (reduceMotion) return;
    const canvas = document.getElementById("ambient");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let w, h, dpr, stars;

    // Pointer parallax — the field drifts gently as you move.
    const par = { x: 0, y: 0, tx: 0, ty: 0 };
    if (window.matchMedia("(pointer: fine)").matches) {
      window.addEventListener(
        "pointermove",
        (e) => {
          par.tx = (e.clientX / innerWidth - 0.5) * 2;
          par.ty = (e.clientY / innerHeight - 0.5) * 2;
        },
        { passive: true }
      );
    }

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.width = Math.floor(innerWidth * dpr);
      h = canvas.height = Math.floor(innerHeight * dpr);
      canvas.style.width = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
    }

    function seed() {
      const count = Math.min(
        460,
        Math.round((innerWidth * innerHeight) / 4200)
      );
      stars = Array.from({ length: count }, () => spawn(true));
    }

    // star tints per theme: bright motes at night, dark motes at daybreak
    const PALETTES = {
      dark: { white: "255,255,255", blue: "175,192,230", violet: "206,178,206" },
      light: { white: "52,54,72", blue: "74,84,124", violet: "122,86,120" },
    };

    // depth 0 = far/small/dim, 1 = near/big/bright
    function spawn(scatterY) {
      const depth = Math.random();
      const kind =
        Math.random() > 0.24 ? "white" : Math.random() > 0.5 ? "blue" : "violet";
      return {
        x: Math.random() * w,
        y: scatterY ? Math.random() * h : h + 6,
        depth: depth,
        r: (0.35 + depth * 1.4) * dpr,
        baseA: 0.16 + Math.random() * 0.4,
        tw: Math.random() * Math.PI * 2,
        twSpeed: 0.004 + Math.random() * 0.012,
        // a real upward current — nearer stars rise faster, with variance
        vy: -(0.06 + depth * 0.26 + Math.random() * 0.05) * dpr,
        kind: kind,
      };
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      par.x += (par.tx - par.x) * 0.05;
      par.y += (par.ty - par.y) * 0.05;
      const pal =
        PALETTES[document.documentElement.dataset.theme === "light" ? "light" : "dark"];

      for (const s of stars) {
        s.y += s.vy * (1 + audioLevel * 1.6); // the current quickens with the music
        s.tw += s.twSpeed * (1 + audioLevel * 1.2);
        if (s.y < -6) {
          s.y = h + 6;
          s.x = Math.random() * w;
        }

        // nearer stars parallax more
        const ox = par.x * s.depth * 18 * dpr;
        const oy = par.y * s.depth * 18 * dpr;
        const twinkle = 0.5 + 0.5 * Math.sin(s.tw);
        let a = s.baseA * (0.32 + 0.68 * twinkle) * (1 + audioLevel * 0.75);
        if (a > 1) a = 1;
        const r = s.r * (1 + audioLevel * 0.5);
        const x = s.x + ox;
        const y = s.y + oy;

        // faint halo, only on the very nearest stars
        if (s.depth > 0.92) {
          const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
          halo.addColorStop(0, "rgba(" + pal[s.kind] + "," + (a * 0.22).toFixed(3) + ")");
          halo.addColorStop(1, "rgba(" + pal[s.kind] + ",0)");
          ctx.beginPath();
          ctx.arc(x, y, r * 4, 0, Math.PI * 2);
          ctx.fillStyle = halo;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + pal[s.kind] + "," + a.toFixed(3) + ")";
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        size();
        seed();
      }, 200);
    });

    size();
    seed();
    frame();
  }

  /* ---- Reflect whether the current view is a portal page (splash/home/404) ---- */
  function setPortalState() {
    document.body.classList.toggle("is-portal", !!document.querySelector(".portal"));
  }

  /* ---- A soft light that trails the cursor on the portal ---- */
  function cursorGlow() {
    if (reduceMotion) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    document.body.appendChild(glow);

    let tx = innerWidth / 2,
      ty = innerHeight / 2,
      x = tx,
      y = ty,
      awake = false;

    window.addEventListener(
      "pointermove",
      (e) => {
        tx = e.clientX;
        ty = e.clientY;
        if (!awake) {
          awake = true;
          glow.classList.add("is-awake");
        }
      },
      { passive: true }
    );

    (function trail() {
      x += (tx - x) * 0.08;
      y += (ty - y) * 0.08;
      glow.style.transform = "translate(" + x + "px," + y + "px)";
      requestAnimationFrame(trail);
    })();
  }

  /* ---- Optional ambient soundscape (a playlist, off by default) ----
     Tracks come from the CMS-managed list injected in #soundtrack. Playback
     uses a plain <audio> element so the music keeps playing on mobile when
     the screen locks (Web Audio gets suspended there; media elements don't),
     and the lock screen gets play/pause controls via the Media Session API.
     The reactive visuals read a loudness envelope precomputed from the same
     downloaded bytes — no live audio graph needed. */
  function soundscape() {
    const btn = document.getElementById("sound-toggle");
    if (!btn) return;
    const shell = document.getElementById("sound-shell");
    const listEl = document.getElementById("sk-list");
    const AC = window.AudioContext || window.webkitAudioContext;

    let tracks = [];
    try {
      const el = document.getElementById("soundtrack");
      if (el) tracks = (JSON.parse(el.textContent) || []).filter((t) => t && t.src);
    } catch (e) {}

    if (!tracks.length) {
      if (shell) shell.remove();
      if (listEl) listEl.remove();
      return;
    }
    if (tracks.length < 2 && shell) shell.classList.add("sk-solo");

    const LEVEL = 0.6; // ceiling volume
    const ENV_HZ = 10; // envelope samples per second
    let audio = null, playing = false, idx = 0, fadeTimer = null;
    const cache = {}; // src -> { url (blob), env (Float32Array|null) }

    // One download per track: bytes become both the playable blob URL and
    // the loudness envelope that drives the stars/EQ.
    // A partial download that slips through (poisoned HTTP cache, flaky
    // proxy) plays a few seconds then "ends", making the playlist race
    // ahead — so short bodies are rejected and refetched past the cache.
    function grab(url, mode) {
      return fetch(url, mode ? { cache: mode } : undefined).then((r) => {
        if (!r.ok) throw new Error("track fetch failed");
        const expect = r.headers.get("content-encoding")
          ? 0
          : +(r.headers.get("content-length") || 0);
        return r.arrayBuffer().then((ab) => {
          if (expect && ab.byteLength < expect) throw new Error("incomplete track");
          return ab;
        });
      });
    }
    function load(src, bust) {
      if (cache[src]) return Promise.resolve(cache[src]);
      // the .dat twin slips past download-manager extensions that
      // intercept and truncate anything that looks like music
      const dat = src + ".dat";
      const q = (u) => u + (u.indexOf("?") >= 0 ? "&" : "?") + "fresh=" + Date.now();
      const attempt = bust
        ? grab(q(dat), "no-store").catch(() => grab(q(src), "no-store"))
        : grab(dat)
            .catch(() => grab(dat, "reload"))
            .catch(() => grab(src))
            .catch(() => grab(src, "reload"));
      return attempt
        .then((ab) => {
          const entry = (cache[src] = {
            url: URL.createObjectURL(new Blob([ab], { type: "audio/mpeg" })),
            env: null,
          });
          if (!AC) return entry;
          const actx = new AC();
          return actx
            .decodeAudioData(ab.slice(0))
            .then((buf) => {
              const ch = buf.getChannelData(0);
              const step = Math.floor(buf.sampleRate / ENV_HZ);
              const env = new Float32Array(Math.ceil(ch.length / step));
              for (let i = 0; i < env.length; i++) {
                let sum = 0, n = 0;
                const end = Math.min((i + 1) * step, ch.length);
                for (let j = i * step; j < end; j += 32) { sum += ch[j] * ch[j]; n++; }
                env[i] = Math.min(1, Math.sqrt(sum / Math.max(1, n)) * 3.2);
              }
              entry.env = env;
              if (actx.close) actx.close();
              return entry;
            })
            .catch(() => entry);
        });
    }

    // Volume fade via the element (iOS ignores volume writes; harmless there).
    function fadeTo(to, dur) {
      clearInterval(fadeTimer);
      if (!audio) return;
      const from = audio.volume, t0 = Date.now();
      fadeTimer = setInterval(() => {
        const k = Math.min(1, (Date.now() - t0) / (dur * 1000));
        try { audio.volume = Math.max(0, Math.min(1, from + (to - from) * k)); } catch (e) {}
        if (k >= 1) clearInterval(fadeTimer);
      }, 50);
    }

    // Drive audioLevel from the precomputed envelope at the playhead.
    (function meter() {
      let target = 0;
      if (playing && audio && !audio.paused) {
        const entry = cache[tracks[idx] && tracks[idx].src];
        if (entry && entry.env) {
          const i = Math.floor(audio.currentTime * ENV_HZ);
          target = entry.env[Math.min(i, entry.env.length - 1)] || 0;
        }
      }
      audioLevel += (target - audioLevel) * 0.12;
      requestAnimationFrame(meter);
    })();

    // Lock-screen metadata + controls.
    function mediaSession(title) {
      if (!("mediaSession" in navigator)) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: title || "ambient",
          artist: "a quiet room",
          artwork: [{ src: "/og-image.png", sizes: "1200x630", type: "image/png" }],
        });
        navigator.mediaSession.setActionHandler("play", play);
        navigator.mediaSession.setActionHandler("pause", stop);
        navigator.mediaSession.setActionHandler("previoustrack", tracks.length > 1 ? () => skip(-1) : null);
        navigator.mediaSession.setActionHandler("nexttrack", tracks.length > 1 ? () => skip(1) : null);
      } catch (e) {}
    }

    // Show the current track's title as a continuous right-to-left ticker.
    function setTitle(text) {
      const ticker = document.getElementById("sk-ticker");
      if (!ticker) return;
      const label = text || "";
      ticker.classList.remove("is-scrolling");
      ticker.style.transform = "";
      ticker.innerHTML = "";
      const first = document.createElement("span");
      first.className = "sk-title";
      first.id = "sk-title";
      first.textContent = label;
      ticker.appendChild(first);
      if (reduceMotion || !label) return;
      requestAnimationFrame(() => {
        const wrap = ticker.parentElement;
        const copyW = first.getBoundingClientRect().width;
        if (!copyW) return;
        // enough copies that one full loop never shows a gap
        while (ticker.getBoundingClientRect().width < wrap.clientWidth + copyW) {
          const clone = first.cloneNode(true);
          clone.removeAttribute("id");
          clone.setAttribute("aria-hidden", "true");
          ticker.appendChild(clone);
        }
        ticker.style.setProperty("--sk-loop", "-" + copyW + "px");
        ticker.style.setProperty("--sk-dur", Math.max(5, copyW / 22) + "s");
        ticker.classList.add("is-scrolling");
      });
    }

    function setPlayingUI(on) {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      if (shell) shell.classList.toggle("is-playing", on);
      if (listEl) listEl.classList.toggle("is-playing", on);
    }

    // Step forward through the playlist; a track that fails to load is
    // skipped, and if every track fails the player quietly stops rather
    // than spinning through the list forever.
    let advanceFails = 0;
    function advance() {
      idx = (idx + 1) % tracks.length;
      playIndex(idx)
        .then(() => { advanceFails = 0; })
        .catch(() => {
          advanceFails++;
          if (playing && advanceFails < tracks.length) advance();
          else { playing = false; setPlayingUI(false); }
        });
    }

    // A truncated download betrays itself at "ended" in one of two ways:
    // with a duration header, the playhead leaps to the declared end after
    // only seconds of real time (the fast-forward); without one, the track
    // is implausibly short. Either way, once per track: drop the cached
    // bytes, refetch past every cache layer, and replay. A second early
    // ending is believed, so genuinely short tracks still work.
    const distrusted = {};
    let playStartWall = 0;
    function endedHandler() {
      if (!playing) return;
      const src = tracks[idx].src;
      const wall = (Date.now() - playStartWall) / 1000;
      const raced = audio.duration > 0 && wall < audio.duration - 10;
      const tooShort = audio.duration > 0 && audio.duration < 60;
      if ((raced || tooShort) && !distrusted[src]) {
        distrusted[src] = true;
        if (cache[src]) {
          try { URL.revokeObjectURL(cache[src].url); } catch (e) {}
          delete cache[src];
        }
        playIndex(idx, true).catch(() => advance());
        return;
      }
      advance();
    }

    function playIndex(i, bust) {
      setTitle(tracks[i].title);
      mediaSession(tracks[i].title);
      markList();
      return load(tracks[i].src, bust).then((entry) => {
        if (!playing) return;
        if (!audio) audio = new Audio();
        audio.src = entry.url;
        audio.loop = tracks.length === 1;
        audio.onended = tracks.length > 1 ? endedHandler : null;
        try { audio.volume = 0; } catch (e) {}
        playStartWall = Date.now();
        const p = audio.play();
        if (p && p.catch) p.catch(() => armRetry());
        fadeTo(LEVEL, 3);
        // preload the next track for a smoother handoff
        if (tracks.length > 1) load(tracks[(i + 1) % tracks.length].src).catch(() => {});
      });
    }

    function play() {
      playing = true;
      setPlayingUI(true);
      try { localStorage.setItem("qr_sound", "on"); } catch (e) {}
      // resume the paused element if it already holds this track
      if (audio && audio.src && audio.paused) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => armRetry());
        fadeTo(LEVEL, 2);
        return Promise.resolve();
      }
      if (audio && !audio.paused) return Promise.resolve();
      return playIndex(idx).catch(() => {
        playing = false;
        setPlayingUI(false);
      });
    }

    function stop() {
      playing = false;
      setPlayingUI(false);
      try { localStorage.setItem("qr_sound", "off"); } catch (e) {}
      if (audio && !audio.paused) {
        fadeTo(0, 1.2);
        setTimeout(() => { if (!playing && audio) try { audio.pause(); } catch (e) {} }, 1350);
      }
    }

    // Step to a neighboring track (or jump to one from the list); always plays.
    function skip(d, to) {
      idx = typeof to === "number" ? to : (idx + d + tracks.length) % tracks.length;
      playing = true;
      setPlayingUI(true);
      try { localStorage.setItem("qr_sound", "on"); } catch (e) {}
      playIndex(idx).catch(() => {
        playing = false;
        setPlayingUI(false);
      });
    }

    // The soundtrack panel above the capsule: a small header, then one row
    // per track; the current row carries live equalizer bars.
    let listScroll = null;
    let listRows = [];
    function renderList() {
      if (!listEl) return;
      listEl.innerHTML = "";
      const head = document.createElement("div");
      head.className = "sk-list-head";
      const eyebrow = document.createElement("span");
      eyebrow.className = "sk-list-eyebrow";
      eyebrow.textContent = "Soundtrack";
      const count = document.createElement("span");
      count.className = "sk-list-count";
      count.textContent = tracks.length + (tracks.length === 1 ? " track" : " tracks");
      head.appendChild(eyebrow);
      head.appendChild(count);
      listScroll = document.createElement("ol");
      listScroll.className = "sk-list-scroll";
      listRows = tracks.map((t, i) => {
        const li = document.createElement("li");
        const row = document.createElement("button");
        row.type = "button";
        row.className = "sk-li";
        row.innerHTML =
          '<span class="sk-li-mark"><span class="sk-li-num"></span>' +
          '<span class="sk-li-eq" aria-hidden="true"><i></i><i></i><i></i></span></span>' +
          '<span class="sk-li-text"><span class="sk-li-title"></span>' +
          '<span class="sk-li-state" aria-hidden="true"></span></span>';
        row.querySelector(".sk-li-num").textContent = String(i + 1).padStart(2, "0");
        row.querySelector(".sk-li-title").textContent = (t.title || "").trim() || "untitled";
        row.addEventListener("click", () => skip(0, i));
        li.appendChild(row);
        listScroll.appendChild(li);
        return row;
      });
      listEl.appendChild(head);
      listEl.appendChild(listScroll);
      markList();
    }

    function markList() {
      listRows.forEach((row, i) => {
        const on = i === idx;
        row.classList.toggle("is-current", on);
        if (on) row.setAttribute("aria-current", "true");
        else row.removeAttribute("aria-current");
      });
    }

    function centerCurrent() {
      const row = listRows[idx];
      if (!listScroll || !row) return;
      const li = row.parentNode;
      listScroll.scrollTop = li.offsetTop - (listScroll.clientHeight - li.offsetHeight) / 2;
    }

    // If autoplay was blocked, retry on the first real interaction.
    function armRetry() {
      const once = () => {
        window.removeEventListener("pointerdown", once);
        window.removeEventListener("keydown", once);
        if (playing) play();
      };
      window.addEventListener("pointerdown", once);
      window.addEventListener("keydown", once);
    }

    btn.addEventListener("click", () => (playing ? stop() : play()));

    const prevBtn = document.getElementById("sk-prev");
    const nextBtn = document.getElementById("sk-next");
    const listBtn = document.getElementById("sk-list-btn");
    if (prevBtn) prevBtn.addEventListener("click", () => skip(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => skip(1));
    // While the list is open the capsule stays expanded beneath it, so the
    // two read as one player even after the pointer leaves the capsule.
    function setListOpen(on) {
      if (!listEl) return;
      listEl.classList.toggle("is-open", on);
      if (shell) shell.classList.toggle("is-list", on);
      if (listBtn) listBtn.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) centerCurrent();
    }
    if (listBtn && listEl) {
      listBtn.setAttribute("aria-expanded", "false");
      listBtn.setAttribute("aria-controls", "sk-list");
      listBtn.addEventListener("click", () => setListOpen(!listEl.classList.contains("is-open")));
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && listEl.classList.contains("is-open")) {
          setListOpen(false);
          listBtn.focus();
        }
      });
    }
    renderList();

    // On touch screens there is no hover: the first tap only opens the
    // capsule, later taps reach the controls. A tap elsewhere closes it
    // (and the track list) again.
    const touchOnly = window.matchMedia && window.matchMedia("(hover: none)").matches;
    if (touchOnly && shell) {
      shell.addEventListener(
        "click",
        (e) => {
          if (!shell.classList.contains("is-open")) {
            e.preventDefault();
            e.stopPropagation();
            shell.classList.add("is-open");
          }
        },
        true
      );
    }
    document.addEventListener("pointerdown", (e) => {
      const inShell = shell && shell.contains(e.target);
      const inList = listEl && listEl.contains(e.target);
      if (listEl && listEl.classList.contains("is-open") && !inList && !inShell) {
        setListOpen(false);
      }
      if (shell && shell.classList.contains("is-open") && !inShell && !inList) {
        shell.classList.remove("is-open");
      }
    });

    // Measure/animate the server-rendered first title.
    setTitle(tracks[0].title);

    // Let the router (or anything) start/stop the sound within a user gesture.
    window.__qrSound = { play: play, stop: stop, isPlaying: () => playing, level: () => audioLevel };

    // Full-load fallback: clicking through the splash arms the sound.
    const splash = document.querySelector(".splash");
    if (splash) {
      splash.addEventListener("click", () => {
        try { sessionStorage.setItem("qr_enter", "1"); } catch (e) {}
      });
    }

    // Autostart when arriving from the splash, or if it was on last visit.
    let entered = false, wasOn = false;
    try {
      entered = sessionStorage.getItem("qr_enter") === "1";
      if (entered) sessionStorage.removeItem("qr_enter");
    } catch (e) {}
    try { wasOn = localStorage.getItem("qr_sound") === "on"; } catch (e) {}
    if (entered || wasOn) play();
  }

  /* ---- QR Tree (contact section) ----
     The scene module and its libraries are heavy, so they load only when a
     page that carries a [data-qrtree] container appears — on first load or
     after a router swap (swapped-in <script> tags never execute, so the
     shell owns mounting). One instance lives at a time. */
  let qrTreeInstance = null, qrTreeLibs = null;
  let routerRefresh = null; // set by router(); re-fetches the page in place
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function qrTreeBoot() {
    if (qrTreeInstance && !document.body.contains(qrTreeInstance.container)) {
      qrTreeInstance.destroy();
      qrTreeInstance = null;
    }
    const holder = document.querySelector("[data-qrtree]");
    if (!holder || qrTreeInstance) return;
    let config = null;
    try {
      const el = document.querySelector("[data-qrtree-config]");
      if (el) config = JSON.parse(el.textContent);
    } catch (e) {}
    if (!config || !config.settings) return;
    if (!qrTreeLibs) {
      qrTreeLibs = loadScript("/qr-tree/vendor/lattice.min.js")
        .then(() => loadScript("/qr-tree/vendor/three.min.js"))
        .then(() => loadScript("/qr-tree/qr-tree.js?v=2"))
        .catch(() => { qrTreeLibs = null; });
    }
    qrTreeLibs.then(() => {
      if (!document.body.contains(holder) || qrTreeInstance) return;
      if (!window.QRTree) {
        // a blocker or outage kept the scene away — leave a way in, not a void
        holder.innerHTML =
          '<p class="qrtree-fallback">The living code couldn’t load here — ' +
          '<a href="' + String(config.link || "/about/").replace(/"/g, "&quot;") + '">this way instead</a>.</p>';
        const dlBtn = document.querySelector("[data-qrtree-download]");
        if (dlBtn) dlBtn.hidden = true;
        return;
      }
      qrTreeInstance = QRTree.mount(holder, config);
      const dl = document.querySelector("[data-qrtree-download]");
      if (dl) dl.addEventListener("click", () => qrTreeInstance && qrTreeInstance.downloadPNG("a-quiet-room-qr.png"));
    });
  }

  /* ---- In-place navigation, so the shell (and the music) never reloads ---- */
  function router() {
    if (!window.history || !window.fetch || !window.DOMParser) return;
    if (!document.getElementById("swup")) return;

    let busy = false;

    function internal(a) {
      if (!a || (a.target && a.target !== "_self")) return false;
      if (a.hasAttribute("download") || a.dataset.noRouter !== undefined) return false;
      const href = a.getAttribute("href") || "";
      if (!href || href[0] === "#" || /^(mailto|tel|https?:\/\/(?!)|javascript):/i.test(href)) return false;
      let url;
      try { url = new URL(a.href); } catch (e) { return false; }
      if (url.origin !== location.origin) return false;
      if (/^\/(studio|admin)\//.test(url.pathname)) return false;
      if (/\.(xml|mp3|png|jpe?g|svg|gif|pdf|zip|webp)$/i.test(url.pathname)) return false;
      return url;
    }

    function fetchText(url, fresh) {
      return fetch(url, {
        headers: { "X-Router": "1" },
        cache: fresh ? "reload" : "default",
      })
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .catch(() => null);
    }

    async function go(href, push, fresh) {
      if (busy) return;
      busy = true;
      const root = document.documentElement;
      root.classList.add("is-navigating");
      const [html] = await Promise.all([
        fetchText(href, fresh),
        new Promise((r) => setTimeout(r, 300)),
      ]);
      if (html == null) { location.href = href; return; }
      const doc = new DOMParser().parseFromString(html, "text/html");
      const next = doc.getElementById("swup");
      const container = document.getElementById("swup");
      if (!next || !container) { location.href = href; return; }

      container.innerHTML = next.innerHTML;
      document.title = doc.title;
      if (push) history.pushState({}, "", href);
      window.scrollTo(0, 0);

      reveal();
      setPortalState();
      qrTreeBoot();
      root.classList.remove("is-navigating");
      busy = false;
    }

    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest("a");
      const url = internal(a);
      if (!url) return;
      if (url.pathname === location.pathname && url.hash) return; // in-page anchor
      e.preventDefault();
      // Entering from the splash starts the music in the same gesture.
      if (a.classList.contains("splash") && window.__qrSound && !window.__qrSound.isPlaying()) {
        window.__qrSound.play();
      }
      if (url.href === location.href) return;
      go(url.href, true);
    });

    window.addEventListener("popstate", () => go(location.href, false));

    // Pull-to-refresh rides on this: re-fetch the current page past the
    // cache and swap it in place, so the music never stops.
    routerRefresh = () => go(location.href, false, true);
  }

  /* ---- Gallery lightbox (delegated; survives router swaps) ---- */
  function lightbox() {
    let overlay = null, items = [], idx = 0;

    function build() {
      overlay = document.createElement("div");
      overlay.className = "lightbox";
      overlay.hidden = true;
      overlay.innerHTML =
        '<button class="lightbox-btn lb-close" aria-label="Close">✕</button>' +
        '<button class="lightbox-btn lb-prev" aria-label="Previous">←</button>' +
        '<img alt="" />' +
        '<button class="lightbox-btn lb-next" aria-label="Next">→</button>' +
        '<p class="lightbox-caption"></p>';
      document.body.appendChild(overlay);
      overlay.querySelector(".lb-close").addEventListener("click", close);
      overlay.querySelector(".lb-prev").addEventListener("click", () => step(-1));
      overlay.querySelector(".lb-next").addEventListener("click", () => step(1));
      overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    }

    function show() {
      const it = items[idx];
      overlay.querySelector("img").src = it.src;
      overlay.querySelector("img").alt = it.caption || "";
      overlay.querySelector(".lightbox-caption").textContent = it.caption || "";
      const many = items.length > 1;
      overlay.querySelector(".lb-prev").hidden = !many;
      overlay.querySelector(".lb-next").hidden = !many;
    }

    function open(list, start) {
      if (!overlay) build();
      items = list;
      idx = start;
      show();
      overlay.hidden = false;
      document.body.style.overflow = "hidden";
    }
    function close() {
      overlay.hidden = true;
      document.body.style.overflow = "";
    }
    function step(d) {
      idx = (idx + d + items.length) % items.length;
      show();
    }

    document.addEventListener("click", (e) => {
      const btn = e.target.closest(".masonry-link");
      if (!btn) return;
      // browse within this gallery group only (main grid or one card's set)
      const scope = btn.closest("[data-gallery]") || document;
      const links = Array.from(scope.querySelectorAll(".masonry-link"));
      const list = links.map((l) => ({
        src: l.querySelector("img") ? l.querySelector("img").src : "",
        caption: l.dataset.caption || "",
      }));
      open(list, links.indexOf(btn));
    });

    document.addEventListener("keydown", (e) => {
      if (!overlay || overlay.hidden) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    });
  }

  /* ---- Sparkling star cursor trail (own layer, above content) ---- */
  function cursorTrail() {
    if (reduceMotion) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const canvas = document.createElement("canvas");
    canvas.id = "trail";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    let w, h, dpr;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.width = Math.floor(innerWidth * dpr);
      h = canvas.height = Math.floor(innerHeight * dpr);
      canvas.style.width = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
    }
    size();
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(size, 200);
    });

    const PAL = {
      dark: ["255,255,255", "185,200,235", "214,186,214"],
      light: ["58,60,80", "74,84,124", "122,86,120"],
    };
    const MAX = 140;
    const parts = [];

    function sparkle(x, y, burst) {
      if (parts.length >= MAX) parts.shift();
      const speed = (burst ? 0.9 : 0.35) + Math.random() * (burst ? 1.4 : 0.5);
      const ang = Math.random() * Math.PI * 2;
      parts.push({
        x: x * dpr,
        y: y * dpr,
        vx: Math.cos(ang) * speed * dpr,
        vy: Math.sin(ang) * speed * dpr - 0.25 * dpr, // a touch of lift
        life: 1,
        decay: 0.012 + Math.random() * 0.02,
        r: (0.5 + Math.random() * 1.5) * dpr,
        rot: Math.random() * Math.PI,
        tint: Math.floor(Math.random() * 3),
      });
    }

    // spawn along the path, spaced by distance travelled
    let lastX = null, lastY = null, acc = 0;
    window.addEventListener(
      "pointermove",
      (e) => {
        if (lastX != null) {
          acc += Math.hypot(e.clientX - lastX, e.clientY - lastY);
          while (acc > 14) {
            acc -= 14;
            sparkle(
              e.clientX + (Math.random() - 0.5) * 6,
              e.clientY + (Math.random() - 0.5) * 6,
              false
            );
          }
        }
        lastX = e.clientX;
        lastY = e.clientY;
      },
      { passive: true }
    );

    // a soft burst on click
    window.addEventListener(
      "pointerdown",
      (e) => {
        for (let i = 0; i < 7; i++) sparkle(e.clientX, e.clientY, true);
      },
      { passive: true }
    );

    function drawStar(x, y, r, alpha, tint, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeStyle = "rgba(" + tint + "," + alpha.toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.6 * dpr, r * 0.35);
      const s = r * 3.2;
      ctx.beginPath();
      ctx.moveTo(-s, 0); ctx.lineTo(s, 0);
      ctx.moveTo(0, -s); ctx.lineTo(0, s);
      ctx.stroke();
      ctx.fillStyle = "rgba(" + tint + "," + Math.min(1, alpha * 1.3).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    (function frame() {
      ctx.clearRect(0, 0, w, h);
      if (parts.length) {
        const pal =
          PAL[document.documentElement.dataset.theme === "light" ? "light" : "dark"];
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          p.vy = p.vy * 0.96 - 0.008 * dpr; // drift gently upward as it dies
          p.life -= p.decay;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          // twinkle: flicker layered over the fade-out
          const flicker = 0.7 + 0.3 * Math.sin(p.life * 40 + p.rot * 7);
          const alpha = Math.max(0, p.life * p.life) * flicker * 0.9;
          drawStar(p.x, p.y, p.r * (0.5 + p.life * 0.5), alpha, pal[p.tint], p.rot);
        }
      }
      requestAnimationFrame(frame);
    })();
  }

  /* ---- Reading mode (phones) — fade the fixed corner controls while the
     reader scrolls down through a page, bring them back on scroll-up or on
     touch. Keeps the day/night circle from sitting on top of post titles. ---- */
  function readingDim() {
    const mq = window.matchMedia("(max-width: 720px)");
    const root = document.documentElement;
    let lastY = window.scrollY;
    let ticking = false;
    function onScroll() {
      const y = window.scrollY;
      if (!mq.matches) {
        root.classList.remove("is-reading");
      } else if (y > lastY + 4 && y > 130) {
        root.classList.add("is-reading");
      } else if (y < lastY - 4 || y < 60) {
        root.classList.remove("is-reading");
      }
      lastY = y;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          onScroll();
        });
      },
      { passive: true }
    );
    // a touch on either faded control restores both before the tap lands
    ["site-theme-toggle", "sound-shell"].forEach((id) => {
      const el = document.getElementById(id);
      if (el)
        el.addEventListener(
          "touchstart",
          () => root.classList.remove("is-reading"),
          { passive: true }
        );
    });
  }

  /* ---- Pull-to-refresh (touch) — dragging down from the top of a page
     reveals a small circle; past the threshold, releasing re-fetches the
     page through the soft router so even a refresh doesn't stop the music.
     Falls back to a full reload if the router isn't running. ---- */
  function pullToRefresh() {
    if (!("ontouchstart" in window)) return;

    const el = document.createElement("div");
    el.className = "ptr";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20.49 12a8.5 8.5 0 1 1-2.7-6.2"/><polyline points="21 2.8 21 6.8 17 6.8"/></svg>';
    document.body.appendChild(el);
    const icon = el.querySelector("svg");

    const THRESHOLD = 72;
    let startY = 0, pulling = false, dist = 0, refreshing = false;

    function setPull(d) {
      dist = d;
      const y = Math.min(d, 110);
      el.style.transform = "translateY(" + (y - 58) + "px)";
      el.style.opacity = String(Math.min(1, y / 46));
      icon.style.transform = "rotate(" + y * 2.4 + "deg)";
      el.classList.toggle("is-armed", d >= THRESHOLD);
    }
    function retract() {
      el.classList.add("is-retracting");
      el.style.transform = "translateY(-64px)";
      el.style.opacity = "0";
      setTimeout(() => {
        el.classList.remove("is-retracting", "is-armed", "is-refreshing");
        icon.style.transform = "";
      }, 500);
    }
    function doRefresh() {
      refreshing = true;
      el.classList.add("is-refreshing");
      icon.style.transform = "";
      el.classList.add("is-retracting"); // reuse its transition to settle
      el.style.transform = "translateY(16px)";
      const done = () => { refreshing = false; retract(); };
      if (routerRefresh) routerRefresh().then(done, () => location.reload());
      else location.reload();
    }

    window.addEventListener(
      "touchstart",
      (e) => {
        if (refreshing || window.scrollY > 0 || e.touches.length !== 1) {
          pulling = false;
          return;
        }
        startY = e.touches[0].clientY;
        pulling = true;
        dist = 0;
      },
      { passive: true }
    );
    window.addEventListener(
      "touchmove",
      (e) => {
        if (!pulling || refreshing) return;
        const dy = e.touches[0].clientY - startY;
        if (dy <= 0 || window.scrollY > 0) {
          if (dist) setPull(0);
          return;
        }
        // the pull owns the gesture — keep the page from rubber-banding too
        if (e.cancelable) e.preventDefault();
        el.classList.remove("is-retracting");
        setPull(dy * 0.45);
      },
      { passive: false }
    );
    window.addEventListener("touchend", () => {
      if (!pulling || refreshing) return;
      pulling = false;
      if (dist >= THRESHOLD) doRefresh();
      else if (dist > 0) retract();
      dist = 0;
    });
  }

  /* ---- Day/night toggle (persistent shell; theme set pre-paint in head) ---- */
  function themeControl() {
    const btn = document.getElementById("site-theme-toggle");
    if (!btn) return;
    function icon() {
      const light = document.documentElement.dataset.theme === "light";
      btn.title = light ? "Switch to night" : "Switch to day";
    }
    btn.addEventListener("click", () => {
      const next =
        document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("qr_site_theme", next); } catch (e) {}
      icon();
    });
    icon();
  }

  document.addEventListener("DOMContentLoaded", function () {
    reveal();
    ambient();
    cursorGlow();
    soundscape();
    setPortalState();
    router();
    lightbox();
    themeControl();
    readingDim();
    pullToRefresh();
    cursorTrail();
    qrTreeBoot();
  });
})();
