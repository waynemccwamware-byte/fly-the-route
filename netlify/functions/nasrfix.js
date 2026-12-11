// netlify/functions/nasrfix.js  (Fly the Route v0.94, 11-Dec-2026, Wayne)
//
// Named points the FAA's ADDS feature services don't carry, VFR waypoints above all (VPLSR, VPSMO …: the five-letter
// "VP…" points charted on TACs and sectionals), from the FAA's 28-day NASR subscription, FIX CSV group (FIX_BASE).
//
//   ?ids=VPLSR,VPSMO        -> { cycle, fixes: [ { id, lat, lon, use, state, country } ] }   (cached a day at the CDN)
//   ?action=inspect&id=X    -> the FIX_BASE header and the raw rows for that id (to check columns against real data)
//   ?action=meta            -> the stored table's cycle and size
//
// Same approach as Clearance Delivery's nasr-freq.js (App Conventions; topics/faa-nasr-data): the current cycle from the
// NASR_Subscription page (fallback: 28-day arithmetic from 2026-10-01), the group zip from nfdc.faa.gov, read with Node's
// own zlib (no npm), and the built table kept in Netlify Blobs (edge protocol) for the cycle, so the FAA zip is downloaded
// once a cycle, not per request. Column names are looked up by header with fallbacks, so a renamed column fails soft.

const zlib = require('zlib');

const STORE_NAME = 'fly-the-route-nasr';
const SUB_PAGE = 'https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/NASR_Subscription/';
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const UA = { 'user-agent': 'Mozilla/5.0 (GeezerGeek Pilot Fly the Route)' };

/* ---------- Netlify Blobs (edge protocol, as in Weather's hit-counter.js) ---------- */
function getBlobsAuth(event) {
  if (!event || !event.blobs || !event.headers) return {};
  try {
    const data = JSON.parse(Buffer.from(event.blobs, 'base64').toString('utf8'));
    return { siteID: event.headers['x-nf-site-id'], token: data.token, edgeURL: data.url };
  } catch (err) { return {}; }
}
async function blobsRequest(method, { siteID, token, edgeURL }, key, body) {
  const url = new URL(`/${siteID}/${STORE_NAME}/${key}`, edgeURL).toString();
  const res = await fetch(url, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'text/plain' } : {}) }, body });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Blobs ${method.toUpperCase()} failed (HTTP ${res.status})`);
  return method === 'get' ? res.text() : null;
}

/* ---------- which cycle is current ---------- */
const ymd = d => d.toISOString().slice(0, 10);
async function currentCycle(now) {
  const today = ymd(now);
  try {
    const res = await fetch(SUB_PAGE, { headers: UA });
    if (res.ok) {
      const html = await res.text();
      const dates = [...new Set([...html.matchAll(/NASR_Subscription\/(\d{4}-\d{2}-\d{2})/g)].map(m => m[1]))].sort();
      const cur = dates.filter(d => d <= today).pop();
      if (cur) return { eff: cur, from: 'page' };
    }
  } catch (e) { /* arithmetic below */ }
  const base = Date.UTC(2026, 9, 1), day = 86400000;
  const n = Math.floor((now.getTime() - base) / (28 * day));
  return { eff: ymd(new Date(base + n * 28 * day)), from: 'arithmetic' };
}
function groupUrl(eff, group) {
  const [y, m, d] = eff.split('-');
  return `https://nfdc.faa.gov/webContent/28DaySub/extra/${d}_${MON[+m - 1]}_${y}_${group}_CSV.zip`;
}

/* ---------- zip: one entry, deflate or stored ---------- */
function unzipEntry(buf, test) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a zip file');
  let p = buf.readUInt32LE(eocd + 16);
  const n = buf.readUInt16LE(eocd + 10), names = [];
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Bad zip directory');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl); names.push(name);
    if (test(name)) {
      const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28);
      const data = buf.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize);
      return { name, text: (method === 0 ? data : zlib.inflateRawSync(data)).toString('latin1') };
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('No FIX_BASE CSV in zip (found: ' + names.join(', ') + ')');
}
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
async function fixRows(eff) {
  const url = groupUrl(eff, 'FIX');
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`FAA download failed (HTTP ${res.status}) for ${url}`);
  const { name, text } = unzipEntry(Buffer.from(await res.arrayBuffer()), n => /(^|\/)FIX_BASE\.csv$/i.test(n));
  return { url, name, rows: parseCSV(text) };
}
// FIX_BASE → { id: [lat, lon, use, state, country] }
function buildTable(rows) {
  const H = rows[0].map(h => h.trim().toUpperCase());
  const col = (...names) => { for (const n of names) { const i = H.indexOf(n); if (i >= 0) return i; } return -1; };
  const C = { id: col('FIX_ID'), lat: col('LAT_DECIMAL'), lon: col('LONG_DECIMAL', 'LON_DECIMAL'), use: col('FIX_USE_CODE'), st: col('STATE_CODE'), ctry: col('COUNTRY_CODE') };
  if (C.id < 0 || C.lat < 0 || C.lon < 0) throw new Error('FIX_BASE columns not found; header: ' + H.join(','));
  const t = {}, g = (r, i) => (i >= 0 ? (r[i] || '').trim() : '');
  for (let k = 1; k < rows.length; k++) {
    const r = rows[k]; const id = g(r, C.id).toUpperCase(); if (!id) continue;
    const lat = +g(r, C.lat), lon = +g(r, C.lon); if (!isFinite(lat) || !isFinite(lon) || (!lat && !lon)) continue;
    const e = [Math.round(lat * 1e6) / 1e6, Math.round(lon * 1e6) / 1e6, g(r, C.use), g(r, C.st), g(r, C.ctry)];
    (t[id] = t[id] || []).push(e);   // an identifier can repeat in other countries / regions
  }
  return { t, columns: H };
}
async function table(auth, haveBlobs) {
  const cyc = await currentCycle(new Date());
  const key = 'fix-' + cyc.eff;
  if (haveBlobs) { try { const s = await blobsRequest('get', auth, key); if (s) return JSON.parse(s); } catch (e) { /* rebuild */ } }
  const { url, name, rows } = await fixRows(cyc.eff);
  const { t, columns } = buildTable(rows);
  const until = ymd(new Date(Date.parse(cyc.eff + 'T00:00:00Z') + 28 * 86400000));
  const tab = { meta: { effective: cyc.eff, until, cycleFrom: cyc.from, source: url, file: name, fixes: Object.keys(t).length, columns }, t };
  if (haveBlobs) { try { await blobsRequest('put', auth, key, JSON.stringify(tab)); } catch (e) { /* serve anyway */ } }
  return tab;
}

exports.handler = async (event) => {
  const q = (event && event.queryStringParameters) || {};
  const H = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  const reply = (code, obj, cache) => ({ statusCode: code, headers: { ...H, 'Cache-Control': cache || 'no-store' }, body: JSON.stringify(obj) });
  try {
    const auth = getBlobsAuth(event), haveBlobs = !!(auth.siteID && auth.token && auth.edgeURL);
    if (q.action === 'inspect') {
      const cyc = await currentCycle(new Date());
      const { name, rows } = await fixRows(cyc.eff), id = String(q.id || '').toUpperCase();
      const hits = rows.slice(1).filter(r => (r[rows[0].findIndex(h => h.trim().toUpperCase() === 'FIX_ID')] || '').trim().toUpperCase() === id).slice(0, 10);
      return reply(200, { cycle: cyc, file: name, rowCount: rows.length - 1, header: rows[0], rows: hits });
    }
    const tab = await table(auth, haveBlobs);
    if (q.action === 'meta') return reply(200, { meta: tab.meta, stored: haveBlobs });
    const ids = String(q.ids || '').toUpperCase().split(',').map(s => s.replace(/[^A-Z0-9]/g, '')).filter(Boolean).slice(0, 40);
    if (!ids.length) return reply(400, { error: 'Give ids' });
    const fixes = [];
    ids.forEach(id => (tab.t[id] || []).forEach(([lat, lon, use, state, country]) => fixes.push({ id, lat, lon, use, state, country })));
    return reply(200, { cycle: { effective: tab.meta.effective, until: tab.meta.until }, fixes }, 'public, max-age=3600, s-maxage=86400');
  } catch (err) {
    return reply(502, { error: err.message });
  }
};
