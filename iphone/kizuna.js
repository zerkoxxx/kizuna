// Kizuna · appli iPhone autonome (pas besoin du PC).
// À coller une seule fois dans Scriptable : ce script télécharge la dernière version de Kizuna,
// la garde sur l'iPhone (marche même hors ligne ensuite) et se met à jour tout seul.
const BASE = "https://zerkoxxx.github.io/kizuna/";
const FICHIERS = ["iphone/coeur.js", "moteur.js", "app.js", "app.css", "iphone/liens.json"];
const fm = FileManager.local();
const DOSSIER = fm.joinPath(fm.documentsDirectory(), "kizuna");
if (!fm.fileExists(DOSSIER)) fm.createDirectory(DOSSIER, true);
const local = n => fm.joinPath(DOSSIER, "code-" + n.replace(/\//g, "-"));
const lire = n => fm.readString(local(n));
const present = () => FICHIERS.every(n => fm.fileExists(local(n)));

async function telecharger(url, delai) {
  const r = new Request(url);
  r.timeoutInterval = delai;
  const t = await r.loadString();
  if (!r.response || r.response.statusCode !== 200) throw new Error("HTTP " + (r.response && r.response.statusCode));
  return t;
}
async function mettreAJour() {
  let v;
  try { v = JSON.parse(await telecharger(BASE + "iphone/version.json?t=" + Date.now(), 6)).v; }
  catch (e) { return; }                      // hors ligne : on garde la version déjà là
  const fv = fm.joinPath(DOSSIER, "version.txt");
  if (present() && fm.fileExists(fv) && fm.readString(fv) === v) return;
  const textes = await Promise.all(FICHIERS.map(n => telecharger(BASE + n + "?v=" + v, 40)));
  FICHIERS.forEach((n, i) => fm.writeString(local(n), textes[i]));
  fm.writeString(fv, v);
}

try { await mettreAJour(); } catch (e) { console.log("mise à jour : " + e); }
if (!present()) {
  const a = new Alert();
  a.title = "Kizuna";
  a.message = "Premier lancement : il faut Internet pour télécharger l'appli.";
  a.addAction("OK");
  await a.presentAlert();
} else {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  try {
    await new AsyncFunction("lire", "BASE", "DOSSIER", lire("iphone/coeur.js"))(lire, BASE, DOSSIER);
  } catch (e) {
    const a = new Alert();
    a.title = "Kizuna a planté";
    a.message = String((e && e.message) || e);
    a.addAction("OK");
    await a.presentAlert();
  }
}
Script.complete();
