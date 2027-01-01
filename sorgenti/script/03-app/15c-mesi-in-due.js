/* ===================== Amici › Confronto › Mese e Anno =====================
   I conti e la storia sono in 14h-in-due.js. Qui si leggono i mesi dell'amico, si pubblicano i propri e si disegna la pagina.
   - Ogni telefono ripubblica da sé gli ultimi 14 giorni (15-amici-e-sfide.js). I mesi passati si mostrano solo se lo si sceglie
     («Anche i mesi passati»): stessa forma, stesso posto (friendShares/{uid}/days), quindi nessuna regola nuova di Firestore. Spegnendo
     si cambia revisione, e tutto quello che c'era prima non si legge più.
   - settings/amici, privato: mesi (sì, no, oppure manca se non si è ancora deciso), e per ogni mese pubblicato l'impronta dei suoi giorni
     (rev, h). Si riscrive solo quello che è cambiato: chi non corregge il passato non scrive niente.
   - Chi non ha ancora deciso resta come prima: i giorni già mostrati si vedono ancora. Chi dice no mostra quattordici giorni e basta: quelli
     che ne escono si cancellano.
   - I mesi letti restano sul telefono (gj-mesi-{uid}). Un mese finito si rilegge con un giorno solo: se non è stato riscritto, è uguale. */
var Mesi = null;
function creaMesi(X) {
  var I = GJInDue, TUTTO = { calories: true, macros: true, steps: true, workouts: true, weight: true }, uid = null, giro = 0, mem = {}, versione = 0, corsa = null, ultima = {}, dopo = 0, sonde = {}, pub = { t: 0, corre: false, visto: null, rev: '', h: {}, pulito: '' }, tengo = {}, salvaT = 0;
  /* quello che si guarda: finché non si sceglie è il mese di adesso (nei primi sei giorni quello appena finito) */
  var sel = { mese: null, suo: null, anno: null }, libro = null;

  /* ---------- la memoria del telefono ---------- */
  function chiave() { return 'gj-mesi-' + uid; }
  function ms(t) { return t && typeof t.toMillis === 'function' ? t.toMillis() : 0; }
  function ricorda() {
    clearTimeout(salvaT); if (!uid || window.GJ_PROVA) return; salvaT = setTimeout(function () {
      var L = []; Object.keys(mem).forEach(function (u) { Object.keys(mem[u].m).forEach(function (k) { L.push([mem[u].m[k].t, u, k]); }); }); L.sort(function (a, b) { return b[0] - a[0]; }); L.slice(60).forEach(function (x) { delete mem[x[1]].m[x[2]]; });
      try { localStorage.setItem(chiave(), JSON.stringify({ v: 1, a: mem })); } catch (e) {}
    }, 400);
  }
  function collega(id) { if (uid === id) return; giro++; corsa = null; mem = {}; sonde = {}; ultima = {}; tengo = {}; pub.visto = null; pub.rev = ''; pub.h = {}; pub.pulito = ''; clearTimeout(pub.t); clearTimeout(salvaT); clearTimeout(dopo); dopo = 0; libro = null; sel = { mese: null, suo: null, anno: null }; uid = id || null; if (uid) try { var x = JSON.parse(localStorage.getItem(chiave()) || 'null'); if (x && x.v === 1 && x.a) mem = x.a; } catch (e) {} }
  function togli(u) { delete mem[u]; versione++; ricorda(); }

  /* ---------- i mesi dell'amico ---------- */
  /* un giorno: { x: com'è, s: quando è stato scritto }, null se non c'è, undefined se manca la rete */
  function giornata(u, d, rev) { return X.fs().doc('friendShares/' + u + '/days/' + d).get({ source: 'server' }).then(function (s) { var x = s.exists ? s.data() : null; return x && x.revision === rev ? { x: x, s: ms(x.updatedAt) } : null; }, function (e) { return /permission-denied/.test(e && e.code || '') ? null : undefined; }); }
  async function prendi(u, D, rev) { var L = await Promise.all(D.map(function (d) { return giornata(u, d, rev); })); if (L.some(function (x) { return x === undefined; })) throw new Error('rete'); return L; }
  /* in un mese mostrato ci sono tutti i giorni, dal primo dell'amico in poi: ne bastano tre per sapere se c'è */
  async function esiste(u, k, rev) { var t = todayStr(), D = (k === t.slice(0, 7) ? [t, piuG(t, -1), k + '-01'] : [I.fine(k), k + '-15', k + '-01']).filter(function (d) { return d.slice(0, 7) === k; }); for (var i = 0; i < D.length; i++) if ((await prendi(u, [D[i]], rev))[0]) return true; return false; }
  async function leggiMese(u, rev, agg, k, v) {
    var t = todayStr(), G = I.giorniDi(k, t), n = { agg: agg, gg: t, t: Date.now(), g: {}, primo: '', s: 0 }, metti = function (D, L) { D.forEach(function (d, i) { n.g[d] = L[i] ? I.stringi(L[i].x) : 0; }); };
    if (v && v.primo) {
      /* il primo giorno è uguale a prima, e dove non c'era niente non c'è ancora niente: il mese non è stato riscritto né allungato, mancano solo i
         giorni che si muovono da soli */
      var no = Object.keys(v.g).filter(function (d) { return !v.g[d]; }).sort(), spie = [v.primo, no.filter(function (d) { return d < v.primo; }).pop(), no.filter(function (d) { return d > v.primo; }).pop()].filter(Boolean), p = await prendi(u, spie, rev); if (p[0] && p[0].s === v.s && !p[1] && !p[2]) { var D = I.daRileggere(v.gg, v.g, G).filter(function (d) { return d !== v.primo; }), L0 = await prendi(u, D, rev); n.g = Object.assign({}, v.g); metti(D, L0); n.primo = v.primo; n.s = v.s; return n; }
    } else if (k < t.slice(0, 7) && !await esiste(u, k, rev)) return n;
    var L = await prendi(u, G, rev); metti(G, L); G.some(function (d, i) { if (!L[i]) return false; n.primo = d; n.s = L[i].s; return true; }); return n;
  }
  /* un mese vuoto si ricontrolla ogni minuto, o subito se l'amico stava scrivendo mentre lo si leggeva: potrebbe averlo appena mostrato */
  function vecchio(m, agg, k) { return !m || m.agg !== agg && (!!m.primo || k >= todayStr().slice(0, 7) || agg - m.t < 120000 || Date.now() - m.t > 60000); }
  /* quanto c'è già di quello che serve; quello che manca si va a prendere */
  function serve(u, cfg, K) {
    var rev = cfg.revision, agg = ms(cfg.updatedAt), r = mem[u]; if (!r || r.rev !== rev) { r = mem[u] = { rev: rev, m: {} }; versione++; }
    var V = K.filter(function (k) { return vecchio(r.m[k], agg, k); }), manca = K.filter(function (k) { return !r.m[k]; }); if (V.length) carica(u, rev, agg, V, !manca.length); else if (!dopo && K.some(function (k) { return r.m[k].agg !== agg; })) dopo = setTimeout(function () { dopo = 0; X.cambiato(); }, 61000);
    /* viva: quello che si vede viene dalla memoria del telefono, e lo si sta ricontrollando */
    return { viva: !!V.length && !!corsa && corsa.u === u && corsa.id === [u, rev, agg].join('|') && !corsa.errore, pronto: !manca.length, fatti: K.length - manca.length, tutti: K.length, errore: manca.length && corsa && corsa.u === u && corsa.errore };
  }
  /* chi sta scrivendo il diario pubblica a ogni modifica: quello che si vede già si rinfresca al massimo ogni mezzo minuto; se non c'è ancora niente da
     vedere, dopo cinque secondi */
  function carica(u, rev, agg, K, sfondo) {
    /* mentre i mesi arrivano la pagina si ridisegna e richiede quelli che mancano: sono già in viaggio, non se ne fa partire un'altra */
    var id = [u, rev, agg].join('|'), pausa = (K.some(function (k) { return mem[u].m[k] && mem[u].m[k].primo; }) ? 30000 : 5000) - (Date.now() - (ultima[u] || 0)); if (corsa && corsa.id === id && K.every(function (k) { return corsa.tutti[k]; })) return;
    if (sfondo && pausa > 0) { if (!dopo) dopo = setTimeout(function () { dopo = 0; X.cambiato(); }, pausa + 50); return; }
    var c = { id: id, u: u, errore: false, tutti: {} }, g = giro, coda = K.slice().sort().reverse(); K.forEach(function (k) { c.tutti[k] = 1; }); corsa = c; ultima[u] = Date.now();
    async function lavora() {
      while (coda.length && corsa === c && g === giro) {
        var k = coda.shift(), n; try { n = await leggiMese(u, rev, agg, k, mem[u] && mem[u].rev === rev ? mem[u].m[k] : null); } catch (e) { c.errore = true; if (g === giro && corsa === c) X.cambiato(); return; }
        if (g !== giro || !mem[u] || mem[u].rev !== rev) return; mem[u].m[k] = n; versione++; ricorda(); if (corsa === c) X.cambiato();
      }
    }
    lavora(); lavora();
  }
  function riprova() { corsa = null; ultima = {}; sonde = {}; Object.keys(mem).forEach(function (u) { Object.keys(mem[u].m).forEach(function (k) { if (!mem[u].m[k].primo) mem[u].m[k].t = 0; }); }); X.cambiato(); }

  /* ---------- i propri giorni, con la stessa forma ---------- */
  function mie(k) {
    if (tengo.days !== state.days || tengo.work !== state.workouts || tengo.E !== state.E || tengo.t !== todayStr()) tengo = { days: state.days, work: state.workouts, E: state.E, t: todayStr(), m: {} }; if (tengo.m[k]) return tengo.m[k];
    var P = X.giornate(TUTTO), primo = primoGiornoDati(), o = {}; I.giorniDi(k, todayStr()).forEach(function (d) { if (primo && d >= primo) o[d] = P(d); }); return (tengo.m[k] = o);
  }
  function scelta() {
    var base = monthToShow(); if (X.anno()) { var y = sel.anno || base.slice(0, 4); return { a: y, b: y, anno: true }; } var a = sel.mese || base; return { a: a, b: sel.suo || a, diversi: !!sel.suo };
  }
  function corto(n) { n = String(n || 'Amico'); return n.length > 11 && n.indexOf(' ') > 0 ? n.split(' ')[0] : n; }
  function confronta(a, cfg, ka, kb) {
    var k = JSON.stringify([a, cfg.revision, cfg.prefs, ka, kb, versione]), M = mie(ka); if (tengo.q && tengo.q.k === k && tengo.q.M === M) return tengo.q.C;
    var giorni = {}; I.mesiDi(kb, todayStr()).forEach(function (m) { var v = mem[a.uid] && mem[a.uid].rev === cfg.revision && mem[a.uid].m[m]; if (v) Object.keys(v.g).forEach(function (d) { if (v.g[d]) giorni[d] = I.allarga(d, v.g[d]); }); });
    var C = I.confronta({ oggi: todayStr(), nome: corto(a.nome), prefs: cfg.prefs, a: { k: ka, giorni: M }, b: { k: kb, giorni: giorni } }); tengo.q = { k: k, M: M, C: C }; return C;
  }

  /* ---------- la pagina ---------- */
  function foto(a, io, cls) { return io ? X.mio(cls) : X.suo(a.uid, a.nome, cls); }
  function freccia(v, spenta, voce) { return '<button type="button" class="tat-fr" data-mesi="sposta:' + v + '" aria-label="' + voce + '"' + (spenta ? ' disabled' : '') + '>' + (v < 0 ? '‹' : '›') + '</button>'; }
  var GIU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg>';
  /* i mesi miei, dal primo a quello di adesso */
  function limiti(anno) { var n = anno ? 4 : 7, p = primoGiornoDati(); return [(p || todayStr()).slice(0, n), todayStr().slice(0, n)]; }
  function comandi(a) {
    var p = scelta(), L = limiti(p.anno), t = I.titolo(p.a), lato = function (q, chi, k) { return '<button type="button" data-mesi="scegli:' + q + '" aria-label="' + esc(chi) + ': ' + I.titolo(k) + '. Cambia mese"><small>' + esc(chi) + '</small><b>' + I.titolo(k) + '</b>' + GIU + '</button>'; };
    if (p.diversi) return '<div class="tat-nav is-due">' + lato('a', 'Tu', p.a) + lato('b', corto(a.nome), p.b) + '</div><button type="button" class="tat-link" data-mesi="stesso">Torna allo stesso mese</button>';
    return '<div class="tat-nav">' + freccia(-1, p.a <= L[0], p.anno ? 'Anno prima' : 'Mese prima') + (p.anno ? '<b class="tat-nome" aria-live="polite">' + t + '</b>' : '<button type="button" class="tat-nome" data-mesi="scegli:a" aria-label="' + t + '. Scegli un altro mese"><span>' + t + '</span>' + GIU + '</button>') + freccia(1, p.a >= L[1], p.anno ? 'Anno dopo' : 'Mese dopo') + '</div>';
  }
  function scheda(t, sotto, h, cls) { return '<section class="gg-card sfd-c' + (cls ? ' ' + cls : '') + '"><header><h3>' + t + '</h3><em>' + (sotto || '') + '</em></header>' + h + '</section>'; }
  function avviso(a, t, d, b) { return '<section class="gg-card sfd-c tat-vuoto"><div class="tat-facce">' + foto(a, true) + foto(a) + '</div><h3>' + t + '</h3><p>' + d + '</p>' + (b || '') + '</section>'; }
  function bottone(k, t, primo) { return '<button type="button" class="gg-btn' + (primo ? ' gg-primary' : '') + '" data-mesi="' + k + '">' + t + '</button>'; }
  function guarda(a, p) { return '<button type="button" class="wrb-go" data-month-open="amico:' + esc(a.uid) + ':' + p.a + (p.b !== p.a ? '~' + p.b : '') + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.800a1 1 0 0 0 1.500.9l10-6.400a1 1 0 0 0 0-1.700L10 4.700a1 1 0 0 0-1.500.9z"/></svg>Guarda il paragone</button>'; }
  /* il manifesto: le due facce, quante voci ha vinto ognuno, e la storia da guardare */
  function manifesto(a, p, C, viva) {
    var F = I.frase(C), P = C.punti, chi = function (io, n, su) { return '<div class="wrs-p ' + (io ? 'is-me' : 'is-pe') + '"><span class="wrs-f">' + foto(a, io) + (su ? '<i aria-hidden="true">👑</i>' : '') + '</span><b>' + (io ? 'Tu' : esc(C.nome)) + '</b><strong>' + n + '</strong></div>'; };
    return '<section class="wrs is-due" aria-label="Tu e ' + esc(C.nome) + ', ' + I.titolo(p.a) + '"><p class="wrs-capo"><span>' + (C.stesso ? I.titolo(p.a) : 'Un mese a testa') + '</span><em role="status">' + (viva ? 'Aggiorno…' : I.quanti(C.n, 'giorno', 'giorni')) + '</em></p><div class="wrs-due">' + chi(true, P[0], P[0] > P[1]) + '<span class="wrs-vs" aria-hidden="true">VS</span>' + chi(false, P[1], P[1] > P[0]) + '</div><p class="wrs-dice"><b>' + esc(F[0]) + '</b>' + (F[1] ? ' ' + esc(F[1]) : '') + '</p>' + (C.n >= 3 && C.voci.length ? guarda(a, p) : '') + '</section>';
  }
  /* testa a testa, come le statistiche di una partita: il numero di chi vince è acceso */
  function riga(x, barra) {
    var mx = barra ? Math.max(x.v[0], x.v[1]) || 1 : 0, num = function (i) { return '<b class="' + (i ? 'is-pe' : 'is-me') + (x.vince === 'ab'[i] ? ' su' : '') + '">' + esc(x.testi[i]) + (x.sotto[i] ? '<small>' + esc(x.sotto[i]) + '</small>' : '') + '</b>'; }, met = function (i) { return '<i class="' + (i ? 'is-pe' : 'is-me') + '"><u style="width:' + Math.max(x.v[i] ? 4 : 0, Math.round(x.v[i] / mx * 100)) + '%"></u></i>'; };
    return '<li>' + num(0) + '<div><span>' + prSvg(x.ic) + esc(x.breve) + '</span>' + (barra ? '<p aria-hidden="true">' + met(0) + met(1) + '</p>' : '') + '</div>' + num(1) + '</li>';
  }
  function tabella(C) {
    return (C.voci.length ? scheda('Testa a testa', 'Un punto per voce', '<ul class="tat-voci">' + C.voci.map(function (x) { return riga(x, true); }).join('') + '</ul>') : '') + (C.fuori.length ? scheda('Fuori gara', 'Ognuno ha i suoi', '<ul class="tat-voci">' + C.fuori.map(function (x) { return riga(x); }).join('') + '</ul>') : '');
  }
  function conta(a, C) { var v = C.vinti, n = function (io, x) { return '<span class="' + (io ? 'is-me' : 'is-pe') + '">' + foto(a, io) + '<b>' + x + '</b></span>'; }; return '<div class="tat-conta" aria-label="Tu ' + v.a + ', ' + esc(C.nome) + ' ' + v.b + ', pari ' + v.pari + '">' + n(true, v.a) + (v.pari ? '<em>' + v.pari + ' pari</em>' : '') + n(false, v.b) + '</div>'; }
  /* ogni giorno ha il colore di chi l'ha vinto */
  function giorni(a, C) {
    var vuoti = (parseD(C.cal[0].d).getDay() + 6) % 7, dice = { a: 'hai vinto tu', b: 'ha vinto ' + C.nome, pari: 'pari', niente: 'nessun punto', oggi: 'è oggi, ancora aperto', dopo: 'deve ancora arrivare', ignoto: 'mancano i dati' };
    return scheda('Giorno per giorno', '', conta(a, C) + '<div class="tat-cal"><span>L</span><span>M</span><span>M</span><span>G</span><span>V</span><span>S</span><span>D</span>' + new Array(vuoti + 1).join('<i></i>') + C.cal.map(function (g) { var no = g.chi === 'dopo' || g.chi === 'ignoto'; return '<button type="button" class="' + ({ a: 'is-me', b: 'is-pe' }[g.chi] || 'is-' + g.chi) + '"' + (no ? ' disabled' : ' data-mesi="giorno:' + g.d + '"') + ' aria-label="' + esc(I.quando(g.d) + ': ' + dice[g.chi] + (/^(a|b|pari)$/.test(g.chi) ? ', ' + g.pa + ' a ' + g.pb : '')) + '">' + +g.d.slice(8) + '</button>'; }).join('') + '</div><p class="sfd-nota">Vince la giornata chi fa più punti, come nella sfida. Toccane una per vederla.</p>', 'tat-gg');
  }
  function mesi(a, C) {
    return scheda('Mese per mese', '', conta(a, C) + '<div class="tat-anno">' + C.mesi.map(function (m) { var si = m.n > 0; return '<button type="button" class="' + (si ? { a: 'is-me', b: 'is-pe', pari: 'is-pari' }[m.vince] || 'is-niente' : 'is-dopo') + '"' + (si ? ' data-mesi="apri:' + m.k + '"' : ' disabled') + ' aria-label="' + I.titolo(m.k) + (si ? ': tu ' + m.a + ', ' + esc(C.nome) + ' ' + m.b : ': niente da confrontare') + '"><small>' + cap(I.mese(m.k).slice(0, 3)) + '</small><b>' + (si ? m.a + '–' + m.b : '·') + '</b></button>'; }).join('') + '</div><p class="sfd-nota">I numeri sono le giornate vinte. Tocca un mese per aprirlo.</p>', 'tat-gg');
  }
  function insieme(C) {
    var n = C.insieme, v = GJRacconto.strada(n.km), L = []; if (n.passi) L.push('<div><b>' + I.f(n.passi) + '</b><p>passi in due' + (n.km >= 1 ? ', ' + I.f(n.km) + ' km. ' + (v ? v.frase : '') : '') + '</p></div>'); if (n.sedute) L.push('<div><b>' + I.f(n.sedute) + '</b><p>' + (n.sedute === 1 ? 'allenamento' : 'allenamenti') + ' in due</p></div>');
    return L.length ? scheda('Insieme', '', '<div class="tat-ins">' + L.join('') + '</div>') : '';
  }
  /* chi non mostra ancora i suoi mesi, qui lo può fare con un tocco */
  function invito(a) {
    if (!X.mostro() || acceso() || !state.amiciLetti) return '';
    return '<section class="gg-card sfd-c sfd-fai">' + prIc('calendario', '#FF9F0A') + '<div><h3>' + esc(corto(a.nome)) + ' vede solo i tuoi ultimi ' + (rifiutato() ? '14 ' : '') + 'giorni</h3><p>Mostra anche i mesi passati, così può fare lo stesso paragone.</p></div>' + bottone('accendi', 'Mostra i miei mesi', true) + '</section>';
  }
  function scrivi(a) { return bottone('scrivi', 'Manda un messaggio', true); }
  /* a: l'amico scelto; r: quello che si sa di lui (null: si sta leggendo) */
  function pagina(a, r) {
    var p = scelta(), n = esc(corto(a.nome)), sopra = '<div class="gg-root tat">' + comandi(a), chiudi = '</div>', quale = p.anno ? 'il ' + p.b : I.mese(p.b);
    if (!r) return sopra + (navigator.onLine === false ? avviso(a, 'Serve internet', 'Senza rete non posso leggere i dati di ' + n + '.', bottone('riprova', 'Riprova')) : avviso(a, 'Un attimo…', 'Cerco i dati di ' + n + '.')) + chiudi;
    if (r.error || !r.config) return sopra + avviso(a, 'Non riesco a leggere i dati di ' + n, esc(r.error || 'Per ora non li mostra.'), bottone('riprova', 'Riprova')) + chiudi;
    if (!r.config.enabled || !['calories', 'macros', 'steps', 'workouts', 'weight'].some(function (k) { return r.config.prefs[k]; })) return sopra + avviso(a, n + ' non mostra ancora i suoi dati', 'Quando li accende, qui vi vedete uno accanto all’altro.', scrivi(a)) + chiudi;
    var K = I.mesiDi(p.b, todayStr()), st = serve(a.uid, r.config, K);
    if (!st.pronto) return sopra + (st.errore ? avviso(a, 'Non riesco a leggere ' + quale + ' di ' + n, 'Controlla la connessione.', bottone('riprova', 'Riprova')) : avviso(a, 'Cerco ' + quale + ' di ' + n + '…', st.tutti > 1 ? st.fatti + ' mesi su ' + st.tutti + '.' : 'Ci vuole un attimo.', '<div class="pr-barra" role="progressbar" aria-valuemin="0" aria-valuemax="' + st.tutti + '" aria-valuenow="' + st.fatti + '"><i style="width:' + Math.max(8, Math.round(st.fatti / st.tutti * 100)) + '%"></i></div>')) + chiudi;
    var C = confronta(a, r.config, p.a, p.b), ora = p.b === todayStr().slice(0, p.b.length), in_ = cap(I.nel(p.b));
    if (C.vuoto === 'io') return sopra + avviso(a, cap(I.nel(p.a)) + ' non hai segnato niente', 'Scegli un altro ' + (p.anno ? 'anno' : 'mese') + ': qui servono anche i tuoi dati.') + chiudi;
    if (C.vuoto === 'lui') return sopra + avviso(a, ora ? n + ' non ha ancora segnato niente' : in_ + ' ' + n + ' non mostra niente', ora ? 'Appena segna qualcosa, lo trovi qui.' : 'O non usava ancora l’app, o non mostra i mesi passati: si accendono in Amici, Impostazioni.', ora ? '' : scrivi(a)) + invito(a) + chiudi;
    if (C.vuoto) return sopra + avviso(a, 'Nessun giorno in comune', 'Nei giorni in cui segnavi tu ' + n + ' non mostra niente, e viceversa.') + invito(a) + chiudi;
    var note = [I.giorniT(C), C.nascoste.length ? C.nome + ' non mostra ' + lista(C.nascoste) + '.' : ''].filter(Boolean);
    return sopra + '<div class="sf-griglia"><div>' + manifesto(a, p, C, st.viva) + (C.stesso ? p.anno ? mesi(a, C) : giorni(a, C) : '') + '</div><div>' + tabella(C) + insieme(C) + invito(a) + (note.length ? '<p class="sfd-nota tat-note">' + esc(note.join(' ')) + '</p>' : '') + '</div></div>' + chiudi;
  }
  function lista(L) { return L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1] : L[0]; }

  /* ---------- la finestra per scegliere il mese ---------- */
  function mieiGiorni(k) { var n = 0; state.days.forEach(function (g, d) { if (d.slice(0, 7) === k && (g.kcal > 0 || g.steps > 0 || g.weight > 0)) n++; }); return n; }
  function ce(a, k) { var c = X.cfg(), m = c && mem[a.uid] && mem[a.uid].rev === c.revision && mem[a.uid].m[k]; return m ? !!m.primo : sonde[a.uid + (c && c.revision) + k]; }
  /* di un anno intero: in quali mesi l'amico ha qualcosa */
  async function sonda(a, y) {
    var c = X.cfg(), g = giro; if (!c || !c.enabled) return; var K = I.mesiDi(y, todayStr()).filter(function (k) { return ce(a, k) === undefined; }).reverse();
    async function lavora() { while (K.length && g === giro) { var k = K.shift(), s; try { s = await esiste(a.uid, k, c.revision); } catch (e) { s = false; } sonde[a.uid + c.revision + k] = s; aggiornaLibro(); } }
    await Promise.all([lavora(), lavora(), lavora()]);
  }
  function libroHTML(a) {
    var q = libro.lato, p = scelta(), y = libro.anno, ora = todayStr().slice(0, 7), L = limiti(), n = corto(a.nome), scelto = q === 'b' ? p.b : p.a, primo = q === 'b' ? String(+L[1].slice(0, 4) - 2) : L[0].slice(0, 4);
    var h = '<div class="sfd-det tat-libro"><nav class="sfd-nav" aria-label="Scorri gli anni"><button type="button" class="gg-btn"' + (y > primo ? ' data-mesi="libro:-1"' : ' disabled') + ' aria-label="Anno prima">‹</button><b>' + y + '</b><button type="button" class="gg-btn"' + (y < L[1].slice(0, 4) ? ' data-mesi="libro:1"' : ' disabled') + ' aria-label="Anno dopo">›</button></nav><div class="tat-mesi">';
    for (var i = 1; i <= 12; i++) {
      var k = y + '-' + ('0' + i).slice(-2), io = k <= ora && mieiGiorni(k), lui = k <= ora ? ce(a, k) : false, t = '', si = false;
      if (k > ora) t = ''; else if (q === 'b') { si = !!lui; t = lui ? k === ora ? 'in corso' : 'ha i dati' : lui === undefined ? '…' : 'niente'; } else if (p.diversi) { si = io > 0; t = io ? I.quanti(io, 'giorno', 'giorni') : 'niente'; } else { si = io > 0; t = lui === undefined ? '…' : io && lui ? 'tutti e due' : io ? 'solo tu' : lui ? 'solo ' + n : 'niente'; }
      h += '<button type="button"' + (si ? ' data-mesi="mese:' + q + ':' + k + '"' : ' disabled') + ' aria-pressed="' + (k === scelto) + '"><b>' + cap(I.mese(k)) + '</b><small>' + esc(t) + '</small></button>';
    }
    return h + '</div>' + (p.diversi ? '' : '<button type="button" class="gg-btn" data-mesi="diversi">Scegli un mese a testa</button>') + '</div>';
  }
  function titoloLibro(a) { return libro.lato === 'b' ? 'Il mese di ' + corto(a.nome) : scelta().diversi ? 'Il tuo mese' : 'Quale mese?'; }
  function apriLibro(lato, anno) { var a = X.amico(); if (!a) return; libro = { lato: lato, anno: anno || (lato === 'b' ? scelta().b : scelta().a).slice(0, 4), uid: a.uid }; X.finestra(titoloLibro(a), libroHTML(a)); sonda(a, libro.anno); }
  function aggiornaLibro() { var e = document.querySelector('#gj-game-dialog .tat-libro'), a = X.amico(); if (!e || !libro || !a || a.uid !== libro.uid) return; var d = document.createElement('div'), f = document.activeElement, k = f && e.contains(f) && f.dataset.mesi; d.innerHTML = libroHTML(a); e.replaceWith(d.firstChild); if (k) { var b = document.querySelector('#gj-game-dialog [data-mesi="' + CSS.escape(k) + '"]'); if (b) b.focus({ preventScroll: true }); } }

  /* ---------- i propri mesi, per gli amici ---------- */
  function acceso() { return (state.amici || {}).mesi === true; }
  function rifiutato() { return (state.amici || {}).mesi === false; }
  function salva(n) { var o = Object.assign({}, state.amici || {}, n); state.amici = o; return saveDoc('settings/amici', o); }
  /* spegnendo cambia la revisione: dei giorni vecchi non si legge più niente, e si ripubblicano solo gli ultimi quattordici */
  function accendi(si) { if (!state.amiciLetti) return; salva(si ? { mesi: true } : { mesi: false, rev: '', h: {} }).catch(function () {}); pub.visto = null; if (si) coda(300); else X.nuovaRevisione().catch(function () { salva({ mesi: true }).catch(function () {}); X.rifai(); }); popup(); X.rifai(); }
  function coda(quando) { clearTimeout(pub.t); if (uid && (acceso() || rifiutato())) pub.t = setTimeout(acceso() ? pubblica : pulisci, quando || 6000); }
  async function pubblica() {
    /* durante un ripristino non si scrive niente: alla fine controlla che tutto sia identico alla copia */
    if (bkApplying) { coda(5000); return; } if (pub.corre || !uid || !state.amiciLetti || !acceso() || !X.posso()) return; var cfg = X.mia(); if (!cfg || !cfg.enabled) return;
    var chi = [uid, cfg.revision, state.days, state.workouts, state.piano, todayStr()], ferma = function () { var c = X.mia(); return uid !== chi[0] || !acceso() || !c || !c.enabled || c.revision !== chi[1] || !X.posso(); }; if (pub.visto && pub.visto.every(function (x, i) { return x === chi[i]; })) return;
    pub.corre = true;
    try {
      var fine = piuG(todayStr(), -I.FINESTRA), primo = primoGiornoDati(), P = X.giornate(cfg.prefs), s = state.amici || {}, h = s.rev === cfg.revision ? Object.assign({}, s.h) : {}, mio = pub.rev === cfg.revision ? pub.h : {}, con = {}, scritti = 0, d;
      if (primo) for (d = primo; d <= fine; d = piuG(d, 1)) if (haDati(d)) con[d.slice(0, 7)] = 1;
      /* un mese intero è stato cancellato (o si è ricominciato da zero): con una revisione nuova sparisce anche per gli amici. Un mese più avanti di questo
         invece l'ha pubblicato un altro dispositivo, per cui è già domani: non è una cancellazione */
      if (Object.keys(h).some(function (k) { return k <= fine.slice(0, 7) && !con[k]; })) { await salva({ rev: '', h: {} }); await X.nuovaRevisione(); return; }
      /* quello che questo dispositivo ha già scritto non lo riscrive, neanche se un altro ci ha messo qualcosa di diverso: due telefoni non devono rincorrersi */
      pub.rev = cfg.revision; pub.h = mio; var M = Object.keys(con).sort().reverse();
      for (var i = 0; i < M.length; i++) {
        var k = M[i], righe = []; for (d = k + '-01' < primo ? primo : k + '-01'; d <= fine && d.slice(0, 7) === k; d = piuG(d, 1)) righe.push(P(d));
        await new Promise(function (r) { setTimeout(r, 0); }); if (ferma()) return; var ora = righe.length + ':' + I.impronta(righe), v = String(h[k] || '').split(':'), n = +v[0]; if (h[k] === ora || mio[k] === ora) continue;
        /* se i giorni già pubblicati sono uguali si aggiungono solo i nuovi; se uno è cambiato si riscrive il mese, così chi lo legge se ne accorge dal primo giorno */
        var D = n && n < righe.length && I.impronta(righe.slice(0, n)) === v[1] ? righe.slice(n) : righe; for (var j = 0; j < D.length; j += 14) { if (ferma()) return; await X.scrivi(D.slice(j, j + 14), cfg.revision); } scritti += D.length; h[k] = mio[k] = ora;
      }
      if (ferma()) return; if (scritti) await X.avvisaAmici(); if (scritti || s.rev !== cfg.revision) await salva({ rev: cfg.revision, h: Object.assign(h, mio) }); pub.visto = chi;
    } catch (e) { /* senza rete si riprende al prossimo giro: riscrivere gli stessi giorni non cambia niente */ } finally { pub.corre = false; if (uid && acceso() && !pub.visto) coda(15000); }
  }
  /* chi ha detto no: una volta al giorno si cancellano i giorni usciti dai quattordici */
  async function pulisci() { var t = todayStr(), u = uid; if (bkApplying || !u || !rifiutato() || pub.pulito === t || !X.posso() || !X.mostro()) return; try { await X.cancellaPrima(piuG(t, 1 - I.FINESTRA)); if (u === uid) pub.pulito = t; } catch (e) {} }
  function piuG(d, n) { return GJFriendData.add(d, n); }
  function haDati(d) { var g = state.days.get(d); if (g && (g.kcal > 0 || g.steps > 0 || g.weight > 0 || g.st && g.st.kcal === 'zero_confermato')) return true; if (!tengo.sed || tengo.sed.w !== state.workouts) { tengo.sed = { w: state.workouts, d: {} }; state.workouts.forEach(function (w) { tengo.sed.d[w.date] = 1; }); } return !!tengo.sed.d[d]; }

  /* ---------- il pop-up: una volta sola, a chi mostra già i suoi dati e ha almeno due settimane di diario ---------- */
  function popup() {
    var pop = $('#am-pop'), k = 'gj-mesi-pop-' + uid, a = uid ? X.amici() : [], vuole = a.length > 0 && X.mostro() && !!state.amiciLetti && (state.amici || {}).mesi === undefined && !popLetto(k) && !pianoManca() && (primoGiornoDati() || '9') <= piuG(todayStr(), -I.FINESTRA), si = vuole && !X.aspetta() && state.tab !== 'amici' && !document.querySelector('#pn-pop.on,#sf-pop.on') && popLibero();
    /* adesso c'è altro davanti: si riprova fra poco */
    clearTimeout(state.amPopT); if (vuole && !si) state.amPopT = setTimeout(popup, 1800);
    if (!si) { if (pop && pop.classList.contains('on')) { pop.classList.remove('on'); setTimeout(function () { if (!pop.classList.contains('on')) pop.hidden = true; }, RM ? 0 : 300); } return; }
    if (!pop) { pop = document.createElement('div'); pop.id = 'am-pop'; pop.className = 'pn-pop am-pop tinta'; pop.hidden = true; pop.setAttribute('role', 'status'); document.body.appendChild(pop); } if (pop.classList.contains('on')) return;
    pop.innerHTML = '<div class="pn-pop-c"><i aria-hidden="true">' + prSvg('amici') + '</i><p><b>Paragona i tuoi mesi con ' + esc(a.length === 1 ? corto(a[0].nome) : 'gli amici') + '</b><span>I tuoi amici vedranno anche i tuoi mesi passati, non solo gli ultimi giorni: ' + X.cosa() + '.</span></p><button type="button" class="pn-pop-cta" data-mesi="pop:si">Mostrali e paragona</button><button type="button" class="pn-pop-x" data-mesi="pop:no" aria-label="Più tardi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
    pop.hidden = false; void pop.offsetWidth; pop.classList.add('on');
  }

  /* ---------- la storia ---------- */
  /* la chiave è «uid:2026-12», «uid:2026» o «uid:2026-11~2026-12» */
  function racconto(chiaveS, mioNome) {
    var x = chiaveS.split(':'), a = X.amico(), c = X.cfg(), k = String(x[1] || '').split('~'); if (!a || a.uid !== x[0] || !c || !mem[a.uid]) return null; var C = confronta(a, c, k[0], k[1] || k[0]), R = I.storia(C, { uid: a.uid, io: mioNome || '' }); if (!R) return null;
    R.colori = [['#C2400D', '#FF9250'], ['#1B62F5', '#4FA3FF']]; if (!mioNome) R.daFoto = racconto(chiaveS, X.nome()); return R;
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mesi]'); if (!b || b.disabled) return; var p = b.dataset.mesi.split(':'), k = p[0], v = p[1], s = scelta();
    if (k === 'sposta') { if (s.anno) sel.anno = I.sposta(s.a, +v); else sel.mese = I.sposta(s.a, +v); X.cambiato(); var n = document.querySelector('#friend-comparison [data-mesi="sposta:' + v + '"]'); if (n && n.disabled) n = n.parentNode.querySelector('button:not(:disabled)'); if (n) n.focus({ preventScroll: true }); }
    else if (k === 'scegli') apriLibro(v); else if (k === 'libro') { libro.anno = String(+libro.anno + +v); apriLibro(libro.lato, libro.anno); }
    else if (k === 'mese') { if (v === 'b') sel.suo = p[2]; else { if (!s.diversi) sel.suo = null; sel.mese = p[2]; } X.chiudi(); X.cambiato(); }
    else if (k === 'diversi') { sel.mese = s.a; sel.suo = s.b; X.chiudi(); X.cambiato(); apriLibro('b'); } else if (k === 'stesso') { sel.suo = null; X.cambiato(); }
    else if (k === 'giorno') X.giorno(v); else if (k === 'apri') { sel.mese = v; sel.suo = null; X.periodo('month'); } else if (k === 'riprova') { riprova(); X.rileggi(); }
    else if (k === 'accendi') { accendi(true); X.avvisa('Fatto: ora i tuoi amici possono paragonarsi con i tuoi mesi.'); } else if (k === 'scrivi') X.condividi('Su GymJourney possiamo paragonare i nostri mesi! Serve solo accendere «Mostra i miei dati» e «Anche i mesi passati»: Amici, poi Impostazioni.');
    else if (k === 'pop') { try { localStorage.setItem('gj-mesi-pop-' + uid, '1'); } catch (er) {} if (v === 'si') { accendi(true); X.vai(); } else popup(); }
  });
  return { collega: collega, pagina: pagina, togli: togli, racconto: racconto, accendi: accendi, acceso: acceso, rifiutato: rifiutato, coda: coda, popup: popup, riprova: riprova, scelta: scelta };
}
function subscribeAmici(fail) { db.doc('settings/amici').onSnapshot(function (s) { state.amici = s.exists ? s.data() : {}; state.amiciLetti = true; if (Mesi) { Mesi.coda(); Mesi.popup(); } if (window.GJFriends && GJFriends.rifai) GJFriends.rifai(); }, fail); }
