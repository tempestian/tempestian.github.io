(() => {
  const $ = id => document.getElementById(id);
  const V = window.VAKA;
  const KEY = 'tp_dedektif_v2';
  const OVERPASS_QUERY =
    '[out:json];(way[building](40.978,29.021,40.987,29.030);way[highway](40.978,29.021,40.987,29.030););out geom;';

  const TOTAL_CLUES = V ? Object.keys(V.ev).length : 0;
  const wrap = $('dtCanvasWrap');
  const stageCard = $('dtStageCard');
  const box = $('box');
  const goalEl = $('goal');
  const evCountEl = $('evCount');
  const actBtn = $('act');
  const bookBtn = $('book');
  const resetBtn = $('resetBtn');
  const fsBtn = $('fsBtn');
  const miniCanvas = $('mini');
  const joy = $('joy');
  const knob = $('knob');

  function freshState() {
    return { ev: [], ok: {}, done: 0 };
  }

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY));
      if (parsed && Array.isArray(parsed.ev) && parsed.ok && typeof parsed.ok === 'object') {
        return {
          ev: parsed.ev.filter(k => typeof k === 'string' && V && Object.prototype.hasOwnProperty.call(V.ev, k)),
          ok: parsed.ok,
          done: parsed.done ? 1 : 0
        };
      }
    } catch (e) {}
    return freshState();
  }

  let S = loadState();
  let lockHandler = null;
  let started = false;
  let near = null;

  const has = k => S.ev.includes(k);
  const add = k => {
    if (k && !has(k)) S.ev.push(k);
  };

  function target() {
    if (S.done) return null;
    return (
      V.spots.find(s => !S.ok[s.id]) ||
      (V.birlestir.every(c => has(c[2])) ? V.spots[0] : null)
    );
  }

  function updateHud() {
    const t = target();
    goalEl.textContent = S.done
      ? 'Vaka çözüldü.'
      : t
        ? 'Hedef: ' + t.ad
        : 'Defteri aç, delilleri ikişer birleştir.';
    if (evCountEl) {
      evCountEl.textContent = `Delil: ${S.ev.length}/${TOTAL_CLUES}`;
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {}
    updateHud();
  }

  function closeBox() {
    box.hidden = true;
    lockHandler = null;
  }

  function show(title, text, opts = [], cfg = {}) {
    lockHandler = typeof cfg.onKey === 'function' ? cfg.onKey : null;
    box.textContent = '';
    box.hidden = false;

    if (title) {
      const h = document.createElement('h2');
      h.className = 'dt-box-title';
      h.textContent = title;
      box.append(h);
    }

    if (text) {
      const p = document.createElement('p');
      p.className = 'dt-box-text';
      p.textContent = text;
      box.append(p);
    }

    if (opts.length) {
      const list = document.createElement('div');
      list.className = cfg.keys ? 'dt-box-opts dt-keys' : 'dt-box-opts';
      for (const opt of opts) {
        const label = opt[0];
        const fn = opt[1];
        const meta = opt[2] || {};
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dt-box-btn' + (meta.selected ? ' on' : '');
        btn.textContent = label;
        btn.onclick = () => {
          closeBox();
          fn();
        };
        list.append(btn);
      }
      box.append(list);
    }

    const foot = document.createElement('div');
    foot.className = 'dt-box-foot';

    if (Array.isArray(cfg.extras)) {
      for (const [label, fn] of cfg.extras) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dt-box-btn';
        btn.textContent = label;
        btn.onclick = () => {
          closeBox();
          fn();
        };
        foot.append(btn);
      }
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dt-box-btn';
    closeBtn.textContent = cfg.closeLabel || 'Kapat';
    closeBtn.onclick = closeBox;
    foot.append(closeBtn);
    box.append(foot);
  }

  function showErrorWithReload(message) {
    goalEl.textContent = message;
    show('Hata', message, [
      ['Sayfayı yenile', () => location.reload()]
    ]);
  }

  if (!V || typeof THREE === 'undefined') {
    showErrorWithReload('Oyun motoru (Three.js) yüklenemedi. Bağlantını kontrol edip sayfayı yenile.');
    return;
  }

  function done(s) {
    S.ok[s.id] = 1;
    add(s.give);
    save();
    show(s.ad, s.talk);
  }

  function lock(s, code = '') {
    const enterDigit = d => {
      const next = code + d;
      if (next.length < 4) return lock(s, next);
      if (next === s.lock) return done(s);
      show(s.ad, 'Açılmadı. İpuçlarını defterden kontrol et.', [
        ['Tekrar dene', () => lock(s)]
      ]);
    };

    const backspace = () => {
      if (code.length > 0) lock(s, code.slice(0, -1));
    };

    const extras = code.length > 0 ? [['Sil', backspace]] : [];

    show(
      s.ad,
      'Şifre: ' + code.padEnd(4, '•'),
      [...'1234567890'].map(d => [d, () => enterDigit(d)]),
      {
        keys: true,
        extras,
        onKey: e => {
          if (/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            enterDigit(e.key);
            return true;
          }
          if (e.key === 'Backspace') {
            e.preventDefault();
            backspace();
            return true;
          }
          return false;
        }
      }
    );
  }

  function resetGame() {
    S = freshState();
    save();
    if (spots.length) {
      me.position.set(spots[0].x + 2, 0, spots[0].z);
      if (hit(me.position.x, me.position.z)) me.position.x -= 2;
    }
    show('Oyun Sıfırlandı', 'Vaka en baştan başlatıldı. Büroya gidip Aysel Hanım ile konuş.');
  }

  function final(i = 0) {
    if (i === V.son.length) {
      S.done = 1;
      save();
      return show('Vaka Kapandı', V.bitis, [
        ['Baştan oyna', resetGame]
      ]);
    }
    const [q, opts, ans] = V.son[i];
    show(
      `Sonuç (${i + 1}/${V.son.length})`,
      q,
      opts.map((t, j) => [
        t,
        () =>
          j === ans
            ? final(i + 1)
            : show('Olmadı', 'Delillerin bunu desteklemiyor.', [
                ['Tekrar düşün', () => final(i)]
              ])
      ])
    );
  }

  function act(s) {
    if (S.done) {
      return show('Vaka Kapandı', V.bitis, [
        ['Baştan oyna', resetGame]
      ]);
    }
    if (
      s === V.spots[0] &&
      V.spots.every(x => S.ok[x.id]) &&
      V.birlestir.every(c => has(c[2]))
    ) {
      return final();
    }
    if (S.ok[s.id]) return show(s.ad, s.talk);
    const t = target();
    if (s !== t) return show(s.ad, 'Şimdilik burada yapacak bir şey yok.');
    if (s.lock) return lock(s);
    if (s.lie) {
      return show(
        s.ad,
        s.lie + '\n\n(Yalan söylüyorsa bir delil sun.)',
        S.ev.map(k => [
          V.ev[k],
          () =>
            k === s.want
              ? done(s)
              : show(s.ad, 'Bu onu etkilemedi.', [
                  ['Geri', () => act(s)]
                ])
        ])
      );
    }
    done(s);
  }

  function book(sel) {
    if (!S.ev.length) {
      return show('Delil Defteri', 'Defter boş. Önce ipucu topla.');
    }
    show(
      'Delil Defteri',
      sel
        ? 'Şimdi birleştirmek için ikinci bir delil seç.'
        : 'Birleştirmek için iki delil seç.',
      S.ev.map(k => [
        (k === sel ? '✓ ' : '') + V.ev[k],
        () => {
          if (!sel || sel === k) return book(k);
          const combo = V.birlestir.find(
            c => (c[0] === k && c[1] === sel) || (c[0] === sel && c[1] === k)
          );
          if (!combo) {
            return show('Delil Defteri', 'Bu ikisinden sonuç çıkmadı.', [
              ['Deftere dön', () => book()]
            ]);
          }
          if (has(combo[2])) {
            return show('Delil Defteri', 'Bu çıkarımı zaten yaptın.', [
              ['Deftere dön', () => book()]
            ]);
          }
          add(combo[2]);
          save();
          show('Yeni Çıkarım', V.ev[combo[2]], [
            ['Deftere dön', () => book()]
          ]);
        },
        { selected: k === sel }
      ])
    );
  }

  bookBtn.onclick = () => book();
  resetBtn.onclick = () =>
    show('İlerlemeyi Sıfırla', 'İlerlemeyi sıfırlamak istiyor musun? Tüm deliller silinecek.', [
      ['Evet, sıfırla', resetGame]
    ], { closeLabel: 'Vazgeç' });

  // Fullscreen toggle
  function toggleFullscreen() {
    if (!stageCard.requestFullscreen) return;
    if (document.fullscreenElement === stageCard) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageCard.requestFullscreen().catch(() => {});
    }
  }
  if (fsBtn) {
    if (!document.fullscreenEnabled) {
      fsBtn.hidden = true;
    } else {
      fsBtn.onclick = toggleFullscreen;
    }
  }

  // ========================================================================
  // THREE.JS SCENE & THEME SYNC
  // ========================================================================
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14131d);
  scene.fog = new THREE.Fog(0x14131d, 90, 260);

  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 600);
  const R = new THREE.WebGLRenderer({ antialias: true });
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  R.domElement.className = 'dt-webgl';
  wrap.prepend(R.domElement);

  const hemiLight = new THREE.HemisphereLight(0xbfd8ff, 0x2b283d, 1);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffffff, 0.4);
  sunLight.position.set(1, 2, 1);
  scene.add(sunLight);

  function resize() {
    const w = Math.max(1, wrap.clientWidth);
    const h = Math.max(1, wrap.clientHeight);
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(wrap);
  }
  window.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', () => {
    resize();
    if (fsBtn) {
      const isFs = document.fullscreenElement === stageCard;
      fsBtn.setAttribute('aria-label', isFs ? 'Tam Ekrandan Çık' : 'Tam Ekran');
      fsBtn.title = isFs ? 'Tam Ekrandan Çık' : 'Tam Ekran';
    }
  });
  resize();

  function parseCssColor(val, fallback) {
    const s = (val || '').trim();
    if (!s) return new THREE.Color(fallback);
    try {
      return new THREE.Color(s);
    } catch (e) {
      return new THREE.Color(fallback);
    }
  }

  const wallMaterials = [
    new THREE.MeshLambertMaterial({ color: 0x6d5f9e, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: 0x4f7d8f, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ color: 0x8a6a6a, side: THREE.DoubleSide })
  ];
  const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x2b2d3d, side: THREE.DoubleSide });
  const roadMaterial = new THREE.MeshLambertMaterial({ color: 0x555a70, side: THREE.DoubleSide });
  const playerBodyMat = new THREE.MeshLambertMaterial({ color: 0x58b9ff });
  const npcBodyMat = new THREE.MeshLambertMaterial({ color: 0xa78bfa });
  const propMat = new THREE.MeshLambertMaterial({ color: 0xf5c542 });
  const propRingMat = new THREE.MeshBasicMaterial({
    color: 0xf5c542,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xf5c542,
    transparent: true,
    opacity: 0.35
  });

  const themePalette = {
    roadMini: '#8b90a8',
    playerMini: '#58b9ff',
    targetMini: '#f5c542'
  };

  function applyTheme() {
    const cs = getComputedStyle(document.documentElement);
    const isLight = document.documentElement.dataset.theme === 'light';
    const bg = parseCssColor(cs.getPropertyValue('--bg'), isLight ? '#fce4ec' : '#14131d');
    const surface = parseCssColor(cs.getPropertyValue('--surface'), isLight ? '#f4e8ee' : '#222030');
    const surface2 = parseCssColor(cs.getPropertyValue('--surface-2'), isLight ? '#e8d4de' : '#2b283d');
    const accent = parseCssColor(cs.getPropertyValue('--accent'), '#58b9ff');
    const gold = parseCssColor(cs.getPropertyValue('--gold'), '#f5c542');
    const frameBg = parseCssColor(cs.getPropertyValue('--frame-bg'), '#58b9ff');
    const frameAlt = parseCssColor(cs.getPropertyValue('--frame-bg-alt'), '#a78bfa');

    scene.background = bg;
    scene.fog.color.copy(bg);

    if (isLight) {
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.copy(surface2);
      hemiLight.intensity = 1.05;
      sunLight.intensity = 0.55;
      groundMaterial.color.copy(surface).lerp(bg, 0.35);
      roadMaterial.color.copy(surface2).lerp(new THREE.Color(0x555a70), 0.45);
      wallMaterials[0].color.copy(frameBg).lerp(surface, 0.45);
      wallMaterials[1].color.copy(frameAlt).lerp(surface, 0.45);
      wallMaterials[2].color.copy(surface2).lerp(new THREE.Color(0x8a7980), 0.4);
    } else {
      hemiLight.color.setHex(0xbfd8ff);
      hemiLight.groundColor.copy(surface2);
      hemiLight.intensity = 1.0;
      sunLight.intensity = 0.38;
      groundMaterial.color.copy(surface2).lerp(bg, 0.4);
      roadMaterial.color.copy(surface2).lerp(new THREE.Color(0x8087a6), 0.35);
      wallMaterials[0].color.copy(frameAlt).lerp(surface, 0.52);
      wallMaterials[1].color.copy(frameBg).lerp(surface, 0.58);
      wallMaterials[2].color.copy(surface).lerp(new THREE.Color(0x8a6a6a), 0.5);
    }

    playerBodyMat.color.copy(accent);
    npcBodyMat.color.copy(frameAlt);
    propMat.color.copy(gold);
    propRingMat.color.copy(gold);
    beamMat.color.copy(gold);

    const ink3 = cs.getPropertyValue('--ink3').trim();
    const ink2 = cs.getPropertyValue('--ink2').trim();
    themePalette.roadMini = isLight ? ink2 || '#4a3f54' : ink3 || '#8b90a8';
    themePalette.playerMini = cs.getPropertyValue('--accent').trim() || '#58b9ff';
    themePalette.targetMini = cs.getPropertyValue('--gold').trim() || '#f5c542';
  }

  applyTheme();
  document.addEventListener('themechange', applyTheme);

  const xz = (lat, lon) => [(lon - 29.0255) * 84000, (40.9825 - lat) * 111320];

  function addMeshFromPositions(pos, material) {
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    scene.add(m);
    return m;
  }

  const blocks = [];
  const roads = [];
  const spots = [];
  const propMarkers = [];

  function createPerson(material) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.3, 8), material);
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.38),
      new THREE.MeshLambertMaterial({ color: 0xe8b995 })
    );
    body.position.y = 0.65;
    head.position.y = 1.65;
    g.add(body, head);
    scene.add(g);
    return g;
  }

  function createPropMarker() {
    const g = new THREE.Group();
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.58, 0.45, 8),
      new THREE.MeshLambertMaterial({ color: 0x3b3852 })
    );
    pedestal.position.y = 0.225;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), propMat);
    gem.position.y = 1.15;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.92, 20), propRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(pedestal, gem, ring);
    g.userData.gem = gem;
    scene.add(g);
    propMarkers.push(gem);
    return g;
  }

  const me = createPerson(playerBodyMat);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 60, 10), beamMat);
  beam.visible = false;
  scene.add(beam);

  const inside = (x, z, p) => {
    let r = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [a, b] = p[i];
      const [c, d] = p[j];
      if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) r = !r;
    }
    return r;
  };

  const hit = (x, z) =>
    Math.abs(x) > 450 ||
    Math.abs(z) > 550 ||
    blocks.some(k => x > k.a && x < k.b && z > k.c && z < k.d && inside(x, z, k.p));

  function build(data) {
    const walls = [[], [], []];
    const street = [];
    const elements = (data && Array.isArray(data.elements)) ? data.elements : [];

    for (const w of elements) {
      if (!Array.isArray(w.geometry) || w.geometry.length < 2) continue;
      const p = w.geometry.map(g => xz(g.lat, g.lon));
      const t = w.tags || {};

      if (t.building) {
        if (p.length < 3) continue;
        const parsedLevels = parseInt(t['building:levels'], 10);
        const levels =
          Number.isFinite(parsedLevels) && parsedLevels > 0
            ? Math.min(20, Math.max(1, parsedLevels))
            : 3 + (Math.abs(w.id || 0) % 3);
        const h = levels * 3;
        const out = walls[Math.abs(w.id || 0) % 3];
        const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).toNonIndexed();
        g.rotateX(-Math.PI / 2);
        const arr = g.attributes.position.array;
        for (let i = 0; i < arr.length; i++) out.push(arr[i]);
        g.dispose();

        const xs = p.map(a => a[0]);
        const zs = p.map(a => a[1]);
        blocks.push({
          p,
          a: Math.min(...xs),
          b: Math.max(...xs),
          c: Math.min(...zs),
          d: Math.max(...zs)
        });
      } else {
        const half = /footway|path|steps|pedestrian/.test(t.highway || '') ? 1.2 : 3;
        for (let i = 1; i < p.length; i++) {
          const [a, b] = p[i - 1];
          const [c, d] = p[i];
          const l = Math.hypot(c - a, d - b) || 1;
          const nx = (-(d - b) / l) * half;
          const nz = ((c - a) / l) * half;
          street.push(
            a + nx, 0.05, b + nz,
            a - nx, 0.05, b - nz,
            c + nx, 0.05, d + nz,
            c + nx, 0.05, d + nz,
            a - nx, 0.05, b - nz,
            c - nx, 0.05, d - nz
          );
          roads.push([a, b, c, d]);
        }
      }
    }

    walls.forEach((w, i) => addMeshFromPositions(w, wallMaterials[i]));
    addMeshFromPositions(
      [-600, 0, -600, -600, 0, 600, 600, 0, -600, 600, 0, -600, -600, 0, 600, 600, 0, 600],
      groundMaterial
    );
    addMeshFromPositions(street, roadMaterial);

    const nodes = roads.map(r => [r[0], r[1]]);
    const spawnedKeys = new Set();

    V.spots.forEach(s => {
      const [x, z] = xz(s.at[0], s.at[1]);
      let best = [x, z];
      if (nodes.length) {
        let bd = 1e9;
        for (const n of nodes) {
          const d = Math.hypot(n[0] - x, n[1] - z);
          if (d < bd && !hit(n[0], n[1])) {
            bd = d;
            best = n;
          }
        }
      }
      spots.push({ s, x: best[0], z: best[1] });

      const coordKey = `${best[0].toFixed(2)},${best[1].toFixed(2)}`;
      if (!spawnedKeys.has(coordKey)) {
        spawnedKeys.add(coordKey);
        const marker = s.kind === 'prop' ? createPropMarker() : createPerson(npcBodyMat);
        marker.position.set(best[0], 0, best[1]);
      }
    });

    if (spots.length) {
      me.position.set(spots[0].x + 2, 0, spots[0].z);
      if (hit(me.position.x, me.position.z)) me.position.x -= 2;
    }

    updateHud();
    if (!started) {
      started = true;
      loop();
    }
  }

  // ========================================================================
  // INPUT & CONTROLS (COMPATIBLE WITH SITE COMMAND PALETTE)
  // ========================================================================
  const keys = {};
  let yaw = 0;
  let jx = 0;
  let jy = 0;
  let drag = null;

  function isSiteOverlayActive() {
    const cmd = $('cmdBackdrop');
    if (cmd && !cmd.hidden) return true;
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
  }

  function clearKeys() {
    for (const k in keys) keys[k] = 0;
  }

  const use = () => {
    if (near && box.hidden && !isSiteOverlayActive()) act(near);
  };
  actBtn.onclick = use;

  document.addEventListener('keydown', e => {
    if (isSiteOverlayActive()) return;

    if (!box.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeBox();
        return;
      }
      if (lockHandler && lockHandler(e)) return;
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = 1;

    if (e.code === 'KeyE') {
      use();
    } else if (e.code === 'KeyB' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      book();
    }
  });

  document.addEventListener('keyup', e => {
    keys[e.code] = 0;
  });

  window.addEventListener('blur', clearKeys);

  const cv = R.domElement;
  cv.onpointerdown = e => {
    drag = [e.pointerId, e.clientX];
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = e => {
    if (drag && drag[0] === e.pointerId) {
      yaw -= (e.clientX - drag[1]) * 0.006;
      drag[1] = e.clientX;
    }
  };
  cv.onpointerup = cv.onpointercancel = () => {
    drag = null;
  };

  function handleStick(e) {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = Math.max(1, r.width / 2 - 12);
    const x = (e.clientX - cx) / maxR;
    const y = (e.clientY - cy) / maxR;
    const l = Math.max(1, Math.hypot(x, y));
    jx = x / l;
    jy = y / l;
    const dist = Math.min(r.width * 0.3, Math.hypot(e.clientX - cx, e.clientY - cy));
    knob.style.transform = `translate(${jx * dist}px, ${jy * dist}px)`;
  }

  joy.onpointerdown = e => {
    joy.setPointerCapture(e.pointerId);
    handleStick(e);
  };
  joy.onpointermove = e => {
    if (joy.hasPointerCapture(e.pointerId)) handleStick(e);
  };
  joy.onpointerup = joy.onpointercancel = () => {
    jx = 0;
    jy = 0;
    knob.style.transform = '';
  };

  // ========================================================================
  // MINIMAP & GAME LOOP
  // ========================================================================
  const M = miniCanvas.getContext('2d');
  const MINI_SIZE = miniCanvas.width;
  const MINI_HALF = MINI_SIZE / 2;

  function drawMini() {
    const p = me.position;
    const k = 0.5;
    const px = x => MINI_HALF + (x - p.x) * k;
    const pz = z => MINI_HALF + (z - p.z) * k;

    M.clearRect(0, 0, MINI_SIZE, MINI_SIZE);
    M.strokeStyle = themePalette.roadMini;
    M.lineWidth = 1.1;
    M.beginPath();
    for (const [a, b, c, d] of roads) {
      M.moveTo(px(a), pz(b));
      M.lineTo(px(c), pz(d));
    }
    M.stroke();

    const t = target();
    const m = t && spots.find(o => o.s === t);
    beam.visible = !!m;
    if (m) {
      beam.position.set(m.x, 30, m.z);
      M.fillStyle = themePalette.targetMini;
      M.fillRect(
        Math.max(4, Math.min(MINI_SIZE - 4, px(m.x))) - 4,
        Math.max(4, Math.min(MINI_SIZE - 4, pz(m.z))) - 4,
        8,
        8
      );
    }

    M.fillStyle = themePalette.playerMini;
    M.fillRect(MINI_HALF - 4, MINI_HALF - 4, 8, 8);
  }

  const clock = new THREE.Clock();
  let elapsed = 0;

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    for (let i = 0; i < propMarkers.length; i++) {
      const gem = propMarkers[i];
      gem.rotation.y += dt * 1.4;
      gem.position.y = 1.15 + Math.sin(elapsed * 2.5 + i) * 0.14;
    }

    const x =
      (keys.KeyD || keys.ArrowRight ? 1 : 0) -
      (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
      jx;
    const z =
      (keys.KeyS || keys.ArrowDown ? 1 : 0) -
      (keys.KeyW || keys.ArrowUp ? 1 : 0) +
      jy;
    const p = me.position;
    const sprinting = !!(keys.ShiftLeft || keys.ShiftRight);

    if (box.hidden && !isSiteOverlayActive() && (x || z)) {
      const l = Math.max(1, Math.hypot(x, z));
      const v = ((sprinting ? 16 : 10) * dt) / l;
      const c = Math.cos(yaw);
      const n = Math.sin(yaw);
      const dx = (x * c + z * n) * v;
      const dz = (z * c - x * n) * v;
      if (!hit(p.x + dx, p.z)) p.x += dx;
      if (!hit(p.x, p.z + dz)) p.z += dz;
      me.rotation.y = Math.atan2(dx, dz);
    }

    cam.position.set(p.x + Math.sin(yaw) * 13, 16, p.z + Math.cos(yaw) * 13);
    cam.lookAt(p.x, 1, p.z);

    const nearby = spots.filter(o => Math.hypot(p.x - o.x, p.z - o.z) < 5);
    const t = target();
    const chosen = nearby.find(o => o.s === t) || nearby[0];
    near = chosen ? chosen.s : null;

    actBtn.hidden = !near || !box.hidden;
    if (near) actBtn.textContent = near.ad;

    drawMini();
    R.render(scene, cam);
  }

  // ========================================================================
  // MAP LOADER (LOCAL map.json FIRST, OVERPASS FALLBACK)
  // ========================================================================
  const fetchJson = res => {
    if (!res.ok) throw new Error(res.status);
    return res.json();
  };

  async function loadMap() {
    goalEl.textContent = 'Moda haritası yükleniyor…';
    if (evCountEl) evCountEl.textContent = `Delil: ${S.ev.length}/${TOTAL_CLUES}`;

    try {
      let data;
      try {
        data = await fetch('map.json').then(fetchJson);
      } catch (e) {
        data = await fetch(
          'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(OVERPASS_QUERY)
        ).then(fetchJson);
      }
      if (!data || !Array.isArray(data.elements) || !data.elements.length) {
        throw new Error('empty map');
      }
      build(data);
    } catch (e) {
      goalEl.textContent = 'Harita yüklenemedi.';
      show('Harita Yüklenemedi', 'Moda haritası indirilemedi. Bağlantını kontrol edip tekrar dene.', [
        ['Tekrar dene', loadMap]
      ]);
    }
  }

  loadMap();
})();
