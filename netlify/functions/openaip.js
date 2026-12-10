// Fly the Route — v0.78 (10-Dec-2026, Wayne): openAIP's daily export files for Canada, cut down to what the app asks for.
// Source: openAIP (https://www.openaip.net), data under CC BY-NC 4.0; files rebuilt daily at
// https://storage.openaip.net/openaip-system-exports/<country>_<type>.geojson (anonymous HTTPS, no key).
// No npm packages (App Conventions §1). Each warm instance keeps a file for up to 6 hours.
//
// GET /.netlify/functions/openaip?f=ca_asp&w=..&s=..&e=..&n=..   features whose extent touches that box
// GET /.netlify/functions/openaip?f=ca_apt&ids=CYYC,CYVR          airports by ICAO code (ca_nav: navaids by identifier)

const BASE = 'https://storage.openaip.net/openaip-system-exports/';
const OK = new Set(['ca_asp', 'ca_apt', 'ca_nav']);
const KEEP_MS = 6 * 3600 * 1000;
const cache = {};   // file → { at, updated, features }

async function load(f){
  const c = cache[f]; if (c && Date.now() - c.at < KEEP_MS) return c;
  const res = await fetch(BASE + f + '.geojson');
  if (!res.ok) throw new Error('openAIP ' + f + ' answered ' + res.status);
  const j = await res.json();
  const features = (j.features || []).map(ft => { ft._bb = extent(ft.geometry); return ft; });
  return cache[f] = { at: Date.now(), updated: res.headers.get('last-modified') || '', features };
}
function extent(g){
  let w = 180, e = -180, s = 90, n = -90; if (!g) return null;
  const walk = a => { if (typeof a[0] === 'number'){ w = Math.min(w, a[0]); e = Math.max(e, a[0]); s = Math.min(s, a[1]); n = Math.max(n, a[1]); } else a.forEach(walk); };
  walk(g.coordinates); return [w, s, e, n];
}

exports.handler = async (event) => {
  const q = (event && event.queryStringParameters) || {};
  const f = q.f;
  const bad = msg => ({ statusCode: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: msg });
  if (!OK.has(f)) return bad('Unknown file');
  try {
    const d = await load(f);
    let out;
    if (q.ids){
      const ids = new Set(String(q.ids).toUpperCase().split(',').filter(Boolean).slice(0, 50));
      out = d.features.filter(ft => { const p = ft.properties || {}; return ids.has(String(p.icaoCode || '').toUpperCase()) || ids.has(String(p.identifier || '').toUpperCase()); });
    } else {
      const w = +q.w, s = +q.s, e = +q.e, n = +q.n;
      if (![w, s, e, n].every(Number.isFinite)) return bad('Give w, s, e, n or ids');
      out = d.features.filter(ft => ft._bb && !(ft._bb[2] < w || ft._bb[0] > e || ft._bb[3] < s || ft._bb[1] > n));
    }
    const body = JSON.stringify({ type: 'FeatureCollection', updated: d.updated, features: out.map(ft => ({ type: 'Feature', geometry: ft.geometry, properties: ft.properties })) });
    return { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=21600' }, body };
  } catch (e) {
    return { statusCode: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, body: 'openAIP unavailable: ' + e.message };
  }
};
