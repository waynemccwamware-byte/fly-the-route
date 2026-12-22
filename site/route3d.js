/* Fly the Route — 3-D view and Fly the route. v0.1 (10-Dec-2026, prototype).
   v1.44 (22-Dec-2026, Wayne; from Fly the Approach's view3d.js v1.93, iPhone: flutter while loading, then "3-D view unavailable"): the
   obstacles arriving while the view loads join that load instead of starting it over; a graphics context that comes back dead
   (memory short) is asked for again; one lost later rebuilds the view once; else a Try again button. Play is a plain ► (iPhone drew an emoji).
   v1.43 (21-Dec-2026, Wayne): Auto camera Pilot shots at most 5 s on screen (at most a third of their slot; the arrival's Pilot is its last 5 s).
   v1.42 (21-Dec-2026, Wayne, preview: a "surge" on the Mac Neo on the SFRA): the computer patch's grid spacing doubles with its width (same triangle count as before); a slow frame advances the flight at most 1/20 s.
   v1.41 (21-Dec-2026, Wayne, preview, iPhone stutter): the sharp patch's tiles are drawn 8 a frame and its surface in a frame of its own; phones draw it at most 1,536 px a side.
   v1.40 (21-Dec-2026, Wayne, preview, iPhone stutter): imagery tiles decoded off the main thread before a patch is drawn; phones prefetch 2 tiles at a time.
   v1.39 (21-Dec-2026, Wayne, preview): the sharp en-route patch fades out over its outer 15% (no edge line), and on computers is twice as wide at the same zoom, reaching about twice as far ahead.
   v1.38 (21-Dec-2026, Wayne, preview): prefetch of the sharp patches' imagery and terrain tiles along the route into the browser cache (phones: 15 NM ahead).
   v1.37 (21-Dec-2026, Wayne, preview): Auto camera: each clear stretch gets one fitted Chase-Orbit-Chase-Pilot-Chase in five equal parts
   (6–20 s, repeating on longer ones; Chase-Orbit-Chase for 18–30 s); Orbit and Pilot only from and back to Chase (≥3 s of Chase between);
   Orbit starts and ends on the Chase view, with no dissolve, and sways once over its shot, wider the longer it is (3°/s, 15–45°).
   v1.36 (21-Dec-2026, Wayne, preview): phones in portrait show the segmented Speed and View pills (index.html CSS); the cycle buttons stay hidden.
   v1.35 (21-Dec-2026, Wayne, preview): in videos the readout's text shrinks to the inset map's width; box and map share one width.
   v1.34 (21-Dec-2026, Wayne, preview): Highlights with Auto camera keeps a ~26 s scenic clip from each of the two longest clear
   stretches (Chase → Orbit sway → Chase, at Auto's speeds) and the arrival from 2 NM (Pilot, back to Chase at 0.3 NM).
   v1.33 (21-Dec-2026, Wayne, preview): Auto camera rotates on long clear stretches (Chase ~8 s, Orbit ~12 s, Chase ~8 s, Pilot ~8 s,
   repeating; stretches of 20 s or more on screen); with none, the one Orbit on the longest clear stretch.
   v1.32 (21-Dec-2026, Wayne, preview; from Fly the Approach v0.35): Auto camera, live and in videos (Fly panel Camera row, Auto in the
   flight bar): Chase, dissolving to Orbit (a sway behind the aircraft) on the longest clear straight stretch and to Pilot from 5 NM out,
   back to Chase at 0.3 NM; Auto-Spot's Spotlight always comes first; no view change in a turn. Orbit picked by hand still circles.
   v1.31 (21-Dec-2026, Wayne; from Fly the Approach v0.33): in videos the inset map keeps its on-screen share of the frame (capped at a third of the height) instead of filling the readout's width.
   v1.30 (19-Dec-2026, Wayne, preview: "consistent" Fly views): runways graded into the ground with the shared site/ground.js (as Fly the Approach and Mexican Airstrips), pinned to published end elevations; imagery drapes on the graded ground, each finer one hiding the one beneath.
   v1.29 (19-Dec-2026, Wayne; from Fly the Approach v0.16 and v0.19): zoom-17 squares along each runway and ~1 NM past its ends (16 on phones); no buildings on runways.
   v1.28 (17-Dec-2026, Wayne; from Fly the Approach v0.30): tap the route in the inset map to jump the flight there; elsewhere still folds the map.
   v1.27 (16-Dec-2026, Wayne): trees.js v0.8 (no trees on water); computers 25,000 trees per airport on a 5 m grid (was 10,000 / 7 m).
   v1.26 (15-Dec-2026, Wayne; from Fly the Approach v0.22): simple 3-D trees around both airports (trees.js v0.7); ?trees=0 turns them off.
   v1.25 (15-Dec-2026, Wayne, KHPN: pitched roofs sunk into the ground): buildings.js v1.2 — heights from the high side of each footprint, on the 2 m-lifted airport drape.
   v1.24 (15-Dec-2026, Wayne; from Fly the Approach v0.17): buildings from the shared site/buildings.js (types, pitched roofs, facades; FAA buildings absorbed into footprints).
   Terrain over the whole route (AWS Terrain Tiles z10 via netlify/functions/terrain.js) draped with Esri World Imagery (z11);
   Class B, C, D and the regulatory special use airspace (Prohibited, Restricted) as see-through volumes from the FAA's ADDS data,
   in the sectional chart's colours (B blue, C magenta, D blue dashed, P / R blue hatched); the planned path as an amber line
   with a light curtain to the ground. Fly the route: the aircraft, Chase / Orbit / Pilot views, the engine sound and the
   attitude display are taken from Mexican Airstrips' Fly the approach (v1.41). three.js r128 + OrbitControls.
   v1.07 (12-Dec-2026, Wayne): Pilot view = shared pseudo-PFD (site/pfd.js v1.1) over the 3-D view, as in Mexican Airstrips v1.47.
   Advisory only: a picture for planning, not for navigation. window.Route3D.open(box, D) / close() / flyPanel(). */
(function(){
  const { NM, FT, KT, G0, rad, deg } = window.RC;
  // CDN fallback (12-Dec-2026, Wayne saw "could not load three.min.js"): jsDelivr now and then drops a request; try cdnjs, then unpkg (same r128 files)
  const THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js'];
  const ORBIT_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js', 'https://unpkg.com/three@0.128.0/examples/js/controls/OrbitControls.js'];
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
  const FEMA_BLD = 'https://services2.arcgis.com/FiaPA4ga0iQKduv3/ArcGIS/rest/services/USA_Structures_View/FeatureServer/0';   // v0.65: FEMA USA Structures (public domain)
  const fmt = n => Math.round(n).toLocaleString('en-US'), r10 = n => Math.round(n / 10) * 10;
  // sectional-chart colours (the FAA prints inks, not web colours: these are close matches chosen to read on imagery)
  const COL = { B: 0x2f6fd0, C: 0xa8327f,   // v0.5: Class C the sectional's deeper magenta, apart from the active leg's hot magenta
    D: 0x2f6fd0, R: 0x2f6fd0, P: 0x2f6fd0, W: 0x2f6fd0, M: 0xa8327f, A: 0xa8327f };   // v0.88: Warning areas blue, MOAs and Alert areas magenta (sectional legend)
  const CSS = { B: '#4a8ae8', C: '#c9529b', D: '#4a8ae8', R: '#4a8ae8', P: '#4a8ae8', W: '#4a8ae8', M: '#c9529b', A: '#c9529b' };
  const HATCHED = k => k === 'R' || k === 'P' || k === 'W' || k === 'M' || k === 'A', MAG = k => k === 'M' || k === 'A';
  // ForeFlight's route colours (Wayne, v0.2): flown legs amber/yellow, the active leg magenta, legs ahead cyan
  const RTE_CSS = { flown: '#ffc72c', active: '#ff2bd6', ahead: '#29c5f6' };
  let S = null;
  // v0.64 (Wayne, iPhone): phone = touch screen with a short side under 520 px; portrait = narrow window
  const PHONE = (() => { try { return matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 520; } catch (e){ return false; } })();
  const PORTRAIT = () => PHONE && window.innerWidth < 560;

  const loadScript = src => new Promise((ok, bad) => { const old = [...document.scripts].find(s => s.src === src); if (old) old.remove();   // a failed tag left behind used to make a retry 'succeed' without loading
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error('could not load ' + src)); document.head.appendChild(s); });
  const loadAny = async urls => { let err; for (const u of urls){ try { await loadScript(u); return; } catch (e){ err = e; } } throw err; };
  async function libs(){ if (!window.THREE) await loadAny(THREE_URLS); if (!THREE.OrbitControls) await loadAny(ORBIT_URLS); }

  // Esri imagery mosaic over a box at zoom z (one canvas, at most 4096 px a side)
  const IT = new Map(), BLDCACHE = new Map();
  function imageTile(z, x, y){
    const k = z + '/' + x + '/' + y; if (IT.has(k)) return IT.get(k);
    // v1.40 (Wayne, iPhone: a brief stutter every 4–5 s at 16×): each tile is decoded off the main thread (decode()) before a patch
    // draws it, instead of on the first drawImage, which decoded ~50 JPEGs at once on the main thread at every patch swap
    const p = new Promise(ok => { const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
      im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).then(() => ok(im), () => ok(im)); }; im.onerror = () => { IT.delete(k); ok(null); }; im.src = `${ESRI}${z}/${y}/${x}`; });
    IT.set(k, p); return p;
  }
  // v0.87 (Wayne, iPhone: the 3-D view crashed Safari on KPDX-KSEA-CYVR): phones get mosaics of at most 2,048 px a side (a zoom low
  // enough that it needn't shrink), the tile images aren't kept once drawn, and each mosaic canvas is emptied once the GPU has it
  const MAXPX = PHONE ? 2048 : 4096;
  const fitZ = (b, z) => { while (z > 8){ const I = RC.tileRange(b, z); if (Math.max(I.tx1 - I.tx0 + 1, I.ty1 - I.ty0 + 1) * 256 <= MAXPX * 1.25) break; z--; } return z; };
  const freeOnUpload = tex => { tex.onUpdate = () => { tex.onUpdate = null; const c = tex.image; setTimeout(() => { if (c && c.width > 64){ c.width = 1; c.height = 1; } }, 0); }; return tex; };
  async function imagery(b, z, onProg){
    if (PHONE) z = fitZ(b, z);
    const I = RC.tileRange(b, z), ims = await RC.pool(I.list, 8, ([x, y]) => imageTile(z, x, y), onProg);
    const W = (I.tx1 - I.tx0 + 1) * 256, H = (I.ty1 - I.ty0 + 1) * 256, cv = document.createElement('canvas');
    const K = Math.min(1, MAXPX / Math.max(W, H)); cv.width = Math.round(W * K); cv.height = Math.round(H * K);
    const cx = cv.getContext('2d'); cx.fillStyle = '#6b6252'; cx.fillRect(0, 0, cv.width, cv.height);
    I.list.forEach(([x, y], i) => { if (ims[i]) cx.drawImage(ims[i], (x - I.tx0) * 256 * K, (y - I.ty0) * 256 * K, 256 * K + 1, 256 * K + 1); });
    if (PHONE || z >= 14) I.list.forEach(([x, y]) => IT.delete(z + '/' + x + '/' + y));
    return { cv, I, z };
  }

  // expand to fill the window (as in Mexican Airstrips v1.40); Esc or the same button to come back
  let big3 = false;
  const ICON_B3 = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  const ICON_S3 = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  function setBig3(box, on){
    big3 = on;
    if (on && box.parentElement !== document.body){ const ph = document.createElement('div'); ph.id = 'map3dHome'; box.before(ph); document.body.appendChild(box); }
    else if (!on){ const ph = document.getElementById('map3dHome'); if (ph) ph.replaceWith(box); }
    box.classList.toggle('big', on); document.body.classList.toggle('map-big', on);
    const b = box.querySelector('.v3-big'); if (b){ const t = on ? 'Back to the normal size (Esc)' : 'Expand to fill the window';
      b.innerHTML = on ? ICON_S3 : ICON_B3; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', String(on)); }
    if (!on) setTimeout(() => box.scrollIntoView({ block: 'nearest' }), 60);
    window.dispatchEvent(new Event('resize'));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && big3 && S && !e.defaultPrevented) setBig3(S.box, false); });
  document.addEventListener('keydown', e => { if (S && S.alive && S.space) S.space(e, false); if (S && S.alive && S.keyA) S.keyA(e, false); });   // Space = pause / resume while flying; A = Spotlight (held)
  document.addEventListener('keyup', e => { if (S && S.alive && S.space) S.space(e, true); if (S && S.alive && S.keyA) S.keyA(e, true); });

  let lostAt = 0;
  function freeRenderer(r){ try { r.dispose(); } catch (e){} try { r.forceContextLoss(); } catch (e){} try { r.domElement.width = r.domElement.height = 0; } catch (e){} }
  // v1.44: a renderer whose context works; an iPhone short of graphics memory hands back a dead one, and has usually freed the old one a moment later
  async function makeRenderer(my, status){
    for (let k = 0; ; k++){
      let r = null, err = null;
      try { r = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true }); if (r.getContext().isContextLost()) throw new Error('context lost'); return r; }
      catch (e){ err = e; if (r) freeRenderer(r); }
      if (k >= 3) throw err;
      status('Waiting for graphics memory…'); await new Promise(ok => setTimeout(ok, [500, 1200, 2500][k]));
      if (!my.alive) return null;
    }
  }
  function fail(my, err){
    const el = my.box.querySelector('.v3-load'); if (!el) return; const gfx = !err || /context|precision|WebGL/i.test(err.message || String(err)), txt = document.createElement('div');
    txt.textContent = gfx ? 'This device ran short of graphics memory for the 3-D view.' : 'The 3-D view could not load: ' + (err && err.message || err);
    el.hidden = false; el.innerHTML = `<div><button type="button" class="v3-again">Try again</button>${gfx ? '<br><small>If it keeps happening, close the app fully and open it again.</small>' : ''}</div>`; el.firstChild.prepend(txt);
    el.querySelector('.v3-again').addEventListener('click', e => { e.stopPropagation(); const b = my.box, d = my.D; close(true); open1(b, d); });
  }
  // v1.44: the same area still loading: the newest data joins the load under way
  const areaKey = D => JSON.stringify([D.bbox, D.imgZ || 11]);
  function open(box, D){ if (S && S.alive && S.loading && S.box === box && areaKey(D) === areaKey(S.D)){ S.D = D; return S.p; } return open1(box, D); }
  async function open1(box, D){
    const keepBig = big3, pend = S ? { wantFly: S.wantFly, wantPick: S.wantPick, wantGoto: S.wantGoto } : {}; close(true);   // v0.56: a rebuild (obstacles arriving) keeps a pending Fly / pick
    box.innerHTML = `<div class="v3-load">Loading 3-D…</div><div class="v3-cau"><b>Advisory only</b> · not for navigation</div>
      <div class="v3-ctl"><div class="v3-grp" role="group" aria-label="3-D view"><button data-v="dep" aria-pressed="true">Departure</button><button data-v="route" aria-pressed="false">Route</button><button data-v="arr">Arrival</button></div>
      <div class="v3-grp" role="group" aria-label="Relief"><button data-ex="1" aria-pressed="true">1×</button><button data-ex="2" aria-pressed="false">2×</button><button data-ex="3" aria-pressed="false">3×</button></div></div>
      <div class="v3-hud"></div><button type="button" class="v3-big"></button><button type="button" class="v3-flybtn">Fly the route</button>
      <div class="v3-north" title="True north" aria-label="North arrow"><svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="18" fill="rgba(16,20,26,.72)" stroke="#3a4454"/><path d="M20 9 L25 24 L20 21.5 L15 24 Z" fill="#ff5a4a"/><text x="20" y="35" text-anchor="middle" font-family="IBM Plex Sans, sans-serif" font-weight="700" font-size="9" fill="#fff">N</text></svg></div>`;
    if (D.onBox) D.onBox(box);   // v0.88: the page puts its airspace chips in
    { const bb = box.querySelector('.v3-big'); bb.addEventListener('click', e => { e.stopPropagation(); setBig3(box, !big3); }); setBig3(box, keepBig);
      box.querySelector('.v3-flybtn').addEventListener('click', e => { e.stopPropagation(); flyPanel(); }); }
    const status = t => { const el = box.querySelector('.v3-load'); if (el){ el.hidden = !t; el.textContent = t || ''; } };
    const my = S = { box, alive: true, wantFly: pend.wantFly, wantPick: pend.wantPick, wantGoto: pend.wantGoto, D, loading: true };
    let done_, rdr = null, img = null; my.p = new Promise(ok => done_ = ok); const t00 = Date.now();
    try {
      status('Loading the 3-D library…'); await libs();
      img = await imagery(D.bbox, D.imgZ || 11, (d, n) => my.alive && status(`Loading imagery… ${d} of ${n}`));
      if (!my.alive) return;
      // v1.30 (Wayne: runways on the ground as in Fly the Approach): finer terrain (zoom 13, ~15–20 m) under each runway for its profile
      status('Loading runway terrain…');
      const rwTerr = D => Promise.all((D.rws || []).map(async rw => { if (rw.elevM) return; try { const n = Math.max(rw.A[0], rw.B[0]) + .01, s0 = Math.min(rw.A[0], rw.B[0]) - .01, dl = .01 / Math.cos(rw.A[0] * Math.PI / 180);
        const T = await RC.terrain({ n, s: s0, w: Math.min(rw.A[1], rw.B[1]) - dl, e: Math.max(rw.A[1], rw.B[1]) + dl }, 13); if (!T.missing) rw.elevM = T.elevM; } catch (e){} }));
      let got = null; while (my.alive && got !== my.D){ got = my.D; await rwTerr(got); }
      if (my.alive && my.D.ready){ const left = 4000 - (Date.now() - t00); if (left > 0) await Promise.race([Promise.resolve().then(() => my.D.ready()).catch(() => {}), new Promise(ok => setTimeout(ok, left))]); }   // the obstacles, 4 s at most, so the view is built once
      while (my.alive && got !== my.D){ got = my.D; await rwTerr(got); }
      if (!my.alive) return;
      status('Building the terrain and airspace…');
      await new Promise(r => setTimeout(r, 30));
      rdr = await makeRenderer(my, status); if (!my.alive || !rdr){ if (rdr) freeRenderer(rdr); return; }
      rdr.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!my.alive || S !== my) return;
        const d = my.D, again = Date.now() - lostAt > 60000; lostAt = Date.now();
        if (again){ close(true); open1(box, d); } else fail(my, null); });
      my.loading = false; build(my, my.D, img, rdr);
      status('');
    } catch(err){
      if (rdr && !my.dispose) freeRenderer(rdr);
      if (my.alive) fail(my, err);
    } finally { if (!my.dispose && img && img.cv) img.cv.width = img.cv.height = 0; my.loading = false; done_(); }
  }

  function build(my, D, img, renderer){
    const { box } = my, path = D.path, P = path.P, Sm = path.S;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    box.prepend(renderer.domElement);
    const xfEl = document.createElement('canvas'); xfEl.className = 'v3-xf'; renderer.domElement.after(xfEl);   // v1.10: Auto's cross-dissolve over the ground rolls (last frame before the cut, fading out)
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7da3c9); scene.fog = new THREE.Fog(0x9db8d4, 160000, 520000);
    const camera = new THREE.PerspectiveCamera(50, 1, 5, 900000);
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.screenSpacePanning = false; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 40; controls.maxDistance = 600000;
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5a45, 0.62));
    const sun = new THREE.DirectionalLight(0xfff4e0, 0.62); sun.position.set(-1, 1.2, .8); scene.add(sun);
    const world = new THREE.Group(); scene.add(world);   // everything with a height; its Y scale is the relief
    let EX = 1;
    const Y = h => h * EX;

    // ---------- terrain: one grid over the box ----------
    const b = D.bbox, c0 = P.toXZ([b.n, b.w]), c1 = P.toXZ([b.s, b.e]);
    const x0 = Math.min(c0[0], P.toXZ([b.s, b.w])[0]), x1 = Math.max(c1[0], P.toXZ([b.n, b.e])[0]), z0 = c0[1], z1 = c1[1];
    const cell = Math.max(300, Math.sqrt((x1 - x0) * (z1 - z0) / 240000));
    const NX = Math.ceil((x1 - x0) / cell) + 1, NZ = Math.ceil((z1 - z0) / cell) + 1;
    const H = new Float32Array(NX * NZ), pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2);
    const { tx0, ty0, tx1, ty1 } = img.I, spanX = tx1 - tx0 + 1, spanY = ty1 - ty0 + 1;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++){
      const x = x0 + i * cell, z = z0 + j * cell, k = j * NX + i, ll = P.toLL(x, z), h = D.elevM(ll[0], ll[1]);
      H[k] = h; pos[k*3] = x; pos[k*3+1] = h; pos[k*3+2] = z;
      const [mx, my2] = RC.merc(ll[0], ll[1], img.z); uv[k*2] = (mx - tx0) / spanX; uv[k*2+1] = 1 - (my2 - ty0) / spanY;
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    { const idx = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++){ const a = j * NX + i, b2 = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b2, b2, c, d); } tg.setIndex(idx); }
    tg.computeVertexNormals();
    const tex = freeOnUpload(new THREE.CanvasTexture(img.cv)); tex.anisotropy = aniso;
    const terrMat = new THREE.MeshLambertMaterial({ map: tex });
    // v1.18: a rectangle (x0, z0, x1, z1) of this terrain can be hidden while the en-route detail patch covers it (below)
    const HOLE = { value: new THREE.Vector4(1, 1, -1, -1) };
    // v1.30: and the two airports' zoom-15 squares (APTH) once they are draped, so the coarse terrain can't show through where the
    // runways are graded below it
    const APTH = { value: [new THREE.Vector4(1, 1, -1, -1), new THREE.Vector4(1, 1, -1, -1)] };
    terrMat.onBeforeCompile = sh => { sh.uniforms.uHole = HOLE; sh.uniforms.uApt = APTH;
      sh.vertexShader = 'varying vec2 vHoleXZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHoleXZ = position.xz;');
      sh.fragmentShader = 'uniform vec4 uHole;\nuniform vec4 uApt[2];\nvarying vec2 vHoleXZ;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n if (vHoleXZ.x > uHole.x && vHoleXZ.x < uHole.z && vHoleXZ.y > uHole.y && vHoleXZ.y < uHole.w) discard;\n for (int q = 0; q < 2; q++) if (vHoleXZ.x > uApt[q].x && vHoleXZ.x < uApt[q].z && vHoleXZ.y > uApt[q].y && vHoleXZ.y < uApt[q].w) discard;'); };
    world.add(new THREE.Mesh(tg, terrMat));
    // v0.96 (Wayne: sky showed past the edge of the terrain): an outer ring of coarse terrain and imagery, the box grown to twice
    // its span (half its width / height more on each side), loaded after the view opens so it costs no wait: terrain at a zoom of at
    // most 16 tiles, imagery at most ~64 tiles (one mosaic, freed once on the GPU), a grid of about 30,000 points with a hole where
    // the main terrain is, drawn just behind it (polygon offset) where the two overlap at the seam
    (async () => {
      try {
        const bw = b.e - b.w, bh = b.n - b.s, B2 = { w: b.w - bw / 2, e: b.e + bw / 2, s: Math.max(-80, b.s - bh / 2), n: Math.min(80, b.n + bh / 2) };
        let tz = 9; while (tz > 5 && RC.tileRange(B2, tz).list.length > 16) tz--;
        let iz = Math.max(8, (D.imgZ || 11) - 1); while (iz > 6 && RC.tileRange(B2, iz).list.length > 64) iz--;
        const [T2, im2] = await Promise.all([RC.terrain(B2, tz), imagery(B2, iz)]);
        if (!my.alive) return;
        const d0 = P.toXZ([B2.n, B2.w]), d1 = P.toXZ([B2.s, B2.e]);
        const X0 = Math.min(d0[0], P.toXZ([B2.s, B2.w])[0]), X1 = Math.max(d1[0], P.toXZ([B2.n, B2.e])[0]), Z0 = d0[1], Z1 = d1[1];
        const c2 = Math.max(cell * 2, Math.sqrt((X1 - X0) * (Z1 - Z0) / 30000)), NX2 = Math.ceil((X1 - X0) / c2) + 1, NZ2 = Math.ceil((Z1 - Z0) / c2) + 1;
        const pos2 = new Float32Array(NX2 * NZ2 * 3), uv2 = new Float32Array(NX2 * NZ2 * 2), J = im2.I, sx = J.tx1 - J.tx0 + 1, sy = J.ty1 - J.ty0 + 1;
        for (let j = 0; j < NZ2; j++) for (let i = 0; i < NX2; i++){
          const x = X0 + i * c2, z = Z0 + j * c2, k = j * NX2 + i, ll = P.toLL(x, z);
          pos2[k*3] = x; pos2[k*3+1] = T2.elevM(ll[0], ll[1]); pos2[k*3+2] = z;
          const [mx, my2] = RC.merc(ll[0], ll[1], im2.z); uv2[k*2] = (mx - J.tx0) / sx; uv2[k*2+1] = 1 - (my2 - J.ty0) / sy;
        }
        const inner = (x, z) => x > x0 + cell && x < x1 - cell && z > z0 + cell && z < z1 - cell, idx2 = [];
        for (let j = 0; j < NZ2 - 1; j++) for (let i = 0; i < NX2 - 1; i++){
          const xa = X0 + i * c2, za = Z0 + j * c2;
          if (inner(xa, za) && inner(xa + c2, za) && inner(xa, za + c2) && inner(xa + c2, za + c2)) continue;   // the main terrain covers it
          const a = j * NX2 + i, b2 = a + 1, c = a + NX2, d = c + 1; idx2.push(a, c, b2, b2, c, d);
        }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pos2, 3)); g2.setAttribute('uv', new THREE.BufferAttribute(uv2, 2)); g2.setIndex(idx2); g2.computeVertexNormals();
        const t2 = freeOnUpload(new THREE.CanvasTexture(im2.cv)); t2.anisotropy = aniso;
        const m2 = new THREE.Mesh(g2, new THREE.MeshLambertMaterial({ map: t2, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 }));
        m2.renderOrder = -1; world.add(m2);
      } catch (e){ /* the main terrain stands alone */ }
    })();
    const hAt0 = (x, z) => { const fi = (x - x0) / cell, fj = (z - z0) / cell; if (fi < 0 || fj < 0 || fi > NX - 1 || fj > NZ - 1) return 0;
      const i = Math.min(NX - 2, Math.floor(fi)), j = Math.min(NZ - 2, Math.floor(fj)), u = fi - i, v = fj - j;
      return H[j*NX+i]*(1-u)*(1-v) + H[j*NX+i+1]*u*(1-v) + H[(j+1)*NX+i]*(1-u)*v + H[(j+1)*NX+i+1]*u*v; };
    // v0.73 (Wayne: terrain poked through the KSNA runway): each runway is a flat plane through the terrain at its 4 corners, lifted
    // just clear of the highest terrain sample on it (a fine grid), so nothing shows through; hG = ground for the aircraft (that plane on a runway)
    // v1.30 (19-Dec-2026, Wayne: "consistent" Fly views): runways graded into the ground with the shared site/ground.js (GGP_GROUND),
    // the same code as Fly the Approach and Mexican Airstrips: a ~250 m rolling average of the finer terrain along each runway,
    // pinned to published end elevations where OurAirports has them (KAVX's hump kept). hAt is that graded ground (the airport
    // imagery squares, trees, buildings and the aircraft sit on it); the drawn runway rides 3.2 m above it, clear of the 2 m and
    // 2.6 m imagery drapes (the depth buffer is logarithmic, so polygon offset can't keep them apart). v1.29's lift over a single
    // plane, then over the coarse terrain's highest points, is gone.
    const GR = (D.rws || []).map(rw => { const A = P.toXZ(rw.A), B = P.toXZ(rw.B), ev = rw.elevM || D.elevM;
      return GGP_GROUND.profiles([{ a: A, b: B, width: Math.max(20, rw.widthFt / FT), elevA: rw.elevA, elevB: rw.elevB }], (x, z) => { const ll = P.toLL(x, z); return ev(ll[0], ll[1]); })[0] || null; });
    const GRL = GR.filter(Boolean), hAt = (x, z) => GGP_GROUND.grade(GRL, x, z, hAt0(x, z));
    const RWP = (D.rws || []).map((rw, ri) => { const A = P.toXZ(rw.A), B = P.toXZ(rw.B), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, w = Math.max(20, rw.widthFt / FT) / 2;
      const g = GR[ri], ST = 15, nS = Math.max(1, Math.ceil(L / ST));
      let flat = -1e9; if (!g) for (let al = 0; al <= L; al += 12) for (let k = 0; k <= 6; k++){ const cr = -w + k * w / 3; flat = Math.max(flat, hAt0(A[0] + ux * al - uz * cr, A[1] + uz * al + ux * cr)); }
      const h = g ? al => g.prof(al) + 3.2 : () => flat + 3.2;   // a runway too short to profile (under 50 m) stays flat over its highest point
      return { A, L, ux, uz, w, h, nS, ST }; });
    const rwPlane = (x, z) => { for (const r of RWP){ const ex = x - r.A[0], ez = z - r.A[1], al = ex * r.ux + ez * r.uz, cr = -ex * r.uz + ez * r.ux;
        if (al < 0 || al > r.L || Math.abs(cr) > r.w) continue; return r.h(al); } return null; };
    const hG = (x, z) => { const pl = rwPlane(x, z); return pl == null ? hAt(x, z) : pl - 4; };   // callers add 4 for the wheels
    // v1.03 (Wayne: departing KFHR "already 400' AGL"): the path is flown from the FAA's field elevation, but the runway is drawn on
    // the terrain model, which can sit a little lower (KFHR: about 40 ft), so the aircraft floated over the runway. In 3-D only, the
    // path is shifted to the drawn runway: fully on the roll and the rollout, blending out over the first and last 3 NM in the air.
    // MSL readouts keep the planned altitudes; AGL readouts are then taken from the terrain as drawn.
    (() => { const S = Sm; if (!S.length) return; S.forEach(p => { if (p.alt0 == null) p.alt0 = p.alt; p.alt = p.alt0; });
      // v1.04 (Wayne: landing at MMNG "hovering a few feet above the runway"): on the ground (the takeoff roll, and from touchdown on)
      // every point follows the drawn runway itself, which can slope; the shift is taken at liftoff and touchdown for the blends in the air
      const arrFt = S[S.length - 1].altFt, onGround = p => p.ph === 'takeoff' || (p.ph === 'landing' && p.altFt <= arrFt + 1);
      const lo = [...S].reverse().find(p => p.ph === 'takeoff') || S[0], td = S.find(p => p.ph === 'landing' && p.altFt <= arrFt + 1) || S[S.length - 1];
      const dD = hG(lo.x, lo.z) + 4 - lo.alt0, dA = hG(td.x, td.z) + 4 - td.alt0, B = 3 * NM;
      if (!isFinite(dD) || !isFinite(dA) || Math.abs(dD) > 150 || Math.abs(dA) > 150) return;   // a mismatch that large is a data problem, not drift
      S.forEach(p => { if (onGround(p)){ p.alt = hG(p.x, p.z) + 4; return; }
        const wD = p.s <= lo.s ? 1 : Math.max(0, 1 - (p.s - lo.s) / B), wA = p.s >= td.s ? 1 : Math.max(0, 1 - (td.s - p.s) / B);
        p.alt = p.alt0 + dD * wD + dA * wA; }); })();

    // ---------- labels (outside the scaled group, so they keep their shape) ----------
    const labels = [];
    // v1.23 (14-Dec-2026, Wayne: labels too big, full screen most of all): a label's size is fixed on screen in any window:
    // 18 px tall for a waypoint (size .032), the others in proportion (airspace .026 ≈ 15 px, obstacle .024 ≈ 13.5 px, Spotlight .018 ≈ 10 px);
    // they were a share of the view's height. LBL_K (the waypoint size) is refitted when the height or field of view changes.
    let LBL_K = .032, LBL_Q = 0;
    const fitLabels = () => { const H = renderer.domElement.clientHeight, q5 = camera.projectionMatrix.elements[5] * H; if (!H || q5 === LBL_Q) return;
      LBL_Q = q5; LBL_K = 2 * 18 / q5; labels.forEach(L => { const k = L.size * LBL_K / .032; L.s.scale.set(k * L.ar, k, 1); }); };
    const label = (text, color, x, h, z, size = .032, far = 9e9) => { const c = document.createElement('canvas'), ctx = c.getContext('2d'), f = 44;
      ctx.font = `600 ${f}px "IBM Plex Mono", monospace`; const w = Math.ceil(ctx.measureText(text).width) + 28; c.width = w; c.height = f + 24;
      ctx.font = `600 ${f}px "IBM Plex Mono", monospace`; ctx.fillStyle = 'rgba(10,12,16,.82)'; ctx.fillRect(0, 0, w, c.height);
      ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.fillText(text, 14, c.height / 2 + 2);
      const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
      const L = { s, x, h, z, far, size, ar: w / c.height }; s.scale.set(size * LBL_K / .032 * L.ar, size * LBL_K / .032, 1); s.center.set(-0.06, 0.5); s.renderOrder = 10; scene.add(s); labels.push(L); s.position.set(x, Y(h), z); return L; };
    const placeLabels = () => labels.forEach(L => L.s.position.set(L.x, Y(L.h), L.z));

    // ---------- airspace volumes ----------
    
    const hatchT = {};
    const hatch = (mag) => { const key = mag ? 'm' : 'b'; if (hatchT[key]) return hatchT[key]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      x.fillStyle = mag ? 'rgba(168,50,127,.06)' : 'rgba(47,111,208,.06)'; x.fillRect(0, 0, 64, 64); x.strokeStyle = mag ? 'rgba(214,92,170,.6)' : 'rgba(80,140,235,.6)'; x.lineWidth = 5;
      for (let k = -64; k <= 128; k += 22){ x.beginPath(); x.moveTo(k, 64); x.lineTo(k + 64, 0); x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return hatchT[key] = t; };
    const asGroup = new THREE.Group(); world.add(asGroup);
    const asXZ = [];   // for the inset map: { kind, rings (xz) }
    const ORDER = { M: 1, W: 1, A: 1, R: 1, P: 1, D: 2, C: 3, B: 4 };
    const FADE = [];
    D.ASP.forEach(a => {
      const col = COL[a.kind] || 0x2f6fd0, hatched = HATCHED(a.kind), dash = a.kind === 'D';
      const wallMat = hatched ? new THREE.MeshBasicMaterial({ map: hatch(MAG(a.kind)), transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false })
        : new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: a.kind === 'D' ? .08 : .12, side: THREE.DoubleSide, depthWrite: false });
      const capMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: a.kind === 'D' ? .02 : .03, side: THREE.DoubleSide, depthWrite: false });   // v0.4: ceilings lighter than the walls
      const lineMat = dash ? new THREE.LineDashedMaterial({ color: CSS[a.kind] ? new THREE.Color(CSS[a.kind]) : col, dashSize: 900, gapSize: 600, transparent: true, opacity: .95 })
        : new THREE.LineBasicMaterial({ color: new THREE.Color(CSS[a.kind] || '#4a8ae8'), transparent: true, opacity: .9 });
      let labelAt = null, bestArea = -1;
      // v0.4 (Wayne): while flying, the airspace you're in or close to fades so it doesn't wash out the view
      const FA = { a, mats: [[wallMat, wallMat.opacity], [capMat, capMat.opacity], [lineMat, lineMat.opacity]], rings: [], f: 1, objs: [] }; FADE.push(FA);
      a.polys.forEach(pl => {
        const rings = pl.map(r => { const q = r.map(p => P.toXZ(p)); if (q.length > 2 && q[0][0] === q[q.length-1][0] && q[0][1] === q[q.length-1][1]) q.pop(); return q; }).filter(r => r.length >= 3);
        if (!rings.length) return;
        asXZ.push({ kind: a.kind, rings, a }); FA.rings.push(rings);
        const fl = (x, z) => { const g = hAt(x, z); return a.floor.ref === 'SFC' ? g - 40 : a.floor.ref === 'AGL' ? g + a.floor.ft / FT : a.floor.ft / FT; };
        const cl = (x, z) => a.ceil.ref === 'AGL' && !a.ceil.unl ? hAt(x, z) + a.ceil.ft / FT : a.topFt / FT;
        FA.fl = fl; FA.cl = cl;
        const posW = [], uvW = [], idxW = [];
        rings.forEach(r => { let per = 0;
          for (let i = 0; i < r.length; i++){ const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), b0 = posW.length / 3;
            const f0 = fl(p[0], p[1]), f1 = fl(q[0], q[1]), t0 = cl(p[0], p[1]), t1 = cl(q[0], q[1]);
            posW.push(p[0], f0, p[1], q[0], f1, q[1], q[0], t1, q[1], p[0], t0, p[1]);
            uvW.push(per / 1500, f0 / 1500, (per + L) / 1500, f1 / 1500, (per + L) / 1500, t1 / 1500, per / 1500, t0 / 1500);
            idxW.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); per += L; } });
        const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(posW, 3)); gw.setAttribute('uv', new THREE.Float32BufferAttribute(uvW, 2)); gw.setIndex(idxW);
        const mw = new THREE.Mesh(gw, wallMat); mw.renderOrder = ORDER[a.kind] || 1; asGroup.add(mw); FA.objs.push(mw);
        // top (and bottom when the floor isn't the surface)
        const outer = rings[0].map(p => new THREE.Vector2(p[0], p[1])), holes = rings.slice(1).map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
        let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(outer, holes); } catch (e){}
        const all = rings.flat();
        const cap = (yf) => { const pc = []; all.forEach(p => pc.push(p[0], yf(p[0], p[1]), p[1])); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pc, 3)); g.setIndex(tris.flat());
          const m = new THREE.Mesh(g, capMat); m.renderOrder = ORDER[a.kind] || 1; asGroup.add(m); FA.objs.push(m); };
        if (tris.length){ cap(cl); if (a.floor.ref !== 'SFC') cap(fl); }
        // outlines at the top and at the floor (on the ground for a surface floor)
        rings.forEach(r => { for (const yf of [cl, a.floor.ref === 'SFC' ? (x, z) => hAt(x, z) + 25 : fl]){
          const g = new THREE.BufferGeometry().setFromPoints(r.concat([r[0]]).map(p => new THREE.Vector3(p[0], yf(p[0], p[1]), p[1])));
          const ln = new THREE.Line(g, lineMat); if (dash) ln.computeLineDistances(); ln.renderOrder = 5; asGroup.add(ln); FA.objs.push(ln); } });
        // label over the biggest piece
        let ar = 0; const r0 = rings[0]; for (let i = 0; i < r0.length; i++){ const p = r0[i], q = r0[(i + 1) % r0.length]; ar += p[0] * q[1] - q[0] * p[1]; } ar = Math.abs(ar / 2);
        if (ar > bestArea){ bestArea = ar; let cx = 0, cz = 0; r0.forEach(p => { cx += p[0]; cz += p[1]; }); labelAt = [cx / r0.length, cz / r0.length, a.topFt / FT]; }
      });
      a._label = labelAt;
    });
    // one label per airspace name (the B's many shelves share one), with its limits
    { const seen = new Set();
      D.ASP.slice().sort((p, q) => (q._label ? 1 : 0) - (p._label ? 1 : 0)).forEach(a => { if (!a._label) return; const key = a.name + (a.kind === 'B' ? '' : a.band); if (seen.has(key)) return; seen.add(key);
        const nm = a.kind === 'B' ? a.name : a.name + ' ' + a.band, L = label(nm, CSS[a.kind] || '#fff', a._label[0], a._label[2] + 60, a._label[1], .026, a.kind === 'B' ? 260000 : 90000);
        L.forAs = D.ASP.filter(q => q.name + (q.kind === 'B' ? '' : q.band) === key); }); }
    // v0.88 (Wayne): airspace switched off with the chips (or not on the route, without Nearby) is hidden, and doesn't pulse, banner,
    // Spotlight or slow playback; switching shows / hides what's built, so a flight carries on
    const off = a => !!(D.isOff && D.isOff(a));
    function applyVis(){ FADE.forEach(FA => { const h = off(FA.a); if (FA.hid === h) return; FA.hid = h; FA.objs.forEach(o => { o.visible = !h; }); if (h && FA.glow) FA.glow.grp.visible = false; }); }
    applyVis(); my.refreshVis = () => { applyVis(); if (F && F.on){ applyAirspace(performance.now(), F.sNow); paintSlider(); } };

    // ---------- runways of the two airports (v0.73: on the lifted runway plane, RWP) ----------
    (D.rws || []).forEach(rw => { const A = P.toXZ(rw.A), B = P.toXZ(rw.B), dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, w = Math.max(20, rw.widthFt / FT) / 2;
      const q = [[A[0] - uz * w, A[1] + ux * w], [B[0] - uz * w, B[1] + ux * w], [B[0] + uz * w, B[1] - ux * w], [A[0] + uz * w, A[1] - ux * w]];
      const R = RWP[D.rws.indexOf(rw)], g = new THREE.BufferGeometry(), rp = [], ri = [];   // v1.29: a strip on the runway's profile
      for (let i = 0; i <= R.nS; i++){ const al = Math.min(L, i * R.ST), y0 = R.h(al); rp.push(A[0] + ux * al - uz * w, y0, A[1] + uz * al + ux * w, A[0] + ux * al + uz * w, y0, A[1] + uz * al - ux * w);
        if (i) ri.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); g.setIndex(ri);
      world.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3b3f45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })));
      // v0.56 (Wayne): white markings, stylized: dashed centerline (120 ft stripes, 80 ft gaps), edge stripes, threshold bars and piano keys
      const mk = [], quad = (a0, a1, c0, c1) => { const nq = Math.max(1, Math.ceil((a1 - a0) / R.ST));   // v1.29: cut along the length, so long marks follow the runway's profile
        for (let j = 0; j < nq; j++){ const b0 = a0 + (a1 - a0) * j / nq, b1 = a0 + (a1 - a0) * (j + 1) / nq;
          const P4 = [[b0, c0], [b1, c0], [b1, c1], [b0, c1]].map(([al, cr]) => [A[0] + ux * al - uz * cr, R.h(al) + .6, A[1] + uz * al + ux * cr]);
          [0, 1, 2, 0, 2, 3].forEach(i => mk.push(...P4[i])); } };
      const sw = Math.max(1.2, w * .06), FTm = .3048;
      // v0.75 (Wayne): the centerline runs between the two designation markings (AC 150/5340-1M para 2.4: "spaced between the runway landing
      // designation markings", Fig. A-1), from 40 ft past each one's far edge. v0.76 (Wayne, from Fig. A-1): threshold stripes 150 ft,
      // 40 ft gap, then the L/C/R letter (60 ft), 20 ft gap, the numerals (60 ft), 40 ft gap, first centerline stripe
      const dLen = id => (/[LCR]$/i.test(String(id || '')) ? 140 : 60) * FTm, dAt = 6 + 150 * FTm + 40 * FTm;
      const c0 = dAt + dLen(rw.idA) + 40 * FTm, c1 = L - (dAt + dLen(rw.idB) + 40 * FTm);
      for (let a = c0; a + 120 * FTm <= c1; a += 200 * FTm) quad(a, a + 120 * FTm, -sw / 2, sw / 2);   // centerline
      quad(0, L, w - sw, w - sw * .2); quad(0, L, -w + sw * .2, -w + sw);   // edges
      [[0, 1], [L, -1]].forEach(([e, d]) => { quad(Math.min(e, e + d * 3), Math.max(e, e + d * 3), -w + sw, w - sw);   // threshold bar
        const n = 4, kw = (w - 3 * sw) / (n * 2); for (let k = 0; k < n; k++) [1, -1].forEach(sd => { const c0 = sd * (1.5 * sw + k * 2 * kw), c1 = c0 + sd * kw;   // piano keys
          const a0 = e + d * 6, a1 = e + d * (6 + 150 * FTm); quad(Math.min(a0, a1), Math.max(a0, a1), Math.min(c0, c1), Math.max(c0, c1)); }); });
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mk, 3));
      world.add(new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0xf2f2ee, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8 })));
      // v0.73 (Wayne): runway numbers past the piano keys, read from the approach; the L/C/R letter nearer the threshold, as painted
      [[rw.idA, 0, 1], [rw.idB, L, -1]].forEach(([id, e, d]) => { if (!id) return; const m = String(id).match(/^0*(\d+)([LCR]?)$/i); if (!m) return;
        // canvas = the marking's footprint: 60 ft rows (numerals far, letter near the threshold) with the 20 ft gap between, glyphs filling each row
        const c = document.createElement('canvas'), two = !!m[2], row = 220; c.width = 256; c.height = two ? Math.round(row * 140 / 60) : row; const ctx = c.getContext('2d');
        ctx.fillStyle = '#f2f2ee'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = '700 300px "IBM Plex Sans", Arial, sans-serif';
        const capFit = (txt, top) => { const mm = ctx.measureText(txt), hh = (mm.actualBoundingBoxAscent || 215) + (mm.actualBoundingBoxDescent || 0);
          ctx.save(); ctx.translate(128, top); ctx.scale(Math.min(1, 240 / mm.width), row / hh); ctx.fillText(txt, 0, mm.actualBoundingBoxAscent || 215); ctx.restore(); };
        capFit(m[1], 0); if (two) capFit(m[2].toUpperCase(), c.height - row);
        const tex = new THREE.CanvasTexture(c); tex.anisotropy = aniso;
        const len = dLen(id), wid = Math.min(2 * (w - 2 * sw), len * c.width / c.height), at = dAt + len / 2;
        const g2 = new THREE.PlaneGeometry(wid, len); g2.rotateX(-Math.PI / 2); g2.rotateY(Math.atan2(-ux * d, -uz * d));
        const x = A[0] + ux * (e + d * at), z = A[1] + uz * (e + d * at), t = (e + d * at) / L;
        const yy = R.h(e + d * at) + .6;
        const mesh = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8 }));
        mesh.position.set(x, yy, z); world.add(mesh); }); });

    // ---------- v0.55 (Wayne): sharper imagery around the two airports ----------
    // Esri World Imagery at zoom 15 (~4 m a pixel at 34° N, against ~63 m at zoom 11) over about 4 NM around the departure runway
    // and the arrival threshold, draped on the same terrain surface (so runways and the aircraft stay on the ground); loaded after the
    // view opens and faded in
    // v1.30: a drape is left out under the finer one on top of it (rectangles in a uniform array), so each sits on the graded ground
    // itself instead of a lattice of the one below, and none shows through
    const Z17H = { value: Array.from({ length: 48 }, () => new THREE.Vector4(1, 1, -1, -1)) }; let z17n = 0;
    const holeShader = (U, name, N) => sh => { sh.uniforms[name] = U;
      sh.vertexShader = 'varying vec2 vHxz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHxz = position.xz;');
      sh.fragmentShader = `uniform vec4 ${name}[${N}];\nvarying vec2 vHxz;\n` + sh.fragmentShader.replace('void main() {', `void main() {\n for (int q = 0; q < ${N}; q++) if (vHxz.x > ${name}[q].x && vHxz.x < ${name}[q].z && vHxz.y > ${name}[q].y && vHxz.y < ${name}[q].w) discard;`); };
    const SQ15 = [];   // v1.29: the two airports' zoom-15 squares (lattice and corners), for the sharper runway squares below
    (async () => {
      const spots = [Sm[0], Sm.find(p => p.s >= path.sThr) || Sm[Sm.length - 1]];
      for (const c of spots){ if (!my.alive || !c) return;
        const dLat = 4 / 60, dLon = dLat / Math.cos(c.lat * Math.PI / 180), bb = { n: c.lat + dLat, s: c.lat - dLat, w: c.lon - dLon, e: c.lon + dLon };
        let im; try { im = await imagery(bb, 15); } catch (e){ continue; } if (!my.alive) return;
        // v1.26 (15-Dec-2026, Wayne; from Fly the Approach v0.22): simple 3-D trees and bushes (shared site/trees.js) within 1.5 km of the
        // airport, placed where this imagery looks like vegetation (read now, before the canvas is freed on upload); none on the runways
        // (+25 m beside, 60 m past the ends) or at sea level; on the 2 m-lifted drape; look by GGP_TREES.regionFor (or desert scrub when
        // the imagery is arid). ?trees=0 turns them off.
        if (window.GGP_TREES && !/[?&]trees=0\b/.test(location.search)) try {
          const cxz = P.toXZ([c.lat, c.lon]);
          const keep = (x, z) => { if (Math.hypot(x - cxz[0], z - cxz[1]) > 1500 || hAt(x, z) < 1.5) return false;
            for (const r of RWP){ const ex = x - r.A[0], ez = z - r.A[1], al = ex * r.ux + ez * r.uz, cr = -ex * r.uz + ez * r.ux; if (al > -60 && al < r.L + 60 && Math.abs(cr) < r.w + 25) return false; }
            return true; };
          const K = im.cv.width / ((im.I.tx1 - im.I.tx0 + 1) * 256), px = ll => { const [mx, my2] = RC.merc(ll[0], ll[1], im.z); return [(mx - im.I.tx0) * 256 * K, (my2 - im.I.ty0) * 256 * K]; };
          const p1 = px(P.toLL(cxz[0] - 1600, cxz[1] - 1600)), p2 = px(P.toLL(cxz[0] + 1600, cxz[1] + 1600));
          const pts = GGP_TREES.sample(im.cv, im.I, im.z, { toXZ: ll => P.toXZ(ll), keep, rect: [Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), Math.abs(p2[0] - p1[0]), Math.abs(p2[1] - p1[1])], cap: PHONE ? 4000 : 25000, cell: PHONE ? 7 : 5 });
          if (pts.length){ const el = hAt(cxz[0], cxz[1]), region = el < 1400 && pts.arid ? 'north' : GGP_TREES.regionFor(c.lat, el);
            const tr = GGP_TREES.build(THREE, pts, { hAt, Y: h => h, lift: 2, region, seaMin: 1.5 }); world.add(tr.group); }
        } catch (e){ console.warn('trees.js', e); }
        const a = P.toXZ([bb.n, bb.w]), b2 = P.toXZ([bb.s, bb.e]), px0 = Math.min(a[0], b2[0]), px1 = Math.max(a[0], b2[0]), pz0 = Math.min(a[1], b2[1]), pz1 = Math.max(a[1], b2[1]);
        const pc = 90, nx = Math.ceil((px1 - px0) / pc) + 1, nz = Math.ceil((pz1 - pz0) / pc) + 1, ps = new Float32Array(nx * nz * 3), pu = new Float32Array(nx * nz * 2);
        const { tx0: u0, ty0: v0, tx1: u1, ty1: v1 } = im.I;
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++){ const x = px0 + i * pc, z = pz0 + j * pc, k = j * nx + i, ll = P.toLL(x, z);
          ps[k*3] = x; ps[k*3+1] = hAt(x, z) + 2; ps[k*3+2] = z; const [mx, my2] = RC.merc(ll[0], ll[1], im.z); pu[k*2] = (mx - u0) / (u1 - u0 + 1); pu[k*2+1] = 1 - (my2 - v0) / (v1 - v0 + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.BufferAttribute(pu, 2));
        { const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++){ const q = j * nx + i; idx.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); } g.setIndex(idx); }
        g.computeVertexNormals();
        const t = freeOnUpload(new THREE.CanvasTexture(im.cv)); t.anisotropy = aniso;
        const mat = new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 });
        mat.onBeforeCompile = holeShader(Z17H, 'uZ17', 48);   // v1.30: not drawn under a finished zoom-17 square
        world.add(new THREE.Mesh(g, mat)); SQ15.push({ px0, pz0, px1, pz1, pc, nx, nz }); const qi = SQ15.length - 1;
        const t0 = performance.now(), fade = () => { const f = Math.min(1, (performance.now() - t0) / 700); mat.opacity = f; if (f < 1 && my.alive) requestAnimationFrame(fade);
          else { mat.transparent = false; mat.needsUpdate = true; if (qi < 2) APTH.value[qi].set(px0 + 1, pz0 + 1, px1 - 1, pz1 - 1); } }; fade(); }
      // v1.29 (19-Dec-2026, Wayne; from Fly the Approach v0.16): sharper runways and short finals. The zoom-15 squares above are ~4 m a
      // pixel, so takeoffs and landings looked soft. Each runway of the two airports now gets 900 m squares of zoom-17 imagery (~1 m a
      // pixel; zoom 16 on phones) along its length and out to about 1 NM past each end, draped 0.6 m above the zoom-15 surface on its
      // exactly the same heights (that square's 90 m lattice), so runways, buildings, trees and the aircraft keep their ground.
      if (!my.alive) return;
      const Z17 = PHONE ? 16 : 17, HS = 450;
      // v1.29: the depth buffer is logarithmic, so polygon offset can't settle two drapes at one height (Wayne: flashes on the KOXR
      // runway). v1.30: these squares sit 2.6 m above the graded ground, the zoom-15 drape is left out under them once they are in,
      // and the drawn runways ride 3.2 m above it.
      const centers = [];
      (D.rws || []).forEach(rw => { const A = P.toXZ(rw.A), B = P.toXZ(rw.B), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
        for (let a = -2 * HS - HS; a <= L + 3 * HS + 1; a += 2 * HS) centers.push([A[0] + ux * Math.min(a, L + 3 * HS), A[1] + uz * Math.min(a, L + 3 * HS)]); });
      const done = [];
      for (const c of centers){ if (!my.alive) return;
        if (done.some(d => Math.abs(d[0] - c[0]) < HS && Math.abs(d[1] - c[1]) < HS)) continue;   // runways sharing a field share squares
        const Q = SQ15.find(q => c[0] - HS >= q.px0 && c[0] + HS <= q.px1 && c[1] - HS >= q.pz0 && c[1] + HS <= q.pz1); if (!Q) continue;
        done.push(c);
        const r = [c[0] - HS, c[1] - HS, c[0] + HS, c[1] + HS], LL = [P.toLL(r[0], r[1]), P.toLL(r[2], r[1]), P.toLL(r[0], r[3]), P.toLL(r[2], r[3])];
        const bb = { n: Math.max(...LL.map(q => q[0])), s: Math.min(...LL.map(q => q[0])), w: Math.min(...LL.map(q => q[1])), e: Math.max(...LL.map(q => q[1])) };
        let im; try { im = await imagery(bb, Z17); } catch (e){ continue; } if (!my.alive) return;
        const n = 2 * HS / 30 + 1, ps = new Float32Array(n * n * 3), pu = new Float32Array(n * n * 2), { tx0: u0, ty0: v0, tx1: u1, ty1: v1 } = im.I;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){ const x = r[0] + i * 30, z = r[1] + j * 30, k = j * n + i, ll = P.toLL(x, z);
          ps[k*3] = x; ps[k*3+1] = hAt(x, z) + 2.6 /* v1.30: the graded ground itself; the zoom-15 drape is left out under it */; ps[k*3+2] = z; const [mx, my2] = RC.merc(ll[0], ll[1], im.z); pu[k*2] = (mx - u0) / (u1 - u0 + 1); pu[k*2+1] = 1 - (my2 - v0) / (v1 - v0 + 1); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(ps, 3)); g.setAttribute('uv', new THREE.BufferAttribute(pu, 2));
        { const idx = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++){ const q = j * n + i; 
            idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); } g.setIndex(idx); }
        g.computeVertexNormals();
        const t = freeOnUpload(new THREE.CanvasTexture(im.cv)); t.anisotropy = aniso;
        const mat = new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0 });
        world.add(new THREE.Mesh(g, mat));
        const t0 = performance.now(), fade = () => { const f = Math.min(1, (performance.now() - t0) / 700); mat.opacity = f; if (f < 1 && my.alive) requestAnimationFrame(fade);
          else { mat.transparent = false; mat.needsUpdate = true; if (z17n < 48) Z17H.value[z17n++].set(r[0] + 1, r[1] + 1, r[2] - 1, r[3] - 1); } }; fade(); }
    })();

    // ---------- v1.18 (14-Dec-2026, Wayne: Hudson River at 600 ft looked soft en route): en-route detail patch ----------
    // While flying (not in Spotlight), a square of sharp Esri imagery on finer terrain rides just ahead of the aircraft: about
    // 4 NM across at zoom 15 below 2,500 ft AGL (~4 m a pixel), 8 NM at zoom 14 to 6,000 ft AGL, 16 NM at zoom 13 above; terrain from
    // Terrain Tiles two zooms lower (~19 m at zoom 13) on a 30 m grid (45 m on phones). It moves up every half its width, fades in,
    // and the coarse terrain under it is hidden; the one behind is dropped (phones: Safari's memory, v0.87). Its heights blend back
    // to the coarse surface at its edges and within the airports' sharp squares, so runways, buildings, obstacles and AGL readouts
    // keep the surface they were built on. A picture aid only.
    const DET = { cur: null, busy: false, keep: new Set(), z: 0 };
    // v1.39 (Wayne, 21-Dec-2026: the sharp patch's far edge showed as a line stepping forward): on computers the patch is twice as wide
    // at the same zoom (8 NM at zoom 15; ~3,700 px, inside the 4,096 px budget), so the sharp ground reaches about twice as far ahead;
    // phones keep 4 NM (their 2,048 px budget). Its outer 15% fades out into the coarse ground instead of ending in a line.
    const DETK = PHONE ? 1 : 2, detHS = z => 2 * NM * 2 ** (15 - z) * DETK;
    const detAptRects = [Sm[0], Sm.find(p => p.s >= path.sThr) || Sm[Sm.length - 1]].filter(Boolean).map(c => {
      const dLat = 4 / 60, dLon = dLat / Math.cos(c.lat * Math.PI / 180), a = P.toXZ([c.lat + dLat, c.lon - dLon]), b2 = P.toXZ([c.lat - dLat, c.lon + dLon]);
      return [Math.min(a[0], b2[0]), Math.min(a[1], b2[1]), Math.max(a[0], b2[0]), Math.max(a[1], b2[1])]; });
    const detAt = sv => { let lo = 0, hi = Sm.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].s <= sv) lo = m; else hi = m; } return Sm[lo]; };
    async function detBuild(cx, cz, z){
      const HS = Math.min(detHS(z), (x1 - x0) / 2, (z1 - z0) / 2);
      cx = Math.max(x0 + HS, Math.min(x1 - HS, cx)); cz = Math.max(z0 + HS, Math.min(z1 - HS, cz));
      const r = [cx - HS, cz - HS, cx + HS, cz + HS];
      const L = [P.toLL(r[0], r[1]), P.toLL(r[2], r[1]), P.toLL(r[0], r[3]), P.toLL(r[2], r[3])];
      const bb = { n: Math.max(...L.map(q => q[0])), s: Math.min(...L.map(q => q[0])), w: Math.min(...L.map(q => q[1])), e: Math.max(...L.map(q => q[1])) };
      // imagery: our own mosaic, so the tiles shared with the next patch are kept, and the rest let go
      const I = RC.tileRange(bb, z), ims = await RC.pool(I.list, 8, ([x, y]) => imageTile(z, x, y));
      const prev = DET.keep; DET.keep = new Set(I.list.map(([x, y]) => z + '/' + x + '/' + y));
      prev.forEach(k => { if (!DET.keep.has(k)) IT.delete(k); });
      if (!my.alive) return null;
      // v1.41 (Wayne, iPhone: a slight stutter remained at each patch swap): phones draw this patch at most 1,536 px a side (~40% less to
      // hand to the graphics chip in one go than 2,048), and every device draws its tiles 8 a frame instead of all in one frame
      const W = (I.tx1 - I.tx0 + 1) * 256, Hh = (I.ty1 - I.ty0 + 1) * 256, K = Math.min(1, (PHONE ? 1536 : MAXPX) / Math.max(W, Hh)), cv = document.createElement('canvas');
      cv.width = Math.round(W * K); cv.height = Math.round(Hh * K); const g = cv.getContext('2d'); g.fillStyle = '#6b6252'; g.fillRect(0, 0, cv.width, cv.height);
      const nextFrame = () => new Promise(ok => requestAnimationFrame(() => ok()));
      for (let i = 0; i < I.list.length; i++){ const [x, y] = I.list[i]; if (ims[i]) g.drawImage(ims[i], (x - I.tx0) * 256 * K, (y - I.ty0) * 256 * K, 256 * K + 1, 256 * K + 1); if (i % 8 === 7){ await nextFrame(); if (!my.alive) return null; } }
      let T = null; try { T = await RC.terrain(bb, Math.max(10, z - 2)); } catch (e){}
      await new Promise(ok => requestAnimationFrame(() => ok()));   // v1.41: the surface is built in a frame of its own
      if (!my.alive) return null;
      const cell = (PHONE ? 45 : 30) * 2 ** (15 - z) * DETK /* v1.42: the wider computer patch keeps the same number of triangles (its terrain is two zooms coarser anyway) */, n = Math.ceil(2 * HS / cell) + 1, st = 2 * HS / (n - 1), BW = .12 * 2 * HS, AB = .5 * NM;
      const ps = new Float32Array(n * n * 3), pu = new Float32Array(n * n * 2), span = [I.tx1 - I.tx0 + 1, I.ty1 - I.ty0 + 1];
      const FW = .15 * 2 * HS, pc = new Float32Array(n * n * 4).fill(1);   // v1.39: the outer 15% fades out (vertex alpha)
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){
        const x = r[0] + i * st, zz = r[1] + j * st, k = j * n + i, ll = P.toLL(x, zz), hc = hAt(x, zz) /* v1.30: graded near runways */;
        let w = Math.min(1, Math.min(i, n - 1 - i, j, n - 1 - j) * st / BW);
        detAptRects.forEach(R => { const dx = Math.max(R[0] - x, 0, x - R[2]), dz = Math.max(R[1] - zz, 0, zz - R[3]); w = Math.min(w, Math.hypot(dx, dz) / AB); });
        const hf = T && T.missing === 0 ? T.elevM(ll[0], ll[1]) : hc, h = hc + w * (hf - hc);
        ps[k*3] = x; ps[k*3+1] = h + 1; ps[k*3+2] = zz;
        { const f = Math.min(1, Math.min(i, n - 1 - i, j, n - 1 - j) * st / FW); pc[k*4+3] = f * f * (3 - 2 * f); }
        const [mx, my2] = RC.merc(ll[0], ll[1], z); pu[k*2] = (mx - I.tx0) / span[0]; pu[k*2+1] = 1 - (my2 - I.ty0) / span[1]; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(ps, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(pu, 2)); geo.setAttribute('color', new THREE.BufferAttribute(pc, 4));
      { const idx = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++){ const q = j * n + i; idx.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); } geo.setIndex(idx); }
      geo.computeVertexNormals();
      const t = freeOnUpload(new THREE.CanvasTexture(cv)); t.anisotropy = aniso;
      const mat = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 1; world.add(mesh);
      return { mesh, mat, r, c: [cx, cz], HS, z, cell: st, fw: FW };
    }
    const detDrop = q => { if (!q) return; world.remove(q.mesh); q.mesh.geometry.dispose(); if (q.mat.map) q.mat.map.dispose(); q.mat.dispose(); };
    // v1.38 (Wayne, 21-Dec-2026): prefetch. When a flight starts, the imagery and terrain tiles every sharp patch along the route will need
    // are downloaded in route order, ahead of the aircraft, into the browser's cache only (nothing is drawn or kept in memory), so each
    // patch builds from the cache instead of waiting on the network, even at 16×. Phones fetch only the next 15 NM ahead, as they go.
    const PRE = { list: null, i: 0, busy: 0, done: 0, bytes: 0, t0: 0, on: false, builds: [], gapMs: 0 };
    function preList(){
      const L = [], seen = new Set();
      for (let sv = 0; sv <= path.len; sv += .5 * NM){
        const p = detAt(sv), agl = (p.alt - p.gnd) * FT, z = agl < 2500 ? 15 : agl < 6000 ? 14 : 13, HS = detHS(z), a = detAt(Math.min(path.len, sv + .9 * HS));
        const LL = [P.toLL(a.x - HS, a.z - HS), P.toLL(a.x + HS, a.z - HS), P.toLL(a.x - HS, a.z + HS), P.toLL(a.x + HS, a.z + HS)];
        const bb = { n: Math.max(...LL.map(q => q[0])), s: Math.min(...LL.map(q => q[0])), w: Math.min(...LL.map(q => q[1])), e: Math.max(...LL.map(q => q[1])) };
        RC.tileRange(bb, z).list.forEach(([x, y]) => { const k = 'i' + z + '/' + x + '/' + y; if (!seen.has(k)){ seen.add(k); L.push({ s: sv, u: `${ESRI}${z}/${y}/${x}` }); } });
        const zt = Math.max(10, z - 2); RC.tileRange(bb, zt).list.forEach(([x, y]) => { const k = 't' + zt + '/' + x + '/' + y; if (!seen.has(k)){ seen.add(k); L.push({ s: sv, u: `.netlify/functions/terrain?z=${zt}&x=${x}&y=${y}` }); } });
      }
      return L;
    }
    function preTick(sNow){
      if (!PRE.on || !PRE.list) return;
      // v1.42 (Wayne: after a jump ahead, the sharp ground took ~2 s to come in): on a jump (inset map, slider) the prefetch moves to
      // the new position instead of working through the tiles behind it
      if (PRE.lastS != null && Math.abs(sNow - PRE.lastS) > 1 * NM){ let k = PRE.list.findIndex(it => it.s >= sNow - .5 * NM); if (k < 0) k = PRE.list.length; if (k > PRE.i || sNow < PRE.lastS) PRE.i = k; }
      PRE.lastS = sNow;
      const ahead = PHONE ? 15 * NM : Infinity;
      while (PRE.busy < (PHONE ? 2 : 6) && PRE.i < PRE.list.length){   // v1.40: phones fetch 2 at a time, so the prefetch stays in the background
        const it = PRE.list[PRE.i]; if (it.s < sNow - 2 * NM){ PRE.i++; continue; }   // already behind: the patch has come and gone
        if (it.s > sNow + ahead) break;
        PRE.i++; PRE.busy++;
        fetch(it.u, { mode: 'cors', credentials: 'omit' }).then(r => r.ok ? r.blob() : null).then(b => { if (b) PRE.bytes += b.size; }).catch(() => {}).finally(() => { PRE.busy--; PRE.done++; });
      }
    }
    function detailTick(s){
      if (DET.cur && !SPOT){ const r = DET.cur.r; if (s.x < r[0] || s.x > r[2] || s.z < r[1] || s.z > r[3]) PRE.gapMs += 16; }   // aircraft past the sharp patch (about one frame)
      if (DET.busy || SPOT || !my.alive) return;
      const agl = (s.alt - s.gnd) * FT, z = agl < 2500 ? 15 : agl < 6000 ? 14 : 13, HS = detHS(z);
      const a = detAt(s.s + .9 * HS), cur = DET.cur;   // v1.29 (Wayne: sharp ground should come in further ahead): centered 0.9 of its half-width ahead (was 0.45), so it reaches about 1.9× ahead
      if (cur && cur.z === z && Math.hypot(a.x - cur.c[0], a.z - cur.c[1]) < .4 * HS) return;   // and moves up a little sooner (0.4, was 0.5)
      if (cur && cur.z !== z && Math.hypot(a.x - cur.c[0], a.z - cur.c[1]) < .5 * HS && Math.abs(agl - (cur.z === 15 ? 2500 : 6000)) < 300) return;   // no flapping at the boundary
      DET.busy = true; const tb = performance.now();
      detBuild(a.x, a.z, z).then(q => { if (!q){ DET.busy = false; return; } PRE.builds.push(Math.round(performance.now() - tb));
        const t0 = performance.now(), fade = () => { if (!my.alive) return; const f = Math.min(1, (performance.now() - t0) / 600); q.mat.opacity = f;
          if (f < 1){ requestAnimationFrame(fade); return; }
          q.mat.polygonOffsetFactor = q.mat.polygonOffsetUnits = -1; q.mat.needsUpdate = true;   // v1.39: stays transparent for its faded edge
          const old = DET.cur; DET.cur = q; detDrop(old); const e = q.fw + q.cell;   // the coarse ground stays under the faded edge
          HOLE.value.set(q.r[0] + e, q.r[1] + e, q.r[2] - e, q.r[3] - e); DET.busy = false; };
        fade(); }).catch(() => { DET.busy = false; });
    }

    // ---------- v0.65 (Wayne): 3-D buildings around the two airports, from FEMA's USA Structures ----------
    // FEMA / ORNL building footprints (every US structure over 450 sq ft; public domain), within 1.5 NM of the departure runway and the
    // arrival threshold, 2,000 a page, kept for this session. Height: FEMA's measured HEIGHT (metres) where it has one, otherwise
    // stylized by the building's use. A picture aid only: the FAA obstacles stay the source for clearance.
    const BLD = new Map();
    // v1.29 (19-Dec-2026, Wayne; from Fly the Approach v0.19): runway outlines (x/z) handed to buildings.js, so no footprint stands on a runway
    const RWPOLY = (D.rws || []).map(rw => { const A = P.toXZ(rw.A), B = P.toXZ(rw.B), L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, w = Math.max(20, rw.widthFt / FT) / 2;
      return [[A[0] - uz * w, A[1] + ux * w], [B[0] - uz * w, B[1] + ux * w], [B[0] + uz * w, B[1] - ux * w], [A[0] + uz * w, A[1] - ux * w]]; });
    const STYL = { Residential: 6, Commercial: 10, Industrial: 9, Government: 10, Education: 9, Assembly: 10, Agriculture: 5, 'Utility and Misc': 4 };
    // v0.66 (Wayne): two rings: every building within 1.5 NM, plus the large ones (footprint ≥ 1,000 m² or measured height ≥ 15 m)
    // out to 5 NM; up to 60,000 nearby per airport (dense fields such as SMO have ~37,000 within 1.5 NM)
    async function femaAll(c, nm, where, cap){
      const dLat = nm / 60, dLon = dLat / Math.cos(c.lat * Math.PI / 180), key = c.lat.toFixed(3) + ',' + c.lon.toFixed(3) + '|' + nm + '|' + where;
      if (BLDCACHE.has(key)) return BLDCACHE.get(key); const feats = [];
      try { for (let off = 0; off < cap; off += 2000){
          const q = new URLSearchParams({ where, geometry: `${(c.lon - dLon).toFixed(5)},${(c.lat - dLat).toFixed(5)},${(c.lon + dLon).toFixed(5)},${(c.lat + dLat).toFixed(5)}`,
            geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: 'OBJECTID,HEIGHT,OCC_CLS,PRIM_OCC,SQMETERS', outSR: '4326', geometryPrecision: '6',
            resultOffset: String(off), resultRecordCount: '2000', f: 'geojson' });
          const r = await fetch(FEMA_BLD + '/query?' + q); if (!r.ok) break; const j = await r.json(); if (!my.alive) return feats;
          const f = j.features || []; feats.push(...f); if (f.length < 2000) break; }
        BLDCACHE.set(key, feats); } catch (e){}
      return feats;
    }
    const cM = new THREE.Color(0xe2ddd2), cS = new THREE.Color(0xb9b4aa), seen = new Set();
    let obsL = null; const bldAbs = new Set();   // v1.24: the FAA obstacles as handed to obstacles.js (set below), and the FAA buildings absorbed so far
    // v1.24 (15-Dec-2026, Wayne; from Fly the Approach v0.17): buildings from the shared site/buildings.js — types from FEMA's
    // occupancy (PRIM_OCC) or OSM's building tag, pitched roofs and facades by type; FAA buildings that fall on a footprint raise it to
    // the FAA height and lose their own box (obstacles.js v1.6 absorb). The v0.65 boxes stay as the fallback.
    function addBuildings(feats, tag){
      feats = feats.filter(f => { const id = f.id != null ? f.id : (f.properties || {}).OBJECTID; if (id == null) return true; if (seen.has(id)) return false; seen.add(id); return true; });
      if (!feats.length) return;
      if (window.GGP_BLD && GGP_BLD.build){ try {
          const dof = (obsL || []).filter(o => String(o.type).toUpperCase() === 'BLDG' && !bldAbs.has(o));
          const b = GGP_BLD.build(THREE, feats, { toXZ: ll => P.toXZ(ll), hAt, Y: h => h, dof, keepOff: RWPOLY, lift: 2 });   // v1.29: keepOff, no buildings on runways   // v1.25: the airports' sharp imagery is draped 2 m up
          b.absorbed.forEach(o => bldAbs.add(o)); if (obs3d && obs3d.absorb) obs3d.absorb(bldAbs);
          b.group.children.forEach(m => { m.material.transparent = true; m.material.opacity = 0; });
          world.add(b.group); BLD.set(tag, { n: b.n, counts: b.counts, faa: b.absorbed.size });
          const t0 = performance.now(), fade = () => { const f = Math.min(1, (performance.now() - t0) / 700); b.group.children.forEach(m => { m.material.opacity = f; if (f >= 1){ m.material.transparent = false; m.material.needsUpdate = true; } }); if (f < 1 && my.alive) requestAnimationFrame(fade); }; fade();
          return; } catch (e){ console.warn('buildings.js', e); } }
      const pos = [], col = []; let n = 0, nH = 0;
      for (const f of feats){
        const g = f.geometry; if (!g) continue; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        const pr = f.properties || {}, hM = pr.HEIGHT > 0 ? Math.min(450, pr.HEIGHT) : null, ht = hM || STYL[pr.OCC_CLS] || 6, cc = hM ? cM : cS; if (hM) nH++;
        for (const pl of polys){ const ring = pl[0]; if (!ring || ring.length < 4) continue;
          const pts = ring.map(([lon, lat]) => P.toXZ([lat, lon])); if (pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop(); if (pts.length < 3) continue;
          const base = Math.min(...pts.map(p => hAt(p[0], p[1]))) - 1, top = base + 1 + ht; n++;
          for (let i = 0; i < pts.length; i++){ const a2 = pts[i], b3 = pts[(i + 1) % pts.length];
            pos.push(a2[0], base, a2[1], b3[0], base, b3[1], b3[0], top, b3[1], a2[0], base, a2[1], b3[0], top, b3[1], a2[0], top, a2[1]); for (let k = 0; k < 6; k++) col.push(cc.r, cc.g, cc.b); }
          let tri; try { tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []); } catch (e){ tri = []; }
          tri.forEach(t => t.forEach(k => { pos.push(pts[k][0], top, pts[k][1]); col.push(cc.r, cc.g, cc.b); })); } }
      if (!pos.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0 });
      world.add(new THREE.Mesh(g, mat)); BLD.set(tag, { n, nH });
      const t0 = performance.now(), fade = () => { const f = Math.min(1, (performance.now() - t0) / 700); mat.opacity = f; if (f < 1 && my.alive) requestAnimationFrame(fade); else { mat.transparent = false; mat.needsUpdate = true; } }; fade();
    }
    (async () => {
      const spots = [Sm[0], Sm.find(p => p.s >= path.sThr) || Sm[Sm.length - 1]].filter(Boolean);
      const osmAt = new Set();
      const getBc = (fn, c) => fetch(`.netlify/functions/${fn}?lat=${c.lat.toFixed(4)}&lon=${c.lon.toFixed(4)}`).then(r => r.ok ? r.json() : null).catch(() => null);
      for (const c of spots){ if (!my.alive) return;
        // v1.24: nearby first, at both airports — FEMA within ~2.8 km (1.5 NM), capped at 12,000 (the box shrinks in dense areas;
        // KSMO had ~37,000 within 1.5 NM), with Microsoft's estimated heights joined on where FEMA has none
        const near = window.GGP_BLD ? await GGP_BLD.fema(c.lat, c.lon, 2.8).catch(() => []) : await femaAll(c, 1.5, '1=1', 60000); if (!my.alive) return;
        if (near.length){ if (window.GGP_BLD && !near.some(f => (f.properties || {}).HEIGHT > 0)){ const m = await getBc('msbld', c); if (!my.alive) return; GGP_BLD.join(near, (m && m.features) || []); }
          addBuildings(near, 'near ' + c.lat.toFixed(3)); continue; }
        // v0.79 (Wayne): outside FEMA's US coverage (Mexico, Canada): OpenStreetMap buildings within about 2 km, through the app's
        // osmbld function (a week's CDN cache per airport); heights from OSM's height / building:levels tags, otherwise stylized by use
        // v0.83 (Wayne): Microsoft's machine-detected footprints asked too (msbld); whichever source has more buildings is drawn
        const getB = fn => fetch(`.netlify/functions/${fn}?lat=${c.lat.toFixed(4)}&lon=${c.lon.toFixed(4)}`).then(r => r.ok ? r.json() : null).catch(() => null);
        const [o, m] = await Promise.all([getB('osmbld'), getB('msbld')]); if (!my.alive) return;
        const a = (o && o.features) || [], b = (m && m.features) || [];
        if (a.length || b.length){ addBuildings(b.length > a.length ? b : a, (b.length > a.length ? 'ms ' : 'osm ') + c.lat.toFixed(3)); osmAt.add(c); } }
      for (const c of spots){ if (!my.alive) return; if (osmAt.has(c)) continue; addBuildings(await femaAll(c, 5, 'SQMETERS >= 1000 OR HEIGHT >= 15', 20000), 'large ' + c.lat.toFixed(3)); }
      my.buildings = [...BLD.entries()];
    })();

    // ---------- the planned path: amber line, light curtain to the ground, fix posts ----------
    // v0.51 (Wayne: "course got opaque again"): in Chase the camera rides ~40 m behind the aircraft on the path, i.e. inside the
    // route tubes; the tubes now fade out within ~600 m of the camera so they never wash the view
    const nearFade = (m, d0 = 140, d1 = 600) => { m.onBeforeCompile = sh => {
        sh.vertexShader = 'varying float vCamD;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vCamD = -mvPosition.z;');
        sh.fragmentShader = 'varying float vCamD;\n' + sh.fragmentShader.replace(/}\s*$/, `  gl_FragColor.a *= smoothstep(${d0.toFixed(1)}, ${d1.toFixed(1)}, vCamD);\n}`); };
      m.customProgramCacheKey = () => 'nearFade' + d0 + '_' + d1;   // v0.58: each fade distance gets its own shader
      m.transparent = true; return m; };
    const routeCol = {};   // the tube and line, and each vertex's distance along the route, for the leg colours
    { const pts = [], cur = []; Sm.forEach((p, i) => { if (i % 4 && i !== Sm.length - 1) return; pts.push(new THREE.Vector3(p.x, p.alt + 6, p.z)); cur.push(p); });
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), segs = Math.min(4000, pts.length * 2), RAD = 6;
      const tube = new THREE.TubeGeometry(curve, segs, 45, RAD, false);
      // tube vertex k lies on tubular segment floor(k / (RAD + 1)), at arc-length fraction i / segs; map that to the route's s
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i-1] + pts[i].distanceTo(pts[i-1])); const tot = cum[cum.length - 1];
      const sOfU = u => { const L = u * tot; let lo = 0, hi = cum.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (cum[m] <= L) lo = m; else hi = m; }
        const f = cum[hi] > cum[lo] ? (L - cum[lo]) / (cum[hi] - cum[lo]) : 0; return cur[lo].s + (cur[hi].s - cur[lo].s) * f; };
      const nv = tube.attributes.position.count, tS = new Float32Array(nv); for (let k = 0; k < nv; k++) tS[k] = sOfU(Math.floor(k / (RAD + 1)) / segs);
      // v0.75 (Wayne): near the runways the see-through course tube fades out (below ~400 ft AGL, gone under ~80 ft): each vertex gets its height above ground
      { const sA = cur.map(p => p.s), aglAt = sv => { let lo = 0, hi = sA.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (sA[m] <= sv) lo = m; else hi = m; }
          const f = sA[hi] > sA[lo] ? Math.min(1, Math.max(0, (sv - sA[lo]) / (sA[hi] - sA[lo]))) : 0, a = cur[lo].alt - cur[lo].gnd, b = cur[hi].alt - cur[hi].gnd; return a + (b - a) * f; };
        const ag = new Float32Array(nv); for (let k = 0; k < nv; k++) ag[k] = aglAt(tS[k]); tube.setAttribute('aAgl', new THREE.BufferAttribute(ag, 1)); }
      tube.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      // v0.2 (Wayne): dashed and see-through, like Mexican Airstrips' pattern and visual-approach lines: an alpha stripe texture
      // along the tube (its u runs 0 → 1 along the route), about 600 m dashes and 400 m gaps
      const dc = document.createElement('canvas'); dc.width = 64; dc.height = 4; const dx = dc.getContext('2d'); dx.fillStyle = '#000'; dx.fillRect(0, 0, 64, 4); dx.fillStyle = '#fff'; dx.fillRect(0, 0, 38, 4);
      const dashTex = new THREE.CanvasTexture(dc); dashTex.wrapS = THREE.RepeatWrapping; dashTex.magFilter = THREE.NearestFilter; dashTex.repeat.set(Math.max(1, tot / 1000), 1);
      const tubeMat = nearFade(new THREE.MeshBasicMaterial({ vertexColors: true, alphaMap: dashTex, transparent: true, opacity: .36, depthWrite: false }));
      { const nf = tubeMat.onBeforeCompile; tubeMat.onBeforeCompile = sh => { nf(sh);
          sh.vertexShader = 'attribute float aAgl;\nvarying float vAgl;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vAgl = aAgl;');
          sh.fragmentShader = 'varying float vAgl;\n' + sh.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a *= smoothstep(25.0, 120.0, vAgl);\n}'); };
        tubeMat.customProgramCacheKey = () => 'nearFadeAgl'; }
      const tubeMesh = new THREE.Mesh(tube, tubeMat);
      tubeMesh.renderOrder = 7; world.add(tubeMesh);
      const lg = new THREE.BufferGeometry().setFromPoints(pts); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pts.length * 3), 3));
      const rLine = new THREE.Line(lg, nearFade(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .25, depthWrite: false }), 60, 300)); rLine.renderOrder = 7; world.add(rLine);
      Object.assign(routeCol, { tube, tS, lg, lS: cur.map(p => p.s) });
      const pc = [], ic = []; cur.forEach((p, i) => { pc.push(p.x, Math.min(p.alt, p.gnd), p.z, p.x, p.alt, p.z); if (i){ const a = (i - 1) * 2; ic.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pc, 3)); g.setIndex(ic);
      const curtain = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .08, side: THREE.DoubleSide, depthWrite: false })); curtain.renderOrder = 6; world.add(curtain);
      path.marks.forEach(m => { const p = Sm.reduce((a, q) => Math.abs(q.s - m.s) < Math.abs(a.s - m.s) ? q : a, Sm[0]);
        const g2 = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.x, hAt(p.x, p.z), p.z), new THREE.Vector3(p.x, p.alt, p.z)]);
        world.add(new THREE.Line(g2, new THREE.LineBasicMaterial({ color: 0xffffff })));
        label(m.id + ' ' + fmt(r10(p.altFt)) + "'", '#ffd27a', p.x, p.alt + 120, p.z, .03).wpS = m.s; }); }   // v1.01: wpS = its distance along the route

    // fade factor per airspace: inside it (laterally and between its floor and ceiling) → 0.12; within 1 NM of its sides → rising to 1
    const inR = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++){ const xi = r[i][0], zi = r[i][1], xj = r[j][0], zj = r[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c; } return c; };
    const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
    function fadeAirspace(on){
      const x = camera.position.x, z = camera.position.z, hM = camera.position.y / EX, gFt = hAt(x, z) * FT, aFt = hM * FT;
      FADE.forEach(FA => { let f = 1;
        if (on){ const bd = RC.band(FA.a, gFt), within = aFt > bd.lo - 300 && aFt < bd.hi + 300;
          FA.rings.forEach(rings => { const outer = rings[0];
            if (within && inR(x, z, outer) && !rings.slice(1).some(h => inR(x, z, h))) f = Math.min(f, .12);
            else { let d = 1e12; for (let i = 0; i < outer.length && d > 0; i++) d = Math.min(d, segD(x, z, outer[i], outer[(i + 1) % outer.length])); f = Math.min(f, .12 + .88 * Math.min(1, d / NM)); } }); }
        FA.f = f; });
    }
    // v0.5: each frame: Spotlight (held) makes the airspace you're in / about to enter / skimming nearly solid and dims the rest;
    // otherwise the fade above, with the airspace being entered (2 NM) or skimmed pulsing about once a second
    // v0.53 (Wayne): pulses are amber where the path comes close (skims) and red where it is inside or about to enter (2 NM);
    // inside, only the colour and outline pulse (no extra wall opacity), so the view around the aircraft isn't washed
    let SPOT = false;
    const PULSE = { close: new THREE.Color(0xffb000), inside: new THREE.Color(0xff3030) };
    // v0.58 (Wayne: "didn't pulse"): a 1-pixel outline changing colour can't be seen, so a pulsing airspace's floor and ceiling outlines
    // are drawn as ~60 m tubes (built the first time they're needed), faded out close to the camera
    function glowOf(FA){
      if (FA.glow !== undefined) return FA.glow; FA.glow = null; if (!FA.fl) return null;
      const mat = nearFade(new THREE.MeshBasicMaterial({ color: 0xffb000, transparent: true, opacity: .8, depthWrite: false }), 250, 1400);
      const grp = new THREE.Group(); grp.visible = false; grp.renderOrder = 6;
      FA.rings.forEach(R => R.forEach(r => [FA.fl, FA.cl].forEach(hf => {
        const pts = r.map(p => new THREE.Vector3(p[0], hf(p[0], p[1]), p[1])); if (pts.length < 3) return; pts.push(pts[0].clone());
        const V = pts.filter((p, i) => !i || p.distanceToSquared(pts[i - 1]) > 1); if (V.length < 3) return;
        // v0.58: a polyline curve whose samples land exactly on the vertices (one tube segment per edge), so corners aren't cut
        const n = V.length - 1, cv = new THREE.Curve();
        cv.getPoint = (t, tgt = new THREE.Vector3()) => { const u = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(u); return tgt.copy(V[i]).lerp(V[i + 1], u - i); };
        cv.getPointAt = cv.getPoint;
        cv.getTangentAt = (t, tgt = new THREE.Vector3()) => { const u = Math.min(n - 1e-9, Math.max(0, t * n)), i = Math.floor(u); return tgt.copy(V[i + 1]).sub(V[i]).normalize(); };
        cv.getTangent = cv.getTangentAt;
        const m = new THREE.Mesh(new THREE.TubeGeometry(cv, n, 60, 5, false), mat); m.renderOrder = 6; grp.add(m); })));
      asGroup.add(grp); FA.glow = { grp, mat }; return FA.glow;
    }
    function applyAirspace(now, sv){
      const flying = F.on && sv != null, tg = flying ? targetsAt(sv) : { spot: new Set(), pulse: new Map() }, pw = .5 + .5 * Math.sin(now / 1000 * 2 * Math.PI);
      FADE.forEach(FA => { if (FA.hid) return; const [w, c, l] = FA.mats, nm = FA.a.name, hatched = HATCHED(FA.a.kind);
        if (!FA.col) FA.col = [w[0].color.clone(), c[0].color.clone(), l[0].color.clone()];
        // v0.57 (Wayne): only the outline edges pulse: amber when nearing (about to enter, or passing close), red when inside
        const pk = flying ? tg.pulse.get(FA.a) : null, pc = pk === 'in' ? PULSE.inside : pk ? PULSE.close : null;
        [w, c, l].forEach((m, i) => m[0].color.copy(FA.col[i])); if (pc) l[0].color.lerp(pc, .25 + .75 * pw);
        { const gl = pc ? glowOf(FA) : FA.glow; if (gl){ gl.grp.visible = !!pc; if (pc){ gl.mat.color.copy(pc); gl.mat.opacity = .3 + .65 * pw; } } }   // v0.58: also in Spotlight
        if (flying && SPOT){ const on = tg.spot.has(FA.a);
          w[0].opacity = on ? (hatched ? .95 : .45) : w[1] * .2; c[0].opacity = on ? .3 : 0; l[0].opacity = on ? 1 : .25; return; }
        const f = flying ? FA.f : 1;
        w[0].opacity = w[1] * f; c[0].opacity = c[1] * f;
        l[0].opacity = pk ? .55 + .45 * pw : l[1] * Math.max(.35, f); });
      spotTag.hidden = !(flying && SPOT);
      if (flying && SPOT){ const as = [...tg.spot]; const t = as.length ? as.map(a => `${a.name} · ${tg.band.get(a) || ''}`).join('  |  ') : 'No airspace you are in or nearing within 3 NM';
        if (spotTag.textContent !== t) spotTag.textContent = t; }
    }

    // leg colours: before flying the whole route is ahead (cyan); while flying, flown / active / ahead by leg
    const legAt = sv => { const L = path.legS; let k = 0; for (let i = 0; i < L.length; i++) if (L[i] != null && L[i] <= sv) k = i; return k; };
    const C3 = { flown: new THREE.Color(RTE_CSS.flown), active: new THREE.Color(RTE_CSS.active), ahead: new THREE.Color(RTE_CSS.ahead) };
    let colLeg = -2;
    function colorRoute(leg){   // leg = -1: not flying
      if (leg === colLeg) return; colLeg = leg;
      const paint = (attr, sArr) => { const a = attr.array; for (let k = 0; k < sArr.length; k++){ const l = legAt(sArr[k]), c = leg < 0 ? C3.ahead : l < leg ? C3.flown : l === leg ? C3.active : C3.ahead; a[k*3] = c.r; a[k*3+1] = c.g; a[k*3+2] = c.b; } attr.needsUpdate = true; };
      paint(routeCol.tube.attributes.color, routeCol.tS); paint(routeCol.lg.attributes.color, routeCol.lS);
      // v0.5 (magenta option A): the active leg solid hot magenta with a white edge, so it reads as a line even inside Class C
      if (activeT){ activeT.forEach(m => { world.remove(m); m.geometry.dispose(); m.material.dispose(); }); activeT = null; }
      if (leg >= 0){ const pts = []; const ag = []; Sm.forEach((p, i) => { if (p.leg === leg && (i % 3 === 0)){ pts.push(new THREE.Vector3(p.x, p.alt + 6, p.z)); ag.push(p.alt - p.gnd); } });
        if (pts.length > 1){ const cv = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), n = Math.min(1500, pts.length * 2);
          const rk = REC.on ? 1 / 3 : 1;   // v0.62 (Wayne): a third as thick in videos
          const core = new THREE.Mesh(new THREE.TubeGeometry(cv, n, 26 * rk, 6, false), nearFade(new THREE.MeshBasicMaterial({ color: RTE_CSS.active, transparent: true, opacity: .8, depthWrite: false })));
          const edge = new THREE.Mesh(new THREE.TubeGeometry(cv, n, 40 * rk, 6, false), nearFade(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, side: THREE.BackSide, depthWrite: false })));
          // v1.29 (Wayne, KAVX: the runway's far end ran off into the sky, then a hexagon over it on final): the active tube is a 6-sided
          // tunnel, so seen along the final or the runway it read as a runway rising, or a hexagon. Like the dashed course tube, it now
          // fades out below ~400 ft AGL and is gone under ~80 ft, by each vertex's height above ground along the leg.
          [core, edge].forEach(m => { const G = m.geometry, nv = G.attributes.position.count, segs = n, R = 7, a = new Float32Array(nv);
            for (let k = 0; k < nv; k++){ const u = Math.floor(k / R) / segs * (ag.length - 1), i0 = Math.floor(u), i1 = Math.min(ag.length - 1, i0 + 1); a[k] = ag[i0] + (ag[i1] - ag[i0]) * (u - i0); }
            G.setAttribute('aAgl', new THREE.BufferAttribute(a, 1));
            const nf = m.material.onBeforeCompile; m.material.onBeforeCompile = sh => { nf(sh);
              sh.vertexShader = 'attribute float aAgl;\nvarying float vAgl;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vAgl = aAgl;');
              sh.fragmentShader = 'varying float vAgl;\n' + sh.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a *= smoothstep(25.0, 120.0, vAgl);\n}'); };
            m.material.customProgramCacheKey = () => 'nearFadeAgl'; });
          core.renderOrder = 9; edge.renderOrder = 8; world.add(edge, core); activeT = [core, edge]; } }
    }
    let activeT = null;
    colorRoute(-1);

    // ---------- v0.4: FAA obstacles near the path (posts from the ground to their top; red/white bands, as in Mexican Airstrips) ----------
    let stripeTex = null;
    const stripes = () => { if (stripeTex) return stripeTex; const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
      x.fillStyle = '#f2f2f0'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#e8322b';
      for (let k = -64; k < 128; k += 32){ x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 16, 0); x.lineTo(k + 16 - 64, 64); x.lineTo(k - 64, 64); x.closePath(); x.fill(); }
      stripeTex = new THREE.CanvasTexture(c); stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping; stripeTex.repeat.set(1, 4); return stripeTex; };
    const OBS = D.obs || [], obsPosts = [];
    // v1.14 (14-Dec-2026, Wayne; from Fly the Approach v0.8): each obstacle drawn by its FAA type at true size, painted and lit from
    // its FAA codes, pylons joined by wires (shared site/obstacles.js, GGP_OBS.scene). The distance symbol and ground-to-top line go
    // only on the close ones (within 500 ft of the planned path, outside the terminal areas), which also keep their label.
    // The striped posts below stay only as the fallback if obstacles.js didn't load.
    let obs3d = null;
    const isClose = o => o.clr < 500 && !o.term;
    if (window.GGP_OBS && GGP_OBS.scene && OBS.length){ try {
      const L = OBS.map(o => ({ id: o.id, lat: o.ll[0], lon: o.ll[1], type: o.type, agl: o.agl, msl: o.amsl, light: String(o.lit || 'U').trim(), mark: o.mark || 'U', qty: o.qty || 1, _o: o }));
      obsL = L; obs3d = GGP_OBS.scene(THREE, L, { toXZ: ll => P.toXZ(ll), hAt, Y: h => h, flag: x => isClose(x._o), hPx: () => renderer.domElement.clientHeight || 700 });
      world.add(obs3d.group); } catch (e) { obs3d = null; console.warn('obstacles.js', e); } }
    OBS.forEach(o => { const g = hAt(o.xz[0], o.xz[1]), top = o.amsl / FT, hgt = Math.max(15, top - g);
      if (!obs3d){ const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ map: stripes(), color: isClose(o) ? 0xffffff : 0xb9bec6 }));
        m.position.set(o.xz[0], g + hgt / 2, o.xz[1]); m.scale.set(1, hgt, 1); m.userData = { w: 1 }; world.add(m); obsPosts.push(m); }
      if (isClose(o)) label(`${window.GGP_OBS ? GGP_OBS.typeName(o.type) : o.type.toLowerCase()} ${fmt(o.amsl)}'`, '#ff8a75', o.xz[0], top + 40, o.xz[1], .024, 25000); });

    // ---------- views ----------
    let mid = [0, 0];
    const xs = Sm.map(p => p.x), zs = Sm.map(p => p.z), rx0 = Math.min(...xs), rx1 = Math.max(...xs), rz0 = Math.min(...zs), rz1 = Math.max(...zs);
    function view(k){
      let tgt, dist, el = rad(38), az = 0;   // az 0 = camera south of the target, looking north (north up, as the 2-D map)
      if (k === 'route'){ tgt = [(rx0 + rx1) / 2, (rz0 + rz1) / 2]; dist = Math.max(rx1 - rx0, rz1 - rz0) * 1.05 + 20000; el = rad(42); }
      else { const p = k === 'dep' ? Sm[Math.min(Sm.length - 1, 30)] : Sm[Math.max(0, Sm.findIndex(q => q.s >= path.sFF) - 1)]; tgt = [p.x, p.z]; dist = 9 * NM; el = rad(24); az = rad(-30); }
      const ty = Y(hAt(tgt[0], tgt[1]));
      controls.target.set(tgt[0], ty, tgt[1]);
      camera.position.set(tgt[0] + Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, tgt[1] + Math.cos(az) * Math.cos(el) * dist);
      controls.update(); mid = tgt;
      box.querySelectorAll('.v3-ctl [data-v]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.v === k)));
    }
    box.querySelectorAll('.v3-ctl [data-v]').forEach(btn => btn.addEventListener('click', () => view(btn.dataset.v)));
    box.querySelectorAll('.v3-ctl [data-ex]').forEach(btn => btn.addEventListener('click', () => {
      const old = EX; EX = +btn.dataset.ex; world.scale.y = EX; placeLabels();
      controls.target.y *= EX / old; camera.position.y *= EX / old; controls.update();
      box.querySelectorAll('.v3-ctl [data-ex]').forEach(q => q.setAttribute('aria-pressed', String(q === btn)));
    }));
    view('dep');   // v0.88 (Wayne): opens on the departure; the whole-route view of a long route is a thin tilted strip

    const hud = box.querySelector('.v3-hud'), north = box.querySelector('.v3-north'), ctl = box.querySelector('.v3-ctl');
    const REC = { on: false };   // v0.61: video recording state
    // v0.61: while recording, the drawing buffer is the video's size (1920×1080 or 1080×1920), shown letterboxed in the view
    const sizeView = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const el = renderer.domElement;
      if (REC.on){ renderer.setSize(REC.RW, REC.RH, false); camera.aspect = REC.RW / REC.RH; const k = Math.min(w / REC.RW, h / REC.RH);
        Object.assign(el.style, { position: 'absolute', width: Math.round(REC.RW * k) + 'px', height: Math.round(REC.RH * k) + 'px', left: Math.round((w - REC.RW * k) / 2) + 'px', top: Math.round((h - REC.RH * k) / 2) + 'px' }); }
      else { Object.assign(el.style, { position: '', width: '', height: '', left: '', top: '' }); renderer.setSize(w, h, false); camera.aspect = w / h; }
      camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(sizeView);
    ro.observe(box);

    // =================== Fly the route ===================
    const L_ = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
    // v1.32 (Wayne): detailed aircraft at real size, nose toward -z, wheels at y = 0, x to the right.
    // Low wing after a PA-28-181 Archer (35 ft 6 in span, 24 ft long, flaps 10/25/40); high wing after a 182S/T
    // (36 ft span, 29 ft long, flaps 10/20/FULL 38°). Lofted fuselage with windows and a two-colour cheatline, wings with
    // dihedral, flaps, ailerons and elevator / stabilator that move, nav lights, strobes, landing light, prop, and a
    // cockpit (glareshield, panel with a live attitude display, windshield posts, side windows) for the Pilot view.
    // Generic livery, no makers' names or logos; made-up registration N-GGP.
    const AC = {
      low: { // PA-28-181-like
        fus: [[-3.20, .36, .92, 1.44, 2.2, 0], [-2.95, .48, .80, 1.54, 2.5, 0], [-2.05, .57, .68, 1.58, 2.7, .05], [-1.85, .59, .64, 1.72, 2.8, .12], [-1.33, .60, .62, 1.99, 2.8, .25],
              [0.30, .60, .63, 1.99, 2.8, .25], [0.95, .55, .72, 1.76, 2.7, .2], [1.40, .48, .82, 1.57, 2.5, .1], [2.60, .28, 1.02, 1.46, 2.3, 0], [3.60, .10, 1.18, 1.41, 2.2, 0], [3.77, .03, 1.27, 1.36, 2, 0]],
        fw: -2.05, thrustY: 1.20, spinner: [-3.20, -3.55, .22], propZ: -3.27, propR: .965,
        // v1.06 (Wayne): the same glass panes as the high wing, on this model's own window layout (painting off)
        glass: () => false,
        panes: { side: [[[-1.25, 1.51], [-1.21, 1.47], [-0.39, 1.47], [-0.35, 1.51], [-0.35, 1.82], [-0.39, 1.86], [-1.21, 1.86], [-1.25, 1.82]], [[-0.25, 1.51], [-0.21, 1.47], [0.26, 1.47], [0.3, 1.51], [0.3, 1.82], [0.26, 1.86], [-0.21, 1.86], [-0.25, 1.82]], [[.42, 1.51], [.46, 1.47], [.82, 1.47], [.86, 1.51], [.86, 1.60], [.82, 1.635], [.46, 1.84], [.42, 1.82]]],
                 top: [{ z0: -2.03, z1: -1.36, lo: [[-2.03, 1.60], [-1.36, 1.50]] }], lines: [] },
        stripes: [[-.06, .07, 0], [-.17, -.11, 1]], colors: [0x1f4e8c, 0xb3352c],
        wing: { y: .74, dih: 7, cam: .02, st: [[0, -1.55, .05, .15], [2.70, -1.55, .05, .15], [5.30, -1.02, .05, .12], [5.41, -.98, .02, .10]],
                flap: [.62, 2.70, .38], ail: [2.95, 5.05, .32], walk: [.62, 1.25] },
        stab: { y: 1.18, piv: 3.15, all: true, st: [[0, 2.95, 3.73, .09], [1.80, 2.95, 3.73, .09]] },
        fin: [[1.36, 2.30, 3.78], [1.62, 2.88, 3.78], [2.21, 3.30, 3.80]], finBand: [1.98, 2.08], reg: [1.75, 3.40, .62],
        gear: { main: [1.55, -.35, .27, .86], nose: [-2.75, .23, .86], leg: 'oleo' },
        struts: null,
        cab: { w: .60, floor: .80, sill: 1.46, roof: 1.97, glZ: -2.02, glY: 1.56, glD: .26, wsTop: [-1.33, 1.97], rear: .92, posts: [-.30, .36], winTop: 1.87, eye: [-.28, 1.80, -.72] },
        flaps: [0, 10, 25, 40] },
      high: { // v1.05 (Wayne): Cessna 182 lines from the Owner's Manual "Principal Dimensions" drawing: length 28 ft 0.5 in, span 36 ft 2 in,
              // height 8 ft 10.5 in, stabilizer span 11 ft 8 in, main track 7 ft 11.5 in, prop 6 ft 10 in. Side view levelled and traced
              // (196.8 px/m along, 187.4 px/m up, from the length and height dimensions), z = 0 kept 1.75 m aft of the wing's leading edge
        fus: [[-3.38, .30, 1.04, 1.52, 2.2, 0], [-3.20, .45, .81, 1.56, 2.4, 0], [-2.89, .53, .67, 1.60, 2.6, .05], [-2.44, .57, .58, 1.64, 2.8, .12],
              [-1.76, .58, .51, 1.86, 2.8, .3], [-0.12, .58, .51, 1.80, 2.8, .3], [0.16, .56, .52, 1.60, 2.7, .25], [0.61, .50, .55, 1.41, 2.6, .18],
              [1.22, .40, .59, 1.34, 2.4, .08], [1.68, .33, .62, 1.30, 2.3, 0], [2.75, .20, .69, 1.18, 2.2, 0], [3.51, .11, .76, 1.09, 2.2, 0], [3.99, .04, .90, 1.02, 2, 0]],
        fw: -2.44, thrustY: 1.34, spinner: [-3.38, -3.80, .17], propZ: -3.69, propR: 1.04,
        // windshield; door window and the tapered rear side window; the rear ("omni-vision") window over the tail cone, aft of the wing
        glass: (x, y, z, t) => false && (z > -2.40 && z < -1.77 && y > 1.66) || (Math.abs(x) > .3 && ((z > -1.55 && z < -.76 && y > 1.32 && y < 1.71) || (z > -.68 && z < .08 && y > 1.30 && y < 1.62 - (z + .68) * .26)))
          || (z > -.06 && z < .55 && t > .5),
        // v1.05: real glass panes instead of painted squares: outlines traced from the drawing as [z, y] (side windows), and the
        // windshield and rear window as bands over the top, between z0 and z1 above a lower edge [[z, y], ...]
        panes: { side: [[[-1.537, 1.685], [-1.52, 1.745], [-1.47, 1.742], [-.83, 1.668], [-.79, 1.64], [-.785, 1.36], [-.82, 1.307], [-1.48, 1.384], [-1.53, 1.40]],
                         [[-.673, 1.62], [-.64, 1.646], [-.30, 1.608], [-.10, 1.56], [.02, 1.45], [.06, 1.24], [.03, 1.208], [-.64, 1.286], [-.673, 1.31]]],
                 top: [{ z0: -2.36, z1: -1.775, lo: [[-2.36, 1.654], [-1.775, 1.414]] }, { z0: -.04, z1: .58, lo: [[-.04, 1.72], [.15, 1.60], [.38, 1.47], [.58, 1.43]], wide: .7 }],
                 lines: [[[-1.55, 1.75], [-.74, 1.66], [-.72, 1.0], [-.76, .655], [-.86, .62], [-1.55, .64]], [[-.15, 1.23], [.30, 1.23], [.33, .68], [.29, .615], [-.11, .61], [-.15, .67]]] },
        stripes: [[-.05, .06, 0], [-.15, -.10, 1]], colors: [0x7a1f2b, 0xc9a24a],
        wing: { y: 1.98, dih: 1.7, cam: .02, st: [[0, -1.75, -.12, .15], [2.55, -1.75, -.12, .15], [5.40, -1.75, -.63, .12], [5.51, -1.73, -.68, .10]],
                flap: [.62, 2.55, .45], ail: [2.80, 5.00, .30], walk: null },
        stab: { y: 1.02, piv: 3.47, all: false, st: [[0, 2.72, 4.02, .09], [1.78, 3.05, 3.94, .09]] },
        fin: [[1.25, 1.60, 4.12], [1.51, 2.75, 4.27], [1.72, 3.20, 4.39], [2.01, 3.51, 4.56], [2.33, 3.82, 4.74], [2.55, 4.15, 4.84]], finBand: [2.05, 2.15], reg: [1.72, 3.90, .55],
        gear: { main: [1.21, -1.04, .22, .50], nose: [-2.74, .19, .65], leg: 'spring' },
        struts: [[.50, .62, -1.83], [2.54, 0, -1.52]],
        cab: { w: .58, floor: .62, sill: 1.32, roof: 1.84, glZ: -2.40, glY: 1.64, glD: .28, wsTop: [-1.77, 1.86], rear: .55, posts: [-.72], winTop: 1.70, eye: [-.28, 1.62, -1.12] },
        flaps: [0, 10, 20, 38] }
    };
    const AF_U = [0, .015, .05, .12, .22, .35, .5, .65, .8, .92, 1];
    const yt = u => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
    // a closed airfoil loop for the part of the chord from u0 to u1: [thicknessAxis, chordAxis] pairs
    function foil(c, t, cam, u0, u1){
      const up = [], lo = [];
      for (const k of AF_U){ const u = u0 + (u1 - u0) * k, yc = cam * 4 * u * (1 - u) * c, h = t * c * yt(u); up.push([yc + h, u * c]); lo.push([yc - h, u * c]); }
      return up.concat(lo.reverse());
    }
    // join equal-length closed loops into a mesh (and close the ends); colorFn(x, y, z) paints each triangle
    function loft(rings, mat, colorFn, caps = true){
      const n = rings[0].length, pos = [], idx = [];
      rings.forEach(r => r.forEach(p => pos.push(p[0], p[1], p[2])));
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++){
        const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + (j + 1) % n, d = (i + 1) * n + j; idx.push(a, b, c, a, c, d); }
      if (caps) for (const i of [0, rings.length - 1]){ const r = rings[i], b0 = pos.length / 3; let cx = 0, cy = 0, cz = 0;
        r.forEach(p => { pos.push(p[0], p[1], p[2]); cx += p[0]; cy += p[1]; cz += p[2]; }); const ci = pos.length / 3; pos.push(cx / n, cy / n, cz / n);
        for (let j = 0; j < n; j++) idx.push(ci, b0 + j, b0 + (j + 1) % n); }
      let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      if (colorFn){ g = g.toNonIndexed(); const P = g.attributes.position, col = new Float32Array(P.count * 3), cc = new THREE.Color(), nq = (rings.length - 1) * n;
        // one colour per quad (both its triangles), so stripes and window edges come out square, not saw-toothed
        for (let k = 0; k < P.count; ){ const nv = k < nq * 6 ? 6 : 3; let x = 0, y = 0, z = 0; for (let q = 0; q < nv; q++){ x += P.getX(k + q); y += P.getY(k + q); z += P.getZ(k + q); }
          cc.set(colorFn(x / nv, y / nv, z / nv)); for (let q = 0; q < nv; q++){ col[(k + q) * 3] = cc.r; col[(k + q) * 3 + 1] = cc.g; col[(k + q) * 3 + 2] = cc.b; } k += nv; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
    }
    const lerpK = (K, z) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < z) i++; const a = K[i], b = K[i + 1], f = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
      return a.map((v, j) => v + (b[j] - v) * f); };
    const FUS_T0 = Array.from({ length: 15 }, (_, i) => -Math.cos(Math.PI * i / 14));
    function fusRing(z, K, FUS_T){ const [, w, bot, top, p, tum] = lerpK(K, z), mid = (top + bot) / 2, hh = (top - bot) / 2, R = [];
      for (const t of FUS_T) R.push([Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), 1 / p) * w * (1 - tum * Math.max(0, t)), mid + t * hh, z]);
      return R.concat(R.slice(1, -1).reverse().map(q => [-q[0], q[1], q[2]])); }
    let glowTex = null;
    const glow = (color, size) => { if (!glowTex){
        // v1.05 (Wayne: coloured speckles in the light glows on iPhone): Safari adds random noise to canvas pixels (its anti-fingerprinting
        // protection), which showed in these smooth gradients; the glow is now computed directly, with no canvas
        const N = 64, d = new Uint8Array(N * N * 4);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const r = Math.hypot(i + .5 - N / 2, j + .5 - N / 2) / (N / 2), a = r >= 1 ? 0 : r < .25 ? 1 - r / .25 * .4 : .6 * (1 - (r - .25) / .75), k = (j * N + i) * 4;
          d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(255 * a); }
        glowTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter; glowTex.needsUpdate = true; }
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); s.scale.setScalar(size); return s; };
    const rod = (a, b, r, mat, flat = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), mat); m.position.copy(A).add(B).multiplyScalar(.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); if (flat !== 1) m.scale.set(1, 1, flat); m.castShadow = true; return m; };

    window.__ftrAircraft = k => aircraft(k);   // v1.05: lets a developer look at the model on its own (no effect on the app)
    function aircraft(kind){
      const D = AC[kind] || AC.low, g = new THREE.Group(), ext = new THREE.Group(), cock = new THREE.Group(), DS = THREE.DoubleSide;
      const WHITE = 0xf3f3ef, GLASS = 0x223040, col = L_(0xffffff, { vertexColors: true, side: DS, emissive: 0x1c1c1c }), wm = L_(WHITE, { side: DS, emissive: 0x262626 }), dk = L_(0x2c3036, { side: DS }), tire = L_(0x1b1b1b);
      const C1 = D.colors[0], C2 = D.colors[1], U = { flaps: [], ails: [], strobes: [], kind, D };
      // fuselage: cowling (always shown) and cabin + tail cone (hidden in the Pilot view)
      const K = D.fus, tOf = (y, z) => { const [, , bot, top] = lerpK(K, z); return (y - (top + bot) / 2) / ((top - bot) / 2); };
      const paint = (x, y, z) => { const t = tOf(y, z); if (D.glass(x, y, z, t)) return GLASS;
        for (const [a, b, c] of D.stripes) if (t > a && t < b) return D.colors[c]; return WHITE; };
      const TT = [...new Set(FUS_T0.concat(...D.stripes.map(q => [q[0], q[1]])).map(t => +t.toFixed(4)))].sort((a, b) => a - b);
      const zs = []; for (let z = K[0][0]; z < K[K.length - 1][0]; z += .12) zs.push(z); zs.push(K[K.length - 1][0]); K.forEach(k => zs.push(k[0]));
      const zz = [...new Set(zs.map(z => +z.toFixed(3)))].sort((a, b) => a - b);
      g.add(loft(zz.filter(z => z <= D.fw + 1e-6).map(z => fusRing(z, K, TT)), col, paint));
      // v1.05: glass panes and panel lines, laid on the fuselage surface (the cabin's, so hidden with it in the Pilot view)
      if (D.panes){ const surfX = (y, z) => { const [, w, bot, top, p, tum] = lerpK(K, z), mid = (top + bot) / 2, hh = (top - bot) / 2, t = Math.max(-1, Math.min(1, (y - mid) / hh));
          return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), 1 / p) * w * (1 - tum * Math.max(0, t)); };
        const glassM = new THREE.MeshPhongMaterial({ color: 0x1f3246, specular: 0x4a5866, shininess: 40, emissive: 0x081018, side: DS });
        const inside = (P, z, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [zi, yi] = P[i], [zj, yj] = P[j];
          if ((yi > y) !== (yj > y) && z < (zj - zi) * (y - yi) / (yj - yi) + zi) c = !c; } return c; };
        // Sutherland-Hodgman: a polygon clipped to a convex outline
        const clipCvx = (poly, C) => { let ar = 0; for (let i = 0; i < C.length; i++){ const [a, b] = C[i], [c, d] = C[(i + 1) % C.length]; ar += a * d - c * b; } const sg = Math.sign(ar);
          let out = poly; for (let i = 0; i < C.length && out.length; i++){ const A = C[i], B = C[(i + 1) % C.length], inp = out; out = [];
            const side = q => sg * ((B[0] - A[0]) * (q[1] - A[1]) - (B[1] - A[1]) * (q[0] - A[0])) >= 0;
            const X = (p1, p2) => { const dx = p2[0] - p1[0], dy = p2[1] - p1[1], ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex; const t = ((A[0] - p1[0]) * ey - (A[1] - p1[1]) * ex) / den; return [p1[0] + t * dx, p1[1] + t * dy]; };
            for (let k = 0; k < inp.length; k++){ const cur = inp[k], prv = inp[(k + inp.length - 1) % inp.length], ci = side(cur), pi = side(prv);
              if (ci){ if (!pi) out.push(X(prv, cur)); out.push(cur); } else if (pi) out.push(X(prv, cur)); } }
          return out; };
        const mesh = (pos) => { const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gm.computeVertexNormals(); return new THREE.Mesh(gm, glassM); };
        // side windows: a fine grid of the outline's inside, each vertex put on the surface just outside it
        D.panes.side.forEach(P => { const zs_ = P.map(q => q[0]), ys_ = P.map(q => q[1]), z0 = Math.min(...zs_), z1 = Math.max(...zs_), y0 = Math.min(...ys_), y1 = Math.max(...ys_), h = .015;
          for (const sx of [-1, 1]){ const pos = [], V = (z, y) => [sx * (surfX(y, z) + .012), y, z];
            // each grid cell is clipped to the (convex) outline, so the edges are exact, not stepped (Wayne: the pointed tip looked ragged)
            for (let z = z0; z < z1; z += h) for (let y = y0; y < y1; y += h){ const Q = clipCvx([[z, y], [z + h, y], [z + h, y + h], [z, y + h]], P); if (Q.length < 3) continue;
              const A = V(...Q[0]); for (let i = 1; i < Q.length - 1; i++) pos.push(...A, ...V(...Q[i]), ...V(...Q[i + 1])); }
            ext.add(mesh(pos));
            const fr = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P.concat([P[0]]).map(([z, y]) => new THREE.Vector3(sx * (surfX(y, z) + .016), y, z))), new THREE.LineBasicMaterial({ color: 0x3a3f46 })); ext.add(fr); } });
        // windshield and rear window: bands over the top from one side's lower edge to the other's
        D.panes.top.forEach(B => { const pos = [], nz = 14, nt = 24, row = []; const lo = z => lerpK(B.lo.map(q => [q[0], q[1]]), z)[1];
          for (let i = 0; i <= nz; i++){ const z = B.z0 + (B.z1 - B.z0) * i / nz, [, , bot, top] = lerpK(K, z), r = []; let yb = Math.min(lo(z), top - .01);
            // v1.05 (Wayne): 'wide' narrows the band side to side: its lower edge moves up until the band is that share of its width
            if (B.wide){ const want = B.wide * surfX(yb, z); let a = yb, c = top; for (let q = 0; q < 30; q++){ const m = (a + c) / 2; if (surfX(m, z) > want) a = m; else c = m; } yb = a; }
            for (let k = 0; k <= nt; k++){ const u = k / nt, side = u < .5 ? -1 : 1, f = Math.abs(u - .5) * 2, y = top - (top - yb) * f;   // f: 0 at the crown, 1 at the lower edge
              r.push([side * (surfX(y, z) + .012), y + .008, z]); } row.push(r); }
          for (let i = 0; i < nz; i++) for (let k = 0; k < nt; k++){ const a = row[i][k], b = row[i + 1][k], c = row[i + 1][k + 1], d = row[i][k + 1]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
          ext.add(mesh(pos)); });
        // door and baggage door outlines
        D.panes.lines.forEach(P => { for (const sx of [-1, 1]) ext.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(P.concat([P[0]]).map(([z, y]) => new THREE.Vector3(sx * (surfX(y, z) + .006), y, z))), new THREE.LineBasicMaterial({ color: 0x9aa0a8 }))); }); }
      ext.add(loft(zz.filter(z => z >= D.fw - 1e-6).map(z => fusRing(z, K, TT)), col, paint));
      // spinner, inlets, prop (blurred disc plus two faint blades)
      const [zb, zt, rs] = D.spinner, sp = new THREE.Mesh(new THREE.ConeGeometry(rs, zb - zt, 16), wm); sp.rotation.x = -Math.PI / 2; sp.position.set(0, D.thrustY, (zb + zt) / 2); g.add(sp);
      for (const sx of [-1, 1]){ const inl = new THREE.Mesh(new THREE.CircleGeometry(.085, 12), L_(0x15181c, { side: DS })); inl.position.set(sx * .2, D.thrustY - .1, zb - .005); g.add(inl); }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(D.propR, 32), new THREE.MeshBasicMaterial({ color: 0x1e1e1e, transparent: true, opacity: .16, side: DS, depthWrite: false }));
      disc.position.set(0, D.thrustY, D.propZ); g.add(disc); U.disc = disc;
      const blades = new THREE.Group(); blades.position.set(0, D.thrustY, D.propZ);
      for (const s of [-1, 1]){ const b = new THREE.Mesh(new THREE.BoxGeometry(.09, D.propR - .12, .02), new THREE.MeshBasicMaterial({ color: 0x202020, transparent: true, opacity: .45 })); b.position.y = s * (D.propR + .12) / 2; blades.add(b); }
      g.add(blades); U.blades = blades;
      // wings: left and right halves, each in a frame tilted by the dihedral; flaps and ailerons on hinges
      const W = D.wing, wst = s => lerpK(W.st, s), WS = W.st[W.st.length - 1][0];
      for (const side of [-1, 1]){
        const half = new THREE.Group(); half.position.y = W.y; half.rotation.z = side * rad(W.dih); g.add(half);
        const ring = (s, cut) => { const [, zl, zte, t] = wst(s), c = zte - zl, u1 = cut ? (c - cut) / c : 1;
          return foil(c, t, W.cam, 0, u1).map(([y, z]) => [side * s, y, zl + z]); };
        const wpaint = (x, y, z) => { const s = Math.abs(x); if (W.walk && side > 0 && s > W.walk[0] && s < W.walk[1] && y > .02) return 0x4a4f55;
          return WHITE; };
        const seg = (s0, s1, cut) => { const rr = []; const n = Math.max(2, Math.ceil((s1 - s0) / .5)); for (let i = 0; i <= n; i++) rr.push(ring(s0 + (s1 - s0) * i / n, cut)); half.add(loft(rr, col, wpaint)); };
        const [f0, f1, fw] = W.flap, [a0, a1, aw] = W.ail;
        seg(0, f0, 0); seg(f0, f1, fw); seg(f1, a0, 0); seg(a0, a1, aw); seg(a1, WS - .02, 0);
        // rounded tip
        { const r0 = ring(WS - .02, 0), [, zl, zte] = wst(WS), r1 = r0.map(([x, y, z]) => [side * WS, y * .35, zl + (z - zl) * .9 + (zte - zl) * .05]); half.add(loft([r0, r1], col, wpaint)); }
        const surf = (s0, s1, w, into) => { const [, zl0, zte0] = wst(s0), hz = zte0 - w, piv = new THREE.Group(); piv.position.set(side * s0, 0, hz); half.add(piv);
          const rr = []; for (const s of [s0, (s0 + s1) / 2, s1]){ const [, zl, zte, t] = wst(s), c = zte - zl;
            rr.push(foil(c, t, W.cam, (c - w) / c, 1).map(([y, z]) => [side * (s - s0), y, zl + z - hz])); }
          piv.add(loft(rr, wm)); into.push({ piv, side }); };
        surf(f0 + .02, f1, fw, U.flaps); surf(a0 + .02, a1, aw, U.ails);
        // nav lights and strobes at the tip
        const [, zl, zte] = wst(WS), tipZ = zl + (zte - zl) * .3, nav = side < 0 ? 0xff2a2a : 0x2aff5a;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: nav })); bulb.position.set(side * (WS + .02), .02, tipZ); half.add(bulb);
        const gl = glow(nav, .9); gl.position.copy(bulb.position); half.add(gl);
        const st = glow(0xffffff, 3.2); st.position.set(side * (WS + .03), .02, tipZ + .25); st.visible = false; half.add(st); U.strobes.push(st);
      }
      // wing struts (high wing)
      if (D.struts) for (const sx of [-1, 1]){ const [a, b] = D.struts; const yb = W.y + b[0] * Math.tan(rad(W.dih)) - .1; g.add(rod([sx * a[0], a[1], a[2]], [sx * b[0], yb, b[2]], .055, wm, .35)); }
      // tail: horizontal surface (all-moving stabilator, or fixed stabilizer with elevator), swept fin, registration
      { const S = D.stab, sw = (s, u0, u1, zoff) => { const [, zl, zte, t] = lerpK(S.st, s), c = zte - zl; return foil(c, t, 0, u0, u1); };
        const SP = S.st[S.st.length - 1][0];
        const elevPiv = new THREE.Group(); elevPiv.position.set(0, S.y, S.piv); ext.add(elevPiv); U.elev = elevPiv;
        for (const side of [-1, 1]){
          if (S.all){ const rr = [0, SP / 2, SP].map(s => { const [, zl] = lerpK(S.st, s); return sw(s, 0, 1).map(([y, z]) => [side * s, y, zl + z - S.piv]); }); elevPiv.add(loft(rr, wm)); }
          else { const fix = [0, SP / 2, SP].map(s => { const [, zl, zte] = lerpK(S.st, s), c = zte - zl, u1 = (S.piv - zl) / c; return sw(s, 0, u1).map(([y, z]) => [side * s, S.y + y, zl + z]); }); ext.add(loft(fix, wm));
            const mov = [0, SP / 2, SP].map(s => { const [, zl, zte] = lerpK(S.st, s), c = zte - zl, u0 = (S.piv - zl) / c; return sw(s, u0, 1).map(([y, z]) => [side * s, y, zl + z - S.piv]); }); elevPiv.add(loft(mov, wm)); } }
        const F_ = D.fin, finRings = F_.map(([y, zl, zte]) => foil(zte - zl, .09, 0, 0, 1).map(([x, z]) => [x, y, zl + z]));
        ext.add(loft(finRings, col, (x, y) => y > D.finBand[0] && y < D.finBand[1] ? C1 : y >= D.finBand[1] ? C2 : WHITE));
        const top = F_[F_.length - 1], tl = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); tl.position.set(0, top[0] - .05, top[2] + .02); ext.add(tl);
        const tg = glow(0xffffff, .7); tg.position.copy(tl.position); ext.add(tg);
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const cx = cv.getContext('2d'); cx.fillStyle = '#20262d'; cx.font = 'bold 50px Arial, Helvetica, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('N-GGP', 128, 34);
        const tex = new THREE.CanvasTexture(cv), [ry, rz, rw] = D.reg;
        for (const sx of [-1, 1]){ const pl = new THREE.Mesh(new THREE.PlaneGeometry(rw, rw / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
          const [, zl, zte] = lerpK(F_.map(f => [f[0], f[1], f[2]]), ry), th = .09 * (zte - zl) * .55; pl.position.set(sx * (th + .006), ry, rz); pl.rotation.y = sx * Math.PI / 2; ext.add(pl); } }
      // landing gear with wheel fairings
      { const G = D.gear, pant = L_(WHITE, { emissive: 0x262626 }), wheel = (x, z, r) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .14, 16), tire); w.rotation.z = Math.PI / 2; w.position.set(x, r, z); g.add(w);
          const p = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), pant); p.scale.set(.11, r * .95, r * 1.65); p.position.set(x, r + .03, z + .04); p.castShadow = true; g.add(p); };
        const [mx, mz, mr, my] = G.main;
        for (const sx of [-1, 1]){ wheel(sx * mx, mz, mr);
          if (G.leg === 'oleo') g.add(rod([sx * mx, mr + .1, mz], [sx * mx, my, mz], .045, L_(0xb8bcc2)));
          else g.add(rod([sx * .48, my, mz - .05], [sx * (mx - .06), mr + .12, mz], .05, wm, .3)); }
        const [nz, nr, ny] = G.nose; wheel(0, nz, nr); g.add(rod([0, nr + .1, nz + .02], [0, ny, nz + .22], .04, L_(0xb8bcc2))); }
      // landing light: in the cowling (low wing) or the left wing's leading edge (high wing)
      { const ll = glow(0xfff6d8, 2); if (kind === 'low') ll.position.set(0, D.thrustY - .18, D.spinner[0] - .02); else ll.position.set(-1.9, W.y - .12 + 1.9 * Math.tan(rad(W.dih)), W.st[0][1] - .12);
        ll.visible = false; g.add(ll); U.land = ll; }
      // cockpit for the Pilot view
      { const B = D.cab, trim = L_(0x7a7d82, { side: DS, emissive: 0x1e2024 }), head = L_(0xcfcac0, { side: DS, emissive: 0x403c36 }), panelM = L_(0x2b2f35, { side: DS }), frame = L_(0x5d6168, { side: DS });
        const box = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); cock.add(q); return q; };
        const zp = B.glZ + B.glD;   // panel face
        box(B.w * 2, .07, B.glD, 0, B.glY - .035, B.glZ + B.glD / 2, panelM);   // glareshield
        box(B.w * 2, .52, .06, 0, B.glY - .33, zp + .02, panelM);                 // panel
        box(B.w * 2, .03, B.rear - zp, 0, B.floor, (zp + B.rear) / 2, trim);      // floor
        box(B.w * 2 + .04, .03, B.rear - B.wsTop[0], 0, B.roof + .02, (B.wsTop[0] + B.rear) / 2, head);   // headliner
        box(B.w * 2, B.roof - B.floor, .04, 0, (B.roof + B.floor) / 2, B.rear, trim);   // rear bulkhead
        box(B.w * 2, .05, .06, 0, B.wsTop[1] - .01, B.wsTop[0], frame);   // windshield header
        for (const sx of [-1, 1]){
          box(.04, B.sill - B.floor, B.rear - B.glZ, sx * B.w, (B.sill + B.floor) / 2, (B.glZ + B.rear) / 2, trim);   // side wall below the windows
          box(.04, B.roof - B.winTop + .04, B.rear - B.wsTop[0], sx * B.w, (B.roof + B.winTop) / 2, (B.wsTop[0] + B.rear) / 2, trim);   // above the windows
          cock.add(rod([sx * (B.w - .04), B.glY + .02, B.glZ + .02], [sx * (B.w - .08), B.wsTop[1] - .02, B.wsTop[0]], .03, frame));   // windshield posts
          box(.035, B.roof - B.sill, .05, sx * (B.w - .01), (B.roof + B.sill) / 2, B.wsTop[0] + .04, frame);   // door's front frame
          for (const pz of B.posts) box(.05, B.winTop - B.sill + .02, .08, sx * B.w, (B.winTop + B.sill) / 2, pz, frame);
          }   // no yokes: they wouldn't move (Wayne)
        // panel screens: a live attitude display in front of the pilot, a simple map display beside it
        const scr = (x, w, h, ch = 192, y = B.glY - .15) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = ch; const tex = new THREE.CanvasTexture(cv);
          const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); m.position.set(x, y, zp + .055); cock.add(m); return { cv, ctx: cv.getContext('2d'), tex }; };
        U.pfd = scr(-.28, .25, .344, 352, B.glY - .055 - .172); const mfd = scr(.06, .25, .19), mc = mfd.ctx;   // v1.41: PFD taller, same top edge: attitude above, HSI below (Wayne)
        mc.fillStyle = '#16222c'; mc.fillRect(0, 0, 256, 192); mc.strokeStyle = 'rgba(120,160,190,.25)'; mc.lineWidth = 1;
        for (let i = 0; i < 256; i += 32){ mc.beginPath(); mc.moveTo(i, 0); mc.lineTo(i, 192); mc.stroke(); } for (let i = 0; i < 192; i += 32){ mc.beginPath(); mc.moveTo(0, i); mc.lineTo(256, i); mc.stroke(); }
        mc.strokeStyle = '#d14fd1'; mc.lineWidth = 4; mc.beginPath(); mc.moveTo(128, 180); mc.lineTo(128, 20); mc.stroke();
        mc.fillStyle = '#fff'; mc.beginPath(); mc.moveTo(128, 92); mc.lineTo(120, 112); mc.lineTo(128, 106); mc.lineTo(136, 112); mc.closePath(); mc.fill(); mfd.tex.needsUpdate = true;
        cock.visible = false; }
      g.add(ext, cock); U.ext = ext; U.cock = cock; U.eye = D.cab.eye; U.flapDeg = D.flaps;
      g.userData = U; g.rotation.order = 'YXZ'; return g;
    }
    // v1.07 (Wayne, 12-Dec-2026, from Mexican Airstrips v1.47): the Pilot view is a pseudo-PFD over the 3-D view (shared site/pfd.js,
    // FlySto / G1000 synthetic-vision style) in place of the cockpit and panel: groundspeed tape (no wind or airspeed is modeled),
    // MSL tape with the target-altitude bug (planned altitude; 50 ft over the threshold on the 3 NM final) and VSI, AGL, conformal
    // attitude with the flight path marker, HSI on magnetic heading (WMM-2025) with the course and CDI on the active leg (full scale
    // 1 NM), GPS ENR, or TERM within 30 NM of the departure or arrival airport. Advisory only.
    function drawPfd(U, s){
      if (!F.pfd) return;
      const mv = D.magVar || 0, mag = t => ((t - mv) % 360 + 360) % 360, leg = path.legs[Math.min(path.legs.length - 1, s.leg)];
      const LX = leg.B[0] - leg.A[0], LZ = leg.B[1] - leg.A[1], LL = Math.hypot(LX, LZ) || 1;
      const xt = (s.x - leg.A[0]) * -LZ / LL + (s.z - leg.A[1]) * LX / LL, toGo = Math.max(0, ((leg.B[0] - s.x) * LX + (leg.B[1] - s.z) * LZ) / LL);
      const A0 = path.legs[0].A, AN = path.legs[path.legs.length - 1].B, term = Math.min(Math.hypot(s.x - A0[0], s.z - A0[1]), Math.hypot(s.x - AN[0], s.z - AN[1])) <= 30 * NM;
      const agl = (s.alt - (rwPlane(s.x, s.z) ?? s.gnd)) * FT, ground = s.ph === 'takeoff' && agl < 5 || s.ph === 'landing' && agl < 5;
      const bot = bar.offsetHeight + 14 + (strip.hidden ? 0 : strip.offsetHeight + 8);
      if (!F.topT || performance.now() - F.topT > 500){ F.topT = performance.now(); const ch = box.querySelector('.as-chips'), cau = box.querySelector('.v3-cau');
        F.topY = ch && ch.offsetParent ? ch.offsetTop + ch.offsetHeight + 6 : cau && !cau.hidden ? cau.offsetTop + cau.offsetHeight + 6 : 10; }
      F.pfdL = F.pfd.draw({ fovDeg: camera.fov, pitchDeg: deg(s.pitch), bankDeg: deg(s.bank), fpaDeg: ground ? null : deg(s.gam || 0),
        gsKt: s.v / KT, altFt: s.altFt, vsFpm: s.vs, tgtAltFt: path.tgtFt && s.ph !== 'landing' ? r10(path.tgtFt(s.s)) : null, aglFt: Math.max(0, agl),
        hdgMag: mag(deg(s.h)), crsMag: mag(leg.crs), dev: Math.max(-1, Math.min(1, xt / NM)), mode: ['GPS', term ? 'TERM' : 'ENR'],
        wpt: String(leg.to).slice(0, 12), dist: (toGo / NM).toFixed(1) + ' NM', title: `${leg.from} → ${leg.to} · ${PH[s.ph] || s.ph}`, top: F.topY, bottom: bot, lang: 'en' });
      fhud.style.bottom = bot + 'px';
    }

    // v1.41 (Wayne): a stylized HSI in the lower half of the Pilot view's display: compass card turning with magnetic heading
    // (WMM-2025 at the airstrip, from the page), the course pointer on the chosen runway's final course, and a deviation bar
    // off the extended centerline (full scale 1 NM, narrowing to 0.3 NM over the last 2 NM, like GPS approach scaling). Advisory only.
    const FP = { ac: 'low', rate: 0, autoSpot: true, rec: 'off', vLen: 'hl', vShape: 'wide', vOver: 'hud', acam: 'auto' };   // v1.32: acam = Auto camera   // rate 0 = Auto (v0.3)
    try { const sv = JSON.parse(localStorage.getItem('ftrFly3') || '{}'); Object.assign(FP, sv); if ((sv.v || 0) < 2) FP.vOver = 'hud'; } catch (e){}   // v0.62 (Wayne): With overlays is the default, for situational awareness
    FP.rate = 0; FP.rec = 'off';   // v0.53 (Wayne): playback starts on Auto every time; v0.61: recording is chosen each time
    const saveFP = () => { try { localStorage.setItem('ftrFly3', JSON.stringify({ v: 2, ac: FP.ac, autoSpot: FP.autoSpot, vLen: FP.vLen, vShape: FP.vShape, vOver: FP.vOver, labels: FP.labels !== false, acam: FP.acam })); } catch (e){} };
    const F = { look: { yaw: 0, pitch: 0 }, on: false, play: false, t: 0, cam: 'chase', model: null, prev: null, prevH: null, drag: false, flap: 0, miniT: 0 };
    const panel = document.createElement('div'); panel.className = 'v3-fp'; panel.hidden = true; box.appendChild(panel);
    const bar = document.createElement('div'); bar.className = 'v3-fbar'; bar.hidden = true; bar.setAttribute('data-ggp-fab-avoid', ''); box.appendChild(bar);
    const fhud = document.createElement('div'); fhud.className = 'v3-fhud'; fhud.hidden = true; box.appendChild(fhud);
    fhud.innerHTML = '<div class="v3-fh-t" title="Tap to fold the readout"></div><canvas class="v3-mini" width="10" height="10" title="Tap the route to jump there · tap elsewhere to fold the map"></canvas><button type="button" class="v3-mini-tab" hidden title="Show the inset map">Map</button>';
    const fhudT = fhud.querySelector('.v3-fh-t'), mini = fhud.querySelector('.v3-mini');
    // v0.64: tap the readout to hide / show the inset map (remembered)
    // v0.93 (Wayne): the readout and the inset map fold separately: a tap folds each to a small tab ("Readout" / "Map"), a tap on the
    // tab brings it back; remembered on this device
    const miniTab = fhud.querySelector('.v3-mini-tab');
    const setMini = off => { mini.hidden = off; miniTab.hidden = !off; try { localStorage.setItem('ftrMini', off ? 'off' : 'on'); } catch (e){} };
    const setRead = off => { fhudT.classList.toggle('min', off); fhudT.title = off ? 'Show the readout' : 'Tap to fold the readout'; try { localStorage.setItem('ftrReadout', off ? 'off' : 'on'); } catch (e){} };
    try { setMini(localStorage.getItem('ftrMini') === 'off'); setRead(localStorage.getItem('ftrReadout') === 'off'); } catch (e){}
    fhud.addEventListener('click', e => { e.stopPropagation();
      if (e.target.closest('.v3-fh-t')) setRead(!fhudT.classList.contains('min'));
      else if (e.target === mini && miniJump(e)) return;
      else if (e.target === mini || e.target === miniTab) setMini(!mini.hidden); });
    // v1.28 (Wayne; from Fly the Approach v0.30): a tap on or near the route in the inset map jumps the flight to that point (playing or
    // paused as it was); a tap anywhere else on the map still folds it
    function miniJump(e){
      const M = F.mx; if (!M || !F.on) return false;
      const r = mini.getBoundingClientRect(), px = e.clientX - r.left, pz = e.clientY - r.top;
      let bi = -1, bd = 1e9; for (let i = 0; i < Sm.length; i += 2){ const d = Math.hypot(M.w / 2 + (Sm[i].x - M.cx) * M.k - px, M.h / 2 + (Sm[i].z - M.cz) * M.k - pz); if (d < bd){ bd = d; bi = i; } }
      if (bi < 0 || bd > 14) return false;
      F.t = Math.min(path.T, Sm[bi].t); F.snap = true; syncBar(); return true;
    }
    const alertEl = document.createElement('div'); alertEl.className = 'v3-alert'; alertEl.hidden = true; box.appendChild(alertEl);
    const spotTag = document.createElement('div'); spotTag.className = 'v3-spot'; spotTag.hidden = true; box.appendChild(spotTag);
    const strip = document.createElement('canvas'); strip.className = 'v3-prof'; strip.hidden = true; box.appendChild(strip);
    // v0.55 (Wayne): while Spotlight is zoomed out, the aircraft is flagged: a fixed-size yellow icon pointing along the track,
    // a dashed line down to the ground, and its altitude
    const acMark = document.createElement('div'); acMark.className = 'v3-acmark'; acMark.hidden = true;
    acMark.innerHTML = '<span></span>';
    box.appendChild(acMark);
    const acAlt = acMark.querySelector('span');
    // v0.56 (Wayne): the marker itself is 3-D: a yellow aircraft silhouette with a dark edge, level with the aircraft, turning and banking
    // with it, and scaled to keep about the same size on screen; drawn over the terrain so it is never hidden
    const acSil = new THREE.Group(); acSil.visible = false; scene.add(acSil);
    { const O = [[0,-10],[1.8,-3],[10,1],[10,3],[1.8,1.5],[1.2,6.5],[4,8.5],[4,10],[-4,10],[-4,8.5],[-1.2,6.5],[-1.8,1.5],[-10,3],[-10,1],[-1.8,-3]];
      const sh = new THREE.Shape(); O.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }); eg.translate(0, 0, -.8);
      const body = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xffd200, depthTest: false, transparent: true, opacity: .96 }));
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(eg), new THREE.LineBasicMaterial({ color: 0x0b0f14, depthTest: false, transparent: true }));
      [body, edge].forEach((o, i) => { o.rotation.x = Math.PI / 2; o.renderOrder = 13 + i; acSil.add(o); }); }
    const dropG = new THREE.BufferGeometry(); dropG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const drop = new THREE.Line(dropG, new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 120, gapSize: 80, transparent: true, opacity: .9, depthTest: false }));
    drop.visible = false; drop.renderOrder = 12; drop.frustumCulled = false; scene.add(drop);
    const pv = new THREE.Vector3();
    function markAc(st){
      const on = SPOT && F.on; acMark.hidden = !on; drop.visible = on; acSil.visible = on; if (F.model) F.model.visible = !on && F.cam !== 'pilot'; if (!on) return;   /* v1.08: not in the Pilot view (it showed the aircraft from inside) */
      acSil.position.set(st.x, st.y, st.z); acSil.rotation.set(st.pitch, -st.h, -st.bank);
      { const d = camera.position.distanceTo(acSil.position), px = renderer.domElement.clientHeight || 600; acSil.scale.setScalar(2 * d * Math.tan(rad(camera.fov) / 2) * 34 / px / 20); }
      const gy = Y(hAt(st.x, st.z)) + 1, A = dropG.attributes.position.array; A[0] = st.x; A[1] = st.y; A[2] = st.z; A[3] = st.x; A[4] = gy; A[5] = st.z;
      dropG.attributes.position.needsUpdate = true; drop.computeLineDistances();
      const r = renderer.domElement.getBoundingClientRect(), b0 = box.getBoundingClientRect();
      pv.set(st.x, st.y, st.z).project(camera); F.acNdc = pv.z > 1 ? null : { x: pv.x, y: pv.y }; if (pv.z > 1){ acMark.hidden = true; return; }
      const sx = (pv.x + 1) / 2 * r.width + r.left - b0.left, sy = (1 - pv.y) / 2 * r.height + r.top - b0.top;
      acMark.style.transform = `translate(${(sx + 22).toFixed(1)}px, ${(sy - 10).toFixed(1)}px)`;
      const t = fmt(r10(st.altFt)) + "'"; if (acAlt.textContent !== t) acAlt.textContent = t;
    }
    let stripOn = (() => { try { const v = localStorage.getItem('ftrStrip'); return v ? v !== 'off' : !PHONE; } catch (e){ return !PHONE; } })();   // v0.64: off by default on phones
    const fmtT = s => { s = Math.max(0, s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = Math.floor(s % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(q).padStart(2, '0'); };
    const PH = { takeoff: 'takeoff', climb: 'climb', cruise: 'cruise', descent: 'descent', final: 'final', landing: 'landing' };
    const RATES = [0, 1, 4, 16, 64], rateTxt = r => r ? r + '×' : 'Auto';
    // ---- v0.3 (Wayne): Auto playback ("smart speeds"): 1× from the takeoff roll to 400 ft AGL; 16× en route; 4× from 2 NM before
    // to 1 NM inside each airspace the path enters, with a banner; 4× from 5 NM before joining the 3 NM final; 1× for the last
    // 400 ft above the threshold through the rollout. Rate changes ease in over about a second.
    const fieldFt = Sm[0].altFt, arrFt = Sm[Sm.length - 1].altFt;
    const s400 = (Sm.find(p => p.s > path.sLO && p.altFt - fieldFt >= 400) || Sm[0]).s;
    const sLast400 = (Sm.find(p => p.s > path.sFF && p.altFt - arrFt <= 400) || Sm[Sm.length - 1]).s;
    // airspace entries: the "inside" spans, merged per airspace name where they run on (the LA Class B's shelves)
    const ENTRIES = [];
    (D.cross ? D.cross.ins : []).slice().sort((a, b) => a.s0 - b.s0).forEach(I => { const last = ENTRIES.find(e => e.name === I.a.name && I.s0 - e.s1 < NM);
      if (last){ last.s1 = Math.max(last.s1, I.s1); } else ENTRIES.push({ name: I.a.name, kind: I.a.kind, band: I.a.band, s0: I.s0, s1: I.s1, a: I.a }); });
    // obstacles less than 500 ft below the path (or above it), away from the runways (inside 1 NM of the thresholds everything is close)
    const CLOSE = (D.obs || []).filter(o => o.clr < 500 && !o.term);
    // v0.5: skims (outside, but within 300 ft of a floor / ceiling or 0.5 NM beside)
    const SKIMS = (D.skims || []);
    const insideNames = sv => new Set((D.cross ? D.cross.ins : []).filter(I => sv >= I.s0 && sv <= I.s1).map(I => I.a.name));
    // v0.54 (Wayne): the departure and arrival airports' own airspace (the one containing the field, all its sectors) doesn't pulse,
    // banner or slow playback while you're in it for the takeoff or the landing: you'd be cleared for those
    const HOME = (() => { const ins = (D.cross ? D.cross.ins : []).slice().sort((a, b) => a.s0 - b.s0), len = path.len;
      const namesAt = p => new Set(p ? D.ASP.filter(a => RC.inAs([p.lat, p.lon], a)).map(a => a.name) : []);
      const dep = namesAt(Sm[0]), arr = namesAt(Sm.find(p => p.s >= path.sThr) || Sm[Sm.length - 1]);
      // v0.80 (Wayne, KTEB-KLGA: Auto-Spot missed the New York Class B): in a Class B only the sector holding the field counts as home;
      // the shelves around it still need a clearance to enter, so they pulse and Auto-Spot like any other airspace
      const sect = new Set(); [Sm[0], Sm.find(p => p.s >= path.sThr) || Sm[Sm.length - 1]].forEach(p => { if (p) D.ASP.forEach(a => { if (a.kind === 'B' && RC.inAs([p.lat, p.lon], a)) sect.add(a); }); });
      let depEnd = -1; ins.forEach(I => { if (dep.has(I.a.name) && I.s0 <= Math.max(0, depEnd) + NM) depEnd = Math.max(depEnd, I.s1); });
      let arrStart = len + 1; ins.slice().reverse().forEach(I => { if (arr.has(I.a.name) && I.s1 >= Math.min(len, arrStart) - NM) arrStart = Math.min(arrStart, I.s0); });
      return { dep, arr, depEnd, arrStart, sect }; })();
    const isHome = a => off(a) || (a.kind === 'B' ? HOME.sect.has(a) : (HOME.dep.has(a.name) || HOME.arr.has(a.name)));   // v0.88: hidden airspace acts like home (no pulse, banner or slow-down)   // v0.60 (Wayne): the two airports' own airspace never pulses, alerts or slows playback
    // v0.54 (Wayne): targets are the individual sector (one Class B shelf), not every sector sharing the name
    function targetsAt(sv){
      const spot = new Set(), pulse = new Map(), band = new Map();
      if (SPOT && F.spotForce){ const a = F.spotForce, I = (D.cross ? D.cross.ins : []).find(q => q.a === a && sv >= q.s0 && sv <= q.s1);
        spot.add(a); band.set(a, a.band + (I ? ', you are in it here' : ', picked on the profile')); return { spot, pulse, band }; }
      (D.cross ? D.cross.ins : []).forEach(I => { if (off(I.a)) return; if (sv >= I.s0 && sv <= I.s1){ spot.add(I.a); band.set(I.a, 'in, ' + I.a.band); if (!isHome(I.a, sv)) pulse.set(I.a, 'in'); } });
      ENTRIES.forEach(e => { const a = e.a; if (off(a)) return; if (sv >= e.s0 - 3 * NM && sv < e.s0){ spot.add(a); if (!band.has(a)) band.set(a, `${a.band} ahead in ${((e.s0 - sv) / NM).toFixed(1)} NM`); }
        if (sv >= e.s0 - 2 * NM && sv < e.s0 && !pulse.has(a) && !isHome(a, sv)) pulse.set(a, 'enter'); });
      SKIMS.forEach(k => { if (off(k.a)) return; if (sv >= k.s0 - NM && sv <= k.s1 + .3 * NM){ spot.add(k.a); if (!band.has(k.a)) band.set(k.a, k.a.band + (k.kind === 'below' ? ', you pass under it' : k.kind === 'above' ? ', you pass over it' : ', you pass beside it')); if (!pulse.has(k.a) && !isHome(k.a, sv)) pulse.set(k.a, 'skim'); } });
      return { spot, pulse, band };
    }
    const tAtS = sv => { let lo = 0, hi = Sm.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].s <= sv) lo = m; else hi = m; } return Sm[lo].t; };
    // v1.09 (Wayne, 12-Dec-2026): Auto takeoff and landing. The takeoff roll and the landing rollout play at 1× but are trimmed with a
    // cross-dissolve (v1.10; v1.09 dipped to black) (about 3.5 s of the roll, cut, the last ~4 s before liftoff, ~8 s in all; ~2.5 s after touchdown, cut, the last ~2 s to the
    // stop). 1× holds ~3 s past liftoff, then eases to 4× up to 400 ft AGL; on the arrival 4× holds to 0.25 NM final, then eases to 1×. The engine sound keeps running through the dips.
    // The dips are Auto only, during continuous play: the clock shows the jump, and scrubbing into a trimmed stretch shows it normally.
    const sAtT = tv => { let lo = 0, hi = Sm.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].t <= tv) lo = m; else hi = m; } return Sm[lo].s; };
    const tLO = tAtS(path.sLO), tTD = tAtS(path.sThr + 300), sLift3 = sAtT(tLO + 3), s1x = path.sThr - .25 * NM;
    const DIPS = [[3.5, tLO - 4], [tTD + 2.5, path.T - 2]].filter(d => d[1] - d[0] > 2).map(d => ({ t0: d[0], t1: d[1] }));
    const XF_MS = 900;   // v1.10 (Wayne): the cut is a cross-dissolve (the frame before it fades out over the frame after), not a dip to black
    function autoRate(sv){
      if (sv < sLift3 || sv >= s1x) return 1;
      if (sv < s400) return 4;
      if (sv >= path.sFF - 5 * NM) return 4;
      if (ENTRIES.some(e => sv >= e.s0 - 2 * NM && sv <= e.s0 + NM && e.s0 > s400 && !isHome(e.a, e.s0))) return 4;
      if (CLOSE.some(o => sv >= o.s - NM && sv <= o.s + .3 * NM)) return 4;
      if (SKIMS.some(k => sv >= k.s0 - NM && sv <= k.s1 + .3 * NM && !isHome(k.a, k.s0))) return 4;
      return 16;
    }
    // play time at Auto, for the panel's note
    const autoT = (() => { let T = 0; for (let i = 1; i < Sm.length; i++){ const tm = Sm[i].t; if (DIPS.some(d => tm > d.t0 && tm <= d.t1)) continue; T += (tm - Sm[i-1].t) / autoRate(Sm[i].s); } return T; })();
    // v0.61 (Wayne): video. Highlights: 2× for the takeoff and the last 400 ft, 8× nearing airspace / close calls, 16× inside, 6× on the final, else 64×
    function hlRate(sv){
      if (sv < s400 || sv >= sLast400) return 2;
      if (FP.acam !== 'fixed' && scenic().some(c => sv >= c[0] && sv <= c[1])) return autoRate(sv);   // v1.34: a scenic clip plays at Auto's speed (16× en route, 4× near the arrival), as it was sized
      if (sv >= path.sFF - 2 * NM) return 6;
      const near = ENTRIES.some(e => sv >= e.s0 - 1.5 * NM && sv <= e.s0 + .5 * NM && e.s0 > s400 && !isHome(e.a)) || CLOSE.some(o => sv >= o.s - .8 * NM && sv <= o.s + .3 * NM)
        || SKIMS.some(k => sv >= k.s0 - .8 * NM && sv <= k.s1 + .3 * NM && !isHome(k.a));
      if (near) return 8;
      return (D.cross ? D.cross.ins : []).some(I => !isHome(I.a) && sv >= I.s0 && sv <= I.s1) ? 16 : 64;   // inside: 16× (Wayne: the emphasis is nearing / inside)
    }
    // v0.62 (Wayne): trims. The video starts late in the takeoff roll (~50 kt) and ends early in the rollout (below ~35 kt); the takeoff
    // is cut at ~100 ft AGL and the landing shows the last 0.3 NM. Highlights also cuts every stretch with nothing near or inside
    // airspace (fade out, jump, fade in); Full flight keeps the en route stretches.
    const V50 = 50 * KT, V35 = 35 * KT;
    const vidStart = (Sm.find(p => p.v >= V50) || Sm[0]).s;
    const vidEnd = (Sm.find(p => p.s > path.sThr + 100 && p.v <= V35) || Sm[Sm.length - 1]).s;
    const trimsFor = len => {
      const lift = Sm.find(p => p.s > 0 && (p.alt - p.gnd) * FT >= 100), sLift = lift ? lift.s : s400, sLand = path.sThr - .3 * NM;
      const keep = [[vidStart, sLift], [sLand, vidEnd]];
      // v0.63 (Wayne): long stretches inside are trimmed too: each layer's entry (2 NM before to 1.5 NM after) and exit (1 NM either side)
      // are kept, so layer changes stay; the middle goes
      if (len === 'hl'){ (D.cross ? D.cross.ins : []).forEach(I => { if (!isHome(I.a)){ keep.push([I.s0 - 2 * NM, Math.min(I.s1, I.s0 + 1.5 * NM)]); keep.push([Math.max(I.s0, I.s1 - NM), I.s1 + NM]); } });
        SKIMS.forEach(k => { if (!isHome(k.a)) keep.push([k.s0 - NM, k.s1 + NM]); }); CLOSE.forEach(o => keep.push([o.s - NM, o.s + .3 * NM]));
        if (FP.acam !== 'fixed'){ scenic().forEach(c => keep.push(c)); keep.push([path.sThr - 2 * NM, vidEnd]); }   // v1.34: scenic clips, and the arrival from 2 NM (Pilot)
        if (keep.length === 2){ const m = (sLift + sLand) / 2; keep.push([m - 1.5 * NM, m + 1.5 * NM]); } }   // nothing near: a short en route shot
      else keep.push([Math.max(HOME.depEnd, sLift) + .3 * NM, sLand - 2 * NM]);   // Full: the whole en route, at Auto speeds
      const gapMin = len === 'hl' ? 2 * NM : .5 * NM;   // shorter gaps aren't worth a fade
      keep.sort((a, b) => a[0] - b[0]); const M = []; keep.forEach(k => { if (k[1] <= k[0]) return; const l = M[M.length - 1]; if (l && k[0] <= l[1] + gapMin) l[1] = Math.max(l[1], k[1]); else M.push(k.slice()); });
      const J = []; for (let i = 1; i < M.length; i++) J.push({ s0: M[i - 1][1], s1: M[i][0] }); return J; };
    const vidRate = (sv, len) => sv < s400 || sv >= sLast400 ? 3 : len === 'hl' ? hlRate(sv) : autoRate(sv);   // takeoff and landing at 3× in video
    const vidT = len => { const J = trimsFor(len); let T = 0; for (let i = 1; i < Sm.length; i++){ const sv = Sm[i].s; if (sv < vidStart || sv > vidEnd || J.some(j => sv > j.s0 && sv < j.s1)) continue; T += (Sm[i].t - Sm[i-1].t) / vidRate(sv, len); } return T + 2 * J.length * .6 + 2.5; };
    // v1.32 (Wayne, 21-Dec-2026; from Fly the Approach v0.35): Auto camera, live and in videos (Fly panel Camera row: Auto camera /
    // Fixed, on by default; Auto in the flight bar's views). Auto-Spot always wins: while Spotlight is on, Auto camera waits.
    // Between airspaces: Chase, with a 0.9 s dissolve to Orbit on the longest clear straight stretch (at least 8 s on screen, at most
    // ~15 s; Orbit sways behind the aircraft, the view within 45° of the course) and to Pilot (PFD) from 5 NM out on the arrival,
    // back to Chase at 0.3 NM for the landing. No view change in a turn (moved to 2 s before the roll-in, or 1 s after the rollout);
    // a shot under 6 s on screen is left out. In a video the screen time counts only the parts the video keeps.
    const ORB_A = Math.PI / 4;
    const TURNS = (() => { const T = []; let a = null; Sm.forEach(p => { const b = Math.abs(p.bank || 0) > rad(3); if (b && !a) a = { t0: p.t }; else if (!b && a){ a.t1 = p.t; T.push(a); a = null; } }); if (a){ a.t1 = path.T; T.push(a); } return T; })();
    const SPOTW = (() => { const W = []; (D.cross ? D.cross.ins : []).forEach(I => { if (!isHome(I.a)) W.push([tAtS(Math.max(0, I.s0 - 2 * NM)), tAtS(Math.min(path.len, I.s1 + NM))]); });
      SKIMS.forEach(k => { if (!isHome(k.a)) W.push([tAtS(Math.max(0, k.s0 - NM)), tAtS(Math.min(path.len, k.s1 + NM))]); }); return W; })();
    function camPlan(vid){
      const J = vid ? trimsFor(FP.vLen) : [], rateOf = sv => vid ? vidRate(sv, FP.vLen) : autoRate(sv), kept = sv => !vid || (sv >= vidStart && sv <= vidEnd && !J.some(j => sv > j.s0 && sv < j.s1));
      // screen time, summed once along the flight (v1.33): scrT(a, b), and adv(t, d, end) = when d more seconds on screen have passed
      const CUM = [0]; for (let i = 1; i < Sm.length; i++) CUM.push(CUM[i - 1] + (kept(Sm[i].s) ? (Sm[i].t - Sm[i - 1].t) / Math.max(1, rateOf(Sm[i].s)) : 0));
      const Sat = t => { let lo = 0, hi = Sm.length - 1; if (t <= Sm[0].t) return 0; if (t >= Sm[hi].t) return CUM[hi]; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].t <= t) lo = m; else hi = m; } const f = (t - Sm[lo].t) / ((Sm[hi].t - Sm[lo].t) || 1); return CUM[lo] + (CUM[hi] - CUM[lo]) * f; };
      const scrT = (a, b) => Math.max(0, Sat(b) - Sat(a));
      const adv = (t, d, end) => { const goal = Sat(t) + d; if (Sat(end) < goal) return null; let lo = t, hi = end; for (let k = 0; k < 30; k++){ const m = (lo + hi) / 2; if (Sat(m) < goal) lo = m; else hi = m; } return hi; };
      const spotHit = (a, b) => SPOTW.some(w => b >= w[0] - 3 && a <= w[1] + 1);
      const shots = [{ t: 0, cam: 'chase' }], tFin = tAtS(Math.max(s400, path.sThr - 5 * NM)), tHand = tAtS(path.sThr - .3 * NM);
      // Orbit: clear straight stretches after the climb to 400 ft and before the arrival, cut at turns and at Spotlight windows
      const cuts = TURNS.map(q => [q.t0 - 2, q.t1 + 1]).concat(SPOTW.map(w => [w[0] - 3, w[1] + 1]), [[tFin - 2, path.T]]).sort((x, y) => x[0] - y[0]);
      const segs = []; let a = tAtS(s400) + 1; cuts.forEach(([c0, c1]) => { const b = Math.min(c0, tFin - 2); if (b > a) segs.push([a, b]); a = Math.max(a, c1); });
      // v1.37 (Wayne, 21-Dec-2026): each clear stretch gets one fitted sequence, Chase-Orbit-Chase-Pilot-Chase, in five equal parts of
      // 6–20 s on screen (a longer stretch repeats it, sharing the Chases); 18–30 s gets Chase-Orbit-Chase in thirds; shorter stays in Chase.
      // No Pilot part ending within 20 s of the arrival's own Pilot shot (it stays Chase).
      let rot = 0, lastEnd = null;
      const pushSeq = (a, b, seq) => { const d = scrT(a, b) / seq.length; let t = a;
        seq.forEach((cam, i) => { const e = i === seq.length - 1 ? b : (adv(t, d, b) ?? b);
          if (cam !== 'chase' && !(cam === 'pilot' && scrT(e, tFin) < 20)){ let t0 = t, t1 = e; if (cam === 'pilot'){ const len = Math.min(5, d / 3); t0 = adv(t, (d - len) / 2, e) ?? t; t1 = adv(t0, len, e) ?? e; } shots.push({ t: t0, cam }, { t: t1, cam: 'chase' }); rot++; lastEnd = t1; }
          t = e; }); };
      segs.forEach(([a, b]) => { const L = scrT(a, b);
        if (L >= 30){ const k = Math.max(1, Math.ceil((L / 20 - 1) / 4)), seq = ['chase']; for (let i = 0; i < k; i++) seq.push('orbit', 'chase', 'pilot', 'chase'); pushSeq(a, b, seq); }
        else if (L >= 18) pushSeq(a, b, ['chase', 'orbit', 'chase']); });
      // none long enough: one Orbit on the longest clear stretch, at least 2 s of Chase before and after, at most 20 s
      if (!rot){ let best = null; segs.forEach(([a, b]) => { const d = scrT(a, b); if (d >= 10 && (!best || d > best.d)) best = { a, b, d }; });
        if (best){ const len = Math.min(20, best.d - 4), o0 = adv(best.a, (best.d - len) / 2, best.b), o1 = o0 != null ? adv(o0, len, best.b) : null;
          if (o0 != null && o1 != null){ shots.push({ t: o0, cam: 'orbit' }, { t: o1, cam: 'chase' }); lastEnd = o1; } } }
      // Pilot on the arrival, giving way to Spotlight windows, with at least 3 s of Chase before each Pilot piece
      if (tFin < tHand){ let pa = tFin; if (lastEnd != null) pa = Math.max(pa, adv(lastEnd, 3, tHand) ?? tHand);
        const W = SPOTW.filter(w => w[1] + 1 > pa && w[0] - 3 < tHand).sort((x, y) => x[0] - y[0]); let pcs = null;
        W.concat([[tHand + 3, tHand + 3, true]]).forEach(w => { const pb = w[2] ? tHand : Math.min(tHand, w[0] - 3); if (pb > pa && scrT(pa, pb) >= 3) pcs = [pa, pb]; if (!w[2]) pa = Math.max(pa, adv(w[1], 3, tHand) ?? tHand); });
        if (pcs){ const L = scrT(pcs[0], pcs[1]); const p0 = L > 5 ? (adv(pcs[0], L - 5, pcs[1]) ?? pcs[0]) : pcs[0]; shots.push({ t: p0, cam: 'pilot' }, { t: pcs[1], cam: 'chase' }); } }
      shots.sort((x, y) => x.t - y.t);
      for (let i = 1; i < shots.length; i++){ const q = TURNS.find(q => shots[i].t > q.t0 - 2 && shots[i].t < q.t1 + 1); if (q) shots[i].t = q.t0 - 2 > shots[i - 1].t + 1 ? q.t0 - 2 : q.t1 + 1; }
      shots.sort((x, y) => x.t - y.t);
      // v1.37: Orbit and Pilot only ever come from Chase and go back to Chase, with at least 3 s of Chase on screen between them
      const out = [shots[0]];
      for (let i = 1; i < shots.length; i++){ const q = shots[i], L = out[out.length - 1];
        if (q.cam === L.cam) continue;
        if (q.cam !== 'chase' && (L.cam !== 'chase' || (out.length > 1 && scrT(L.t, q.t) < 3))) continue;
        out.push(q); }
      out.S = Sat; return out;
    }
    const camAt = t => { let c = 'chase'; (F.cplan || []).forEach(q => { if (t >= q.t) c = q.cam; }); return c; };
    // v1.34 (Wayne, 21-Dec-2026): Highlights with Auto camera keeps one scenic clip from each of the two longest clear stretches
    // (no Spotlight, no turn; at least 30 s on screen at Auto): about 26 s on screen at Auto's speeds, from the middle of the stretch, for
    // Auto camera's Chase → Orbit sway → Chase. As distances along the route, worked out once.
    let SCENIC = null;
    function scenic(){
      if (SCENIC) return SCENIC; SCENIC = [];
      const CUM = [0]; for (let i = 1; i < Sm.length; i++) CUM.push(CUM[i - 1] + (Sm[i].t - Sm[i - 1].t) / Math.max(1, autoRate(Sm[i].s)));
      const Sat = t => { let lo = 0, hi = Sm.length - 1; if (t <= Sm[0].t) return 0; if (t >= Sm[hi].t) return CUM[hi]; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].t <= t) lo = m; else hi = m; } return CUM[lo] + (CUM[hi] - CUM[lo]) * (t - Sm[lo].t) / ((Sm[hi].t - Sm[lo].t) || 1); };
      const tAtScr = g => { let lo = 0, hi = path.T; for (let k = 0; k < 40; k++){ const m = (lo + hi) / 2; if (Sat(m) < g) lo = m; else hi = m; } return hi; };
      const tFin = tAtS(Math.max(s400, path.sThr - 5 * NM));
      const cuts = TURNS.map(q => [q.t0 - 2, q.t1 + 1]).concat(SPOTW.map(w => [w[0] - 3, w[1] + 1]), [[tFin - 2, path.T]]).sort((x, y) => x[0] - y[0]);
      const segs = []; let a = tAtS(s400) + 1; cuts.forEach(([c0, c1]) => { const b = Math.min(c0, tFin - 2); if (b > a){ const d = Sat(b) - Sat(a); if (d >= 30) segs.push({ a, b, d }); } a = Math.max(a, c1); });
      segs.sort((x, y) => y.d - x.d).slice(0, 2).forEach(g => { const mid = (Sat(g.a) + Sat(g.b)) / 2, c0 = tAtScr(mid - 13), c1 = tAtScr(mid + 13); SCENIC.push([sAtT(c0), sAtT(c1)]); });
      return SCENIC;
    }
    function bannerFor(sv){
      const ob = CLOSE.find(o => sv >= o.s - NM && sv < o.s + .2 * NM);
      if (ob) return { e: { kind: 'OBS' }, obs: true, txt: `${ob.type[0] + ob.type.slice(1).toLowerCase()} ${fmt(ob.amsl)}' MSL, ${ob.clr < 0 ? 'ABOVE the path by ' + fmt(-ob.clr) + ' ft' : fmt(r10(ob.clr)) + ' ft below the path'}${sv < ob.s ? ', in ' + ((ob.s - sv) / NM).toFixed(1) + ' NM' : ''}` };
      const sk = SKIMS.find(k => sv >= k.s0 - NM && sv <= k.s1 + .3 * NM && !isHome(k.a, k.s0));
      if (sk){ const nm = sk.a.name, kt = sk.kind === 'below' ? `${fmt(r10(sk.min))} ft below ${nm} (floor ${fmt(sk.lim)})` : sk.kind === 'above' ? `${fmt(r10(sk.min))} ft above ${nm} (ceiling ${fmt(sk.lim)})` : `${sk.min.toFixed(1)} NM beside ${nm} (${sk.a.band})`;
        return { e: { kind: sk.a.kind }, txt: (sv < sk.s0 ? 'Close ahead: passing ' : 'Passing ') + kt }; }
      for (const e of ENTRIES){ if (e.s0 <= s400 || isHome(e.a, e.s0)) continue;
        if (sv >= e.s0 - 2 * NM && sv < e.s0) return { e, txt: `Entering ${e.name}, ${e.band}, in ${((e.s0 - sv) / NM).toFixed(1)} NM` };
        if (sv >= e.s0 && sv < e.s0 + .4 * NM) return { e, txt: `Entering ${e.name}, ${e.band}` };
        if (sv >= e.s1 && sv < e.s1 + NM) return { e, txt: `Leaving ${e.name}`, leave: true }; }
      return null;
    }

    function panelHtml(){
      const b = (k, v, t) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${String(FP[k]) === String(v)}">${t}</button>`;
      return `<div class="v3-fp-box"><h3>Fly the route</h3>
        <div class="v3-fp-row"><span>Aircraft</span>${b('ac', 'low', 'Low wing')}${b('ac', 'high', 'High wing')}</div>
        <div class="v3-fp-row"><span>Playback</span>${RATES.map(r => b('rate', r, rateTxt(r))).join('')}</div>
        <p class="v3-fp-note">${fmt(path.len / NM)} NM at ${D.gs} kt groundspeed (calm wind): about ${fmtT(path.T)} of flying; ${FP.rate ? `at ${FP.rate}× it plays in ${fmtT(path.T / FP.rate)}` : `on Auto it plays in about ${fmtT(autoT)} (1× for the takeoff and landing, with the ground rolls trimmed; 4× for the initial climb, near airspace and the final; 16× en route)`}. Standard-rate turns at each fix; climbs and descents at the profile's rates.</p>
        <div class="v3-fp-row"><span>Camera</span>${b('acam', 'auto', 'Auto camera')}${b('acam', 'fixed', 'Fixed')}</div>
        ${FP.acam === 'auto' ? `<p class="v3-fp-note">Auto camera: mostly Chase, with dissolves to short Orbit and Pilot views on long clear stretches and to Pilot from 5 NM out, back to Chase for the landing; Auto-Spot's Spotlight comes first near airspace. Tap Chase, Orbit or Pilot while flying to take over; Auto in the flight bar hands it back.</p>` : ''}
        <div class="v3-fp-row"><span>Video</span>${b('rec', 'off', 'No video')}${b('rec', 'on', 'Record a video')}</div>
        ${FP.rec === 'on' ? `<div class="v3-fp-row"><span>Length</span>${b('vLen', 'hl', 'Highlights')}${b('vLen', 'full', 'Full flight')}</div>
        <div class="v3-fp-row"><span>Shape</span>${b('vShape', 'wide', '16:9 YouTube')}${b('vShape', 'tall', '9:16 Shorts')}</div>
        <div class="v3-fp-row"><span>Overlays</span>${b('vOver', 'hud', 'With overlays')}${b('vOver', 'clean', 'Clean map')}</div>
        <p class="v3-fp-note">${FP.acam === 'auto' ? 'Auto camera picks the views' : 'The camera chooses its own angles'}, Spotlight comes on near airspace, and the takeoff and landing are trimmed with fades. ${FP.vLen === 'hl' ? 'Highlights' : 'The full flight'} plays in about <b>${fmtT(vidT(FP.vLen))}</b> and records as it goes; at the end you get a ${FP.vShape === 'tall' ? '1080×1920' : '1920×1080'} video to download. Keep this tab in front while it records.</p>` : ''}
        <p class="v3-fp-adv"><b>Advisory only.</b> A picture of the planned path through the FAA's published airspace, not navigation or ATC guidance.</p>
        <div class="v3-fp-act"><button type="button" data-x="cancel">Cancel</button><button type="button" class="go" data-x="fly">${FP.rec === 'on' ? 'Fly and record' : 'Fly'}</button></div></div>`;
    }
    panel.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; e.stopPropagation();
      if (t.dataset.k){ FP[t.dataset.k] = t.dataset.k === 'rate' ? +t.dataset.v : t.dataset.v; saveFP(); panel.innerHTML = panelHtml(); return; }
      if (t.dataset.x === 'cancel'){ panel.hidden = true; return; }
      if (t.dataset.x === 'fly'){ panel.hidden = true; flyStart(); } });
    function openPanel(){ if (F.on) flyEnd(); panel.innerHTML = panelHtml(); panel.hidden = false; }

    const SPK = on => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
    function barHtml(){
      const b = (k, v, t) => `<button type="button" data-${k}="${v}" aria-pressed="false">${t}</button>`;
      return `<button type="button" class="pp" data-pp="1">❚❚</button><span class="v3-ft"></span><span class="v3-sl"><input type="range" min="0" max="1000" value="0" aria-label="Position along the route"><span class="v3-slm"></span></span>
        <div class="v3-grp rates">${RATES.map(r => b('rate', r, rateTxt(r))).join('')}</div>
        <div class="v3-grp cams"><button type="button" data-acam="1" aria-pressed="${!!F.camAuto}" title="Auto camera: the app picks Chase, Orbit and Pilot">Auto</button>${b('cam', 'chase', 'Chase')}${b('cam', 'orbit', 'Orbit')}${b('cam', 'pilot', 'Pilot')}</div>
        <button type="button" class="cyc" data-ratecyc="1" title="Playback speed (tap to change)"></button><button type="button" class="cyc" data-camcyc="1" title="View (tap to change)"></button>
        <button type="button" class="snd" data-snd="1" title="Engine sound" aria-label="Engine sound">${SPK(SND.on)}</button><span class="v3-grp v3-end"><button type="button" data-autospot="1" aria-pressed="${FP.autoSpot}" title="Turn Spotlight on by itself when nearing, passing close to or inside airspace">Auto-Spot</button><button type="button" class="spotb" data-spot="1" title="Spotlight the airspace you're in or nearing, zoomed out so you can rotate around it (or press A)" aria-pressed="false">Spotlight</button><button type="button" data-prof="1" aria-pressed="${stripOn}">Profile</button><button type="button" data-labels="1" aria-pressed="${FP.labels !== false}" title="Show or hide the labels in the 3-D view (obstacles and their markers, waypoints, airspace names); Spotlight keeps its own">Labels</button><button type="button" data-end="1">End</button></span>`;
    }
    // v0.88 (Wayne): the play slider's track is darker cyan where the path is inside airspace that's shown (the chips)
    function paintSlider(){
      const r = bar.querySelector('input[type=range]'); if (!r) return;
      const tAt = sv => { const p = Sm.find(q => q.s >= sv) || Sm[Sm.length - 1]; return p.t / path.T * 100; };
      const segs = (D.cross ? D.cross.ins : []).filter(I => !off(I.a)).map(I => [tAt(I.s0), tAt(I.s1)]).sort((a, b) => a[0] - b[0]), m = [];
      segs.forEach(g => { const L = m[m.length - 1]; if (L && g[0] <= L[1] + .2) L[1] = Math.max(L[1], g[1]); else m.push(g.slice()); });
      // red outlines over a cyan track, as the 3-D view's red "inside" edges
      const mk = bar.querySelector('.v3-slm'); r.classList.add('ins');
      if (mk) mk.innerHTML = m.map(([a, b]) => { const w = Math.max(.6, b - a); return `<i style="left:calc(8px + (100% - 16px) * ${(a / 100).toFixed(4)});width:calc((100% - 16px) * ${(w / 100).toFixed(4)})"></i>`; }).join('');
      r.title = m.length ? 'Red outlines: inside airspace shown' : '';
    }
    function syncBar(){
      const pp = bar.querySelector('.pp'); if (!pp) return; pp.textContent = F.play ? '❚❚' : '►';
      bar.querySelector('.v3-ft').textContent = fmtT(F.t) + ' / ' + fmtT(path.T) + (FP.rate ? '' : ' · ' + Math.round(F.rate || 1) + '×') + (REC.on ? ' · ● REC ' + fmtT((performance.now() - REC.t0 - REC.pausedMs) / 1000) : '');
      const r = bar.querySelector('input[type=range]'); if (!F.drag) r.value = Math.round(F.t / path.T * 1000);
      bar.querySelectorAll('[data-rate]').forEach(q => q.setAttribute('aria-pressed', String(+q.dataset.rate === FP.rate)));
      bar.querySelectorAll('[data-cam]').forEach(q => q.setAttribute('aria-pressed', String(q.dataset.cam === F.cam)));
      { const ab = bar.querySelector('[data-acam]'); if (ab && ab.getAttribute('aria-pressed') !== String(!!F.camAuto)) ab.setAttribute('aria-pressed', String(!!F.camAuto)); }
      { const rc = bar.querySelector('[data-ratecyc]'), cc = bar.querySelector('[data-camcyc]'), CN = { chase: 'Chase', orbit: 'Orbit', pilot: 'Pilot', spot: 'Spotlight', dir: 'Video camera' };   /* v1.32: the old video director (Fixed); 'Auto camera' is now the panel's choice */
        const sq = PORTRAIT() /* v0.93: short labels on a phone in portrait */, rt = (sq ? '' : 'Speed: ') + rateTxt(FP.rate), ct = (sq ? '' : 'View: ') + (CN[F.cam === 'spot' ? (F.spotV || 'chase') : F.cam] || F.cam);   /* v0.99: while Spotlight is on, the view button shows the view it goes back to (it had read "Spotlight", a second Spotlight button) */ if (rc && rc.textContent !== rt) rc.textContent = rt; if (cc && cc.textContent !== ct) cc.textContent = ct; }
      // redraw the speaker icon only when it changes: replacing it every frame swallowed clicks on the icon (the mute bug)
      const sb = bar.querySelector('[data-snd]'); if (sb && sb.dataset.on !== String(SND.on)){ sb.dataset.on = String(SND.on); sb.innerHTML = SPK(SND.on); sb.setAttribute('aria-pressed', String(SND.on)); }
    }
    bar.addEventListener('click', e => { const q = e.target.closest('button'); if (!q) return; e.stopPropagation();
      if (q.dataset.pp){ if (!F.play && F.t >= path.T) F.t = 0; F.play = !F.play; sndInit(); }
      else if (q.dataset.rate){ FP.rate = +q.dataset.rate; saveFP(); }
      else if (q.dataset.ratecyc){ FP.rate = RATES[(RATES.indexOf(FP.rate) + 1) % RATES.length]; }
      else if (q.dataset.camcyc){ F.camAuto = false; const C = ['chase', 'orbit', 'pilot'], cur = F.cam === 'spot' ? (F.spotV || 'chase') : F.cam; setCam(F.cam === 'spot' ? cur : C[(C.indexOf(cur) + 1) % C.length]); }   // v0.99: in Spotlight, the first tap leaves it for that view
      else if (q.dataset.cam){ F.camAuto = false; setCam(q.dataset.cam); }   // v1.32: a view picked by hand takes over from Auto camera
      else if (q.dataset.acam){ F.camAuto = !F.camAuto; if (F.camAuto && F.cplan && !SPOT){ const w = camAt(F.t); if (w !== F.cam) F.camWant = w; } syncBar(); }
      else if (q.dataset.snd){ SND.on = !SND.on; try { localStorage.setItem('ftrFlySnd', SND.on ? 'on' : 'off'); } catch (e2){} sndInit(); }
      else if (q.dataset.end){ flyEnd(); return; }
      else if (q.dataset.labels){ FP.labels = FP.labels === false; saveFP(); q.setAttribute('aria-pressed', String(FP.labels)); }   // v1.19 (Wayne): Labels on / off
      else if (q.dataset.prof){ stripOn = !stripOn; try { localStorage.setItem('ftrStrip', stripOn ? 'on' : 'off'); } catch (e2){} strip.hidden = !stripOn; box.classList.toggle('has-prof', stripOn); q.setAttribute('aria-pressed', String(stripOn)); }
      else if (q.dataset.spot){ F.spotManual = true; setSpot(!SPOT); return; }
      else if (q.dataset.autospot){ FP.autoSpot = !FP.autoSpot; saveFP(); q.setAttribute('aria-pressed', String(FP.autoSpot)); if (!FP.autoSpot && SPOT && F.spotAuto) setSpot(false); return; }
      syncBar(); });
    bar.addEventListener('input', e => { if (e.target.type !== 'range') return; F.drag = true; F.t = e.target.value / 1000 * path.T; F.snap = true; });
    bar.addEventListener('change', e => { if (e.target.type === 'range') F.drag = false; });

    // v0.53 (Wayne): Spotlight is a toggle. On: the camera pulls back (Orbit-style, no auto-rotate) to frame the spotlighted airspace with
    // the aircraft, and you can rotate and zoom; it follows the aircraft and re-frames when the spotlight moves to the next airspace.
    // Off: back to the view you were in (Chase, Orbit or Pilot) at its normal distance.
    function spotFrame(keepDir){
      // centred on the aircraft; out far enough to take in the spotlighted airspace near it (its points within 15 NM), 4–12 NM
      const s = state(), tg = targetsAt(s.s); let r = 4 * NM;
      FADE.forEach(FA => { if (!tg.spot.has(FA.a)) return; FA.rings.forEach(R => R[0].forEach(p => { const d = Math.hypot(p[0] - s.x, p[1] - s.z); if (d < 15 * NM) r = Math.max(r, d); })); });
      r = Math.min(12 * NM, r);
      const d = r * 1.1 / Math.tan(rad(camera.fov) / 2);
      let dir = V3(-Math.sin(s.h), 0, Math.cos(s.h));   // from behind the aircraft
      if (keepDir){ const o = camera.position.clone().sub(controls.target); o.y = 0; if (o.lengthSq() > 1) dir = o.normalize(); }
      controls.target.set(s.x, s.y, s.z);
      camera.position.set(s.x + dir.x * d * .72, s.y + d * .7, s.z + dir.z * d * .72);
      F.spotKey = spotKeyOf(tg.spot); spotLabels(tg.spot); F.prev = V3(s.x, s.y, s.z); controls.update();
    }
    const spotKeyOf = set => [...set].map(a => D.ASP.indexOf(a)).sort((p, q) => p - q).join('|');
    // v0.54 (Wayne): while Spotlight is on, the only labels are the spotlighted sectors' (name and limits)
    const SPOTL = new Map(); let spotOn = new Set();
    function spotLabels(set){ spotOn = set; set.forEach(a => { if (SPOTL.has(a) || !a._label) return;
      const L = label(a.name + ' ' + a.band, CSS[a.kind] || '#fff', a._label[0], a._label[2] + 60, a._label[1], .018); L.spotFor = a; L.s.visible = false; SPOTL.set(a, L); }); }   // v0.56: smaller label (Wayne)
    function setSpot(on, auto){
      if (!F.on || on === SPOT) return; SPOT = on;
      const sb = bar.querySelector('[data-spot]'); if (sb){ sb.classList.toggle('on', on); sb.setAttribute('aria-pressed', String(on)); }
      if (on){
        F.spotV = F.cam; if (F.cam === 'pilot' && F.model){ const U = F.model.userData; F.model.visible = true; U.ext.visible = true; U.cock.visible = false; U.blades.visible = true; }
        if (F.pfd) F.pfd.show(false); box.classList.remove('pfd'); fhud.style.bottom = '';
        camera.fov = 50; camera.near = 1; camera.updateProjectionMatrix();
        controls.enabled = true; controls.autoRotate = false; controls.enablePan = false; F.cam = 'spot'; spotFrame(false);
        F.spotAuto = !!auto; if (!auto){ F.spotPlay = F.play; F.play = false; }   // v0.54 (Wayne): Spotlight pauses (v0.61: not when it came on by itself)
      } else { const back = F.camAuto && F.cplan ? camAt(F.t) : F.spotV || 'chase', wasAuto = F.spotAuto; F.spotV = null; F.spotForce = null; F.spotAuto = false; setCam(back); if (!wasAuto && F.spotPlay && F.t < path.T) F.play = true; F.spotPlay = false; }
      syncBar();
    }
    function setCam(c){
      if (SPOT && c !== 'spot'){ SPOT = false; F.spotV = null; const sb = bar.querySelector('[data-spot]'); if (sb){ sb.classList.remove('on'); sb.setAttribute('aria-pressed', 'false'); } }
      F.cam = c; const s = state();
      camera.fov = c === 'pilot' ? 62 : 50; camera.near = c === 'pilot' ? .05 : 1; camera.updateProjectionMatrix();
      if (F.model){ const U = F.model.userData; F.model.visible = c !== 'pilot'; U.ext.visible = true; U.cock.visible = false; U.blades.visible = true; U.disc.material.opacity = .16; }
      // v1.07: Pilot = the PFD over the 3-D view (no aircraft, no cockpit); the inset map moves to the lower left
      if (!F.pfd && window.GGP_PFD) F.pfd = window.GGP_PFD.make(box);
      if (F.pfd) F.pfd.show(c === 'pilot'); box.classList.toggle('pfd', c === 'pilot'); if (c !== 'pilot') fhud.style.bottom = '';
      controls.enabled = c !== 'pilot' && c !== 'dir'; controls.minDistance = 12; controls.enablePan = false; F.dirOff = null;
      controls.autoRotate = c === 'orbit' && !F.camAuto; controls.autoRotateSpeed = 3;   // v1.32: Orbit picked by hand circles; Auto camera's Orbit sways
      F.orbPh = 0; F.orbSync = false;
      if (!F.orbHook){ F.orbHook = true; controls.addEventListener('start', () => { F.camDrag = true; }); controls.addEventListener('end', () => { F.camDrag = false; F.orbSync = true; }); }
      F.look = { yaw: 0, pitch: 0 };
      const hz = [Math.sin(s.h), -Math.cos(s.h)];
      controls.target.set(s.x, s.y, s.z);
      if (c === 'orbit' && F.camAuto){ camera.position.set(s.x - hz[0] * 42, s.y + 11, s.z - hz[1] * 42); F.orbBlend = 1; }   // v1.37: Auto camera's Orbit is the Chase view, swaying
      else if (c === 'orbit') camera.position.set(s.x + Math.cos(s.h) * 70, s.y + 28, s.z + Math.sin(s.h) * 70);
      else if (c === 'chase') camera.position.set(s.x - hz[0] * 42, s.y + 11, s.z - hz[1] * 42);
      else if (c === 'dir') camera.position.set(s.x - hz[0] * 70, s.y + 18, s.z - hz[1] * 70);
      if (c !== 'pilot' && c !== 'dir') controls.update();
      F.prev = null; F.prevH = null; F.snap = true;
    }
    // v0.61 (Wayne): the video's camera "director": close behind for the takeoff and landing, low beside close obstacles,
    // otherwise a high, slowly sweeping side view; Spotlight (by itself) near airspace. Moves are eased, not cut.
    function dirOffset(st, now){
      const back = V3(-Math.sin(st.h), 0, Math.cos(st.h)), side = V3(Math.cos(st.h), 0, Math.sin(st.h));
      if (st.s < s400 + .6 * NM || st.s > path.sThr - .8 * NM) return back.multiplyScalar(70).add(V3(0, 18, 0));
      if (CLOSE.some(o => st.s >= o.s - NM && st.s <= o.s + .3 * NM)) return side.multiplyScalar(-450).add(back.multiplyScalar(250)).add(V3(0, 30, 0));
      const az = Math.sin(now / 1000 * .07) * .7;
      return side.multiplyScalar(Math.cos(az)).add(back.multiplyScalar(.8 + .6 * Math.sin(az))).normalize().multiplyScalar(2200).add(V3(0, 1100, 0));
    }

    // engine sound (Mexican Airstrips v1.36): power follows the phase of flight
    const SND = { on: (() => { try { return localStorage.getItem('ftrFlySnd') !== 'off'; } catch (e){ return true; } })(), ctx: null, g: 0, rpm: 1500 };
    function sndInit(){
      try {
        if (SND.ctx){ if (SND.ctx.state === 'suspended') SND.ctx.resume(); return; }
        const AC_ = window.AudioContext || window.webkitAudioContext; if (!AC_) return;
        const c = new AC_(), master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = .8; lp.connect(master);
        const eg = c.createGain(); eg.gain.value = .55; eg.connect(lp);
        const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.connect(eg);
        const sg = c.createGain(); sg.gain.value = .5; sg.connect(lp);
        const o2 = c.createOscillator(); o2.type = 'triangle'; o2.connect(sg);   // a lower rumble, half the firing rate
        const lfo = c.createOscillator(), lg = c.createGain(); lfo.type = 'sine'; lg.gain.value = .2; lfo.connect(lg); lg.connect(eg.gain);   // the beat of the cylinders
        const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .5;
        const ng = c.createGain(); ng.gain.value = 0; ns.connect(bp); bp.connect(ng); ng.connect(master);   // wind
        [o1, o2, lfo, ns].forEach(n => n.start());
        Object.assign(SND, { ctx: c, master, lp, o1, o2, lfo, ng });
        document.addEventListener('visibilitychange', () => { if (!SND.ctx) return; if (document.hidden) SND.ctx.suspend(); else if (F.on) SND.ctx.resume(); });
      } catch (e){ SND.ctx = null; }
    }
    const RPM = { takeoff: 2700, climb: 2650, cruise: 2400, descent: 2150, final: 1800, landing: 1000 };
    function sndStep(s, dt){
      if (!SND.ctx) return; const c = SND.ctx, ct = c.currentTime, playing = F.on && F.play && SND.on;
      if (!isFinite(dt) || dt < 0) dt = 0; if (!isFinite(SND.rpm)) SND.rpm = 1000; if (!isFinite(SND.g)) SND.g = 0;   // v1.00: a non-finite value here threw and closed the 3-D view
      const fin = (v, d) => isFinite(v) ? v : d;
      let tgtR = RPM[s.ph] || 2300; if (s.ph === 'takeoff' && s.v < 3) tgtR = 1000; if (s.ph === 'landing' && s.s > path.sThr + 300) tgtR = 850;
      SND.rpm += (tgtR - SND.rpm) * (1 - Math.exp(-dt / 1.2));
      const p = Math.max(0, Math.min(1, (SND.rpm - 800) / 1500)), f = SND.rpm / 60 * 2 * (1 + (Math.random() - .5) * .004);
      const tgt = playing ? .073 * (.4 + .6 * p) : 0;
      SND.g += (tgt - SND.g) * (1 - Math.exp(-dt / (tgt > SND.g ? .8 : .15)));
      SND.master.gain.setTargetAtTime(SND.g, ct, .03);   // v1.09 (Wayne): the engine keeps running through the dips
      SND.o1.frequency.setTargetAtTime(f, ct, .05); SND.o2.frequency.setTargetAtTime(f / 2, ct, .05); SND.lfo.frequency.setTargetAtTime(f / 4, ct, .05);
      SND.lp.frequency.setTargetAtTime(380 + 900 * p, ct, .1);
      SND.ng.gain.setTargetAtTime(fin(.35 * Math.min(1, (s.v / 64) ** 2), 0), ct, .2);
    }
    const sndOff = () => { if (SND.ctx){ SND.g = 0; SND.master.gain.setTargetAtTime(0, SND.ctx.currentTime, .12); } };

    // v0.61 (Wayne): record the flight as a video: the 3-D view (and, if chosen, the readouts, mini map, profile strip and labels)
    // drawn into a 1920×1080 or 1080×1920 canvas, with the engine sound, through the browser's MediaRecorder (MP4 where the browser
    // can, otherwise WebM). The file is offered for download at the end.
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const recMsg = document.createElement('div'); recMsg.className = 'v3-recmsg'; recMsg.hidden = true; box.appendChild(recMsg);
    function recStart(){
      const tall = FP.vShape === 'tall', RW = tall ? 1080 : 1920, RH = tall ? 1920 : 1080;
      const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
      const mime = window.MediaRecorder && types.find(t => MediaRecorder.isTypeSupported(t));
      if (!mime){ recMsg.innerHTML = '<b>This browser can\'t record video.</b> <button type="button" data-x="ok">OK</button>'; recMsg.hidden = false; return; }
      const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH; const cx = cv.getContext('2d');
      const stream = cv.captureStream(30); let dst = null;
      sndInit(); if (SND.ctx){ try { dst = SND.ctx.createMediaStreamDestination(); SND.master.connect(dst); dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } catch (e){ dst = null; } }
      let mr; try { mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8e6 }); } catch (e){ recMsg.innerHTML = '<b>Couldn\'t start the recording.</b> <button type="button" data-x="ok">OK</button>'; recMsg.hidden = false; return; }
      const chunks = []; mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const madeBig = !big3; if (madeBig) setBig3(box, true);
      Object.assign(REC, { on: true, RW, RH, cv, cx, mr, chunks, mime, dst, madeBig, ext: /mp4/.test(mime) ? 'mp4' : 'webm', t0: performance.now(), pausedMs: 0, pauseAt: 0, endT: 0,
        fade: { dir: 'in', t0: performance.now(), ms: 900 }, black: 1, jumps: trimsFor(FP.vLen).map(j => Object.assign({ done: false }, j)), pr: renderer.getPixelRatio() });
      renderer.setPixelRatio(1); sizeView();
      mr.onstop = () => { const blob = new Blob(chunks, { type: mime.split(';')[0] }), url = URL.createObjectURL(blob), d = new Date();
        const ids = path.marks.length ? path.marks[0].id + ' to ' + path.marks[path.marks.length - 1].id : 'route';
        const name = `Fly the Route ${ids} ${String(d.getDate()).padStart(2, '0')}-${MON[d.getMonth()]}-${d.getFullYear()}${tall ? ' Shorts' : ''}.${REC.ext}`;
        recMsg.innerHTML = `<b>Video ready</b> · ${REC.ext.toUpperCase()}, ${(blob.size / 1048576).toFixed(0)} MB <a class="go" href="${url}" download="${name}">Download video</a> <button type="button" data-x="ok">Close</button>`; recMsg.hidden = false; };
      F.t = tAtS(vidStart); F.snap = true; colLeg = -2; if (F.camAuto){ F.cplan = camPlan(true); setCam(camAt(F.t)); } else { F.cam = 'dir'; setCam('dir'); } F.play = true;   // v1.32: Auto camera's views; Fixed keeps the old video director
      try { mr.start(1000); } catch (e){ REC.on = false; }
    }
    function recStop(){
      if (!REC.on) return; REC.on = false;
      try { if (REC.mr.state !== 'inactive') REC.mr.stop(); } catch (e){}
      if (REC.dst){ try { SND.master.disconnect(REC.dst); } catch (e){} }
      renderer.setPixelRatio(REC.pr || Math.min(2, window.devicePixelRatio || 1)); sizeView(); colLeg = -2;
      if (REC.madeBig && big3) setBig3(box, false);
    }
    recMsg.addEventListener('click', e => { const t = e.target.closest('[data-x]'); if (t){ e.stopPropagation(); recMsg.hidden = true; return; }
      if (e.target.closest('a[download]')){ e.stopPropagation(); setTimeout(() => { recMsg.hidden = true; }, 400); } });   // v0.63 (Wayne): Download closes the message
    // each frame while recording: copy the 3-D view, then the overlays (if chosen), then the fade
    const recProf = () => REC.on && FP.vOver === 'hud';   // v1.02: the video's overlays include the mini profile
    function recFrame(now){
      const { cx, RW, RH } = REC; cx.drawImage(renderer.domElement, 0, 0, RW, RH);
      { const a = +xfEl.style.opacity || 0; if (a > 0 && xfEl.width){ cx.globalAlpha = a; cx.drawImage(xfEl, 0, 0, RW, RH); cx.globalAlpha = 1; } }   // v1.32: dissolves into the video too
      if (FP.vOver === 'hud'){
        const k = Math.min(RW, RH) / 1080, pad = 24 * k;
        cx.fillStyle = 'rgba(244,180,60,.94)'; cx.fillRect(0, 0, RW, 40 * k); cx.fillStyle = '#1a1200'; cx.font = `600 ${20 * k}px "IBM Plex Sans", sans-serif`; cx.textBaseline = 'middle'; cx.textAlign = 'left';
        cx.fillText('Advisory only · ' + ((D.ASP || []).some(a => a.src === 'openAIP') ? 'FAA (ADDS) and openAIP airspace' : 'FAA airspace as published in ADDS') + ' · not for navigation', pad, 20 * k);
        // v0.63 (Wayne): drawn like the screen: rounded, see-through slate panel, its colours, the mini map on its own rounded dark tile
        const rr = (x, y, w, h, r) => { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); };
        const bCol = (() => { const b = fhudT.querySelector('b'); return b ? getComputedStyle(b).color : '#33d1ff'; })();
        const L = fhudT.innerHTML.split(/<br\s*\/?>/i).map(h => { const t = document.createElement('div'); t.innerHTML = h; const b = t.querySelector('b'), sp = t.querySelector('span[style]');
          return { text: t.textContent, bold: b ? b.textContent : '', col: sp ? sp.style.color : t.querySelector('.mut') ? '#9aa3b1' : '#fff' }; }).filter(l => l.text.trim());
        // v1.35 (Wayne, 21-Dec-2026): the readout's text shrinks (to 15–22 px at 1080p) so it is no wider than the inset map under it,
        // and box and map share one width: the map keeps its on-screen share of the frame, capped at a third of the frame's height
        let mw = 0, mh = 0; const mr0 = mini.width && !mini.hidden && mini.style.visibility !== 'hidden' ? mini.getBoundingClientRect() : null, vh = renderer.domElement.getBoundingClientRect().height || RH;
        if (mr0 && mr0.width && mr0.height){ mw = mr0.width * RH / vh; mh = mr0.height * RH / vh; const f = Math.min(1, RH * .32 / mh, RW * .3 / mw); mw *= f; mh *= f; }
        let fs = 22 * k; cx.font = `600 ${fs}px "IBM Plex Mono", monospace`; const tw0 = Math.max(...L.map(l => cx.measureText(l.text).width), 0);
        if (mw && tw0 > mw - 2 * pad * .7 + 16 * k) fs = Math.max(15 * k, fs * (mw - 2 * pad * .7 + 16 * k) / tw0);
        cx.font = `600 ${fs}px "IBM Plex Mono", monospace`;
        const tw = Math.max(...L.map(l => cx.measureText(l.text).width), 0), bw = Math.max(mw ? mw + 16 * k : 320 * k, tw + 2 * pad * .7), lh = fs * 1.41, bx = RW - pad - bw, by = 40 * k + pad;
        if (mw && bw - 16 * k > mw){ const g = Math.min((bw - 16 * k) / mw, RH * .32 / mh); mw *= g; mh *= g; }   // the map fills the box's width where the height cap allows
        const bh = L.length * lh + 18 * k + (mh ? mh + 12 * k : 0);
        rr(bx, by, bw, bh, 14 * k); cx.fillStyle = 'rgba(10,12,16,.72)'; cx.fill();
        L.forEach((l, i) => { const y = by + 9 * k + lh * (i + .5); let x = bx + pad * .7;
          if (l.bold && l.text.startsWith(l.bold)){ cx.fillStyle = bCol; cx.fillText(l.bold, x, y); x += cx.measureText(l.bold).width; cx.fillStyle = '#fff'; cx.fillText(l.text.slice(l.bold.length), x, y); }
          else { cx.fillStyle = l.col; cx.fillText(l.text, x, y); } });
        if (mh){ const mx = bx + (bw - mw) / 2, my = by + L.length * lh + 18 * k; cx.save(); rr(mx, my, mw, mh, 9 * k); cx.fillStyle = 'rgba(8,10,14,.92)'; cx.fill(); cx.clip(); cx.drawImage(mini, mx, my, mw, mh); cx.restore(); }
        if ((!strip.hidden || recProf()) && strip.width){ const sh = (RH > RW ? 230 : 170) * k; cx.save(); rr(pad, RH - pad - sh, RW - 2 * pad, sh, 14 * k); cx.clip(); cx.drawImage(strip, pad, RH - pad - sh, RW - 2 * pad, sh); cx.restore(); }
        if (SPOT && !spotTag.hidden && spotTag.textContent){ cx.font = `600 ${22 * k}px "IBM Plex Sans", sans-serif`; const t = spotTag.textContent, w = cx.measureText(t).width + 30 * k;
          rr((RW - w) / 2, 52 * k, w, 40 * k, 12 * k); cx.fillStyle = '#fff'; cx.fill(); cx.fillStyle = '#10141a'; cx.textAlign = 'center'; cx.fillText(t, RW / 2, 72 * k); cx.textAlign = 'left'; }
        if (SPOT && F.acNdc){ const ax = (F.acNdc.x + 1) / 2 * RW + 34 * k, ay = (1 - F.acNdc.y) / 2 * RH - 14 * k, t = acAlt.textContent; cx.font = `600 ${22 * k}px "IBM Plex Mono", monospace`;
          const w = cx.measureText(t).width + 14 * k; rr(ax, ay - 15 * k, w, 30 * k, 7 * k); cx.fillStyle = 'rgba(10,12,16,.85)'; cx.fill(); cx.fillStyle = '#ffd200'; cx.fillText(t, ax + 7 * k, ay); }
        cx.fillStyle = 'rgba(255,255,255,.75)'; cx.font = `600 ${18 * k}px "IBM Plex Sans", sans-serif`; cx.textAlign = 'right';
        cx.fillText('GeezerGeek Pilot · Fly the Route', RW - pad, RH - pad - (strip.hidden && !recProf() ? 0 : ((RH > RW ? 230 : 170) * k + 10 * k))); cx.textAlign = 'left';
      }
      if (REC.black > 0){ cx.fillStyle = `rgba(0,0,0,${Math.min(1, REC.black).toFixed(3)})`; cx.fillRect(0, 0, RW, RH); }
    }
    // the recording's timeline: pause with the flight, the trims (fade out, jump, fade in), the end (fade out, stop)
    function recStep(st, now){
      if (!REC.on) return; const mr = REC.mr;
      if (!REC.endT){ const want = F.play || REC.fade ? 'recording' : 'paused';
        if (mr.state === 'recording' && want === 'paused'){ mr.pause(); REC.pauseAt = now; } else if (mr.state === 'paused' && want === 'recording'){ mr.resume(); REC.pausedMs += now - REC.pauseAt; } }
      if (!REC.fade && !REC.endT && F.play){ const J = REC.jumps.find(j => !j.done && st.s >= j.s0 && st.s < j.s1); if (J){ J.done = true; REC.fade = { dir: 'out', t0: now, ms: 450, J }; } }
      if (!REC.endT && (F.t >= path.T || st.s >= vidEnd)){ REC.endT = now; REC.fade = { dir: 'out', t0: now, ms: 1000 }; }
      if (REC.fade){ const f = Math.min(1, (now - REC.fade.t0) / REC.fade.ms); REC.black = REC.fade.dir === 'out' ? f : 1 - f;
        if (f >= 1){ if (REC.fade.J){ F.t = tAtS(REC.fade.J.s1); F.snap = true; F.dirOff = null; REC.fade = { dir: 'in', t0: now, ms: 450 }; }
          else if (REC.fade.dir === 'in') REC.fade = null; } }
      if (REC.endT && now - REC.endT > 1200){ recStop(); F.play = false; }
    }

    function flyStart(){
      F.t = 0; F.play = true; F.on = true; F.rate = 0; FP.rate = 0; F.xf = null; F.xfCut = null; SND.g = 0; sndInit(); SPOT = false; F.spotV = null; F.spotForce = null;
      if (F.model){ scene.remove(F.model); }
      F.model = aircraft(FP.ac); scene.add(F.model);
      ctl.hidden = true; hud.hidden = true; bar.hidden = false; fhud.hidden = false; bar.innerHTML = barHtml(); paintSlider();
      strip.hidden = !stripOn; box.classList.toggle('has-prof', stripOn);
      PRE.list = preList(); PRE.i = 0; PRE.busy = 0; PRE.done = 0; PRE.bytes = 0; PRE.t0 = performance.now(); PRE.on = !/[?&]pre=0\b/.test(location.search);   /* ?pre=0 turns it off, for comparison */ PRE.builds = []; PRE.gapMs = 0; PRE.lastS = null;   // v1.38: prefetch
      F.spotAuto = false; F.spotManual = false; F.camAuto = FP.acam !== 'fixed'; F.cplan = camPlan(FP.rec === 'on'); F.camWant = null;
      box.classList.add('flying'); setCam(F.camAuto ? camAt(0) : F.cam === 'dir' || F.cam === 'spot' ? (F.spotV || 'chase') : F.cam || 'chase'); syncBar(); /* v0.99 (Wayne): a flight started after a profile pick (Spotlight) starts in Chase, not Spotlight; v1.01: this note was a line comment and swallowed the code after it (F.last unset → NaN times) */ F.last = performance.now(); window.dispatchEvent(new Event('resize'));
      if (FP.rec === 'on') recStart();
    }
    function flyEnd(){
      if (!F.on) return; PRE.on = false; if (REC.on) recStop(); F.on = false; F.play = false; F.xf = null; F.xfCut = null; F.camWant = null; xfEl.style.opacity = ''; box.classList.remove('flying'); sndOff();
      if (F.model){ scene.remove(F.model); F.model.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); F.model = null; }
      if (F.pfd) F.pfd.show(false); box.classList.remove('pfd'); fhud.style.bottom = '';
      bar.hidden = true; fhud.hidden = true; alertEl.hidden = true; strip.hidden = true; ctl.hidden = false; hud.hidden = false; colorRoute(-1); SPOT = false; F.spotForce = null; markAc({}); applyAirspace(0, null);
      window.dispatchEvent(new CustomEvent('ftr-fly', { detail: { on: false } }));
      controls.enabled = true; controls.autoRotate = false; controls.enablePan = true; controls.minDistance = 40; camera.fov = 50; camera.near = 5; camera.updateProjectionMatrix(); view('dep');
    }
    function state(){
      const Q = Sm, t = Math.max(0, Math.min(path.T, F.t)); let lo = 0, hi = Q.length - 1;
      while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Q[m].t <= t) lo = m; else hi = m; }
      const a = Q[lo], b = Q[hi], f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0, l = k => a[k] + (b[k] - a[k]) * f;
      let dh = b.h - a.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      return { i: lo, x: l('x'), z: l('z'), alt: l('alt'), altFt: l('altFt'), y: Y(Math.max(l('alt'), hG(l('x'), l('z')) + 4)) + (rwPlane(l('x'), l('z')) == null ? 1.5 : .15),   /* v1.04: on a runway the wheels sit on its surface (the 1.5 m lift, kept over open terrain, left them hovering) */ h: a.h + dh * f, bank: l('bank'), pitch: l('pitch'), v: l('v'), vs: l('vs'), gnd: l('gnd'), s: l('s'), gam: l('gam'), leg: a.leg, ph: a.ph };
    }
    const insideAt = s => (D.cross ? D.cross.ins : []).filter(I => !off(I.a) && s >= I.s0 && s <= I.s1);
    const nextIn = s => (D.cross ? D.cross.ins : []).find(I => !off(I.a) && I.s0 > s);

    const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ'), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    function flyStep(now){
      let dt = Math.min(.05, (now - F.last) / 1000); F.last = now;   // v1.42 (Wayne: a "surge" on the Mac): a slow frame moves the flight on at most 1/20 s of play, not 1/10 s, so a hitch shows as a brief slowdown rather than a jump forward
      // v1.01 (Wayne: "blue sky only in Fly mode"): one NaN here (an unset F.last) poisoned the flight time and, through the
      // smoothed chase camera, the camera itself, which then drew nothing but sky; keep every one of them finite
      if (!isFinite(dt) || dt < 0) dt = 0; if (!isFinite(F.t)) F.t = 0; if (!isFinite(F.rate)) F.rate = 0;
      { const sv = state().s, tgt = FP.rate || (REC.on ? vidRate(sv, FP.vLen) : autoRate(sv)); if (F.snap || !F.rate) F.rate = tgt; else F.rate += (tgt - F.rate) * (1 - Math.exp(-dt / .45)); }
      if (F.play && F.spotForce){ F.spotForce = null; F.spotT = 0; }
      if (F.xf && F.drag){ F.xf = null; F.xfCut = null; }   // a scrub cancels the dissolve
      if (F.play && !F.drag){ const t0 = F.t; F.t += dt * F.rate;
        const d = !FP.rate && !REC.on && !F.xfCut ? DIPS.find(q => t0 < q.t0 && F.t >= q.t0) : null;
        if (d){ F.t = d.t0; F.xfCut = d; }   // this frame draws the last picture before the cut; the loop grabs it, then jumps
        if (F.t >= path.T){ F.t = path.T; F.play = false; } }
      if (F.camAuto && F.cplan && !SPOT && !F.camWant && F.cam !== 'dir'){ const w = camAt(F.t); if (w !== F.cam){
        if ((F.cam === 'chase' && w === 'orbit') || (F.cam === 'orbit' && w === 'chase')){   // v1.37: one continuous camera move, no dissolve
          if (w === 'chase'){ const sv = state(), off = camera.position.clone().sub(controls.target), hd = Math.hypot(off.x, off.z), tail = Math.atan2(Math.cos(sv.h), -Math.sin(sv.h)); off.x = hd * Math.cos(tail); off.z = hd * Math.sin(tail); camera.position.copy(controls.target).add(off); }
          F.cam = w; controls.autoRotate = false; F.orbBlend = (F.drag || F.snap) ? 1 : 0; syncBar(); }
        else if (F.drag || F.snap || (REC.on && REC.fade)) setCam(w); else F.camWant = w; } }   // v1.32: Auto camera (a scrub or a video's fade cuts without a dissolve)
      { const o = F.xf ? Math.max(0, 1 - (now - F.xf.t0) / XF_MS) : 0; if (F.xf && !o) F.xf = null; const v = o ? o.toFixed(3) : ''; if (xfEl.style.opacity !== v) xfEl.style.opacity = v; }
      const s = state(), m = F.model; colorRoute(s.leg);
      m.position.set(s.x, s.y, s.z); m.rotation.set(s.pitch, -s.h, -s.bank);
      { const U = m.userData, fd = U.flapDeg, agl = (s.alt - s.gnd) * FT;
        const want = s.ph === 'landing' ? fd[3] : s.ph === 'final' ? (s.s > path.sThr - 2 * NM ? fd[3] : fd[2]) : (s.ph === 'takeoff' || (s.ph === 'climb' && agl < 400)) ? fd[1] : 0;
        F.flap += Math.sign(want - F.flap) * Math.min(Math.abs(want - F.flap), 8 * dt * F.rate);
        U.flaps.forEach(f => { f.piv.rotation.x = rad(F.flap); });
        const da = Math.max(-.26, Math.min(.26, s.bank * .35)); U.ails.forEach(f => { f.piv.rotation.x = -f.side * da; });
        U.elev.rotation.x = -Math.max(0, Math.min(rad(14), ((s.pitch - (s.gam || 0)) - rad(2)) * 2.5));
        U.blades.rotation.z += dt * 31;
        const ms = now % 1200; U.strobes.forEach(o => { o.visible = ms < 60 || (ms > 150 && ms < 210); });
        U.land.visible = F.cam !== 'pilot' && (s.ph === 'takeoff' || s.ph === 'final' || s.ph === 'landing' || agl < 1000);
        if (F.cam === 'pilot') drawPfd(U, s);
        sndStep(s, dt); }
      tmpE.set(s.pitch, -s.h, -s.bank, 'YXZ'); tmpQ.setFromEuler(tmpE);
      // v0.61 (Wayne): Auto Spotlight: on by itself when nearing (2 NM), passing close to (1 NM) or inside airspace other than the two
      // airports' own; off again 1 NM after; doesn't pause. Your own Spotlight on / off wins until that airspace is behind you.
      if (FP.autoSpot || REC.on){ const want = (D.cross ? D.cross.ins : []).some(I => !isHome(I.a) && s.s >= I.s0 - 2 * NM && s.s <= I.s1 + NM) || SKIMS.some(k => !isHome(k.a) && s.s >= k.s0 - NM && s.s <= k.s1 + NM);
        if (!want) F.spotManual = false;
        if (!F.spotManual && !F.spotForce){ if (want && !SPOT) setSpot(true, true); else if (!want && SPOT && F.spotAuto) setSpot(false); } }
      if (F.cam === 'dir'){
        const p = V3(s.x, s.y, s.z), want = dirOffset(s, now);
        if (!F.dirOff || F.snap) F.dirOff = want.clone(); else F.dirOff.lerp(want, 1 - Math.exp(-dt / 1.6));
        camera.position.copy(p).add(F.dirOff); const gy = Y(hAt(camera.position.x, camera.position.z)) + 30; if (camera.position.y < gy) camera.position.y = gy;
        controls.target.copy(p); camera.lookAt(p); F.prev = p; F.snap = false;
        m.scale.setScalar(Math.max(1, Math.min(60, camera.position.distanceTo(p) / 220)));
      } else if (F.cam !== 'pilot'){
        const p = V3(s.x, s.y, s.z);
        if (F.snap && F.cam === 'spot'){ spotFrame(true); F.snap = false; }   // v0.53: a jump (dragged on the profile) re-frames the spotlight
        if (F.prev && !F.snap){ const dv = p.clone().sub(F.prev); camera.position.add(dv); controls.target.add(dv); }
        else if (F.snap){ const off = camera.position.clone().sub(controls.target); controls.target.copy(p); camera.position.copy(p).add(off); }
        F.prev = p; F.snap = false;
        if (F.cam === 'chase' && F.prevH != null){ let d = s.h - F.prevH; d = Math.atan2(Math.sin(d), Math.cos(d)); const off = camera.position.clone().sub(controls.target).applyAxisAngle(V3(0, 1, 0), -d); camera.position.copy(controls.target).add(off); }
        F.prevH = s.h;
        if (F.orbSync){ F.orbBlend = 1; F.orbSync = false; }
        if (F.cam === 'orbit' && F.camAuto && !F.camDrag){   // v1.37: one full sway (center-left-center-right-center) over the Orbit shot, in screen time; ±3° per second of the shot, 15–45°
          const off = camera.position.clone().sub(controls.target), hd = Math.hypot(off.x, off.z), tail = Math.atan2(Math.cos(s.h), -Math.sin(s.h));
          let a = tail; const P = F.cplan, S = P && P.S; let k0 = -1; if (P) P.forEach((q, i) => { if (F.t >= q.t) k0 = i; });
          if (S && k0 >= 0 && P[k0].cam === 'orbit'){ const t0 = P[k0].t, t1 = k0 + 1 < P.length ? P[k0 + 1].t : path.T, d = Math.max(.5, S(t1) - S(t0)), f = Math.max(0, Math.min(1, (S(F.t) - S(t0)) / d));
            a = tail + rad(Math.max(15, Math.min(45, 3 * d))) * Math.sin(2 * Math.PI * f); }
          if (F.orbBlend > 0){ const cur = Math.atan2(off.z, off.x), dd = Math.atan2(Math.sin(a - cur), Math.cos(a - cur)); a = cur + dd * Math.min(1, dt * 4); F.orbBlend -= dt; }   // eases in after a drag or a jump
          off.x = hd * Math.cos(a); off.z = hd * Math.sin(a); camera.position.copy(controls.target).add(off); }
        controls.autoRotate = F.cam === 'orbit' && !F.camAuto;
        controls.update(); const gy = Y(hAt(camera.position.x, camera.position.z)) + 4; if (camera.position.y < gy) camera.position.y = gy;
        m.scale.setScalar(Math.max(1, Math.min(60, camera.position.distanceTo(p) / 220)));
      } else {
        m.scale.setScalar(1); const eye = V3(...m.userData.eye).applyQuaternion(tmpQ); camera.position.set(s.x + eye.x, s.y + eye.y, s.z + eye.z);
        tmpE.set(s.pitch, -s.h, -s.bank, 'YXZ'); camera.quaternion.setFromEuler(tmpE);   // v1.07: on the aircraft's own axes, so the PFD's horizon and ladder sit on the 3-D horizon
        F.snap = false;
      }
      // readout: leg, phase, speeds, altitude, and the airspace you're in or next
      const leg = path.legs[Math.min(path.legs.length - 1, s.leg)], agl = (s.alt - (rwPlane(s.x, s.z) ?? s.gnd)) * FT;   /* v1.03: over a runway, height above the runway as drawn (0 on the roll) */
      const inn = insideAt(s.s), nx = nextIn(s.s);
      const asTxt = inn.length ? inn.map(I => `<span style="color:${CSS[I.a.kind]}">In ${esc(short(I.a))} ${esc(I.a.band)}</span>`).join('<br>')
        : nx ? `<span class="mut">Next: ${esc(short(nx.a))} in ${((nx.s0 - s.s) / NM).toFixed(1)} NM</span>` : '<span class="mut">Clear of the airspace shown, ahead</span>';
      fhudT.innerHTML = `<b>${esc(leg.from)} → ${esc(leg.to)}</b> · ${PH[s.ph] || s.ph}<br>GS ${Math.round(s.v / KT)} kt · VS ${s.vs > -40 && s.vs < 40 ? 0 : fmt(r10(s.vs))} fpm<br>${fmt(r10(s.altFt))}' MSL · ${fmt(r10(Math.max(0, agl)))}' AGL<br>${asTxt}`;
      { const bn = SPOT ? null : bannerFor(s.s); alertEl.hidden = !bn;   // v0.53: the Spotlight tag replaces the banner, which sat over the aircraft
        if (bn){ const t = bn.txt + (FP.rate ? '' : bn.leave ? '' : ' · slowed to 4×');
          if (alertEl.textContent !== t) alertEl.textContent = t; alertEl.style.borderColor = bn.obs ? '#ff5a4a' : (CSS[bn.e.kind] || '#4a8ae8'); alertEl.classList.toggle('leave', !!bn.leave); } }
      F.sNow = s.s; markAc(s); recStep(s, now); preTick(s.s); detailTick(s);   // v1.18: en-route detail patch
      if (SPOT && F.cam === 'spot' && now - (F.spotT || 0) > 500){ F.spotT = now; const k = spotKeyOf(targetsAt(s.s).spot); if (k && k !== F.spotKey) spotFrame(true); }
      { const bh = bar.offsetHeight + 14; if (F.bh !== bh){ F.bh = bh; strip.style.bottom = bh + 'px'; } alertEl.style.bottom = (bh + (strip.hidden ? 0 : strip.offsetHeight + 8)) + 'px'; }
      if (now - F.miniT > 90){ F.miniT = now; drawMini(s); if (!strip.hidden || recProf()) drawStrip(s); }
      if (!F.evT || now - F.evT > 150){ F.evT = now; window.dispatchEvent(new CustomEvent('ftr-fly', { detail: { on: true, s: s.s, altFt: s.altFt, leg: s.leg } })); }
      syncBar();
    }
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const short = a => a.name.replace(/\bAIRPORT\b|\bINTERNATIONAL\b|\bMUNICIPAL\b|\bREGIONAL\b/g, '').replace(/\s+/g, ' ').trim();

    // v0.5: in-flight profile strip, 10 NM behind to 10 NM ahead: terrain, airspace bands, obstacles, the path in leg colours, the aircraft
    function drawStrip(st){
      let dpr = Math.min(2, window.devicePixelRatio || 1), w = strip.clientWidth, h = strip.clientHeight;
      // v1.02 (Wayne): a video "With overlays" always carries the mini profile, even with Profile off on screen: drawn off-screen
      // in the shape it has in the video (110 px tall, as wide as the video's band for it)
      if ((!w || !h) && recProf()){ const { RW, RH } = REC, k = Math.min(RW, RH) / 1080, bw = RW - 48 * k, bh = (RH > RW ? 230 : 170) * k; h = 110; w = Math.round(h * bw / bh); dpr = 2; }
      if (!w || !h) return;
      if (strip.width !== w * dpr || strip.height !== h * dpr){ strip.width = w * dpr; strip.height = h * dpr; }
      const c = strip.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const s0 = st.s - 10 * NM, s1 = st.s + 10 * NM, win = Sm.filter((p, i) => i % 2 === 0 && p.s >= s0 && p.s <= s1);
      const top = Math.min(18000, Math.max(5000, Math.ceil((Math.max(...win.map(p => p.altFt), ...win.map(p => p.gnd * FT)) + 2500) / 1000) * 1000));
      const L0 = 38, X = sv => L0 + (sv - s0) / (s1 - s0) * (w - L0 - 6), Yf = ft => h - 14 - Math.max(0, ft) / top * (h - 22);
      c.fillStyle = 'rgba(10,12,16,.82)'; c.fillRect(0, 0, w, h);
      c.font = '10px "IBM Plex Mono", monospace'; c.fillStyle = '#8b93a1'; c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let a = 0; a <= top; a += top > 10000 ? 4000 : 2000){ const y = Yf(a); c.strokeStyle = 'rgba(139,147,161,.15)'; c.beginPath(); c.moveTo(L0, y); c.lineTo(w - 6, y); c.stroke(); c.fillText(a ? (a / 1000) + 'k' : '0', L0 - 4, y); }
      (D.cross ? D.cross.lat : []).forEach(Lr => { if (off(Lr.a)) return; const pts = Lr.pts.filter(q => q.s >= s0 - 600 && q.s <= s1 + 600); if (pts.length < 2) return;
        const lo = q => Math.max(q.gFt, Math.min(top, q.lo)), hi = q => Math.min(top, q.hi), k = Lr.a.kind;
        c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(X(q.s), Yf(hi(q))) : c.moveTo(X(q.s), Yf(hi(q)))); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(X(pts[i].s), Yf(lo(pts[i]))); c.closePath();
        c.fillStyle = k === 'C' || MAG(k) ? 'rgba(168,50,127,.28)' : 'rgba(47,111,208,.22)'; c.fill(); c.strokeStyle = CSS[k]; c.lineWidth = 1.2; c.setLineDash(k === 'D' ? [5, 3] : []); c.stroke(); c.setLineDash([]); });
      c.beginPath(); c.moveTo(X(s0), Yf(0)); win.forEach(p => c.lineTo(X(p.s), Yf(p.gnd * FT))); c.lineTo(X(s1), Yf(0)); c.closePath(); c.fillStyle = '#5a4630'; c.fill();
      (D.obs || []).forEach(o => { if (o.s < s0 || o.s > s1) return; const cl = o.clr < 500 && !o.term; c.strokeStyle = cl ? '#ff5a4a' : 'rgba(220,225,232,.6)'; c.lineWidth = cl ? 2 : 1; c.beginPath(); c.moveTo(X(o.s), Yf(o.amsl - o.agl)); c.lineTo(X(o.s), Yf(o.amsl)); c.stroke(); });
      c.lineWidth = 2.4; let cur = null; win.forEach(p => { const col = p.leg < st.leg ? RTE_CSS.flown : p.leg === st.leg ? RTE_CSS.active : RTE_CSS.ahead; if (col !== cur){ if (cur){ c.lineTo(X(p.s), Yf(p.altFt)); c.stroke(); } cur = col; c.strokeStyle = col; c.beginPath(); c.moveTo(X(p.s), Yf(p.altFt)); } else c.lineTo(X(p.s), Yf(p.altFt)); }); if (cur) c.stroke();
      const ax = X(st.s), ay = Yf(st.altFt); c.fillStyle = '#ffd200'; c.strokeStyle = '#0b0f14'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax + 9, ay); c.lineTo(ax - 6, ay - 6); c.lineTo(ax - 3, ay); c.lineTo(ax - 6, ay + 6); c.closePath(); c.stroke(); c.fill();
      c.fillStyle = '#8b93a1'; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText('−10 NM', L0 + 2, h - 1); c.textAlign = 'right'; c.fillText('+10 NM', w - 6, h - 1);
    }

    // north-up inset map, 10 NM around the aircraft: airspace in chart colours, the route dashed, the track flown solid
    function drawMini(s){   // (v0.64: hidden on a tap of the readout)
      if (mini.hidden) return;
      const pfdOn = box.classList.contains('pfd'), L = F.pfdL;
      if (pfdOn && (!L || L.miniRoom < 64 || L.miniMaxW < 80)){ mini.style.visibility = 'hidden'; return; }   // v1.07: no room beside the PFD (short screens)
      mini.style.visibility = '';
      const dpr = Math.min(2, window.devicePixelRatio || 1), port = PORTRAIT();
      const w = pfdOn ? Math.round(Math.min(150, L.miniMaxW, L.miniRoom * 1.1)) : port ? Math.round(Math.min(130, box.clientWidth * .3)) : PHONE ? Math.max(100, fhudT.offsetWidth) : Math.max(150, fhudT.offsetWidth);
      const h = pfdOn ? Math.round(Math.min(w, L.miniRoom)) : port ? w : Math.round(Math.min(w, box.clientHeight * (PHONE ? .21 : .32)));   // v0.64: a third smaller on phones
      if (mini.width !== w * dpr || mini.height !== h * dpr){ mini.width = w * dpr; mini.height = h * dpr; mini.style.height = h + 'px'; mini.style.width = port || pfdOn ? w + 'px' : ''; }
      const c = mini.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const half = 10 * NM, k = Math.min(w, h) / 2 / half; F.mx = { w, h, k, cx: s.x, cz: s.z }; const X = x => w / 2 + (x - s.x) * k, Z = z => h / 2 + (z - s.z) * k;
      // v0.68 (Wayne): auto-highlight, as ForeFlight does: airspace whose floor is more than 500 ft above you or whose ceiling is more
      // than 500 ft below you is dimmed; airspace at your altitude stays bright
      const gFt = s.gnd * FT;
      asXZ.forEach(A => { if (off(A.a)) return; const col = CSS[A.kind] || '#4a8ae8';
        { const bd = RC.band(A.a, gFt), d = s.altFt > bd.hi ? s.altFt - bd.hi : s.altFt < bd.lo ? bd.lo - s.altFt : 0; c.globalAlpha = d > 500 ? .22 : 1; }
        A.rings.forEach(r => { if (!r.some(p => Math.abs(p[0] - s.x) < half * 1.6 && Math.abs(p[1] - s.z) < half * 1.6)) return;
          c.beginPath(); r.forEach((p, i) => i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1]))); c.closePath();
          c.strokeStyle = col; c.lineWidth = A.kind === 'B' || A.kind === 'C' ? 1.6 : 1.2; c.setLineDash(A.kind === 'D' ? [5, 4] : HATCHED(A.kind) ? [2, 2] : []); c.stroke(); }); });
      c.globalAlpha = 1;
      // the route in ForeFlight's leg colours: flown amber/yellow, active magenta, ahead cyan
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.setLineDash([]); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4.5; c.beginPath(); Sm.forEach((p, i) => { if (i % 3) return; i ? c.lineTo(X(p.x), Z(p.z)) : c.moveTo(X(p.x), Z(p.z)); }); c.stroke();
      c.setLineDash([]); c.globalAlpha = .7; c.lineWidth = 2.6; let kc = null, last = null;
      for (let i = 0; i < Sm.length; i += 3){ const p = Sm[i], col = p.leg < s.leg ? RTE_CSS.flown : p.leg === s.leg ? RTE_CSS.active : RTE_CSS.ahead;
        if (col !== kc){ if (kc){ c.lineTo(X(p.x), Z(p.z)); c.stroke(); } c.strokeStyle = col; kc = col; c.beginPath(); c.moveTo(last ? X(last.x) : X(p.x), last ? Z(last.z) : Z(p.z)); }
        c.lineTo(X(p.x), Z(p.z)); last = p; }
      c.stroke(); c.globalAlpha = 1;
      c.font = '600 10px "IBM Plex Mono", monospace'; c.fillStyle = '#ffd27a'; c.textBaseline = 'middle';
      path.marks.forEach(m => { const q = m.p; if (Math.abs(q[0] - s.x) > half || Math.abs(q[1] - s.z) > half) return; c.fillRect(X(q[0]) - 2, Z(q[1]) - 2, 4, 4); c.fillText(m.id, X(q[0]) + 5, Z(q[1]) - 6); });
      c.save(); c.translate(w / 2, h / 2); c.rotate(s.h);
      c.beginPath(); c.moveTo(0, -8); c.lineTo(1.6, -3); c.lineTo(8, 0); c.lineTo(8, 2); c.lineTo(1.6, 1); c.lineTo(1, 5); c.lineTo(3.5, 7); c.lineTo(3.5, 8.5); c.lineTo(-3.5, 8.5); c.lineTo(-3.5, 7); c.lineTo(-1, 5); c.lineTo(-1.6, 1); c.lineTo(-8, 2); c.lineTo(-8, 0); c.lineTo(-1.6, -3); c.closePath();
      c.fillStyle = '#ffd200'; c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = 1.2; c.stroke(); c.fill(); c.restore();
      c.fillStyle = '#9fb0c2'; c.textAlign = 'left'; c.fillText('N', 7, 15); c.beginPath(); c.moveTo(10, 2); c.lineTo(6, 9); c.lineTo(14, 9); c.closePath(); c.fill();
      c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('10 NM', w - 6, h - 4);
    }

    { let drag = null; const el = renderer.domElement;
      el.addEventListener('pointerdown', e => { if (F.on && F.cam === 'pilot' && !F.pfd){ drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
      el.addEventListener('pointermove', e => { if (!drag) return; const k = rad(camera.fov) / el.clientHeight;
        F.look.yaw = Math.max(-Math.PI, Math.min(Math.PI, F.look.yaw + (e.clientX - drag.x) * k)); F.look.pitch = Math.max(rad(-60), Math.min(rad(45), F.look.pitch + (e.clientY - drag.y) * k));
        drag = { x: e.clientX, y: e.clientY }; });
      const up = () => { drag = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
    { let t0 = null; const el = renderer.domElement;   // a tap (no drag) pauses or resumes
      el.addEventListener('pointerdown', e => { t0 = F.on ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
      el.addEventListener('pointerup', e => { if (!t0 || !F.on) return; const moved = Math.hypot(e.clientX - t0.x, e.clientY - t0.y), dt = performance.now() - t0.t; t0 = null;
        if (moved < 8 && dt < 350){ if (!F.play && F.t >= path.T) F.t = 0; F.play = !F.play; sndInit(); syncBar(); } }); }
    my.keyA = (e, up) => { if (!F.on || (e.key !== 'a' && e.key !== 'A') || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (up || e.repeat) return; F.spotManual = true; setSpot(!SPOT); };
    my.space = (e, up) => { if (!F.on || !panel.hidden || e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey) return false;
      const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range')) return false;
      e.preventDefault(); if (up || e.repeat) return true;
      if (!F.play && F.t >= path.T) F.t = 0; F.play = !F.play; sndInit(); syncBar(); return true; };
    // v0.53 (Wayne): drag the aircraft along the page's vertical profile; playback holds while dragging, then carries on
    my.seek = (sv, dragging) => { if (!F.on) return; let lo = 0, hi = Sm.length - 1; while (hi - lo > 1){ const m = (lo + hi) >> 1; if (Sm[m].s <= sv) lo = m; else hi = m; }
      F.t = Sm[lo].t; F.drag = !!dragging; F.snap = true; if (F.cam === 'chase' || F.cam === 'orbit') setCam(F.cam); };   // v0.57: a jump puts the camera back behind / around the aircraft
    // v0.55 (Wayne): pick an airspace layer on the page's profile: the aircraft moves to that point, paused, with that layer spotlighted;
    // pressing play goes back to following whatever is ahead
    my.pick = (a, sv) => { if (!panel.hidden) panel.hidden = true; if (!F.on){ flyStart(); F.play = false; }
      my.seek(sv, false); F.spotForce = a; if (SPOT){ F.play = false; F.snap = true; } else setSpot(true); syncBar(); };
    // v0.57 (Wayne): click the route line on the page's profile to move the aircraft there (opens the flight there, paused, if not flying)
    my.goto = sv => { if (!panel.hidden) panel.hidden = true; if (!F.on){ flyStart(); F.play = false; } my.seek(sv, false); syncBar(); };
    my.flyPanel = openPanel; my.flyEnd = flyEnd;
    if (my.wantFly){ my.wantFly = false; openPanel(); }
    if (my.wantPick){ const [a, sv] = my.wantPick; my.wantPick = null; my.pick(a, sv); }
    if (my.wantGoto != null){ const sv = my.wantGoto; my.wantGoto = null; my.goto(sv); }

    let raf = 0, obsTick = 0;
    const loop = (now) => { if (!my.alive) return;
      if (F.on) flyStep(now || performance.now());
      else { controls.update(); const g = Y(hAt(camera.position.x, camera.position.z)) + 30; if (camera.position.y < g) camera.position.y = g; }
      // v1.01 (Wayne): while flying, a waypoint's label shows only from 12 NM before it until 1 NM past it (they had piled up along the horizon)
      const sNow = F.on && !SPOT ? state().s : 0;
      labels.forEach(L => { L.s.visible = (!L.forAs || !L.forAs.every(off)) && (FP.labels !== false || !!L.spotFor) && (SPOT && F.on ? !!L.spotFor && spotOn.has(L.spotFor) : !L.spotFor && camera.position.distanceTo(L.s.position) < L.far * (F.on ? .35 : 1)
        && (!F.on || L.wpS == null || (L.wpS - sNow < 12 * NM && sNow - L.wpS < NM))); });
      if (obs3d) obs3d.tick(camera, now || performance.now());   // v1.14: strobes, blades, widening, distance symbols
      fitLabels();   // v1.23
      if (obs3d && FP.labels === false) obs3d.group.children.forEach(c => { if (c.isSprite && c.renderOrder === 10) c.visible = false; });   // v1.21 (Wayne): Labels off also hides the distance symbols (shared obstacles.js unchanged)
      if (obsPosts.length && !(++obsTick % 6)) obsPosts.forEach(m => { const d = camera.position.distanceTo(m.position), w = Math.max(3, Math.min(120, d * .004)); m.scale.x = m.scale.z = w; });
      if (F.on && !(obsTick % 9)) fadeAirspace(true);
      if (F.on) applyAirspace(now || performance.now(), F.sNow);
      hud.textContent = `eye ${fmt(camera.position.y / EX * FT)}' MSL`;
      { const dir = new THREE.Vector3(); camera.getWorldDirection(dir); north.style.transform = `rotate(${(-Math.atan2(dir.x, -dir.z)) * 180 / Math.PI}deg)`; }
      if (F.on && !(isFinite(camera.position.x + camera.position.y + camera.position.z) && isFinite(controls.target.x + controls.target.y + controls.target.z))){ controls.target.set(0, 0, 0); setCam(F.cam === 'spot' || F.cam === 'dir' ? 'chase' : F.cam); }   // v1.01: a camera gone NaN is put back behind the aircraft
      renderer.render(scene, camera);
      if (F.on && F.camWant && !F.xfCut){   // v1.32: Auto camera's dissolve: keep the frame just drawn, switch, let it fade out over the new view
        const src = renderer.domElement, W = src.width, H = src.height; if (xfEl.width !== W || xfEl.height !== H){ xfEl.width = W; xfEl.height = H; }
        const g = xfEl.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
        box.querySelectorAll('canvas.ggp-pfd').forEach(c => { if (!c.hidden && c.width) g.drawImage(c, 0, 0, W, H); });
        xfEl.style.opacity = '1'; const w = F.camWant; F.camWant = null; if (!SPOT) setCam(w); F.xf = { t0: now || performance.now() }; syncBar(); }
      if (F.on && F.xfCut){   // v1.10: copy the frame just drawn (3-D view + Pilot view PFD), then jump across the trim and let it dissolve
        const src = renderer.domElement, W = src.width, H = src.height; if (xfEl.width !== W || xfEl.height !== H){ xfEl.width = W; xfEl.height = H; }
        const g = xfEl.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(src, 0, 0, W, H);
        box.querySelectorAll('canvas.ggp-pfd').forEach(c => { if (!c.hidden && c.width) g.drawImage(c, 0, 0, W, H); });
        xfEl.style.opacity = '1'; F.t = F.xfCut.t1; F.snap = true; F.xfCut = null; F.xf = { t0: now || performance.now() }; }
      if (REC.on) recFrame(now || performance.now()); raf = requestAnimationFrame(loop); };
    loop();
    my.dispose = () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); try { SND.ctx && SND.ctx.close(); } catch (e){}
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); freeRenderer(renderer); };
  }

  function close(keepBig){ if (!keepBig && big3 && S) setBig3(S.box, false); if (!S) return; try { S.flyEnd && S.flyEnd(); } catch (e){}   // v0.59: a rebuild ends any flight cleanly (sound, classes, page profile)
    S.alive = false; try { S.dispose && S.dispose(); } catch(e){} S.box.innerHTML = ''; S = null; }
  function flyPanel(){ if (S && S.flyPanel) S.flyPanel(); else if (S) S.wantFly = true; }
  function seek(sv, dragging){ if (S && S.seek) S.seek(sv, dragging); }
  function pick(a, sv){ if (S && S.pick) S.pick(a, sv); else if (S) S.wantPick = [a, sv]; }
  function goto(sv){ if (S && S.goto) S.goto(sv); else if (S) S.wantGoto = sv; }
  window.Route3D = { open, close, flyPanel, seek, pick, goto, vis: () => { if (S && S.refreshVis) S.refreshVis(); } };
})();
