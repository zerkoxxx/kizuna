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

/* ───────────── FrAnime connecté : passe par une page franime.fr cachée (ses cookies) ───────────── */
const FA_PAGE = "https://franime.fr/robots.txt";        // page minuscule, mais sur le bon site
let wfa = null, wfaPret = null, fileFA = Promise.resolve();
function pageFA(recharger) {
  if (!wfa) wfa = new WebView();
  if (!wfaPret || recharger) wfaPret = wfa.loadURL(FA_PAGE).catch(e => { wfaPret = null; throw e; });
  return wfaPret.then(() => wfa);
}
function appelFA(url, methode, corps) {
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
async function connexionFA() {
  const w = new WebView();
  await w.loadURL("https://api.franime.fr/api/auth/discord");
  await w.present(false);           // on revient quand tu touches « Fermer »
  await pageFA(true);               // relit les cookies de la session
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
M.demarrer();

/* ───────────── la page ───────────── */
// Pont côté page : app.js appelle __kz.appel(chemin, corps) ; ce script vient chercher les demandes
// avec __kz.attendre(completion, réponses, enCours). Un seul appel en attente à la fois.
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
<script>window.KIZUNA_PREFS = ${prefs ? sur(JSON.parse(prefs)) : "null"};
${PONT}</script></head>
<body><div id="ambiance"></div><nav id="nav"></nav><main id="vue"></main><div id="lecteur" hidden></div><div id="toast" role="status" aria-live="polite"></div>
<script>${lire("app.js").replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;

const wv = new WebView();
// les pubs essaient parfois d'ouvrir l'App Store ou une autre appli : on ne laisse passer que le web
wv.shouldAllowRequest = req => /^(https?|about|data|blob):/i.test(String((req && req.url) || ""));
await wv.loadHTML(html, BASE);
let ouvert = true;
const fin = wv.present(true).then(() => { ouvert = false; });

const reponses = [];
let enCours = 0;
async function traiter(r) {
  let res;
  try { res = [r.id, true, await M.route(r.chemin, r.corps)]; }
  catch (e) { res = [r.id, false, String((e && e.message) || e)]; }
  enCours--;
  reponses.push(res);
}
(async () => {
  while (ouvert) {
    const liv = reponses.splice(0);
    let s;
    try { s = await wv.evaluateJavaScript(`__kz.attendre(completion, ${sur(liv)}, ${enCours}); null`, true); }
    catch (e) { reponses.unshift(...liv); if (!ouvert) break; await pause(250); continue; }
    let lot = [];
    try { lot = JSON.parse(s) || []; } catch (e) { /* rien */ }
    for (const r of lot) { enCours++; traiter(r); }
  }
})();

await fin;
await M.finir();
