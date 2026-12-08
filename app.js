'use strict';
/* Kizuna 絆 — FrAnime + Anime-Sama, une seule appli (PC + iPhone).
   PC : servie par le serveur local (window.KIZUNA_LOCAL). iPhone : page GitHub Pages qui retrouve
   le PC via le tunnel (adresse publiée sur un sujet ntfy privé) — config dans le #c=… du lien. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const norm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const numero = s => { const m = String(s || '').match(/(\d+(?:[.,]\d+)?)(?!.*\d)/); return m ? parseFloat(m[1].replace(',', '.')) : null; };
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const pause = ms => new Promise(r => setTimeout(r, ms));
const LANGUE = l => ({ vo: 'VOSTFR', vostfr: 'VOSTFR', vf: 'VF', vf1: 'VF1', vf2: 'VF2', va: 'VA', vj: 'VJ', vkr: 'VKR', vcn: 'VCN', vqc: 'VQC', var: 'VAR', vastfr: 'VASTFR' }[l] || String(l).toUpperCase());
const interne = l => (String(l).startsWith('vf') ? 'vf' : 'vo');
// images plus légères (TMDB/Kitsu servent des originaux de plusieurs Mo)
const leger = (u, w = 500) => !u ? u : String(u)
  .replace(/(image\.tmdb\.org\/t\/p\/)original\//, `$1w${w}/`)
  .replace(/(media\.kitsu\.app\/anime\/cover_images\/\d+\/)original\./, `$1${w > 600 ? 'large' : 'small'}.`);
const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
// planning FrAnime (heure de Paris) → jour et heure de cet appareil
function planningLocal(P) {
  const out = Object.fromEntries(JOURS.map(j => [j, []]));
  Object.values(P || {}).flat().forEach(p => {
    if (!p.ts) { return; }
    const d = new Date(p.ts);
    out[JOURS[(d.getDay() + 6) % 7]].push(Object.assign({}, p, { h: d.toTimeString().slice(0, 5) }));
  });
  JOURS.forEach(j => out[j].sort((a, b) => a.h.localeCompare(b.h)));
  return out;
}

const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICO = {
  maison: I('<path d="M3.5 10.2 12 3.5l8.5 6.7V19.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>'),
  explorer: I('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>'),
  filtres: I('<path d="M4 5.5h16l-6.2 7.3v5.6l-3.6 1.9v-7.5z"/>'),
  liste: I('<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-3.8-6.5 3.8v-16a1 1 0 0 1 1-1z"/>'),
  planning: I('<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4"/>'),
  reglages: I('<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>'),
  play: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12.4-7.4a1 1 0 0 0 0-1.72L8.5 3.74A1 1 0 0 0 7 4.6z"/></svg>',
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  check: I('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  info: I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>'),
  g: I('<path d="m15 5-7 7 7 7"/>'),
  d: I('<path d="m9 5 7 7-7 7"/>'),
  fermer: I('<path d="M6 6l12 12M18 6 6 18"/>'),
  suiv: I('<path d="M5 5.5v13l10-6.5z" fill="currentColor"/><path d="M19 5.5v13"/>'),
  prec: I('<path d="M19 5.5v13L9 12z" fill="currentColor"/><path d="M5 5.5v13"/>'),
  ecran: I('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  bouclier: I('<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>'),
  sync: I('<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12A8 8 0 0 1 18.3 7.1M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>'),
  hasard: I('<path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H21M3 17h3.5c1.4 0 2.4-.5 3.2-1.3M14.3 8.3c.8-.8 1.8-1.3 3.2-1.3H21M18 4l3 3-3 3M18 14l3 3-3 3"/>'),
  etoile: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="m12 3.2 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>',
  cloche: I('<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>'),
  tel: I('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M11 18.5h2"/>'),
  ext: I('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  retirer: I('<path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  lien: I('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
};
const LOGO = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <mask id="lgm1"><rect width="48" height="48" fill="#fff"/><circle cx="24" cy="33.2" r="4.4" fill="#000"/></mask>
  <mask id="lgm2"><rect width="48" height="48" fill="#fff"/><circle cx="24" cy="14.8" r="4.4" fill="#000"/></mask>
  <circle cx="18" cy="24" r="11" fill="none" stroke="#fff" stroke-width="3.6" mask="url(#lgm1)"/>
  <circle cx="30" cy="24" r="11" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3.6" mask="url(#lgm2)"/></svg>`;

const S = {
  local: !!window.KIZUNA_LOCAL, auto: !!window.KIZUNA_AUTONOME, base: '', jeton: '',
  cat: [], parK: new Map(), accueil: null, accueilT: 0, oeuvres: new Map(),
  prefs: Object.assign({ lang: 'vo', source: 'auto', sandbox: true, hote: '', libres: { uqload: true } }, window.KIZUNA_PREFS || JSON.parse(localStorage.getItem('kizuna-prefs') || '{}')),
  scroll: {}, heroT: null, lecteur: null, explorer: { q: '', genres: [], sans: [], lang: '', type: '', statut: '', epoque: '', note: '', src: '', suivi: '', tri: '' },
};
// mode essai (…/?essai=1#/…) : rien n'est envoyé aux comptes ni à l'historique (tests automatiques)
const ESSAI = new URLSearchParams(location.search).has('essai');
const sauverPrefs = () => {
  localStorage.setItem('kizuna-prefs', JSON.stringify(S.prefs));
  if (S.auto) api('/api/prefs', S.prefs).catch(() => {});      // appli iPhone : gardées par Scriptable
};

/* ───────────── réseau ───────────── */
async function api(chemin, corps, deja) {
  // appli iPhone autonome (Scriptable) : le moteur tourne dans l'appli, pas de réseau jusqu'à un PC
  if (S.auto) return window.__kz.appel(chemin, corps);
  if (!S.local && !deja) {
    try { return await api(chemin, corps, true); } catch (e) {
      // le tunnel a changé d'adresse (PC redémarré…) : on la redemande à ntfy puis on réessaie une fois
      if (!(e instanceof TypeError)) throw e;
      localStorage.removeItem('kizuna-url');
      if (await configDistante() !== 'ok') throw new Error('Le PC ne répond pas (éteint ou hors ligne ?)');
      return api(chemin, corps, true);
    }
  }
  let url = S.base + chemin;
  if (!S.local) url += (url.includes('?') ? '&' : '?') + 'j=' + enc(S.jeton);
  const init = {};
  if (corps !== undefined) {
    init.method = 'POST';
    init.body = JSON.stringify(corps);
    init.headers = { 'Content-Type': S.local ? 'application/json' : 'text/plain' };   // pas de pré-vol CORS
  }
  const r = await fetch(url, init);
  let d = null;
  try { d = await r.json(); } catch { /* vide */ }
  if (!r.ok) throw new Error((d && d.erreur) || `Erreur ${r.status}`);
  return d;
}

async function configDistante() {
  const m = location.hash.match(/[#&]c=([A-Za-z0-9_-]+)/);
  if (m) {
    try {
      const c = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')));
      localStorage.setItem('kizuna-conf', JSON.stringify(c));
    } catch { /* lien abîmé */ }
    history.replaceState(null, '', location.pathname + '#/');
  }
  const c = JSON.parse(localStorage.getItem('kizuna-conf') || 'null');
  if (!c || !c.j || !c.n) return 'config';
  S.jeton = c.j;
  const essai = async u => {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
      const r = await fetch(u + '/api/ping?j=' + enc(S.jeton), { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(t); return r.ok;
    } catch { return false; }
  };
  const der = localStorage.getItem('kizuna-url');
  if (der && await essai(der)) { S.base = der; return 'ok'; }
  try {
    const r = await fetch(`https://ntfy.sh/${enc(c.n)}/json?poll=1&since=24h`, { cache: 'no-store' });
    const msgs = (await r.text()).trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(x => x && x.event === 'message' && /^https:\/\/\S+$/.test((x.message || '').trim()));
    for (const x of msgs.reverse()) {
      const u = x.message.trim();
      if (u !== der && await essai(u)) { S.base = u; localStorage.setItem('kizuna-url', u); return 'ok'; }
    }
  } catch { /* hors ligne */ }
  return 'horsligne';
}

/* ───────────── petits composants ───────────── */
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
const initiales = t => String(t || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?';
const teinte = t => hash(t) % 360;
function badgesLangues(e, extra = '') {
  return `<div class="badges">${extra}${(e.l || []).map(l => `<span class="b ${l}">${LANGUE(l)}</span>`).join('')}</div>`;
}
function sourcesPts(e) {
  return `<div class="sources" title="${[e.fa ? 'FrAnime' : '', e.as ? 'Anime-Sama' : ''].filter(Boolean).join(' + ')}">${e.fa ? '<i class="fa"></i>' : ''}${e.as ? '<i class="as"></i>' : ''}</div>`;
}
function metaCourte(e) {
  return [e.y, (e.g || [])[0], e.n ? `★ ${Number(e.n).toFixed(1)}` : null].filter(Boolean).join(' · ');
}
function carte(e, o = {}) {
  if (!e) return '';
  const img = leger(o.img || e.p || e.b || e.aff);
  const act = o.act ? ` data-act="${o.act}" data-k="${esc(e.k)}"` : '';
  return `<a class="carte" href="#/o/${enc(e.k)}"${act}>
    <div class="vignette" style="--h:${teinte(e.t)}">
      <div class="ph">${esc(initiales(e.t))}</div>
      ${img ? `<img class="charge" loading="lazy" decoding="async" src="${esc(img)}" alt="" onload="this.classList.remove('charge')" onerror="this.remove()">` : ''}
      ${o.badges !== false ? badgesLangues(e, o.badge || '') : ''}
      ${o.info_btn ? `<span class="info-btn" data-act="fiche" data-k="${esc(e.k)}">${ICO.info}</span>` : sourcesPts(e)}
      ${o.prog != null ? `<div class="prog"><i style="width:${Math.max(4, Math.min(100, o.prog * 100))}%"></i></div>` : ''}
      ${o.act === 'reprendre' ? `<span class="lecture-ico">${ICO.play}</span>` : ''}
    </div>
    <div class="legende"><b>${esc(e.t)}</b><span>${esc(o.info ?? metaCourte(e))}</span></div>
  </a>`;
}
function rangee(titre, html, o = {}) {
  if (!html) return '';
  return `<section class="rangee" ${o.style ? `style="${o.style}"` : ''}>
    <header><h2>${titre}${o.sous ? `<small>${o.sous}</small>` : ''}</h2>${o.lien ? `<a href="${o.lien}">Tout voir</a>` : ''}</header>
    <div class="defile">${html}</div>
    <button class="fleche g" data-act="defiler" data-sens="-1" aria-label="Précédent">${ICO.g}</button>
    <button class="fleche d" data-act="defiler" data-sens="1" aria-label="Suivant">${ICO.d}</button>
  </section>`;
}
function vue(html, cls = '') {
  const v = $('#vue');
  v.innerHTML = `<div class="page ${cls}">${html}</div>`;
}
function ambiance(t) {
  document.documentElement.style.setProperty('--teinte', t ? `hsla(${teinte(t)}, 70%, 55%, .16)` : 'rgba(120,120,160,.12)');
}
const infoReprise = r => [r.s ? `S${r.s}` : r.s_nom, r.ep != null ? `Épisode ${r.ep}` : r.ep_nom, LANGUE(r.lang || 'vo')].filter(Boolean).join(' · ');

/* ───────────── routeur ───────────── */
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [chemin, qs] = h.split('?');
  const p = chemin.split('/');
  const nom = p[0] || 'accueil';
  const actif = nom === 'accueil' ? '' : nom;
  $$('#nav a.onglet').forEach(a => a.classList.toggle('actif', a.dataset.v === actif));
  clearInterval(S.heroT);
  document.body.classList.remove('feuille-on');
  ambiance(null);
  if (!S.cat.length && nom !== 'reglages') return vueChargement();
  switch (nom) {
    case 'explorer': return vueExplorer(new URLSearchParams(qs || ''));
    case 'o': return vueOeuvre(decodeURIComponent(p.slice(1).join('/')), new URLSearchParams(qs || ''));
    case 'liste': return vueListe();
    case 'planning': return vuePlanning();
    case 'reglages': return vueReglages();
    default: return vueAccueil();
  }
}
let dernierHash = location.hash;
window.addEventListener('hashchange', () => {
  S.scroll[dernierHash] = scrollY;
  dernierHash = location.hash;
  if (S.lecteur && !location.hash.startsWith('#/o/')) fermerLecteur(true);
  route();
  requestAnimationFrame(() => scrollTo(0, S.scroll[location.hash] || 0));
});

function vueChargement(msg = 'Préparation du catalogue…') {
  vue(`<div class="ecran-centre"><div><div class="rouage"></div><p>${esc(msg)}</p></div></div>`);
}

/* ───────────── accueil ───────────── */
async function chargerAccueil(force) {
  if (!force && S.accueil && Date.now() - S.accueilT < 60000) return S.accueil;
  S.accueil = await api('/api/accueil');
  S.accueilT = Date.now();
  if (S.accueil.cat_t && S.catT && S.accueil.cat_t !== S.catT) rechargerCatalogue();
  const nouv = (S.accueil.nouveautes || []).some(n => estSuivi(n.k));
  $$('.pastille-liste').forEach(p => p.hidden = !nouv);
  return S.accueil;
}
const estSuivi = k => !!S.accueil && ((S.accueil.reprendre || []).some(r => r.k === k) || (S.accueil.liste || []).some(r => r.k === k));

function goutsGenres() {
  const A = S.accueil || {};
  const c = {};
  [...(A.reprendre || []), ...(A.liste || [])].forEach(x => (S.parK.get(x.k)?.g || []).forEach(g => c[g] = (c[g] || 0) + 1));
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
function echantillon(arr, n, graine) {
  const a = arr.slice(); let s = graine || 1;
  for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

async function vueAccueil() {
  if (!S.accueil) vue(`<section class="hero squelette" style="border-radius:0"></section>`);
  let A;
  try { A = await chargerAccueil(); } catch (e) { return vue(erreurHtml(e)); }
  if (location.hash.replace(/^#\/?/, '') !== '') return;
  const vus = new Set();
  const E = k => S.parK.get(k);
  const jour = new Date().getDate();

  // héros : ce qu'on regarde, puis le top de la semaine
  const heros = [];
  (A.reprendre || []).slice(0, 2).forEach(r => E(r.k) && heros.push({ e: E(r.k), tag: 'Reprendre', r }));
  (A.top || []).slice(0, 6).forEach((k, i) => E(k) && !heros.some(h => h.e.k === k) && heros.push({ e: E(k), tag: `N°${i + 1} cette semaine` }));
  if (heros.length < 3) echantillon(S.cat.filter(e => e.n >= 8 && e.b), 4, jour).forEach(e => heros.push({ e, tag: 'À découvrir' }));
  S.heros = heros.slice(0, 6);

  const rep = (A.reprendre || []).filter(r => E(r.k)).map(r => carte(E(r.k), {
    act: 'reprendre', info: infoReprise(r), prog: r.nb && r.ep ? r.ep / r.nb : null, info_btn: true, badges: false,
  })).join('');
  const nouv = (A.nouveautes || []).filter(n => E(n.k)).slice(0, 30).map(n => carte(E(n.k), {
    info: `${n.info.replace(/^S\d+ · /, m => m)} · ${LANGUE(n.lang)}${n.quand ? ' · ' + n.quand : ''}`,
    badge: estSuivi(n.k) ? '<span class="b nouv">NOUVEAU</span>' : '', badges: estSuivi(n.k) ? true : false,
  })).join('');
  const auj = (planningLocal(A.planning)[JOURS[(new Date().getDay() + 6) % 7]] || []).filter(p => E(p.k));
  const ce_soir = auj.map(p => carte(E(p.k), { info: `${p.h} · Épisode ${p.ep} · ${LANGUE(p.lang)}`, badges: false })).join('');
  const top = (A.top || []).filter(k => E(k)).slice(0, 10).map((k, i) => {
    const e = E(k);
    return `<a class="top" href="#/o/${enc(k)}"><span class="num">${i + 1}</span><span class="aff">${e.aff || e.p ? `<img loading="lazy" src="${esc(leger(e.aff || e.p, 342))}" alt="">` : ''}</span></a>`;
  }).join('');
  const liste = (A.liste || []).filter(x => E(x.k)).map(x => carte(E(x.k))).join('');
  (A.reprendre || []).forEach(r => vus.add(r.k)); (A.liste || []).forEach(r => vus.add(r.k));
  const genres = goutsGenres();
  let reco = '', recoTitre = '';
  if (genres.length) {
    const g = genres[jour % Math.min(2, genres.length)];
    recoTitre = `Parce que tu aimes <em style="font-style:normal;opacity:.6">${esc(g)}</em>`;
    reco = echantillon(S.cat.filter(e => (e.g || []).includes(g) && (e.n || 0) >= 7.3 && !vus.has(e.k)).sort((a, b) => b.n - a.n).slice(0, 80), 18, jour)
      .map(e => carte(e)).join('');
  }
  const pepites = echantillon(S.cat.filter(e => (e.n || 0) >= 8.2 && !vus.has(e.k)), 18, jour + 7).map(e => carte(e)).join('');
  const vf = S.cat.filter(e => (e.l || []).includes('vf') && e.u).sort((a, b) => b.u - a.u).slice(0, 18).map(e => carte(e)).join('');
  const films = echantillon(S.cat.filter(e => /film|movie/i.test(e.f || '') && (e.n || 0) >= 7.6), 16, jour + 3).map(e => carte(e)).join('');

  vue(`
    ${heroHtml()}
    <div class="rangees">
      ${rangee('Reprendre', rep, { sous: 'synchronisé sur tes 2 comptes', lien: '#/liste' })}
      ${rangee('Nouveaux épisodes', nouv)}
      ${rangee("Aujourd'hui", ce_soir, { sous: 'planning FrAnime', lien: '#/planning' })}
      ${rangee('Top de la semaine', top, { style: '--larg:auto' })}
      ${rangee('Ma liste', liste, { lien: '#/liste' })}
      ${reco ? rangee(recoTitre, reco) : ''}
      ${rangee('Pépites', pepites, { sous: 'les mieux notés' })}
      ${rangee('Dispo en VF', vf)}
      ${rangee('Films', films)}
    </div>`);
  montrerHero(0);
  S.heroT = setInterval(() => montrerHero((S.heroI + 1) % S.heros.length), 9000);
}

function heroHtml() {
  return `<section class="hero" id="hero">
    <div class="hero-img" id="heroImg"></div><div class="hero-voile"></div>
    <div class="hero-txt" id="heroTxt"></div>
    <div class="hero-dots">${S.heros.map((_, i) => `<button data-act="hero" data-i="${i}" aria-label="Diapo ${i + 1}"></button>`).join('')}</div>
  </section>`;
}
async function montrerHero(i) {
  const h = S.heros[i]; if (!h || !$('#hero')) return;
  S.heroI = i;
  const e = h.e;
  const mobile = matchMedia('(max-width: 820px)').matches;
  const img = (mobile && e.aff) ? leger(e.aff, 780) : leger(e.b || e.p, 1280);
  const fond = $('#heroImg');
  fond.style.opacity = 0;
  setTimeout(() => {
    fond.style.setProperty('--img', img ? `url("${img}")` : 'none');
    fond.style.opacity = 1;
    $('#hero').classList.remove('anim'); void fond.offsetWidth; $('#hero').classList.add('anim');
  }, 220);
  ambiance(e.t);
  $$('.hero-dots button').forEach((b, j) => b.classList.toggle('on', j === i));
  const bouton = h.r
    ? `<button class="btn blanc" data-act="reprendre" data-k="${esc(e.k)}">${ICO.play} Reprendre · ${esc(infoReprise(h.r))}</button>`
    : `<button class="btn blanc" data-act="regarder" data-k="${esc(e.k)}">${ICO.play} Regarder</button>`;
  $('#heroTxt').innerHTML = `
    <div class="hero-tag"><i></i>${esc(h.tag)}</div>
    <h1>${esc(e.t)}</h1>
    <div class="meta">${e.n ? `<span class="note">${ICO.etoile}${Number(e.n).toFixed(1)}</span><span class="sep"></span>` : ''}
      ${e.y ? `<span>${e.y}</span><span class="sep"></span>` : ''}${(e.g || []).slice(0, 3).map(esc).join(' · ')}
      ${(e.l || []).map(l => `<span class="b ${l}">${LANGUE(l)}</span>`).join('')}</div>
    <p class="hero-desc" id="heroDesc">&nbsp;</p>
    <div class="actions">${bouton}<a class="btn verre" href="#/o/${enc(e.k)}">${ICO.info} Plus d'infos</a></div>`;
  try {
    const o = await oeuvreCache(e.k);
    if (S.heroI === i && $('#heroDesc')) $('#heroDesc').textContent = o.synopsis || '';
    if (mobile && o.aff_hd && S.heroI === i) fond.style.setProperty('--img', `url("${o.aff_hd}")`);
  } catch { /* tant pis */ }
}
async function oeuvreCache(k, force) {
  const c = S.oeuvres.get(k);
  if (c && !force && Date.now() - c._t < 120000) return c;
  const o = await api('/api/oeuvre?k=' + enc(k));
  o._t = Date.now();
  S.oeuvres.set(k, o);
  return o;
}

// œuvres proches : genres en commun (indice de Jaccard) + note, sans la même licence
function similaires(e, n = 16) {
  const g = new Set(e.g || []);
  if (g.size < 2) return [];
  const racine = t => norm(t).split(' ').find(w => w.length >= 4) || norm(t);
  const r0 = racine(e.t);
  return S.cat.filter(x => x.k !== e.k && (x.g || []).length && racine(x.t) !== r0)
    .map(x => { const c = x.g.filter(y => g.has(y)).length; return [x, c / (g.size + x.g.length - c)]; })
    .filter(([x, j]) => j >= 0.4 && (x.n || 0) >= 6.8)
    .map(([x, j]) => [x, j * 10 + (x.n || 0) / 2])
    .sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}

/* ───────────── explorer ───────────── */
function scoreRecherche(e, q, mots) {
  const x = e.x || norm(e.t);
  const titres = x.split('|');
  let s = 0;
  if (titres.includes(q)) s = 100;
  else if (titres.some(t => t.startsWith(q))) s = 80;
  else if (mots.every(m => (' ' + x.replace(/\|/g, ' ')).includes(' ' + m))) s = 60;
  else if (x.includes(q)) s = 40;
  else return 0;
  return s + (e.n || 0) / 2 + (e.fa && e.as ? 1 : 0);
}
// filtres d'Explorer : [clé, titre, [[valeur, texte, texte court (pastille)]]]
const FILTRES = [
  ['tri', 'Trier par', [['', 'Auto'], ['note', 'Mieux notés', 'Tri : notes'], ['recent', 'Mis à jour', 'Tri : mis à jour'], ['annee', 'Plus récents', 'Tri : récents'], ['ancien', 'Plus anciens', 'Tri : anciens'], ['az', 'A → Z', 'Tri : A → Z']]],
  ['lang', 'Langue', [['', 'Toutes'], ['vo', 'VOSTFR'], ['vf', 'VF']]],
  ['type', 'Format', [['', 'Tout'], ['serie', 'Séries'], ['film', 'Films'], ['ova', 'OVA / spéciaux', 'OVA'], ['ona', 'Web (ONA)', 'ONA']]],
  ['statut', 'Statut', [['', 'Tous'], ['encours', 'En cours de diffusion', 'En cours'], ['termine', 'Terminés']]],
  ['epoque', 'Sortie', [['', 'Toutes'], ['2025', '2025 et +'], ['2020', '2020 – 2024'], ['2010', '2010 – 2019'], ['2000', '2000 – 2009'], ['vieux', 'Avant 2000']]],
  ['note', 'Note minimum', [['', 'Toutes'], ['7', '★ 7+', 'Note 7+'], ['8', '★ 8+', 'Note 8+'], ['8.5', '★ 8,5+', 'Note 8,5+']]],
  ['src', 'Site', [['', 'Tous'], ['deux', 'Sur les 2 sites', 'Les 2 sites'], ['fa', 'FrAnime'], ['as', 'Anime-Sama']]],
  ['suivi', 'Mon suivi', [['', 'Tout'], ['nouveau', 'Jamais commencés', 'Jamais commencés'], ['encours', 'Commencés'], ['liste', 'Dans ma liste']]],
];
const formatDe = e => {
  const f = String(e.f || '').toLowerCase();
  return /film|movie/.test(f) ? 'film' : /ova|oav|special|spécial/.test(f) ? 'ova' : /^ona/.test(f) ? 'ona' : 'serie';
};
const EPOQUES = { 2025: y => y >= 2025, 2020: y => y >= 2020 && y < 2025, 2010: y => y >= 2010 && y < 2020, 2000: y => y >= 2000 && y < 2010, vieux: y => y > 0 && y < 2000 };
function filtrer() {
  const F = S.explorer;
  const q = norm(F.q), mots = q.split(' ').filter(Boolean);
  const A = S.accueil || {};
  const commences = new Set((A.reprendre || []).map(x => x.k)), enListe = new Set((A.liste || []).map(x => x.k));
  const nmin = parseFloat(F.note) || 0;
  let r = S.cat.filter(e => {
    const g = e.g || [];
    if (F.genres.length && !F.genres.every(x => g.includes(x))) return false;
    if (F.sans.length && F.sans.some(x => g.includes(x))) return false;
    if (F.lang && !(e.l || []).includes(F.lang)) return false;
    if (F.type && formatDe(e) !== F.type) return false;
    if (F.statut === 'encours' && !/en cours/.test(e.st || '')) return false;
    if (F.statut === 'termine' && !/termin/.test(e.st || '')) return false;
    if (F.epoque && !EPOQUES[F.epoque](e.y || 0)) return false;
    if (nmin && !((e.n || 0) >= nmin)) return false;
    if (F.src === 'deux' && !(e.fa && e.as)) return false;
    if (F.src === 'fa' && !e.fa) return false;
    if (F.src === 'as' && !e.as) return false;
    if (F.suivi === 'nouveau' && commences.has(e.k)) return false;
    if (F.suivi === 'encours' && !commences.has(e.k)) return false;
    if (F.suivi === 'liste' && !enListe.has(e.k)) return false;
    return true;
  });
  const tri = F.tri || (q ? 'pert' : 'recent');
  if (q) r = r.map(e => [e, scoreRecherche(e, q, mots)]).filter(x => x[1] > 0).map(x => (x[0]._s = x[1], x[0]));
  const cmp = {
    pert: (a, b) => (b._s || 0) - (a._s || 0),
    note: (a, b) => (b.n || 0) - (a.n || 0) || (b.u || 0) - (a.u || 0),
    recent: (a, b) => (b.u || 0) - (a.u || 0) || (b.y || 0) - (a.y || 0),
    annee: (a, b) => (b.y || 0) - (a.y || 0) || (b.n || 0) - (a.n || 0),
    ancien: (a, b) => (a.y || 9999) - (b.y || 9999) || (b.n || 0) - (a.n || 0),
    az: (a, b) => norm(a.t).localeCompare(norm(b.t)),
  }[tri];
  return r.sort(cmp);
}
const etatGenre = g => S.explorer.genres.includes(g) ? 'on' : S.explorer.sans.includes(g) ? 'exclu' : '';
function htmlFiltres() {
  const F = S.explorer;
  const cpt = {};
  S.cat.forEach(e => (e.g || []).forEach(g => cpt[g] = (cpt[g] || 0) + 1));
  const genres = Object.entries(cpt).filter(x => x[1] >= 4).sort((a, b) => b[1] - a[1]);
  const sec = ([cle, titre, vals]) => `<section class="f-sec"><h3>${titre}</h3><div class="f-chips">${vals.map(([v, t]) =>
    `<button class="chip f ${F[cle] === v ? 'on' : ''}" data-act="filtre" data-cle="${cle}" data-val="${v}">${t}</button>`).join('')}</div></section>`;
  return sec(FILTRES[0]) + `<section class="f-sec"><h3>Genres <small>1 toucher : avec · 2 : sans</small></h3><div class="f-chips">${genres.map(([g, n]) =>
    `<button class="chip f ${etatGenre(g)}" data-act="genre" data-v="${esc(g)}">${esc(g)}<small>${n}</small></button>`).join('')}</div></section>`
    + FILTRES.slice(1).map(sec).join('');
}
function nbFiltres() {
  const F = S.explorer;
  return F.genres.length + F.sans.length + FILTRES.filter(([c]) => F[c]).length;
}
function dessinerActifs() {
  const F = S.explorer, el = $('#actifs');
  if (!el) return;
  const pills = [];
  F.genres.forEach(g => pills.push(['genre', g, g]));
  F.sans.forEach(g => pills.push(['genre', g, 'Sans ' + g]));
  FILTRES.forEach(([c, , vals]) => { if (F[c]) { const v = vals.find(x => x[0] === F[c]); if (v) pills.push([c, '', v[2] || v[1]]); } });
  el.innerHTML = pills.map(([c, v, t]) => `<button class="pill" data-act="filtre-off" data-cle="${c}" data-v="${esc(v)}">${esc(t)}<span aria-hidden="true">×</span></button>`).join('')
    + (pills.length > 1 ? '<button class="pill raz" data-act="filtres-raz">Tout effacer</button>' : '');
  const n = nbFiltres();
  $$('.nb-filtres').forEach(b => { b.textContent = n || ''; b.hidden = !n; });
}
function majFiltres(redessinerPanneau) {
  if (redessinerPanneau) { const c = $('#filtres .feuille-corps'); if (c) { const y = c.scrollTop; c.innerHTML = htmlFiltres(); c.scrollTop = y; } }
  dessinerActifs();
  dessinerResultats();
}
// recherches récentes (cet appareil)
const recherches = () => { try { return JSON.parse(localStorage.getItem('kizuna-recherches') || '[]'); } catch { return []; } };
function retenirRecherche(q) {
  q = (q || '').trim();
  if (q.length < 2) return;
  localStorage.setItem('kizuna-recherches', JSON.stringify([q, ...recherches().filter(x => norm(x) !== norm(q))].slice(0, 8)));
}
function dessinerRecents() {
  const el = $('#recents');
  if (!el) return;
  const r = S.explorer.q ? [] : recherches();
  el.innerHTML = r.length ? `<span>Récemment</span>${r.map(x => `<button class="pill" data-act="recherche" data-v="${esc(x)}">${esc(x)}</button>`).join('')}<button class="pill raz" data-act="recherches-oublier">Effacer</button>` : '';
}
function vueExplorer(params) {
  const F = S.explorer;
  if (params.has('q')) F.q = params.get('q');
  if (params.has('genre')) { F.genres = [params.get('genre')]; F.sans = []; }
  if (!S.accueil) chargerAccueil().then(() => { if (S.explorer.suivi && location.hash.startsWith('#/explorer')) dessinerResultats(); }).catch(() => {});
  vue(`
    <div class="entete-page"><h1>Explorer</h1><p>${S.cat.length.toLocaleString('fr')} œuvres · FrAnime + Anime-Sama réunis</p></div>
    <div class="recherche">
      <div class="recherche-ligne">
        <label class="champ">${ICO.explorer}<input id="q" type="search" placeholder="${matchMedia('(max-width: 820px)').matches ? 'Rechercher un anime…' : 'Titre, titre japonais, anglais…'}" value="${esc(F.q)}" autocomplete="off" enterkeyhint="search">
          <button class="btn petit verre" data-act="hasard" title="Une œuvre au hasard (parmi les résultats)">${ICO.hasard}<span>Au hasard</span></button></label>
        <button class="btn verre bouton-filtres" data-act="filtres-ouvrir">${ICO.filtres}<span>Filtres</span><b class="nb-filtres" hidden></b></button>
      </div>
    </div>
    <div class="explorer">
      <aside class="filtres-panneau" id="filtres" aria-label="Filtres">
        <div class="feuille-tete"><b>Filtres</b><button class="btn petit verre rond" data-act="filtres-fermer" aria-label="Fermer">${ICO.fermer}</button></div>
        <div class="feuille-corps">${htmlFiltres()}</div>
        <div class="feuille-pied"><button class="btn verre" data-act="filtres-raz">Tout effacer</button><button class="btn blanc" data-act="filtres-fermer" id="voir-res">Voir</button></div>
      </aside>
      <div class="resultats">
        <div class="recents" id="recents"></div>
        <div class="actifs" id="actifs"></div>
        <div class="compte" id="compte"></div>
        <div class="grille" id="grille"></div><div class="fin" id="fin"></div>
      </div>
    </div>`);
  const champ = $('#q');
  let t, tr;
  champ.addEventListener('input', () => {
    clearTimeout(t); clearTimeout(tr);
    t = setTimeout(() => { F.q = champ.value; history.replaceState(null, '', '#/explorer' + (F.q ? '?q=' + enc(F.q) : '')); dessinerResultats(); dessinerRecents(); }, 110);
    tr = setTimeout(() => { if (S.resultats && S.resultats.length) retenirRecherche(champ.value); }, 1800);
  });
  champ.addEventListener('keydown', ev => { if (ev.key === 'Enter') { retenirRecherche(champ.value); champ.blur(); } });
  if (!matchMedia('(hover: none)').matches) champ.focus();
  dessinerRecents();
  dessinerActifs();
  dessinerResultats();
}
function dessinerResultats() {
  const res = filtrer();
  S.resultats = res; S.resN = 0;
  const txt = `${res.length.toLocaleString('fr')} résultat${res.length > 1 ? 's' : ''}`;
  $('#compte').textContent = txt;
  const v = $('#voir-res'); if (v) v.textContent = res.length ? 'Voir ' + txt : 'Aucun résultat';
  $('#grille').innerHTML = res.length ? '' : `<p class="vide" style="grid-column:1/-1">Rien ne correspond.${nbFiltres() ? ' <a href="#/explorer" data-act="filtres-raz" style="text-decoration:underline">Effacer les filtres</a>' : ''}</p>`;
  plusResultats();
  if (S.obs) S.obs.disconnect();
  S.obs = new IntersectionObserver(en => en[0].isIntersecting && plusResultats(), { rootMargin: '900px' });
  S.obs.observe($('#fin'));
}
function plusResultats() {
  if (!S.resultats || S.resN >= S.resultats.length || !$('#grille')) return;
  const lot = S.resultats.slice(S.resN, S.resN + 60);
  S.resN += lot.length;
  $('#grille').insertAdjacentHTML('beforeend', lot.map(e => carte(e)).join(''));
}

/* ───────────── fiche d'une œuvre ───────────── */
async function vueOeuvre(k, params) {
  const e = S.parK.get(k);
  if (!e) return vue(`<div class="ecran-centre"><div><h1>Introuvable</h1><p>Cette œuvre n'est plus dans le catalogue.</p><a class="btn blanc" href="#/">Accueil</a></div></div>`);
  ambiance(e.t);
  const fondImg = leger(e.b || e.p, 1280);
  vue(`
    <section class="oeuvre-hero">
      <div class="hero-img" style="--img:url('${esc(fondImg || '')}')"></div><div class="hero-voile"></div>
      <div class="oeuvre-haut">
        <div class="affiche" style="--h:${teinte(e.t)}"><div class="ph">${esc(initiales(e.t))}</div>${e.aff || e.p ? `<img id="aff" src="${esc(e.aff || e.p)}" alt="" style="position:absolute;inset:0" onerror="this.remove()">` : ''}</div>
        <div>
          <h1>${esc(e.t)}</h1>
          ${e.a ? `<p class="alt">${esc(e.a)}</p>` : ''}
          <div class="meta">${e.n ? `<span class="note">${ICO.etoile}${Number(e.n).toFixed(1)}</span><span class="sep"></span>` : ''}
            ${e.y ? `<span>${e.y}</span><span class="sep"></span>` : ''}${e.f ? `<span>${esc(e.f)}</span><span class="sep"></span>` : ''}
            ${e.st ? `<span>${esc(e.st[0].toUpperCase() + e.st.slice(1))}</span>` : ''}</div>
          <div class="chips">${(e.g || []).slice(0, 8).map(g => `<a class="chip" href="#/explorer?genre=${enc(g)}">${esc(g)}</a>`).join('')}
            ${e.fa ? '<span class="chip"><span class="pt" style="color:#fff"></span>FrAnime</span>' : ''}${e.as ? '<span class="chip"><span class="pt" style="color:#9fd0ff"></span>Anime-Sama</span>' : ''}</div>
          <p class="synopsis court" id="syn"><span class="squelette" style="display:block;height:70px"></span></p>
          <div class="actions oeuvre-actions" id="actions"></div>
        </div>
      </div>
    </section>
    <section class="panneau" id="panneau"><div class="squelette" style="height:140px"></div></section>
    <div class="similaires">${rangee('Dans le même esprit', similaires(e).map(x => carte(x)).join(''), { sous: 'mêmes genres, bien notés' })}</div>`);
  let o;
  try { o = await oeuvreCache(k, true); } catch (err) { $('#panneau').innerHTML = `<p class="vide">${esc(err.message)}</p>`; return; }
  if (decodeURIComponent(location.hash.slice(4).split('?')[0]) !== k) return;
  if (o.aff_hd && $('#aff')) $('#aff').src = o.aff_hd;
  const syn = $('#syn');
  syn.textContent = o.synopsis || 'Pas de résumé.';
  if (syn.scrollHeight > syn.clientHeight + 4) syn.insertAdjacentHTML('afterend', `<button class="plus" data-act="plus">Lire la suite</button>`);
  dessinerActions(o);
  S.fiche = { o, k };
  await initEpisodes(o);
  // lien direct « #/o/<k>?lire=<n°> » (notifications, raccourcis) : lance l'épisode
  const lire = params && params.get('lire');
  if (lire != null && S.fiche && S.fiche.k === k && S.fiche.eps) {
    history.replaceState(null, '', '#/o/' + enc(k));
    if (lire === 'suite') return reprendreDirect(k);
    const i = S.fiche.eps.findIndex(x => String(x.num) === lire);
    if (i >= 0) ouvrirLecteur(S.fiche, i);
  }
}
function dessinerActions(o) {
  const r = o.reprendre;
  $('#actions').innerHTML = `
    <button class="btn blanc" data-act="${r ? 'reprendre' : 'regarder'}" data-k="${esc(o.k)}">${ICO.play} ${r ? 'Reprendre · ' + esc(infoReprise(r)) : 'Regarder'}</button>
    <button class="btn verre" data-act="liste" data-k="${esc(o.k)}">${o.en_liste ? ICO.check + ' Dans ma liste' : ICO.plus + ' Ma liste'}</button>
    ${r ? `<button class="btn verre rond" data-act="retirer-histo" data-k="${esc(o.k)}" title="Retirer de « Reprendre »">${ICO.retirer}</button>` : ''}`;
}

const saisonsDe = (o, src) => (o.sources[src] || {}).saisons || [];
function etatInitial(o) {
  const r = o.reprendre;
  const dispo = { fa: saisonsDe(o, 'fa').length > 0, as: saisonsDe(o, 'as').length > 0 };
  let src = r && dispo[r.src] ? r.src : (S.prefs.source !== 'auto' && dispo[S.prefs.source] ? S.prefs.source : (dispo.fa ? 'fa' : 'as'));
  if (!dispo[src]) src = dispo.fa ? 'fa' : dispo.as ? 'as' : null;
  if (!src) return null;
  const ss = saisonsDe(o, src);
  let si = 0;
  if (r) {
    if (src === 'fa') si = r.s_idx != null && ss[r.s_idx] ? r.s_idx : Math.max(0, ss.findIndex(s => s.num === r.s));
    else si = Math.max(0, ss.findIndex(s => (r.chemin && s.chemin === r.chemin)) >= 0 ? ss.findIndex(s => s.chemin === r.chemin) : ss.findIndex(s => s.num === r.s));
    if (si < 0) si = 0;
  }
  const lang = r ? interne(r.lang || 'vo') : S.prefs.lang;
  return { src, si, lang };
}
function initEpisodes(o) {
  const st = etatInitial(o);
  if (!st) { $('#panneau').innerHTML = `<h2>Épisodes</h2><p class="vide">Aucun épisode disponible pour l'instant.</p>`; return; }
  S.fiche.st = st;
  return chargerPanneau();
}
function langueSite(src, saison, langInt, dispo) {
  if (src === 'fa') {
    if (langInt === 'vf' && saison.vf) return 'vf';
    if (langInt === 'vo' && saison.vo) return 'vo';
    return saison.vo ? 'vo' : 'vf';
  }
  const voulu = langInt === 'vf' ? 'vf' : 'vostfr';
  if (dispo && dispo.length && !dispo.includes(voulu)) return langInt === 'vf' ? (dispo.find(l => l.startsWith('vf')) || dispo[0]) : (dispo.includes('vostfr') ? 'vostfr' : dispo[0]);
  return voulu;
}
async function chargerEpisodes(src, saison, lang, k) {
  const q = src === 'fa' ? `src=fa&s=${saison.i}&lang=${lang}` : `src=as&chemin=${enc(saison.chemin)}&lang=${enc(lang)}`;
  try {
    return await api(`/api/episodes?k=${enc(k)}&${q}`);
  } catch (err) {
    if (src === 'as' && lang !== saison.lang) return api(`/api/episodes?k=${enc(k)}&src=as&chemin=${enc(saison.chemin)}&lang=${enc(saison.lang)}`);
    throw err;
  }
}
async function chargerPanneau() {
  const F = S.fiche, o = F.o, st = F.st;
  const ss = saisonsDe(o, st.src);
  const saison = ss[st.si] || ss[0];
  const p = $('#panneau');
  if (!p) return;
  let lang = langueSite(st.src, saison, st.lang, st.dispo);
  const deux = saisonsDe(o, 'fa').length && saisonsDe(o, 'as').length;
  const entete = (langs) => `
    <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><h2>Épisodes</h2>
      <span class="sync-note">${ICO.sync} Ta progression part sur ${[o.fa ? 'FrAnime' : '', o.as ? 'Anime-Sama' : ''].filter(Boolean).join(' et ')}</span></div>
    <div class="barre">
      ${deux ? `<div class="seg"><button class="${st.src === 'fa' ? 'on' : ''}" data-act="src" data-v="fa">FrAnime</button><button class="${st.src === 'as' ? 'on' : ''}" data-act="src" data-v="as">Anime-Sama</button></div>` : `<span class="etiq">${st.src === 'fa' ? 'FrAnime' : 'Anime-Sama'}</span>`}
      <div class="seg">${langs.map(l => `<button class="${l === lang ? 'on' : ''}" data-act="langue" data-v="${l}">${LANGUE(l)}</button>`).join('')}</div>
    </div>
    ${ss.length > 1 ? `<div class="saisons">${ss.map((s, i) => `<button class="chip ${i === st.si ? 'on' : ''}" data-act="saison" data-i="${i}">${esc(s.nom)}</button>`).join('')}</div><div style="height:14px"></div>` : ''}`;
  const langsFa = s => [s.vo ? 'vo' : null, s.vf ? 'vf' : null].filter(Boolean);
  p.innerHTML = entete(st.src === 'fa' ? langsFa(saison) : (st.dispo || [lang])) + `<div class="grille-eps"><div class="squelette" style="height:74px;grid-column:1/-1"></div></div>`;
  let d;
  try { d = await chargerEpisodes(st.src, saison, lang, F.k); } catch (err) {
    $('.grille-eps', p).innerHTML = `<p class="vide" style="grid-column:1/-1">${esc(err.message)}</p>`; return;
  }
  if (S.fiche !== F) return;
  if (st.src === 'as') { st.dispo = d.langs && d.langs.length ? d.langs : [lang]; if (!st.dispo.includes(lang)) lang = st.dispo[0]; }
  F.eps = d.eps; F.saison = saison; F.lang = lang;
  p.innerHTML = entete(st.src === 'fa' ? langsFa(saison) : st.dispo) + `<div class="grille-eps">${grilleEps(F)}</div>`;
}
function etatEps(F) {
  const o = F.o, r = o.reprendre;
  const sNum = F.st.src === 'fa' ? numero(F.saison.nom) : F.saison.num;
  const vus = new Set((o.vus || []).filter(v => (v.s || null) == (sNum || null) || (!v.s && sNum === 1)).map(v => String(v.ep)));
  const cours = r && (r.s == null || r.s === sNum || (r.chemin && r.chemin === F.saison.chemin)) ? r.ep : null;
  return { vus, cours };
}
function grilleEps(F) {
  if (!F.eps.length) return `<p class="vide" style="grid-column:1/-1">Pas d'épisode dans cette langue pour cette saison.</p>`;
  const { vus, cours } = etatEps(F);
  return F.eps.map((ep, i) => {
    const special = !/^(é|e)pisode\s*\d+(\.\d+)?$/i.test(ep.nom);
    const vu = vus.has(String(ep.num)) || (cours != null && ep.num < cours);
    const enc_ = cours != null && ep.num === cours;
    return `<button class="ep ${vu ? 'vu' : ''} ${enc_ ? 'encours' : ''}" data-act="ep" data-i="${i}">
      <b>${special && ep.num == null ? 'SP' : esc(ep.num)}</b><span>${enc_ ? 'En cours' : esc(special ? ep.nom : 'Épisode')}</span></button>`;
  }).join('');
}

/* ───────────── lecteur ───────────── */
function ouvrirLecteur(F, i) {
  const o = F.o;
  S.lecteur = { k: F.k, o, e: S.parK.get(F.k), src: F.st.src, saison: F.saison, si: F.st.si, lang: F.lang, eps: F.eps, i, li: null };
  const L = $('#lecteur');
  L.hidden = false;
  document.body.style.overflow = 'hidden';
  if (!history.state || !history.state.lecteur) history.pushState({ lecteur: true }, '', location.hash);
  jouer(i);
}
function fermerLecteur(sansHisto) {
  if (!S.lecteur) return;
  S.lecteur = null;
  $('#lecteur').hidden = true;
  $('#l-cadre').innerHTML = '';
  document.body.style.overflow = '';
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (!sansHisto && history.state && history.state.lecteur) history.back();
  if (S.fiche && location.hash.startsWith('#/o/')) { oeuvreCache(S.fiche.k, true).then(o => { if (S.fiche) { S.fiche.o = o; dessinerActions(o); const g = $('.grille-eps'); if (g && S.fiche.eps) g.innerHTML = grilleEps(S.fiche); } }).catch(() => {}); }
  S.accueilT = 0;
}
window.addEventListener('popstate', () => { if (S.lecteur && !(history.state && history.state.lecteur)) fermerLecteur(true); });

// protection anti-pubs (iframe « sandbox ») : réglable lecteur par lecteur, certains refusent de jouer avec
const cleLecteur = () => { const P = S.lecteur; const l = P && P.eps[P.i] && P.eps[P.i].lecteurs[P.li]; return l ? norm(l.nom).replace(/ /g, '') : ''; };
const nomLecteur = () => { const P = S.lecteur; const l = P && P.eps[P.i] && P.eps[P.i].lecteurs[P.li]; return l ? l.nom : 'ce lecteur'; };
const protege = () => !!S.prefs.sandbox && !(S.prefs.libres || {})[cleLecteur()];
function majLecteurUI() {
  const P = S.lecteur, ep = P.eps[P.i];
  $('#l-titre').innerHTML = `<b>${esc(P.e.t)}</b><span>${esc(P.saison.nom)} · ${esc(ep.nom)} · ${LANGUE(P.lang)} · ${P.src === 'fa' ? 'FrAnime' : 'Anime-Sama'}</span>`;
  $('#l-lecteurs').innerHTML = ep.lecteurs.map((l, j) => `<button class="chip ${j === P.li ? 'on' : ''} ${l.mort ? 'mort' : ''}" data-act="lect" data-j="${j}">${esc(l.nom)}${l.hd ? ' <span class="hd">HD</span>' : ''}</button>`).join('')
    || '<span class="vide">Aucun lecteur</span>';
  const { vus, cours } = S.fiche && S.fiche.eps === P.eps ? etatEps(S.fiche) : { vus: new Set(), cours: null };
  $('#l-eps').innerHTML = P.eps.map((x, j) => `<button class="${j === P.i ? 'on' : ''} ${vus.has(String(x.num)) || (cours != null && x.num < cours) ? 'vu' : ''}" data-act="lep" data-j="${j}">${esc(x.num ?? 'SP')}</button>`).join('');
  const on = $('#l-eps button.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#l-prec').disabled = P.i === 0;
  majBouclier();
}
function majBouclier() {
  const b = $('#l-pubs'); if (!b || !S.lecteur) return;
  b.classList.toggle('on', protege());
  b.title = protege() ? `Pubs bloquées sur ${nomLecteur()} : touche si la vidéo ne démarre pas` : `Pubs autorisées sur ${nomLecteur()} (retenu)`;
  $('#l-astuce').textContent = protege() ? 'Vidéo bloquée ? →' : 'Sans protection';
}
function attente(etat, msg) {
  const a = $('#l-attente');
  a.hidden = etat === 'ok';
  a.classList.toggle('erreur', etat === 'erreur');
  a.innerHTML = etat === 'erreur'
    ? `<div><p style="color:#fff;font-weight:700;margin-bottom:6px">Ce lecteur ne répond pas</p><p>${esc(msg || '')}</p>
       <div class="actions" style="justify-content:center;margin-top:14px"><button class="btn petit blanc" data-act="lect-suivant">Lecteur suivant</button>
       <button class="btn petit verre" data-act="relancer">Réessayer</button></div></div>`
    : `<div><div class="rouage"></div><p>${esc(msg || 'Chargement de la vidéo…')}</p></div>`;
}
function poserIframe(url) {
  const c = $('#l-cadre');
  c.innerHTML = '';
  if (!url) return;
  const f = document.createElement('iframe');
  f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
  f.allowFullscreen = true;
  f.setAttribute('allowfullscreen', '');
  if (protege()) f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock allow-pointer-lock');
  f.addEventListener('load', () => attente('ok'));
  f.src = url;
  if (protege() && !S.prefs.astuceVue) {
    S.prefs.astuceVue = true; sauverPrefs();
    setTimeout(() => toast('Une vidéo ne démarre pas ? Touche 🛡 : la protection anti-pubs sera retirée pour ce lecteur seulement', 7000), 2500);
  }
  c.appendChild(f);
  setTimeout(() => { if (S.lecteur && $('#l-cadre iframe') === f) attente('ok'); }, 9000);
}
async function jouer(i, li) {
  const P = S.lecteur; if (!P) return;
  if (P.i !== i) P.auto = 0;
  P.i = i;
  const ep = P.eps[i], L = ep.lecteurs;
  if (li == null) {
    li = S.prefs.hote ? L.findIndex(l => !l.mort && norm(l.nom) === S.prefs.hote) : -1;
    if (li < 0) li = Math.max(0, L.findIndex(l => !l.mort));
  }
  P.li = li;
  majLecteurUI();
  poserIframe(null);
  attente('charge', `${L[li] ? L[li].nom : ''} · ${ep.nom}`);
  if (!L.length) return attente('erreur', 'Aucun lecteur pour cet épisode.');
  try {
    const l = L[li];
    const q = P.src === 'fa' ? `src=fa&s=${P.saison.i}&e=${ep.i}&lang=${P.lang}&l=${l.i}`
      : `src=as&chemin=${enc(P.saison.chemin)}&lang=${enc(P.lang)}&id=${enc(l.id)}`;
    const r = await api(`/api/lecteur?k=${enc(P.k)}&${q}`);
    if (S.lecteur !== P || P.i !== i || P.li !== li) return;
    poserIframe(r.url);
    synchroniser(P, ep);
  } catch (err) {
    if (S.lecteur !== P || P.i !== i) return;
    const suivant = L.findIndex((l, j) => j > li && !l.mort);
    L[li].mort = true;
    if (suivant >= 0 && (P.auto || 0) < 4) { P.auto = (P.auto || 0) + 1; toast(`${L[li].nom} indisponible → ${L[suivant].nom}`); return jouer(i, suivant); }
    attente('erreur', err.message);
  }
}
function synchroniser(P, ep) {
  if (ESSAI) { $('#l-sync').innerHTML = '<span>Mode essai : rien n’est synchronisé</span>'; return; }
  const o = P.o, langInt = interne(P.lang);
  const sNum = P.src === 'fa' ? numero(P.saison.nom) : P.saison.num;
  let as = null, fa = null;
  if (P.src === 'as') as = { chemin: P.saison.chemin, lang: P.lang, saison: P.saison.nom, ep_nom: ep.nom_as || `Episode ${ep.num}`, ep_idx: ep.i };
  else if (sNum != null) {
    const sa = saisonsDe(o, 'as').find(x => x.num === sNum);
    if (sa) as = { chemin: sa.chemin, lang: langInt === 'vf' ? 'vf' : 'vostfr', saison: sa.nom, ep_nom: `Episode ${ep.num}`, ep_idx: Math.max(0, Math.round(ep.num) - 1) };
  }
  if (P.src === 'fa') fa = { saison: sNum ?? 1, ep: ep.num };
  else if (sNum != null && saisonsDe(o, 'fa').some(x => numero(x.nom) === sNum)) fa = { saison: sNum, ep: ep.num };
  const C = (S.accueil || {}).comptes || {};
  const cibles = [as && C.as && C.as.connecte ? 'Anime-Sama' : null, fa && C.fa && C.fa.connecte ? 'FrAnime' : null].filter(Boolean);
  $('#l-sync').innerHTML = `${ICO.sync}<span>${cibles.length ? 'Envoi à ' + cibles.join(' + ') + '…' : 'Enregistré dans Kizuna'}</span>`;
  api('/api/regarde', {
    k: P.k, src: P.src, saison: P.saison.nom, s_num: sNum, s_idx: P.src === 'fa' ? P.saison.i : null,
    chemin: P.src === 'as' ? P.saison.chemin : null, lang: langInt, ep_nom: ep.nom, ep_num: ep.num, ep_idx: ep.i,
    nb_eps: P.eps.length, as, fa,
  }).then(() => {
    if (S.lecteur === P) $('#l-sync').innerHTML = `${ICO.check}<span>${cibles.length ? 'Synchronisé · ' + cibles.join(' + ') : 'Enregistré'}</span>`;
    S.accueilT = 0;
  }).catch(() => { if (S.lecteur === P) $('#l-sync').innerHTML = `<span class="etat ko">Synchro impossible</span>`; });
}
async function epSuivant(dir = 1) {
  const P = S.lecteur; if (!P) return;
  const ep = P.eps[P.i];
  if (dir > 0) marquerVu(P, ep, true, true);
  const j = P.i + dir;
  if (j >= 0 && j < P.eps.length) return jouer(j);
  if (dir < 0) return;
  const ss = saisonsDe(P.o, P.src);
  const si = ss.indexOf(P.saison);
  if (si >= 0 && si + 1 < ss.length) {
    const s = ss[si + 1];
    const lang = langueSite(P.src, s, interne(P.lang));
    try {
      const d = await chargerEpisodes(P.src, s, lang, P.k);
      if (d.eps.length) { P.saison = s; P.si = si + 1; P.eps = d.eps; P.lang = lang; toast(`${s.nom} ▶`); return jouer(0); }
    } catch { /* rien */ }
  }
  toast("C'était le dernier épisode dispo ✨");
}
function marquerVu(P, ep, vu = true, silencieux) {
  if (ESSAI) return;
  const sNum = P.src === 'fa' ? numero(P.saison.nom) : P.saison.num;
  const faS = P.src === 'fa' ? sNum : (saisonsDe(P.o, 'fa').some(x => numero(x.nom) === sNum) ? sNum : null);
  api('/api/vu', { k: P.k, s: sNum || 0, lang: interne(P.lang), ep: ep.num, vu, fa_saison: faS })
    .then(() => { if (!silencieux) toast(vu ? 'Marqué comme vu ✓' : 'Marqué comme non vu'); })
    .catch(() => {});
  (P.o.vus = P.o.vus || []).push({ s: sNum, lang: interne(P.lang), ep: ep.num });
}

/* ───────────── reprendre directement ───────────── */
async function reprendreDirect(k, depuisDebut) {
  toast('Chargement…', 1200);
  let o;
  try { o = await oeuvreCache(k, true); } catch (err) { return toast(err.message); }
  const st = etatInitial(o);
  if (!st) return toast('Aucun épisode disponible');
  const ss = saisonsDe(o, st.src);
  const saison = ss[st.si] || ss[0];
  let lang = langueSite(st.src, saison, st.lang);
  let d;
  try { d = await chargerEpisodes(st.src, saison, lang, k); } catch (err) { return toast(err.message); }
  if (st.src === 'as' && d.langs && d.langs.length && !d.langs.includes(lang)) lang = d.langs[0];
  if (!d.eps.length) return toast('Aucun épisode dans cette langue');
  const r = o.reprendre;
  let i = 0;
  if (r && !depuisDebut && r.ep != null) { i = d.eps.findIndex(x => x.num === r.ep); if (i < 0) i = 0; }
  S.fiche = S.fiche && S.fiche.k === k ? S.fiche : { o, k, st };
  const F = { o, k, st: Object.assign({}, st, { si: ss.indexOf(saison) }), saison, lang, eps: d.eps };
  ouvrirLecteur(F, i);
}

/* ───────────── ma liste ───────────── */
async function vueListe() {
  vue(`<div class="entete-page"><h1>Ma liste</h1><p>Tes deux comptes réunis.</p></div><div class="conteneur"><div class="squelette" style="height:200px"></div></div>`);
  let A;
  try { A = await chargerAccueil(true); } catch (e) { return vue(erreurHtml(e)); }
  if (!location.hash.startsWith('#/liste')) return;
  const E = k => S.parK.get(k);
  const de = x => (x.de || []).map(s => s.replace('anime-sama', 'Anime-Sama').replace('franime', 'FrAnime').replace('kizuna', 'Kizuna')).join(' · ');
  const rep = (A.reprendre || []).filter(r => E(r.k)).map(r => carte(E(r.k), { act: 'reprendre', info: infoReprise(r) + ' · ' + de({ de: [r.de] }), info_btn: true, badges: false })).join('');
  const lst = (A.liste || []).filter(x => E(x.k)).map(x => carte(E(x.k), { info: de(x) || metaCourte(E(x.k)) })).join('');
  vue(`<div class="entete-page"><h1>Ma liste</h1><p>Anime-Sama + FrAnime + Kizuna, au même endroit.</p></div>
    <section class="rangee" style="margin-top:18px"><header><h2>En cours <small>${(A.reprendre || []).length}</small></h2></header>
      ${rep ? `<div class="grille">${rep}</div>` : '<p class="vide">Rien en cours. Lance un épisode et il apparaîtra ici (et sur tes deux comptes).</p>'}</section>
    <section class="rangee"><header><h2>À voir <small>${(A.liste || []).length}</small></h2></header>
      ${lst ? `<div class="grille">${lst}</div>` : '<p class="vide">Ta liste est vide. Ajoute des œuvres avec « + Ma liste ».</p>'}</section>`);
}

/* ───────────── planning ───────────── */
async function vuePlanning(jourChoisi) {
  let A;
  try { A = await chargerAccueil(); } catch (e) { return vue(erreurHtml(e)); }
  const jours = JOURS;
  const auj = jours[(new Date().getDay() + 6) % 7];
  const j = jourChoisi || auj;
  const P = planningLocal(A.planning);
  const maintenant = new Date().toTimeString().slice(0, 5);
  const items = (P[j] || []).filter(p => S.parK.get(p.k));
  vue(`<div class="entete-page"><h1>Planning</h1><p>Les sorties de la semaine, à ton heure.</p></div>
    <div class="jours">${jours.map(x => `<button class="${x === j ? 'on' : ''}" data-act="jour" data-v="${x}">${x === auj ? "Aujourd'hui" : x[0].toUpperCase() + x.slice(1)}<small>${(P[x] || []).length} sortie${(P[x] || []).length > 1 ? 's' : ''}</small></button>`).join('')}</div>
    <div class="creneaux">${items.map(p => {
      const e = S.parK.get(p.k);
      return `<a class="creneau ${j === auj && p.h < maintenant ? 'passe' : ''}" href="#/o/${enc(p.k)}"><span class="h">${esc(p.h)}</span>
        <span class="vignette" style="--h:${teinte(e.t)}"><span class="ph">${esc(initiales(e.t))}</span>${e.p ? `<img src="${esc(leger(e.p))}" loading="lazy" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : ''}</span>
        <span><b>${esc(e.t)}</b><span>Saison ${esc(p.s)} · Épisode ${esc(p.ep)} · ${LANGUE(p.lang)}${estSuivi(p.k) ? ' · <b style="display:inline;color:var(--rose)">suivi</b>' : ''}</span></span>
        <span class="btn petit verre">${ICO.d}</span></a>`;
    }).join('') || '<p class="vide">Rien ce jour-là.</p>'}</div>`);
}

/* ───────────── réglages ───────────── */
async function vueReglages() {
  vue(`<div class="entete-page"><h1>Réglages</h1><p>Comptes, préférences et iPhone.</p></div><div class="reglages" id="reg"><div class="squelette" style="height:220px"></div></div>`);
  let C = {};
  try { C = await api('/api/comptes'); if (S.accueil) S.accueil.comptes = C; } catch (e) { $('#reg').innerHTML = erreurHtml(e); return; }
  if (!location.hash.startsWith('#/reglages')) return;
  const etat = (ok, txt) => `<span class="etat ${ok ? 'ok' : 'ko'}">${esc(txt)}</span>`;
  const as = C.as || {}, fa = C.fa || {};
  const seg = (cle, vals) => `<div class="seg">${vals.map(([v, t]) => `<button class="${S.prefs[cle] === v ? 'on' : ''}" data-act="pref" data-cle="${cle}" data-v="${v}">${t}</button>`).join('')}</div>`;
  $('#reg').innerHTML = `
    <div class="bloc"><h2>${ICO.lien} Comptes</h2><p>Chaque épisode lancé dans Kizuna part dans l'historique de tes deux comptes : tu reprends où tu veux, même directement sur les sites.</p>
      <div class="compte-ligne"><div class="avatar">AS</div>
        <div><b>Anime-Sama</b><br>${as.connecte ? etat(true, 'Connecté · ' + (as.pseudo || '')) : etat(false, as.erreur || 'Pas connecté')}</div>
        ${as.connecte ? `<button class="btn petit verre" data-act="as-changer">Changer</button>` : ''}</div>
      <form class="form" id="form-as" ${as.connecte ? 'hidden' : ''}>
        <input name="pseudo" placeholder="Pseudo" autocomplete="username" autocapitalize="none" value="${esc(as.pseudo || '')}">
        <input name="mdp" type="password" placeholder="Mot de passe" autocomplete="current-password">
        <button class="btn blanc" type="submit">Connexion</button></form>
      <div class="compte-ligne"><div class="avatar">${fa.avatar ? `<img src="${esc(fa.avatar)}" alt="">` : 'FA'}</div>
        <div><b>FrAnime</b> <span style="color:var(--pale);font-size:12.5px">via Discord</span><br>${fa.connecte ? etat(true, 'Connecté' + (fa.pseudo ? ' · ' + fa.pseudo : '')) : etat(false, fa.session ? 'Session expirée' : 'Pas connecté')}</div>
        ${S.local ? `<button class="btn petit ${fa.connecte ? 'verre' : 'blanc'}" data-act="fa-connexion">${fa.connecte ? 'Rouvrir FrAnime' : 'Se connecter avec Discord'}</button>` : ''}
        ${S.auto && !fa.connecte ? `<button class="btn petit blanc" data-act="fa-connexion">Se connecter avec Discord</button>` : ''}</div>
      ${!S.local && !S.auto && !fa.connecte ? '<p style="color:var(--pale);font-size:13px;margin:8px 0 0">La connexion FrAnime (Discord) se fait une seule fois depuis le PC : Réglages → « Se connecter avec Discord ».</p>' : ''}
      ${S.auto && !fa.connecte ? '<p style="color:var(--pale);font-size:13px;margin:8px 0 0">Sans connexion FrAnime, tout marche quand même : ton suivi passe par Kizuna et Anime-Sama.</p>' : ''}
    </div>
    <div class="bloc"><h2>${ICO.reglages} Préférences <span style="font-size:12px;color:var(--pale);font-weight:600">(cet appareil)</span></h2>
      <div class="pref"><div><b>Langue préférée</b><span>Choisie par défaut quand elle existe.</span></div>${seg('lang', [['vo', 'VOSTFR'], ['vf', 'VF']])}</div>
      <div class="pref"><div><b>Source préférée</b><span>Si l'œuvre est sur les deux sites.</span></div>${seg('source', [['auto', 'Auto'], ['fa', 'FrAnime'], ['as', 'Anime-Sama']])}</div>
      <div class="pref"><div><b>Bloquer pubs et pop-ups des lecteurs</b><span>${Object.keys(S.prefs.libres || {}).length ? `Sauf sur : ${Object.keys(S.prefs.libres).map(x => x[0].toUpperCase() + x.slice(1)).join(', ')} · <a href="#/reglages" data-act="libres-raz" style="text-decoration:underline">tout remettre</a>` : 'Dans le lecteur, le bouton 🛡 la retire pour un lecteur précis.'}</span></div><button class="interrupteur ${S.prefs.sandbox ? 'on' : ''}" data-act="pref-bool" data-cle="sandbox" aria-label="Bloquer les pubs"></button></div>
      ${S.local ? `<div class="pref"><div><b>Notifier les nouveaux épisodes</b><span>Animes de ta liste et en cours → PC + iPhone (Bark).</span></div><button class="interrupteur ${C.notifs !== false ? 'on' : ''}" data-act="notifs" aria-label="Notifications"></button></div>` : ''}
    </div>
    ${S.auto ? `<div class="bloc"><h2>${ICO.tel} Appli iPhone autonome</h2><p>Kizuna tourne directement sur ton iPhone : pas besoin du PC. Les mises à jour arrivent toutes seules à l'ouverture.</p>
      <button class="btn petit verre" data-act="maj-cat">Actualiser le catalogue</button></div>` : S.local ? `<div class="bloc" id="bloc-tel"><h2>${ICO.tel} Sur l'iPhone</h2><p>Kizuna en appli sur l'écran d'accueil, branchée sur ce PC (qui doit rester allumé).</p><div id="tel" class="squelette" style="height:120px"></div></div>` : `
    <div class="bloc"><h2>${ICO.tel} Connexion au PC</h2><p>Kizuna passe par ton PC (tunnel sécurisé). S'il est éteint, l'appli attend qu'il revienne.</p>
      <button class="btn petit verre" data-act="oublier">Oublier ce PC</button></div>`}
    <div class="bloc"><h2>${ICO.info} À propos</h2><p style="margin:0">${S.cat.length.toLocaleString('fr')} œuvres, dont ${S.cat.filter(e => e.fa && e.as).length.toLocaleString('fr')} sur les deux sites. Raccourcis PC : <b>/</b> rechercher · <b>←/→</b> épisode précédent/suivant · <b>F</b> plein écran · <b>Échap</b> fermer le lecteur.</p></div>`;
  $('#form-as').addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target, b = $('button', f);
    b.disabled = true; b.textContent = 'Connexion…';
    try {
      const r = await api('/api/comptes/as', { pseudo: f.pseudo.value, mot_de_passe: f.mdp.value });
      toast(r.ok ? 'Anime-Sama connecté ✓' : (r.erreur || 'Connexion refusée'), 4000);
      S.accueilT = 0;
      if (r.ok) vueReglages(); else { b.disabled = false; b.textContent = 'Connexion'; }
    } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Connexion'; }
  });
  if (S.local) chargerBlocTel();
}
async function chargerBlocTel() {
  let t;
  try { t = await api('/api/iphone'); } catch (e) { $('#tel').outerHTML = `<p class="vide">${esc(e.message)}</p>`; return; }
  const el = $('#tel'); if (!el) return;
  el.classList.remove('squelette'); el.style.height = '';
  el.innerHTML = `<div class="qr"><div class="code">${t.qr || ''}</div><div><ol>
      <li>Scanne le code avec l'appareil photo de l'iPhone (ou envoie le lien).</li>
      <li>Dans Safari : bouton <b>Partager</b> → <b>Sur l'écran d'accueil</b>.</li>
      <li>Ouvre Kizuna depuis l'icône : tes comptes sont déjà là.</li></ol>
      <div class="actions" style="margin-top:14px">${t.bark ? `<button class="btn petit blanc" data-act="envoyer-tel">${ICO.tel} Envoyer le lien sur l'iPhone</button>` : ''}
      <button class="btn petit verre" data-act="copier" data-v="${esc(t.lien)}">Copier le lien</button></div>
      <p style="color:var(--pale);font-size:12.5px;margin:10px 0 0">Tunnel : ${t.tunnel ? '<span class="etat ok">actif</span>' : '<span class="etat ko">démarrage…</span>'}</p></div></div>`;
}

function erreurHtml(e) {
  return `<div class="ecran-centre"><div>${LOGO.replace('<svg', '<svg style="width:64px;height:64px;margin:auto"')}<h1>Oups</h1><p>${esc(e.message || e)}</p><button class="btn blanc" data-act="recharger">Réessayer</button></div></div>`;
}

/* ───────────── actions (délégation) ───────────── */
document.addEventListener('click', async ev => {
  const a = ev.target.closest('[data-act]');
  if (!a) return;
  const act = a.dataset.act, k = a.dataset.k;
  const stop = () => { ev.preventDefault(); ev.stopPropagation(); };
  switch (act) {
    case 'fiche': stop(); location.hash = '#/o/' + enc(k); break;
    case 'reprendre': stop(); reprendreDirect(k); break;
    case 'regarder': stop(); reprendreDirect(k, true); break;
    case 'hero': montrerHero(+a.dataset.i); clearInterval(S.heroT); break;
    case 'defiler': { const d = a.parentElement.querySelector('.defile'); d.scrollBy({ left: d.clientWidth * 0.85 * +a.dataset.sens, behavior: 'smooth' }); break; }
    case 'plus': $('#syn').classList.remove('court'); a.remove(); break;
    case 'liste': {
      stop();
      const o = S.oeuvres.get(k);
      const ajouter = !(o && o.en_liste);
      try { await api('/api/liste', { k, ajouter, lang: S.prefs.lang }); } catch (e) { return toast(e.message); }
      if (o) { o.en_liste = ajouter; dessinerActions(o); }
      S.accueilT = 0;
      toast(ajouter ? 'Ajouté à ta liste (et à tes comptes)' : 'Retiré de ta liste');
      break;
    }
    case 'retirer-histo':
      stop();
      if (!confirm('Retirer cette œuvre de « Reprendre » (ici et sur tes comptes) ?')) return;
      await api('/api/histo/retirer', { k }).catch(e => toast(e.message));
      S.accueilT = 0; toast('Retiré de « Reprendre »');
      if (S.fiche) { const o = await oeuvreCache(k, true); S.fiche.o = o; dessinerActions(o); }
      break;
    case 'src': S.fiche.st.src = a.dataset.v; S.fiche.st.si = 0; S.fiche.st.dispo = null; chargerPanneau(); break;
    case 'saison': S.fiche.st.si = +a.dataset.i; S.fiche.st.dispo = null; chargerPanneau(); break;
    case 'langue': chargerPanneauLangue(a.dataset.v); break;
    case 'ep': ouvrirLecteur(S.fiche, +a.dataset.i); break;
    case 'filtre': {
      const F = S.explorer; F[a.dataset.cle] = F[a.dataset.cle] === a.dataset.val && a.dataset.val ? '' : a.dataset.val;
      $$(`[data-act="filtre"][data-cle="${a.dataset.cle}"]`).forEach(b => b.classList.toggle('on', b.dataset.val === F[a.dataset.cle]));
      majFiltres(); break;
    }
    case 'genre': {          // 1 toucher : avec ce genre · 2 : sans · 3 : peu importe
      const F = S.explorer, g = a.dataset.v;
      if (F.genres.includes(g)) { F.genres = F.genres.filter(x => x !== g); F.sans.push(g); }
      else if (F.sans.includes(g)) F.sans = F.sans.filter(x => x !== g);
      else F.genres.push(g);
      a.classList.remove('on', 'exclu');
      if (etatGenre(g)) a.classList.add(etatGenre(g));
      majFiltres(); break;
    }
    case 'filtre-off': {
      ev.preventDefault();
      const F = S.explorer;
      if (a.dataset.cle === 'genre') { F.genres = F.genres.filter(x => x !== a.dataset.v); F.sans = F.sans.filter(x => x !== a.dataset.v); }
      else F[a.dataset.cle] = '';
      majFiltres(true); break;
    }
    case 'filtres-raz': {
      ev.preventDefault();
      const F = S.explorer;
      F.genres = []; F.sans = [];
      FILTRES.forEach(([c]) => { F[c] = ''; });
      majFiltres(true); break;
    }
    case 'filtres-ouvrir': document.body.classList.add('feuille-on'); break;
    case 'filtres-fermer': document.body.classList.remove('feuille-on'); break;
    case 'recherche': { const c = $('#q'); if (c) { c.value = a.dataset.v; c.dispatchEvent(new Event('input')); } break; }
    case 'recherches-oublier': localStorage.removeItem('kizuna-recherches'); dessinerRecents(); break;
    case 'hasard': {
      stop();
      const pool = S.resultats && S.resultats.length ? S.resultats : S.cat.filter(e => (e.n || 0) >= 7);
      const e = pool[Math.floor(Math.random() * pool.length)];
      if (e) location.hash = '#/o/' + enc(e.k);
      break;
    }
    case 'jour': vuePlanning(a.dataset.v); break;
    case 'pref': S.prefs[a.dataset.cle] = a.dataset.v; sauverPrefs(); $$(`[data-act="pref"][data-cle="${a.dataset.cle}"]`).forEach(b => b.classList.toggle('on', b.dataset.v === a.dataset.v)); break;
    case 'pref-bool': S.prefs[a.dataset.cle] = !S.prefs[a.dataset.cle]; sauverPrefs(); a.classList.toggle('on', S.prefs[a.dataset.cle]); break;
    case 'notifs': { const on = !a.classList.contains('on'); await api('/api/config', { notifs: on }).catch(e => toast(e.message)); a.classList.toggle('on', on); break; }
    case 'as-changer': $('#form-as').hidden = false; break;
    case 'fa-connexion':
      if (S.auto) {      // iPhone : fenêtre Discord par-dessus Kizuna, on revient ici quand elle se ferme
        toast('Connecte-toi avec Discord, puis touche « Fermer » en haut', 6000);
        const r = await api('/api/comptes/fa/ouvrir', {}).catch(e => ({ erreur: e.message }));
        toast(r.ok ? 'FrAnime connecté ✓' : (r.erreur || 'FrAnime : pas connecté'), 4000);
        S.accueilT = 0; vueReglages(); break;
      }
      await api('/api/comptes/fa/ouvrir', {}).catch(e => toast(e.message));
      toast('Connecte-toi avec Discord dans la fenêtre FrAnime, puis reviens ici', 6000);
      attendreFrAnime();
      break;
    case 'maj-cat': await api('/api/maj', {}).then(() => toast('Catalogue en cours d’actualisation…')).catch(e => toast(e.message)); break;
    case 'envoyer-tel': await api('/api/iphone/envoyer', {}).then(() => toast('Lien envoyé sur l’iPhone 📲')).catch(e => toast(e.message)); break;
    case 'copier': navigator.clipboard.writeText(a.dataset.v).then(() => toast('Lien copié')); break;
    case 'oublier': if (confirm('Oublier ce PC ? Il faudra rouvrir le lien de configuration.')) { localStorage.removeItem('kizuna-conf'); localStorage.removeItem('kizuna-url'); location.reload(); } break;
    case 'recharger': location.reload(); break;
    // lecteur
    case 'l-fermer': fermerLecteur(); break;
    case 'lect': S.prefs.hote = norm(S.lecteur.eps[S.lecteur.i].lecteurs[+a.dataset.j].nom); sauverPrefs(); S.lecteur.auto = 9; jouer(S.lecteur.i, +a.dataset.j); break;
    case 'lect-suivant': { const P = S.lecteur, L = P.eps[P.i].lecteurs; const j = L.findIndex((l, x) => x > P.li && !l.mort); jouer(P.i, j >= 0 ? j : 0); break; }
    case 'relancer': jouer(S.lecteur.i, S.lecteur.li); break;
    case 'lep': jouer(+a.dataset.j); break;
    case 'l-suiv': epSuivant(1); break;
    case 'l-prec': epSuivant(-1); break;
    case 'l-vu': marquerVu(S.lecteur, S.lecteur.eps[S.lecteur.i], true); break;
    case 'l-pubs': {
      const k = cleLecteur(); S.prefs.libres = S.prefs.libres || {};
      if (protege()) { S.prefs.libres[k] = true; toast(`Protection retirée pour ${nomLecteur()} (retenu)`); }
      else { delete S.prefs.libres[k]; S.prefs.sandbox = true; toast(`Pubs de nouveau bloquées sur ${nomLecteur()}`); }
      sauverPrefs(); jouer(S.lecteur.i, S.lecteur.li); break;
    }
    case 'libres-raz': S.prefs.libres = {}; sauverPrefs(); toast('Protection remise sur tous les lecteurs'); vueReglages(); break;
    case 'l-ecran': { const c = $('#l-scene'); (document.fullscreenElement ? document.exitFullscreen() : (c.requestFullscreen || c.webkitRequestFullscreen).call(c))?.catch?.(() => {}); break; }
  }
});
async function chargerPanneauLangue(l) {
  const F = S.fiche;
  if (F.st.src === 'as') { F.st.dispo = F.st.dispo || [l]; }
  F.st.lang = interne(l);
  const saison = saisonsDe(F.o, F.st.src)[F.st.si];
  if (F.st.src === 'as') {
    const p = $('#panneau .grille-eps'); if (p) p.innerHTML = '<div class="squelette" style="height:74px;grid-column:1/-1"></div>';
    try {
      const d = await chargerEpisodes('as', saison, l, F.k);
      F.eps = d.eps; F.saison = saison; F.lang = l;
      $$('#panneau [data-act="langue"]').forEach(b => b.classList.toggle('on', b.dataset.v === l));
      $('#panneau .grille-eps').innerHTML = grilleEps(F);
    } catch (e) { toast(e.message); }
    return;
  }
  chargerPanneau();
}
async function attendreFrAnime() {
  for (let i = 0; i < 60; i++) {
    await pause(5000);
    try {
      const C = await api('/api/comptes');
      if (C.fa && C.fa.connecte) { toast('FrAnime connecté ✓ ' + (C.fa.pseudo || ''), 4000); S.accueilT = 0; if (location.hash.startsWith('#/reglages')) vueReglages(); return; }
    } catch { /* on réessaie */ }
  }
}

document.addEventListener('keydown', ev => {
  if (ev.target.matches('input, textarea')) { if (ev.key === 'Escape') ev.target.blur(); return; }
  if (ev.key === 'Escape' && document.body.classList.contains('feuille-on')) return document.body.classList.remove('feuille-on');
  if (S.lecteur) {
    if (ev.key === 'Escape' && !document.fullscreenElement) fermerLecteur();
    else if (ev.key === 'ArrowRight') epSuivant(1);
    else if (ev.key === 'ArrowLeft') epSuivant(-1);
    else if (ev.key === 'f' || ev.key === 'F') $('[data-act="l-ecran"]').click();
    return;
  }
  if (ev.key === '/') { ev.preventDefault(); if (!location.hash.startsWith('#/explorer')) location.hash = '#/explorer'; else $('#q')?.focus(); }
});

/* ───────────── démarrage ───────────── */
function coquille() {
  $('#nav').innerHTML = `
    <a class="logo" href="#/">${LOGO}<b>KIZUNA</b></a>
    <a class="onglet" data-v="" href="#/">${ICO.maison}<span>Accueil</span></a>
    <a class="onglet" data-v="explorer" href="#/explorer">${ICO.explorer}<span>Explorer</span></a>
    <a class="onglet" data-v="liste" href="#/liste">${ICO.liste}<span>Ma liste</span><i class="pastille pastille-liste" hidden></i></a>
    <a class="onglet" data-v="planning" href="#/planning">${ICO.planning}<span>Planning</span></a>
    <a class="onglet" data-v="reglages" href="#/reglages">${ICO.reglages}<span>Réglages</span></a>`;
  $('#lecteur').innerHTML = `
    <div class="l-haut"><button class="btn rond verre petit" data-act="l-fermer" aria-label="Fermer">${ICO.g}</button><div class="l-titre" id="l-titre"></div></div>
    <div class="l-scene" id="l-scene"><div class="l-cadre" id="l-cadre"></div><div class="l-attente" id="l-attente"></div></div>
    <div class="l-bas">
      <div class="l-ctrl">
        <button class="btn petit verre" id="l-prec" data-act="l-prec">${ICO.prec} Précédent</button>
        <button class="btn petit blanc" data-act="l-suiv">Suivant ${ICO.suiv}</button>
        <button class="btn petit verre" data-act="l-vu">${ICO.check} Vu</button>
        <span class="ecart"></span>
        <span class="synchro" id="l-sync"></span>
        <span class="astuce" id="l-astuce"></span>
        <button class="btn petit verre rond" id="l-pubs" data-act="l-pubs">${ICO.bouclier}</button>
        <button class="btn petit verre rond" data-act="l-ecran" title="Plein écran (F)">${ICO.ecran}</button>
      </div>
      <div class="l-lecteurs" id="l-lecteurs"></div>
      <div class="l-eps" id="l-eps"></div>
    </div>`;
}

async function rechargerCatalogue() {
  if (rechargerCatalogue.enCours) return;
  rechargerCatalogue.enCours = true;
  try { const d = await api('/api/catalogue'); S.cat = d.entrees; S.parK = new Map(S.cat.map(e => [e.k, e])); S.catT = d.t; } catch { /* plus tard */ }
  rechargerCatalogue.enCours = false;
}
async function demarrer() {
  coquille();
  if (!S.local && !S.auto) {
    vueChargement('Connexion à ton PC…');
    const r = await configDistante();
    if (r === 'config') {
      return vue(`<div class="ecran-centre"><div>${LOGO.replace('<svg', '<svg style="width:72px;height:72px;margin:auto"')}
        <h1>Bienvenue sur Kizuna</h1><p>Ouvre le lien d'installation envoyé depuis le PC (Réglages → Sur l'iPhone), ou colle-le ici :</p>
        <input class="entree" id="lienConf" placeholder="https://…#c=…" style="width:100%;max-width:420px"><br><br>
        <button class="btn blanc" onclick="const v=document.getElementById('lienConf').value.trim();if(v.includes('#')){location.hash=v.split('#')[1];location.reload()}">Valider</button></div></div>`);
    }
    if (r === 'horsligne') {
      return vue(`<div class="ecran-centre"><div>${LOGO.replace('<svg', '<svg style="width:72px;height:72px;margin:auto"')}
        <h1>Le PC ne répond pas</h1><p>Kizuna passe par ton PC : vérifie qu'il est allumé et connecté à Internet.</p>
        <button class="btn blanc" data-act="recharger">Réessayer</button></div></div>`);
    }
  }
  route();
  for (let essai = 0; essai < (S.auto ? 400 : 40); essai++) {
    try {
      const d = await api('/api/catalogue');
      S.cat = d.entrees; S.parK = new Map(S.cat.map(e => [e.k, e])); S.catT = d.t;
      break;
    } catch (e) {
      vueChargement(e.message.includes('préparation') ? 'Premier lancement : je fusionne les deux catalogues…' : e.message);
      await pause(S.auto ? 1000 : 3000);
    }
  }
  route();
  chargerAccueil().catch(() => {});
  if (!S.auto && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
  // le catalogue évolue (nouveaux épisodes) : on le relit de temps en temps
  setInterval(async () => {
    rechargerCatalogue();
  }, 30 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') S.accueilT = 0; });
}
demarrer();
