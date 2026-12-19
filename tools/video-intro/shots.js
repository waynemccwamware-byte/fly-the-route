// Shots for the Fly the Route intro, run in Wayne's Chrome while his Mac screen-records. Needs director.js (window.__D).
// __S.run('name') starts a shot without waiting (javascript tool calls time out); __S.st is its status.
(() => {
  const D = window.__D, sleep = D.sleep; window.confirm = () => true;
  const S = { st: 'idle' };
  const pageBtn = t => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === t);
  const panelBtn = t => [...document.querySelectorAll('#map3d .v3-fp button, #map3d button')].find(b => b.offsetParent && b.textContent.trim() === t);
  const mute = () => { const s = document.querySelector('#map3d .snd'); if (s && /16\.5 8\.5/.test(s.innerHTML)) s.click(); };
  const autoSpot = on => { const b = document.querySelector('#map3d [data-autospot]'); if (b && (b.getAttribute('aria-pressed') === 'true') !== on) b.click(); };
  const cam = c => { const b = document.querySelector(`#map3d [data-cam="${c}"]`); b && b.click(); };
  const rate = r => { const b = document.querySelector(`#map3d [data-rate="${r}"]`); b && b.click(); };   // 0 = Auto
  const flying = () => document.getElementById('map3d').classList.contains('flying');
  // start a flight of the loaded route: low wing, chosen rate, no video
  async function startFly(r = 1){
    if (flying() && document.querySelector('#map3d input[type=range]')) return;
    await sleep(3000);
    let fb; for (let i = 0; i < 150; i++){ const fbs = [...document.querySelectorAll('button')].filter(b => b.offsetParent && /Fly the route/.test(b.textContent)); fb = fbs.find(b => b.closest('#map3d')) || fbs[0]; if (fb) break; await sleep(200); }
    fb.click(); for (let i = 0; i < 50 && !panelBtn('Fly'); i++) await sleep(200);
    for (const q of ['button[data-k="ac"][data-v="low"]', 'button[data-k="rec"][data-v="off"]']){ const b = document.querySelector('#map3d ' + q); b && b.click(); }
    const rb = document.querySelector(`#map3d button[data-k="rate"][data-v="${r}"]`); rb && rb.click();
    const go = panelBtn('Fly'); go && go.click();
    for (let i = 0; i < 150 && !(flying() && document.querySelector('#map3d input[type=range]')); i++) await sleep(200);
    D.big(true); mute(); autoSpot(false); await sleep(600);
  }
  async function endFly(){ const e = panelBtn('End'); e && e.click(); await sleep(800); D.big(false); }
  async function at(t, c, r, ms = 1500){ D.play(false); D.seek(t); cam(c); rate(r); await sleep(ms); }   // positioned and paused
  const shots = {
    // cold open (beats 1–3) and 3-D backgrounds for the title and beat 7
    async open(){ await D.sample(0); await startFly(4);
      await at(19 * 60 + 30, 'chase', 4); D.unslate(); D.play(true); await sleep(12000);
      D.slate('open-b'); await at(23 * 60 + 30, 'pilot', 4); D.unslate(); D.play(true); await sleep(10000);
      D.slate('open-c'); await at(26 * 60, 'orbit', 1, 2500); D.unslate(); D.play(true); await sleep(14000);
      D.slate('open-d'); await at(3 * 60 + 25, 'orbit', 1, 2500); D.unslate(); D.play(true); await sleep(14000);
      D.slate('bg'); await at(28 * 60 + 40, 'orbit', 1, 2500); D.unslate(); await sleep(15000); D.slate('end'); },
    // beats 15–18: Fly, the three views, then gotcha 1 (Camarillo, Point Mugu)
    async fly(){ await endFly(); D.scrollTo('#map3d', 0, false); await sleep(800); D.unslate();
      const fb = [...document.querySelectorAll('button')].find(b => b.offsetParent && /Fly the route/.test(b.textContent));
      await D.click(fb); await sleep(1200); await D.click(panelBtn('Low wing')); await sleep(500); await D.click(panelBtn('Fly')); await sleep(1500);
      D.big(true); mute(); autoSpot(false); D.hidePtr(); await sleep(4000);
      for (const c of ['orbit', 'pilot']){ const b = document.querySelector(`#map3d [data-cam="${c}"]`); D.spotOn(b, 4); await sleep(700); cam(c); D.spotOff(); await sleep(4500); }
      D.slate('g1'); await at(2 * 60 + 50, 'chase', 4); D.unslate(); D.play(true);
      await D.until(3 * 60 + 22); rate(1); await D.until(3 * 60 + 45); rate(4); await D.until(4 * 60 + 22); rate(1); await D.until(4 * 60 + 37); D.play(false);
      await sleep(10000); D.slate('end'); },
    // beat 19: down the coast on Auto; beats 20–22: the 5,000 ft shelf
    async shelf(){ await at(6 * 60, 'chase', 0); D.unslate(); D.play(true); await sleep(14000);
      D.slate('g2'); await at(27 * 60 + 25, 'chase', 1); D.unslate(); D.play(true); await D.until(28 * 60 + 10); D.play(false); await sleep(10000);
      D.play(true); await sleep(12000); D.slate('end'); },
    // beat 28: the landing at Catalina
    async land(){ await at(D.T() - 140, 'chase', 1); D.unslate(); D.play(true); await D.until(D.T() - 1, 200000); await sleep(4000); D.slate('end'); },
    // beats 9–11: the route pasted into Step 1, split into the three fields; runways on Auto; Show route
    async step1(){ await endFly(); scrollTo({ top: 0, behavior: 'instant' }); await sleep(300);
      for (const id of ['dep', 'route', 'arr']) document.getElementById(id).value = '';
      D.scrollTo('#dep', 330, false); await sleep(800); D.unslate(); await sleep(1500);
      const r = await D.click('#route'); await sleep(600); r.value = 'KOXR SMO VPLSR/F085 KAVX'; r.dispatchEvent(new Event('paste', { bubbles: true })); await sleep(2500);
      D.spotOn('#dep'); await sleep(1600); D.spotOn('#route'); await sleep(1600); D.spotOn('#arr'); await sleep(1800); D.spotOff(); await sleep(800);
      D.spotOn('#route'); await sleep(9000); D.spotOff(); await sleep(600);
      D.spotOn(document.getElementById('depRwy').closest('label').parentElement); await sleep(5000); D.spotOff(); await sleep(500);
      await D.click('#go'); D.hidePtr(); await sleep(6000); D.slate('end'); },
    // beat 24: the Coastal route edited in Step 1 (VNY/330/6 added), then Show route
    async cedit(){ await endFly(); await D.sample(1); scrollTo({ top: 0, behavior: 'instant' }); D.scrollTo('#dep', 330, false); await sleep(1000); D.unslate(); await sleep(1500);
      const r = await D.click('#route'); r.focus(); r.setSelectionRange(r.value.length, r.value.length); await sleep(500);
      for (const ch of ' VNY/330/6'){ r.value += ch; r.dispatchEvent(new Event('input', { bubbles: true })); await sleep(140); }
      D.spotOn('#route'); await sleep(2500); D.spotOff(); await sleep(400); await D.click('#go'); D.hidePtr(); await sleep(6000); D.slate('end'); },
    // beats 12–14: the map's chips, the profile, the inside-airspace list, obstacles
    async map(){ D.scrollTo('#step2', 10); await sleep(1500); D.unslate(); await sleep(1500);
      for (const t of ['B', 'C', 'D', 'P/R']){ const b = [...document.querySelectorAll('#map button, #map .chip, #map span')].find(e => e.offsetParent && e.textContent.trim() === t); if (!b) continue; await D.click(b, 500); await sleep(900); D.ripple(); b.click(); await sleep(700); }
      D.hidePtr(); await sleep(1500);
      D.scrollTo('.prof-wrap', 30); await sleep(1500); D.spotOn('#prof', 4); await sleep(6000); D.spotOff();
      D.scrollTo('#insList', 60); await sleep(1500); D.spotOn('#insList', 6); await sleep(5000); D.spotOff(); await sleep(500);
      const sm = document.querySelector('#obsSec summary'); await D.click(sm); D.hidePtr(); await sleep(800); D.scrollTo('#obsSec', 60); await sleep(1200); D.spotOn('#obsSec', 6); await sleep(4000); D.spotOff();
      D.scrollTo('.prof-wrap', 30); await sleep(1500); D.spotOn('#prof', 4); await sleep(4000); D.spotOff(); document.querySelector('#obsSec').open = false; D.slate('end'); },
    // beat 6: the 2-D map tilts into the 3-D view
    async tilt(){ if (!document.getElementById('map3d').hidden) document.getElementById('b3d').click(); await sleep(1500); D.scrollTo('#step2', 10, false); await sleep(800); D.unslate(); await sleep(2500);
      await D.click('#b3d'); D.hidePtr(); await sleep(9000); const rb = [...document.querySelectorAll('#map3d button')].find(b => b.textContent.trim() === 'Route'); rb && rb.click(); await sleep(7000); D.slate('end'); },
    // beat 27: the plan-on-the-ground notice
    async limits(){ await endFly(); scrollTo({ top: 0, behavior: 'instant' }); await sleep(500); D.unslate(); await sleep(1500); D.spotOn('.web-note', 6); await sleep(7000); D.spotOff(); await sleep(1000); D.slate('end'); },
    // beats 23–24: the Coastal route, its gotcha, the edit and the re-fly
    async coastal(){ await D.sample(1); await startFly(4);
      await at(24 * 60 + 50, 'chase', 4); D.unslate(); D.play(true);
      await D.until(25 * 60 + 8); rate(1); await D.until(25 * 60 + 20); rate(4); await D.until(26 * 60 + 2); rate(1); await D.until(26 * 60 + 11); D.play(false); await sleep(8000);
      D.slate('coastal-edit'); await endFly(); D.scrollTo('#step1', 10, false); await sleep(800); D.unslate(); await sleep(1000);
      const r = await D.click('#route'); r.setSelectionRange(r.value.length, r.value.length); await sleep(400);
      for (const ch of ' VNY/330/6'){ r.value += ch; r.dispatchEvent(new Event('input', { bubbles: true })); await sleep(110); }
      await sleep(1200); await D.click('#go'); D.hidePtr(); await sleep(5000);
      D.slate('coastal-refly'); await startFly(4); await at(24 * 60 + 50, 'chase', 4); D.unslate(); D.play(true);
      await D.until(26 * 60 + 40); D.play(false); await sleep(4000); D.slate('end'); },
    // beat 25: the Trona Gap
    async trona(){ await endFly(); await D.sample(2); D.scrollTo('#step2', 10, false); await sleep(600);
      const b3 = document.getElementById('b3d'); if (!document.querySelector('#map3d canvas') || document.getElementById('map3d').hidden) b3.click(); await sleep(9000);
      const rb = [...document.querySelectorAll('#map3d button')].find(b => b.textContent.trim() === 'Route'); rb && rb.click(); await sleep(3000); D.unslate(); await sleep(8000);
      D.slate('trona-prof'); D.scrollTo('.prof-wrap', 30, false); await sleep(800); D.unslate(); await sleep(6000);
      D.slate('trona-fly'); D.scrollTo('#step2', 10, false); await startFly(4); await at(40 * 60, 'chase', 4); D.unslate(); D.play(true);
      await D.until(41 * 60 + 40); rate(1); await D.until(42 * 60); D.play(false); await sleep(6000); D.slate('end'); },
    // beat 26: the Hudson River
    async hudson(){ await endFly(); await D.sample(3); await startFly(1); await at(9 * 60 + 30, 'chase', 1, 4000); D.unslate(); D.play(true); await sleep(20000);
      rate(4); await D.until(11 * 60 + 45); rate(1); await D.until(12 * 60 + 8); D.play(false); await sleep(6000);
      D.slate('hudson-obs'); await endFly(); const o = document.querySelector('#obsSec'); o.open = true; D.scrollTo('.prof-wrap', 30, false); await sleep(1500); D.unslate(); await sleep(1000);
      D.spotOn('#prof', 4); await sleep(5000); D.spotOff(); D.scrollTo('#obsSec', 60); await sleep(1500); D.spotOn('#obsSec', 6); await sleep(5000); D.spotOff(); await sleep(800); o.open = false; D.slate('end'); },
  };
  S.run = name => { S.st = 'running ' + name; D.slate(name); shots[name]().then(() => S.st = 'done ' + name, e => S.st = 'error ' + name + ': ' + e.message); return S.st; };
  S.shots = shots; S.startFly = startFly; S.endFly = endFly; S.at = at;
  window.__S = S; return 'ok';
})();
