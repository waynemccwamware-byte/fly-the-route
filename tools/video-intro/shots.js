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
    if (!document.querySelector('#map3d canvas')){ pageBtn('3-D map') && pageBtn('3-D map').click(); }
    const fb = [...document.querySelectorAll('button')].find(b => b.offsetParent && /Fly the route/.test(b.textContent));
    fb.click(); await sleep(1200);
    for (const q of ['button[data-k="ac"][data-v="low"]', 'button[data-k="rec"][data-v="off"]']){ const b = document.querySelector('#map3d ' + q); b && b.click(); }
    const rb = document.querySelector(`#map3d button[data-k="rate"][data-v="${r}"]`); rb && rb.click();
    const go = panelBtn('Fly'); go && go.click();
    for (let i = 0; i < 100 && !flying(); i++) await sleep(200);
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
  };
  S.run = name => { S.st = 'running ' + name; D.slate(name); shots[name]().then(() => S.st = 'done ' + name, e => S.st = 'error ' + name + ': ' + e.message); return S.st; };
  S.shots = shots; S.startFly = startFly; S.endFly = endFly; S.at = at;
  window.__S = S; return 'ok';
})();
