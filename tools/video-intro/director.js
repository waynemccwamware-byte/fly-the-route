// Director for filming Fly the Route in Wayne's Chrome while his Mac screen-records (19-Dec-2026).
// Injected with the Chrome javascript tool; window.__D. Frame: the top 16:9 band of the viewport (W × W·9/16 CSS px);
// everything below it is masked black. Slates (black + a small shot code in the corner) separate shots for the edit.
(() => {
  if (window.__D) return 'already';
  const W = () => innerWidth, H = () => Math.round(innerWidth * 9 / 16), sleep = ms => new Promise(r => setTimeout(r, ms));
  const st = document.createElement('style'); st.id = '__film'; document.head.appendChild(st);
  const css = () => { st.textContent = `
    #map3d.big{height:${H()}px !important;bottom:auto !important;top:0 !important}
    body.map-big{background:#000 !important}
    #__mask{position:fixed;left:0;right:0;top:${H()}px;bottom:0;background:#000;z-index:2147483640}
    #__slate{position:fixed;inset:0;background:#000;z-index:2147483647;color:#333;font:14px monospace;padding:10px;display:none}
    #__ptr{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483645;pointer-events:none;transition:none;
      background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 26 26'%3E%3Cpath d='M3 2 L3 21 L8 16 L11.5 24 L15 22.5 L11.5 14.8 L18.5 14.8 Z' fill='white' stroke='black' stroke-width='1.4' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat;display:none}
    .__rip{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border:3px solid #f5b43c;border-radius:50%;z-index:2147483644;pointer-events:none;animation:__rip .6s ease-out forwards}
    @keyframes __rip{to{transform:scale(3.2);opacity:0}}
    #__spot{position:fixed;z-index:2147483643;pointer-events:none;border:3px solid #f5b43c;border-radius:10px;box-shadow:0 0 0 9999px rgba(0,0,0,.45),0 0 18px rgba(245,180,60,.8);opacity:0;transition:opacity .35s, left .5s, top .5s, width .5s, height .5s}
  `; };
  css(); addEventListener('resize', css);
  const mk = (id, tag = 'div') => { let e = document.getElementById(id); if (!e){ e = document.createElement(tag); e.id = id; document.body.appendChild(e); } return e; };
  const mask = mk('__mask'), slate = mk('__slate'), ptr = mk('__ptr'), spot = mk('__spot');
  let px = W() / 2, py = H() / 2;
  const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const D = {
    sleep, H,
    slate(code){ slate.textContent = code || ''; slate.style.display = 'block'; },
    unslate(){ slate.style.display = 'none'; },
    el(q){ if (typeof q !== 'string') return q; if (q.startsWith('text:')){ const t = q.slice(5); return [...document.querySelectorAll('button,a,label,span,div,h2,h3,option,select,input')].find(e => e.offsetParent && e.textContent.trim() === t && e.children.length < 3); } return document.querySelector(q); },
    async move(x, y, ms = 700){ ptr.style.display = 'block'; const x0 = px, y0 = py, t0 = performance.now();
      while (true){ const f = Math.min(1, (performance.now() - t0) / ms), e = ease(f); px = x0 + (x - x0) * e; py = y0 + (y - y0) * e; ptr.style.transform = `translate(${px - 3}px,${py - 2}px)`; if (f >= 1) break; await new Promise(requestAnimationFrame); } },
    async to(q, ms){ const e = D.el(q); if (!e) throw new Error('no ' + q); const r = e.getBoundingClientRect(); await D.move(r.left + r.width / 2, r.top + r.height / 2, ms); return e; },
    ripple(){ const d = document.createElement('div'); d.className = '__rip'; d.style.left = px + 'px'; d.style.top = py + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 700); },
    async click(q, ms){ const e = await D.to(q, ms); await sleep(150); D.ripple(); e.click(); return e; },
    hidePtr(){ ptr.style.display = 'none'; },
    spotOn(q, pad = 8){ const e = D.el(q); const r = e.getBoundingClientRect(); Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px', opacity: 1 }); },
    spotRect(x, y, w, h){ Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', opacity: 1 }); },
    spotOff(){ spot.style.opacity = 0; },
    // the page scrolled so element q's top sits y px into the frame
    scrollTo(q, y = 40, smooth = true){ const e = D.el(q); const t = e.getBoundingClientRect().top + scrollY - y; scrollTo({ top: t, behavior: smooth ? 'smooth' : 'instant' }); },
    async typeInto(q, text, cps = 18){ const e = D.el(q); e.focus(); e.value = ''; for (const ch of text){ e.value += ch; e.dispatchEvent(new Event('input', { bubbles: true })); await sleep(1000 / cps); } },
    // flight helpers
    bar(){ return document.querySelector('#map3d .v3-bar') || document.querySelector('#map3d'); },
    fbtn(t){ return [...document.querySelectorAll('#map3d button')].find(b => b.offsetParent && b.textContent.trim() === t); },
    press(t){ const b = D.fbtn(t); if (b) b.click(); return !!b; },
    T(){ const m = (document.querySelector('#map3d .v3-ft') || {}).textContent || ''; const p = m.split('/')[1]; if (!p) return 0; return p.trim().split(' ')[0].split(':').map(Number).reduce((a, b) => a * 60 + b, 0); },
    now(){ const m = (document.querySelector('#map3d .v3-ft') || {}).textContent || ''; return (m.split('/')[0] || '0').trim().split(':').map(Number).reduce((a, b) => a * 60 + b, 0); },
    seek(sec){ const r = document.querySelector('#map3d input[type=range]'); r.value = Math.round(sec / D.T() * 1000); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); },
    playing(){ const b = document.querySelector('#map3d .pp'); return b && /❚/.test(b.textContent); },
    play(on = true){ if (D.playing() !== on){ const b = document.querySelector('#map3d .pp'); b && b.click(); } },
    async until(sec, maxMs = 120000){ const t0 = Date.now(); while (D.now() < sec && Date.now() - t0 < maxMs) await sleep(100); },
    big(on = true){ const m = document.getElementById('map3d'); if (m.classList.contains('big') !== on) document.querySelector('#map3d .v3-big').click(); dispatchEvent(new Event('resize')); },
    async sample(i){ const s = document.getElementById('sample'); s.value = String(i); s.dispatchEvent(new Event('change', { bubbles: true }));
      const L = document.getElementById('insList'); const t0 = Date.now(); while (Date.now() - t0 < 45000){ if (L && L.textContent.length > 20) break; await sleep(400); } await sleep(1200); },
  };
  window.__D = D; return 'ok';
})();
