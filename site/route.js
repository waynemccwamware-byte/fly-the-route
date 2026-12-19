/* Fly the Route — core: route parsing, FAA ADDS lookups, airspace normalizing, terrain, the flown path and the profile.
   v0.1 (10-Dec-2026, prototype). Exposes window.RC. Advisory only: a picture for planning, not for navigation.
   Data: FAA ADDS open data (services6.arcgis.com/ssFJjBXIUyZDrSYZ, FAA AIS): US_Airport, NAVAIDSystem, DesignatedPoints,
   Runways, Class_Airspace (B, C, D), Special_Use_Airspace (P and R, the regulatory SUA, 14 CFR Part 73; v0.88: also MOAs, Warning and Alert areas).
   Terrain: AWS Terrain Tiles via netlify/functions/terrain.js (same as Mexican Airstrips). */
(function(){
  const NM = 1852, FT = 3.28084, R = 6371008.8, KT = 0.514444, G0 = 9.80665;
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const ADDS = 'https://services6.arcgis.com/ssFJjBXIUyZDrSYZ/arcgis/rest/services/';

  // ---------- projection: local east / south meters around a center C ([lat, lon]) ----------
  function proj(C){ const cosC = Math.cos(rad(C[0]));
    return { C, toXZ: p => [rad(p[1] - C[1]) * R * cosC, -rad(p[0] - C[0]) * R], toLL: (x, z) => [C[0] - deg(z / R), C[1] + deg(x / (R * cosC))] }; }
  const distM = (a, b) => { const dl = rad(b[0] - a[0]), dn = rad(b[1] - a[1]), s = Math.sin(dl / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
  const brg = (a, b) => { const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
    return (deg(Math.atan2(y, x)) + 360) % 360; };
  const angDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };

  // ---------- FAA ADDS queries (direct; the Netlify pass-through if the browser is refused) ----------
  // v1.04 (Wayne: "locking up and won't Show Route"): a request that never answers used to hang the lookup for good; each now gives
  // up after a while (and is tried again like any other failure)
  const tfetch = (url, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    return fetch(url, { signal: c.signal }).finally(() => clearTimeout(t)); };
  // v1.20 (14-Dec-2026, Wayne: the FAA's "Too many requests" twice in ten minutes; redesign per the two-patch rule):
  //  1. every query goes through the app's own pass-through (netlify/functions/adds.js), whose answers Netlify's CDN keeps for a day
  //     for everyone, so repeats don't reach the FAA; straight to the FAA only if the pass-through itself fails (not when the FAA is busy);
  //  2. answers are kept for this page, so a reload of the same route doesn't go out at all;
  //  3. at most 2 queries out at a time, and a busy FAA is retried 5 times, spaced out (about 30 s in all, honouring Retry-After),
  //     with "FAA data busy, retrying (2 of 5)…" in the status line (RC.onBusy) in place of failing.
  const ADDS_MEM = new Map(), ADDS_TRIES = 5, ADDS_WAIT = [0, 2000, 4000, 8000, 14000];
  let addsOut = 0; const addsQ = [];
  const addsSlot = () => new Promise(ok => { if (addsOut < 2){ addsOut++; ok(); } else addsQ.push(ok); });
  const addsFree = () => { const n = addsQ.shift(); if (n) n(); else addsOut--; };
  const busyMsg = /too many|rate|throttl|exceed|busy|try again/i;
  async function addsNet(svc, qs){
    let last = null, wait = 0;
    for (let k = 0; k < ADDS_TRIES; k++){
      if (k){ try { window.RC.onBusy && window.RC.onBusy(k + 1, ADDS_TRIES); } catch (e){} await new Promise(ok => setTimeout(ok, Math.max(wait, ADDS_WAIT[k]) + Math.random() * 800)); }
      wait = 0; await addsSlot();
      try {
        let r; try { r = await tfetch('/.netlify/functions/adds?svc=' + svc + '&' + qs, 25000); }
        catch (e){ r = null; }
        if (!r || (r.status >= 500 && r.status !== 503 && r.status !== 504)) r = await tfetch(ADDS + svc + '/FeatureServer/0/query?' + qs, 20000);   // the pass-through itself failed
        if (r.status === 429 || r.status === 503){ wait = (+r.headers.get('Retry-After') || 0) * 1000; last = new Error('FAA data (' + svc + '): too many requests'); continue; }
        if (!r.ok){ last = new Error('FAA data (' + svc + ') answered ' + r.status); continue; }
        const j = await r.json(); if (!j.error) return j;
        last = new Error('FAA data (' + svc + '): ' + (j.error.message || 'error')); if (!busyMsg.test(j.error.message || '') && k >= 1) break;
      } catch (e){ last = e && e.name === 'AbortError' ? new Error('FAA data (' + svc + ') did not answer in time') : e; }
      finally { addsFree(); }
    }
    throw last;
  }
  function adds(svc, params){
    const qs = new URLSearchParams(Object.assign({ f: 'geojson', outSR: '4326' }, params)).toString(), key = svc + '?' + qs;
    if (ADDS_MEM.has(key)) return ADDS_MEM.get(key);
    const p = addsNet(svc, qs); ADDS_MEM.set(key, p); p.catch(() => ADDS_MEM.delete(key));
    if (ADDS_MEM.size > 150) ADDS_MEM.delete(ADDS_MEM.keys().next().value);
    return p;
  }
  // every page of a query (ADDS returns up to 2,000 features at a time)
  async function addsAll(svc, params){
    const out = []; let off = 0;
    for (let i = 0; i < 10; i++){
      const j = await adds(svc, Object.assign({ resultOffset: off, resultRecordCount: 2000 }, params));
      const f = j.features || []; out.push(...f); off += f.length;
      const more = j.exceededTransferLimit || (j.properties && j.properties.exceededTransferLimit);
      if (!more || !f.length) break;
    }
    return out;
  }
  const sqlList = a => a.map(s => "'" + String(s).replace(/'/g, "''") + "'").join(',');
  const env = b => ({ geometry: [b.w, b.s, b.e, b.n].join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' });

  // ---------- v0.78 (Wayne): Canada from openAIP's daily files (community data, CC BY-NC 4.0), through the app's own function ----------
  async function oaip(params){
    const r = await tfetch('/.netlify/functions/openaip?' + new URLSearchParams(params).toString(), 25000);
    if (!r.ok) throw new Error('openAIP data answered ' + r.status);
    return r.json();
  }
  const M2FT = 3.28084;
  const touchesCanada = b => b.n > 41.6 && b.s < 84 && b.e > -141.1 && b.w < -52;
  const oaipApt = f => { const p = f.properties, el = p.elevation || {};
    return { kind: 'apt', p: [f.geometry.coordinates[1], f.geometry.coordinates[0]], name: p.name, elevFt: Math.round((+el.value || 0) * (el.unit === 1 ? 1 : M2FT)),
      gid: 'oaip-' + p._id, icao: p.icaoCode, oaip: p.runways || [], country: p.country || 'CA', src: 'openAIP' }; };
  // v1.12 (Wayne): OurAirports (netlify/functions/ourairports.js) for airports the FAA and openAIP data don't have:
  // private US airstrips (0CA3) and Mexican airports (MMLT). US, Canada and Mexico only, the area the app has airspace for.
  const OA_CTRY = { US: 'UNITED STATES', CA: 'CANADA', MX: 'MEXICO' };
  async function oa(params){
    const r = await tfetch('/.netlify/functions/ourairports?' + new URLSearchParams(Object.assign({ v: 2 }, params)).toString(), 25000);
    if (!r.ok) throw new Error('OurAirports answered ' + r.status);
    return r.json();
  }
  const oaApt = d => { const a = d.airport;
    return { kind: 'apt', p: [a.lat, a.lon], name: a.name, elevFt: Math.round(a.elev_ft || 0), gid: 'oa-' + a.ident, icao: a.icao || a.gps || a.local || a.ident,
      oaRw: d.runways || [], country: a.country, src: 'OurAirports' }; };
  async function oaById(id){ try { const d = await oa({ id }); return d && d.found && OA_CTRY[d.airport.country] ? d : null; } catch (e){ return null; } }
  // OurAirports runways: both ends where it gives them; otherwise through the reference point on the listed heading (approximate)
  function oaRunways(a){
    const P = proj(a.p), out = [];
    (a.oaRw || []).filter(r => !r.closed && !/^H/i.test(r.le || '')).forEach(r => {
      let A, B, approx = false;
      if (r.le_lat != null && r.he_lat != null){ A = [r.le_lat, r.le_lon]; B = [r.he_lat, r.he_lon]; }
      else { const len = (r.len_ft || 2500) / M2FT, h0 = r.le_hdg != null ? r.le_hdg : (parseInt(r.le, 10) || 0) * 10; if (!(len > 0)) return;
        const h = rad(h0), ux = Math.sin(h), uz = -Math.cos(h); A = P.toLL(-ux * len / 2, -uz * len / 2); B = P.toLL(ux * len / 2, uz * len / 2); approx = true; }
      out.push({ A, B, idA: r.le, idB: r.he, lenFt: r.len_ft || distM(A, B) * M2FT, widthFt: r.wid_ft || 60, des: r.le + '/' + r.he, surf: r.surface, approx, elevA: r.le_elev_ft != null ? r.le_elev_ft / M2FT : null, elevB: r.he_elev_ft != null ? r.he_elev_ft / M2FT : null });   // v1.30: published end elevations (m) pin the 3-D runway profile (shared ground.js)
    });
    return out.sort((x, y) => y.lenFt - x.lenFt);
  }
  // openAIP lists each runway direction with its true heading and length but not where its ends are: placed through the airport's
  // reference point along that heading (parallels side by side), so they are approximate
  function oaipRunways(a){
    const P = proj(a.p), list = (a.oaip || []).filter(r => r && r.designator && !/^H/i.test(r.designator) && Number.isFinite(+r.trueHeading)), used = new Set(), out = [];
    const num = d => parseInt(d, 10), side = d => (String(d).match(/[LCR]$/i) || [''])[0].toUpperCase();
    list.forEach((r, i) => { if (used.has(i)) return; used.add(i);
      const j = list.findIndex((q, k) => !used.has(k) && ((num(q.designator) + 18 - 1) % 36 + 1 === num(r.designator) || (num(r.designator) + 18 - 1) % 36 + 1 === num(q.designator)) && side(q.designator) === ({ L: 'R', R: 'L', C: 'C', '': '' })[side(r.designator)]);
      if (j >= 0) used.add(j);
      const dim = r.dimension || {}, len = (+((dim.length || {}).value) || 1500) * ((dim.length || {}).unit === 1 ? 1 / M2FT : 1), wid = (+((dim.width || {}).value) || 30) * ((dim.width || {}).unit === 1 ? 1 / M2FT : 1);
      const h = rad(+r.trueHeading), ux = Math.sin(h), uz = -Math.cos(h), off = ({ L: -1, R: 1 })[side(r.designator)] || 0, ox = -uz * off * 200, oz = ux * off * 200;
      const A = P.toLL(-ux * len / 2 + ox, -uz * len / 2 + oz), B = P.toLL(ux * len / 2 + ox, uz * len / 2 + oz);
      out.push({ A, B, idA: r.designator, idB: j >= 0 ? list[j].designator : '', lenFt: len * M2FT, widthFt: wid * M2FT, des: r.designator + (j >= 0 ? '/' + list[j].designator : ''), approx: true });
    });
    return out.sort((x, y) => y.lenFt - x.lenFt);
  }
  // which country an FAA airspace record belongs to: US records carry a state; the FAA also keeps some Canadian and Mexican airspace near the border
  const faaCountry = p => p.STATE ? 'US' : /^MM/.test(p.IDENT || '') ? 'MX' : /^C[YZ]/.test(p.IDENT || '') ? 'CA' : 'US';

  // ---------- route text ----------
  // "KSBA HENER/F055 VNY SMO SLI KSNA": a token "FIX/Fnnn" (or /Annn) = from that fix, climb or descend to nnn × 100 ft.
  function latLonTok(t){
    const ALT = '(?:\\/(?:[NK]\\d{4})?([FA])(\\d{3}))?$';
    let lat, lon, alt, raw;
    // v1.15 (Wayne): degrees-minutes-seconds as ForeFlight writes them, 40°41'22"N/74°01'56"W (also 40°41.37'N/074°01.93'W,
    // N40°41'22"/W74°01'56", typed curly quotes or ′ ″, º or ˚ for the degree sign); /F085 may follow
    const D = t.replace(/[º˚]/g, '°').replace(/[’‘′]/g, "'").replace(/[”“″]|''/g, '"');
    const H = '([NSEW])?(\\d{1,3})°(?:(\\d{1,2}(?:\\.\\d+)?)\')?(?:(\\d{1,2}(?:\\.\\d+)?)")?([NSEW])?';
    const dm = D.includes('°') && D.match(new RegExp('^' + H + '\\/?' + H + '(?:\\/(?:[NK]\\d{4})?([FA])(\\d{3}))?$'));
    if (dm){
      const half = (h1, d, mi, s, h2, ns) => { const h = h1 || h2; if (!h || (h1 && h2) || (ns ? !/[NS]/.test(h) : !/[EW]/.test(h)) || +(mi || 0) >= 60 || +(s || 0) >= 60) return NaN;
        return (+d + (+mi || 0) / 60 + (+s || 0) / 3600) * (/[SW]/.test(h) ? -1 : 1); };
      lat = half(dm[1], dm[2], dm[3], dm[4], dm[5], true); lon = half(dm[6], dm[7], dm[8], dm[9], dm[10], false);
      if (!isFinite(lat) || !isFinite(lon)) return null;
      alt = dm[12]; raw = D.replace(/\/(?:[NK]\d{4})?[FA]\d{3}$/, '');
      const short = Math.abs(lat).toFixed(2) + (lat < 0 ? 'S' : 'N') + ' ' + Math.abs(lon).toFixed(2) + (lon < 0 ? 'W' : 'E');
      return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { id: raw, label: raw, ll: [lat, lon], short, altFt: alt ? +alt * 100 : null } : null;
    }
    let m = t.match(new RegExp('^([+-]?\\d{1,2}(?:\\.\\d+)?)\\/([+-]?\\d{1,3}(?:\\.\\d+)?)' + ALT));
    if (m && (m[1].includes('.') || m[2].includes('.') || m[2].replace(/^[+-]/, '').length === 3)){ lat = +m[1]; lon = +m[2]; alt = m[4]; raw = m[1] + '/' + m[2]; }
    else {
      m = t.match(new RegExp('^(\\d{2})(\\d{2})?(\\d{2})?([NS])(\\d{3})(\\d{2})?(\\d{2})?([EW])' + ALT));
      if (!m || !!m[2] !== !!m[6] || !!m[3] !== !!m[7]) return null;
      lat = (+m[1] + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600) * (m[4] === 'S' ? -1 : 1);
      lon = (+m[5] + (+m[6] || 0) / 60 + (+m[7] || 0) / 3600) * (m[8] === 'W' ? -1 : 1); alt = m[10]; raw = t.replace(/\/.*$/, '');
    }
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
    const short = Math.abs(lat).toFixed(2) + (lat < 0 ? 'S' : 'N') + ' ' + Math.abs(lon).toFixed(2) + (lon < 0 ? 'W' : 'E');
    return { id: raw, label: raw, ll: [lat, lon], short, altFt: alt ? +alt * 100 : null };
  }
  function parseRoute(text){
    const toks = String(text || '').toUpperCase().replace(/[,;]+/g, ' ').split(/\s+/).filter(Boolean).filter(t => t !== 'DCT' && t !== 'DIRECT');
    return toks.map(t => {
      // v0.97 (Wayne): fix/radial/distance, as SMO/120/15 or ForeFlight's SMO120015 (magnetic radial, NM), with /F085 after it too
      const fr = t.match(/^([A-Z][A-Z0-9]{1,4})\/(\d{3})\/(\d{1,3})(?:\/(?:[NK]\d{4})?([FA])(\d{3}))?$/) || t.match(/^([A-Z]{2,5})(\d{3})(\d{3})(?:\/(?:[NK]\d{4})?([FA])(\d{3}))?$/);
      if (fr && +fr[2] <= 360 && +fr[3] > 0) return { id: fr[1], frd: { rad: +fr[2] % 360, nm: +fr[3] }, label: fr[1] + '/' + fr[2] + '/' + (+fr[3]), altFt: fr[5] ? +fr[5] * 100 : null };
      // v1.01 (Wayne): latitude/longitude points: decimal degrees as ForeFlight writes them (35.166305/-118.033902, south and west
      // negative) or the ICAO forms 3510N11802W / 351000N1180200W / 35N118W; /F085 may follow either
      const ll = latLonTok(t); if (ll) return ll;
      const m = t.match(/^([A-Z0-9]{2,5})(?:\/(?:[NK]\d{4})?([FA])(\d{3}))?$/);
      if (!m) return { bad: t, id: t };
      return { id: m[1], altFt: m[3] ? +m[3] * 100 : null }; });
  }

  // resolve every identifier: first and last as airports; in between NAVAIDs, then designated points, then airports,
  // and where an identifier has several matches, the one nearest the previous point
  // the point at distance d (m) on true bearing brgT (deg) from p [lat, lon] (spherical earth)
  function destPt(p, brgT, d){
    const R = 6371008.8, d2 = d / R, th = rad(brgT), f1 = rad(p[0]), l1 = rad(p[1]);
    const f2 = Math.asin(Math.sin(f1) * Math.cos(d2) + Math.cos(f1) * Math.sin(d2) * Math.cos(th));
    const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d2) * Math.cos(f1), Math.cos(d2) - Math.sin(f1) * Math.sin(f2));
    return [deg(f2), ((deg(l2) + 540) % 360) - 180];
  }
  async function resolve(toksAll){
    // v0.77 (Wayne): airways as ForeFlight writes them, "VNY V186 PDZ": a token like V186 / T278 / J65 / Q120 between two points is
    // flown along that airway (FAA ADDS ATS_Route), adding the airway's points in between
    const AWY = /^[VTJQ]\d{1,4}$/;
    toksAll.forEach((t, i) => { t.awy = !t.bad && !t.altFt && i > 0 && i < toksAll.length - 1 && AWY.test(t.id); });
    const toks = toksAll.filter(t => !t.awy);
    const ids = [...new Set(toks.filter(t => !t.ll).map(t => t.id))], icao = ids.filter(i => i.length === 4), lid = ids.map(i => i.length === 4 && i[0] === 'K' ? i.slice(1) : i);
    const [apt, nav, fix] = await Promise.all([
      addsAll('US_Airport', { where: `ICAO_ID IN (${sqlList(icao.length ? icao : ['-'])}) OR IDENT IN (${sqlList(lid)})`, outFields: 'GLOBAL_ID,IDENT,ICAO_ID,NAME,ELEVATION,SERVCITY,STATE' }),
      addsAll('NAVAIDSystem', { where: `IDENT IN (${sqlList(ids)})`, outFields: 'IDENT,NAME_TXT,CLASS_TXT,STATUS,STATE' }),
      addsAll('DesignatedPoints', { where: `IDENT IN (${sqlList(ids.filter(i => i.length === 5).length ? ids.filter(i => i.length === 5) : ['-'])})`, outFields: 'IDENT,TYPE_CODE,STATE,MAGVAR' }),
    ]);
    const ll = f => [f.geometry.coordinates[1], f.geometry.coordinates[0]];
    // v0.78: identifiers the FAA data doesn't have, looked up in openAIP's Canada airports and navaids
    const has = id => apt.some(f => f.properties.ICAO_ID === id || f.properties.IDENT === id) || nav.some(f => f.properties.IDENT === id) || fix.some(f => f.properties.IDENT === id);
    const miss = ids.filter(i => !has(i));
    let oApt = [], oNav = [], nFix = [];
    // v0.94 (Wayne): VFR waypoints (VPLSR …) and any other fix ADDS lacks, from the FAA's NASR FIX data (netlify/functions/nasrfix.js)
    const nasr = miss.filter(i => /^[A-Z0-9]{3,5}$/.test(i)).length
      ? tfetch('/.netlify/functions/nasrfix?ids=' + encodeURIComponent(miss.join(','))).then(r => r.ok ? r.json() : { fixes: [] }).then(j => j.fixes || []).catch(() => []) : Promise.resolve([]);
    if (miss.length){ try { [oApt, oNav, nFix] = await Promise.all([oaip({ f: 'ca_apt', ids: miss.join(',') }).then(j => j.features).catch(() => []), oaip({ f: 'ca_nav', ids: miss.join(',') }).then(j => j.features).catch(() => []), nasr]); } catch (e){} }
    // v1.12: the first and last points (airports) that neither the FAA nor openAIP has, from OurAirports
    const ends = [toks[0], toks[toks.length - 1]].filter(t => t && !t.ll && !t.bad && /^[A-Z0-9]{3,4}$/.test(t.id) && !apt.some(f => f.properties.ICAO_ID === t.id || f.properties.IDENT === t.id) && !oApt.some(f => f.properties.icaoCode === t.id));
    const oaEnd = {}; await Promise.all(ends.map(async t => { const d = await oaById(t.id); if (d) oaEnd[t.id] = oaApt(d); }));
    const aptOf = id => apt.filter(f => f.properties.ICAO_ID === id || f.properties.IDENT === id || (id.length === 4 && id[0] === 'K' && f.properties.IDENT === id.slice(1)));
    const out = []; let prev = null;
    toks.forEach((t, i) => {
      if (t.bad){ out.push({ id: t.id, bad: true }); return; }
      if (t.ll){ const w = { id: t.short, altFt: t.altFt, kind: 'fix', p: t.ll, latlon: true, name: `${t.ll[0].toFixed(5)}, ${t.ll[1].toFixed(5)} (lat/lon)` }; out.push(w); prev = w; return; }   // v1.01
      const end = i === 0 || i === toks.length - 1;
      let cands = [];
      const asApt = aptOf(t.id).map(f => ({ kind: 'apt', f, p: ll(f), name: f.properties.NAME, elevFt: +f.properties.ELEVATION || 0, gid: f.properties.GLOBAL_ID, icao: f.properties.ICAO_ID || f.properties.IDENT,
        country: f.properties.STATE ? 'US' : /^MM/.test(f.properties.ICAO_ID || '') ? 'MX' : /^C/.test(f.properties.ICAO_ID || '') ? 'CA' : 'US' }))
        .concat(oApt.filter(f => f.properties.icaoCode === t.id).map(oaipApt)).concat(oaEnd[t.id] ? [oaEnd[t.id]] : []);
      const asNav = nav.filter(f => f.properties.IDENT === t.id).map(f => ({ kind: 'nav', p: ll(f), name: f.properties.NAME_TXT, cls: f.properties.CLASS_TXT }))
        .concat(oNav.filter(f => f.properties.identifier === t.id).map(f => ({ kind: 'nav', p: ll(f), name: f.properties.name, cls: 'navaid', country: 'CA', src: 'openAIP' })));
      const asFix = fix.filter(f => f.properties.IDENT === t.id).map(f => ({ kind: 'fix', p: ll(f), name: 'fix' }))
        .concat(nFix.filter(x => x.id === t.id).map(x => ({ kind: 'fix', p: [x.lat, x.lon], vfr: /VFR/i.test(x.use || '') || /^VP/.test(x.id), name: (/VFR/i.test(x.use || '') || /^VP/.test(x.id)) ? 'VFR waypoint' : 'fix', src: 'NASR' })));
      cands = end && !t.frd ? (asApt.length ? asApt : asNav.concat(asFix)) : (asNav.length ? asNav : asFix.length ? asFix : asApt);
      if (!cands.length){ out.push({ id: t.id, bad: true, why: 'not found in FAA (ADDS, NASR) or openAIP (Canada) data' }); return; }
      let c = cands[0];
      if (cands.length > 1){
        // nearest the previous point; for the first point, nearest the next token's candidates (rare)
        const r0 = prev ? prev.p : null;
        if (r0) c = cands.reduce((a, b) => distM(a.p, r0) <= distM(b.p, r0) ? a : b);
      }
      let w = Object.assign({ id: t.id, altFt: t.altFt }, c);
      if (t.frd){
        // the radial is magnetic: to true with WMM-2025 at the fix (as ForeFlight places it; topics/magnetic-variation), even for a VOR
        let dec = 0; try { dec = window.WMM ? WMM.declination(c.p[0], c.p[1], new Date()) : 0; } catch (e){}
        w = { id: t.label, altFt: t.altFt, kind: 'fix', frd: Object.assign({ base: t.id, baseKind: c.kind, trueBrg: (t.frd.rad + dec + 360) % 360 }, t.frd),
          p: destPt(c.p, (t.frd.rad + dec + 360) % 360, t.frd.nm * NM), name: `${t.frd.nm} NM from ${t.id} on the ${String(t.frd.rad).padStart(3, '0')} radial (magnetic; true ${Math.round((t.frd.rad + dec + 360) % 360)}°)` };
      }
      out.push(w); prev = w;
    });
    if (!toksAll.some(t => t.awy)) return out;
    return expandAirways(toksAll, out);
  }

  // v0.77: put each airway's points in between the two points around it
  async function expandAirways(toksAll, wps){
    const names = [...new Set(toksAll.filter(t => t.awy).map(t => t.id))];
    const segs = await addsAll('ATS_Route', { where: `IDENT IN (${sqlList(names)})`, outFields: 'IDENT' });
    const key = c => c[1].toFixed(4) + ',' + c[0].toFixed(4);
    const graphs = {};   // airway → { node key: { p:[lat,lon], nb:Set } }
    segs.forEach(f => { const g = graphs[f.properties.IDENT] = graphs[f.properties.IDENT] || {}, geo = f.geometry; if (!geo) return;
      // each segment joins two of the airway's points; the vertices inside a segment are only its shape, so the graph uses the ends
      const lines = geo.type === 'MultiLineString' ? geo.coordinates : [geo.coordinates], c0 = lines[0][0], c1 = lines[lines.length - 1][lines[lines.length - 1].length - 1];
      const k0 = key(c0), k1 = key(c1); g[k0] = g[k0] || { p: [c0[1], c0[0]], nb: new Set() }; g[k1] = g[k1] || { p: [c1[1], c1[0]], nb: new Set() };
      if (k0 !== k1){ g[k0].nb.add(k1); g[k1].nb.add(k0); } });
    // first the path of nodes for each airway leg, then names for the points along them
    const out = [], legs = []; let wi = 0;
    for (let i = 0; i < toksAll.length; i++){
      const t = toksAll[i];
      if (!t.awy){ out.push(wps[wi++]); continue; }
      const a = out[out.length - 1], b = wps[wi], g = graphs[t.id];
      const fail = why => { out.push({ id: t.id, bad: true, why }); };
      if (!a || !b || a.bad || b.bad){ fail('needs a point on each side'); continue; }
      if (!g || !Object.keys(g).length){ fail('airway not found in FAA data'); continue; }
      const near = p => { let best = null, bd = 1e18; for (const k in g){ const d = distM(g[k].p, p); if (d < bd){ bd = d; best = k; } } return { k: best, d: bd }; };
      const na = near(a.p), nb = near(b.p);
      // an airport next to an airway (KSBA V27 RZS) joins it at its nearest point; any other point must be on it
      if (na.d > 2 * NM && a.kind !== 'apt'){ fail(`${a.id} isn't on ${t.id}`); continue; }
      if (nb.d > 2 * NM && b.kind !== 'apt'){ fail(`${b.id} isn't on ${t.id}`); continue; }
      const joinA = na.d > 2 * NM, joinB = nb.d > 2 * NM;
      const from = {}, q = [na.k]; from[na.k] = null;
      while (q.length && !(nb.k in from)){ const k = q.shift(); g[k].nb.forEach(n => { if (!(n in from)){ from[n] = k; q.push(n); } }); }
      if (!(nb.k in from)){ fail(`no way along ${t.id} from ${a.id} to ${b.id}`); continue; }
      const path = []; for (let k = from[nb.k]; k && k !== na.k; k = from[k]) path.unshift(k);
      if (joinA) path.unshift(na.k); if (joinB && nb.k !== na.k) path.push(nb.k);
      const pts = path.map(k => ({ id: '', kind: 'fix', p: g[k].p, name: 'on ' + t.id, altFt: null, awy: t.id }));
      legs.push(...pts); out.push(...pts);
    }
    if (legs.length){
      let b = { s: 90, n: -90, w: 180, e: -180 }; legs.forEach(w => { b = { s: Math.min(b.s, w.p[0]), n: Math.max(b.n, w.p[0]), w: Math.min(b.w, w.p[1]), e: Math.max(b.e, w.p[1]) }; });
      b = { s: b.s - .02, n: b.n + .02, w: b.w - .02, e: b.e + .02 };
      const [nav, fix] = await Promise.all([addsAll('NAVAIDSystem', Object.assign({ where: '1=1', outFields: 'IDENT,NAME_TXT,CLASS_TXT' }, env(b))),
        addsAll('DesignatedPoints', Object.assign({ where: '1=1', outFields: 'IDENT' }, env(b)))]);
      const ll = f => [f.geometry.coordinates[1], f.geometry.coordinates[0]];
      legs.forEach(w => { const hit = (arr, kind) => { let best = null, bd = .25 * NM; arr.forEach(f => { const d = distM(ll(f), w.p); if (d < bd){ bd = d; best = f; } });
          if (best){ w.id = best.properties.IDENT; w.kind = kind; if (kind === 'nav'){ w.name = best.properties.NAME_TXT; w.cls = best.properties.CLASS_TXT; } return true; } return false; };
        if (!hit(nav, 'nav')) hit(fix, 'fix');
        if (!w.id) w.id = ''; });
    }
    return out.filter(w => w.bad || w.id);   // an unnamed airway point (rare: a changeover or border point) is left out; the line goes straight past it
  }

  // v0.4: one airport by identifier (KSNA or SNA), for the runway pull-downs before the route is shown
  const aptCache = {};
  async function airport(id){
    id = String(id || '').toUpperCase(); if (!/^[A-Z0-9]{3,4}$/.test(id)) return null; if (aptCache[id]) return aptCache[id];
    const lid = id.length === 4 && id[0] === 'K' ? id.slice(1) : id;
    const fs = await addsAll('US_Airport', { where: `ICAO_ID = '${id}' OR IDENT = '${lid}'`, outFields: 'GLOBAL_ID,IDENT,ICAO_ID,NAME,ELEVATION' });
    const f = fs.find(q => q.properties.ICAO_ID === id) || fs[0];
    if (!f){ try { if (id.length === 4){ const o = (await oaip({ f: 'ca_apt', ids: id })).features[0]; if (o) return aptCache[id] = Object.assign({ id }, oaipApt(o)); } } catch (e){}
      const d = await oaById(id); return d ? (aptCache[id] = Object.assign({ id }, oaApt(d))) : null; }   // v1.12: OurAirports
    return aptCache[id] = { id, kind: 'apt', p: [f.geometry.coordinates[1], f.geometry.coordinates[0]], name: f.properties.NAME, elevFt: +f.properties.ELEVATION || 0, gid: f.properties.GLOBAL_ID };
  }

  // ---------- v0.84 (Wayne): airport search for the Departure and Arrival fields ----------
  // FAA ADDS US_Airport by code (ICAO, FAA/IATA identifier), name or city; openAIP (Canada) by name, ICAO or IATA code.
  // Public-use, operational land airports only, except an exact code, which finds anything (private, heliport, seaplane base).
  const apCode = q => q.ICAO_ID || q.IDENT;
  const faaHit = f => { const q = f.properties;
    return { code: apCode(q), icao: q.ICAO_ID || '', ident: q.IDENT, name: q.NAME, city: q.SERVCITY || '', st: q.STATE || '', ctry: q.COUNTRY || '',
      p: [f.geometry.coordinates[1], f.geometry.coordinates[0]], priv: +q.PRIVATEUSE === 1, type: q.TYPE_CODE, iap: +q.IAPEXISTS === 1, gid: q.GLOBAL_ID, src: 'FAA' }; };
  const oaipTypeTxt = t => ({ 4: 'heliport', 7: 'heliport', 8: 'closed', 10: 'water' })[t] || '';
  const oaipHit = f => { const q = f.properties, rw = q.runways || [];
    const lenM = rw.reduce((m, r) => Math.max(m, +((r.dimension || {}).length || {}).value || 0), 0);
    return { code: q.icaoCode || q.identifier || '', icao: q.icaoCode || '', ident: q.iataCode || '', name: q.name, city: '', st: '', ctry: 'CANADA',
      p: [f.geometry.coordinates[1], f.geometry.coordinates[0]], priv: !!q.private, type: oaipTypeTxt(q.type) || 'AD', lenFt: lenM ? Math.round(lenM * FT) : 0, src: 'openAIP' }; };
  const AP_FIELDS = 'GLOBAL_ID,IDENT,ICAO_ID,NAME,SERVCITY,STATE,COUNTRY,PRIVATEUSE,TYPE_CODE,IAPEXISTS';
  const PUBLIC = "PRIVATEUSE = 0 AND TYPE_CODE = 'AD' AND OPERSTATUS = 'OPERATIONAL'";
  async function longestRunways(hits){
    const gids = hits.filter(h => h.gid && h.lenFt == null).map(h => h.gid); if (!gids.length) return hits;
    try { const fs = await adds('Runways', { where: `AIRPORT_ID IN (${sqlList(gids)})`, outFields: 'AIRPORT_ID,LENGTH,DESIGNATOR', returnGeometry: 'false' });
      const m = {}; (fs.features || []).forEach(f => { const q = f.properties; if (/^H/.test(q.DESIGNATOR || '')) return; m[q.AIRPORT_ID] = Math.max(m[q.AIRPORT_ID] || 0, +q.LENGTH || 0); });
      hits.forEach(h => { if (h.gid && h.lenFt == null) h.lenFt = m[h.gid] || 0; }); } catch (e){}
    return hits;
  }
  const findCache = {};
  async function findAirports(term){
    const T = String(term || '').toUpperCase().replace(/[^A-Z0-9 \-\.']/g, ' ').replace(/\s+/g, ' ').trim(); if (T.length < 2) return [];
    if (findCache[T]) return findCache[T];
    const esc = t => t.replace(/'/g, "''"), isCode = /^[A-Z0-9]{2,4}$/.test(T), lid = T.length === 4 && T[0] === 'K' ? T.slice(1) : T;
    const words = T.split(' ').filter(w => w.length > 1 || T.length <= 2).slice(0, 4);
    const like = words.map(w => `(UPPER(NAME) LIKE '%${esc(w)}%' OR UPPER(SERVCITY) LIKE '%${esc(w)}%')`).join(' AND ');
    const parts = [];
    if (isCode) parts.push(`ICAO_ID = '${T}' OR IDENT = '${lid}'`);
    const fuzzy = (like ? `(${like})` : '1=0') + (isCode ? ` OR ICAO_ID LIKE '${T}%' OR IDENT LIKE '${T}%'` : '');
    const jobs = [adds('US_Airport', { where: `(${fuzzy}) AND ${PUBLIC}`, outFields: AP_FIELDS, resultRecordCount: 60 })];
    if (isCode) jobs.push(adds('US_Airport', { where: parts[0], outFields: AP_FIELDS }));
    if (T.length >= 3) jobs.push(oaip({ f: 'ca_apt', q: T }).catch(() => ({ features: [] })));
    // v1.12: OurAirports by name (3+ letters) and by exact code: private US airstrips, Mexico
    const oaJobs = [T.length >= 3 ? oa({ q: T }).catch(() => ({ rows: [] })) : Promise.resolve({ rows: [] }), isCode && T.length >= 3 ? oa({ id: T }).catch(() => null) : Promise.resolve(null)];
    const [res, oaRes] = await Promise.all([Promise.all(jobs.map(j => j.catch(() => ({ features: [] })))), Promise.all(oaJobs)]);
    const faa = [...(res[1] && isCode ? res[1].features : []), ...res[0].features].map(faaHit);
    const ca = (res[isCode ? 2 : 1] || { features: [] }).features.map(oaipHit);
    const oaRow = r => ({ code: r.icao || r.ident, icao: /^[A-Z]{4}$/.test(r.icao || '') ? r.icao : '', ident: r.ident, name: r.name, city: r.muni || '', st: '', ctry: OA_CTRY[r.country] || r.country,
      p: [r.lat, r.lon], priv: false, type: r.type === 'small_airport' || r.type === 'medium_airport' || r.type === 'large_airport' ? 'AD' : r.type, src: 'OurAirports' });
    const oaHits = [];
    if (oaRes[1] && oaRes[1].found && OA_CTRY[oaRes[1].airport.country]){ const a = oaRes[1].airport; oaHits.push(oaRow({ icao: T, ident: a.ident, name: a.name, muni: a.muni, country: a.country, lat: a.lat, lon: a.lon, type: a.type })); }
    (oaRes[0].rows || []).filter(r => OA_CTRY[r.country] && Number.isFinite(r.lat)).forEach(r => oaHits.push(oaRow(r)));
    const seen = new Set(), out = [];
    const keys = h => [h.code, h.icao, h.ident, /^K[A-Z0-9]{3}$/.test(h.code || '') ? h.code.slice(1) : '', /^[A-Z0-9]{3}$/.test(h.code || '') ? 'K' + h.code : ''].filter(Boolean);
    [...faa, ...ca, ...oaHits].forEach(h => { if (!h.code || keys(h).some(k => seen.has(k))) return; keys(h).forEach(k => seen.add(k)); out.push(h); });
    // exact code first; then a name or city that starts with the words; airports with an instrument approach before the rest
    const score = h => (h.code === T || h.ident === T || h.icao === T ? 0 : 100) + ((h.name || '').toUpperCase().startsWith(T) || (h.city || '').startsWith(T) ? 0 : 10) + (h.iap ? 0 : 3) + (h.src === 'FAA' ? 0 : h.src === 'OurAirports' ? 2 : 1);
    out.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
    const top = await longestRunways(out.slice(0, 8));
    return findCache[T] = top;
  }
  // the nearest public-use airports to a point (within nm NM, up to n), each with its distance in NM
  const nearCache = {};
  async function nearAirports(p, nm, n, except){
    const key = p[0].toFixed(3) + ',' + p[1].toFixed(3) + ',' + nm; let all = nearCache[key];
    if (!all){
      const jobs = [adds('US_Airport', { where: PUBLIC, outFields: AP_FIELDS, geometry: p[1] + ',' + p[0], geometryType: 'esriGeometryPoint', inSR: '4326', distance: nm, units: 'esriSRUnit_NauticalMile', spatialRel: 'esriSpatialRelIntersects', resultRecordCount: 200 })];
      const dLat = nm / 60, dLon = dLat / Math.cos(rad(p[0])), b = { s: p[0] - dLat, n: p[0] + dLat, w: p[1] - dLon, e: p[1] + dLon };
      if (touchesCanada(b)) jobs.push(oaip({ f: 'ca_apt', w: b.w, s: b.s, e: b.e, n: b.n }));
      const res = await Promise.all(jobs.map(j => j.catch(() => ({ features: [] }))));
      const ca = (res[1] || { features: [] }).features.filter(f => { const q = f.properties || {}; return !q.private && ![4, 7, 8, 10].includes(q.type); }).map(oaipHit);
      const seen = new Set(); all = [];
      [...res[0].features.map(faaHit), ...ca].forEach(h => { if (!h.code || seen.has(h.code)) return; seen.add(h.code); h.nm = distM(p, h.p) / NM; if (h.nm <= nm) all.push(h); });
      all.sort((a, b) => a.nm - b.nm); nearCache[key] = all;
    }
    const pick = all.filter(h => !except || (h.code !== except && h.ident !== except && h.icao !== except)).slice(0, n);
    return longestRunways(pick);
  }
  const rwCache = {};
  const runwaysCached = a => rwCache[a.gid] || (rwCache[a.gid] = runways(a).catch(e => { delete rwCache[a.gid]; throw e; }));

  // v0.4 (Wayne): FAA Digital Obstacle File (ADDS) along the route: within 1 NM of the path (0.5 NM within 3 NM of either
  // runway) and with a top no more than 1,000 ft below the planned altitude there. Queried in ~5 NM pieces of the route, each
  // asking only for obstacles tall enough to matter at that piece's lowest planned altitude.
  async function obstacles(path, onProg){
    const S = path.S, P = path.P, out = new Map(), pieces = [], step = 5 * NM;
    for (let s0 = 0; s0 < path.len; s0 += step){
      const seg = S.filter(p => p.s >= s0 && p.s <= s0 + step); if (seg.length < 2) continue;
      let lo = 1e9, w = 180, e = -180, so = 90, n = -90; seg.forEach(p => { lo = Math.min(lo, p.altFt); so = Math.min(so, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); e = Math.max(e, p.lon); });
      const dLat = 1 / 60, dLon = dLat / Math.cos(rad((so + n) / 2));
      pieces.push({ seg, floor: Math.max(0, Math.floor(lo - 1000)), b: { s: so - dLat, n: n + dLat, w: w - dLon, e: e + dLon } });
    }
    const thrA = S[0], thrB = S.find(p => p.s >= path.sThr) || S[S.length - 1];
    // near the airports (see s1000 / sFF below) nearly everything is close to the
    // path: keep only what's within 0.3 NM and within 200 ft of it, and don't count those as en-route close calls (term)
    // the terminal areas: the departure until 1,000 ft above the field, and the 3 NM final (a 3° path is ~500 ft up 1.5 NM out)
    const s1000 = (S.find(p => p.s > path.sLO && p.altFt - S[0].altFt >= 1000) || S[0]).s;
    let done = 0;
    await pool(pieces, 4, async pc => {
      const fs = await addsAll('Digital_Obstacle_File', Object.assign({ where: `AMSL >= ${pc.floor}`, outFields: 'OAS_Number,Verified,Type_Code,Quantity,AGL,AMSL,Lighting,Lat_DD,Long_DD,City,State,Country,Marking,Horizontal,Vertical,Study,Date' }, env(pc.b)));
      fs.forEach(f => { const q = f.properties, id = q.OAS_Number || (q.Lat_DD + ',' + q.Long_DD); if (out.has(id)) return;
        const ll = f.geometry ? [f.geometry.coordinates[1], f.geometry.coordinates[0]] : [+q.Lat_DD, +q.Long_DD], xz = P.toXZ(ll);
        let best = null, bd = 1e18; pc.seg.forEach(p => { const d = (p.x - xz[0]) ** 2 + (p.z - xz[1]) ** 2; if (d < bd){ bd = d; best = p; } });
        const lat = Math.sqrt(bd), nearRwy = Math.hypot(thrA.x - xz[0], thrA.z - xz[1]) < 3 * NM || Math.hypot(thrB.x - xz[0], thrB.z - xz[1]) < 3 * NM;
        if (lat > (nearRwy ? .5 : 1) * NM) return;
        const clr = best.altFt - (+q.AMSL); if (clr > 1000) return;
        const term = best.s <= s1000 || best.s >= path.sFF; if (term && (lat > .3 * NM || clr > 200)) return;
        out.set(id, { id, ll, xz, s: best.s, latNM: lat / NM, agl: +q.AGL, amsl: +q.AMSL, clr, type: String(q.Type_Code || 'OBSTACLE').trim(), lit: q.Lighting, verified: q.Verified, near: nearRwy, term,
          mark: String(q.Marking || 'U').trim(), hacc: String(q.Horizontal || '9').trim(), vacc: String(q.Vertical || 'I').trim(), qty: +q.Quantity || 1, jd: String(q.Date || '').trim(), study: String(q.Study || '').trim(), country: String(q.Country || '').trim() });   // v1.14: FAA codes for the shared 3-D models and tooltips (obstacles.js)
      });
    }, () => { done++; onProg && onProg(done, pieces.length); });
    return [...out.values()].sort((a, b) => a.s - b.s);
  }

  // runways of an airport, as two ends each ({ A, B: [lat, lon], idA, idB, lenFt, widthFt })
  async function runways(airport){
    if (airport.oaip) return oaipRunways(airport);   // v0.78: an openAIP (Canada) airport
    if (airport.oaRw){ const o = oaRunways(airport); if (o.length) return o; }   // v1.12: an OurAirports airport
    let fs = [];
    try { fs = await addsAll('Runways', { where: `AIRPORT_ID IN (${sqlList([airport.gid, '{' + airport.gid + '}'])})`, outFields: 'DESIGNATOR,LENGTH,WIDTH,DIM_UOM,COMP_CODE,AIRPORT_ID' }); } catch (e){}
    if (!fs.length){ const p = airport.p, d = .045;
      fs = await addsAll('Runways', Object.assign({ where: '1=1', outFields: 'DESIGNATOR,LENGTH,WIDTH,DIM_UOM,COMP_CODE,AIRPORT_ID' }, env({ w: p[1] - d, e: p[1] + d, s: p[0] - d, n: p[0] + d }))); }
    const P = proj(airport.p), out = [];
    fs.forEach(f => {
      const g = f.geometry; if (!g) return; const ring = (g.type === 'MultiPolygon' ? g.coordinates[0][0] : g.coordinates[0]).map(c => P.toXZ([c[1], c[0]]));
      // long axis by principal components; ends = the extremes along it
      let mx = 0, mz = 0; ring.forEach(q => { mx += q[0]; mz += q[1]; }); mx /= ring.length; mz /= ring.length;
      let sxx = 0, szz = 0, sxz = 0; ring.forEach(q => { const a = q[0] - mx, b = q[1] - mz; sxx += a * a; szz += b * b; sxz += a * b; });
      const th = .5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(th), uz = Math.sin(th);
      let lo = 1e9, hi = -1e9, wl = 1e9, wh = -1e9; ring.forEach(q => { const t = (q[0] - mx) * ux + (q[1] - mz) * uz, n = -(q[0] - mx) * uz + (q[1] - mz) * ux; lo = Math.min(lo, t); hi = Math.max(hi, t); wl = Math.min(wl, n); wh = Math.max(wh, n); });
      const A = P.toLL(mx + ux * lo, mz + uz * lo), B = P.toLL(mx + ux * hi, mz + uz * hi);
      const des = String(f.properties.DESIGNATOR || '').trim(), parts = des.split(/[\/-]/);   // v0.78: the FAA writes Canadian and Mexican runways 09-27
      if (parts.length !== 2 || /^H/i.test(des)) return;   // helipads and odd shapes left out
      // which designator belongs to which end: the end you take off from toward the other has a heading near its number × 10 (± variation)
      const hAB = brg(A, B), n0 = parseInt(parts[0], 10) * 10;
      const swap = angDiff(hAB, n0) > angDiff(hAB, (n0 + 180) % 360);
      out.push({ A, B, idA: swap ? parts[1] : parts[0], idB: swap ? parts[0] : parts[1], lenFt: +f.properties.LENGTH || (hi - lo) * FT, widthFt: +f.properties.WIDTH || (wh - wl) * FT, des, surf: f.properties.COMP_CODE });
    });
    // v0.78: a Canadian airport the FAA lists without runways: openAIP's runways, placed approximately
    if (!out.length && /^C/.test(airport.icao || airport.id || '')){ try { const o = (await oaip({ f: 'ca_apt', ids: airport.icao || airport.id })).features[0]; if (o) return oaipRunways(oaipApt(o)); } catch (e){} }
    // v1.30 (Wayne: runways on the ground as in Fly the Approach): the FAA layer gives no end elevations, so they come from
    // OurAirports where it lists the same runway ends; they pin the 3-D runway profile (shared ground.js). Without them it isn't pinned.
    if (out.length) try { const d = await oaById(airport.icao || airport.id); const rr = (d && d.runways) || [];
      out.forEach(o => { const m = rr.find(r => (r.le === o.idA && r.he === o.idB) || (r.le === o.idB && r.he === o.idA)); if (!m) return; const sw = m.le !== o.idA;
        const eA = sw ? m.he_elev_ft : m.le_elev_ft, eB = sw ? m.le_elev_ft : m.he_elev_ft; if (eA != null && eB != null){ o.elevA = eA / M2FT; o.elevB = eB / M2FT; } }); } catch (e){}
    return out.sort((a, b) => b.lenFt - a.lenFt);
  }
  // each end as a takeoff / landing direction: { id, T (threshold), O (other end), hdg (true) }
  const ends = rws => rws.flatMap(r => [{ id: r.idA, T: r.A, O: r.B, hdg: brg(r.A, r.B), rw: r }, { id: r.idB, T: r.B, O: r.A, hdg: brg(r.B, r.A), rw: r }]);
  // default: of the ends within 30° of the best-aligned one, the longest runway (KSNA: 20R, not the 2,886 ft 20L)
  const pickEnd = (es, hdg) => { const best = Math.min(...es.map(e => angDiff(e.hdg, hdg)));
    return es.filter(e => angDiff(e.hdg, hdg) <= best + 30).sort((a, b) => (b.rw.lenFt - a.rw.lenFt) || (angDiff(a.hdg, hdg) - angDiff(b.hdg, hdg)))[0]; };

  // ---------- airspace ----------
  // limits: { ft, ref: 'MSL' | 'SFC' | 'AGL', unl }
  function lim(val, uom, code, desc){
    code = String(code || '').toUpperCase(); uom = String(uom || '').toUpperCase(); val = +val;
    if (val === -9998 || /UNL/.test(String(desc || '').toUpperCase())) return { unl: true, ft: null, ref: 'MSL' };
    if (code === 'SFC' || (val === 0 && code !== 'MSL')) return { ft: 0, ref: 'SFC' };
    const ft = uom === 'FL' ? val * 100 : uom === 'M' ? val * FT : val;
    return { ft, ref: code === 'AGL' ? 'AGL' : 'MSL', fl: uom === 'FL' };
  }
  const limTxt = L => L.unl ? 'UNL' : L.ref === 'SFC' ? 'SFC' : L.fl ? 'FL' + String(Math.round(L.ft / 100)).padStart(3, '0') : Math.round(L.ft).toLocaleString('en-US') + (L.ref === 'AGL' ? ' AGL' : '');
  async function airspace(b){
    const [cls, sua] = await Promise.all([
      addsAll('Class_Airspace', Object.assign({ where: "CLASS IN ('B','C','D')", outFields: 'IDENT,ICAO_ID,STATE,NAME,CLASS,LOCAL_TYPE,UPPER_DESC,UPPER_VAL,UPPER_UOM,UPPER_CODE,LOWER_DESC,LOWER_VAL,LOWER_UOM,LOWER_CODE,WKHR_CODE,WKHR_RMK', geometryPrecision: 5 }, env(b))),
      addsAll('Special_Use_Airspace', Object.assign({ where: "TYPE_CODE IN ('R','P','MOA','W','A','D')", outFields: 'NAME,STATE,TYPE_CODE,UPPER_DESC,UPPER_VAL,UPPER_UOM,UPPER_CODE,LOWER_DESC,LOWER_VAL,LOWER_UOM,LOWER_CODE,TIMESOFUSE,CONT_AGENT,REMARKS', geometryPrecision: 5 }, env(b))),
    ]);
    const norm = (f, kind) => { const p = f.properties, g = f.geometry; if (!g) return null;
      const polys = (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).map(poly => poly.map(ring => ring.map(c => [c[1], c[0]])));
      // v0.88 (Wayne): MOAs, Warning and Alert areas too (kinds M, W, A; a foreign Danger area, TYPE_CODE D, is drawn as a Warning area)
      const k = kind === 'sua' ? ({ MOA: 'M', D: 'W' })[p.TYPE_CODE] || p.TYPE_CODE : p.CLASS;
      const floor = lim(p.LOWER_VAL, p.LOWER_UOM, p.LOWER_CODE, p.LOWER_DESC), ceil = lim(p.UPPER_VAL, p.UPPER_UOM, p.UPPER_CODE, p.UPPER_DESC);
      // drawing top for an open ceiling: 18,000 for SUA (the regulatory areas here run to unlimited or a flight level), 10,000 otherwise
      const topFt = ceil.unl ? (kind === 'sua' ? 18000 : 10000) : Math.min(ceil.ft, 18000);
      let w = 1e9, e = -1e9, s = 1e9, n = -1e9; polys.forEach(pl => pl[0].forEach(q => { s = Math.min(s, q[0]); n = Math.max(n, q[0]); w = Math.min(w, q[1]); e = Math.max(e, q[1]); }));
      return { kind: k, name: p.NAME || (k + ' ' + (p.IDENT || '')), apt: kind === 'sua' ? '' : (p.ICAO_ID || p.IDENT || ''), floor, ceil, topFt, polys, bb: { w, e, s, n },
        times: kind === 'sua' ? (p.TIMESOFUSE || '') : p.WKHR_CODE === 'NOTAM' ? 'by NOTAM' : (p.WKHR_RMK || ''),   // FAA remark for NOTAM hours: "Legal description references NOTAM"
        agent: p.CONT_AGENT || '', band: limTxt(floor) + '–' + limTxt(ceil), country: kind === 'sua' ? 'US' : faaCountry(p), src: 'FAA' };
    };
    let out = cls.map(f => norm(f, 'cls')).concat(sua.map(f => norm(f, 'sua'))).filter(Boolean);
    // v0.95 (Wayne, KOXR → SMO: Point Mugu's Class D is also named "OXNARD CLASS D" by the FAA): when one name covers airspace of
    // two or more airports, each gets its airport's code ("OXNARD CLASS D (KNTD)"), so labels tell them apart and the departure /
    // arrival airport's own airspace (matched by name) no longer takes in a neighbour's
    const aptsBy = {}; out.forEach(a => { if (a.apt) (aptsBy[a.name] = aptsBy[a.name] || new Set()).add(a.apt); });
    out.forEach(a => { if (a.apt && aptsBy[a.name] && aptsBy[a.name].size > 1) a.name = a.name + ' (' + a.apt + ')'; });
    // v0.78: Canada from openAIP (the FAA's own Canadian records, kept only if openAIP can't be reached)
    if (touchesCanada(b)){
      try {
        const j = await oaip({ f: 'ca_asp', w: b.w, s: b.s, e: b.e, n: b.n }), oa = j.features.map(normOaip).filter(Boolean);
        out = out.filter(a => a.country !== 'CA').concat(oa);
        out.oaipUpdated = j.updated;
      } catch (e){ out.oaipFailed = true; }
    }
    return out;
  }
  // openAIP airspace → the app's form: Class B / C / D (type Other, CTR, TMA, ATZ, CTA, …), Restricted (1), Prohibited (3) and, v0.88, Danger (2, drawn as a Warning area)
  function limOaip(L){ L = L || {}; const v = +L.value || 0, u = L.unit, ref = L.referenceDatum;
    if (ref === 0 && v === 0) return { ft: 0, ref: 'SFC' };
    const ft = u === 6 ? v * 100 : u === 0 ? v * M2FT : v;
    return { ft, ref: ref === 0 ? 'AGL' : 'MSL', fl: u === 6 || ref === 2 }; }
  function normOaip(f){ const p = f.properties || {}, g = f.geometry; if (!g || !/Polygon/.test(g.type)) return null;
    const NOTCLS = new Set([10, 11, 12, 15, 16, 25, 27, 30, 31, 33, 34, 35]);   // FIR, UIR, ADIZ, airways, routes, ACC sectors, …: not drawn
    // Canadian low- and high-level airways come in as "V23 AIRWAY", "T618 AIRWAY" (Class B/E corridors): not drawn, like the US airways (Wayne)
    if (/\bAIRWAY\b/i.test(p.name || '')) return null;
    const k = p.type === 1 ? 'R' : p.type === 3 ? 'P' : p.type === 2 ? 'W' : NOTCLS.has(p.type) ? null : ({ 1: 'B', 2: 'C', 3: 'D' })[p.icaoClass];
    if (!k) return null;
    const polys = (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).map(poly => poly.map(ring => ring.map(c => [c[1], c[0]])));
    const floor = limOaip(p.lowerLimit), ceil = limOaip(p.upperLimit), topFt = Math.min(ceil.ft, 18000);
    let w = 1e9, e = -1e9, s = 1e9, n = -1e9; polys.forEach(pl => pl[0].forEach(q => { s = Math.min(s, q[0]); n = Math.max(n, q[0]); w = Math.min(w, q[1]); e = Math.max(e, q[1]); }));
    return { kind: k, name: p.name || k, floor, ceil, topFt, polys, bb: { w, e, s, n }, times: p.byNotam ? 'by NOTAM' : '', agent: '', band: limTxt(floor) + '–' + limTxt(ceil), country: p.country || 'CA', src: 'openAIP' }; 
  }
  function inRing(pt, ring){ let c = false; const y = pt[0], x = pt[1];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++){ const yi = ring[i][0], xi = ring[i][1], yj = ring[j][0], xj = ring[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; }
  const inAs = (pt, a) => pt[0] >= a.bb.s && pt[0] <= a.bb.n && pt[1] >= a.bb.w && pt[1] <= a.bb.e && a.polys.some(pl => inRing(pt, pl[0]) && !pl.slice(1).some(h => inRing(pt, h)));
  // floor and ceiling (ft MSL) at a point with ground gFt
  const band = (a, gFt) => ({ lo: a.floor.ref === 'SFC' ? -1e5 : a.floor.ref === 'AGL' ? gFt + a.floor.ft : a.floor.ft, hi: a.ceil.unl ? 1e6 : a.ceil.ref === 'AGL' ? gFt + a.ceil.ft : a.ceil.ft });

  // ---------- terrain (Terrarium tiles, cached for the page) ----------
  const merc = (lat, lon, z) => { const n = 2 ** z, s = Math.log(Math.tan(rad(lat)) + 1 / Math.cos(rad(lat))); return [(lon + 180) / 360 * n, (1 - s / Math.PI) / 2 * n]; };
  // v0.82 (Wayne: tall cones in San Diego Bay): Terrain Tiles have bad pixels along some coasts (3,096 m in the bay off Coronado, next to
  // sea-level pixels). A pixel more than 400 m above the median of the 5 × 5 pixels around it is taken as bad and set to that median
  // (real terrain doesn't stand 400 m above everything within two pixels, about 250 m at zoom 10); two passes for clusters.
  function despike(a, w, h){
    for (let pass = 0; pass < 2; pass++){ const fix = [];
      for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++){ const k = j * w + i, v = a[k];
        if (v - Math.min(a[k - 1], a[k + 1], a[k - w], a[k + w]) < 200) continue;
        const win = []; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (di || dj) win.push(a[k + dj * w + di]);
        win.sort((x, y) => x - y); const med = (win[11] + win[12]) / 2; if (v > med + 400) fix.push(k, med); }
      for (let n = 0; n < fix.length; n += 2) a[fix[n]] = fix[n + 1];
      if (!fix.length) break; }
  }
  const TT = new Map();
  function terrainTile(z, x, y){
    const k = z + '/' + x + '/' + y; if (TT.has(k)) return TT.get(k);
    const p = (async () => {
      const res = await tfetch(`/.netlify/functions/terrain?z=${z}&x=${x}&y=${y}`, 30000);
      if (!res.ok) throw new Error('terrain ' + res.status);
      const bmp = await createImageBitmap(await res.blob());
      const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0);
      const d = cx.getImageData(0, 0, bmp.width, bmp.height).data, a = new Float32Array(bmp.width * bmp.height);
      for (let i = 0; i < a.length; i++) a[i] = Math.max(0, d[i*4] * 256 + d[i*4+1] + d[i*4+2] / 256 - 32768);   // sea floor drawn at sea level
      despike(a, bmp.width, bmp.height);
      return { w: bmp.width, h: bmp.height, a };
    })();
    p.catch(() => TT.delete(k)); TT.set(k, p); return p;
  }
  async function pool(items, n, fn, onEach){ const out = new Array(items.length); let i = 0, done = 0;
    await Promise.all(Array.from({ length: n }, async () => { while (i < items.length){ const k = i++; try { out[k] = await fn(items[k]); } catch (e){ out[k] = null; } onEach && onEach(++done, items.length); } }));
    return out; }
  const tileRange = (b, z) => { const [x0, y0] = merc(b.n, b.w, z), [x1, y1] = merc(b.s, b.e, z);
    const r = { tx0: Math.floor(x0), ty0: Math.floor(y0), tx1: Math.floor(x1), ty1: Math.floor(y1), list: [] };
    for (let y = r.ty0; y <= r.ty1; y++) for (let x = r.tx0; x <= r.tx1; x++) r.list.push([x, y]); return r; };
  // an elevation function (meters) over a box, from terrain tiles at zoom z
  async function terrain(b, z, onProg){
    const T = tileRange(b, z), tt = await pool(T.list, 6, ([x, y]) => terrainTile(z, x, y), onProg);
    const TM = {}; T.list.forEach(([x, y], i) => TM[x + '/' + y] = tt[i]);
    const missing = tt.filter(t => !t).length;
    const elevM = (lat, lon) => { const [fx, fy] = merc(lat, lon, z), tx = Math.floor(fx), ty = Math.floor(fy), t = TM[tx + '/' + ty]; if (!t) return 0;
      const px = (fx - tx) * t.w - .5, py = (fy - ty) * t.h - .5, i = Math.max(0, Math.min(t.w - 2, Math.floor(px))), j = Math.max(0, Math.min(t.h - 2, Math.floor(py)));
      const u = Math.max(0, Math.min(1, px - i)), v = Math.max(0, Math.min(1, py - j)), g = (a, c) => t.a[c * t.w + a];
      return g(i,j)*(1-u)*(1-v) + g(i+1,j)*u*(1-v) + g(i,j+1)*(1-u)*v + g(i+1,j+1)*u*v; };
    return { elevM, missing, z };
  }

  // ---------- the flown path ----------
  // corners flown as standard-rate (3°/s) fly-by turns; samples every `step` m. pts: [x, z]; leg[i] labels pts[i] → pts[i+1]
  function samplePath(pts, legOf, r, step){
    const out = [], n = pts.length, U = [];
    for (let i = 0; i < n - 1; i++){ const dx = pts[i+1][0] - pts[i][0], dz = pts[i+1][1] - pts[i][1], L = Math.hypot(dx, dz) || 1e-6; U.push({ ux: dx / L, uz: dz / L, L }); }
    const cut = new Array(n).fill(0), arcs = [];
    for (let i = 1; i < n - 1; i++){ const a = U[i-1], b = U[i], cr = a.ux * b.uz - a.uz * b.ux, dt = Math.max(-1, Math.min(1, a.ux * b.ux + a.uz * b.uz)), th = Math.min(Math.acos(dt), rad(175));
      if (th < 1e-3){ arcs[i] = null; continue; }
      let t = r * Math.tan(th / 2); t = Math.min(t, a.L * (i - 1 === 0 ? .9 : .5), b.L * (i + 1 === n - 1 ? .9 : .5));
      const re = t / Math.tan(th / 2); cut[i] = t; arcs[i] = { th, cr, re, t }; }
    const push = (x, z, leg, re, sg) => out.push({ x, z, leg, re: re || 0, sg: sg || 0 });
    for (let i = 0; i < n - 1; i++){
      const u = U[i], s0 = cut[i], s1 = u.L - cut[i+1], m = Math.max(1, Math.ceil((s1 - s0) / step));
      for (let k = 0; k < m; k++){ const s = s0 + (s1 - s0) * k / m; push(pts[i][0] + u.ux * s, pts[i][1] + u.uz * s, legOf[i]); }
      const a = arcs[i+1];
      if (a){ const P = pts[i+1], b = U[i+1], bx = b.ux - u.ux, bz = b.uz - u.uz, bl = Math.hypot(bx, bz) || 1e-6, dc = a.re / Math.cos(a.th / 2);
        const c = [P[0] + bx / bl * dc, P[1] + bz / bl * dc], S1 = [P[0] - u.ux * a.t, P[1] - u.uz * a.t], a0 = Math.atan2(S1[1] - c[1], S1[0] - c[0]), sg = Math.sign(a.cr);
        const mm = Math.max(2, Math.ceil(a.re * a.th / step));
        for (let k = 0; k < mm; k++){ const an = a0 + sg * a.th * k / mm; push(c[0] + Math.cos(an) * a.re, c[1] + Math.sin(an) * a.re, k < mm / 2 ? legOf[i] : legOf[i+1], a.re, sg); } }
    }
    const L = pts[n-1]; push(L[0], L[1], legOf[n-2]);
    let s = 0; out.forEach((p, i) => { if (i) s += Math.hypot(p.x - out[i-1].x, p.z - out[i-1].z); p.s = s; });
    return out;
  }

  /* plan: { wps (resolved, first and last airports), dep, arr (runway ends), initFt, climb, desc (fpm), gs (kt) }
     returns { P (projection), legs, marks (waypoint s), S (samples: x, z, lat, lon, s, t, alt (m), gnd (m), v, vs (fpm), h, bank, pitch, gam, leg, ph) } */
  function buildPath(plan, P, elevM){
    const { wps, dep, arr } = plan, gs = plan.gs * KT, depFt = wps[0].elevFt, arrFt = wps[wps.length - 1].elevFt;
    const X = ll => P.toXZ(ll), mid = wps.slice(1, -1);
    // v0.2 (Wayne): runway heading to 400 ft AGL, then direct to the first fix; arrival joins a 3 NM final for the arrival runway.
    // points: takeoff threshold, the turn (placed so the turn starts at 400 ft AGL), the route's fixes, the turn onto final
    // (placed so the aircraft is lined up at 3 NM), the landing threshold, rollout
    const dA = X(dep.T), dB = X(dep.O), du = (() => { const L = Math.hypot(dB[0] - dA[0], dB[1] - dA[1]); return [(dB[0] - dA[0]) / L, (dB[1] - dA[1]) / L, L]; })();
    const aT = X(arr.T), aO = X(arr.O), au = (() => { const L = Math.hypot(aO[0] - aT[0], aO[1] - aT[1]); return [(aO[0] - aT[0]) / L, (aO[1] - aT[1]) / L, L]; })();
    const r = gs / rad(3);   // standard-rate turn radius at the route's groundspeed
    const ftPerM = rate => rate / (plan.gs * NM / 60);   // ft gained per meter flown at the route's groundspeed
    const cG = ftPerM(plan.climb), dG = ftPerM(plan.desc), TAN3 = Math.tan(rad(3));
    const sLO = Math.min(du[2] * .6, 420), d400 = sLO + 400 / cG;
    const turnAngle = (u, from, to) => { const vx = to[0] - from[0], vz = to[1] - from[1], L = Math.hypot(vx, vz) || 1; return Math.acos(Math.max(-1, Math.min(1, (u[0] * vx + u[1] * vz) / L))); };
    const mids = mid.map(w => X(w.p));
    const FF = [aT[0] - au[0] * 3 * NM, aT[1] - au[1] * 3 * NM];
    // departure turn: the fly-by arc starts t before its corner, so the corner sits t beyond the 400 ft point
    let T4 = [dA[0] + du[0] * d400, dA[1] + du[1] * d400], V = T4;
    for (let k = 0; k < 2; k++){ const th = Math.min(turnAngle(du, V, mids[0] || FF), rad(175)), t = r * Math.tan(th / 2); V = [T4[0] + du[0] * t, T4[1] + du[1] * t]; }
    // turn onto final: the arc ends t past its corner, so the corner sits t outside the 3 NM point
    const prevPt = mids.length ? mids[mids.length - 1] : V;
    let W = FF; for (let k = 0; k < 2; k++){ const th = Math.min(turnAngle(au, prevPt, W), rad(175)), t = Math.min(3 * NM, r * Math.tan(th / 2)); W = [FF[0] - au[0] * t, FF[1] - au[1] * t]; }
    const rl = Math.min(au[2] * .7, 950), rollEnd = [aT[0] + au[0] * rl, aT[1] + au[1] * rl];
    const pts = [dA, V, ...mids, W, aT, rollEnd];
    const names = ['RWY ' + dep.id, '400 ft AGL', ...mid.map(w => w.id), '3 NM final', 'RWY ' + arr.id, 'rollout'];
    const legOf = pts.slice(0, -1).map((_, i) => i);
    const S = samplePath(pts, legOf, r, 30);
    const legs = pts.slice(0, -1).map((p, i) => ({ from: names[i], to: names[i + 1], A: p, B: pts[i + 1], crs: (deg(Math.atan2(pts[i+1][0] - p[0], -(pts[i+1][1] - p[1]))) + 360) % 360 }));
    // s at each named point: the sample nearest it
    const sAt = q => { let best = 0, bd = 1e18; S.forEach((p, i) => { const d = (p.x - q[0]) ** 2 + (p.z - q[1]) ** 2; if (d < bd){ bd = d; best = i; } }); return S[best].s; };
    const sThr = sAt(aT), sFF = sAt(FF), sEnd = S[S.length - 1].s;
    const marks = [{ id: wps[0].id, s: 0, p: dA }, ...mid.map(w => ({ id: w.id, s: sAt(X(w.p)), p: X(w.p), altFt: w.altFt })), { id: wps[wps.length - 1].id, s: sThr, p: aT }];
    // altitudes (ft): forward climb toward the initial altitude, then each fix's new altitude from that fix on;
    // backward from the 3 NM final (3° from 50 ft over the threshold) (3° from 50 ft over the threshold) at the descent rate; the flight takes the lower
    const cons = marks.filter(m => m.altFt).sort((a, b) => a.s - b.s);
    const tgtAt = s => { let t = plan.initFt; cons.forEach(c => { if (s >= c.s) t = c.altFt; }); return t; };
    let alt = depFt, prevS = 0;
    const thrFt = arrFt + 50, ffFt = thrFt + 3 * NM * TAN3 * FT;
    S.forEach(p => {
      const ds = p.s - prevS; prevS = p.s;
      if (p.s <= sLO) alt = depFt;
      else { const t = tgtAt(p.s); if (alt < t) alt = Math.min(t, alt + cG * ds); else if (alt > t) alt = Math.max(t, alt - dG * ds); }
      let a = alt;
      if (p.s <= sFF){ a = Math.min(a, ffFt + (sFF - p.s) * dG); }
      else if (p.s <= sThr){ a = Math.min(a, thrFt + (sThr - p.s) * TAN3 * FT); }
      else { const k = Math.min(1, (p.s - sThr) / 300); a = thrFt + (arrFt - thrFt) * Math.sin(k * Math.PI / 2); }   // flare to touchdown about 300 m past the threshold
      if (p.s <= sLO) a = depFt;
      p.altFt = a;
      p.alt = p.altFt / FT; const ll = P.toLL(p.x, p.z); p.lat = ll[0]; p.lon = ll[1]; p.gnd = elevM(ll[0], ll[1]);
    });
    // speeds (m/s): ground roll to 60 kt, then up to the route groundspeed over 2 NM; slowing to 70 kt from the 3 NM final to the threshold; rollout
    const VR = 60 * KT, VA = 70 * KT, aRoll = VR * VR / (2 * sLO);
    S.forEach(p => { let v;
      if (p.s <= sLO) v = Math.max(3, Math.sqrt(2 * aRoll * Math.max(1, p.s)));
      else if (p.s < sLO + 2 * NM) v = VR + (gs - VR) * (p.s - sLO) / (2 * NM);
      else v = gs;
      if (p.s > sFF) v = Math.min(v, gs + (VA - gs) * Math.min(1, (p.s - sFF) / Math.max(1, sThr - sFF)));
      if (p.s > sThr){ const k = Math.min(1, (p.s - sThr - 300) / Math.max(50, sEnd - sThr - 300)); v = p.s - sThr < 300 ? VA * .97 : Math.max(4, VA * (1 - k) + 4 * k); }
      p.v = v; });
    // time, heading, vertical speed, pitch, bank (smoothed), phase
    let t = 0; S.forEach((p, i) => { if (i){ const q = S[i-1]; t += (p.s - q.s) / Math.max(2, (p.v + q.v) / 2); } p.t = t; });
    S.forEach((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)];
      p.h = Math.atan2(b.x - a.x, -(b.z - a.z)); const dt = Math.max(.01, b.t - a.t), dh = (b.alt - a.alt);
      p.vs = dh * FT / dt * 60; p.gam = Math.atan2(dh, Math.max(.01, b.s - a.s));
      const onRwy = p.s <= sLO || p.s > sThr + 300;
      p.pitch = onRwy ? (p.s > sThr ? rad(1) : 0) : p.gam + rad(p.s > sThr ? 5 : 2.5);
      p.bankRaw = p.re ? p.sg * Math.min(rad(30), Math.atan(p.v * p.v / (G0 * p.re))) : 0; });
    { const W = 12; S.forEach((p, i) => { let a = 0, n = 0; for (let k = Math.max(0, i - W); k <= Math.min(S.length - 1, i + W); k++){ a += S[k].bankRaw; n++; } p.bank = a / n; }); }
    S.forEach(p => { p.ph = p.s <= sLO ? 'takeoff' : p.s > sThr ? 'landing' : p.s > sFF ? 'final' : p.vs > 150 ? 'climb' : p.vs < -150 ? 'descent' : 'cruise'; });
    S.forEach(p => { p.legName = legs[p.leg] ? legs[p.leg].to : ''; });
    // s where each leg starts (for the leg colours)
    const legS = legs.map((_, i) => { const q = S.find(p => p.leg === i); return q ? q.s : null; });
    // v1.07 (Wayne): the Pilot view PFD's target altitude (cyan bug): the planned altitude (initial, then each fix's), and on the
    // 3 NM final the threshold crossing height (50 ft over the threshold)
    const tgtFt = s => s > sFF ? thrFt : tgtAt(s);
    return { P, S, legs, legS, marks, sThr, sFF, sLO, FF, T: S[S.length - 1].t, len: sEnd, dep, arr, tgtFt };
  }

  // where the flown path is inside each airspace: [{ a, s0, s1, altLo, altHi }] and, along the path, laterally-inside spans for the profile
  function crossings(path, ASP){
    const S = path.S, step = 6;   // every 6th sample (~180 m)
    const near = ASP.filter(a => S.some((p, i) => i % 40 === 0 && p.lat > a.bb.s - .3 && p.lat < a.bb.n + .3 && p.lon > a.bb.w - .3 && p.lon < a.bb.e + .3));
    const lat = [], ins = [];   // lateral spans (profile) and inside spans (alerts)
    near.forEach(a => {
      let L = null, I = null;
      for (let i = 0; i < S.length; i += step){ const p = S[i], pt = [p.lat, p.lon], inside = inAs(pt, a), gFt = p.gnd * FT;
        if (inside){ if (!L) L = { a, s0: p.s, s1: p.s, pts: [] }; L.s1 = p.s; L.pts.push({ s: p.s, gFt, ...band(a, gFt) }); }
        else if (L){ lat.push(L); L = null; }
        const b = band(a, gFt), within = inside && p.altFt > b.lo && p.altFt <= b.hi && p.s > path.sLO && p.s < path.sThr + 300;
        if (within){ if (!I) I = { a, s0: p.s, s1: p.s, min: p.altFt, max: p.altFt }; I.s1 = p.s; I.min = Math.min(I.min, p.altFt); I.max = Math.max(I.max, p.altFt); }
        else if (I){ ins.push(I); I = null; }
      }
      if (L) lat.push(L); if (I) ins.push(I);
    });
    ins.sort((x, y) => x.s0 - y.s0);
    // v0.5 (Wayne: "help me find out where I might risk penetrating airspace"): skims — where the path stays out of an airspace
    // but comes close: within 300 ft below its floor or above its ceiling while under / over it, or within 0.5 NM beside it at an
    // altitude inside its limits. Not in the departure climb below 400 ft AGL or after the threshold, and not within 1 NM of where
    // the path actually enters that airspace (there the entry itself is the alert).
    const VM = 300, HM = .5 * NM, P = path.P, s400 = (S.find(p => p.s > path.sLO && p.altFt - S[0].altFt >= 400) || S[0]).s;
    const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
    const skims = [];
    near.forEach(a => {
      const rings = a.polys.map(pl => pl[0].map(q => P.toXZ(q))), entries = ins.filter(I => I.a.name === a.name);
      let cur = null;
      const flush = () => { if (cur){ skims.push(cur); cur = null; } };
      for (let i = 0; i < S.length; i += step){ const p = S[i];
        if (p.s < s400 || p.s > path.sThr || entries.some(I => p.s > I.s0 - NM && p.s < I.s1 + NM)){ flush(); continue; }
        const pt = [p.lat, p.lon], inside = inAs(pt, a), gFt = p.gnd * FT, b = band(a, gFt);
        let kind = null, gap = 0;
        if (inside){
          if (a.floor.ref !== 'SFC' && p.altFt <= b.lo && b.lo - p.altFt <= VM){ kind = 'below'; gap = b.lo - p.altFt; }
          else if (!a.ceil.unl && p.altFt > b.hi && p.altFt - b.hi <= VM){ kind = 'above'; gap = p.altFt - b.hi; }
        } else if (p.altFt > b.lo && p.altFt <= b.hi){
          let d = 1e12; rings.forEach(r => { for (let k = 0; k < r.length - 1 && d > 0; k++) d = Math.min(d, segD(p.x, p.z, r[k], r[k + 1])); });
          if (d <= HM){ kind = 'beside'; gap = d / NM; }
        }
        if (!kind || (cur && cur.kind !== kind)) flush();
        if (kind){ if (!cur) cur = { a, kind, s0: p.s, s1: p.s, min: gap, at: p.altFt, lim: kind === 'below' ? b.lo : kind === 'above' ? b.hi : null };
          cur.s1 = p.s; if (gap < cur.min){ cur.min = gap; cur.at = p.altFt; } }
      }
      flush();
    });
    // the same airspace name skimmed in pieces close together (a shelf edge zig-zag): keep the pieces, the table merges by name
    skims.sort((x, y) => x.s0 - y.s0);
    return { lat, ins, step, skims };
  }

  window.RC = { airport, findAirports, nearAirports, runwaysCached, obstacles, NM, FT, KT, G0, rad, deg, proj, distM, brg, angDiff, parseRoute, resolve, runways, ends, pickEnd, airspace, inAs, band, lim, limTxt, terrain, terrainTile, merc, pool, tileRange, buildPath, crossings, viaProxy: () => false, onBusy: null };
})();
