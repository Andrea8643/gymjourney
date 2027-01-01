/* ---------- Google Drive: diario + Hevy ---------- */
var DOC_ID = '17RxO3I-u3UP5w2vu5luirr_SVr2ofOBxm6G9FlfSsUA';
var GYM_ID = '1wFg9JEL4vURO-UQ2HP7Z2Gn-zFx3vZO33IpW-u-EeCc';
var DOC_FIELDS = ['weight', 'kcal', 'protein', 'carbs', 'fat', 'steps', 'sleepH', 'note'];
var mcp = null, loaded = { days: false, workouts: false }, syncing = false, lastSync = 0, syncTried = false;

/* testo libero del diario: il primo numero della frase, con il lettore comune; un caso ambiguo non si importa */
function intNum(v, kind) { var x = readNum(v, kind || 'any', null, true); return x.v == null ? null : x.v; }
function weightNum(v) {
  var m = String(v == null ? '' : v).match(/\d+(?:[.,]\d+)?/); if (!m) return null;
  var n = parseFloat(m[0].replace(',', '.')); return n >= 30 && n <= 250 ? n : null;
}
function sleepNum(v) {
  var s = String(v == null ? '' : v).toLowerCase(), m;
  if ((m = s.match(/(\d{1,2})[:.h](\d{2})\s*[-–]\s*(\d{1,2})[:.h](\d{2})/))) { var a1 = +m[1] * 60 + +m[2], b1 = +m[3] * 60 + +m[4]; if (b1 <= a1) b1 += 1440; var hh = (b1 - a1) / 60; return hh > 0 && hh < 20 ? hh : null; }
  if ((m = s.match(/(\d{1,2})\s*(?:h|ore|:)\s*(?:e\s*)?(\d{1,2})/))) return +m[1] < 24 && +m[2] < 60 && +m[1] + (+m[2]) / 60 <= 20 ? +m[1] + (+m[2]) / 60 : null;
  if ((m = s.match(/(\d{1,2}(?:[.,]\d+)?)/))) { var n = parseFloat(m[1].replace(',', '.')); return n > 0 && n < 24 ? n : null; }
  return null;
}
/* ---------- lettura del diario ----------
   Non dipende da come è impaginato il documento: un giorno per riga, più giorni sulla stessa riga separati da spazi, righe vuote in più,
   trattini, pallini, grassetti, «Lun» o «Lunedì», «05/10» o «5/10», «Peso 63,2 kg» o «Peso: 63,2», campi separati da «|» oppure no.
   1) trovo ogni inizio di giorno in qualsiasi punto del testo: giorno della settimana + data (o una data seguita da «:»),
      solo se subito dopo ci sono i campi di un giorno (Peso, In, P, C, F, Passi, Sonno…); così una data dentro una nota non conta;
   2) il giorno va da lì fino al giorno dopo, o fino al titolo/riepilogo della settimana successiva o a una riga vuota;
   3) dentro il giorno leggo ogni campo dal suo nome, nell'ordine in cui compare. */
var ML_FIELD_AHEAD = /(?:^|[\s|:,;\-–—(])(?:peso\s*(?::|\d|n\/?d)|(?:in|introito|kcal|calorie|p|prot|proteine|c|carb|carbo|carboidrati|f|g|grassi|fat|passi|sonno|dormito|note|nota)\s*:)/i;
/* dove finisce un giorno: riga vuota, righe di «===», titolo di una settimana («Settimana 6 12-18…», «SETTIMANA 6: 12 OTTOBRE…»), riepilogo («DETTAGLIO GIORNALIERO», «• Media …») */
var ML_BOUNDARY = /\n[ \t]*\n|={3,}|\n[ \t]*#|settimana\s+\d+\s*:?\s*\d{1,2}\s*(?:[-–]|[a-z])|DETTAGLIO\s+GIORNALIERO|[•·▪●]\s*Media\b|Media\s+Ponderale|Deficit\s+Calorico\s+Totale|Introito\s+Calorico\s+Medio/i;
function mlCleanText(text) {
  return String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/[\u000b\u2028\u2029]/g, '\n')
    .replace(/[\u00a0\u2007\u202f\t]/g, ' ').replace(/\\/g, '').replace(/\*+|__/g, '').replace(/[\u2018\u2019]/g, '\'');
}
function mlMarkers(T) {
  var re = /(^|[^A-Za-zÀ-ú0-9])(?:((?:lun|mar|mer|gio|ven|sab|dom)[a-zàèéìòù]*)\.?\s*,?\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})|(\d{1,2})\s*\/\s*(\d{1,2}))(?:\/(\d{4}|\d{2}))?(?!\d)/gi, m, out = [];
  while ((m = re.exec(T))) {
    var start = m.index + m[1].length, end = re.lastIndex, wd = !!m[2], dd = +(m[3] || m[5]), mm = +(m[4] || m[6]);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) continue; /* verifica anche l’anno effettivo in parseMasterLog */
    var after = T.slice(end, end + 90);
    /* senza giorno della settimana la data deve essere seguita da «:» o da un trattino, come all'inizio di una riga del diario */
    if (!wd && !/^\s*[:\-–—]/.test(after)) continue;
    /* i campi devono essere i suoi, non quelli del giorno dopo: guardo solo fino al prossimo inizio di giorno */
    var nx = after.search(/[^A-Za-zÀ-ú](?:lun|mar|mer|gio|ven|sab|dom)[a-zàèéìòù]*\.?\s*\d{1,2}\s*[\/.]\s*\d{1,2}/i);
    if (!ML_FIELD_AHEAD.test(nx >= 0 ? after.slice(0, nx + 1) : after)) continue;
    out.push({ start: start, end: end, dd: dd, mm: mm, yy: m[7] || null });
  }
  return out;
}
/* i campi di un giorno: ogni nome seguito da «:» (per il peso anche senza), il valore arriva fino al campo dopo; la nota prende tutto quello che resta del suo pezzo */
var ML_LABEL = /(^|[\s|,;(\/])(peso|introito|in|kcal|calorie|deficit|bilancio|proteine|prot|p|carboidrati|carbo|carb|c|grassi|fat|f|g|passi|steps|sonno|dormito|sleep|note|nota)\s*(:|=|(?=\s+(?:\d|n\/?d)))/gi;
function mlFields(seg) {
  var rec = {};
  var set = function (key, val) {
    key = key.toLowerCase(); val = String(val).replace(/^[\s:=|,;\-–—]+/, '').replace(/[\s|,;\-–—•·]+$/, '').trim();
    if (!val) return;
    if (/^peso/.test(key)) { if (rec.weight == null) { var w = weightNum(val); if (w) rec.weight = w; } }
    else if (/^(in|kcal|calorie|introito)$/.test(key)) { if (rec.kcal == null) { var k = intNum(val, 'kcal'); if (k > 0 && k < 20000) rec.kcal = Math.round(k); } }
    else if (/^(p|prot|proteine)$/.test(key)) { if (rec.protein == null) { var pr = intNum(val, 'protein'); if (pr != null && pr >= 0 && pr < 2000) rec.protein = pr; } }
    else if (/^(c|carb|carbo|carboidrati)$/.test(key)) { if (rec.carbs == null) { var c = intNum(val, 'carbs'); if (c != null && c >= 0 && c < 3000) rec.carbs = c; } }
    else if (/^(f|g|grassi|fat)$/.test(key)) { if (rec.fat == null) { var f = intNum(val, 'fat'); if (f != null && f >= 0 && f < 1500) rec.fat = f; } }
    else if (/^(passi|steps)$/.test(key)) { if (rec.steps == null) { var st = intNum(val, 'steps'); if (st != null && st >= 0 && st < 200000) rec.steps = Math.round(st); } }
    else if (/^(sonno|dormito|sleep)$/.test(key)) { if (rec.sleepH == null) { var sl = sleepNum(val); if (sl) rec.sleepH = Math.round(sl * 100) / 100; } }
    else if (/^note?a?$/.test(key)) { if (rec.note == null) rec.note = val.replace(/\s{2,}/g, ' ').slice(0, 400); }
  };
  String(seg).split('|').forEach(function (part) {
    var hits = [], m; ML_LABEL.lastIndex = 0;
    while ((m = ML_LABEL.exec(part))) {
      /* senza «:» valgono solo i nomi interi (Peso 63,2 · Passi 9.993 · Sonno 7h), mai le lettere singole o «in» */
      if (!m[3] && /^(in|p|c|f|g|prot|carb|carbo|fat|deficit|bilancio|note|nota|sleep|steps)$/i.test(m[2])) continue;
      hits.push({ key: m[2], s: m.index + m[1].length, v: ML_LABEL.lastIndex }); if (/^note?a?$/i.test(m[2])) break; }
    if (!hits.length) {
      /* pezzo nella forma «Nome valore» senza due punti (come scriveva il vecchio formato) */
      var km = part.trim().match(/^([A-Za-zÀ-ú]+)\s+(.+)$/); if (km) set(km[1], km[2]);
      return;
    }
    hits.forEach(function (h, i) { set(h.key, /^note?a?$/i.test(h.key) ? part.slice(h.v) : part.slice(h.v, i + 1 < hits.length ? hits[i + 1].s : part.length)); });
  });
  return rec;
}
function parseMasterLog(text, baseYear) {
  var out = new Map(), year = baseYear, prevMonth = 0, order = [], T = mlCleanText(text), mk = mlMarkers(T);
  mk.forEach(function (k, i) {
    var dd = k.dd, mm = k.mm;
    if (k.yy) year = k.yy.length === 2 ? 2000 + +k.yy : +k.yy;
    else if (prevMonth >= 11 && mm <= 2) year++;
    prevMonth = mm;
    var seg = T.slice(k.end, i + 1 < mk.length ? mk[i + 1].start : T.length), cut = seg.search(ML_BOUNDARY);
    if (cut >= 0) seg = seg.slice(0, cut);
    if (!validYMD(year, mm, dd)) return;
    var date = year + '-' + pad(mm) + '-' + pad(dd), rec = mlFields(seg);
    if (!(rec.weight || rec.kcal || rec.steps || rec.sleepH || rec.protein != null)) return;
    if (out.has(date)) {
      /* lo stesso giorno scritto due volte: tengo la prima, completata con i campi che le mancano */
      var old = out.get(date); Object.keys(rec).forEach(function (f) { if (old[f] == null) old[f] = rec[f]; });
      (out.dup = out.dup || []).push({ date: date, first: Object.assign({}, old), duplicate: rec }); return;
    }
    out.set(date, rec); order.push(date);
  });
  /* una riga con una data fuori sequenza (lontana più di 40 giorni sia dalla riga prima sia da quella dopo, che invece sono vicine tra loro) è quasi sempre un errore di battitura: la ignoro */
  var bad = [];
  for (var i = 1; i < order.length - 1; i++) {
    var a = order[i - 1], d = order[i], c = order[i + 1];
    if (Math.abs(diffDays(a, d)) > 40 && Math.abs(diffDays(d, c)) > 40 && Math.abs(diffDays(a, c)) <= 40) bad.push(d);
  }
  bad.forEach(function (d) { out.delete(d); });
  out.suspect = bad;
  return out;
}

function titleCase(s) {
  return String(s).toLowerCase().replace(/(^|[\s\/(-])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); })
    .replace(/(\s)(E|Di|Con|Su|A|Ai|Al|Da|In)(?=\s)/g, function (m, sp, w) { return sp + w.toLowerCase(); });
}
function parseGymSets(s) {
  var out = [], m, re;
  re = /(\d+(?:[.,]\d+)?)\s*kg\s*[x×*]\s*(\d+)/gi; while ((m = re.exec(s))) { var tail = s.slice(re.lastIndex, re.lastIndex + 35); out.push({ kg: parseFloat(m[1].replace(',', '.')), reps: +m[2], w: /^\s*\((?:r|warm.?up|riscaldamento)\)/i.test(tail) ? 1 : 0 }); }
  if (out.length) return out;
  re = /(\d+)\s*rep/gi; while ((m = re.exec(s))) out.push({ kg: 0, reps: +m[1], bw: 1 });
  if (out.length) return out;
  /* "3 x 45s" o "2 x 10 min" = più serie uguali */
  var mul = function (n) { return n > 0 && n <= 10 ? n : 1; };
  re = /(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*min/gi; while ((m = re.exec(s))) for (var a = 0, na = mul(+m[1] || 1); a < na; a++) out.push({ kg: 0, reps: 0, min: parseFloat(m[2].replace(',', '.')) });
  if (out.length) return out;
  re = /(?:(\d+)\s*[x×*]\s*)?(\d+)\s*(?:s|sec|secondi)\b/gi; while ((m = re.exec(s))) for (var b = 0, nb = mul(+m[1] || 1); b < nb; b++) out.push({ kg: 0, reps: 0, sec: +m[2] });
  return out;
}
function parseGym(text) {
  var out = new Map(), cur = null;
  /* anche qui l'impaginazione non conta: ogni «DATA:», ogni esercizio con il pallino e ogni riga di «=====» vanno a capo da soli */
  var T = mlCleanText(text).replace(/\s*(DATA\s*:)/gi, '\n$1').replace(/\s*(={3,})\s*/g, '\n$1\n').replace(/\s+([•·▪●]\s*[^\s•·▪●])/g, '\n$1');
  T.split(/\n/).forEach(function (raw) {
    var line = raw.replace(/[*\\]/g, '').trim(); if (!line) return;
    var m = line.match(/^DATA\s*:\s*(\d{1,2})\s+([A-Za-zÀ-ú]+)\s+(\d{4})\s*[-–]\s*(.*)$/i);
    if (m) {
      var mx = m[2].toLowerCase(), mo = 0;
      MESI_L.forEach(function (nm, i) { if (!mo && (nm === mx || (mx.length >= 3 && nm.indexOf(mx) === 0))) mo = i + 1; });
      if (!mo) { cur = null; return; }
      var rest = m[4], tm = rest.match(/\((\d{1,2})[:.](\d{2})\s*[-–]\s*(\d{1,2})[:.](\d{2})\)/);
      var title = rest.replace(/\(.*?\)/g, '').replace(/[^\p{L}\p{N}\s\/&,'-]/gu, '').replace(/\s+/g, ' ').trim();
      var date = m[3] + '-' + pad(mo) + '-' + pad(+m[1]);
      var dur = null;
      if (tm) { var a = +tm[1] * 60 + +tm[2], b = +tm[3] * 60 + +tm[4]; if (b < a) b += 1440; dur = b - a; }
      cur = { date: date, title: titleCase(title) || 'Allenamento', start: tm ? pad(+tm[1]) + ':' + tm[2] : '', durMin: dur, exercises: [], source: 'doc' };
      out.set(date + '_' + (tm ? pad(+tm[1]) + tm[2] : '0000'), cur);
      return;
    }
    if (!cur) return;
    var em = line.match(/^[•·\-–]\s*(.+?)\s*:\s*(.+)$/);
    if (!em) return;
    var sets = parseGymSets(em[2]); if (!sets.length) return;
    cur.exercises.push({ name: em[1].replace(/\s+/g, ' ').trim(), sets: sets });
  });
  return out;
}
function workSig(w) {
  return [w.date, w.title, w.start || '', w.durMin == null ? '' : w.durMin, w.source || ''].join('|') + '#' + (w.exercises || []).map(function (e) {
    return e.name + ':' + (e.sets || []).map(function (s) { return [s.kg || 0, s.reps || 0, s.bw ? 1 : 0, s.w ? 1 : 0, s.min || 0, s.sec || 0].join('/'); }).join(',');
  }).join(';');
}

function b64text(s) {
  var bin = atob(String(s).replace(/\s/g, '')), u = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(u).replace(/^﻿/, '');
}
function textFromResult(res) {
  var p = res && res.payload, t = '';
  if (p && typeof p === 'object') {
    if (typeof p.fileContent === 'string') return p.fileContent;
    if (typeof p.content === 'string') { try { return b64text(p.content); } catch (e) { return p.content; } }
  }
  if (typeof p === 'string') {
    if (p.charAt(0) === '{') { try { return textFromResult({ payload: JSON.parse(p) }); } catch (e) {} }
    return p;
  }
  (res && res.content || []).forEach(function (b) { if (b.type === 'text') t += b.text; });
  return t;
}
async function fetchDocText(id) {
  try {
    var res = await mcp.callTool('Google Drive', 'download_file_content', { fileId: id, exportMimeType: 'text/plain' });
    var t = textFromResult(res);
    if (t && t.length > 20) return { text: t, res: res };
  } catch (e) {
    if (!e || ['tool_error', 'not_in_manifest', 'bad_request'].indexOf(e.code) < 0) throw e;
  }
  var r2 = await mcp.callTool('Google Drive', 'read_file_content', { fileId: id });
  return { text: textFromResult(r2), res: r2 };
}

function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function errInfo(e, what) {
  var code = e && e.code;
  if (code === 'server_not_connected') return ['bad', 'Drive non collegato', 'Google Drive non risponde. Ricarica la pagina, poi tocca Aggiorna ora.'];
  if (code === 'needs_reauth') return ['bad', 'ricollega Drive', 'L\'accesso a Google Drive è scaduto. Ricarica la pagina, poi tocca Aggiorna ora.'];
  if (code === 'selection_required') return ['warn', 'scegli l\'account', 'Hai più collegamenti a Google Drive: scegli quale usare quando la pagina te lo chiede, poi tocca Aggiorna ora.'];
  if (code === 'not_in_manifest' || code === 'approval_required' || code === 'consent_required') return ['warn', 'accesso negato', 'La pagina non ha il permesso di leggere Google Drive. Tocca Aggiorna ora e consenti l\'accesso.'];
  if (code === 'blocked_by_policy') return ['bad', 'bloccato', 'Le impostazioni del tuo account non permettono a questa pagina di usare Google Drive.'];
  if (code === 'tool_error') return ['bad', 'errore', 'Google Drive non riesce ad aprire ' + what + ': ' + (e.message || 'errore sconosciuto') + '. Controlla che il file esista ancora.'];
  if (code === 'server_unavailable' || code === 'rate_limited') return ['warn', 'Drive non risponde', 'Google Drive non risponde in questo momento. Riprova tra poco con Aggiorna ora.'];
  if (code === 'not_granted' || code === 'capability_disabled' || code === 'capability_removed') return ['warn', 'non disponibile', 'La lettura di Google Drive non è disponibile in questa vista.'];
  return ['bad', 'errore', 'Lettura di ' + what + ' non riuscita' + (code ? ' (' + code + ')' : '') + '. Riprova con Aggiorna ora.'];
}
async function withRetry(fn) {
  try { return await fn(); }
  catch (e) {
    if (e && e.retryable) { await new Promise(function (r) { setTimeout(r, Math.min(e.retryAfterMs || 2500 + Math.random() * 1500, 15000)); }); return await fn(); }
    throw e;
  }
}

async function syncMaster() {
  var got = await withRetry(function () { return fetchDocText(S().docId || DOC_ID); });
  var parsed = parseMasterLog(got.text, +String(S().startDate).slice(0, 4) || new Date().getFullYear()), changed = 0, removed = 0;
  var maxD = addDays(todayStr(), 1), future = 0;
  parsed.forEach(function (r, d) { if (d > maxD) { parsed.delete(d); future++; } });
  for (var entry of parsed) {
    var date = entry[0], rec = entry[1], cur = state.days.get(date) || {};
    /* i campi del documento vengono sostituiti, non uniti: se una voce sparisce dal diario sparisce anche qui */
    var next = Object.assign({}, cur);
    DOC_FIELDS.forEach(function (k) { delete next[k]; });
    Object.assign(next, rec, { date: date, source: 'doc' });
    if (cur.source === 'doc' && !DOC_FIELDS.some(function (k) { return next[k] !== cur[k]; })) continue;
    state.days.set(date, next); changed++;
    await saveDoc('days/' + date, next);
  }
  if (parsed.size) {
    var stale = []; state.days.forEach(function (v, d) { if (v.source === 'doc' && !parsed.has(d)) stale.push(d); });
    for (var j = 0; j < stale.length; j++) { state.days.delete(stale[j]); removed++; await deleteDoc('days/' + stale[j]); }
  }
  return { n: parsed.size, changed: changed, removed: removed, future: future, suspect: (parsed.suspect || []).length, sleep: Array.from(parsed.values()).filter(function (r) { return r.sleepH; }).length, res: got.res };
}
async function syncGym() {
  var got = await withRetry(function () { return fetchDocText(S().gymId || GYM_ID); });
  var parsed = parseGym(got.text), changed = 0, removed = 0, i = 0;
  for (var entry of parsed) {
    var id = entry[0], w = entry[1], cur = state.workouts.get(id); i++;
    if (cur && workSig(cur) === workSig(w)) continue;
    state.workouts.set(id, w); changed++;
    if (changed % 5 === 0) setSync('', 'Drive · salvo sedute…', 'Salvo le sedute di Hevy: ' + i + ' di ' + parsed.size + '…');
    await saveDoc('workouts/' + id, w);
  }
  if (parsed.size) {
    var stale = []; state.workouts.forEach(function (w, id) { if (w.source === 'doc' && !parsed.has(id)) stale.push(id); });
    for (var j = 0; j < stale.length; j++) { state.workouts.delete(stale[j]); removed++; await deleteDoc('workouts/' + stale[j]); }
  }
  return { n: parsed.size, changed: changed, removed: removed, res: got.res };
}
async function syncDoc() {
  if (syncing) return;
  if (!mcp) { setSync('warn', 'Drive · non disponibile', 'La lettura di Google Drive non è disponibile in questa vista. Ricarica la pagina.'); return; }
  syncing = true; syncTried = true;
  setSync('', 'Drive · lettura…', 'Leggo il diario e Hevy da Google Drive…');
  var a = null, b = null, ea = null, eb = null;
  try { a = await syncMaster(); } catch (e) { ea = e; }
  try { b = await syncGym(); } catch (e) { eb = e; }
  syncing = false;
  if (a || b) lastSync = Date.now();
  var parts = [];
  if (a) parts.push('Diario: ' + a.n + ' giorni' + (a.changed ? ', ' + a.changed + ' aggiornati' : ', nessuna novità') + (a.removed ? ', ' + a.removed + ' tolti perché non più nel file' : '') + (a.future ? ', ' + a.future + ' con data futura ignorati (controlla la data nel file)' : '') + (a.suspect ? ', ' + a.suspect + ' con data fuori sequenza ignorati (controlla giorno e mese)' : '') + (a.sleep ? ', sonno in ' + a.sleep : '') + '.');
  else parts.push('Diario: ' + errInfo(ea, 'il diario')[2]);
  if (b) parts.push('Hevy: ' + b.n + ' sedute' + (b.changed ? ', ' + b.changed + ' aggiornate' : ', nessuna novità') + (b.removed ? ', ' + b.removed + ' tolte perché non più nel file' : '') + '.');
  else parts.push('Hevy: ' + errInfo(eb, 'Hevy')[2]);
  if (a && b) {
    var warnEmpty = !a.n || !b.n;
    setSync(warnEmpty ? 'warn' : 'good', 'Drive · ' + hm(lastSync), 'Letto alle ' + hm(lastSync) + '. ' + parts.join(' ') + (warnEmpty ? ' Un file non contiene righe nel formato atteso.' : ''));
  } else if (!a && !b && ea && eb && ea.code === eb.code) {
    var info = errInfo(ea, 'i file'); setSync(info[0], 'Drive · ' + info[1], info[2]);
    if (['not_granted', 'capability_disabled', 'capability_removed'].indexOf(ea.code) >= 0) mcp = null;
  } else {
    setSync('warn', 'Drive · in parte', parts.join(' '));
  }
  renderAll();
  setTimeout(introData, 60);
}
function maybeSync() { if (mcp && ((loaded.days && loaded.workouts) || !db) && !syncTried) syncDoc(); }

/* ---------- export ---------- */
function csvCell(v) { v = v == null ? '' : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
/* ---------- backup completo (JSON) ----------
   formato: { format, version, app, createdAt, account, fromServer, counts, checksum, docs: { 'collezione/id': documento } }
   checksum = SHA-256 dei documenti in forma canonica (chiavi ordinate): un file modificato o troncato non viene ripristinato. */
function bkEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var BK_FORMAT = 'gymjourney-backup', BK_VERSION = 1, BK_PATH = /^(settings|days|workouts|recipes|previsioni)\/[^\/]+$/;
function bkCanon(x) {
  if (Array.isArray(x)) return '[' + x.map(function (v) { return v === undefined ? 'null' : bkCanon(v); }).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined && typeof x[k] !== 'function'; }).map(function (k) { return JSON.stringify(k) + ':' + bkCanon(x[k]); }).join(',') + '}';
  var s = JSON.stringify(x); return s === undefined ? 'null' : s;
}
async function bkHash(docs) {
  if (!(window.crypto && crypto.subtle)) return '';
  var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bkCanon(docs)));
  return 'sha256:' + Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
}
function bkCounts(docs) {
  var c = { settings: 0, days: 0, workouts: 0, recipes: 0, previsioni: 0 };
  Object.keys(docs).forEach(function (p) { var k = p.split('/')[0]; if (k in c) c[k]++; });
  return c;
}
/* fromServer è vero solo se i documenti sono stati appena letti dal server; extra = sezioni informative, escluse dal controllo e dal ripristino */
async function bkBuild(docs, fromServer, extra) {
  var paths = Object.keys(docs).filter(function (p) { return BK_PATH.test(p); }).sort(), o = {};
  paths.forEach(function (p) { o[p] = docs[p]; });
  var bk = { format: BK_FORMAT, version: BK_VERSION, app: 'GymJourney', createdAt: new Date().toISOString(), account: window.GJ_backup ? GJ_backup.email() : '',
    fromServer: fromServer === true, counts: bkCounts(o), checksum: await bkHash(o), docs: o };
  Object.keys(extra || {}).forEach(function (k) { var v = extra[k]; if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) bk[k] = v; });
  return bk;
}
function bkName(prefix) { return prefix + '-' + todayStr() + '.json'; }
function bkWhat(c) { return c.days + ' giorni, ' + c.workouts + ' sedute, ' + c.recipes + ' ricette e ' + c.settings + (c.settings === 1 ? ' documento' : ' documenti') + ' di impostazioni'; }
function bkErr(e) { return e && (e.code || e.message) || String(e); }
function bkN(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
/* voci di questo dispositivo diverse dal server: modifiche non confermate, oppure dati cambiati altrove che questa pagina non ha ancora letto */
function bkLocalOnly(remoteDocs) {
  var cur = GJ_backup.current(), o = {};
  Object.keys(cur).forEach(function (p) { if (BK_PATH.test(p) && bkCanon(cur[p]) !== bkCanon(remoteDocs[p])) o[p] = cur[p]; });
  return o;
}
function bkLocalNote(n) { return bkN(n, 'voce', 'voci') + ' di questo dispositivo ' + (n === 1 ? 'è diversa da quella sul server (modifica non confermata dal server, oppure non ancora aggiornata da altri dispositivi)' : 'sono diverse da quelle sul server (modifiche non confermate dal server, oppure non ancora aggiornate da altri dispositivi)'); }
async function doBackup() {
  var msg = $('#bk-msg');
  if (!window.GJ_backup || !dl) { msg.textContent = 'Il backup non è disponibile in questa vista.'; return; }
  msg.textContent = 'Leggo tutti i dati dal server…';
  try {
    var d = await GJ_backup.dump(), loc = d.fromServer ? bkLocalOnly(d.docs) : {}, nl = Object.keys(loc).length;
    var bk = await bkBuild(d.docs, d.fromServer, { diverseDalServer: loc, illeggibili: d.bad });
    await dl.save({ filename: bkName('gymjourney-backup'), data: JSON.stringify(bk, null, 1) });
    msg.textContent = d.fromServer
      ? 'Backup scaricato, letto dal server: ' + bkWhat(bk.counts) + '.'
        + (nl ? ' Inoltre ' + bkLocalNote(nl) + (nl === 1 ? ': è nel file a parte, nella sezione «diverseDalServer», e il ripristino non la usa.' : ': sono nel file a parte, nella sezione «diverseDalServer», e il ripristino non le usa.') : '')
        + (d.bad.length ? ' ' + d.bad.length + ' documenti sul server non sono leggibili e non sono nel backup: ' + d.bad.slice(0, 3).join(', ') + '.' : '')
      : 'Non riesco a leggere il server (' + d.error + '): ho scaricato la copia di questo dispositivo, che NON è controllata sul server e può non avere le ultime modifiche o contenere modifiche non salvate. Nel file è indicato fromServer: false. Ripeti il backup quando sei online.';
  } catch (e) { msg.textContent = 'Backup non riuscito: ' + bkErr(e) + '. Riprova.'; }
}
/* legge e controlla un file di backup; restituisce { bk } oppure { error } */
async function bkRead(text) {
  var bk; try { bk = JSON.parse(text); } catch (e) { return { error: 'Il file non è un backup di GymJourney (non è JSON leggibile).' }; }
  if (!bk || bk.format !== BK_FORMAT) return { error: 'Il file non è un backup di GymJourney.' };
  if (!(bk.version >= 1) || Math.floor(bk.version) !== bk.version) return { error: 'Versione del backup non valida.' };
  if (bk.version > BK_VERSION) return { error: 'Il backup è stato fatto con una versione più nuova dell\'app: aggiorna la pagina e riprova.' };
  if (!bk.docs || typeof bk.docs !== 'object' || Array.isArray(bk.docs)) return { error: 'Il backup non contiene dati.' };
  var bad = Object.keys(bk.docs).filter(function (p) { var v = bk.docs[p]; return !BK_PATH.test(p) || !v || typeof v !== 'object' || Array.isArray(v) || (/^days\//.test(p) && !GJM.date.valid(p.slice(5))); });
  if (bad.length) return { error: 'Il backup contiene voci non valide (' + bad.slice(0, 3).join(', ') + (bad.length > 3 ? '…' : '') + '): non lo ripristino.' };
  if (!bk.docs['settings/main']) return { error: 'Il backup non contiene il profilo (settings/main): non lo ripristino.' };
  if (bk.checksum) { var h = await bkHash(bk.docs); if (h && h !== bk.checksum) return { error: 'Il file è stato modificato o è danneggiato (il controllo non torna): non lo ripristino.' }; }
  else if (window.crypto && crypto.subtle) return { error: 'Il backup non ha il codice di controllo: non lo ripristino.' };
  /* Il riepilogo è ricavato dai documenti verificati, anche nei backup che non lo includono. */
  bk.counts = bkCounts(bk.docs);
  return { bk: bk };
}
/* confronto fra backup e dati sul server */
function bkDiff(bk, cur) {
  var r = { nuovi: [], uguali: [], diversi: [], soloQui: [] };
  Object.keys(bk.docs).forEach(function (p) { if (!(p in cur)) r.nuovi.push(p); else if (bkCanon(cur[p]) === bkCanon(bk.docs[p])) r.uguali.push(p); else r.diversi.push(p); });
  Object.keys(cur).forEach(function (p) { if (BK_PATH.test(p) && !(p in bk.docs)) r.soloQui.push(p); });
  return r;
}
var bkPending = null, bkSelection = 0, bkApplying = false;
function bkClearBox() { bkSelection++; var box = $('#bk-prev'); box.hidden = true; box.innerHTML = ''; $('#bk-file').value = ''; }
async function bkPick(file) {
  if (bkApplying) return;
  var selection = ++bkSelection;
  var msg = $('#bk-msg'), box = $('#bk-prev'); box.hidden = true; box.innerHTML = ''; bkPending = null;
  if (!file) return;
  var r;
  try { r = await bkRead(await file.text()); } catch (e) { r = { error: 'Impossibile leggere il file: ' + bkErr(e) }; }
  if (selection !== bkSelection) return;
  if (r.error) { msg.textContent = r.error; return; }
  msg.textContent = 'Leggo i dati sul server per confrontarli con il backup…';
  var rem; try { rem = await GJ_backup.remote(); }
  catch (e) { if (selection === bkSelection) { msg.textContent = 'Non riesco a leggere i dati sul server (' + bkErr(e) + '). Il ripristino confronta il backup con i dati sul server, quindi serve la connessione: non ho scritto niente, riprova quando sei online.'; $('#bk-file').value = ''; } return; }
  if (selection !== bkSelection) return;
  var bk = r.bk, df = bkDiff(bk, rem.docs), nl = Object.keys(bkLocalOnly(rem.docs)).length, days = Object.keys(bk.docs).filter(function (p) { return /^days\//.test(p); }).map(function (p) { return p.slice(5); }).sort();
  var other = bk.account && bk.account !== GJ_backup.email();
  bkPending = { bk: bk };
  msg.textContent = '';
  box.innerHTML = '<p style="margin:0"><b>Backup del ' + bkEsc(fmtDay(String(bk.createdAt).slice(0, 10))) + '</b>' + (bk.account ? ' · account ' + bkEsc(bk.account) : '') + '</p>'
    + '<p class="muted" style="margin:0">Contiene ' + bkWhat(bk.counts) + (days.length ? '; diario dal ' + bkEsc(fmtDay(days[0])) + ' al ' + bkEsc(fmtDay(days[days.length - 1])) : '') + '. Controllo del file: superato.</p>'
    + (other ? '<p style="margin:0;color:var(--warn)">È il backup di un altro account. Puoi ripristinarlo comunque in questo.</p>' : '')
    + (bk.fromServer !== true ? '<p style="margin:0;color:var(--warn)">Era stato fatto senza leggere il server: potrebbe non avere le ultime modifiche fatte da altri dispositivi.</p>' : '')
    + '<p class="muted" style="margin:0">Rispetto ai dati sul server, letti adesso: ' + bkN(df.nuovi.length, 'voce nuova', 'voci nuove') + ', ' + bkN(df.diversi.length, 'diversa', 'diverse') + ', ' + bkN(df.uguali.length, 'uguale', 'uguali') + '; ' + bkN(df.soloQui.length, 'voce c\'è', 'voci ci sono') + ' solo sul server e non nel backup.</p>'
    + (nl ? '<p style="margin:0;color:var(--warn)">' + bkLocalNote(nl) + '. ' + (nl === 1 ? 'La salvo' : 'Le salvo') + ' nella copia di sicurezza, nella sezione «diverseDalServer»; dopo il ripristino questo dispositivo mostra i dati del server.</p>' : '')
    + '<p class="muted small" style="margin:0"><b>Unisci</b>: aggiunge le voci nuove e rimette quelle diverse come nel backup; le voci che ci sono solo sul server restano. <b>Sostituisci</b>: rende i dati sul server identici al backup, quindi cancella anche le voci che non sono nel backup. Prima di cominciare rileggo il server e scarico una copia di quello che c\'è.</p>'
    + '<div class="row"><button class="btn fit" data-bk="merge">Unisci</button><button class="btn ghost fit" data-bk="replace">Sostituisci</button><button class="btn ghost fit" data-bk="cancel">Annulla</button></div>';
  box.hidden = false;
}
/* ripristino rimasto a metà: si riprende con il backup conservato in questo browser */
function bkResumeBox(R) {
  var box = $('#bk-prev');
  box.innerHTML = '<p style="margin:0;color:var(--warn)"><b>Ripristino in sospeso</b> (' + (R.mode === 'replace' ? 'Sostituisci' : 'Unisci') + ', backup del ' + bkEsc(fmtDay(String(R.createdAt || '').slice(0, 10))) + '): il server non risulta ancora identico al backup.</p>'
    + (R.bk ? '<p class="muted small" style="margin:0">«Riprendi» rilegge il server e rifà solo quello che non corrisponde ancora al backup, poi controlla di nuovo.</p>'
      + '<div class="row"><button class="btn fit" data-bk="resume">Riprendi il ripristino</button><button class="btn ghost fit" data-bk="drop">Lascia perdere</button></div>'
      : '<p class="muted small" style="margin:0">Il backup era troppo grande per conservarlo in questo browser: per riprendere scegli di nuovo lo stesso file con «Ripristina da un backup».</p><div class="row"><button class="btn ghost fit" data-bk="drop">Lascia perdere</button></div>');
  box.hidden = false;
}
async function bkCheckResume() {
  var R = null; try { R = await GJ_backup.pending(); } catch (e) {}
  if (!R) return;
  $('#bk-msg').textContent = 'Un ripristino non è stato completato: alcune voci sul server potrebbero non corrispondere ancora al backup.';
  bkResumeBox(R);
  var b = $('#banner'); b.textContent = 'Un ripristino da backup è rimasto a metà. Apri «Profilo» → «Copia di sicurezza» per riprenderlo.'; b.hidden = false;
  setTimeout(function () { b.hidden = true; }, 12000);
}
async function bkApply(mode) {
  if (bkApplying) return;
  bkApplying = true;
  try { await bkRestore(mode); } finally { bkApplying = false; }
}
function bkStartsEmpty(mode, docs) {
  return mode === 'replace' && !Object.keys(docs).some(function (p) { return /^(days|workouts)\//.test(p); });
}
async function bkStartReset() {
  if (bkApplying) return;
  bkPending = { bk: await bkBuild({ 'settings/main': {}, 'settings/migrazioni': { hold: true } }, false) };
  bkClearBox();
  return bkApply('replace');
}
async function bkRestore(mode) {
  var msg = $('#bk-msg'), box = $('#bk-prev'), P = bkPending; if (!P) return;
  var bk = P.bk, btns = box.querySelectorAll('button');
  function lock(v) { btns.forEach(function (b) { b.disabled = v; }); }
  lock(true);
  /* lo stato del server può essere cambiato dall'anteprima (altri dispositivi): lo rileggo adesso */
  msg.textContent = 'Rileggo i dati sul server…';
  var rem; try { rem = await GJ_backup.remote(); }
  catch (e) { msg.textContent = 'Non riesco a leggere i dati sul server (' + bkErr(e) + '): non ho scritto niente. Riprova quando sei online.'; lock(false); return; }
  if (mode === 'replace' && rem.bad.length) {
    msg.textContent = 'Sostituzione sospesa: il server contiene ' + bkN(rem.bad.length, 'voce illeggibile', 'voci illeggibili') + '. Nessun dato è stato modificato.';
    lock(false); return;
  }
  var df = bkDiff(bk, rem.docs), loc = bkLocalOnly(rem.docs), empty = bkStartsEmpty(mode, bk.docs);
  var restorePending = empty ? await GJ_backup.pending() : null;
  var resetId = empty && (P.resetId || (restorePending && restorePending.checksum === bk.checksum && restorePending.resetId) || crypto.randomUUID());
  if (mode === 'replace' && (df.soloQui.length || empty) && !confirm('Sostituisci cancella ' + df.soloQui.length + ' voci che sono sul server ma non nel backup.'
      + (empty ? ' Verranno azzerati anche i punti, i traguardi personali e il premio indossato. Il backup non può recuperare questi premi.' : '')
      + ' Prima scarico una copia dei dati del percorso. Continuo?')) { msg.textContent = ''; lock(false); return; }
  /* copia di sicurezza: lo stato del server appena letto, più a parte le voci di questo dispositivo diverse dal server */
  if (Object.keys(rem.docs).length || Object.keys(loc).length) {
    try { var safe = await bkBuild(rem.docs, true, { diverseDalServer: loc, illeggibili: rem.bad }); await dl.save({ filename: bkName('gymjourney-prima-del-ripristino'), data: JSON.stringify(safe, null, 1) }); }
    catch (e) { if (!confirm('Non riesco a scaricare la copia dei dati di adesso. Continuo lo stesso?')) { msg.textContent = ''; lock(false); return; } }
  }
  /* da qui il ripristino è «in sospeso» finché il controllo sul server non lo trova completo, anche se la pagina si chiude */
  var queued = GJ_backup.clearQueue ? GJ_backup.clearQueue('sostituita dal ripristino') : 0;
  var rec = { mode: mode, startedAt: new Date().toISOString(), createdAt: bk.createdAt, checksum: bk.checksum, bk: bk, resetId: resetId || null };
  if (!GJ_backup.setPending(rec)) { delete rec.bk; GJ_backup.setPending(rec); }
  var writes = df.nuovi.concat(df.diversi), dels = mode === 'replace' ? df.soloQui : [], done = 0, tot = writes.length + dels.length, failed = [];
  async function run(list, fn) {
    for (var i = 0; i < list.length; i += 8) {
      await Promise.all(list.slice(i, i + 8).map(function (p) { return fn(p).then(function () { done++; }, function (e) { failed.push(p + ': ' + bkErr(e)); }); }));
      msg.textContent = 'Ripristino: ' + done + ' / ' + tot + ' confermati dal server…';
    }
  }
  function write(p) { return GJ_backup.write(p, bk.docs[p]); }
  await run(writes.filter(function (p) { return p !== 'settings/main'; }), write);
  /* Il profilo viene sostituito dopo aver ricevuto conferma delle altre scritture. */
  if (!failed.length && writes.indexOf('settings/main') >= 0) await run(['settings/main'], write);
  if (!failed.length) await run(dels, function (p) { return GJ_backup.remove(p); });
  /* controllo: rileggo tutto dal server e confronto campo per campo con il backup */
  msg.textContent = 'Controllo sul server…';
  var fin = null, finErr = null;
  try { fin = await GJ_backup.remote(); GJ_backup.adopt(fin); } catch (e) { finErr = e; }
  var wrong = fin ? Object.keys(bk.docs).filter(function (p) { return bkCanon(fin.docs[p]) !== bkCanon(bk.docs[p]); }) : [];
  var extra = fin && mode === 'replace' ? Object.keys(fin.docs).concat(fin.bad).filter(function (p) { return BK_PATH.test(p) && !(p in bk.docs); }) : [];
  if (empty && fin && !failed.length && !wrong.length && !extra.length) {
    msg.textContent = 'Azzero i traguardi personali…';
    try { await GJ_backup.resetAchievements(resetId); }
    catch (e) { failed.push('traguardi personali: ' + bkErr(e)); }
  }
  bkPending = null; bkClearBox();
  var nl = Object.keys(loc).length;
  if (!fin || failed.length || wrong.length || extra.length) {
    msg.textContent = 'Ripristino incompleto. '
      + (fin ? 'Controllo sul server: ' + bkN(wrong.length, 'voce del backup mancante o diversa', 'voci del backup mancanti o diverse') + (mode === 'replace' ? ', ' + bkN(extra.length, 'voce in più', 'voci in più') + (extra.length ? ' (' + extra.slice(0, 3).join(', ') + (extra.length > 3 ? '…' : '') + ', forse aggiunte da un altro dispositivo durante il ripristino)' : '') : '') + '.'
        : 'Non sono riuscito a rileggere il server per il controllo (' + bkErr(finErr) + ').')
      + (failed.length ? ' ' + bkN(failed.length, 'operazione non confermata', 'operazioni non confermate') + ' dal server: ' + failed.slice(0, 2).join('; ') + (failed.length > 2 ? '…' : '') + '.' : '')
      + ' Il backup non è cambiato e il ripristino resta in sospeso in questo browser, anche se chiudi la pagina: con «Riprendi il ripristino» rifaccio solo quello che sul server non corrisponde ancora.';
    var R = null; try { R = await GJ_backup.pending(); } catch (e) {}
    if (R) bkResumeBox(R);
  } else {
    GJ_backup.setPending(null); if (window.GJFriends && GJFriends.riparti) GJFriends.riparti();
    msg.textContent = 'Ripristino completato e controllato sul server: ' + Object.keys(bk.docs).length + ' voci identiche al backup (' + bkN(writes.length, 'scritta', 'scritte') + ', ' + bkN(df.uguali.length, 'già uguale', 'già uguali') + (dels.length ? ', ' + bkN(dels.length, 'cancellata', 'cancellate') : '') + ').'
      + (empty ? ' Punti e traguardi personali azzerati.' : '')
      + (nl ? ' ' + nl + (nl === 1 ? ' voce che su questo dispositivo era diversa dal server è' : ' voci che su questo dispositivo erano diverse dal server sono') + ' nella copia di sicurezza appena scaricata, sezione «diverseDalServer»' + (queued ? ', e le modifiche che erano in attesa sono in Profilo → «Modifiche non salvate»' : '') + '.' : '');
  }
  try { renderAll(); } catch (e) {}
}
async function bkResume() {
  var R = null; try { R = await GJ_backup.pending(); } catch (e) {}
  if (!R || !R.bk) return;
  var r = await bkRead(JSON.stringify(R.bk));
  if (r.error) { $('#bk-msg').textContent = 'Il backup conservato per riprendere non è più valido (' + r.error + '): scegli di nuovo il file.'; return; }
  bkPending = { bk: r.bk, resetId: R.resetId }; return bkApply(R.mode);
}
function bkDrop() {
  if (bkApplying) return;
  if (!confirm('Lasci perdere il ripristino in sospeso? Sul server restano i dati come sono adesso, compreso quello che il ripristino ha già scritto.')) return;
  GJ_backup.setPending(null); bkClearBox();
  $('#bk-msg').textContent = 'Ripristino in sospeso annullato. Sul server restano i dati come sono adesso.';
}
window.GJ_bk = { read: bkRead, canon: bkCanon, build: bkBuild, diff: bkDiff, localOnly: bkLocalOnly };

