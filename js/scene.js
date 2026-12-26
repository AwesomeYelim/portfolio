/* ============================================================
   Yelim Hong — 3D room + retro computer  (Three.js r128)
   ============================================================ */
(function () {
  "use strict";

  const stage = document.getElementById("stage");
  const crt = document.getElementById("crt");
  const crtScreen = document.getElementById("crt-screen");
  const backBtn = document.getElementById("backBtn");
  const soundBtn = document.getElementById("soundBtn");
  const hint = document.getElementById("hint");

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 그림자는 물건이 움직일 때만 다시 그린다
  renderer.shadowMap.autoUpdate = false;
  const redrawShadows = () => { renderer.shadowMap.needsUpdate = true; };
  stage.appendChild(renderer.domElement);

  // ---------- scene / camera ----------
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 100);

  const HOME = {
    pos: new THREE.Vector3(0.85, 1.92, 2.55),
    target: new THREE.Vector3(0, 1.5, -0.08)
  };
  camera.position.copy(HOME.pos);

  // 세로로 긴 화면(휴대폰)과 가로 화면의 첫 구도. 책장은 js/shelf.js 가 같은 기준으로 폭을 바꾼다
  const isTall = () => innerWidth < innerHeight;
  const TOUCH = matchMedia("(pointer: coarse)").matches;
  const LAYOUT = {
    wide: { pos: [0.75, 1.86, 3.5], target: [0.14, 1.4, -0.3], far: 4.2, stool: [-0.34, 0.44], plant: [-1.68, -0.1, 0.96] },
    tall: { pos: [0.36, 2.05, 3.75], target: [0.02, 1.6, -0.4], far: 4.6, stool: [1.35, 0.9], plant: [-0.58, 0.42, 0.62] },
  };

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.15;
  controls.maxDistance = 3.1;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.52;
  controls.minAzimuthAngle = -0.6; controls.maxAzimuthAngle = 0.95; // 벽 뒤로는 못 돌아간다
  controls.rotateSpeed = 0.62;
  controls.enabled = false; // until entered

  // ============================================================
  //  ROOM — 아이보리 벽, 밝은 원목, 식물. 모델 파일 없이 코드로 만든다
  // ============================================================
  // 방 색은 여기서만 고친다. 책장(js/shelf.js)도 같은 재질을 받아 쓴다
  const TONE = {
    wall: 0xf6ecdb, floor: "#dccdb6", plank: "#c9b699", white: 0xfffaf0, cream: 0xe9dfcc, ink: 0x3b352f, steel: 0xe3e1dc, oak: "#e2caa4",
    olive: 0x7c8068, clay: 0xcdbfa9, seat: 0xf1e6d3, sage: 0xa9ad94, leaf: 0x5c8a5c, leafDark: 0x4d7856, glow: 0xffd3a3, sun: 0xffdcb0, sunPower: 1.55, env: 0.46, exposure: 0.92, lamp: 1.9, lantern: 0.95, bulb: 0.75,
  };
  const WALL_Z = -0.82, DESK_TOP = 1.03, RUG_TOP = 0.018;
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  const paint = (hex, roughness = 0.6, metalness = 0, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness, metalness }, extra));
  const MAT = {
    wall: paint(TONE.wall, 0.95), white: paint(TONE.white, 0.5), cream: paint(TONE.cream, 0.8), ink: paint(TONE.ink, 0.6), steel: paint(TONE.steel, 0.26, 1),
    oak: paint(0xffffff, 0.55), olive: paint(TONE.olive, 0.8), sage: paint(TONE.sage, 0.5), clay: paint(TONE.clay, 0.75), seat: paint(TONE.seat, 0.34),
    leaf: paint(TONE.leaf, 0.6, 0, { side: THREE.DoubleSide }), leafDark: paint(TONE.leafDark, 0.6, 0, { side: THREE.DoubleSide }),
  };
  renderer.toneMappingExposure = TONE.exposure;
  scene.background = lin(TONE.wall);

  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  }
  function roundBox(w, h, d, r = 0.008) {
    r = Math.min(r, w * 0.49, h * 0.49, d * 0.49);
    const x = w / 2 - r, y = h / 2 - r, c = Math.min(r, x, y), s = new THREE.Shape(), q = Math.PI / 2;
    s.absarc(x - c, -y + c, c, -q, 0); s.absarc(x - c, y - c, c, 0, q); s.absarc(-x + c, y - c, c, q, 2 * q); s.absarc(-x + c, -y + c, c, 2 * q, 3 * q);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 4 });
    return g.translate(0, 0, r - d / 2);
  }
  // 조각을 재질별로 한 덩어리로 합친다. 물건이 늘어도 그리는 횟수가 거의 안 늘어난다
  function makeKit() {
    const bag = new Map();
    const kit = {
      put(mat, geo, x = 0, y = 0, z = 0, ry = 0) {
        const g = geo.index ? geo.toNonIndexed() : geo;
        if (ry) g.rotateY(ry);
        g.translate(x, y, z);
        if (!bag.has(mat)) bag.set(mat, []);
        bag.get(mat).push(g);
        return kit;
      },
      box: (mat, w, h, d, x, y, z, r) => kit.put(mat, roundBox(w, h, d, r), x, y, z),
      ball: (mat, r, x, y, z) => kit.put(mat, new THREE.SphereGeometry(r, 14, 10), x, y, z),
      rod(mat, from, to, r = 0.011) {
        const a = new THREE.Vector3(...from), dir = new THREE.Vector3(...to).sub(a), len = dir.length();
        const g = new THREE.CylinderGeometry(r, r, len, 12);
        g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())));
        a.addScaledVector(dir, 0.5);
        return kit.put(mat, g, a.x, a.y, a.z);
      },
      build() {
        const out = new THREE.Group();
        bag.forEach((list, mat) => {
          const geo = new THREE.BufferGeometry();
          [["position", 3], ["normal", 3], ["uv", 2]].forEach(([name, size]) => {
            const all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0));
            list.reduce((n, g) => { all.set(g.attributes[name].array, n); return n + g.attributes[name].array.length; }, 0);
            geo.setAttribute(name, new THREE.BufferAttribute(all, size));
          });
          const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; out.add(m);
        });
        bag.clear();
        return out;
      },
    };
    return kit;
  }

  // 금속과 유리에 비칠 가상의 주변. 전체 간접광도 여기서 나온다
  (function buildEnvironment() {
    const env = new THREE.Scene();
    const glow = (w, h, x, y, z, rgb, look) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(...look); env.add(m);
    };
    env.add(new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.66, 0.62, 0.56), side: THREE.BackSide })));
    glow(5, 4.5, -5.8, 0.6, 1.5, [5.4, 5, 4.3], [0, 0, 0]);
    glow(8, 8, 0, 3.9, 0, [1.8, 1.74, 1.64], [0, 0, 0]);
    glow(12, 12, 0, -3.9, 0, [0.42, 0.38, 0.34], [0, 0, 0]);
    glow(1.2, 5, 5.8, 0, 2.5, [2.6, 2.6, 2.8], [0, 0, 0]);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    pm.dispose();
    Object.values(MAT).forEach(m => { m.envMapIntensity = TONE.env; });
    // 흰 물건은 벽보다 한 톤 희게, 잎은 그늘에서 까맣게 죽지 않게
    MAT.white.envMapIntensity *= 1.3; MAT.leaf.envMapIntensity = MAT.leafDark.envMapIntensity = TONE.env * 1.6;
  })();

  MAT.oak.map = canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = TONE.oak; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = Math.random() * h, bow = (Math.random() - .5) * 26;
      x.strokeStyle = `rgba(${Math.random() < .3 ? "255,246,228" : "122,84,46"},${.03 + Math.random() * .08})`; x.lineWidth = .6 + Math.random() * 1.6;
      x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + bow, w * .7, y - bow, w, y + bow * .4); x.stroke();
    }
  });
  MAT.oak.map.wrapS = MAT.oak.map.wrapT = THREE.RepeatWrapping; MAT.oak.map.repeat.set(.4, 1); MAT.oak.map.offset.set(.5, .5);

  (function buildShell() {
    const floorTex = canvasTex(1024, 1024, (x, w, h) => {
      const N = 10, ph = h / N;
      for (let r = 0; r < N; r++) for (let k = -1, px = -((r * 397) % w); px < w; k++) {
        const len = w * (.5 + ((r * 31 + k * 17) % 7) / 14);
        x.fillStyle = TONE.floor; x.fillRect(px, r * ph, len, ph);
        x.globalAlpha = ((r * 13 + k * 29 + 100) % 10) / 34; x.fillStyle = TONE.plank; x.fillRect(px, r * ph, len, ph); x.globalAlpha = 1;
        x.fillStyle = "rgba(110,84,56,.28)"; x.fillRect(px, r * ph, 1.5, ph);
        px += len;
      }
      for (let i = 0; i < 1500; i++) {
        const y = Math.random() * h, a = Math.random() * w; x.strokeStyle = `rgba(120,88,54,${.02 + Math.random() * .05})`;
        x.beginPath(); x.moveTo(a, y); x.lineTo(a + 60 + Math.random() * 240, y + (Math.random() - .5) * 3); x.stroke();
      }
      x.fillStyle = "rgba(110,84,56,.3)"; for (let r = 0; r < N; r++) x.fillRect(0, r * ph, w, 1.5);
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(5, 5);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, envMapIntensity: TONE.env }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    [[0, WALL_Z, 0], [-2.6, 0, Math.PI / 2], [4.3, 0, -Math.PI / 2]].forEach(([x, z, turn]) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), MAT.wall);
      wall.position.set(x, 4, z); wall.rotation.y = turn; wall.receiveShadow = true; scene.add(wall);
    });
  })();

  // 물건이 바닥이나 벽에 닿는 자리의 옅은 그늘
  const shadeTex = canvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(46,34,24,1)"); g.addColorStop(.45, "rgba(46,34,24,.55)"); g.addColorStop(1, "rgba(46,34,24,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  function shade(w, d, x, y, z, opacity = 0.35) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m);
    return m;
  }

  // ============================================================
  //  LIGHTS — 왼쪽 큰 창으로 드는 햇살과 책상 위 조명
  // ============================================================
  const sun = new THREE.DirectionalLight(TONE.sun, TONE.sunPower);
  sun.position.set(-5.8, 3.9, 2.9); sun.target.position.set(0, 1.55, -0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 14;
  sun.shadow.camera.left = -3.6; sun.shadow.camera.right = 3.6;
  sun.shadow.camera.top = 3.6; sun.shadow.camera.bottom = -3.6;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
  scene.add(sun); scene.add(sun.target);
  // 창틀은 화면에 안 그리고 그림자만 남겨서 벽에 창문 모양 햇살을 만든다
  (function buildSunWindow() {
    const hidden = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
    const [y0, y1, z0, z1] = [2.0, 4.05, 0.35, 1.75], x = -2.55;
    [[9, y0, 0, y0 / 2], [9, 9 - y1, 0, y1 + (9 - y1) / 2], [z0 + 6, 9, (z0 - 6) / 2, 4.5], [6 - z1, 9, (6 + z1) / 2, 4.5],
      [z1 - z0, 0.05, (z0 + z1) / 2, y0 + (y1 - y0) * 0.62], [0.05, y1 - y0, (z0 + z1) / 2, (y0 + y1) / 2]].forEach(([d, h, z, y]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, d), hidden);
      m.position.set(x, y, z); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    });
    // 창가에 선 식물. 벽에 잎 그림자만 드리운다
    const kit = makeKit(); plant(kit, -2.25, 2.35, 1.05, 1.25, 9, 1.3, 7, hidden); scene.add(kit.build());
  })();

  const lamp = new THREE.PointLight(lin(TONE.glow), TONE.lamp, 2.6, 2);
  scene.add(lamp);
  // 음악 박자에 맞춰 밝기를 바꿀 재질들. 모델이 만들어질 때 채워진다
  let screenPic = null;
  const bulbMat = new THREE.MeshStandardMaterial({ color: lin(0xf0dcc0), emissive: lin(TONE.glow), emissiveIntensity: TONE.bulb, roughness: 0.35, side: THREE.DoubleSide });

  // ============================================================
  //  FURNITURE
  // ============================================================
  // 크롬 뼈대에 색 판을 끼운 모듈 수납장. fronts[줄][칸] = 재질
  function moduleCabinet(kit, x, z, cols, rows, w, h, d, foot, fronts) {
    const W = cols * w, H = rows * h, x0 = x - W / 2, y0 = foot, zf = z + d / 2, zb = z - d / 2, r = 0.011;
    for (let c = 0; c <= cols; c++) for (const zz of [zf, zb]) {
      kit.rod(MAT.steel, [x0 + c * w, 0, zz], [x0 + c * w, y0 + H, zz], r);
      for (let k = 0; k <= rows; k++) kit.ball(MAT.steel, r * 1.55, x0 + c * w, y0 + k * h, zz);
    }
    for (let k = 0; k <= rows; k++) {
      for (const zz of [zf, zb]) kit.rod(MAT.steel, [x0, y0 + k * h, zz], [x0 + W, y0 + k * h, zz], r);
      for (const xx of [x0, x0 + W]) kit.rod(MAT.steel, [xx, y0 + k * h, zb], [xx, y0 + k * h, zf], r);
    }
    fronts.forEach((row, k) => row.forEach((mat, c) => {
      const cx = x0 + (c + .5) * w, cy = y0 + H - (k + .5) * h;
      kit.box(mat, w - 0.03, h - 0.03, 0.014, cx, cy, zf - 0.004, 0.005);
      kit.rod(MAT.steel, [cx, cy + h * .27, zf], [cx, cy + h * .27, zf + 0.022], 0.011);
      kit.box(mat, w - 0.012, h - 0.012, d - 0.04, cx, cy, z - 0.012, 0.004);
    }));
  }
  function leafGeo(len, wid, droop, cols = 6, rows = 14) {
    const g = new THREE.PlaneGeometry(1, 1, cols, rows), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i) + .5, v = p.getX(i) * 2, w = wid * 5.8 * u * Math.pow(1 - u, 1.45);
      p.setXYZ(i, v * w / 2, len * Math.sin(u * droop) / droop - Math.abs(v) * w * .1, len * (1 - Math.cos(u * droop)) / droop + Math.abs(v) * w * .17);
    }
    g.computeVertexNormals();
    return g;
  }
  // room 은 잎이 넘지 말아야 할 벽 { x, z } 과 책상 { x, y, z }. 부딪힐 잎은 빈 쪽으로 돌린다
  function plant(kit, x, y, z, size, leaves, spread, seed = 1, only, room) {
    const rnd = k => { const s = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < leaves; i++) {
      const f = (i + .5) / leaves, lean = .35 + .75 * f, out = spread * size * (.1 + .34 * f), h = size * (.86 - .5 * f + .08 * rnd(i + 40)), reach = out + size * (.5 * Math.sin(lean) + .12);
      let turn = i * 2.4 + rnd(i) * .6;
      const hits = () => {
        const tx = x + Math.sin(turn) * reach, tz = z + Math.cos(turn) * reach, d = room.desk;
        return tx < room.x || tz < room.z || (d && y + h < d.y && tx > d.x && tz < d.z);
      };
      if (room) for (let k = 0; k < 24 && hits(); k++) turn += .27;
      const at = t => new THREE.Vector3(x + Math.sin(turn) * out * t * t, y + h * t, z + Math.cos(turn) * out * t * t), mat = only || (i % 3 ? MAT.leaf : MAT.leafDark);
      kit.put(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .35, .7, 1].map(at)), 8, size * .0046, 6));
      const g = leafGeo(size * (.4 + rnd(i + 60) * .1), size * (.23 + rnd(i + 80) * .05), 1 + rnd(i + 9) * .5), tip = at(.97);
      g.rotateX(lean); kit.put(mat, g, tip.x, tip.y, tip.z, turn);
    }
  }
  // 선반에서 늘어지는 덩굴. side 가 -1 이면 왼쪽 끝, 1 이면 오른쪽 끝으로 넘어간다
  function vines(kit, x, y, z, side, lengths) {
    lengths.forEach((len, k) => {
      const out = .1 + k * .022, zz = z + (k - (lengths.length - 1) / 2) * .055, wob = t => Math.sin(t * 9 + k * 2) * .014;
      const line = new THREE.CatmullRomCurve3([[0, .02, 0], [side * out * .6, .055, 0], [side * out, .0, 0], [side * out + wob(.3), -len * .35, .01], [side * out + wob(.7), -len * .7, .016], [side * out + wob(1), -len, .012]]
        .map(([a, b, c]) => new THREE.Vector3(x + a, y + b, zz + c)));
      kit.put(MAT.leaf, new THREE.TubeGeometry(line, 26, .0024, 5));
      const n = Math.round(len / .042) + 3;
      for (let i = 1; i <= n; i++) {
        const c = line.getPoint(i / n), g = leafGeo(.062 + .018 * Math.sin(i * 2.1 + k), .05 + .01 * Math.sin(i + k), 1.3, 2, 5);
        g.rotateX(1.5 + .35 * Math.sin(i * 1.7 + k)); kit.put(i % 4 ? MAT.leaf : MAT.leafDark, g, c.x, c.y, c.z, (i % 2 ? .95 : -.95) + .45 * Math.sin(i * 3.1 + k));
      }
    });
  }
  // smooth 를 켜면 점 사이를 곡선으로 이어 옆선이 각지지 않는다
  function lathe(pts, smooth) {
    const line = pts.map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(line).getPoints(36) : line, 40);
  }

  // 부클레 천 스툴. 울퉁불퉁한 결은 범프로 낸다
  const stool = (function buildStool() {
    const fuzz = canvasTex(512, 256, (x, w, h) => {
      x.fillStyle = "#777"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5200; i++) { const v = 70 + Math.random() * 185 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 1.6 + Math.random() * 3.4, 0, 7); x.fill(); }
    });
    fuzz.wrapS = fuzz.wrapT = THREE.RepeatWrapping; fuzz.repeat.set(3, 1.6);
    const kit = makeKit(), cloth = paint(TONE.seat, 0.95, 0, { bumpMap: fuzz, bumpScale: 0.012, envMapIntensity: TONE.env });
    kit.put(cloth, lathe([[0, .2], [.19, .2], [.262, .222], [.288, .29], [.284, .37], [.25, .425], [.17, .444], [0, .45]], true));
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .6, r = .19; kit.put(MAT.oak, new THREE.CylinderGeometry(.021, .015, .2, 16), Math.cos(a) * r, .1, Math.sin(a) * r); }
    const grp = kit.build(); grp.add(shade(0.95, 0.95, 0, 0.021, 0, 0.42)); scene.add(grp);
    return grp;
  })();

  (function buildDesk() {
    const kit = makeKit(), y = DESK_TOP;
    kit.box(MAT.oak, 2.1, 0.042, 0.86, 0, y - 0.021, -0.37, 0.012);
    const x = -0.96, zf = -0.02, zb = -0.72, t = y - 0.06;
    kit.rod(MAT.steel, [x, 0.016, zf], [x, t, zf], 0.016).rod(MAT.steel, [x, 0.016, zb], [x, t, zb], 0.016)
      .rod(MAT.steel, [x, 0.016, zf], [x, 0.016, zb], 0.016).rod(MAT.steel, [x, t, zf], [x, t, zb], 0.016)
      .rod(MAT.steel, [x, t, zb], [0.44, t, zb], 0.012);
    [zf, zb].forEach(z => [0.016, t].forEach(yy => kit.ball(MAT.steel, 0.019, x, yy, z)));
    moduleCabinet(kit, 0.72, -0.38, 1, 3, 0.5, 0.295, 0.68, 0.085, [[MAT.white], [MAT.white], [MAT.sage]]);
    // 데스크 매트, 컵, 잡지
    kit.box(MAT.olive, 1.02, 0.006, 0.5, 0, y + 0.003, -0.2, 0.003);
    kit.put(MAT.white, lathe([[0, 0], [.044, 0], [.052, .012], [.054, .1], [.049, .1], [.046, .02], [0, .018]]), -0.62, y, -0.02)
      .put(MAT.white, new THREE.TorusGeometry(0.03, 0.008, 8, 18), -0.672, y + 0.052, -0.02);
    kit.box(MAT.clay, 0.3, 0.026, 0.22, -0.77, y + 0.013, -0.42, 0.004).box(MAT.white, 0.27, 0.02, 0.2, -0.765, y + 0.036, -0.42, 0.004).box(MAT.olive, 0.24, 0.018, 0.17, -0.775, y + 0.055, -0.425, 0.004);
    kit.put(MAT.cream, lathe([[0, 0], [.036, 0], [.04, .006], [.04, .072], [.036, .072], [.036, .056], [0, .054]]), 0.47, y, -0.1).rod(MAT.ink, [0.47, y + 0.05, -0.1], [0.47, y + 0.068, -0.1], 0.0016);
    scene.add(kit.build());
    shade(0.75, 0.95, 0.72, 0.004, -0.36, 0.5); shade(1.5, 0.35, -0.1, 0.004, -0.76, 0.35);
    shade(0.72, 0.5, 0, y + 0.007, -0.4, 0.45);
  })();

  (function buildLamp() {
    const g = new THREE.Group(), kit = makeKit();
    kit.put(MAT.white, lathe([[0, 0], [.092, 0], [.094, .008], [.05, .02], [.018, .06], [.013, .16], [.014, .27], [.0, .27]]));
    g.add(kit.build());
    const dome = new THREE.Mesh(lathe([[.158, .218], [.163, .224], [.158, .262], [.138, .306], [.1, .34], [.05, .359], [0, .364]]), bulbMat);
    dome.castShadow = true; g.add(dome);
    g.position.set(0.73, DESK_TOP, -0.42); scene.add(g);
    lamp.position.set(0.73, DESK_TOP + 0.2, -0.36);
  })();

  (function buildSide() {
    const kit = makeKit(), x = 1.98, z = -0.52, top = 0.9;
    moduleCabinet(kit, x, z, 2, 2, 0.6, 0.405, 0.5, 0.085, [[MAT.white, MAT.sage], [MAT.white, MAT.white]]);
    // 턴테이블
    kit.box(MAT.white, 0.5, 0.07, 0.38, x - 0.27, top + 0.045, z + 0.01, 0.012)
      .put(MAT.ink, new THREE.CylinderGeometry(0.158, 0.158, 0.014, 48), x - 0.31, top + 0.088, z + 0.01)
      .put(MAT.clay, new THREE.CylinderGeometry(0.052, 0.052, 0.016, 32), x - 0.31, top + 0.089, z + 0.01)
      .rod(MAT.steel, [x - 0.08, top + 0.105, z - 0.12], [x - 0.13, top + 0.105, z + 0.08], 0.006).ball(MAT.steel, 0.02, x - 0.08, top + 0.095, z - 0.12);
    // 화병과 가지
    kit.put(MAT.clay, lathe([[.05, 0], [.08, .045], [.086, .1], [.06, .16], [.027, .2], [.024, .23], [.032, .247]], true), x + 0.34, top + 0.01, z);
    plant(kit, x + 0.34, top + 0.2, z, 0.62, 6, 1.1, 5, null, { x: -9, z: WALL_Z + 0.03 });
    scene.add(kit.build());
    shade(1.6, 0.8, x, 0.004, z + 0.05, 0.5);
  })();

  const floorPlant = (function buildFloorPlant() {
    const kit = makeKit();
    kit.put(MAT.cream, lathe([[0, 0], [.15, 0], [.19, .03], [.215, .36], [.2, .36], [.185, .32], [0, .32]]));
    const [px, pz] = LAYOUT.wide.plant;
    plant(kit, 0, 0.3, 0, 1.3, 15, 1.05, 2, null, { x: -2.38 - px, z: WALL_Z + 0.05 - pz, desk: { x: -1.08 - px, y: DESK_TOP + 0.14, z: 0.1 - pz } });
    const grp = kit.build(); grp.add(shade(0.8, 0.8, 0, 0.004, 0, 0.5)); scene.add(grp);
    return grp;
  })();

  (function buildRug() {
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, RUG_TOP, 72), MAT.cream);
    rug.position.set(-0.1, RUG_TOP / 2, 0.95); rug.receiveShadow = true; scene.add(rug);
  })();

  (function buildCurtain() {
    const g = new THREE.PlaneGeometry(2.6, 4.2, 150, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setZ(i, Math.sin(u * 24 + Math.sin(u * 5)) * .06 + Math.sin(u * 57 + 1) * .012); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: lin(0xf4ecdf), emissive: lin(0xffe6c4), emissiveIntensity: .06, roughness: 1 }));
    m.rotation.y = Math.PI / 2; m.position.set(-2.48, 2.12, 0.62); scene.add(m);
  })();

  (function buildPoster() {
    const w = 0.58, h = 0.8, kit = makeKit();
    [[w, .014, 0, h / 2], [w, .014, 0, -h / 2], [.014, h, w / 2, 0], [.014, h, -w / 2, 0]].forEach(([a, b, x, y]) => kit.box(MAT.ink, a + .014, b, .03, x, y, 0, .003));
    const grp = kit.build();
    // the uploaded character cutout (transparent PNG) sits on the paper
    const tex = new THREE.TextureLoader().load("assets/poster.png");
    tex.encoding = THREE.sRGBEncoding;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.white); paper.receiveShadow = true;
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.345, 0.66), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .85 })); art.position.z = 0.004;
    grp.add(paper, art); grp.position.set(-1.72, 2.36, WALL_Z + 0.018); scene.add(grp);
  })();

  // 사이드보드 위에 늘어뜨린 종이 조명. 살이 층층이 보이게 겉면을 살짝 접는다
  (function buildLantern() {
    const R = 0.29, N = 112, pts = [], at = [2.02, 2.28, -0.36];
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, fold = 1 - .014 * Math.abs(Math.sin(i * Math.PI / 4)); pts.push([Math.sin(a) * R * fold, -Math.cos(a) * R * .84 * fold]); }
    const shell = new THREE.Mesh(lathe(pts), bulbMat); shell.position.set(...at); shell.castShadow = true; scene.add(shell);
    const kit = makeKit(); kit.rod(MAT.ink, [at[0], at[1] + R * .82, at[2]], [at[0], 5, at[2]], 0.003); scene.add(kit.build());
    const light = new THREE.PointLight(lin(TONE.glow), TONE.lantern, 3.4, 2); light.position.set(...at); scene.add(light);
  })();

  // ============================================================
  //  LOAD MODELS
  // ============================================================
  const loadMgr = new THREE.LoadingManager();
  const gltf = new THREE.GLTFLoader(loadMgr);
  let comp = null, screenGroup = null;
  const screenSize = { w: 0.867, h: 0.738 }; // local, pre-scale — the visible glass
  const SCREEN_FILL = 0.72;                   // 확대했을 때 유리가 화면 높이에서 차지하는 비율
  const COMP_SCALE = 0.4;

  // progress -> loader bar
  let pModels = 0;
  function setProgress(p) {
    p = Math.min(100, Math.max(0, p));
    document.getElementById("barFill").style.width = p + "%";
    document.getElementById("pct").textContent = Math.round(p) + "%";
  }
  loadMgr.onProgress = (url, loaded, total) => { setProgress((loaded / total) * 92); };

  function fixMat(o) {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const m = o.material;
    if (m) { m.metalness = 0.0; m.roughness = 0.85; m.transparent = false; m.depthWrite = true; m.emissiveIntensity = 1.0; m.needsUpdate = true; }
  }

  // identity for idle labels — published by desktop.js from data/profile.web.json;
  // falls back to these literals if the data hasn't loaded yet.
  function idLabels() {
    const i = window.__IDENTITY__ || {};
    return {
      name: i.nameMain || "YELIM HONG",
      role: i.sceneRole || "SOFTWARE ENGINEER",
      tags: i.sceneTags || "backend · infra",
    };
  }

  // 모델에서 유리 조각만 떼어 낸다. 그림을 둥근 유리면에 그대로 입혀서 화면이 앞으로 떠 보이지 않는다
  function takeGlass(geo) {
    const idx = Array.from(geo.index.array), uv = geo.attributes.uv, near = new Map(), got = new Set(), todo = [];
    for (let t = 0; t < idx.length; t += 3) {
      const tri = idx.slice(t, t + 3);
      tri.forEach(v => { if (!near.has(v)) near.set(v, []); near.get(v).push(t); });
      if (tri.every(v => uv.getX(v) < 0.43 && uv.getY(v) < 0.48)) { got.add(t); todo.push(t); }
    }
    while (todo.length) { const t = todo.pop(); for (let k = 0; k < 3; k++) near.get(idx[t + k]).forEach(n => { if (!got.has(n)) { got.add(n); todo.push(n); } }); }
    const body = [], glass = [];
    for (let t = 0; t < idx.length; t += 3) (got.has(t) ? glass : body).push(idx[t], idx[t + 1], idx[t + 2]);
    const out = geo.clone(); out.setIndex(glass); geo.setIndex(body);
    return out.toNonIndexed();
  }

  // 방에서 멀리 볼 때의 대기 화면. 확대하면 같은 배경의 OS 가 그 위에 뜬다
  function drawIdle(photo) {
    const id = idLabels(), W = 940, H = 800, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), k = Math.max(W / photo.width, H / photo.height), font = "-apple-system,'Apple SD Gothic Neo','Segoe UI',sans-serif";
    x.drawImage(photo, (W - photo.width * k) * .34, (H - photo.height * k) / 2, photo.width * k, photo.height * k);
    x.textAlign = "center"; x.fillStyle = "#fff"; x.shadowColor = "rgba(16,24,32,.55)"; x.shadowBlur = 22;
    x.font = `700 104px ${font}`; x.fillText(id.name, W / 2, H * .3);
    x.font = `500 38px ${font}`; x.fillText(id.role, W / 2, H * .3 + 62);
    x.shadowBlur = 0; x.fillStyle = "rgba(250,248,244,.86)"; x.beginPath(); x.arc(W / 2 - 150, H * .8, 36, Math.PI / 2, Math.PI * 1.5); x.arc(W / 2 + 150, H * .8, 36, -Math.PI / 2, Math.PI / 2); x.fill();
    x.fillStyle = "#24282c"; x.font = `600 32px ${font}`; x.fillText("CLICK TO ENTER", W / 2, H * .8 + 11);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return t;
  }

  // 확대했을 때 쓰는 사진들. 새 스타일이 라이브에 있을 때만 받는다
  function dressCRT() {
    if (!getComputedStyle(document.documentElement).getPropertyValue("--os-skin").trim()) return;
    [["--os-wall", "wall.jpg"], ["--os-icons", "icons.webp"], ["--os-case", "case.webp"]].forEach(([name, file]) => {
      const url = assetUrl("assets/os/" + file);
      if (name !== "--os-case" || !fullScreen()) new Image().src = url;
      crt.style.setProperty(name, `url("${url}")`);
    });
    if (document.fonts) document.fonts.load("16px VT323");
  }

  // computer
  gltf.load("models/retro_computer.glb", g => {
    comp = new THREE.Group();
    const m = g.scene;
    let glassMesh = null;
    m.traverse(o => {
      if (!o.isMesh) return;
      fixMat(o);
      if (o.material.name === "Part1") glassMesh = o;
    });
    comp.add(m);
    comp.scale.setScalar(COMP_SCALE);
    comp.rotation.y = -Math.PI / 2;  // screen faces +z

    // screen anchor on the glass (drives the camera zoom)
    screenGroup = new THREE.Group();
    screenGroup.position.set(0.25, 0.225, 0);
    screenGroup.rotation.y = Math.PI / 2;        // its +z -> model +x (screen normal)
    m.add(screenGroup);
    comp.updateMatrixWorld(true);
    const geo = takeGlass(glassMesh.geometry);
    geo.applyMatrix4(new THREE.Matrix4().copy(screenGroup.matrixWorld).invert().multiply(glassMesh.matrixWorld));
    const at = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / screenSize.w + .5, at.getY(i) / screenSize.h + .5);
    screenPic = new THREE.MeshBasicMaterial({ color: 0x8a8f90, toneMapped: false });
    // 유리에 비친 창과 조명은 검은 유리 한 겹을 더해서 얹는다
    const shine = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.07, envMapIntensity: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const picMesh = new THREE.Mesh(geo, screenPic), shineMesh = new THREE.Mesh(geo, shine); shineMesh.renderOrder = 2; shine.polygonOffset = true; shine.polygonOffsetFactor = -1; shine.polygonOffsetUnits = -1;
    screenGroup.add(picMesh, shineMesh);
    new THREE.ImageLoader().load(assetUrl("assets/os/wall.jpg"), photo => { screenPic.map = drawIdle(photo); screenPic.color.set(0xffffff); screenPic.needsUpdate = true; });
    dressCRT();

    scene.add(comp);
    // sit computer bottom on desk top, pushed back so the keyboard rests on the surface
    comp.position.set(0, DESK_TOP + 0.006 - new THREE.Box3().setFromObject(comp).min.y, -0.38);
  });

  function refreshHome() {
    const l = isTall() ? LAYOUT.tall : LAYOUT.wide;
    HOME.pos.set(...l.pos); HOME.target.set(...l.target);
    controls.maxDistance = l.far;
    stool.position.set(l.stool[0], RUG_TOP, l.stool[1]);
    floorPlant.position.set(l.plant[0], 0, l.plant[1]); floorPlant.scale.setScalar(l.plant[2]);
    redrawShadows();
    if (!entered) goHome();
  }
  function goHome() { camera.position.copy(HOME.pos); controls.target.copy(HOME.target); }

  loadMgr.onLoad = () => {
    refreshHome();
    renderer.render(scene, camera); // 입장 버튼을 켜기 전에 한 번 그려서, 누른 뒤에 멈칫하지 않게 한다
    setProgress(100);
    document.getElementById("status").textContent = "READY";
    const enter = document.getElementById("enterBtn");
    enter.disabled = false;
    enter.addEventListener("click", enterScene);
    // allow Enter key
    window.addEventListener("keydown", e => {
      if (e.key === "Enter" && !entered && !enter.disabled) enterScene();
    });
    if (location.hash.indexOf("auto") >= 0) setTimeout(enterScene, 60);
    loadShelf();
    loadAudio();
  };

  // ============================================================
  //  ENTER / ZOOM
  // ============================================================
  let entered = false;
  let mode = "orbit"; // orbit | toScreen | screen | toHome | toShelf | shelf | book
  const tween = { active: false, t: 0, dur: 1.15, fromPos: new THREE.Vector3(), toPos: new THREE.Vector3(),
    fromTgt: new THREE.Vector3(), toTgt: new THREE.Vector3(), onDone: null };

  function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function startTween(toPos, toTgt, dur, onDone) {
    tween.fromPos.copy(camera.position);
    tween.fromTgt.copy(controls.target);
    tween.toPos.copy(toPos); tween.toTgt.copy(toTgt);
    tween.t = 0; tween.dur = dur || 1.15; tween.active = true; tween.onDone = onDone || null;
  }

  function enterScene() {
    if (entered) return; entered = true;
    setMusic(true);
    playClick();
    document.getElementById("loader").classList.add("gone");
    document.body.classList.add("entered");
    if (location.hash.indexOf("auto") >= 0) {       // verification helper
      const st = document.getElementById("stage"); st.style.transition = "none"; st.style.opacity = "1";
      document.getElementById("loader").style.display = "none";
      controls.enabled = true; return;
    }
    setTimeout(() => { controls.enabled = true; }, 1100);
  }

  // screen world frame helpers
  const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3();
  function screenFrame() {
    screenGroup.updateWorldMatrix(true, false);
    const wp = new THREE.Vector3().setFromMatrixPosition(screenGroup.matrixWorld);
    const nrm = new THREE.Vector3(0, 0, 1).transformDirection(screenGroup.matrixWorld).normalize();
    const up = new THREE.Vector3(0, 1, 0).transformDirection(screenGroup.matrixWorld).normalize();
    const right = new THREE.Vector3(1, 0, 0).transformDirection(screenGroup.matrixWorld).normalize();
    return { wp, nrm, up, right, w: screenSize.w * COMP_SCALE, h: screenSize.h * COMP_SCALE };
  }

  function arriveScreen() {
    mode = "screen";
    camera.up.set(0, 1, 0);
    const f2 = screenFrame();
    const D2 = f2.h / (2 * SCREEN_FILL * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    camera.position.copy(f2.wp.clone().add(f2.nrm.clone().multiplyScalar(D2)));
    camera.lookAt(f2.wp);
    Desktop.mount(crtScreen);
    alignCRT();
    document.body.classList.add("at-screen");
    crt.classList.add("live"); crt.setAttribute("aria-hidden", "false");
    backBtn.hidden = false;
    Desktop.boot();
  }

  function zoomToScreen() {
    if (mode !== "orbit") return;
    const f = screenFrame();
    const D = f.h / (2 * SCREEN_FILL * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    const toPos = f.wp.clone().add(f.nrm.clone().multiplyScalar(D));
    controls.enabled = false;
    mode = "toScreen";
    if (window.__fadeAmbience) window.__fadeAmbience(); // duck room ambience when entering the monitor
    startTween(toPos, f.wp.clone(), 1.2, arriveScreen);
  }

  function zoomHome() {
    if (mode !== "screen") return;
    crt.classList.remove("live"); crt.setAttribute("aria-hidden", "true");
    document.body.classList.remove("at-screen");
    backBtn.hidden = true;
    mode = "toHome";
    if (window.__fadeAmbience) window.__fadeAmbience(); // restore room ambience when leaving the monitor
    startTween(HOME.pos.clone(), HOME.target.clone(), 1.05, () => {
      mode = "orbit"; controls.enabled = true;
      controls.target.copy(HOME.target);
    });
  }

  // 확대 시점은 늘 같아서 유리 구멍의 자리와 크기는 창 높이에만 비례한다. case.webp 를 뽑을 때 잰 값이다
  const HOLE = { w: 0.8403, h: 0.7146, top: 0.1451 };
  // 세로 화면이나 낮은 화면에서는 모니터 안이 너무 작아서 화면 전체에 띄운다
  function fullScreen() { return isTall() || innerHeight < 480; }
  function alignCRT() {
    const full = fullScreen(), H = innerHeight;
    crt.classList.toggle("full", full);
    const box = full ? [5, 56, innerWidth - 10, H - 63] : [(innerWidth - H * HOLE.w) / 2, H * HOLE.top, H * HOLE.w, H * HOLE.h];
    ["left", "top", "width", "height"].forEach((side, i) => { crt.style[side] = box[i] + "px"; });
  }

  // ============================================================
  //  INTERACTION
  // ============================================================
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downXY = null;

  // 효과음과 배경음이 같이 쓰는 소리 장치. 사용자가 누르기 전에는 멈춰 있고, 누르는 동작 안에서 wakeSound 로 깨운다
  let soundCtx = null, soundStale = false;
  function openSound() {
    if (!soundCtx) { soundCtx = new (window.AudioContext || window.webkitAudioContext)(); soundCtx.onstatechange = showMusic; }
    return soundCtx;
  }
  function wakeSound() {
    if (!soundCtx || document.hidden) return;
    // 아이폰은 다른 앱에 다녀오면 켜져 있다고 하면서 소리를 안 내기도 한다. 그때는 껐다가 다시 켠다
    if (soundStale) { soundStale = false; soundCtx.suspend().catch(() => {}); } else if (soundCtx.state === "running") return;
    soundCtx.resume().catch(() => {});
  }
  ["pointerup", "touchend", "click", "keydown"].forEach(type => addEventListener(type, wakeSound, { capture: true, passive: true }));
  // 휴대폰에서는 화면이 가려지면 멈추고, 돌아오면 바로 한 번, 처음 만질 때 한 번 더 깨운다
  if (TOUCH) document.addEventListener("visibilitychange", () => {
    if (!soundCtx) return;
    if (document.hidden) soundCtx.suspend().catch(() => {}); else { soundStale = true; wakeSound(); soundStale = true; }
  });

  // 효과음은 공용 라이브러리(js/sfx.js)의 실제 녹음을 쓴다. 첫 화면에서 미리 받아 두어 ENTER 부터 소리가 난다
  const SFX_VOL = TOUCH ? 0.9 : 0.3;
  let sfx = null, sfxLoading = false;
  async function loadSfx() {
    if (sfxLoading) return; sfxLoading = true;
    try {
      const ctx = openSound();
      const out = ctx.createGain(); out.gain.value = SFX_VOL; out.connect(ctx.destination);
      const { createSfx } = await import(assetUrl("js/sfx.js"));
      const kit = createSfx(ctx, out, assetUrl("assets/sfx/"));
      await kit.ready;
      sfx = kit;
    } catch (e) { console.warn("sfx load failed:", e); }
  }
  function playSfx(name, vol = 0.5) {
    if (!sfx) return;
    wakeSound();
    sfx.play(name, soundCtx.currentTime + 0.02, { vol });
  }
  function playClick() { playSfx("uiClick"); }
  window.__click = playClick;
  renderer.domElement.addEventListener("pointerdown", e => { downXY = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", e => {
    if (!downXY) return;
    const moved = Math.hypot(e.clientX - downXY[0], e.clientY - downXY[1]);
    downXY = null;
    if (moved > (TOUCH ? 12 : 6)) return;               // it was a drag
    if (mode !== "shelf" && mode !== "book") playClick(); // 책장 앞에서는 shelf.js 가 책 소리를 낸다
    if (mode !== "orbit" || !comp) { if (shelf) shelf.pointerUp(e); return; }
    ndc.x = (e.clientX / innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / innerHeight) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(comp, true).length) zoomToScreen();
    else if (shelf) shelf.pointerUp(e);
  });
  // hover cursor over the monitor
  renderer.domElement.addEventListener("pointermove", e => {
    const shelfCursor = shelf && shelf.pointerMove(e);
    if (shelfCursor) { renderer.domElement.style.cursor = shelfCursor; return; }
    if (mode !== "orbit" || !comp) { return; }
    ndc.x = (e.clientX / innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / innerHeight) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    renderer.domElement.style.cursor = ray.intersectObject(comp, true).length ? "pointer" : "grab";
  });

  backBtn.addEventListener("click", () => { playClick(); if (!(shelf && shelf.back())) zoomHome(); });
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (mode === "screen") zoomHome(); else if (shelf) shelf.back();
  });

  // ============================================================
  //  AMBIENCE — 배경 음악. Joth 의 "Funked Up"(CC0) 녹음을 반복 재생한다.
  //  ♪ 를 처음 누를 때 불러온다. 브라우저 자동 재생 정책 때문에 사용자 동작 뒤에만 튼다.
  // ============================================================
  // scene.js may be served from a CDN (live) or the dev server (local); resolve
  // the asset relative to THIS script's own URL so both work without a hard-code.
  const SELF = document.currentScript || document.querySelector('script[src*="scene.js"]');
  const ASSET_BASE = SELF && SELF.src ? new URL("../", SELF.src).href : "./";
  const assetUrl = (rel) => new URL(rel, ASSET_BASE).href;

  // ============================================================
  //  BOOKSHELF — js/shelf.js, loaded from the same base as this script so it
  //  works both locally and from the CDN without a second <script> tag.
  // ============================================================
  let shelf = null;
  // 모델과 같이 받기 시작해서, 방이 준비되면 바로 책장을 만든다
  const shelfCode = new Promise((done, fail) => {
    const s = document.createElement("script");
    s.src = assetUrl("js/shelf.js"); s.onload = done; s.onerror = fail;
    document.head.appendChild(s);
  });
  loadSfx();
  function loadShelf() {
    shelfCode.then(() => window.Shelf.init({
      scene, camera, controls, renderer, backBtn, HOME, startTween, playSfx, isTall, MAT, WALL_Z, makeKit, canvasTex, lathe, vines,
      getMode: () => mode, setMode: (m) => { mode = m; },
    })).then(api => { shelf = api; window.__shelf = api; redrawShadows(); }, () => console.warn("shelf load failed"));
  }

  const AMBIENCE_URL = "assets/audio/funked-up.mp3";
  // 이 mp3 는 앞 528샘플, 뒤 2372샘플이 인코더가 붙인 빈 구간이고 그 사이가 실제 곡이다
  const AMBIENCE_LEAD = 528 / 44100, AMBIENCE_LOOP = 2919724 / 44100;
  // 휴대폰 스피커는 낮은 음을 거의 못 내서 PC 음량으로는 안 들린다
  const AMBIENCE_VOL = TOUCH ? 0.5 : 0.15;
  // 모니터 화면을 볼 때는 끄지 않고, 방 너머에서 들리듯 낮은 음만 작게 남긴다
  const AMBIENCE_FAR_VOL = TOUCH ? 0.25 : 0.05, AMBIENCE_FAR_HZ = TOUCH ? 1800 : 600;
  let audio = null, audioOn = false, audioJob = null;
  // ramp the ambience bus toward a target volume and tone (no-op until audio is loaded)
  function fadeAmbience(to, ramp = 0.8) {
    if (!audio) return;
    const now = audio.ctx.currentTime;
    audio.gain.gain.cancelScheduledValues(now);
    audio.gain.gain.setValueAtTime(Math.max(0.0001, audio.gain.gain.value), now);
    audio.gain.gain.linearRampToValueAtTime(Math.max(0.0001, to.vol), now + ramp);
    // 필터를 샘플레이트의 절반에 두면 소리가 그대로 지나간다
    const cut = audio.lowpass.frequency;
    cut.cancelScheduledValues(now);
    cut.setValueAtTime(cut.value, now);
    cut.exponentialRampToValueAtTime(to.far ? AMBIENCE_FAR_HZ : audio.ctx.sampleRate / 2, now + ramp);
  }
  // target level and tone given user toggle + whether we're zoomed into the monitor
  function ambienceTarget() {
    const far = mode === "screen" || mode === "toScreen";
    return { vol: !audioOn ? 0.0001 : far ? AMBIENCE_FAR_VOL : AMBIENCE_VOL, far };
  }
  // 곡의 낮은 음(킥·베이스)이 평소보다 셀 때 0~1 로 올라갔다가 서서히 내려온다. 음악이 꺼져 있으면 0
  const BEAT_OK = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let beatAvg = 0, beatAge = 0, beat = 0;
  function ambienceBeat(dt) {
    let hit = 0;
    if (BEAT_OK && audio && audioOn) {
      audio.analyser.getByteFrequencyData(audio.bins);
      const low = (audio.bins[1] + audio.bins[2] + audio.bins[3]) / 765;
      // 막 켰을 때는 비교할 '평소'가 없어서 모든 소리가 센 박자로 보인다.
      // 소리가 나오기 시작한 뒤 지금까지의 평균과 비교하다가 1.5초쯤부터 최근 평균으로 넘어가고, 반응은 1초에 걸쳐 연다
      if (low > 0) beatAge += dt;
      if (beatAge > 0) beatAvg += (low - beatAvg) * Math.max(dt / beatAge, 1 - Math.exp(-dt / 1.5));
      hit = Math.min(1, Math.max(0, (low - beatAvg) * 6)) * Math.min(1, beatAge);
    }
    beat = hit > beat ? hit : beat + (hit - beat) * (1 - Math.exp(-dt / 0.22));
    return beat;
  }
  // 음악 파일은 한 번만 받는다. 실패하면 OFF 로 돌리고 다음에 누를 때 다시 받는다
  function loadAudio() {
    return audioJob || (audioJob = initAudio().then(a => { audio = a; }, e => {
      console.warn("ambience load failed:", e); audioJob = null; setMusic(false);
    }));
  }
  function setMusic(on) {
    audioOn = on;
    // 아이폰은 무음 모드에서 웹 페이지 소리를 막는다. 음악을 켠 동안에는 음악 앱처럼 재생이라고 알려서 들리게 한다
    if (navigator.audioSession) navigator.audioSession.type = on ? "playback" : "auto";
    wakeSound();
    if (on && !audio) loadAudio().then(showMusic);
    showMusic();
  }
  function showMusic() {
    fadeAmbience(ambienceTarget());
    // 실제로 소리가 나갈 때만 ON 으로 보여 준다
    soundBtn.querySelector("span").textContent = !audioOn ? "OFF" : audio && soundCtx.state === "running" ? "ON" : "···";
  }
  soundBtn.addEventListener("click", () => { setMusic(!audioOn); playClick(); });
  // expose so the zoom transitions can mute/restore the room ambience
  window.__fadeAmbience = () => fadeAmbience(ambienceTarget());
  async function initAudio() {
    const ctx = openSound();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(ctx.destination);
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.Q.value = 0.7;
    lowpass.frequency.value = ctx.sampleRate / 2;
    lowpass.connect(gain);
    // 조명 반응용. 음량·필터를 거치기 전의 곡을 본다
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.5;
    analyser.minDecibels = -70;
    analyser.maxDecibels = -10;
    const isDev = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    const res = await fetch(assetUrl(AMBIENCE_URL) + (isDev ? "?t=" + Date.now() : ""));
    if (!res.ok) throw new Error("HTTP " + res.status);
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    // 브라우저가 빈 구간을 안 잘라 줬으면 건너뛰고 실제 길이만큼만 반복한다. 안 그러면 반복 지점에서 박자가 끊긴다
    // 구간은 버퍼의 샘플 경계에 맞춘다. 어긋나면 재생 내내 보간이 걸려 고음이 깎인다
    const snap = (sec) => Math.round(sec * buf.sampleRate) / buf.sampleRate;
    const lead = buf.duration - AMBIENCE_LOOP > 0.001 ? snap(AMBIENCE_LEAD) : 0;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = lead;
    src.loopEnd = lead + snap(AMBIENCE_LOOP);
    src.connect(lowpass);
    src.connect(analyser);
    src.start(0, lead);
    return { ctx, gain, lowpass, analyser, bins: new Uint8Array(analyser.frequencyBinCount) };
  }

  // ============================================================
  //  RENDER LOOP
  // ============================================================
  const clock = new THREE.Clock();
  let stillAt = 0, covered = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = clock.getDelta();
    if (tween.active) {
      tween.t += dt / tween.dur;
      const k = easeInOut(Math.min(1, tween.t));
      camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
      controls.target.lerpVectors(tween.fromTgt, tween.toTgt, k);
      camera.lookAt(controls.target);
      if (tween.t >= 1) { tween.active = false; if (tween.onDone) tween.onDone(); }
    } else if (mode === "orbit") {
      controls.update();
    }
    if (shelf && shelf.update(dt)) redrawShadows();
    // gentle lamp flicker. 음악이 켜져 있으면 박자에 맞춰 스탠드와 모니터가 조금 더 밝아진다
    const pulse = ambienceBeat(dt);
    lamp.intensity = TONE.lamp * (1 + 0.35 * pulse);
    bulbMat.emissiveIntensity = TONE.bulb * (1 + 0.5 * pulse);
    if (screenPic && screenPic.map) screenPic.color.setScalar(1 + 0.12 * pulse);
    // 첫 화면이 방을 덮고 있는 동안에는 30장에 한 번만 그린다. 계속 그리면 모델을 받는 동안 기기가 밀린다
    if (!entered && covered++ % 30) return;
    // 컴퓨터 화면을 볼 때는 뒤의 방이 흐릿하게 멈춰 있으므로 다시 그리지 않는다
    if (mode === "screen" && stillAt === innerWidth * 1e5 + innerHeight) return;
    stillAt = mode === "screen" ? innerWidth * 1e5 + innerHeight : 0;
    renderer.render(scene, camera);
  }
  frame();
  // expose for verification screenshots (rAF throttles in bg iframes)
  window.__render = () => renderer.render(scene, camera);
  window.__zoom = zoomToScreen; window.__home = zoomHome;
  window.__forceScreen = () => { mode = "orbit"; controls.enabled = false; arriveScreen(); renderer.render(scene, camera); };
  window.__dbg = { camera, controls, get comp() { return comp; }, get sg() { return screenGroup; }, screenFrame, scene, COMP_SCALE };

  let wasTall = isTall();
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    if (isTall() !== wasTall) { wasTall = !wasTall; refreshHome(); if (mode === "orbit") goHome(); } // 휴대폰을 돌렸을 때
    if (mode === "screen") alignCRT();
    if (shelf) shelf.resize();
    redrawShadows();
  });

  // if the tab was backgrounded mid-transition, rAF/timers freeze — snap to done on return
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    clock.getDelta();              // discard the huge accumulated delta
    if (tween.active) tween.t = 1; // finish any frozen camera move cleanly next frame
  });
})();
