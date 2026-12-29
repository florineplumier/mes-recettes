// Synchronisation avec le dépôt GitHub privé.
'use strict';

/* ---------- Synchronisation avec le dépôt GitHub privé ---------- */
const versB64 = octets => {
  let s = '';
  for (let i = 0; i < octets.length; i += 32768) s += String.fromCharCode(...octets.subarray(i, i + 32768));
  return btoa(s);
};
const deB64 = s =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
function gh(chemin, opt = {}) {
  return fetch(`https://api.github.com/repos/${cfg.depot}/contents/${chemin}`, {
    cache: 'no-store',
    ...opt,
    headers: { Authorization: `Bearer ${cfg.jeton}`, Accept: 'application/vnd.github+json', ...opt.headers }
  });
}
const texteDonnees = d => JSON.stringify(d, null, 1);
let syncEnCours = false,
  syncTimer,
  erreurSync = '';
function planifierSync() {
  if (!cfg) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(sync, 1500);
}
function signaler(e) {
  erreurSync = e;
  $('#etat').hidden = !e;
}
async function sync() {
  if (!cfg) return false;
  if (syncEnCours) {
    planifierSync();
    return false;
  }
  syncEnCours = true;
  const depart = revision;
  try {
    for (const chemin of await idb('readonly', t => t.objectStore('attente').getAllKeys())) {
      const b = await idb('readonly', t => t.objectStore('photos').get(chemin));
      if (b) {
        const r = await gh(chemin, {
          method: 'PUT',
          body: JSON.stringify({ message: 'Photo', content: versB64(new Uint8Array(await b.arrayBuffer())) })
        });
        if (!r.ok && r.status !== 422) throw new Error(raison(r.status)); // 422 : déjà envoyée
      }
      await idb('readwrite', t => t.objectStore('attente').delete(chemin));
    }
    for (let essai = 0; ; essai++) {
      const r = await gh(FICHIER);
      if (!r.ok && r.status !== 404) throw new Error(raison(r.status));
      if (r.status === 404 && !(await depotVisible())) throw new Error(raison(404));
      let distant = null,
        sha;
      if (r.ok) {
        const j = await r.json();
        sha = j.sha;
        // Au-delà de 1 Mo, GitHub ne met plus le contenu dans la réponse : on le redemande brut
        distant = JSON.parse(
          j.content
            ? deB64(j.content)
            : await (await gh(FICHIER, { headers: { Accept: 'application/vnd.github.raw+json' } })).text()
        );
      }
      const avant = texteDonnees(D);
      D = M.fusion(D, distant);
      garder();
      if (texteDonnees(D) !== avant) rafraichir();
      const envoi = texteDonnees(D);
      if (distant && texteDonnees(M.fusion(distant, null)) === envoi) break;
      const p = await gh(FICHIER, {
        method: 'PUT',
        body: JSON.stringify({
          message: 'Mise à jour des recettes',
          content: versB64(new TextEncoder().encode(envoi)),
          sha
        })
      });
      if (p.ok) break;
      if (![409, 422].includes(p.status) || essai > 3) throw new Error(raison(p.status)); // 409 : l'autre appareil vient d'écrire, on refusionne
    }
    signaler('');
    return true;
  } catch (e) {
    signaler(
      e instanceof TypeError
        ? 'Pas de réseau. Tes changements sont gardés ici et partiront dès que possible.'
        : e.message
    );
    return false;
  } finally {
    syncEnCours = false;
    if (revision !== depart) planifierSync();
  }
}
async function depotVisible() {
  const r = await fetch(`https://api.github.com/repos/${cfg.depot}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${cfg.jeton}` }
  });
  return r.ok;
}
const raison = s =>
  s === 401
    ? 'Clé refusée : elle est erronée ou expirée. Crées-en une nouvelle sur GitHub.'
    : s === 403
      ? 'Accès refusé : la clé doit avoir le droit « Contents : Read and write ».'
      : s === 404
        ? 'Recettes introuvables : vérifie le compte et que la clé donne accès à mes-recettes-donnees.'
        : `GitHub a répondu une erreur (${s}).`;
