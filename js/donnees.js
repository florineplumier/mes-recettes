// Les données et les photos, gardées sur l’appareil.
'use strict';

/* ---------- Données ---------- */
const lireLocal = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch {
    return d;
  }
};
let D = M.fusion(lireLocal('recettes', null), null);
let cfg = lireLocal('connexion', null);
let pref = { portions: 2, ...lireLocal('preferences', {}) };
let idees = [];
let revision = 0;

const vivants = c => D[c].filter(e => !e.supprime);
const trouver = (c, id) => D[c].find(e => e.id === id && !e.supprime);
function garder() {
  try {
    localStorage.setItem('recettes', JSON.stringify(D));
  } catch {
    annonce('Mémoire du navigateur pleine : modification non gardée.');
  }
}
function ecrire(c, objet) {
  const o = { ...objet, maj: Date.now() };
  D[c] = D[c].filter(e => e.id !== o.id).concat(o);
  revision++;
  garder();
  planifierSync();
  return o;
}
const effacer = (c, id) => ecrire(c, { id, supprime: true });

/* ---------- Photos : gardées dans le navigateur (IndexedDB), copiées sur GitHub ---------- */
let base;
function idb(mode, action) {
  base ??= new Promise((ok, ko) => {
    const r = indexedDB.open('photos', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('photos');
      r.result.createObjectStore('attente');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return base.then(
    b =>
      new Promise((ok, ko) => {
        const t = b.transaction(['photos', 'attente'], mode);
        const r = action(t);
        t.oncomplete = () => ok(r && r.result);
        t.onerror = t.onabort = () => ko(t.error);
      })
  );
}
const adresses = new Map();
async function photo(chemin) {
  if (/^https:/.test(chemin)) return chemin;
  if (!adresses.has(chemin))
    adresses.set(
      chemin,
      (async () => {
        let b = await idb('readonly', t => t.objectStore('photos').get(chemin)).catch(() => null);
        if (!b) {
          let r;
          if (cfg) r = await gh(chemin, { headers: { Accept: 'application/vnd.github.raw+json' } });
          else if (LOCAL) r = await fetch('../donnees/' + chemin);
          if (!r || !r.ok) throw new Error('photo absente');
          b = new Blob([await r.arrayBuffer()], { type: 'image/jpeg' });
          idb('readwrite', t => t.objectStore('photos').put(b, chemin)).catch(() => {});
        }
        return URL.createObjectURL(b);
      })()
    );
  try {
    return await adresses.get(chemin);
  } catch {
    adresses.delete(chemin);
    return '';
  }
}
const imgHtml = r =>
  r.photo
    ? `<img class="photo" alt="" data-photo="${esc(r.photo)}" data-lettre="${esc(r.titre[0])}">`
    : `<span class="photo" aria-hidden="true">${esc(r.titre[0])}</span>`;
function lettre(img) {
  const s = document.createElement('span');
  s.className = 'photo';
  s.setAttribute('aria-hidden', 'true');
  s.textContent = img.dataset.lettre;
  img.replaceWith(s);
}
const veille = new IntersectionObserver(
  l =>
    l.forEach(e => {
      if (e.isIntersecting) {
        veille.unobserve(e.target);
        charger(e.target);
      }
    }),
  { rootMargin: '300px' }
);
async function charger(img) {
  const u = await photo(img.dataset.photo);
  if (!u) return lettre(img);
  img.onerror = () => lettre(img);
  img.src = u;
}
function peindre(el, html) {
  el.innerHTML = fr(html);
  el.querySelectorAll('img[data-photo]').forEach(i =>
    i.getBoundingClientRect().top < innerHeight + 300 ? charger(i) : veille.observe(i)
  );
}
async function reduire(fichier) {
  const u = URL.createObjectURL(fichier);
  try {
    const i = new Image();
    i.src = u;
    await i.decode();
    const f = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas');
    c.width = i.naturalWidth * f;
    c.height = i.naturalHeight * f;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(i, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.8));
  } finally {
    URL.revokeObjectURL(u);
  }
}
