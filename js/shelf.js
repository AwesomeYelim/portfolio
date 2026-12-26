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

  // 책상 위 벽에 단 시스템 선반. 화면 모양에 따라 폭과 줄 수만 바뀐다 (metres, room units)
  const SHELF = { D: 0.26, base: 1.72, pitch: 0.37, plate: 0.016, pad: 0.035, label: 0.045, gap: 0.03 };
  const FIT = { wide: { W: 2.02, rows: 2 }, tall: { W: 1.0, rows: 3 } };
  const BOOK_D = 0.19;      // spine-to-fore-edge; becomes the page width when open
  const COVER_T = 0.004;
  const OPEN_SECONDS = 1.5;

  // spine colours by era: warm = UI work, cool = core/backend work
  const PALETTE = {
    ui: ["#7f6d5c", "#cbbfaa", "#83696a", "#5f5249"],
    core: ["#55685c", "#66808c", "#3d4d59"],
    chapter: ["#f1e8d6"],
  };
  const LIGHT = ["#cbbfaa", "#f1e8d6"];   // 글자를 어둡게 써야 읽히는 색
  const INK = "#3b352f", CREAM = "#f6f1e7", PAPER = "#f2eadb";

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
      if (window.Desktop && Desktop.setBooks) Desktop.setBooks(d.shelves);
      return build(ctx, d);
    });
  }

  function build(ctx, data) {
    const { scene, camera, controls, renderer, backBtn, HOME, MAT, canvasTex } = ctx;
    const tanHalf = () => Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const aspect = () => innerWidth / innerHeight;
    const lin = hex => new THREE.Color(hex).convertSRGBToLinear();   // match sRGB canvas textures

    // text running top-to-bottom, shrunk until it fits `maxLen`
    function verticalText(x, text, cx, top, maxLen, size, font) {
      let s = size;
      do { x.font = `700 ${s}px ${font}`; s -= 2; } while (x.measureText(text).width > maxLen && s > 12);
      x.save(); x.translate(cx, top); x.rotate(Math.PI / 2);
      x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(text, 0, 0);
      x.restore();
    }

    const group = new THREE.Group();
    group.position.z = ctx.WALL_Z + SHELF.D / 2 + 0.02;
    scene.add(group);
    const years = [];
    data.shelves.forEach(s => (s.books || []).forEach(b => { if (b.year) years.push(b.year); }));
    const span = years.length ? `${Math.min.apply(null, years)} — ${Math.max.apply(null, years)}` : "";

    // ---------- books ----------
    const paperMat = new THREE.MeshStandardMaterial({ color: lin(PAPER), roughness: .95 });
    const books = [], bookMeshes = [], shelfTgt = new THREE.Vector3();
    let active = null, p = 0, dir = 0, reading = false, hovered = null;
    const rowFrontZ = SHELF.D / 2 - 0.02;

    function yearBlock(label) {
      const w = SHELF.label, h = 0.2, d = 0.15;
      const face = new THREE.MeshStandardMaterial({ roughness: .7, map: canvasTex(72, 320, (c, cw, ch) => {
        c.fillStyle = INK; c.fillRect(0, 0, cw, ch);
        c.fillStyle = CREAM; verticalText(c, label, cw / 2, 20, ch - 40, 42, "'Space Mono', monospace");
      }) });
      const m = new THREE.Mesh(faceBox(w, h, d, 4), [MAT.ink, face]);
      m.castShadow = true; m.receiveShadow = true; group.add(m);
      return { g: m, h, d };
    }

    // 한 면(face)만 다른 재질을 쓰는 상자. 나머지 면은 묶어서 한 번에 그린다
    function faceBox(w, h, d, face) {
      const g = new THREE.BoxGeometry(w, h, d); g.clearGroups();
      if (face) g.addGroup(0, face * 6, 0);
      g.addGroup(face * 6, 6, 1);
      if (face < 5) g.addGroup(face * 6 + 6, (5 - face) * 6, 0);
      return g;
    }

    function makeBook(entry, n) {
      const era = entry.kind === "chapter" ? "chapter" : (entry.era === "core" ? "core" : "ui");
      const cols = PALETTE[era];
      const col = cols[n % cols.length];
      const T = 0.054 + (n * 7 % 4) * 0.006;
      const Hh = 0.252 + (n * 5 % 5) * 0.011;
      const fg = LIGHT.includes(col) ? INK : CREAM;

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
      function part(w, h, d, x, y, z, mat, parent, face) {
        const m = new THREE.Mesh(face == null ? new THREE.BoxGeometry(w, h, d) : faceBox(w, h, d, face), mat);
        m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
        (parent || g).add(m); parts.push(m); return m;
      }
      // page block (fore-edge slightly inset), back cover, spine
      part(T - 2 * COVER_T, Hh - 0.012, BOOK_D - 0.008, 0, 0, -0.002, paperMat);
      part(COVER_T, Hh, BOOK_D, -T / 2 + COVER_T / 2, 0, 0, plain);
      part(T, Hh, COVER_T, 0, 0, BOOK_D / 2 - COVER_T / 2,
        [plain, new THREE.MeshStandardMaterial({ map: spineTex, roughness: .78 })], g, 4);
      // front cover, hinged on the spine edge so it can swing open
      const hinge = new THREE.Group();
      hinge.position.set(T / 2 - COVER_T / 2, 0, BOOK_D / 2 - COVER_T);
      g.add(hinge);
      part(COVER_T, Hh, BOOK_D - COVER_T, 0, 0, -(BOOK_D - COVER_T) / 2,
        [plain, new THREE.MeshStandardMaterial({ map: coverTex, roughness: .78 })], hinge, 0);
      part(0.0004, Hh, BOOK_D - COVER_T, -COVER_T / 2, 0, -(BOOK_D - COVER_T) / 2, paperMat, hinge);

      const book = { entry, g, hinge, T, Hh, home: new THREE.Vector3(), hover: 0 };
      parts.forEach(m => { m.userData.book = book; bookMeshes.push(m); });
      return book;
    }

    let n = 0;
    const shelves = data.shelves.map(shelf => {
      const list = (shelf.books || []).map(entry => makeBook(entry, n++));
      list.forEach(b => { group.add(b.g); books.push(b); });
      return { label: yearBlock(String(shelf.label || "")), list };
    });

    // ---------- layout ----------
    // 연도를 순서대로 rows 줄에 나눈다. 가장 긴 줄이 가장 짧아지는 자리에서 끊는다
    function splitRows(lens, rows) {
      let best = null;
      (function next(cuts) {
        if (cuts.length < rows) { for (let i = cuts[cuts.length - 1] + 1; i <= lens.length - rows + cuts.length; i++) next(cuts.concat(i)); return; }
        const parts = cuts.map((from, i) => lens.slice(from, cuts[i + 1]));
        const longest = Math.max(...parts.map(p => p.reduce((a, b) => a + b, 0)));
        if (!best || longest < best.longest) best = { longest, cuts };
      })([0]);
      return best.cuts.map((from, i) => shelves.slice(from, best.cuts[i + 1]));
    }

    let frame = null, size = null;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, SHELF.D), MAT.white); hit.visible = false; group.add(hit);
    function place() {
      const { W, rows } = size = ctx.isTall() ? FIT.tall : FIT.wide;
      const widthOf = s => SHELF.label + SHELF.gap + s.list.reduce((sum, b) => sum + b.T + 0.003, 0);
      const rowsOf = splitRows(shelves.map(widthOf), Math.min(rows, shelves.length));
      size.H = rows * SHELF.pitch;
      if (frame) { group.remove(frame); frame.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
      const kit = ctx.makeKit(), top = SHELF.base + size.H;
      [-1, 1].forEach(s => kit.box(MAT.steel, 0.022, top + 0.09, 0.016, s * (W / 2 - 0.14), (top + 0.09) / 2, -SHELF.D / 2 - 0.01, 0.003));
      rowsOf.forEach((row, r) => {
        const y = SHELF.base + r * SHELF.pitch;
        kit.box(MAT.oak, W, SHELF.plate, SHELF.D, 0, y, 0, 0.004);
        [-1, 1].forEach(s => kit.box(MAT.steel, 0.006, 0.13, SHELF.D - 0.01, s * (W / 2 - 0.004), y + 0.065, 0, 0.002));
        const room = W - SHELF.pad * 2, wide = row.reduce((sum, s) => sum + widthOf(s), 0) - SHELF.gap;
        const thick = row.reduce((sum, s) => sum + s.list.reduce((a, b) => a + b.T, 0), 0);
        const thin = Math.min(1, 1 - (wide - room) / thick);
        let x = -W / 2 + SHELF.pad;
        row.forEach(({ label, list }) => {
          label.g.position.set(x + SHELF.label / 2, y + SHELF.plate / 2 + label.h / 2, rowFrontZ - label.d / 2);
          x += SHELF.label + 0.006;
          list.forEach(b => {
            b.g.scale.x = thin;
            b.home.set(x + b.T * thin / 2, y + SHELF.plate / 2 + b.Hh / 2, rowFrontZ - BOOK_D / 2);
            if (b !== active) b.g.position.copy(b.home);
            x += b.T * thin + 0.003;
          });
          x += SHELF.gap - 0.006;
        });
        decorate(kit, r, y + SHELF.plate / 2, W / 2 - SHELF.pad - (x - SHELF.gap), W / 2 - SHELF.pad);
      });
      kit.box(MAT.oak, W, SHELF.plate, SHELF.D, 0, top, 0, 0.004);
      decorateTop(kit, top + SHELF.plate / 2, W);
      frame = kit.build();
      // 맨 위 선반 앞면의 이름표
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.052), new THREE.MeshStandardMaterial({ roughness: .6, map: canvasTex(Math.round(W * 1000), 52, (x, w, h) => {
        x.fillStyle = "#d9ba90"; x.fillRect(0, 0, w, h);
        x.fillStyle = INK; x.textBaseline = "middle"; x.font = "700 30px 'Space Mono', monospace";
        x.textAlign = "left"; x.fillText("PROJECTS", 26, h / 2 + 1);
        x.textAlign = "right"; x.font = "400 26px 'Space Mono', monospace"; x.fillText(span, w - 26, h / 2 + 1);
      }) }));
      sign.position.set(0, top - 0.018, SHELF.D / 2 + 0.001); frame.add(sign);
      group.add(frame);
      hit.scale.set(W, size.H + 0.06, 1); hit.position.y = SHELF.base + size.H / 2;
      shelfTgt.set(0, SHELF.base + size.H / 2, group.position.z + SHELF.D / 2);
    }
    // 책이 채우고 남은 자리의 소품. 책이 늘어 자리가 좁아지면 저절로 빠진다
    function decorate(kit, r, y, free, right) {
      if (r === 0 && free > 0.34) {
        kit.box(MAT.ink, 0.2, 0.13, 0.08, right - 0.12, y + 0.065, 0.02, 0.012).box(MAT.steel, 0.2, 0.03, 0.082, right - 0.12, y + 0.118, 0.02, 0.008)
          .put(MAT.ink, ctx.lathe([[0, .06], [.036, .058], [.044, .05], [.046, 0]]).rotateX(Math.PI / 2), right - 0.12, y + 0.06, 0.055);
      }
      if (r === 1 && free > 0.4) {
        kit.box(MAT.white, 0.19, 0.24, 0.15, right - 0.13, y + 0.12, 0, 0.016)
          .put(MAT.ink, new THREE.CylinderGeometry(0.066, 0.066, 0.008, 36).rotateX(Math.PI / 2), right - 0.13, y + 0.088, 0.076)
          .put(MAT.ink, new THREE.CylinderGeometry(0.03, 0.03, 0.008, 28).rotateX(Math.PI / 2), right - 0.13, y + 0.188, 0.076);
      }
    }
    function decorateTop(kit, y, W) {
      const px = -W / 2 + 0.1, bx = W / 2 - 0.24;
      kit.put(MAT.cream, ctx.lathe([[0, 0], [.052, 0], [.066, .02], [.076, .115], [.068, .115], [.06, .1], [0, .1]]), px, y, 0);
      ctx.vines(kit, px, y + 0.1, 0.01, -1, [0.62, 0.86, 0.5, 0.72, 0.34]);
      kit.box(MAT.olive, 0.3, 0.04, 0.2, bx, y + 0.02, 0, 0.005).box(MAT.cream, 0.27, 0.034, 0.18, bx + 0.01, y + 0.057, 0, 0.005)
        .put(MAT.white, ctx.lathe([[.03, 0], [.056, .036], [.052, .084], [.023, .12], [.02, .146], [.028, .162]], true), bx, y + 0.074, 0);
    }

    place();

    // ---------- DOM: open-book overlay, hover tip, shelf HUD ----------
    function el(tag, id, html) { const e = document.createElement(tag); e.id = id; if (html) e.innerHTML = html; document.body.appendChild(e); return e; }
    const overlay = el("div", "book", '<div class="bk-page bk-left"></div><div class="bk-page bk-right"></div>');
    overlay.setAttribute("aria-hidden", "true");
    const pageL = overlay.querySelector(".bk-left"), pageR = overlay.querySelector(".bk-right");
    const tip = el("div", "shelf-tip"); tip.hidden = true;
    const hud = el("div", "shelf-hud",
      `<span class="lg lg-ui" style="background:${PALETTE.ui[0]}"></span>UI<span class="lg lg-core" style="background:${PALETTE.core[1]}"></span>CORE<span class="sep">·</span><span class="msg"></span>`);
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
    function shelfCamPos() {
      const d = Math.max((size.H + 0.12) / (2 * 0.86 * tanHalf()), (size.W + 0.06) / (2 * 0.94 * tanHalf() * aspect()));
      return new THREE.Vector3(shelfTgt.x, shelfTgt.y, shelfTgt.z + d);
    }
    // where the spine edge of the open book sits (shelf-local): centred in front of the camera
    function readCentre(b) {
      const d = Math.max(b.Hh / (2 * 0.8 * tanHalf()), (2 * BOOK_D) / (2 * 0.94 * tanHalf() * aspect()));
      const c = shelfCamPos(); c.z -= d;
      return c.sub(group.position);
    }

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
      if (sheet) { overlay.style.cssText = "background:" + getComputedStyle(pageL).backgroundColor; return; }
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
      ctx.startTween(shelfCamPos(), shelfTgt.clone(), 1.2, () => { ctx.setMode("shelf"); resize(); backBtn.hidden = false; setHud(true); });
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
    function overShelf(e) { aim(e); return ray.intersectObject(hit, false).length > 0; }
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
      let moved = !!active;
      books.forEach(b => {
        if (b === active) return;
        const want = m === "shelf" && b === hovered ? 1 : 0;
        if (b.hover === want) return;
        b.hover += Math.sign(want - b.hover) * Math.min(Math.abs(want - b.hover), dt * 7);
        b.g.position.z = b.home.z + b.hover * 0.04;
        moved = true;
      });
      if (!active) return moved;
      const was = p;
      p = Math.min(1, Math.max(0, p + dir * dt / OPEN_SECONDS * (dir < 0 ? 1.5 : 1)));
      pose(active);
      if (dir > 0 && was < 0.66 && p >= 0.66) ctx.playSfx("pageOpen", 0.6); // 표지가 열리기 시작할 때
      if (dir > 0 && p >= 1 && !reading) { reading = true; alignBook(); showOverlay(true); }
      else if (reading) alignBook();
      if (dir < 0 && p <= 0) { active.hover = 0; active = null; dir = 0; ctx.setMode("shelf"); setHud(true); ctx.playSfx("thud", 0.4); }
      return moved;
    }

    function resize() {
      if (size !== (ctx.isTall() ? FIT.tall : FIT.wide)) place();
      const m = ctx.getMode();
      if (m !== "shelf" && m !== "book") return;
      camera.position.copy(shelfCamPos()); camera.lookAt(shelfTgt);
    }

    return { pointerUp, pointerMove, back, update, resize, zoomToShelf, books, group };
  }

  window.Shelf = { init };
})();
