// Kizuna · cœur de l'appli iPhone (Scriptable). Lancé par le script « Kizuna » : lire(nom), BASE, DOSSIER.
// Le moteur (moteur.js) fait le travail du serveur du PC ; l'interface (app.js) s'affiche dans une WebView.
// Elles se parlent par un « pont » : la page dépose ses demandes, ce script y répond.
const fm = FileManager.local();
const DONNEES = fm.joinPath(DOSSIER, "donnees");
if (!fm.fileExists(DONNEES)) fm.createDirectory(DONNEES, true);
const fichier = n => fm.joinPath(DONNEES, n + ".json");
const pause = ms => new Promise(ok => Timer.schedule(ms, false, ok));

/* ───────────── réseau natif (pas de limite CORS ici) ───────────── */
function cookiesDe(rep) {
  let liste = (rep && rep.cookies) || [];
  if (!liste.length && rep && rep.headers) {        // repli : en-tête Set-Cookie brut
    const brut = rep.headers["Set-Cookie"] || rep.headers["set-cookie"] || "";
    liste = String(brut).split(/,(?=\s*[A-Za-z0-9_.\-]+=)/).filter(Boolean).map(s => {
      const [nv, ...attrs] = s.split(";");
      const i = nv.indexOf("=");
      const o = { name: nv.slice(0, i).trim(), value: nv.slice(i + 1).trim() };
      for (const a of attrs) {
        const [k, v] = a.split("=").map(x => (x || "").trim());
        if (/^domain$/i.test(k)) o.domain = v;
        if (/^expires$/i.test(k)) o.expiresDate = v;
        if (/^max-age$/i.test(k)) o.expiresDate = Date.now() + (+v) * 1000;
      }
      return o;
    });
  }
  return liste.map(c => {
    let x = c.expiresDate || c.expires || null;
    if (x) { const t = new Date(x).getTime(); x = isNaN(t) ? null : t; }
    return { name: c.name, value: c.value, domain: c.domain, expires: x };
  });
}
async function http(url, o) {
  const r = new Request(url);
  r.method = o.methode || "GET";
  r.headers = o.entetes || {};
  if (o.corps != null) r.body = o.corps;
  r.timeoutInterval = o.delai || 25;
  let texte;
  try { texte = await r.loadString(); } catch (e) { throw new Error("Pas de réseau (" + ((e && e.message) || e) + ")"); }
  const rep = r.response || {};
  return { code: rep.statusCode || 0, texte: texte || "", url: rep.url || url, cookies: cookiesDe(rep) };
}

/* ───────────── FrAnime connecté ───────────── */
// La session FrAnime (cookie connect.sid) est récupérée par ce script au moment où Discord renvoie
// vers FrAnime, puis gardée dans le trousseau : les appels du compte partent ensuite en natif.
const FA_API = "https://api.franime.fr/api/", FA_SITE = "https://franime.fr";
const H_FA = { Origin: FA_SITE, Referer: FA_SITE + "/", Accept: "application/json, text/plain, */*" };
const CLE_FA = "kizuna-fa";
const sessionFA = () => (Keychain.contains(CLE_FA) ? Keychain.get(CLE_FA) : null);
const sidDe = rep => ((rep.cookies || []).find(c => c.name === "connect.sid") || {}).value || "";

// requête native arrêtée à la 1re réponse (on lit Location et Set-Cookie au lieu de suivre la redirection)
async function sansRedirection(url, entetes) {
  const r = new Request(url);
  r.headers = entetes || {};
  r.timeoutInterval = 25;
  r.onRedirect = () => null;
  try { await r.loadString(); } catch (e) { /* une redirection stoppée peut lever : la réponse reste lisible */ }
  const rep = r.response || {}, h = rep.headers || {};
  return { code: rep.statusCode || 0, loc: h.Location || h.location || "", cookies: cookiesDe(rep) };
}
async function moiFA(cookie) {
  const r = await http(FA_API + "auth", { entetes: Object.assign({ Cookie: cookie }, H_FA) });
  try { const d = JSON.parse(r.texte); return d && d.userID ? d : null; } catch (e) { return null; }
}

// ancien chemin (sans session dans le trousseau) : fetch depuis une page franime.fr cachée
const FA_PAGE = "https://franime.fr/robots.txt";
let wfa = null, wfaPret = null, fileFA = Promise.resolve();
function pageFA(recharger) {
  if (!wfa) wfa = new WebView();
  if (!wfaPret || recharger) wfaPret = wfa.loadURL(FA_PAGE).catch(e => { wfaPret = null; throw e; });
  return wfaPret.then(() => wfa);
}
function appelFAWeb(url, methode, corps) {
  const tache = fileFA.then(async () => {
    const w = await pageFA();
    const entetes = { Accept: "application/json, text/plain, */*" };
    if (corps) entetes["Content-Type"] = "application/json";
    const init = { method: methode || "GET", credentials: "include", headers: entetes };
    if (corps) init.body = corps;
    const js = `(() => {
      const t = setTimeout(() => completion(JSON.stringify({ code: 0, texte: "délai dépassé" })), 20000);
      fetch(${JSON.stringify(url)}, ${JSON.stringify(init)})
        .then(r => r.text().then(x => { clearTimeout(t); completion(JSON.stringify({ code: r.status, texte: x })); }))
        .catch(e => { clearTimeout(t); completion(JSON.stringify({ code: 0, texte: String(e) })); });
    })(); null;`;
    return JSON.parse(await w.evaluateJavaScript(js, true));
  });
  fileFA = tache.catch(() => {});
  return tache;
}
async function appelFA(url, methode, corps) {
  const ck = sessionFA();
  if (!ck) return appelFAWeb(url, methode, corps);
  const e = Object.assign({ Cookie: ck }, H_FA);
  if (corps) e["Content-Type"] = "application/json";
  const r = await http(url, { methode: methode || "GET", entetes: e, corps });
  return { code: r.code, texte: r.texte };
}

const pageFin = (titre, texte) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:0;min-height:100vh;display:grid;place-items:center;text-align:center;background:#060608;color:#f4f4f6;font:16px/1.5 -apple-system,system-ui;padding:24px">
<div><div style="font-size:52px">${titre.startsWith("FrAnime connecté") ? "✓" : "⚠︎"}</div><h2 style="margin:8px 0">${titre}</h2><p style="color:#a3a3ad">${texte}</p></div>`;

async function connexionFA() {
  const pages = [];                                   // diagnostic : hôtes traversés (jamais les codes)
  // 1. on demande nous-mêmes l'adresse Discord à FrAnime : la session de départ (avec l'« état ») est à nous
  let sid0 = "", urlDiscord = FA_API + "auth/discord";
  try {
    const r1 = await sansRedirection(FA_API + "auth/discord", { Accept: "text/html" });
    sid0 = sidDe(r1);
    if (sid0 && /^https:\/\/(\w+\.)?discord(app)?\.com\//.test(r1.loc)) urlDiscord = r1.loc;
    else sid0 = "";
  } catch (e) { sid0 = ""; }

  // 2. Discord s'affiche ; quand il renvoie vers FrAnime, on intercepte et on termine en natif
  let fin = null;
  const w = new WebView();
  w.shouldAllowRequest = req => {
    let u = "";
    try { u = String((req && req.url) || ""); } catch (e) { /* rien */ }
    const hote = (u.match(/^[a-z][\w+.-]*:\/\/([^/?#]+)/i) || [])[1] || u.split(":")[0];
    if (hote && pages[pages.length - 1] !== hote) pages.push(hote);
    if (sid0 && u.startsWith(FA_API + "auth/discord/redirect")) {
      if (!fin) fin = (async () => {
        const r2 = await sansRedirection(u, { Cookie: "connect.sid=" + sid0, Accept: "text/html" });
        const ck = "connect.sid=" + (sidDe(r2) || sid0);
        const moi = await moiFA(ck);
        if (moi) Keychain.set(CLE_FA, ck);
        return moi ? { ok: true } : { ok: false, erreur: `FrAnime a refusé la connexion (réponse ${r2.code})` };
      })().catch(e => ({ ok: false, erreur: "FrAnime injoignable (" + ((e && e.message) || e) + ")" }))
        .then(res => {
          w.loadHTML(res.ok ? pageFin("FrAnime connecté", "Touche « Fermer » en haut pour revenir à Kizuna.")
                            : pageFin("Connexion refusée", res.erreur + "<br>Touche « Fermer » en haut.")).catch(() => {});
          return res;
        });
      return false;
    }
    return !/^[a-z][\w+.-]*:/i.test(u) || /^(https?|about|data|blob):/i.test(u);   // pas d'appli Discord / App Store
  };
  await w.loadURL(urlDiscord);
  await w.present(false);                             // on revient quand tu touches « Fermer »
  if (fin) return await fin;

  // 3. repli : la fenêtre a peut-être fini seule → on demande à FrAnime depuis elle (ses cookies)
  try {
    await w.loadURL(FA_PAGE);
    const t = await w.evaluateJavaScript(`fetch(${JSON.stringify(FA_API + "auth")}, { credentials: "include", headers: { Accept: "application/json" } })
      .then(r => r.text()).then(x => completion(x)).catch(e => completion("")); null;`, true);
    const d = JSON.parse(t || "null");
    if (d && d.userID) { wfa = w; wfaPret = Promise.resolve(); return { ok: true }; }
  } catch (e) { /* rien */ }
  return { ok: false, erreur: `Connexion pas terminée (pages vues : ${pages.slice(-5).join(" → ") || "aucune"})` };
}
/* ───────────── stockage ───────────── */
const P = {
  http,
  lire(n) {
    if (n === "liens-pc") { try { return lire("iphone/liens.json"); } catch (e) { return null; } }
    const f = fichier(n);
    return fm.fileExists(f) ? fm.readString(f) : null;
  },
  ecrire(n, texte) { fm.writeString(fichier(n), texte); },
  secret(n) { return Keychain.contains(n) ? Keychain.get(n) : null; },
  secretEcrire(n, v) {
    if (v == null) { if (Keychain.contains(n)) Keychain.remove(n); }
    else Keychain.set(n, v);
  },
  pause,
  log(m) { console.log(m); },
  fa: appelFA,
  faConnexion: connexionFA,
};

const creerMoteur = new Function(lire("moteur.js") + "\nreturn creerMoteur;")();
const M = creerMoteur(P);
M.demarrer({ differer: true });          // le gros travail (catalogue) attend que la page soit affichée

/* ───────────── la page ───────────── */
// Pont côté page : app.js appelle __kz.appel(chemin, corps) ; ce script vient chercher les demandes
// avec __kz.attendre(completion, réponses, enCours). Un seul appel en attente à la fois.
// erreurs JavaScript affichées à l'écran (sinon on ne voit qu'une page noire)
const ERREURS = `window.__erreurs = [];
(() => {
  const montrer = m => {
    window.__erreurs.push(m);
    let d = document.getElementById('kz-erreurs');
    if (!d) { d = document.createElement('pre'); d.id = 'kz-erreurs'; d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:90px;z-index:999;max-height:40vh;overflow:auto;margin:0;padding:12px;border-radius:12px;background:#3a0d16;color:#ffb3c2;font:12px/1.4 ui-monospace,Menlo,monospace;white-space:pre-wrap'; (document.body || document.documentElement).appendChild(d); }
    d.textContent = 'Kizuna a un souci (fais une capture) :\\n' + window.__erreurs.join('\\n');
    if (window.__kz) window.__kz.appel('/api/diag', { m }).catch(() => {});
  };
  addEventListener('error', e => montrer(String(e.message) + ' (ligne ' + e.lineno + ')'));
  addEventListener('unhandledrejection', e => montrer('promesse : ' + String((e.reason && e.reason.message) || e.reason)));
})();`;
const PONT = `window.KIZUNA_AUTONOME = true;
window.__kz = (() => {
  let n = 0, attente = null, minuteur = null;
  const file = [], prom = {};
  const envoyer = () => { if (!attente) return; const c = attente; attente = null; clearTimeout(minuteur); c(JSON.stringify(file.splice(0))); };
  return {
    appel(chemin, corps) {
      return new Promise((ok, ko) => { const id = ++n; prom[id] = { ok, ko }; file.push({ id, chemin, corps }); if (attente) envoyer(); });
    },
    attendre(c, livraisons, enCours) {
      for (const [id, ok, data] of livraisons || []) {
        const p = prom[id];
        if (p) { delete prom[id]; if (ok) p.ok(data); else p.ko(new Error(data)); }
      }
      attente = c;
      if (file.length) envoyer();
      else if (enCours) minuteur = setTimeout(envoyer, 120);
    },
  };
})();`;
const sur = v => JSON.stringify(v === undefined ? null : v).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029").replace(/<\/script/gi, "<\\/script");
const prefs = P.lire("prefs");
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark"><meta name="referrer" content="strict-origin-when-cross-origin">
<title>Kizuna</title>
<style>${lire("app.css")}</style>
<script>${ERREURS}
window.KIZUNA_PREFS = ${prefs ? sur(JSON.parse(prefs)) : "null"};
${PONT}</script></head>
<body style="background:#060608;color:#f4f4f6"><div id="ambiance"></div><nav id="nav"></nav>
<main id="vue"><div style="min-height:90vh;display:grid;place-items:center;text-align:center;font:600 16px -apple-system,system-ui;color:#a3a3ad">Kizuna démarre…</div></main><div id="lecteur" hidden></div><div id="toast" role="status" aria-live="polite"></div>
<script>${lire("app.js").replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;

const wv = new WebView();
// les pubs des lecteurs essaient parfois d'ouvrir l'App Store ou une appli : seul le web passe
wv.shouldAllowRequest = req => {
  let u = "";
  try { u = String((req && req.url) || ""); } catch (e) { /* rien */ }
  return !/^[a-z][\w+.-]*:/i.test(u) || /^(https?|about|data|blob|applewebdata|file):/i.test(u);
};
await wv.loadHTML(html, BASE);
let ouvert = true;
const fin = wv.present(true).then(() => { ouvert = false; });
await pause(500);                        // laisse l'ouverture de la fenêtre se finir

const reponses = [];
let enCours = 0;
async function traiter(r) {
  let res;
  DIAG.demandes++;
  if (r.chemin === "/api/diag") { DIAG.erreurs.push(String((r.corps || {}).m)); enCours--; reponses.push([r.id, true, { ok: true }]); return; }
  try { res = [r.id, true, await M.route(r.chemin, r.corps)]; }
  catch (e) { res = [r.id, false, String((e && e.message) || e)]; }
  enCours--;
  reponses.push(res);
}
// contrôle : la page parle-t-elle au pont ? (sinon on l'explique à la fermeture)
const DIAG = { demandes: 0, erreurs: [], pont: null };
pause(1500).then(() => M.rafraichir());   // catalogue en fond, une fois la page affichée
(async () => {
  while (ouvert) {
    const liv = reponses.splice(0);
    let s;
    try { s = await wv.evaluateJavaScript(`__kz.attendre(completion, ${sur(liv)}, ${enCours}); null`, true); }
    catch (e) { DIAG.pont = String((e && e.message) || e); reponses.unshift(...liv); if (!ouvert) break; await pause(250); continue; }
    let lot = [];
    try { lot = JSON.parse(s) || []; } catch (e) { /* rien */ }
    for (const r of lot) { enCours++; traiter(r); }
  }
})();

await fin;
await M.finir();
if (!DIAG.demandes || DIAG.erreurs.length) {
  const a = new Alert();
  a.title = DIAG.demandes ? "Kizuna a rencontré une erreur" : "Kizuna : la page n'a pas démarré";
  a.message = "Fais une capture de ce message :\n\n" + JSON.stringify(DIAG, null, 1);
  a.addAction("OK");
  await a.presentAlert();
}
