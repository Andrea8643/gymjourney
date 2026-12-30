// Un lavoro nuovo proposto da un collegamento (#lavoro?dal=…&al=…&ore=…&mest=…): la finestra dice che cosa sta per aggiungere, con un
// tocco nascono il lavoro e il suo evento, la data di arrivo ne tiene conto, e nell'indirizzo non resta niente. Lo lancia prova.mjs
// (da solo: node tests/schermate/prova.mjs lavoro).
const giorno = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

export async function provaLavoro({ browser, base, archivio, docs, W = 390 }) {
  const errori = [], cx = await browser.newContext({ viewport: { width: W, height: 844 }, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: 'reduce' }), pg = await cx.newPage(), dal = giorno(5), al = giorno(95); pg.on('pageerror', (e) => errori.push('errore della pagina: ' + e.message.slice(0, 200)));
  await cx.route('**/*', (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort())); await cx.addInitScript(archivio, docs);
  /* il collegamento apre l'app da zero: la proposta deve aspettare che i dati ci siano */
  await pg.goto(base + '#lavoro?dal=' + dal + '&al=' + al + '&ore=40&mest=magazzino&nome=Prova'); await pg.waitForFunction(() => window.__archivio && document.querySelector('.tab[data-tab]'), null, { timeout: 15000 });
  const piano = () => pg.evaluate(() => { const p = window.__archivio.get('settings/piano'); return { jobs: p.jobs, events: p.events, kcal: p.versions[0].kcal }; }), prima = await piano();
  await pg.evaluate(() => { const i = document.querySelector('#intro'); if (i) i.remove(); }); const vista = await pg.waitForSelector('#lavoro-proposta[open]', { timeout: 6000 }).catch(() => null); if (!vista) { errori.push('la proposta non compare'); await cx.close(); return { errori, scene: 1 }; }
  if (/lavoro\?/.test(pg.url())) errori.push('nell\'indirizzo resta il lavoro: ' + pg.url().split('#')[1]);
  const testo = await pg.evaluate(() => document.querySelector('#lavoro-proposta').innerText.replace(/\s+/g, ' ')); if (!/Ore 40 a settimana/.test(testo) || /undefined|NaN|null/.test(testo)) errori.push('la proposta dice: ' + testo.slice(0, 200));
  const largo = await pg.evaluate(() => { const d = document.querySelector('#lavoro-proposta').getBoundingClientRect(); return d.left < 0 || d.right > innerWidth || document.scrollingElement.scrollWidth > innerWidth + 1; }); if (largo) errori.push('la finestra esce dallo schermo');
  if (JSON.stringify(await piano()) !== JSON.stringify(prima)) errori.push('ha scritto qualcosa prima del sì');
  await pg.evaluate(() => document.querySelector('[data-lv-p="si"]').click()); await pg.waitForTimeout(900);
  const dopo = await piano(), j = (dopo.jobs || []).filter((x) => x.from === dal)[0], ev = (dopo.events || []).filter((x) => x.kind === 'lavoro')[0];
  if (!j || j.to !== al || j.hoursWeek !== 40 || !j.type) errori.push('il lavoro salvato è ' + JSON.stringify(j)); if (!ev || ev.from !== dal || !j || ev.jobId !== j.id) errori.push('l\'evento salvato è ' + JSON.stringify(ev)); if (dopo.events.length !== prima.events.length + 1) errori.push('gli altri eventi sono cambiati');
  if (JSON.stringify(dopo.kcal) !== JSON.stringify(prima.kcal)) errori.push('le calorie scelte sono cambiate');
  const fatto = await pg.evaluate(() => document.querySelector('#lavoro-proposta').innerText.replace(/\s+/g, ' ')); if (!/Arrivo previsto/.test(fatto) || !/Prima era/.test(fatto)) errori.push('non dice come cambia la data: ' + fatto.slice(0, 200));
  await pg.evaluate(() => document.querySelector('[data-lv-p="no"]').click()); await pg.waitForTimeout(150);
  await cx.close(); return { errori, scene: 1 };
}
