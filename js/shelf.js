/* ============================================================
   Yelim Hong — project bookshelf  (Three.js r128)
   Personal projects as books on a timeline shelf: click the shelf
   to step up to it, click a spine to pull the book out and read it.
   Loaded by scene.js (Shelf.init); data comes from data/shelf.json.
   ============================================================ */
(function () {
  "use strict";

  // Same two-step lookup as desktop.js: the relative path works locally, the
  // CDN copy is what the live site (js/ + data/ served from jsDelivr) can reach.
  const DATA_URLS = [
    "data/shelf.json",
    "https://cdn.jsdelivr.net/gh/AwesomeYelim/portfolio@master/data/shelf.json",
  ];
  async function loadData() {
    for (const url of DATA_URLS) {
      try {
        const r = await fetch(url, { cache: "no-cache" });
        if (!r.ok) continue;
        const d = await r.json();
        if (d && Array.isArray(d.shelves)) return d;
      } catch { /* try the next source */ }
    }
    return null;
  }

  // 공개 레포 목록을 열 때마다 바로 읽어서, 레포가 바뀌거나 새로 생기면 다음에 열 때부터 책장에 나온다.
  // 2초가 지나도 못 받으면 저장된 책장 데이터만 쓴다
  const REPOS_URL = "https://api.github.com/users/AwesomeYelim/repos?type=owner&per_page=100";
  const repos = Promise.all([
    import(new URL("shelf-merge.js", document.currentScript.src).href),
    fetch(REPOS_URL).then(r => (r.ok ? r.json() : null)),
  ]).catch(() => null);
  // 0.1초씩 끊어 센다. 한 번에 2초를 재면 느린 기기에서 화면이 멈춘 사이 시간이 다 지나가 버린다
  async function giveUp() { for (let i = 0; i < 20; i++) await new Promise(done => setTimeout(done, 100)); }

  // shelf frame (metres, room units)
  const SHELF = { x: 1.6, wallZ: -2.3, W: 0.96, H: 2.05, D: 0.30, side: 0.04, board: 0.035, base: 0.06, header: 0.11 };
  const BOOK_D = 0.19;      // spine-to-fore-edge; becomes the page width when open
  const COVER_T = 0.004;
  const OPEN_SECONDS = 1.5;

  // spine colours by era: warm = UI work, cool = core/backend work
  const PALETTE = {
    ui: ["#8a4a36", "#a37a34", "#7c4f63", "#9a5a48"],
    core: ["#2c4a6e", "#2f6079", "#34566a"],
    chapter: ["#e6d7b8"],
  };
  const INK = "#1a130d", CREAM = "#f3e7d3", PAPER = "#efe3cb";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function L(v, lang) {
    if (v && typeof v === "object" && !Array.isArray(v)) return v[lang] != null ? v[lang] : (v.ko != null ? v.ko : "");
    return v == null ? "" : v;
  }
  function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function sub(p, a, b) { return easeInOut(Math.min(1, Math.max(0, (p - a) / (b - a)))); }

  function init(ctx) {
    // The stylesheet reaches the live site through a separate approval step;
    // without it the open-book overlay would render unstyled, so stay off.
    if (!getComputedStyle(document.documentElement).getPropertyValue("--shelf-css").trim()) return Promise.resolve(null);
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.all([loadData(), Promise.race([repos, giveUp()]), fonts]).then(([d, live]) => {
      if (!d) return null;
      try { if (live && Array.isArray(live[1])) live[0].mergeRepos(d, live[1]); }
      catch (e) { console.warn("shelf merge failed:", e); }
      return build(ctx, d);
    });
  }

  function build(ctx, data) {
    const { scene, camera, controls, renderer, backBtn, HOME } = ctx;
    const tanHalf = () => Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const aspect = () => innerWidth / innerHeight;
    const lin = hex => new THREE.Color(hex).convertSRGBToLinear();   // match sRGB canvas textures

    function canvasTex(w, h, draw) {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      draw(c.getContext("2d"), w, h);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      return t;
    }
    // text running top-to-bottom, shrunk until it fits `maxLen`
    function verticalText(x, text, cx, top, maxLen, size, font) {
      let s = size;
      do { x.font = `700 ${s}px ${font}`; s -= 2; } while (x.measureText(text).width > maxLen && s > 12);
      x.save(); x.translate(cx, top); x.rotate(Math.PI / 2);
      x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(text, 0, 0);
      x.restore();
    }

    // ---------- frame ----------
    const group = new THREE.Group();
    group.position.set(SHELF.x, 0, SHELF.wallZ + SHELF.D / 2 + 0.01);
    const frameTex = ctx.woodTex.clone(); frameTex.repeat.set(1, 2); frameTex.needsUpdate = true;
    const frameMat = new THREE.MeshStandardMaterial({ map: frameTex, color: 0x6b4a2e, roughness: .82 });
    const frameMeshes = [];
    function slab(w, h, d, x, y, z, mat) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || frameMat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      group.add(m); frameMeshes.push(m); return m;
    }
    const bodyH = SHELF.H - SHELF.header;
    slab(SHELF.side, bodyH, SHELF.D, -SHELF.W / 2 + SHELF.side / 2, bodyH / 2, 0);
    slab(SHELF.side, bodyH, SHELF.D, SHELF.W / 2 - SHELF.side / 2, bodyH / 2, 0);
    slab(SHELF.W, bodyH, 0.02, 0, bodyH / 2, -SHELF.D / 2 + 0.01);
    const rows = data.shelves.length;
    const pitch = (bodyH - SHELF.base - SHELF.board) / rows;
    for (let r = 0; r <= rows; r++) slab(SHELF.W, SHELF.board, SHELF.D, 0, SHELF.base + r * pitch, 0);

    // header plate: what the shelf is, and that it can be clicked
    const years = [];
    data.shelves.forEach(s => (s.books || []).forEach(b => { if (b.year) years.push(b.year); }));
    const span = years.length ? `${Math.min.apply(null, years)} — ${Math.max.apply(null, years)}` : "";
    const headTex = canvasTex(1024, 96, (x, w, h) => {
      x.fillStyle = "#2a1d12"; x.fillRect(0, 0, w, h);
      x.fillStyle = "#e9c89a"; x.textBaseline = "middle";
      x.font = "700 40px 'Space Mono', monospace"; x.textAlign = "left";
      x.fillText("PROJECTS", 40, h / 2 + 2);
      x.textAlign = "right"; x.font = "400 34px 'Space Mono', monospace";
      x.fillText(span, w - 40, h / 2 + 2);
    });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x2a1d12, roughness: .7 });
    slab(SHELF.W, SHELF.header, 0.03, 0, bodyH + SHELF.header / 2, SHELF.D / 2 - 0.015,
      [headMat, headMat, headMat, headMat, new THREE.MeshStandardMaterial({ map: headTex, roughness: .7 }), headMat]);

    // ---------- books ----------
    const paperMat = new THREE.MeshStandardMaterial({ color: lin(PAPER), roughness: .95 });
    const books = [], bookMeshes = [];
    const rowFrontZ = SHELF.D / 2 - 0.02;

    function yearBlock(label, x, y) {
      const w = 0.06, h = 0.22, d = 0.17;
      const wood = new THREE.MeshStandardMaterial({ color: lin("#3a2a1c"), roughness: .8 });
      const face = new THREE.MeshStandardMaterial({ roughness: .8, map: canvasTex(96, 352, (c, cw, ch) => {
        c.fillStyle = "#3a2a1c"; c.fillRect(0, 0, cw, ch);
        c.fillStyle = "#e9c89a"; verticalText(c, label, cw / 2, 22, ch - 44, 44, "'Space Mono', monospace");
      }) });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wood, wood, wood, wood, face, wood]);
      m.position.set(x + w / 2, y + h / 2, rowFrontZ - d / 2);
      m.castShadow = true; m.receiveShadow = true; group.add(m); frameMeshes.push(m);
      return w;
    }

    function makeBook(entry, n) {
      const era = entry.kind === "chapter" ? "chapter" : (entry.era === "core" ? "core" : "ui");
      const cols = PALETTE[era];
      const col = cols[n % cols.length];
      const dark = era !== "chapter";
      const T = 0.054 + (n * 7 % 4) * 0.006;
      const Hh = 0.252 + (n * 5 % 5) * 0.011;
      const fg = dark ? CREAM : INK;

      const plain = new THREE.MeshStandardMaterial({ color: lin(col), roughness: .78 });
      const spineTex = canvasTex(Math.round(T * 1800), Math.round(Hh * 1800), (x, w, h) => {
        x.fillStyle = col; x.fillRect(0, 0, w, h);
        x.fillStyle = fg; x.globalAlpha = .55; x.fillRect(w * .16, 16, w * .68, 3); x.fillRect(w * .16, h - 62, w * .68, 3); x.globalAlpha = 1;
        verticalText(x, String(entry.title || ""), w / 2, 34, h - 112, Math.round(w * .5), "'Space Mono', monospace");
        x.font = "700 22px 'Space Mono', monospace"; x.textAlign = "center"; x.textBaseline = "middle";
        if (entry.year) x.fillText("’" + String(entry.year).slice(-2), w / 2, h - 32);
      });
      const coverTex = canvasTex(512, Math.round(512 * Hh / BOOK_D), (x, w, h) => {
        x.fillStyle = col; x.fillRect(0, 0, w, h);
        x.strokeStyle = fg; x.globalAlpha = .5; x.lineWidth = 3; x.strokeRect(26, 26, w - 52, h - 52); x.globalAlpha = 1;
        x.fillStyle = fg; x.textAlign = "left"; x.textBaseline = "alphabetic";
        // title, wrapped by word
        let size = 58; const words = String(entry.title || "").split(/\s+/); let lines;
        do {
          x.font = `700 ${size}px 'Space Mono', monospace`; lines = [""];
          words.forEach(wd => { const t = (lines[lines.length - 1] + " " + wd).trim(); if (x.measureText(t).width > w - 120 && lines[lines.length - 1]) lines.push(wd); else lines[lines.length - 1] = t; });
          size -= 4;
        } while ((lines.length > 4 || lines.some(l => x.measureText(l).width > w - 120)) && size > 22);
        lines.forEach((l, i) => x.fillText(l, 60, 150 + i * (size + 16)));
        x.font = "400 26px 'Space Mono', monospace"; x.globalAlpha = .85;
        x.fillText(String(entry.period || entry.year || ""), 60, h - 110);
        x.fillText("YELIM HONG", 60, h - 68); x.globalAlpha = 1;
      });

      const g = new THREE.Group();
      const parts = [];
      function part(w, h, d, x, y, z, mat, parent) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
        (parent || g).add(m); parts.push(m); return m;
      }
      // page block (fore-edge slightly inset), back cover, spine
      part(T - 2 * COVER_T, Hh - 0.012, BOOK_D - 0.008, 0, 0, -0.002, paperMat);
      part(COVER_T, Hh, BOOK_D, -T / 2 + COVER_T / 2, 0, 0, plain);
      part(T, Hh, COVER_T, 0, 0, BOOK_D / 2 - COVER_T / 2,
        [plain, plain, plain, plain, new THREE.MeshStandardMaterial({ map: spineTex, roughness: .78 }), plain]);
      // front cover, hinged on the spine edge so it can swing open
      const hinge = new THREE.Group();
      hinge.position.set(T / 2 - COVER_T / 2, 0, BOOK_D / 2 - COVER_T);
      g.add(hinge);
      part(COVER_T, Hh, BOOK_D - COVER_T, 0, 0, -(BOOK_D - COVER_T) / 2,
        [new THREE.MeshStandardMaterial({ map: coverTex, roughness: .78 }), paperMat, plain, plain, plain, plain], hinge);

      const book = { entry, g, hinge, T, Hh, home: new THREE.Vector3(), hover: 0 };
      parts.forEach(m => { m.userData.book = book; bookMeshes.push(m); });
      return book;
    }

    let n = 0;
    data.shelves.forEach((shelf, r) => {
      const y = SHELF.base + r * pitch + SHELF.board / 2;
      let x = -SHELF.W / 2 + SHELF.side + 0.02;
      x += yearBlock(String(shelf.label || ""), x, y) + 0.012;
      (shelf.books || []).forEach(entry => {
        const b = makeBook(entry, n++);
        b.home.set(x + b.T / 2, y + b.Hh / 2, rowFrontZ - BOOK_D / 2);
        b.g.position.copy(b.home);
        group.add(b.g); books.push(b);
        x += b.T + 0.003;
      });
    });
    scene.add(group);

    // ---------- DOM: open-book overlay, hover tip, shelf HUD ----------
    function el(tag, id, html) { const e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; document.body.appendChild(e); return e; }
    const overlay = el("div", "book", '<div class="bk-page bk-left"></div><div class="bk-page bk-right"></div>');
    overlay.setAttribute("aria-hidden", "true");
    const pageL = overlay.querySelector(".bk-left"), pageR = overlay.querySelector(".bk-right");
    const tip = el("div", "shelf-tip"); tip.hidden = true;
    const hud = el("div", "shelf-hud",
      '<span class="lg lg-ui"></span>UI<span class="lg lg-core"></span>CORE<span class="sep">·</span><span class="msg"></span>');
    hud.hidden = true;

    function lang() { return (window.Desktop && Desktop.getLang && Desktop.getLang()) || "ko"; }

    function fill(entry) {
      const lg = lang();
      const era = entry.kind === "chapter" ? "" : (entry.era === "core" ? "CORE" : "UI");
      const stack = (entry.stack || []).map(s => `<span class="bk-chip">${esc(s)}</span>`).join("");
      // 레포의 마지막 push 달. 기간에 이미 같은 달이 적혀 있으면 되풀이하지 않는다
      const upd = entry.updated && String(entry.period || "").indexOf(entry.updated) < 0 ? entry.updated : "";
      pageL.innerHTML =
        `<div class="bk-kicker">${esc(entry.period || entry.year || "")}${era ? " · " + era : ""}${upd ? "<br>UPDATED " + esc(upd) : ""}</div>` +
        // long names shrink so they stay on one line of the page
        `<div class="bk-title" style="font-size:calc(var(--u)*${Math.min(5.6, 66 / String(entry.title || "").length).toFixed(2)})">${esc(entry.title)}</div>` +
        `<p class="bk-summary">${esc(L(entry.summary, lg))}</p>` +
        (stack ? `<div class="bk-stack">${stack}</div>` : "");
      const pts = L(entry.points, lg);
      const points = Array.isArray(pts) && pts.length ? `<ul class="bk-points">${pts.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : "";
      const pv = entry.preview && entry.preview.src
        ? (entry.preview.type === "video"
          ? `<video class="bk-preview" src="${esc(entry.preview.src)}" autoplay loop muted playsinline></video>`
          : `<img class="bk-preview" src="${esc(entry.preview.src)}" alt="">`)
        : "";
      const lk = entry.links || {};
      const links = [lk.live ? `<a href="${esc(lk.live)}" target="_blank" rel="noopener">LIVE ↗</a>` : "",
        lk.code ? `<a href="${esc(lk.code)}" target="_blank" rel="noopener">CODE ↗</a>` : ""].join("");
      pageR.innerHTML = pv + points + (links ? `<div class="bk-links">${links}</div>` : "");
    }

    // ---------- camera / poses ----------
    const shelfTgt = new THREE.Vector3(SHELF.x, 1.03, SHELF.wallZ + SHELF.D);
    function shelfCamPos() {
      const d = Math.max(SHELF.H / (2 * 0.88 * tanHalf()), (SHELF.W + 0.1) / (2 * 0.92 * tanHalf() * aspect()));
      return new THREE.Vector3(SHELF.x, shelfTgt.y, shelfTgt.z + d);
    }
    // where the spine edge of the open book sits (shelf-local): centred in front of the camera
    function readCentre(b) {
      const d = Math.max(b.Hh / (2 * 0.8 * tanHalf()), (2 * BOOK_D) / (2 * 0.94 * tanHalf() * aspect()));
      const c = shelfCamPos(); c.z -= d;
      return c.sub(group.position);
    }

    let active = null, p = 0, dir = 0, reading = false, hovered = null;
    const _a = new THREE.Vector3(), _b = new THREE.Vector3();

    function pose(b) {
      const slide = sub(p, 0, 0.3), fly = sub(p, 0.28, 0.8), open = sub(p, 0.66, 1);
      _a.copy(b.home); _a.z += slide * BOOK_D * 0.95;
      _b.copy(readCentre(b)); _b.x += BOOK_D / 2; _b.z -= b.T / 2;
      b.g.position.lerpVectors(_a, _b, fly);
      b.g.rotation.y = -Math.PI / 2 * fly;
      b.hinge.rotation.y = -Math.PI * 0.985 * open;
    }

    // fit the HTML spread to the projected open book (head-on => bounding box)
    function alignBook() {
      const b = active; if (!b) return;
      camera.updateMatrixWorld(true); b.g.updateWorldMatrix(true, false);
      let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      [[-BOOK_D / 2, b.Hh / 2], [BOOK_D * 1.5, b.Hh / 2], [BOOK_D * 1.5, -b.Hh / 2], [-BOOK_D / 2, -b.Hh / 2]].forEach(([z, y]) => {
        const v = b.g.localToWorld(new THREE.Vector3(b.T / 2, y, z)).project(camera);
        const sx = (v.x * 0.5 + 0.5) * innerWidth, sy = (-v.y * 0.5 + 0.5) * innerHeight;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      });
      // too small to read as a spread (phones): show the same content as a full sheet
      const sheet = maxX - minX < 620;
      overlay.classList.toggle("sheet", sheet);
      if (sheet) { overlay.style.cssText = ""; return; }
      overlay.style.left = minX + "px"; overlay.style.top = minY + "px";
      overlay.style.width = (maxX - minX) + "px"; overlay.style.height = (maxY - minY) + "px";
      overlay.style.setProperty("--u", ((maxY - minY) / 100) + "px");
    }

    function setHud(on) {
      hud.hidden = !on;
      if (on) hud.querySelector(".msg").textContent = lang() === "en" ? "click a book to open it" : "책을 눌러 펼쳐 보세요";
    }
    function showOverlay(on) {
      overlay.classList.toggle("live", on);
      overlay.setAttribute("aria-hidden", on ? "false" : "true");
      if (!on) pageR.querySelectorAll("video").forEach(v => v.pause());
    }

    function zoomToShelf() {
      controls.enabled = false;
      ctx.setMode("toShelf");
      ctx.startTween(shelfCamPos(), shelfTgt.clone(), 1.2, () => { ctx.setMode("shelf"); backBtn.hidden = false; setHud(true); });
    }
    function leaveShelf() {
      setHud(false); tip.hidden = true; backBtn.hidden = true; hovered = null;
      ctx.setMode("toHome");
      ctx.startTween(HOME.pos.clone(), HOME.target.clone(), 1.05, () => {
        ctx.setMode("orbit"); controls.enabled = true; controls.target.copy(HOME.target);
      });
    }
    function openBook(b) {
      active = b; p = 0; dir = 1; reading = false; hovered = null;
      tip.hidden = true; setHud(false);
      fill(b.entry);
      ctx.setMode("book");
      ctx.playSfx("pageFlip", 0.5);
    }
    function closeBook() { reading = false; showOverlay(false); dir = -1; }

    // ---------- picking ----------
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function aim(e) {
      ndc.x = (e.clientX / innerWidth) * 2 - 1; ndc.y = -(e.clientY / innerHeight) * 2 + 1;
      ray.setFromCamera(ndc, camera);
    }
    function overShelf(e) { aim(e); return ray.intersectObjects(frameMeshes.concat(bookMeshes), false).length > 0; }
    function pick(e) { aim(e); const h = ray.intersectObjects(bookMeshes, false); return h.length ? h[0].object.userData.book : null; }

    // click on the stage; true = handled here
    function pointerUp(e) {
      const m = ctx.getMode();
      if (m === "orbit") { if (!overShelf(e)) return false; zoomToShelf(); return true; }
      if (m === "shelf") { const b = pick(e); if (b) openBook(b); return true; }
      if (m === "book") { if (reading) closeBook(); return true; }
      return false;
    }
    // hover on the stage; returns the cursor to use, or null when it isn't ours
    function pointerMove(e) {
      const m = ctx.getMode();
      if (m === "orbit") return overShelf(e) ? "pointer" : null;
      if (m === "shelf") {
        hovered = pick(e);
        tip.hidden = !hovered;
        if (hovered) {
          tip.textContent = hovered.entry.title + (hovered.entry.period ? "  ·  " + hovered.entry.period : "");
          tip.style.left = e.clientX + "px"; tip.style.top = e.clientY + "px";
        }
        return hovered ? "pointer" : "default";
      }
      return m === "book" || m === "toShelf" ? "default" : null;
    }
    // back button / Escape; true = handled here
    function back() {
      const m = ctx.getMode();
      if (m === "book") { if (reading) closeBook(); return true; }
      if (m === "shelf") { leaveShelf(); return true; }
      return false;
    }

    function update(dt) {
      const m = ctx.getMode();
      books.forEach(b => {
        if (b === active) return;
        const want = m === "shelf" && b === hovered ? 1 : 0;
        if (b.hover === want) return;
        b.hover += Math.sign(want - b.hover) * Math.min(Math.abs(want - b.hover), dt * 7);
        b.g.position.z = b.home.z + b.hover * 0.04;
      });
      if (!active) return;
      const was = p;
      p = Math.min(1, Math.max(0, p + dir * dt / OPEN_SECONDS * (dir < 0 ? 1.5 : 1)));
      pose(active);
      if (dir > 0 && was < 0.66 && p >= 0.66) ctx.playSfx("pageOpen", 0.6); // 표지가 열리기 시작할 때
      if (dir > 0 && p >= 1 && !reading) { reading = true; alignBook(); showOverlay(true); }
      else if (reading) alignBook();
      if (dir < 0 && p <= 0) { active.hover = 0; active = null; dir = 0; ctx.setMode("shelf"); setHud(true); ctx.playSfx("thud", 0.4); }
    }

    function resize() {
      const m = ctx.getMode();
      if (m !== "shelf" && m !== "book") return;
      camera.position.copy(shelfCamPos()); camera.lookAt(shelfTgt);
    }

    return { pointerUp, pointerMove, back, update, resize, zoomToShelf, books, group };
  }

  window.Shelf = { init };
})();
