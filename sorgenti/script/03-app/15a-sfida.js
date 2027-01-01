/* ===================== la sfida della settimana: i dati, la pagina, la riga in Oggi =====================
   Le regole sono in 14g-sfida.js. Qui si leggono i giorni che gli amici mostrano già, si tiene l'albo d'oro e si disegna.
   Nessuno deve fare niente: chi mostra i suoi dati è in gara, ogni lunedì se ne apre una nuova e quella finita va nell'albo.
   - Ogni amico pubblica da solo gli ultimi 14 giorni (friendShares): bastano questa settimana e quella prima. Si leggono solo quando il suo
     riepilogo è cambiato, e restano sul telefono: riaprendo l'app la sfida c'è subito, e i limiti gratuiti non si toccano.
   - L'albo sta in settings/sfide, privato: una voce per settimana, con il lunedì come nome. Ognuno scrive il suo, e vengono uguali. */
var Sfida = null;
function creaSfida(X) {
  var S = GJSfida, TUTTO = { calories: true, steps: true, workouts: true }, uid = null, giro = 0, vivi = {}, mem = {}, versione = 0, memo = null, rifa = false, dal = 0;
  var NOMI = { diario: ['Diario', 'diario', '#30D158'], centro: ['Calorie', 'obiettivo', '#FF4D7A'], passi: ['Passi', 'passi', '#1FD6F5'], palestra: ['Palestra', 'seduta', '#A578FF'] };

  /* ---------- i giorni degli amici ---------- */
  function chiave() { return 'gj-sfida-' + uid; }
  function ricorda() { if (!uid || window.GJ_PROVA) return; try { localStorage.setItem(chiave(), JSON.stringify({ v: 1, a: mem })); } catch (e) {} }
  function ripesca() { try { var x = JSON.parse(localStorage.getItem(chiave()) || 'null'); return x && x.v === 1 && x.a || {}; } catch (e) { return {}; } }
  function cambiato() { versione++; X.cambiato(); }
  function ms(t) { return t && typeof t.toMillis === 'function' ? t.toMillis() : 0; }
  function inizio(d) { return parseD(d).getTime(); }
  function scollega() { giro++; Object.keys(vivi).forEach(lascia); vivi = {}; mem = {}; uid = null; memo = null; }
  function lascia(u) { if (!vivi[u]) return; vivi[u].off(); clearTimeout(vivi[u].t); delete vivi[u]; }
  function collega(id) { if (uid === id) return; scollega(); uid = id || null; dal = Date.now(); if (uid) { mem = ripesca(); segui(); } }
  /* si guardano tutti gli amici, e nessun altro */
  function segui() { var L = uid && X.fs() ? X.amici().slice(0, 30) : [], ci = {}; L.forEach(function (a) { ci[a.uid] = 1; if (!vivi[a.uid]) guarda(a.uid); }); Object.keys(vivi).forEach(function (u) { if (!ci[u]) lascia(u); }); versione++; }
  function dimentica(u) { lascia(u); delete mem[u]; ricorda(); versione++; }
  function guarda(u) {
    var g = giro, fs = X.fs(), v = vivi[u] = { off: function () {}, t: 0, quando: 0, pronto: false }, mio = function () { return g === giro && vivi[u] === v; };
    v.off = fs.doc('friendShares/' + u).onSnapshot({ includeMetadataChanges: true }, function (s) {
      if (!mio() || s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites)) return;
      var c = s.exists ? s.data() : null, r = mem[u] || (mem[u] = { g: {} }), p = c && c.prefs || {}; r.agg = ms(c && c.updatedAt); r.on = !!(c && c.enabled); r.pr = { calories: !!p.calories, steps: !!p.steps, workouts: !!p.workouts };
      if (!r.on) { r.g = {}; r.rev = ''; r.letto = 0; v.pronto = true; ricorda(); cambiato(); return; }
      if (r.rev !== c.revision) { r.g = {}; r.rev = c.revision; r.letto = 0; r.pl = ''; }
      if (serve(r)) presto(u); else { v.pronto = true; cambiato(); }
    }, function () { if (!mio()) return; v.off = function () {}; v.pronto = true; delete mem[u]; ricorda(); cambiato(); });
    /* chi ha spento la sfida, la sua cornice e il suo titolo */
    fs.doc('sparkGameMembers/' + u).get({ source: 'server' }).then(function (s) { if (!mio()) return; var d = s.exists ? s.data() : {}, r = mem[u] || (mem[u] = { g: {} }); r.fuori = d.enabled === false; r.cornice = d.frame || 'base'; r.titolo = d.title || ''; ricorda(); cambiato(); }, function () {});
  }
  function serve(r) { return r.on && (r.letto !== r.agg || r.sett !== S.lunedi(todayStr())); }
  /* chi sta scrivendo il diario pubblica a ogni modifica: si rilegge al massimo ogni mezzo minuto. Chi ha appena acceso i suoi dati, invece, li sta
     ancora pubblicando: se la prima volta non c'era niente si torna subito a guardare */
  function presto(u) { var v = vivi[u]; if (!v || v.t) return; v.t = setTimeout(function () { leggi(u); }, Math.max(0, (v.vuoto ? 2500 : 30000) - (Date.now() - v.quando))); }
  function snella(x) { var o = {}; if (x.calories) o.calories = { value: x.calories.value, target: x.calories.target, state: x.calories.state }; if (x.steps) o.steps = { value: x.steps.value }; if (x.workouts != null) o.workouts = x.workouts; return o; }
  function giornata(u, d, rev) { return X.fs().doc('friendShares/' + u + '/days/' + d).get({ source: 'server' }).then(function (s) { var x = s.exists ? s.data() : null; return x && x.revision === rev ? snella(x) : null; }, function (e) { return /permission-denied/.test(e && e.code || '') ? null : undefined; }); }
  function leggi(u) {
    var g = giro, v = vivi[u], r = mem[u]; if (!v) return; v.t = 0; if (!r || !r.on) return; v.quando = Date.now();
    /* la settimana prima si rilegge una volta al giorno: un dato corretto in ritardo deve contare */
    var t = todayStr(), l = S.lunedi(t), p = S.piu(l, -7), agg = r.agg, rev = r.rev, prima = r.pl !== p || r.pg !== t, D = []; for (var d = prima ? p : l; d <= t; d = S.piu(d, 1)) D.push(d);
    Promise.all(D.map(function (x) { return giornata(u, x, rev); })).then(function (L) {
      if (g !== giro || vivi[u] !== v || mem[u] !== r || r.rev !== rev) return; var n = {}, male = false; Object.keys(r.g).forEach(function (x) { if (x >= p && x <= t) n[x] = r.g[x]; });
      L.forEach(function (x, i) { if (x === undefined) male = true; else if (x) n[D[i]] = x; else delete n[D[i]]; }); r.g = n; v.pronto = true; v.vuoto = !Object.keys(n).length;
      if (!male) { r.letto = agg; r.sett = l; if (prima && !v.vuoto) { r.pl = p; r.pg = t; } } ricorda(); cambiato(); if (serve(r) && !male) presto(u);
    });
  }
  /* passa la mezzanotte, o arriva lunedì, con l'app aperta */
  setInterval(function () { if (uid && document.visibilityState === 'visible') Object.keys(vivi).forEach(function (u) { if (mem[u] && serve(mem[u])) presto(u); }); }, 60000);

  /* ---------- il quadro di adesso ---------- */
  function righe(l, t, riga) { return S.settimana(l).map(function (d) { return d <= t ? riga(d) : null; }); }
  function modello() {
    var t = todayStr(), am = X.amici(), pr = X.mostro(), chi = JSON.stringify([t, versione, pr, X.partecipo(), am, uid]);
    if (memo && memo.chi === chi && memo.E === state.E && memo.days === state.days && memo.work === state.workouts && memo.albo === state.sfide) return memo.m;
    var l = S.lunedi(t), p = S.piu(l, -7), i = S.dist(l, t), T = S.tema(l), io = { uid: 'me', io: true, nome: 'Tu' }, mie = X.giornate(pr || TUTTO), s = state.sfide || {};
    io.righe = righe(l, t, mie); io.ieri = righe(p, t, mie); io.voci = S.vociDi(pr || TUTTO, io.righe.concat(io.ieri)); io.P = S.persona(io.righe, io.voci, T, i); io.qui = S.persona(io.ieri, io.voci, T, i);
    var amici = am.map(function (a) {
      var r = mem[a.uid], v = vivi[a.uid], x = { uid: a.uid, nome: corto(a.nome), intero: a.nome, cornice: r && r.cornice, titolo: r && r.titolo || '', agg: r && r.agg || 0, stato: 'gara' }; if (!r || r.agg == null || !r.letto && r.on && !(v && v.pronto)) { x.stato = 'attesa'; return x; }
      if (r.fuori) x.stato = 'fuori'; else if (!r.on) x.stato = 'nascosto'; if (x.stato !== 'gara') return x;
      x.righe = righe(l, t, function (d) { return r.g[d] || null; }); x.ieri = righe(p, t, function (d) { return r.g[d] || null; }); x.voci = S.vociDi(r.pr, x.righe.concat(x.ieri));
      if (!S.giochi(x.voci)) { x.stato = 'nascosto'; return x; } x.P = S.persona(x.righe, x.voci, T, i); if (!x.P.attivo && !S.persona(x.ieri, x.voci, T).attivo) x.stato = 'fermo'; return x;
    });
    var gara = amici.filter(function (a) { return a.stato === 'gara'; }), dentro = !!pr && S.giochi(io.voci) && X.partecipo(), m = { t: t, l: l, p: p, i: i, T: T, io: io, amici: amici, pronti: gara, gara: dentro ? gara : [], dentro: dentro, s: s };
    m.C = S.classifica([io].concat(m.gara)); m.G = S.giornate(m.C); m.albo = S.albo(s, am.map(function (a) { return a.uid; })); memo = { chi: chi, E: state.E, days: state.days, work: state.workouts, albo: state.sfide, m: m }; return m;
  }
  function corto(n) { n = String(n || 'Amico'); return n.length > 11 && n.indexOf(' ') > 0 ? n.split(' ')[0] : n; }
  /* i totali di una settimana: dall'albo se c'è già, altrimenti dai giorni */
  function prima(m, a) { var W = m.s[m.p]; if (W && W.me && W.u && W.u[a.uid]) return [S.totali(W.me), S.totali(W.u[a.uid])]; var T = S.tema(m.p), x = S.persona(m.io.ieri, m.io.voci, T), y = S.persona(a.ieri, a.voci, T); return x.attivo && y.attivo ? [x, y] : [null, null]; }
  function missione(m, a) { var z = prima(m, a); return S.missione(m.T, m.io.P, a.P, z[0], z[1]); }
  function tuttiEDue(x, y) { return !!(x && y && S.leggi(x).piena && S.leggi(y).piena); }
  function serie(m, a) { return S.serie(m.t, function (d) { var l = S.lunedi(d), n = S.dist(l, d), W; if (l === m.l) return tuttiEDue(m.io.righe[n], a.righe[n]); if (l === m.p) return tuttiEDue(m.io.ieri[n], a.ieri[n]); W = m.s[l]; return !!(W && W.u && W.u[a.uid] && W.u[a.uid].i >> n & 1); }); }

  /* ---------- la settimana finita, e l'albo ---------- */
  function insieme(x, y) { var n = 0; for (var i = 0; i < 7; i++) if (tuttiEDue(x[i], y[i])) n |= 1 << i; return n; }
  function finita(l, mie, vociMie, altri, W0) {
    var T = S.tema(l), io = S.persona(mie, vociMie, T);
    return S.chiudi(T, io, altri.map(function (a) { var P = S.persona(a.righe, a.voci, T), z = W0 && W0.me && W0.u && W0.u[a.uid], M = S.missione(T, io, P, z ? S.totali(W0.me) : null, z ? S.totali(z) : null); return { uid: a.uid, P: P, insieme: insieme(mie, a.righe), missione: !!(M && M.fatta && P.attivo) }; }));
  }
  /* è definitiva quando chi ha giocato ha riaperto l'app dopo domenica, e comunque da mercoledì */
  function scorsa(m) {
    var A = m.gara.map(function (a) { return { uid: a.uid, nome: a.nome, agg: a.agg, righe: a.ieri, voci: a.voci }; }).filter(function (a) { return a.righe.some(function (r) { return r && S.leggi(r).qualcosa; }); }), W = A.length ? finita(m.p, m.io.ieri, m.io.voci, A, m.s[S.piu(m.p, -7)]) : null, mancano = A.filter(function (a) { return a.agg < inizio(m.l); });
    return W ? { W: W, mancano: mancano.map(function (a) { return a.nome; }), pronta: !mancano.length || m.i >= 2 } : null;
  }
  function salva(n) { var o = Object.assign({}, state.sfide || {}, n); state.sfide = o; versione++; return saveDoc('settings/sfide', o); }
  function posso() { return !!state.sfideLette && X.pronto(); }
  function uguale(a, b) { return JSON.stringify(a || null) === JSON.stringify(b || null); }
  /* a ogni dato nuovo: si chiude la settimana prima, e la prima volta si ricostruiscono quelle che gli amici si erano già mostrati */
  function aggiorna() {
    if (!uid || !posso()) return; var m = modello(), f = scorsa(m); if (!m.gara.length || m.amici.some(function (a) { return a.stato === 'attesa'; })) return;
    if (f && f.pronta && !uguale(f.W, m.s[m.p])) { var n = {}; n[m.p] = f.W; salva(n).catch(function () {}); }
    if (!m.s.indietro && !rifa) { rifa = true; indietro(m); }
  }
  function indietro(m) {
    var g = giro, me = uid, da = S.piu(m.p, -35), a = S.piu(m.p, -1), rev = X.revisione(), pr = X.mostro(), L = []; for (var l = da; l < m.p; l = S.piu(l, 7)) L.push(l);
    var giorni = []; for (var d = da; d <= a; d = S.piu(d, 1)) giorni.push(d); if (!pr) { rifa = false; return; }
    /* anche i miei giorni sono quelli pubblicati: così sul telefono dell'amico vengono gli stessi numeri */
    Promise.all([me].concat(m.gara.map(function (x) { return x.uid; })).map(function (u) { var r = u === me ? rev : mem[u] && mem[u].rev; return Promise.all(giorni.map(function (x) { return giornata(u, x, r); })); })).then(function (tutti) {
      if (g !== giro || !posso() || tutti.some(function (x) { return x.some(function (y) { return y === undefined; }); })) { rifa = false; return; }
      var n = { indietro: m.t }, s = state.sfide || {}, prec = null, conta = function (q) { return q.filter(function (r) { return r && S.leggi(r).qualcosa; }).length; };
      L.forEach(function (l, k) {
        var mie = tutti[0].slice(7 * k, 7 * k + 7), A = m.gara.map(function (x, j) { var q = tutti[j + 1].slice(7 * k, 7 * k + 7); return { uid: x.uid, righe: q, voci: S.vociDi(mem[x.uid].pr, q) }; }).filter(function (x) { return conta(x.righe) >= 3; });
        var W = s[l] || (conta(mie) >= 3 && A.length ? finita(l, mie, S.vociDi(pr, mie), A, prec) : null); if (W && !s[l]) n[l] = W; prec = W;
      }); salva(n).catch(function () {}); X.cambiato();
    }).catch(function () { rifa = false; });
  }
  /* la settimana finita di cui non si è ancora visto chi ha vinto */
  function daVedere() { if (!uid) return null; var m = modello(), W = m.s[m.p]; return m.dentro && W && W.u && m.albo.righe.length && m.albo.righe[0].l === m.p && String(m.s.visto || '') < m.p ? m.albo.righe[0] : null; }
  function visto(l) { if (posso() && String((state.sfide || {}).visto || '') < l) { salva({ visto: l }).catch(function () {}); X.cambiato(); } }
  /* le missioni riuscite valgono per tutti e due: chiave e giorno in cui sono finite */
  function squadre() { var s = state.sfide || {}, o = []; Object.keys(s).forEach(function (l) { var u = s[l] && s[l].u; if (u) Object.keys(u).forEach(function (x) { if (u[x].m) o.push({ id: l + '~' + x, ms: inizio(S.piu(l, 7)) }); }); }); return o; }
  /* chi va via dagli amici esce anche dall'albo */
  function togli(u) { dimentica(u); if (!posso()) return; var n = {}, s = state.sfide || {}; Object.keys(s).forEach(function (l) { if (!s[l] || !s[l].u || !s[l].u[u]) return; var W = JSON.parse(JSON.stringify(s[l])); delete W.u[u]; n[l] = W; }); if (Object.keys(n).length) salva(n).catch(function () {}); }

  /* ---------- i pezzi ---------- */
  function foto(x, cls) { return x.io ? X.mio(cls) : X.suo(x.uid, x.intero || x.nome, cls, x.cornice); }
  function lato(x) { return x.io ? 'is-me' : 'is-pe'; }
  function tratta(l) { var a = S.piu(l, 6); return (l.slice(5, 7) === a.slice(5, 7) ? String(+l.slice(8)) : fmtShort(l)) + ' – ' + fmtShort(a); }
  function vars(T) { return '--c1:' + T.c[0] + ';--c2:' + T.c[1]; }
  function maiu(d) { return cap(parseD(d).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })); }
  function cerca(m, u) { return m.C.filter(function (x) { return x.uid === u; })[0] || null; }
  function dice(f, ora) { return '<p class="wrs-dice">' + (ora ? '<strong>Sorpasso!</strong> ' : '') + '<b>' + esc(f[0]) + '</b>' + (f[1] ? ' ' + esc(f[1]) : '') + '</p>'; }
  function testa(m) { return '<p class="wrs-capo"><span>' + tratta(m.l) + '</span><em>' + S.finisce(m.t, m.l) + '</em></p><div class="wrs-nome"><i aria-hidden="true">' + m.T.e + '</i><div><h3>' + m.T.nome + '</h3><p>' + m.T.dice + '</p></div></div>'; }
  function faccia(x, primo, sotto, tocca) { var h = '<span class="wrs-f">' + foto(x) + (primo ? '<i aria-hidden="true">👑</i>' : '') + '</span><b>' + esc(x.nome) + '</b><strong>' + x.P.punti + '</strong>' + (sotto ? '<small>' + esc(sotto) + '</small>' : ''); return tocca ? '<button type="button" class="wrs-p ' + lato(x) + (primo ? ' is-primo' : '') + '" data-sfida="punti:' + esc(x.uid) + '" aria-label="' + esc((x.io ? 'I tuoi punti' : 'I punti di ' + x.nome) + ': ' + x.P.punti) + '">' + h + '</button>' : '<div class="wrs-p ' + lato(x) + '">' + h + '</div>'; }
  /* chi era in testa l'ultima volta che si è guardata la sfida: se nel frattempo è cambiato, è un sorpasso. Si dimentica aprendo la pagina */
  function capo(m) { var C = m.C; return C.length > 1 && C[0].P.punti > C[1].P.punti ? C[0].uid : ''; }
  function sorpasso(m) { var x = null; try { x = JSON.parse(localStorage.getItem('gj-sfida-capo-' + uid) || 'null'); } catch (e) {} var c = capo(m); return !!(x && x.l === m.l && x.c && c && x.c !== c && (x.c === 'me' || c === 'me')); }
  function segnaCapo(m) { var c = capo(m); if (!c || !uid || window.GJ_PROVA) return; try { localStorage.setItem('gj-sfida-capo-' + uid, JSON.stringify({ l: m.l, c: c })); } catch (e) {} }
  function tiro(a, b) { var z = !a && !b; return '<div class="wrs-tiro' + (z ? ' is-zero' : '') + '" aria-hidden="true"><i class="is-me" style="flex-grow:' + (z ? 1 : Math.max(a, 1)) + '"></i><i class="is-pe" style="flex-grow:' + (z ? 1 : Math.max(b, 1)) + '"></i></div>'; }
  /* il manifesto: un amico, faccia a faccia; più amici, la classifica; nessuno, tu contro la tua settimana prima */
  function manifesto(m) {
    var C = m.C, n = C.length, io = m.io, h = testa(m), a = C.filter(function (x) { return !x.io; })[0];
    if (n === 2) {
      var d = io.P.punti - a.P.punti; h += '<div class="wrs-due">' + faccia(io, d > 0, '', true) + '<span class="wrs-vs" aria-hidden="true">VS</span>' + faccia(a, d < 0, '', true) + '</div>' + tiro(io.P.punti, a.P.punti) + dice(S.frase(C), m.sorpasso);
    } else if (n > 2) {
      var mx = Math.max(1, C[0].P.punti); h += '<ol class="wrs-cl">' + C.map(function (x) { return '<li class="' + lato(x) + '"><button type="button" data-sfida="punti:' + esc(x.uid) + '" aria-label="' + esc(x.posto + '°: ' + x.nome + ', ' + S.punti(x.P.punti)) + '"><span class="wrs-pos">' + x.posto + '</span>' + foto(x) + '<span class="wrs-chi"><b>' + esc(x.nome) + (x.posto === 1 && x.P.punti ? ' <i aria-hidden="true">👑</i>' : '') + '</b><span><i style="width:' + Math.max(2, Math.round(x.P.punti / mx * 100)) + '%"></i></span></span><strong>' + x.P.punti + '</strong></button></li>'; }).join('') + '</ol>' + dice(S.frase(C), m.sorpasso);
    } else {
      var q = io.qui, e = io.P.punti - q.punti, gg = m.i === 6 ? 'in tutto' : 'fino a ' + ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][m.i];
      h += '<div class="wrs-due">' + faccia(io, e > 0, 'adesso', true) + '<span class="wrs-vs" aria-hidden="true">VS</span><div class="wrs-p is-pe is-prima"><span class="wrs-f">' + foto(io) + '</span><b>Tu, prima</b><strong>' + q.punti + '</strong><small>settimana scorsa</small></div></div>' + tiro(io.P.punti, q.punti)
        + dice(!io.P.punti && !q.punti ? ['Ogni cosa che segni fa punti.', 'Diario, calorie, passi e palestra.'] : e > 0 ? ['Sei avanti di ' + S.punti(e) + '.', 'La settimana scorsa, ' + gg + ', ne avevi ' + q.punti + '.'] : e < 0 ? ['La settimana scorsa andavi più forte.', S.consiglio(io.P, -e + 1).replace('vai in testa', 'ti superi').replace('andare in testa', 'superarti')] : ['Uguale alla settimana scorsa.', S.consiglio(io.P, 1).replace('vai in testa', 'ti superi').replace('andare in testa', 'superarti')]);
    }
    return '<section class="wrs" aria-label="La sfida della settimana" style="' + vars(m.T) + '"><span class="wrb-sf" aria-hidden="true"></span>' + h + '</section>';
  }
  /* quello che oggi fa punti: un cerchio per ogni cosa, che si riempie. Si tocca per segnarla */
  function oggi(m) {
    var P = m.io.P, g = P.giorni[m.i], r = S.resta(P), V = S.VOCI.filter(function (k) { return P.voci[k]; }), a = m.gara.length === 1 ? m.gara[0] : null, suo = a && a.P.giorni[m.i];
    return '<section class="gg-card sfd-c sfd-oggi"><header><h3>Oggi</h3><em>' + (r ? g.p ? S.punti(g.p) + ', ancora ' + r + ' in palio' : S.punti(r) + ' in palio' : g.p ? 'Presi tutti: ' + S.punti(g.p) : 'Niente in palio') + '</em></header><div class="sfd-voci is-' + V.length + '">' + V.map(function (k) {
      var N = NOMI[k], ha = g.ha[k] || 0, puo = g.puo[k] || 0, piena = puo && ha >= puo, chiusa = !piena && (k === 'centro' && g.piena || k === 'palestra' && !puo), sotto = piena ? '+' + ha : chiusa ? k === 'centro' ? 'fuori di poco' : 'hai dato' : ha ? ha + ' di ' + puo : '+' + puo;
      if (k === 'centro' && chiusa) sotto = 'non oggi'; return '<button type="button" class="sfd-v' + (piena ? ' is-piena' : chiusa ? ' is-chiusa' : '') + '" data-sfida="segna:' + k + '" style="--c:' + N[2] + ';--p:' + (puo ? Math.round(ha / puo * 100) : 0) + '" aria-label="' + N[0] + ': ' + (piena ? 'presi ' + ha + ' punti' : chiusa ? 'per oggi niente punti' : ha + ' punti su ' + puo) + '"><span class="sfd-an">' + prSvg(piena ? 'spunta' : N[1]) + '</span><b>' + N[0] + '</b><small>' + sotto + '</small></button>';
    }).join('') + '</div>' + (suo ? '<p class="sfd-lui">' + foto(a) + '<span>' + (suo.p ? esc(a.nome) + ' oggi ne ha presi ' + suo.p + '.' : esc(a.nome) + ' oggi è ancora a zero.') + '</span></p>' : '') + '</section>';
  }
  /* sette giorni in riga: in ognuno la faccia di chi ne ha presi di più */
  function giorni(m) {
    if (!m.gara.length) return ''; var D = S.settimana(m.l), N = S.tema(S.piu(m.l, 7)), vinte = {}; m.G.forEach(function (g, i) { if (g.chi.length === 1 && i < m.i) vinte[g.chi[0]] = (vinte[g.chi[0]] || 0) + 1; });
    var conto = m.C.filter(function (x) { return vinte[x.uid]; }).map(function (x) { return esc(x.nome) + ' ' + vinte[x.uid]; }).join(', ');
    return '<section class="gg-card sfd-c sfd-gg"><header><h3>Giorno per giorno</h3><em>' + (conto || (m.i ? 'Finora pari' : 'Il primo si decide stasera')) + '</em></header><div class="sfd-sette">' + D.map(function (d, i) {
      var g = m.G[i], ora = i === m.i, dopo = i > m.i, doppio = m.T.id === 'weekend' && i >= 5, chi = g.chi.map(function (u) { return cerca(m, u); }), P = m.C.map(function (x) { return dopo ? 0 : x.P.giorni[i].p; }), pt = dopo ? '' : m.C.length === 2 ? m.io.P.giorni[i].p + '–' + m.gara[0].P.giorni[i].p : Math.max.apply(null, P) || '';
      return '<button type="button" class="' + (dopo ? 'is-dopo' : ora ? 'is-ora' : '') + (chi.length === 1 ? ' ' + lato(chi[0]) : chi.length ? ' is-pari' : '') + '"' + (dopo ? ' disabled' : ' data-sfida="giorno:' + d + '"') + ' aria-label="' + esc(maiu(d) + ': ' + (dopo ? 'deve ancora arrivare' : m.C.map(function (x) { return x.nome + ' ' + x.P.giorni[i].p; }).join(', '))) + '"><small>' + 'LMMGVSD'[i] + '</small><span class="sfd-f">' + (chi.length ? chi.slice(0, 2).map(function (x) { return foto(x); }).join('') : '<i>' + (doppio && dopo ? '×2' : +d.slice(8)) + '</i>') + '</span><b>' + (pt || '&nbsp;') + '</b></button>';
    }).join('') + '</div><p class="sfd-nota">Da lunedì tocca a ' + N.e + ' ' + N.nome + '.</p></section>';
  }
  /* da fare in due: la missione della settimana e i giorni di fila */
  function due(m, a) {
    var M = missione(m, a), n = serie(m, a), h = '', io = S.leggi(m.io.righe[m.i]).piena, lui = S.leggi(a.righe[m.i]).piena;
    if (M) {
      var fa = 360 * Math.min(1, M.tot / M.meta), ga = M.tot ? fa * M.io / M.tot : 0, riga = function (x, v) { return '<li class="' + lato(x) + '">' + foto(x) + '<div><p><b>' + esc(x.nome) + '</b><span>' + S.f(v) + '</span></p><div class="pr-barra"><i style="width:' + Math.min(100, Math.round(v / M.meta * 200)) + '%"></i></div></div></li>'; };
      h += '<div class="sfd-mi"><div class="sfd-ring' + (M.fatta ? ' is-fatta' : '') + '" role="img" aria-label="' + Math.round(M.q * 100) + '% della missione" style="--a:' + ga.toFixed(0) + 'deg;--b:' + fa.toFixed(0) + 'deg"><b>' + (M.fatta ? prSvg('spunta') : Math.round(M.q * 100) + '<small>%</small>') + '</b></div><div><b>' + M.titolo + '</b><p>' + (M.fatta ? 'Fatta insieme: ' + S.f(M.tot) + '.' : 'Siete a ' + S.f(M.tot) + ', ne mancano ' + S.f(M.meta - M.tot) + '.') + '</p></div></div><ul class="sfd-parti">' + riga(m.io, M.io) + riga(a, M.lui) + '</ul>';
    }
    if (m.io.voci.diario && a.voci.diario) { var manca = io && lui ? '' : io ? 'Oggi manca ' + esc(a.nome) + '.' : lui ? 'Oggi manchi tu.' : 'Oggi è ancora aperto.'; h += '<div class="sfd-serie"><i aria-hidden="true">🔥</i><p><b>' + (n ? n + (n === 1 ? ' giorno di fila' : ' giorni di fila') : 'Nessun giorno di fila, per ora') + '</b><span>' + (n ? 'Diario completo, tutti e due.' : 'Parte quando completate il diario lo stesso giorno.') + (manca ? ' ' + manca : '') + '</span></p>' + (io && !lui ? X.spinta(a.uid) : '') + '</div>'; }
    return h ? '<section class="gg-card sfd-c sfd-ins"><header><h3>Insieme a ' + esc(a.nome) + '</h3><em>' + (M ? M.fatta ? '+50 XP a testa' : 'Vale 50 XP a testa' : '') + '</em></header>' + h + '</section>' : '';
  }
  /* con più amici, una riga per ognuno: la stessa missione, i numeri di quei due */
  function tanti(m) {
    var L = m.C.filter(function (x) { return !x.io; }).map(function (a) { return { a: a, M: missione(m, a), n: m.io.voci.diario && a.voci.diario ? serie(m, a) : 0 }; }).filter(function (x) { return x.M; }); if (!L.length) return '';
    var riga = function (x) { var q = Math.min(1, x.M.tot / x.M.meta) * 100, mio = x.M.tot ? q * x.M.io / x.M.tot : 0; return '<li>' + foto(x.a) + '<div><p><b>Tu e ' + esc(x.a.nome) + '</b><span>' + (x.n ? '🔥 ' + x.n : '') + '</span></p><div class="sfd-barra' + (x.M.fatta ? ' is-fatta' : '') + '" role="img" aria-label="' + Math.round(q) + '%"><i class="is-me" style="width:' + mio.toFixed(1) + '%"></i><i class="is-pe" style="width:' + (q - mio).toFixed(1) + '%"></i></div><small>' + (x.M.fatta ? x.M.titolo + ': fatta.' : S.f(x.M.tot) + ' di ' + x.M.titolo + '.') + '</small></div></li>'; };
    return '<section class="gg-card sfd-c sfd-ins"><header><h3>Insieme</h3><em>Vale 50 XP a testa</em></header><ul class="sfd-coppie">' + L.slice(0, 4).map(riga).join('') + '</ul>' + (L.length > 4 ? '<details class="more sfd-tutte" data-ib-keep><summary>Gli altri ' + (L.length - 4) + '</summary><div class="in"><ul class="sfd-coppie">' + L.slice(4).map(riga).join('') + '</ul></div></details>' : '') + '<p class="sfd-nota">Il fuoco conta i giorni di fila in cui avete completato il diario tutti e due.</p></section>';
  }
  function coppa(T, n) { return '<span class="sfd-coppa' + (n ? ' is-on' : '') + '" role="img" aria-label="' + esc(T.nome + ': ' + (n ? 'vinta ' + (n === 1 ? 'una volta' : n + ' volte') : 'da vincere')) + '">' + GJBadge.coin({ id: 'tema_' + T.id, done: n > 0, goal: n > 1 ? n : 1, current: n }, { muta: n < 2 }) + '</span>'; }
  function albo(m) {
    var A = m.albo, chi = [m.io].concat(m.amici.filter(function (a) { return A.righe.some(function (r) { return r.altri.some(function (x) { return x.uid === a.uid; }); }); })), att = m.i < 2 && !m.s[m.p] ? scorsa(m) : null, prese = Object.keys(A.coppe).length, primi = [chi[0]].concat(chi.slice(1).sort(function (a, b) { return A.vinte[b.uid] - A.vinte[a.uid]; })), nomi = function (u) { return chi.filter(function (x) { return x.uid === u; })[0]; };
    if (!A.righe.length && !att) return !m.gara.length ? '' : '<section class="gg-card sfd-c sfd-albo"><header><h3>Albo d’oro</h3><em></em></header><p class="sfd-nota">Lunedì ci finisce la prima settimana, con la faccia di chi l’ha vinta.</p></section>';
    var riga = function (r) { var v = r.vince.map(nomi).filter(Boolean), p = [r.me].concat(r.altri.map(function (x) { return x.p; })); return '<li><button type="button" data-month-open="sfida:' + r.l + '" aria-label="' + esc(r.t.nome + ', ' + tratta(r.l) + ': ' + (r.vince.length > 1 ? 'pari' : v[0] && v[0].io ? 'hai vinto tu' : 'ha vinto ' + (v[0] ? v[0].nome : '')) + '. Guarda com’è andata') + '"><i class="sfd-tema" style="' + vars(r.t) + '" aria-hidden="true">' + r.t.e + '</i><span><b>' + r.t.nome + '</b><small>' + tratta(r.l) + '</small></span><strong>' + (p.length === 2 ? p[0] + '–' + p[1] : Math.max.apply(null, p)) + '</strong><span class="sfd-f">' + v.slice(0, 2).map(function (x) { return foto(x); }).join('') + '</span></button></li>'; }, R = A.righe;
    return '<section class="gg-card sfd-c sfd-albo"><header><h3>Albo d’oro</h3><em>Settimane vinte</em></header>'
      + (R.length ? '<div class="sfd-conta">' + primi.slice(0, 6).map(function (x) { return '<div class="' + lato(x) + '">' + foto(x) + '<b>' + (A.vinte[x.uid] || 0) + '</b><small>' + esc(x.nome) + '</small></div>'; }).join('') + (A.pari ? '<div class="is-pari"><span aria-hidden="true">=</span><b>' + A.pari + '</b><small>Pari</small></div>' : '') + '</div>' : '')
      + (A.fila > 1 ? '<p class="sfd-nota">Ne hai vinte ' + A.fila + ' di fila.</p>' : '')
      + (att && att.mancano.length ? '<p class="sfd-nota sfd-attesa">' + esc(S.tema(m.p).nome) + ' è finita: aspetto gli ultimi dati di ' + esc(att.mancano.join(' e ')) + '.</p>' : '')
      + '<div class="sfd-bacheca"><p><b>Le tue coppe</b><span>' + prese + ' di ' + S.TEMI.length + '</span></p><div class="sfd-coppe">' + S.TEMI.map(function (T) { return coppa(T, A.coppe[T.id] || 0); }).join('') + '</div><small>Una per tema: la prendi vincendo quella settimana.</small></div>'
      + (R.length ? '<ol class="sfd-sett">' + R.slice(0, 3).map(riga).join('') + '</ol>' + (R.length > 3 ? '<details class="more sfd-tutte" data-ib-keep><summary>Le altre ' + (R.length - 3) + '</summary><div class="in"><ol class="sfd-sett">' + R.slice(3, 60).map(riga).join('') + '</ol></div></details>' : '') : '') + '</section>';
  }
  /* senza nessuno in gara restano le proprie settimane: quanti punti, e la migliore */
  function mie(m) {
    if (m.gara.length) return ''; var riga = X.giornate(TUTTO), L = []; for (var k = 5; k >= 0; k--) { var l = S.piu(m.l, -7 * k), r = righe(l, m.t, riga), T = S.tema(l), P = S.persona(r, S.vociDi(TUTTO, r), T, k ? 6 : m.i); L.push({ l: l, T: T, n: P.attivo ? P.punti : 0, ora: !k }); }
    while (L.length && !L[0].n) L.shift(); if (L.length < 2) return ''; var mx = Math.max.apply(null, L.map(function (x) { return x.n; })), top = L.filter(function (x) { return x.n === mx; }).pop();
    return '<section class="gg-card sfd-c sfd-mie"><header><h3>Le tue settimane</h3><em>' + (top.ora ? 'Questa è la migliore' : 'La migliore: ' + mx) + '</em></header><div class="sfd-pali">' + L.map(function (x) { return '<div class="' + (x === top ? 'is-top' : '') + (x.ora ? ' is-ora' : '') + '" role="img" aria-label="' + esc(tratta(x.l) + ': ' + S.punti(x.n)) + '"><b>' + x.n + '</b><span><i style="height:' + Math.max(4, Math.round(x.n / mx * 100)) + '%"></i></span><small>' + (x.ora ? 'adesso' : fmtShort(x.l)) + '</small></div>'; }).join('') + '</div></section>';
  }
  /* chi non è in gara, e che cosa manca */
  function fuori(m) {
    var L = m.amici.filter(function (a) { return a.stato === 'nascosto' || a.stato === 'fermo' || a.stato === 'fuori'; }); if (!L.length) return '';
    return '<section class="gg-card sfd-c sfd-fuori">' + L.slice(0, 5).map(function (a) { var t = a.stato === 'nascosto' ? 'Non mostra ancora i suoi dati: appena li accende, è in gara.' : a.stato === 'fuori' ? 'Ha spento la sfida.' : Date.now() - a.agg < 3 * 864e5 ? 'Non ha ancora segnato niente: al primo dato è in gara.' : 'Non segna niente' + (a.agg ? ' ' + alD('dal', new Date(a.agg).toLocaleDateString('sv-SE')) : ' da un po’') + ': appena torna, è di nuovo in gara.'; return '<div>' + foto(a) + '<p><b>' + esc(a.nome) + '</b><span>' + t + '</span></p>' + (a.stato === 'fuori' ? '' : '<button type="button" class="gg-btn" data-sfida="scrivi:' + a.stato + '">Scrivi</button>') + '</div>'; }).join('') + '</section>';
  }
  function invito(m) {
    var b = function (k, t) { return '<button type="button" class="gg-btn gg-primary" data-sfida="' + k + '">' + t + '</button>'; }, c = function (ic, t, d, q) { return '<section class="gg-card sfd-c sfd-fai">' + prIc(ic, '#FF9F0A') + '<div><h3>' + t + '</h3><p>' + d + '</p></div>' + q + '</section>'; };
    if (!m.amici.length) return c('amici', 'Con un amico è meglio', 'Aggiungine uno: la sfida parte da sola, ogni lunedì.', b('amico', 'Aggiungi un amico'));
    if (!X.partecipo()) return c('coppa', 'Hai spento la sfida', 'I tuoi amici non ti vedono in gara.', b('accendi', 'Riaccendi la sfida'));
    if (!m.dentro) return c('occhio', m.pronti.length ? 'Manchi solo tu' : 'Entra in gara', 'Mostra i tuoi dati agli amici e giochi subito: vedono ' + X.cosa() + '.', b('mostra', 'Mostrali ed entra in gara')); return '';
  }
  function esito(r) { var T = r.t; return '<section class="wrs wrs-fine" aria-label="Sfida finita" style="' + vars(T) + '"><span class="wrb-sf" aria-hidden="true"></span><div class="wrs-nome"><i aria-hidden="true">' + T.e + '</i><div><h3>Chi ha vinto?</h3><p>' + T.nome + ' è finita, ' + tratta(r.l) + '.</p></div></div>' + '<button type="button" class="wrb-go" data-month-open="sfida:' + r.l + '"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10-6.400a1 1 0 0 0 0-1.700L10 4.700a1 1 0 0 0-1.500.9z"/></svg>Scoprilo</button></section>'; }
  function pagina() {
    var m = modello(), r = daVedere(), sin = [], des = []; m.sorpasso = m.sorpasso || sorpasso(m);
    if (r) sin.push(esito(r)); sin.push(manifesto(m)); var q = invito(m); if (q && m.amici.length) sin.push(q); if (S.giochi(m.io.voci)) sin.push(oggi(m)); sin.push(giorni(m));
    if (q && !m.amici.length) des.push(q); des.push(m.gara.length === 1 ? due(m, m.gara[0]) : m.gara.length ? tanti(m) : ''); des.push(mie(m)); des.push(albo(m)); des.push(fuori(m)); if (m.amici.some(function (a) { return a.stato === 'attesa'; })) des.push('<p class="gg-sync" role="status">Cerco i dati dei tuoi amici…</p>');
    return '<div class="sf-griglia"><div>' + sin.join('') + '</div><div>' + des.join('') + '<div class="sfd-fondo"><button type="button" class="gg-btn" data-sfida="regole">' + prSvg('aiuto') + 'Come funziona</button>' + (m.gara.length ? '<button type="button" class="gg-btn" data-sfida="condividi">' + prSvg('carica') + 'Condividi</button>' : '') + '</div></div></div>';
  }

  /* ---------- la riga in Oggi, e il pop-up del lunedì ---------- */
  function riga() {
    var hero = $('#hero-today'), o = $('#sfida-oggi'), m = uid && hero ? modello() : null, si = !!m && m.gara.length > 0; if (!si) { if (o) o.hidden = true; return; }
    if (!o) { o = document.createElement('button'); o.type = 'button'; o.id = 'sfida-oggi'; o.className = 'panel sfd-riga'; hero.parentNode.insertBefore(o, hero.nextSibling); }
    var r = daVedere(), su = !r && sorpasso(m), a = m.C.filter(function (x) { return !x.io; })[0], T = r ? r.t : m.T, f = S.frase(m.C), h = '<i class="sfd-tema" style="' + vars(T) + '" aria-hidden="true">' + T.e + '</i><span class="sfd-t"><small>' + (r ? T.nome + ' è finita' : T.nome + ', ' + S.finisce(m.t, m.l).toLowerCase()) + '</small><b>' + esc(r ? 'Scopri chi ha vinto' : (su ? 'Sorpasso! ' : '') + f[0].replace(/\.$/, '')) + '</b></span><span class="sfd-st">' + (r ? '<i aria-hidden="true">🏆</i>' : '<span>' + foto(m.io) + foto(a) + '</span><b>' + m.io.P.punti + '–' + a.P.punti + '</b>') + '</span><span class="sfd-fr" aria-hidden="true">›</span>';
    o.hidden = false; if (r) { o.dataset.monthOpen = 'sfida:' + r.l; delete o.dataset.sfida; } else { delete o.dataset.monthOpen; o.dataset.sfida = 'vai'; } if (o.gjTesto !== h) { o.gjTesto = h; o.innerHTML = h; }
  }
  function popup() {
    var pop = $('#sf-pop'), r = daVedere(), k = 'gj-sfida-pop', si = r && popLetto(k) !== r.l && state.tab !== 'amici' && !pianoManca();
    if (si && (document.querySelector('#pn-pop.on,#am-pop.on') || !popLibero())) { si = false; clearTimeout(state.sfPopT); state.sfPopT = setTimeout(popup, 1800); }
    if (!si) { if (pop && pop.classList.contains('on')) { pop.classList.remove('on'); setTimeout(function () { if (!pop.classList.contains('on')) pop.hidden = true; }, RM ? 0 : 300); } return; }
    if (!pop) { pop = document.createElement('div'); pop.id = 'sf-pop'; pop.className = 'pn-pop sf-pop tinta'; pop.hidden = true; pop.setAttribute('role', 'status'); document.body.appendChild(pop); }
    if (pop.classList.contains('on')) return; var b = 'data-month-open="sfida:' + r.l + '"';
    pop.innerHTML = '<div class="pn-pop-c"><i aria-hidden="true">' + prSvg('coppa') + '</i><p><b>La sfida è finita!</b><span>' + T0(r.t) + ', ' + tratta(r.l) + '.</span></p><button type="button" class="pn-pop-cta" ' + b + '>Scopri chi ha vinto</button><button type="button" class="pn-pop-x" data-sfida="dopo:' + r.l + '" aria-label="Più tardi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>';
    pop.hidden = false; void pop.offsetWidth; pop.classList.add('on');
  }
  /* la sfida finita passa davanti agli altri avvisi: finché il suo pop-up può ancora arrivare, o non è stato letto, gli altri aspettano */
  function davanti() { if (!uid) return false; var r = daVedere(), da = Date.now() - dal; return r ? popLetto('gj-sfida-pop') !== r.l : da < 4000 || da < 12000 && modello().amici.some(function (a) { return a.stato === 'attesa'; }); }
  function T0(T) { return '«' + T.nome + '»'; }
  function letto(l) { try { localStorage.setItem('gj-sfida-pop', l); } catch (e) {} popup(); }

  /* ---------- le finestre ---------- */
  function quanto(k, x) { return k === 'diario' ? (x.diario === 1 ? '1 giorno' : x.diario + ' giorni') : k === 'centro' ? (x.centro === 1 ? '1 giorno' : x.centro + ' giorni') : k === 'passi' ? S.f(x.passi) + ' passi' : x.allenamenti === 1 ? '1 allenamento' : x.allenamenti + ' allenamenti'; }
  function finestraPunti(u) {
    var m = modello(), x = cerca(m, u); if (!x) return; var P = x.P, ex = 0, per = {}; P.giorni.forEach(function (g) { if (!g) return; ex += g.extra; S.VOCI.forEach(function (k) { per[k] = (per[k] || 0) + (g.ha[k] || 0); }); });
    X.finestra(x.io ? 'I tuoi punti' : 'I punti di ' + x.nome, '<div class="sfd-det"><div class="sfd-chi ' + lato(x) + '">' + foto(x) + '<p><b>' + S.punti(P.punti) + '</b><span>' + esc(x.titolo || m.T.nome) + '</span></p></div><ul class="sfd-conto">' + S.VOCI.map(function (k) { var N = NOMI[k], si = P.voci[k]; return '<li class="' + (si ? '' : 'is-no') + '" style="--c:' + N[2] + '">' + prIc(N[1], N[2]) + '<p><b>' + (k === 'diario' ? 'Diario completo' : k === 'centro' ? 'Calorie vicine all’obiettivo' : N[0]) + '</b><small>' + (si ? quanto(k, P) : k === 'centro' && P.voci.diario ? 'Senza un obiettivo non contano' : x.io ? 'Non li mostri agli amici: non contano' : 'Non li mostra: non contano') + '</small></p><strong>' + (si ? per[k] : '—') + '</strong></li>'; }).join('') + (ex ? '<li style="--c:#FFD60A"><i class="sfd-tema" style="' + vars(m.T) + '" aria-hidden="true">' + m.T.e + '</i><p><b>' + m.T.nome + '</b><small>' + m.T.dice + '</small></p><strong>' + ex + '</strong></li>' : '') + '</ul></div>');
  }
  function finestraGiorno(d) {
    var m = modello(), i = S.dist(m.l, d), vai = function (n) { var k = S.piu(d, n), ok = n < 0 ? i > 0 : i < m.i; return '<button type="button" class="gg-btn"' + (ok ? ' data-sfida="giorno:' + k + '"' : ' disabled') + ' aria-label="' + (n < 0 ? 'Giorno prima' : 'Giorno dopo') + '">' + (n < 0 ? '‹' : '›') + '</button>'; }; if (i < 0 || i > m.i) return;
    var L = m.C.slice().sort(function (a, b) { return a.io ? -1 : b.io ? 1 : 0; }).slice(0, 5), mx = Math.max.apply(null, L.map(function (x) { return x.P.giorni[i].p; }));
    X.finestra('Quel giorno', '<div class="sfd-det"><nav class="sfd-nav" aria-label="Scorri i giorni">' + vai(-1) + '<b>' + esc(maiu(d)) + '</b>' + vai(1) + '</nav><div class="sfd-tab" style="--n:' + L.length + '"><div class="capo"><span></span>' + L.map(function (x) { var g = x.P.giorni[i]; return '<p class="' + lato(x) + (g.p === mx && mx ? ' su' : '') + '">' + foto(x) + '<b>' + g.p + '</b><small>' + esc(x.nome) + '</small></p>'; }).join('') + '</div>' + S.VOCI.map(function (k) { return '<div><span>' + prIc(NOMI[k][1], NOMI[k][2]) + NOMI[k][0] + '</span>' + L.map(function (x) { var g = x.P.giorni[i], v = g.ha[k] || 0; return '<b class="' + (v ? '' : 'zero') + '">' + (!x.P.voci[k] ? '—' : v ? '+' + v : '0') + (k === 'passi' && x.P.voci[k] && g.passi ? '<small>' + S.f(g.passi) + '</small>' : '') + '</b>'; }).join('') + '</div>'; }).join('') + (L.some(function (x) { return x.P.giorni[i].extra; }) ? '<div><span><i class="sfd-tema" style="' + vars(m.T) + '" aria-hidden="true">' + m.T.e + '</i>Premio</span>' + L.map(function (x) { var v = x.P.giorni[i].extra; return '<b class="' + (v ? '' : 'zero') + '">' + (v ? '+' + v : '0') + '</b>'; }).join('') + '</div>' : '') + '</div><button type="button" class="gg-btn gg-primary" data-sfida="apri:' + d + '">Apri il tuo diario</button></div>');
  }
  function regole() {
    var T = S.tema(S.lunedi(todayStr())), r = function (k, t, d, p) { return '<li style="--c:' + NOMI[k][2] + '">' + prIc(NOMI[k][1], NOMI[k][2]) + '<p><b>' + t + '</b><small>' + d + '</small></p><strong>' + p + '</strong></li>'; };
    X.finestra('Come funziona la sfida', '<div class="sfd-det"><p>Ne parte una da sola ogni lunedì, con tutti gli amici che mostrano i loro dati. Non c’è niente da accettare.</p><ul class="sfd-conto">' + r('diario', 'Diario completo', 'Ogni giorno', '10') + r('centro', 'Calorie vicine all’obiettivo', 'Entro il 10%, sopra o sotto', '10') + r('passi', 'Passi', 'Un punto ogni 1000, fino a 10 al giorno', '10') + r('palestra', 'Allenamento', 'Fino a ' + S.SEDUTE + ' a settimana, così il riposo non costa', '10') + '</ul><p><b>' + T.e + ' ' + T.nome + '.</b> ' + T.dice + ' Ogni settimana cambia.</p><p>Chi non mostra una voce gioca con le altre, e i suoi punti si riportano alla stessa scala.</p></div>');
  }

  /* ---------- la storia di una settimana finita ---------- */
  function racconto(l, mioNome) {
    var m = modello(), W = m.s[l], uids = m.amici.map(function (a) { return a.uid; }).filter(function (u) { return W && W.u && W.u[u]; }); if (!uids.length) return null;
    var nomi = { me: mioNome || 'Tu' }; m.amici.forEach(function (a) { nomi[a.uid] = a.nome; }); var riv = uids.slice().sort(function (a, b) { return S.somma(W.u[b]) - S.somma(W.u[a]); })[0], R = S.storia(W, l, riv, nomi, uids);
    R.colori = [['#C2400D', '#FF9250'], ['#1B62F5', '#4FA3FF']]; if (!mioNome) { R.daFoto = racconto(l, X.nome()); R.l = l; } return R;
  }
  function chiude(m) { var C = m.C, a = C.filter(function (x) { return !x.io; })[0], io = m.io; GJShare.scena({ a: m.T.c[0], b: wrMischia(m.T.c[0], m.T.c[1], 0.3), i: '#FFFFFF', acc: '#FFE98F', periodo: tratta(m.l), file: 'gymjourney-sfida.png', k: m.T.nome, n: C.length === 2 ? io.P.punti + ' a ' + a.P.punti : String(io.P.punti), u: C.length === 2 ? '' : 'punti', t: '', s: m.T.dice, righe: C.slice(0, 5).map(function (x) { return [x.posto + '. ' + (x.io ? X.nome() : x.intero), S.punti(x.P.punti)]; }), emoji: m.T.e, quanti: 1 }); }
  function scrivi(stato) {
    var t = stato === 'nascosto' ? 'Su GymJourney parte una sfida ogni lunedì, da sola. Per entrare in gara basta accendere «Mostra i miei dati»: Amici, poi Impostazioni.' : 'La sfida della settimana su GymJourney è partita: manchi solo tu!', u = location.origin + location.pathname;
    if (navigator.share) { navigator.share({ title: 'GymJourney', text: t, url: u }).catch(function () {}); return; } if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t + '\n' + u).then(function () { X.avvisa('Messaggio copiato: incollalo nella chat che preferisci.'); }, function () { X.avvisa(t); }); else X.avvisa(t);
  }
  document.addEventListener('click', function (e) {
    var q = e.target.closest && e.target.closest('[data-month-open^="sfida:"]'); if (q) { var l = q.dataset.monthOpen.slice(6); letto(l); setTimeout(function () { visto(l); }, 400); return; }
    var b = e.target.closest && e.target.closest('[data-sfida]'); if (!b || b.disabled) return; var p = b.dataset.sfida.split(':'), k = p[0], v = p[1];
    if (k === 'punti') finestraPunti(v); else if (k === 'giorno') finestraGiorno(v); else if (k === 'regole') regole(); else if (k === 'apri') { X.chiudi(); if (window.openDayForm) window.openDayForm(v); } else if (k === 'condividi') chiude(modello()); else if (k === 'scrivi') scrivi(v); else if (k === 'dopo') letto(v); else if (k === 'vai') X.vai(); else if (k === 'amico') X.impostazioni(); else if (k === 'mostra') X.accendiDati(); else if (k === 'accendi') X.partecipa(true);
    else if (k === 'segna') { if (v === 'palestra') show('allenamenti'); else if (window.openDayForm) window.openDayForm(todayStr(), v === 'passi' ? 'steps' : 'kcal'); }
  });
  /* la faccia di uno qualunque, per la storia */
  function volto(u) { var m = modello(); return foto(u === 'me' ? m.io : m.amici.filter(function (a) { return a.uid === u; })[0] || { uid: u, nome: '?' }); }
  /* la pagina è davanti agli occhi: da adesso il sorpasso è visto */
  function guardata() { if (uid) segnaCapo(modello()); }
  return { guardata: guardata, faccia: volto, collega: collega, segui: segui, pagina: pagina, riga: riga, popup: popup, prima: davanti, aggiorna: aggiorna, daVedere: daVedere, squadre: squadre, racconto: racconto, togli: togli, modello: modello };
}
function subscribeSfide(fail) { db.doc('settings/sfide').onSnapshot(function (s) { state.sfide = s.exists ? s.data() : {}; state.sfideLette = true; if (Sfida) Sfida.aggiorna(); renderAll(); }, fail); }
