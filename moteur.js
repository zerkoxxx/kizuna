/* Kizuna — moteur autonome : tourne directement sur l'iPhone (Scriptable), sans le PC.
   Même logique que serveur.py, en JavaScript « nu » (pas d'API web : ni fetch, ni URL, ni setTimeout).
   creerMoteur(P) → { demarrer, route }.
   P (plate-forme) : http(url, {methode, entetes, corps, delai}) → {code, texte, url, cookies[]},
     lire(nom) → texte|null, ecrire(nom, texte), secret(nom) → texte|null, secretEcrire(nom, texte|null),
     pause(ms), log(msg), fa(url, methode, corps) → {code, texte} (session FrAnime, facultatif),
     faConnexion() (fenêtre de connexion Discord, facultatif). */
function creerMoteur(P) {
  'use strict';
  const FA_SITE = 'https://franime.fr', FA_API = 'https://api.franime.fr/api/';
  const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
  const H = 3600e3;
  const maintenant = () => Date.now();
  const log = (...a) => { try { P.log(a.map(x => (x && x.message) || String(x)).join(' ')); } catch (e) { /* rien */ } };

  /* ───────────── outils ───────────── */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê',
    euml: 'ë', agrave: 'à', acirc: 'â', auml: 'ä', ccedil: 'ç', icirc: 'î', iuml: 'ï', ocirc: 'ô', ouml: 'ö',
    ugrave: 'ù', ucirc: 'û', uuml: 'ü', oelig: 'œ', aelig: 'æ', Eacute: 'É', Egrave: 'È', Ecirc: 'Ê', Agrave: 'À',
    Acirc: 'Â', Ccedil: 'Ç', Ocirc: 'Ô', OElig: 'Œ', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
    laquo: '«', raquo: '»', ndash: '–', mdash: '—', middot: '·', deg: '°', times: '×', star: '☆', bull: '•' };
  const unescape = s => String(s == null ? '' : s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(n); } catch (x) { return m; }
    }
    return Object.prototype.hasOwnProperty.call(ENT, e) ? ENT[e] : m;
  });
  const COMB = /[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]/g;
  const norm = s => String(s || '').normalize('NFKD').replace(COMB, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/’/g, "'").replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const numero = s => {
    const m = String(s || '').match(/(\d+(?:[.,]\d+)?)(?!.*\d)/);
    return m ? parseFloat(m[1].replace(',', '.')) : null;
  };
  const texteHtml = s => unescape(String(s || '').replace(/<[^>]+>/g, '')).trim();
  const hoteDe = u => ((String(u || '').match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i) || [])[1] || '');
  const origine = u => { const m = String(u || '').match(/^([a-z]+:\/\/[^/?#]+)/i); return m ? m[1] : ''; };
  const capitaliser = s => s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
  const cmp = (a, b) => {
    for (let i = 0; i < a.length; i++) {
      const x = typeof a[i] === 'boolean' ? +a[i] : a[i], y = typeof b[i] === 'boolean' ? +b[i] : b[i];
      if (x < y) return -1;
      if (x > y) return 1;
    }
    return 0;
  };
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const b64 = s => {
    s = String(s).replace(/[^A-Za-z0-9+/]/g, '');
    let o = '', buf = 0, n = 0;
    for (const ch of s) {
      buf = ((buf << 6) | B64.indexOf(ch)) & 0xffffff; n += 6;
      if (n >= 8) { n -= 8; o += String.fromCharCode((buf >> n) & 255); }
    }
    return o;
  };
  const empreinte = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const toutes = (re, t) => { const out = []; let m; re.lastIndex = 0; while ((m = re.exec(t))) { out.push(m); if (!m[0].length) re.lastIndex++; } return out; };

  const GENRES_FR = {
    'action': 'Action', 'adventure': 'Aventure', 'aventure': 'Aventure', 'comedy': 'Comédie',
    'comedie': 'Comédie', 'drama': 'Drame', 'drame': 'Drame', 'fantasy': 'Fantasy',
    'fantastique': 'Fantastique', 'romance': 'Romance', 'sci fi': 'Science-fiction',
    'science fiction': 'Science-fiction', 'slice of life': 'Tranche de vie', 'tranche de vie': 'Tranche de vie',
    'sports': 'Sport', 'sport': 'Sport', 'supernatural': 'Surnaturel', 'surnaturel': 'Surnaturel',
    'mystery': 'Mystère', 'mystere': 'Mystère', 'horror': 'Horreur', 'horreur': 'Horreur',
    'psychological': 'Psychologique', 'psychologique': 'Psychologique', 'thriller': 'Thriller',
    'mecha': 'Mecha', 'music': 'Musique', 'musique': 'Musique', 'school': 'École', 'ecole': 'École',
    'school life': 'École', 'scolaire': 'École', 'shounen': 'Shônen', 'shonen': 'Shônen',
    'seinen': 'Seinen', 'shoujo': 'Shôjo', 'shojo': 'Shôjo', 'josei': 'Josei', 'isekai': 'Isekai',
    'martial arts': 'Arts martiaux', 'arts martiaux': 'Arts martiaux', 'magic': 'Magie', 'magie': 'Magie',
    'military': 'Militaire', 'militaire': 'Militaire', 'historical': 'Historique', 'historique': 'Historique',
    'super power': 'Super-pouvoirs', 'super pouvoirs': 'Super-pouvoirs', 'demons': 'Démons',
    'vampire': 'Vampires', 'vampires': 'Vampires', 'harem': 'Harem', 'parody': 'Parodie',
    'police': 'Policier', 'policier': 'Policier', 'space': 'Espace', 'samurai': 'Samouraï',
    'detective': 'Enquête', 'enquete': 'Enquête', 'game': 'Jeux', 'jeux video': 'Jeux',
    'ninja': 'Ninja', 'post apocalyptic': 'Post-apo', 'post apocalyptique': 'Post-apo',
    'cooking': 'Cuisine', 'cuisine': 'Cuisine', 'idol': 'Idols', 'idols': 'Idols',
    'reincarnation': 'Réincarnation', 'gore': 'Gore', 'survival': 'Survie', 'survie': 'Survie',
    'ecchi': 'Ecchi', 'fantaisie': 'Fantasy', 'fantasy world': 'Fantasy', 'contemporary fantasy': 'Fantasy',
    'super pouvoir': 'Super-pouvoirs', 'demon': 'Démons', 'high school': 'École', 'school clubs': 'École',
    'magical girl': 'Magical girl', 'mahou shoujo': 'Magical girl', 'crime': 'Policier',
    'relation amicale': 'Amitié', 'amitie': 'Amitié', 'friendship': 'Amitié', 'famille': 'Famille',
    'family': 'Famille', 'autre monde': 'Isekai', 'quotidien': 'Tranche de vie', 'mechas': 'Mecha',
    'guerre': 'Militaire', 'war': 'Militaire', 'reincarnation transmigration': 'Réincarnation',
    'voyage temporel': 'Voyage temporel', 'time travel': 'Voyage temporel', 'samourais': 'Samouraï',
    'science': 'Science-fiction', 'love polygon': 'Romance', 'alien': 'Extraterrestres',
    'aliens': 'Extraterrestres', 'yokai': 'Surnaturel', 'monstres': 'Monstres', 'monster': 'Monstres',
    'gourmet': 'Cuisine', 'food': 'Cuisine',
  };
  const GENRES_V = 3;      // à augmenter quand la table change : le catalogue FrAnime est alors relu
  const genresFr = lst => {
    const out = [];
    for (const g of lst || []) {
      const v = Object.prototype.hasOwnProperty.call(GENRES_FR, norm(g)) ? GENRES_FR[norm(g)] : null;
      if (v && !out.includes(v)) out.push(v);
    }
    return out;
  };

  /* ───────────── stockage ───────────── */
  const lire = (nom, defaut) => {
    try { const t = P.lire(nom); return t ? JSON.parse(t) : defaut; } catch (e) { log('lecture', nom, e); return defaut; }
  };
  const ecrire = (nom, v) => { try { P.ecrire(nom, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { log('écriture', nom, e); } };
  const sales = new Set();
  let flushPrevu = false;
  const SOURCES = {};
  const ecrireBientot = nom => {          // regroupe les écritures (pas de setTimeout ici)
    sales.add(nom);
    if (flushPrevu) return;
    flushPrevu = true;
    P.pause(1500).then(() => { flushPrevu = false; for (const n of sales) ecrire(n, SOURCES[n]()); sales.clear(); });
  };
  let META = {}, LOCAL = {}, ASD = {}, EXTRAS = {}, FADATA = null, LIENS_PC = {};
  const setMeta = (k, v) => { META[k] = v; ecrire('meta', META); };
  SOURCES.meta = () => META; SOURCES.local = () => LOCAL; SOURCES['as-det'] = () => ASD; SOURCES.extras = () => EXTRAS;

  /* ───────────── réseau ───────────── */
  function Jar(nom) {
    let c = {};
    try { c = JSON.parse(P.secret(nom) || '{}') || {}; } catch (e) { c = {}; }
    const vivant = k => !c[k].x || c[k].x > maintenant();
    return {
      entete(url) {
        const h = hoteDe(url).split(':')[0];
        return Object.keys(c).filter(k => vivant(k) && (h === c[k].d || h.endsWith('.' + c[k].d)))
          .map(k => c[k].n + '=' + c[k].v).join('; ');
      },
      absorber(liste, url) {
        let chg = false;
        for (const k of liste || []) {
          if (!k || !k.name) continue;
          const d = String(k.domain || hoteDe(url)).replace(/^\./, '').split(':')[0], cle = d + '|' + k.name;
          const x = k.expires || null;
          if (k.value === '' || k.value === 'deleted' || (x && x < maintenant())) {
            if (c[cle]) { delete c[cle]; chg = true; }
          } else if (!c[cle] || c[cle].v !== k.value || c[cle].x !== x) { c[cle] = { n: k.name, v: k.value, d, x }; chg = true; }
        }
        if (chg) this.sauver();
      },
      a(n) { return Object.keys(c).some(k => c[k].n === n && vivant(k)); },
      vider() { c = {}; this.sauver(); },
      sauver() { try { P.secretEcrire(nom, JSON.stringify(c)); } catch (e) { /* rien */ } },
    };
  }

  async function requete(url, o = {}) {
    const h = Object.assign({ 'User-Agent': UA, 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.6' }, o.entetes || {});
    let corps = o.corps;
    if (corps != null && typeof corps !== 'string') {
      corps = JSON.stringify(corps);
      if (!h['Content-Type']) h['Content-Type'] = 'application/json';
    }
    if (o.jar) { const ck = o.jar.entete(url); if (ck) h.Cookie = ck; }
    const r = await P.http(url, { methode: o.methode || (corps != null ? 'POST' : 'GET'), entetes: h, corps, delai: o.delai || 25 });
    if (o.jar) o.jar.absorber(r.cookies, url);
    return { code: r.code, texte: r.texte || '', url: r.url || url, json() { return JSON.parse(this.texte); } };
  }

  /* ───────────── FrAnime ───────────── */
  const H_FA = { Origin: FA_SITE, Referer: FA_SITE + '/', Accept: 'application/json, text/plain, */*' };
  const LIMITE = 'FrAnime limite les requêtes, réessaie dans une minute (ou passe sur Anime-Sama)';
  const FA = {
    _moi: [0, null], lect: {}, limiteJusqua: 0,
    async api(chemin, methode = 'GET', corps = null, auth = false, delai = 25) {
      if (auth) {
        if (!P.fa) throw new Error('FrAnime : pas connecté');
        const r = await P.fa(FA_API + chemin, methode, corps == null ? null : JSON.stringify(corps));
        return { code: r.code, texte: r.texte || '', json() { return JSON.parse(this.texte); } };
      }
      return requete(FA_API + chemin, { methode, corps, entetes: H_FA, delai });
    },
    async moi(force) {
      if (!force && maintenant() - this._moi[0] < 90e3) return this._moi[1];
      let u = null;
      if (P.fa && META.fa_session) {          // seulement après une connexion faite depuis l'iPhone
        try {
          const r = await this.api('auth', 'GET', null, true);
          const d = r.code === 200 ? r.json() : null;
          if (d && typeof d === 'object' && d.userID) u = d;
        } catch (e) { log('franime auth', e); u = this._moi[1]; }
      }
      this._moi = [maintenant(), u];
      return u;
    },
    async catalogue() {
      const r = await requete(FA_API + 'animes', { entetes: H_FA, delai: 120 });
      if (r.code !== 200) throw new Error('FrAnime animes : HTTP ' + r.code);
      return r.json();
    },
    async lecteur(aid, s, e, lang, l) {
      const cle = [aid, s, e, lang, l].join('|'), c = this.lect[cle];
      if (c && maintenant() - c[0] < 6 * H) return c[1];
      if (maintenant() < this.limiteJusqua) throw new Error(LIMITE);
      const r = await this.api(`anime/${aid}/${s}/${e}/${lang}/${l}`);
      const brut = r.texte.trim().replace(/^"+|"+$/g, '');
      if (r.code !== 200 || !brut.startsWith('http') || brut.replace(/\/+$/, '') === FA_SITE) {
        this.limiteJusqua = maintenant() + 60e3;
        throw new Error(LIMITE);
      }
      let url = brut;
      try {          // vrai lien caché dans « b » : base64(hex(octets ^ clé))
        const m = brut.match(/[?&]b=([^&#]+)/);
        const hex = b64(decodeURIComponent(m[1].replace(/\+/g, ' ')));
        const o = (hex.match(/[0-9a-f]{2}/gi) || []).map(x => parseInt(x, 16));
        const k = o[0] ^ 104;
        const vrai = o.map(x => String.fromCharCode(x ^ k)).join('');
        if (vrai.startsWith('http') && !/\.(m3u8|mp4|mkv)(\?|$)/.test(vrai)) url = vrai;
      } catch (x) { /* lien direct */ }
      this.lect[cle] = [maintenant(), url];
      return url;
    },
    async ecrireCompte(chemin, corps) {
      const r = await this.api(chemin, 'PUT', corps, true);
      this._moi = [0, this._moi[1]];
      return r.code;
    },
    reprendre(aid, saison, ep, lang) { return this.ecrireCompte('user/add_anime_to_reprendre', { id: aid, saison, ep, lang }); },
    retirerReprendre(aid, saison, lang) { return this.ecrireCompte('user/remove_anime_to_reprendre', { id: aid, saison, lang }); },
    epVu(aid, saison, ep, lang, vu) { return this.ecrireCompte(vu ? 'user/add_ep_to_ma_liste' : 'user/remove_ep_to_ma_liste', { id: aid, saison, ep, lang }); },
    maListe(aid, saison, lang, ajouter) {
      return this.ecrireCompte(ajouter ? 'user/add_anime_to_ma_liste' : 'user/remove_anime_to_ma_liste', { id: aid, saison, lang, subList: 'plan-to-watch' });
    },
    async extra(chemin) { const r = await this.api(chemin); try { return r.code === 200 ? r.json() : null; } catch (e) { return null; } },
  };

  /* ───────────── Anime-Sama ───────────── */
  const AS = {
    base: null, baseT: 0, jar: null, _d: [0, null], decalage: 0, erreur: null, jetons: {},
    async domaine() {
      if (this.base && maintenant() - this.baseT < H) return this.base;
      if (!this.base && META.as_base && maintenant() - (META.as_base_t || 0) < 6 * H) {
        this.base = META.as_base; this.baseT = maintenant(); return this.base;
      }
      const cands = [];
      for (const c of [this.base, META.as_base, 'https://anime-sama.to']) if (c && !cands.includes(c)) cands.push(c);
      try {
        const r = await requete('https://anime-sama.pw', { delai: 10 });
        for (const m of toutes(/https:\/\/anime-sama\.[a-z]+/g, r.texte)) {
          if (!m[0].endsWith('.pw') && !cands.includes(m[0])) cands.push(m[0]);
        }
      } catch (e) { /* rien */ }
      for (const c of cands) {
        try {
          const r = await requete(c.replace(/\/+$/, '') + '/', { delai: 10 });
          if (r.code === 200 && r.texte.slice(0, 5000).includes('Anime-Sama')) {
            this.base = origine(r.url) || c; this.baseT = maintenant();
            META.as_base = this.base; setMeta('as_base_t', maintenant());
            return this.base;
          }
        } catch (e) { /* suivant */ }
      }
      this.base = this.base || 'https://anime-sama.to';
      this.baseT = maintenant() - 50 * 60e3;
      return this.base;
    },
    async get(chemin, o = {}) {
      const b = await this.domaine();
      return requete(b + chemin, { entetes: Object.assign({ Referer: b + '/' }, o.entetes || {}), jar: this.jar, delai: o.delai });
    },
    async post(chemin, corps) {
      const b = await this.domaine();
      return requete(b + chemin, { corps, jar: this.jar, entetes: { Referer: b + '/', Origin: b } });
    },
    identifiants() {
      try { const c = JSON.parse(P.secret('kizuna-as') || 'null'); return c ? [c.pseudo, c.mdp] : [null, null]; } catch (e) { return [null, null]; }
    },
    async connexion() {
      const [pseudo, mdp] = this.identifiants();
      if (!pseudo || !mdp) { this.erreur = "Pas d'identifiants"; return false; }
      if (META.as_refus === empreinte(pseudo + '\n' + mdp)) return false;     // mauvais mot de passe : on attend qu'il change
      if (maintenant() < (META.as_bloque_jusqua || 0)) {
        this.erreur = this.erreur || 'Anime-Sama fait une pause, réessaie plus tard';
        return false;
      }
      const r = await this.post('/api/auth/login.php', { pseudo, password: mdp });
      let d = {};
      try { d = r.json() || {}; } catch (e) { /* pas du JSON */ }
      if (r.code === 429) {
        this.erreur = 'Trop de tentatives : Anime-Sama bloque 1 h';
        setMeta('as_bloque_jusqua', maintenant() + 3700e3);
        return false;
      }
      if (r.code !== 200 || d.error) {
        this.erreur = d.error || `Connexion refusée (${r.code})`;
        if (d.error || r.code === 401 || r.code === 403) setMeta('as_refus', empreinte(pseudo + '\n' + mdp));
        else setMeta('as_bloque_jusqua', maintenant() + 10 * 60e3);      // souci passager : on réessaiera
        log('anime-sama connexion :', this.erreur);
        return false;
      }
      this.erreur = null;
      this._d = [0, null];
      return true;
    },
    async donnees(force) {
      if (!force && maintenant() - this._d[0] < 45e3 && this._d[1]) return this._d[1];
      let d;
      try { d = (await this.get('/api/get-data.php', { entetes: { 'Cache-Control': 'no-store' } })).json(); } catch (e) {
        log('anime-sama get-data :', e);
        return this._d[1] || { logged_in: false };
      }
      if (!d.logged_in && this.jar.a('remember_token')) {       // le jeton « se souvenir de moi » rouvre la session
        try { d = (await this.get('/api/get-data.php')).json(); } catch (e) { /* rien */ }
      }
      if (d.logged_in) this.erreur = null;
      else if (await this.connexion()) { try { d = (await this.get('/api/get-data.php')).json(); } catch (e) { /* rien */ } }
      if (d.now) this.decalage = parseInt(d.now, 10) - maintenant();
      if (d.need_merge) {         // 1er passage de cet « appareil » sur le compte : fusion vide
        try {
          const vide = { nom: [], url: [], img: [] }, h = {};
          for (const k of ['nom', 'url', 'img', 'type', 'lang', 'ep', 'num', 't']) h[k] = [];
          await this.post('/api/merge-data.php', { favorites: vide, watchlist: vide, viewed: vide, history: h,
            bases: { favorites: null, watchlist: null, viewed: null } });
          d = (await this.get('/api/get-data.php')).json();
        } catch (e) { log('anime-sama merge :', e); }
      }
      this._d = [maintenant(), d];
      return d;
    },
    async connecte() { return !!((await this.donnees()) || {}).logged_in; },
    async pousserHisto(entree) {
      if (!(await this.connecte())) return null;
      const r = await this.post('/api/sync-history.php', { op: 'maj', entrees: [Object.assign({}, entree, { t: maintenant() + this.decalage })] });
      this._d = [0, this._d[1]];
      return r.code;
    },
    async retirerHisto(urls) {
      if (!(await this.connecte())) return null;
      const r = await this.post('/api/sync-history.php', { op: 'retirer', urls });
      this._d = [0, this._d[1]];
      return r.code;
    },
    async basculerListe(cat, nom, url, img, ajouter) {
      const d = await this.donnees(true);
      if (!d.logged_in) return null;
      const L = d[cat] || {};
      const noms = (L.nom || []).slice(), urls = (L.url || []).slice(), imgs = (L.img || []).slice();
      const base = urls.slice(), slug = slugDe(url);
      const idx = urls.findIndex(u => slugDe(u) === slug);
      if (ajouter && idx === -1) { noms.push(nom); urls.push(url); imgs.push(img); }
      else if (!ajouter && idx !== -1) { noms.splice(idx, 1); urls.splice(idx, 1); imgs.splice(idx, 1); }
      else return 200;
      const api = { watchlist: 'sync-watchlist', favorites: 'sync-favorites', viewed: 'sync-viewed' }[cat];
      const corps = { base }; corps[cat] = { nom: noms, url: urls, img: imgs };
      const r = await this.post(`/api/${api}.php`, corps);
      this._d = [0, this._d[1]];
      return r.code;
    },
    async catalogue(progres) {
      const out = new Map();
      for (const typ of ['Anime', 'Film']) {
        let page = 1, derniere = 1;
        while (page <= derniere && page < 150) {
          progres && progres(`catalogue Anime-Sama · ${typ === 'Film' ? 'films' : 'séries'} ${page}/${derniere}`);
          const r = await this.get(`/catalogue/?type%5B0%5D=${typ}&page=${page}`);
          if (r.code !== 200) throw new Error(`anime-sama catalogue ${typ} page ${page} : HTTP ${r.code}`);
          const t = r.texte;
          for (const m of toutes(/page=(\d+)/g, t)) derniere = Math.max(derniere, +m[1]);
          const avant = out.size;
          for (const mc of toutes(/<div class="as-carte as-carte-oeuvre"([\s\S]*?)<\/a>/g, t)) {
            const c = mc[1];
            const m = c.match(/data-url="\/catalogue\/([^/"]+)\/?"/);
            if (!m || out.has(m[1])) continue;
            const slug = m[1];
            const nom = unescape((c.match(/data-nom="([^"]*)"/) || [0, ''])[1]).trim();
            const img = (c.match(/<img src="([^"]+thumb[^"]+)"/) || [0, ''])[1];
            const langs = [...new Set(toutes(/<img[^>]+alt="(VOSTFR|VF|VASTFR|VA|VJ|VKR|VCN|VQC|VAR)"/g, c).map(x => x[1]))].sort();
            out.set(slug, { slug, nom, img, langs, type: typ === 'Film' ? 'film' : 'anime' });
          }
          if (out.size === avant) break;
          page++;
          await P.pause(250);
        }
      }
      return [...out.values()];
    },
    async details(slug) {
      const r = await this.get(`/catalogue/${slug}/`);
      if (r.code !== 200) throw new Error(`anime-sama ${slug} : HTTP ${r.code}`);
      const t = r.texte, d = { slug, saisons: [] };
      let m = t.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      if (m) {
        try {
          const ld = JSON.parse(m[1]);
          d.nom = ld.name; d.img = ld.image; d.alt = (ld.alternateName || []).filter(Boolean);
          d.synopsis = ld.description; d.genres = (ld.genre || []).filter(Boolean);
        } catch (e) { /* rien */ }
      }
      m = t.match(/id="titreOeuvre"[^>]*>([\s\S]*?)</);
      if (m) d.nom = texteHtml(m[1]) || d.nom;
      m = t.match(/id="titreAlter"[^>]*>([\s\S]*?)<\/p>/);
      if (m) { const a = texteHtml(m[1]).split(',').map(x => x.trim()).filter(Boolean); d.alt = a.length ? a : d.alt; }
      m = t.match(/id="synopsisText"[^>]*>([\s\S]*?)<\/p>/);
      if (m) d.synopsis = texteHtml(m[1]);
      const g = toutes(/class="genre-pill"[^>]*>([\s\S]*?)<\/a>/g, t);
      if (g.length) d.genres = g.map(x => texteHtml(x[1]));
      for (const x of toutes(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g, t.split('Manga d')[0])) {
        const k = norm(texteHtml(x[1]));
        if (['format', 'statut', 'diffusion', 'studio', 'episodes', 'saison'].includes(k)) (d.infos = d.infos || {})[k] = texteHtml(x[2]);
      }
      m = t.match(/class="oe-meta">(\d{4})/);
      if (m) d.annee = +m[1];
      for (const sm of toutes(/<script[^>]*>([\s\S]*?)<\/script>/g, t)) {
        const sc = sm[1];
        if (!sc.includes('panneauAnime') || sc.includes('function panneauAnime')) continue;
        let bloc = false;
        for (const ligne of sc.split(/\r\n|\r|\n/)) {
          const l = ligne.trim();
          const cachee = bloc || l.startsWith('<!--') || l.startsWith('//') || l.startsWith('/*');
          if (l.startsWith('<!--') && !l.includes('-->')) bloc = true;
          if (l.includes('-->')) bloc = false;
          const mm = l.match(/panneauAnime\(\s*(["'])(.*?)\1\s*,\s*(["'])(.*?)\3/);
          if (!mm || cachee || mm[2] === 'nom') continue;
          const chemin = mm[4].replace(/^\/+|\/+$/g, '');
          if (chemin.startsWith('http') || !chemin.includes('/')) continue;
          const i = chemin.lastIndexOf('/');
          d.saisons.push({ nom: unescape(mm[2]), chemin: chemin.slice(0, i), lang: chemin.slice(i + 1),
            num: /^saison/i.test(mm[2]) ? numero(mm[2]) : null });
        }
      }
      return d;
    },
    async episodes(slug, chemin, lang) {
      const r = await this.get(`/catalogue/${slug}/${chemin}/${lang}/`);
      if (r.code !== 200) throw new Error(`Saison introuvable sur Anime-Sama (${r.code})`);
      const t = r.texte, sansComm = t.replace(/\/\*[\s\S]*?\*\//g, '');
      const tableaux = {};
      for (const m of toutes(/var\s+(eps\d+)\s*=\s*(\[[\s\S]*?\]);/g, t)) {
        let v;
        try { v = JSON.parse(m[2].replace(/'/g, '"')); } catch (e) { v = toutes(/['"]([^'"]*)['"]/g, m[2]).map(x => x[1]); }
        tableaux[+m[1].slice(3)] = v;
      }
      const jsonDe = (re, def) => { const m = t.match(re); if (!m) return def; try { return JSON.parse(m[1]); } catch (e) { return def; } };
      const meta = jsonDe(/var\s+epsMeta\s*=\s*(\{[\s\S]*?\});/, {});
      const infos = jsonDe(/var\s+lecteursInfos\s*=\s*(\{[\s\S]*?\});/, {});
      const langs = jsonDe(/var\s+languesDispo\s*=\s*(\[.*?\]);/, []);
      const mj = t.match(/epsJeton\s*=\s*"([^"]+)"/);
      if (mj) this.jetons[[slug, chemin, lang].join('|')] = [maintenant(), mj[1]];
      const cles = Object.keys(tableaux).map(Number).sort((a, b) => a - b);
      const taille = Math.max(0, ...cles.map(k => tableaux[k].length));
      // noms des épisodes : creerListe / newSP / newSPF / finirListe (comme videos.js)
      let noms = [], retards = 0;
      const appels = [];
      for (const sm of toutes(/<script[^>]*>([\s\S]*?)<\/script>/g, sansComm)) {
        for (let l of sm[1].split(/\r\n|\r|\n/)) {
          l = l.trim();
          if (l.startsWith('//')) continue;
          for (const x of toutes(/(creerListe|newSPF|newSP|finirListe)\(([^)]*)\)/g, l)) appels.push([x[1], x[2]]);
        }
      }
      const sansGuillemets = s => s.replace(/^["']+|["']+$/g, '');
      for (let [f, a] of appels) {
        a = a.trim();
        if (f === 'creerListe') {
          const p = a.split(',').map(x => x.trim());
          if (p.length === 2 && p.every(x => /^\d+$/.test(x))) for (let i = +p[0]; i <= +p[1]; i++) noms.push('Episode ' + i);
        } else if (f === 'newSP' && a && a !== 'special') { noms.push('Episode ' + sansGuillemets(a)); retards++; }
        else if (f === 'newSPF' && a) { noms.push(sansGuillemets(a)); retards++; }
        else if (f === 'finirListe' && /^\d+$/.test(a)) for (let i = +a; i <= taille - retards; i++) noms.push('Episode ' + i);
      }
      for (let i = noms.length + 1; i <= taille; i++) noms.push('Episode ' + i);
      const eps = [];
      for (let i = 0; i < taille; i++) {
        const lecteurs = [];
        for (const k of cles) {
          const v = i < tableaux[k].length ? tableaux[k][i] : '';
          if (!v) continue;
          let lid, hote, mort;
          if (String(v).startsWith('lien:')) {
            lid = v.slice(5);
            const mt = meta[lid] || [];
            hote = mt[0] || ''; mort = mt.length > 1 && !!mt[1];
          } else { lid = v; hote = hoteDe(v).replace(/www\./g, ''); mort = false; }
          const hi = Object.keys(infos).find(h => hote.endsWith(h));
          const inf = hi !== undefined ? infos[hi] || {} : {};
          lecteurs.push({ i: k, id: lid, hote, nom: inf.nom || capitaliser(hote.split('.')[0]),
            pub: 'pub' in inf ? inf.pub : 1, hd: !!inf.hd, mort: !!inf.mort || mort });
        }
        lecteurs.sort((a, b) => cmp([a.mort, rangHote(a.nom), a.pub || 0], [b.mort, rangHote(b.nom), b.pub || 0]));
        const nom = i < noms.length ? noms[i] : 'Episode ' + (i + 1);
        eps.push({ i, nom: nom.replace(/Episode/g, 'Épisode'), nom_as: nom, num: numero(nom) != null ? numero(nom) : i + 1, lecteurs });
      }
      return { langs, eps };
    },
    async lien(slug, chemin, lang, lid) {
      if (String(lid).startsWith('http')) return lid;
      const cle = [slug, chemin, lang].join('|');
      for (let essai = 0; essai < 2; essai++) {
        let j = this.jetons[cle];
        if (!j || maintenant() - j[0] > 20 * H || essai) { await this.episodes(slug, chemin, lang); j = this.jetons[cle]; }
        if (!j) break;
        const b = await this.domaine();
        const r = await this.get(`/api/lien.php?j=${encodeURIComponent(j[1])}&l=${encodeURIComponent(lid)}`,
          { entetes: { Referer: `${b}/catalogue/${slug}/${chemin}/${lang}/` } });
        let d = {};
        try { d = r.json() || {}; } catch (e) { /* rien */ }
        if (d.u) return d.u;
        if (d.erreur !== 'expire') throw new Error(`Lien indisponible (${d.erreur || r.code})`);
      }
      throw new Error('Lien indisponible');
    },
    async accueil() {
      const t = (await this.get('/')).texte;
      const i = t.indexOf('Derniers épisodes ajoutés'), j = t.indexOf('Derniers scans ajoutés');
      const seg = i !== -1 ? t.slice(i, j === -1 ? -1 : j) : '';
      const out = [];
      toutes(/<div class="as-carte [^"]*"([\s\S]*?)<\/a>/g, seg).forEach((mc, rang) => {
        const c = mc[1];
        const m = c.match(/href="\/catalogue\/([^/]+)\/([^"]+)\/([a-z0-9]+)\/?"/);
        if (!m) return;
        const info = c.match(/<div class="as-carte-info">[\s\S]*?<span>([\s\S]*?)<\/span><span class="as-carte-temps">([\s\S]*?)<\/span>/);
        out.push({ slug: m[1], chemin: m[2], lang: m[3], info: info ? texteHtml(info[1]) : '', quand: info ? texteHtml(info[2]) : '', rang });
      });
      return out;
    },
  };

  function slugDe(url) {
    const p = String(url || '').split('?')[0].split('/').filter(Boolean);
    const i = p.indexOf('catalogue');
    return i !== -1 && p.length > i + 1 ? p[i + 1] : '';
  }
  const ORDRE_HOTES = ['franime', 'myvi', 'sibnet', 'vidmoly', 'ansembed', 'vk', 'dailymotion', 'uqload',
    'earnvids', 'filemoon', 'bysedikamoum', 'voe', 'sendvid', 'oneupload'];
  const rangHote = nom => { const n = norm(nom).replace(/ /g, ''); const i = ORDRE_HOTES.findIndex(h => n.includes(h)); return i === -1 ? ORDRE_HOTES.length : i; };
  const famille = (...noms) => {
    for (const x of noms) { const n = norm(x).replace(/ /g, ''); const h = ORDRE_HOTES.find(o => n.includes(o)); if (h) return h; }
    return noms.length ? norm(noms[noms.length - 1]).replace(/ /g, '') : '';
  };
  // lecteurs testés depuis cette connexion : certains hébergeurs bloquent des pays / FAI entiers
  const SONDES = {}, BLOQUES = {};
  async function sonder(url) {
    const h = hoteDe(url), s = SONDES[h];
    if (s && s[0] > maintenant()) return s[1];
    let code;
    try {
      const r = await requete(url, { entetes: { Accept: 'text/html,application/xhtml+xml', 'Sec-Fetch-Dest': 'iframe',
        'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'cross-site' }, delai: 7 });
      code = r.code;
      if ((code === 403 || code === 503) && /cloudflare|cf-chl|just a moment/i.test(r.texte.slice(0, 4000))) code = 200;
    } catch (e) { code = 0; }
    const bloque = [0, 403, 404, 410, 451].includes(code);
    const duree = bloque ? (code ? 6 * H : 15 * 60e3) : 30 * 60e3;
    SONDES[h] = [maintenant() + duree, code];
    if (bloque) { BLOQUES[famille(h)] = maintenant() + duree; log(`lecteur ${h} indisponible ici (HTTP ${code || 'injoignable'})`); }
    return code;
  }
  const estBloque = (...noms) => (BLOQUES[famille(...noms)] || 0) > maintenant();

  /* ───────────── catalogue fusionné ───────────── */
  function faCompacter(a) {
    const T = a.titles || {};
    let titres = [a.titleO, a.title].concat(Object.keys(T).filter(k => k === 'en' || k === 'en_jp' || k === 'en_us' || k.startsWith('abrv')).map(k => T[k]));
    titres = [...new Set(titres)].filter(t => t && typeof t === 'string');
    const saisons = [];
    for (const s of a.saisons || []) {
      const eps = [];
      for (const e of s.episodes || []) {
        const lg = e.lang || {};
        eps.push([e.title || '', (lg.vo || {}).lecteurs || [], (lg.vf || {}).lecteurs || []]);
      }
      saisons.push([s.title || '', eps]);
    }
    let nvo = 0, nvf = 0;
    if (saisons.length) { const dern = saisons[saisons.length - 1][1]; nvo = dern.filter(e => e[1].length).length; nvf = dern.filter(e => e[2].length).length; }
    const langs = [];
    if (saisons.some(s => s[1].some(e => e[1].length))) langs.push('vo');
    if (saisons.some(s => s[1].some(e => e[2].length))) langs.push('vf');
    const nsfw = !!a.nsfw;                                            // FrAnime le met aussi sur l'ecchi
    const x18 = (a.themes || []).some(t => norm(t) === 'hentai');     // seuls les hentai sont écartés
    const an = String(a.startDate || '').slice(0, 4), note = String(a.note || '');
    const resume = {
      id: a.id, titre: T.en || a.titleO || a.title, titres, aff: a.affiche_small || a.affiche || null,
      ban: a.banner_small || a.banner || null, ban_hd: a.banner || null, aff_hd: a.affiche || null,
      note: /^\d+$/.test(note.replace('.', '')) ? parseFloat(note) : null,
      g: genresFr(a.themes), f: a.format || null, y: /^\d+$/.test(an) ? +an : null,
      st: String(a.status || '').toLowerCase(), nsfw, x18, langs, u: a.updatedDate || 0, uvf: a.updatedDateVF || 0,
      ns: saisons.length, nvo, nvf, ds: saisons.length ? saisons[saisons.length - 1][0] : '',
    };
    return [resume, { desc: a.description || '', saisons, themes: a.themes || [] }];
  }

  const CAT = { fa: new Map(), asc: new Map(), asd: new Map(), entrees: [], parK: new Map(), parFa: new Map(), parSlug: new Map(), t: 0, aReconstruire: false };
  function construire() {
    const fa = CAT.fa, asc = CAT.asc, asd = CAT.asd;
    const fort = new Map(), faible = new Map();
    const ajout = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    for (const [i, r] of fa) {
      if (r.x18 ?? r.nsfw) continue;
      for (const t of r.titres) {
        ajout(fort, norm(t), i);
        if (t.includes(':')) { const p = norm(t.split(':')[0]); if (p.length >= 4) ajout(faible, p, i); }
      }
    }
    const pris = new Set(), assoc = new Map();
    const manuels = LOCAL.liens || {};
    for (const slug of Object.keys(manuels)) { const fid = +manuels[slug]; if (fid && fa.has(fid)) { assoc.set(slug, fid); pris.add(fid); } }
    // fusions déjà trouvées par le PC (publiées avec l'appli) : même résultat d'un appareil à l'autre
    for (const slug of Object.keys(LIENS_PC)) {
      const fid = +LIENS_PC[slug];
      if (!assoc.has(slug) && asc.has(slug) && fid && fa.has(fid) && !pris.has(fid)) { assoc.set(slug, fid); pris.add(fid); }
    }
    for (const passe of [fort, faible]) {
      for (const [slug, c] of asc) {
        if (assoc.has(slug)) continue;
        const det = asd.get(slug) || {};
        const cles = [norm(c.nom), norm(slug.replace(/-/g, ' '))].concat((det.alt || []).map(norm));
        const cand = [];
        for (const k of cles) for (const i of passe.get(k) || []) if (!pris.has(i) && !cand.includes(i)) cand.push(i);
        if (!cand.length) continue;
        const typFilm = c.type === 'film', nc = norm(c.nom);
        const cle = i => { const r = fa.get(i); const t0 = r.titres[0] || ''; return [norm(t0) !== nc, /^(film|movie)$/.test(String(r.f || '').toLowerCase()) !== typFilm, -(r.ns || 0), t0.length, i]; };
        cand.sort((x, y) => cmp(cle(x), cle(y)));
        assoc.set(slug, cand[0]); pris.add(cand[0]);
      }
    }
    const parFaSlug = new Map();
    for (const [s, i] of assoc) parFaSlug.set(i, s);
    const entrees = [];
    const voDabord = l => l.sort((a, b) => (a !== 'vo') - (b !== 'vo'));
    for (const [i, r] of fa) {
      if (r.x18 ?? r.nsfw) continue;
      const slug = parFaSlug.get(i) || null, c = slug ? asc.get(slug) : null, det = slug ? asd.get(slug) || {} : {};
      const titre = ((c && c.nom) || r.titre || '').trim(), nt = norm(titre);
      const alt = r.titres.filter(t => norm(t) !== nt);
      const langs = r.langs.slice();
      if (c) for (const l of c.langs || []) { const ll = l === 'VF' ? 'vf' : 'vo'; if (!langs.includes(ll)) langs.push(ll); }
      const g = r.g && r.g.length ? r.g : genresFr(det.genres);
      entrees.push({ k: 'f' + i, t: titre, a: alt[0] || '', fa: i, as: slug, p: (c && c.img) || r.ban || r.aff || null,
        b: r.ban_hd || r.ban || null, aff: r.aff || null, n: r.note, y: r.y || det.annee || null, g: g.slice(0, 12), f: r.f, st: r.st,
        l: voDabord(langs), u: Math.max(r.u || 0, r.uvf || 0), x: [titre].concat(r.titres, det.alt || []).map(norm).join('|') });
    }
    for (const [slug, c] of asc) {
      if (assoc.has(slug)) continue;
      const det = asd.get(slug) || {};
      const gs = genresFr(det.genres), gpc = (LIENS_PC._g || {})[slug] || [];      // genres déjà lus par le PC
      const ls = [...new Set((c.langs || []).map(l => l === 'VF' ? 'vf' : 'vo'))];
      const alt = (det.alt || []).filter(a => norm(a) !== norm(c.nom));
      entrees.push({ k: 'a' + slug, t: c.nom.trim(), a: alt[0] || '', fa: null, as: slug, p: c.img || null, b: det.img || c.img || null,
        aff: null, n: null, y: det.annee || null, g: (gs.length ? gs : gpc).slice(0, 12),
        f: c.type === 'film' ? 'Film' : ((det.infos || {}).format || null), st: norm((det.infos || {}).statut),
        l: voDabord(ls.length ? ls : ['vo']), u: 0, x: [c.nom, slug.replace(/-/g, ' ')].concat(det.alt || []).map(norm).join('|') });
    }
    const cleTri = new Map(entrees.map(e => [e, norm(e.t)]));
    entrees.sort((a, b) => { const x = cleTri.get(a), y = cleTri.get(b); return x < y ? -1 : x > y ? 1 : 0; });
    CAT.entrees = entrees;
    CAT.parK = new Map(entrees.map(e => [e.k, e]));
    CAT.parFa = new Map(entrees.filter(e => e.fa).map(e => [e.fa, e]));
    CAT.parSlug = new Map(entrees.filter(e => e.as).map(e => [e.as, e]));
    CAT.t = maintenant();
    CAT.aReconstruire = false;
    log(`catalogue : ${entrees.length} œuvres (${assoc.size} sur les deux sites)`);
  }
  function entree(k, fa, slug) {
    if (k && CAT.parK.has(k)) return CAT.parK.get(k);
    if (fa && CAT.parFa.has(+fa)) return CAT.parFa.get(+fa);
    if (slug && CAT.parSlug.has(slug)) return CAT.parSlug.get(slug);
    if (k && /^f\d+$/.test(k)) return CAT.parFa.get(+k.slice(1)) || null;
    if (k && k[0] === 'a') return CAT.parSlug.get(k.slice(1)) || null;
    return null;
  }
  const faDonnees = fid => {
    if (!FADATA) FADATA = lire('fa-data', {});
    return FADATA[fid] || null;
  };
  async function asDetails(slug, maxAge = 24 * H) {
    const r = ASD[slug];
    if (r && maintenant() - r.t < maxAge) return r.d;
    let d;
    try { d = await AS.details(slug); } catch (e) { if (r) return r.d; throw e; }
    ASD[slug] = { d, t: maintenant() };
    ecrireBientot('as-det');
    const avant = CAT.asd.get(slug);
    CAT.asd.set(slug, d);
    if (!avant || JSON.stringify(avant.alt) !== JSON.stringify(d.alt)) CAT.aReconstruire = true;
    return d;
  }

  /* ───────────── rafraîchissements ───────────── */
  const PREP = { msg: 'démarrage', err: null, enCours: null };
  async function rafraichirFa() {
    PREP.msg = 'catalogue FrAnime (11 Mo)';
    const liste = await FA.catalogue();
    PREP.msg = 'rangement du catalogue FrAnime';
    const res = [], data = {};
    let n = 0;
    for (const a of liste) {
      if (++n % 150 === 0) await P.pause(0);        // laisse respirer l'interface (iPhone)
      if (!a || typeof a !== 'object' || a.id == null) continue;
      const [r, d] = faCompacter(a);
      res.push(r); data[a.id] = d;
    }
    ecrire('fa-resume', res);
    ecrire('fa-data', data);
    CAT.fa = new Map(res.map(r => [r.id, r]));
    FADATA = data;
    META.genres_v = GENRES_V;
    setMeta('fa_t', maintenant());
    log(`FrAnime : ${res.length} animes`);
  }
  async function rafraichirAs() {
    const cat = await AS.catalogue(m => { PREP.msg = m; });
    if (cat.length < 100) throw new Error(`catalogue Anime-Sama trop court (${cat.length})`);
    ecrire('as-cat', cat);
    CAT.asc = new Map(cat.map(c => [c.slug, c]));
    setMeta('as_t', maintenant());
    log(`Anime-Sama : ${cat.length} œuvres`);
  }
  const AGES = { as_accueil: 30 * 60e3, calendrier: 6 * H, top: 12 * H };
  async function rafraichirExtra(quoi) {
    try {
      if (quoi === 'as_accueil') EXTRAS.as_accueil = await AS.accueil();
      else if (quoi === 'calendrier') EXTRAS.calendrier = ((await FA.extra('calendrier_data')) || {}).data || [];
      else if (quoi === 'top') EXTRAS.top = ((await FA.extra('top/animes/weekly')) || []).filter(x => x && typeof x === 'object').map(x => x.id);
      EXTRAS.t[quoi] = maintenant();
    } catch (e) {
      EXTRAS.t[quoi] = maintenant() - AGES[quoi] + 5 * 60e3;       // réessai dans ~5 min
      log(`extra ${quoi} :`, e);
    }
    ecrireBientot('extras');
  }
  // fiches Anime-Sama des œuvres pas encore associées : leurs titres alternatifs améliorent la fusion
  async function explorer(n) {
    let fait = 0;
    for (const slug of CAT.asc.keys()) {
      if (fait >= n) break;
      if (ASD[slug] || (CAT.parSlug.get(slug) || {}).fa) continue;
      try { await asDetails(slug, 30 * 24 * H); } catch (e) {
        ASD[slug] = { d: { slug, erreur: String((e && e.message) || e) }, t: maintenant() };
        ecrireBientot('as-det');
      }
      fait++;
      await P.pause(1500);
    }
  }
  function rafraichir(force) {
    if (PREP.enCours) return PREP.enCours;
    PREP.enCours = (async () => {
      let change = false;
      try {
        if (force || !CAT.fa.size || maintenant() - (META.fa_t || 0) > 6 * H || META.genres_v !== GENRES_V) {
          try { await rafraichirFa(); change = true; } catch (e) { if (!CAT.fa.size) throw e; log('FrAnime :', e); }
        }
        if (force || !CAT.asc.size || maintenant() - (META.as_t || 0) > 3 * 24 * H) {
          try { await rafraichirAs(); change = true; } catch (e) {
            log('Anime-Sama :', e);
            if (!CAT.asc.size) PREP.err = 'Anime-Sama ne répond pas (' + (e.message || e) + ') : seulement FrAnime pour l’instant';
          }
        }
        if (change || CAT.aReconstruire || !CAT.entrees.length) construire();
        PREP.err = CAT.asc.size ? null : PREP.err;
        for (const q of Object.keys(AGES)) if (force || maintenant() - (EXTRAS.t[q] || 0) > AGES[q]) await rafraichirExtra(q);
        if (CAT.asc.size && maintenant() - (PREP.explore || 0) > 10 * 60e3) {
          PREP.explore = maintenant();
          await explorer(8);
          if (CAT.aReconstruire) construire();
        }
      } catch (e) {
        PREP.err = String((e && e.message) || e);
        log('rafraîchissement :', e);
      } finally { PREP.enCours = null; }
    })();
    return PREP.enCours;
  }

  /* ───────────── historique / listes (les 2 comptes) ───────────── */
  const SYNC = { as: null, fa: null };
  let EN_FOND = 0;
  const enFond = (nom, fn) => { EN_FOND++; fn().catch(e => log(`synchro ${nom} :`, e)).then(() => { EN_FOND--; }); };
  // à la fermeture de l'appli : on laisse finir les envois aux comptes (5 s max) et on enregistre tout
  async function finir() {
    for (let i = 0; i < 25 && EN_FOND > 0; i++) await P.pause(200);
    for (const n of sales) ecrire(n, SOURCES[n]());
    sales.clear();
  }
  function faListes(moi) {
    let rep = [], mal = [];
    if (!moi || typeof moi !== 'object') return [rep, mal];
    mal = (moi.maliste || []).filter(x => x && typeof x === 'object');
    for (const k of Object.keys(moi)) {
      const v = moi[k];
      if (k === 'maliste' || !Array.isArray(v) || !v.length || !v[0] || typeof v[0] !== 'object') continue;
      if ('id' in v[0] && ('ep' in v[0] || 'episode' in v[0])) { rep = v; break; }
    }
    return [rep, mal];
  }
  function dateMs(v) {
    if (typeof v === 'number') return Math.trunc(v > 1e11 ? v : v * 1000);
    if (typeof v === 'string') { const t = Date.parse(v); return isNaN(t) ? 0 : t; }
    return 0;
  }
  function histoLocal() {
    const out = {};
    for (const cle of Object.keys(LOCAL.histo)) {
      const h = LOCAL.histo[cle], d = Object.assign({}, h.data);
      const e = entree(cle, d.fa, d.slug);
      if (!e) continue;
      d.t = h.t;
      if (!out[e.k] || out[e.k].t < d.t) out[e.k] = d;
    }
    return out;
  }
  const asDonnees = async () => { try { return AS.identifiants()[0] ? await AS.donnees() : {}; } catch (e) { return {}; } };
  async function reprendre() {
    const res = new Map();
    const garder = (e, item) => { const x = res.get(e.k); if (!x || item.t > x.t) res.set(e.k, item); };
    const hl = histoLocal();
    for (const k of Object.keys(hl)) {
      const d = hl[k], e = CAT.parK.get(k);
      if (e) garder(e, { k, src: d.src, s: d.s_num, s_nom: d.saison, lang: d.lang, ep: d.ep_num, ep_nom: d.ep_nom, nb: d.nb_eps,
        t: d.t, de: 'kizuna', chemin: d.chemin, s_idx: d.s_idx, ep_idx: d.ep_idx });
    }
    const h = ((await asDonnees()) || {}).history || {};
    const urls = h.url || [];
    urls.forEach((url, i) => {
      const e = CAT.parSlug.get(slugDe(url));
      if (!e) return;
      const p = String(url).split('/').filter(Boolean);
      const chemin = p.length > 3 ? p[2] : null, lang = p.length > 3 ? p[3] : 'vostfr';
      const g = c => { const a = h[c] || []; return i < a.length ? a[i] : null; };
      const ep = g('ep') || '';
      garder(e, { k: e.k, src: 'as', s: /^saison/i.test(g('type') || '') ? numero(g('type')) : null, s_nom: g('type'),
        lang: lang.startsWith('vf') ? 'vf' : 'vo', ep: numero(ep), ep_nom: String(ep).replace(/Episode/g, 'Épisode'), nb: null,
        t: parseInt(g('t') || 0, 10) || 0, de: 'anime-sama', chemin, ep_idx: parseInt(g('num') || 0, 10) || 0 });
    });
    const [rep] = faListes(await FA.moi());
    for (const x of rep) {
      const e = /^\d+$/.test(String(x.id || '')) ? CAT.parFa.get(+x.id) : null;
      if (!e) continue;
      let t = 0;
      for (const c of ['date', 'updatedAt', 'updatedDate', 'lastWatched', 'timestamp', 't', 'addedAt', 'createdAt']) if (x[c]) { t = dateMs(x[c]); break; }
      const ep = x.ep != null ? x.ep : x.episode;
      garder(e, { k: e.k, src: 'fa', s: numero(x.saison), s_nom: `Saison ${x.saison}`, lang: x.lang || 'vo', ep: numero(ep),
        ep_nom: `Épisode ${ep}`, nb: null, t, de: 'franime' });
    }
    return [...res.values()].sort((a, b) => b.t - a.t).slice(0, 40);
  }
  async function maListe() {
    const res = new Map();
    for (const cle of Object.keys(LOCAL.liste)) {
      const d = LOCAL.liste[cle], e = entree(cle, d.data.fa, d.data.slug);
      if (e) res.set(e.k, { k: e.k, t: d.t, de: ['kizuna'] });
    }
    const d = await asDonnees();
    for (const [cat, nom] of [['watchlist', 'anime-sama'], ['favorites', 'anime-sama ♥']]) {
      for (const url of ((d || {})[cat] || {}).url || []) {
        const e = CAT.parSlug.get(slugDe(url));
        if (!e) continue;
        if (!res.has(e.k)) res.set(e.k, { k: e.k, t: 0, de: [] });
        res.get(e.k).de.push(nom);
      }
    }
    const [, mal] = faListes(await FA.moi());
    for (const x of mal) {
      const e = CAT.parFa.get(parseInt(x.id, 10));
      if (!e) continue;
      if (!res.has(e.k)) res.set(e.k, { k: e.k, t: 0, de: [] });
      const r = res.get(e.k);
      if (!r.de.includes('franime')) r.de.push('franime');
      r.sub = x.subList;
    }
    return [...res.values()].sort((a, b) => b.t - a.t);
  }
  async function vusDe(e) {
    const out = new Map();
    const pose = (s, l, ep) => out.set(JSON.stringify([s, l, ep]), { s, lang: l, ep });
    for (const v of Object.values(LOCAL.vus)) if (v.c === e.k) pose(v.s, v.l, v.e);
    if (e.fa) {
      const [, mal] = faListes(await FA.moi());
      for (const x of mal) if (String(x.id) === String(e.fa)) for (const ep of x.eps || []) pose(numero(x.saison), x.lang || 'vo', numero(ep));
    }
    return [...out.values()];
  }
  const cleVu = (k, s, l, ep) => [k, s, l, ep].join('|');
  async function regarde(b) {
    const e = entree(b.k);
    if (!e) throw new Error('œuvre inconnue');
    const t = maintenant(), d = {};
    for (const k of ['src', 'saison', 's_num', 's_idx', 'chemin', 'lang', 'ep_nom', 'ep_num', 'ep_idx', 'nb_eps']) d[k] = b[k] == null ? null : b[k];
    d.fa = e.fa; d.slug = e.as;
    const prec = LOCAL.histo[e.k];
    if (prec) {         // l'épisode précédent de la même saison compte comme vu
      const p = prec.data;
      if (p.s_num === b.s_num && p.lang === b.lang && p.ep_num != null && b.ep_num != null && +b.ep_num > +p.ep_num) {
        LOCAL.vus[cleVu(e.k, p.s_num || 0, p.lang, p.ep_num)] = { c: e.k, s: p.s_num || 0, l: p.lang, e: p.ep_num, t };
      }
    }
    LOCAL.histo[e.k] = { data: d, t };
    ecrireBientot('local');
    const lang = b.lang || 'vo', a = b.as || {};
    if (e.as && a.chemin && AS.identifiants()[0]) {
      const det = CAT.asd.get(e.as) || {}, c = CAT.asc.get(e.as) || {};
      const ent = { nom: det.nom || c.nom || e.t, url: `/catalogue/${e.as}/${a.chemin}/${a.lang || (lang === 'vf' ? 'vf' : 'vostfr')}/`,
        img: det.img || c.img || '', type: a.saison || b.saison || 'Saison 1', lang: lang === 'vf' ? 'VF' : 'VOSTFR',
        ep: a.ep_nom || `Episode ${b.ep_num}`,
        num: Math.trunc(a.ep_idx != null ? +a.ep_idx : Math.max(0, Math.trunc(parseFloat(b.ep_num || 1)) - 1)) };
      enFond('anime-sama', async () => { const code = await AS.pousserHisto(ent); SYNC.as = { t: maintenant(), ok: code === 200, code }; });
    }
    const f = b.fa || {};
    if (e.fa && f.saison != null && await FA.moi()) {
      enFond('franime', async () => { const code = await FA.reprendre(e.fa, f.saison, f.ep || b.ep_num, lang); SYNC.fa = { t: maintenant(), ok: code === 200, code }; });
    }
    return { ok: true };
  }
  async function marquerVu(b) {
    const e = entree(b.k);
    if (!e) throw new Error('œuvre inconnue');
    const s = b.s || 0, lang = b.lang || 'vo', ep = b.ep, vu = b.vu !== false;
    if (vu) LOCAL.vus[cleVu(e.k, s, lang, ep)] = { c: e.k, s, l: lang, e: ep, t: maintenant() };
    else delete LOCAL.vus[cleVu(e.k, s, lang, ep)];
    ecrireBientot('local');
    if (e.fa && b.fa_saison != null && await FA.moi()) enFond('franime', () => FA.epVu(e.fa, b.fa_saison, ep, lang, vu));
    return { ok: true };
  }
  async function basculerListe(b) {
    const e = entree(b.k);
    if (!e) throw new Error('œuvre inconnue');
    const aj = b.ajouter !== false;
    if (aj) LOCAL.liste[e.k] = { data: { fa: e.fa, slug: e.as }, t: maintenant() };
    else delete LOCAL.liste[e.k];
    ecrireBientot('local');
    if (e.as && AS.identifiants()[0]) {
      const det = CAT.asd.get(e.as) || {}, c = CAT.asc.get(e.as) || {};
      enFond('anime-sama', () => AS.basculerListe('watchlist', det.nom || c.nom || e.t, `/catalogue/${e.as}/`, c.img || '', aj));
    }
    const moi = e.fa ? await FA.moi() : null;
    if (moi) {
      const lang = b.lang === 'vf' ? 'vf' : 'vo';
      if (aj) enFond('franime', () => FA.maListe(e.fa, 1, lang, true));
      else for (const x of faListes(moi)[1]) if (String(x.id) === String(e.fa)) enFond('franime', () => FA.maListe(e.fa, x.saison, x.lang, false));
    }
    return { ok: true };
  }
  async function retirerHisto(b) {
    const e = entree(b.k);
    if (!e) throw new Error('œuvre inconnue');
    delete LOCAL.histo[e.k];
    ecrireBientot('local');
    if (e.as && AS.identifiants()[0]) {
      const h = ((await AS.donnees()) || {}).history || {};
      const urls = (h.url || []).filter(u => slugDe(u) === e.as);
      if (urls.length) enFond('anime-sama', () => AS.retirerHisto(urls));
    }
    const moi = e.fa ? await FA.moi() : null;
    if (moi) for (const x of faListes(moi)[0]) if (String(x.id) === String(e.fa)) enFond('franime', () => FA.retirerReprendre(e.fa, x.saison, x.lang));
    return { ok: true };
  }

  /* ───────────── vues ───────────── */
  function nouveautes() {
    const out = [], vu = new Set();
    for (const c of EXTRAS.as_accueil || []) {
      const e = CAT.parSlug.get(c.slug);
      if (!e) continue;
      const lang = c.lang.startsWith('vf') ? 'vf' : 'vo';
      if (vu.has(e.k + lang)) continue;
      vu.add(e.k + lang);
      out.push({ k: e.k, lang, info: c.info.replace(/Episode/g, 'Épisode'), quand: c.quand,
        t: maintenant() - c.rang * 60e3 - (/hier/i.test(c.quand) ? 86400e3 : 0), de: 'as' });
    }
    const fa = [...CAT.fa.values()].sort((a, b) => Math.max(b.u || 0, b.uvf || 0) - Math.max(a.u || 0, a.uvf || 0)).slice(0, 60);
    for (const r of fa) {
      const e = CAT.parFa.get(r.id);
      if (!e) continue;
      const lang = (r.uvf || 0) > (r.u || 0) ? 'vf' : 'vo';
      if (vu.has(e.k + lang)) continue;
      vu.add(e.k + lang);
      out.push({ k: e.k, lang, info: `S${numero(r.ds) || 1} · Épisode ${lang === 'vf' ? r.nvf : r.nvo}`, quand: '',
        t: Math.max(r.u || 0, r.uvf || 0), de: 'fa' });
    }
    return out.sort((a, b) => b.t - a.t).slice(0, 40);
  }
  // heure de Paris (FrAnime) → instant exact : chaque appareil l'affiche à son heure
  const dimancheDe = (an, mois) => { const d = new Date(Date.UTC(an, mois + 1, 0)); return d.getUTCDate() - d.getUTCDay(); };
  const decalageParis = ms => {
    const an = new Date(ms).getUTCFullYear();
    const debut = Date.UTC(an, 2, dimancheDe(an, 2), 1), fin = Date.UTC(an, 9, dimancheDe(an, 9), 1);
    return ms >= debut && ms < fin ? 120 : 60;
  };
  function planning() {
    const jours = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const out = {};
    jours.forEach(j => { out[j] = []; });
    const off = decalageParis(maintenant());
    const paris = new Date(maintenant() + off * 60e3);
    const lundi = Date.UTC(paris.getUTCFullYear(), paris.getUTCMonth(), paris.getUTCDate() - (paris.getUTCDay() + 6) % 7);
    for (const c of EXTRAS.calendrier || []) {
      const e = CAT.parFa.get(c.id_anime), j = String(c.jour || '').toLowerCase();
      if (!e || !out[j]) continue;
      const h = parseInt(c.heures || 0, 10), m = parseInt(c.minutes || 0, 10);
      const local = lundi + jours.indexOf(j) * 86400e3 + (h * 60 + m) * 60e3;
      const ts = local - decalageParis(local - 60 * 60e3) * 60e3;
      out[j].push({ k: e.k, h: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, ts, ep: c.prochain_ep, s: c.saison, lang: c.lang });
    }
    for (const j of jours) out[j].sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : 0));
    return out;
  }
  async function comptes() {
    const pseudo = AS.identifiants()[0];
    let asOk = false;
    if (pseudo) { try { asOk = await AS.connecte(); } catch (e) { /* rien */ } }
    const moi = await FA.moi();
    return {
      notifs: false, autonome: true,
      as: { pseudo, connecte: asOk, erreur: asOk ? null : AS.erreur, sync: SYNC.as },
      fa: { connecte: !!moi, pseudo: moi ? moi.username || moi.global_name || moi.pseudo || null : null,
        avatar: moi && moi.avatar && moi.userID ? `https://cdn.discordapp.com/avatars/${moi.userID}/${moi.avatar}.png?size=64` : null,
        session: !!META.fa_session, sync: SYNC.fa, possible: !!P.faConnexion },
    };
  }
  async function oeuvre(k) {
    const e = entree(k);
    if (!e) throw new Error('œuvre inconnue');
    const out = {};
    for (const c of ['k', 't', 'a', 'fa', 'as', 'p', 'b', 'aff', 'n', 'y', 'g', 'f', 'st', 'l']) out[c] = e[c] == null ? null : e[c];
    out.sources = {};
    let syn = '';
    if (e.fa && CAT.fa.get(e.fa)) out.aff_hd = CAT.fa.get(e.fa).aff_hd;
    if (e.fa) {
      const d = faDonnees(e.fa) || {};
      syn = d.desc || '';
      out.sources.fa = { id: e.fa, saisons: (d.saisons || []).map(([nom, eps], i) => ({ i, nom, num: /^saison/i.test(nom) ? numero(nom) : null,
        vo: eps.filter(x => x[1].length).length, vf: eps.filter(x => x[2].length).length, nb: eps.length })) };
    }
    if (e.as) {
      try {
        const det = await asDetails(e.as);
        out.sources.as = { slug: e.as, saisons: det.saisons || [] };
        syn = syn || det.synopsis || '';
        if (!out.g || !out.g.length) out.g = genresFr(det.genres);
        out.alt_as = det.alt || [];
        out.infos = det.infos || {};
      } catch (ex) { out.sources.as = { slug: e.as, saisons: [], erreur: String(ex.message || ex) }; }
    }
    out.synopsis = syn;
    out.vus = await vusDe(e);
    out.reprendre = (await reprendre()).find(x => x.k === e.k) || null;
    out.en_liste = (await maListe()).some(x => x.k === e.k);
    return out;
  }
  async function episodes(q) {
    const e = entree(q.k);
    if (!e) throw new Error('œuvre inconnue');
    if (q.src === 'fa') {
      const d = faDonnees(e.fa) || {}, si = parseInt(q.s || 0, 10), lang = q.lang || 'vo';
      const sa = (d.saisons || [])[si];
      if (!sa) throw new Error('Saison introuvable');
      const [nom, eps] = sa, out = [];
      eps.forEach(([t, vo, vf], i) => {
        const lect = lang === 'vo' ? vo : vf;
        if (!lect.length) return;
        const L = lect.map((n, j) => ({ i: j, nom: n.includes('franime') ? 'FRAnime' : capitaliser(n), hote: n, mort: estBloque(n) }));
        L.sort((a, b) => cmp([a.mort, rangHote(a.hote)], [b.mort, rangHote(b.hote)]));
        out.push({ i, nom: t, num: numero(t) != null ? numero(t) : i + 1, lecteurs: L });
      });
      const langs = [['vo', eps.some(x => x[1].length)], ['vf', eps.some(x => x[2].length)]].filter(x => x[1]).map(x => x[0]);
      return { langs, eps: out, saison: nom };
    }
    const d = await AS.episodes(e.as, q.chemin, q.lang || 'vostfr');
    for (const ep of d.eps || []) {
      for (const l of ep.lecteurs) l.mort = l.mort || estBloque(l.hote, l.nom);
      ep.lecteurs.sort((a, b) => cmp([a.mort, rangHote(a.nom), a.pub || 0], [b.mort, rangHote(b.nom), b.pub || 0]));
    }
    return d;
  }
  async function lecteur(q) {
    const e = entree(q.k);
    if (!e) throw new Error('œuvre inconnue');
    let url = q.src === 'fa'
      ? await FA.lecteur(e.fa, parseInt(q.s, 10), parseInt(q.e, 10), q.lang || 'vo', parseInt(q.l, 10))
      : await AS.lien(e.as, q.chemin, q.lang || 'vostfr', q.id);
    url = url.replace(/^http:\/\//, 'https://');
    const hote = hoteDe(url), code = await sonder(url);
    if ([0, 403, 404, 410, 451].includes(code)) {
      throw new Error(code === 403 || code === 451 ? `${hote} bloque ta connexion` : code ? `Vidéo supprimée chez ${hote}` : `${hote} ne répond pas`);
    }
    return { url, hote };
  }
  async function accueil() {
    rafraichir();          // en fond, si c'est l'heure
    return { reprendre: await reprendre(), liste: await maListe(), nouveautes: nouveautes(),
      top: (EXTRAS.top || []).filter(i => CAT.parFa.has(i)).map(i => CAT.parFa.get(i).k), planning: planning(), comptes: await comptes(), cat_t: CAT.t };
  }
  async function enregistrerAs(b) {
    const pseudo = String(b.pseudo || '').trim(), mdp = b.mot_de_passe || '';
    if (!pseudo || !mdp) throw new Error('pseudo et mot de passe requis');
    P.secretEcrire('kizuna-as', JSON.stringify({ pseudo, mdp }));
    delete META.as_refus;
    setMeta('as_bloque_jusqua', 0);
    AS.jar.vider();
    AS._d = [0, null];
    const ok = await AS.connexion();
    return { ok, erreur: ok ? null : AS.erreur };
  }
  async function connexionFa() {
    if (!P.faConnexion) throw new Error('Connexion FrAnime indisponible ici');
    const info = await P.faConnexion() || {};
    setMeta('fa_session', true);
    const moi = await FA.moi(true);
    if (!moi) setMeta('fa_session', false);
    return { ok: !!moi, erreur: moi ? null : info.erreur || 'FrAnime ne te reconnaît pas' };
  }

  /* ───────────── routes (mêmes adresses que le serveur du PC) ───────────── */
  const GET = {
    '/api/catalogue': () => {
      if (CAT.aReconstruire && !PREP.enCours) construire();
      if (!CAT.entrees.length) {
        rafraichir();
        throw new Error(PREP.err ? 'Catalogue indisponible : ' + PREP.err : 'Premier lancement : ' + PREP.msg + '…');
      }
      return { v: 1, t: CAT.t, entrees: CAT.entrees };
    },
    '/api/accueil': accueil,
    '/api/oeuvre': q => oeuvre(q.k),
    '/api/episodes': episodes,
    '/api/lecteur': lecteur,
    '/api/comptes': comptes,
    '/api/ping': () => ({ ok: true, t: maintenant(), autonome: true }),
  };
  const POST = {
    '/api/regarde': regarde,
    '/api/vu': marquerVu,
    '/api/liste': basculerListe,
    '/api/histo/retirer': retirerHisto,
    '/api/comptes/as': enregistrerAs,
    '/api/comptes/fa/ouvrir': connexionFa,
    '/api/config': () => ({ ok: true }),
    '/api/prefs': b => { ecrire('prefs', b || {}); return { ok: true }; },
    '/api/maj': () => { rafraichir(true); return { ok: true }; },
  };
  async function route(chemin, corps) {
    const i = chemin.indexOf('?'), p = i === -1 ? chemin : chemin.slice(0, i);
    if (corps !== undefined && corps !== null) {
      const fn = POST[p];
      if (!fn) throw new Error('introuvable');
      return fn(corps);
    }
    const fn = GET[p];
    if (!fn) throw new Error('introuvable');
    const q = {};
    if (i !== -1) for (const kv of chemin.slice(i + 1).split('&')) {
      if (!kv) continue;
      const j = kv.indexOf('='), k = j === -1 ? kv : kv.slice(0, j);
      q[decodeURIComponent(k)] = j === -1 ? '' : decodeURIComponent(kv.slice(j + 1));
    }
    return fn(q);
  }

  function demarrer(o = {}) {
    META = lire('meta', {}) || {};
    LOCAL = Object.assign({ histo: {}, vus: {}, liste: {}, liens: {} }, lire('local', {}) || {});
    ASD = lire('as-det', {}) || {};
    EXTRAS = Object.assign({ as_accueil: [], calendrier: [], top: [], t: {} }, lire('extras', {}) || {});
    AS.jar = Jar('kizuna-as-jar');
    LIENS_PC = lire('liens-pc', {}) || {};
    const far = lire('fa-resume', null), asc = lire('as-cat', null);
    if (far) CAT.fa = new Map(far.map(r => [r.id, r]));
    if (asc) CAT.asc = new Map(asc.map(c => [c.slug, c]));
    CAT.asd = new Map(Object.keys(ASD).map(s => [s, ASD[s].d]));
    if (CAT.fa.size) construire();
    if (!o.differer) rafraichir();
    return { pret: CAT.entrees.length > 0 };
  }

  return { demarrer, route, rafraichir, finir, _interne: { norm, numero, unescape, b64, construire, CAT, planning, FA, AS } };
}
