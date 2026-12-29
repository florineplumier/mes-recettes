// Ajouter ou modifier une recette, réglages.
'use strict';

/* ---------- Formulaires ---------- */
let edition = null;
function ouvrirFormulaire(r) {
  edition = r || null;
  const v = r || { categorie: 'plat', portions: pref.portions, etiquettes: [], ingredients: [], etapes: [] };
  peindre(
    formu,
    `<div class="barre"><button class="rond" data-a="fermer-form" aria-label="Fermer sans enregistrer">${ico('croix')}</button><h2>${r ? 'Modifier' : 'Nouvelle recette'}</h2><button class="btn plein petit" form="f-recette">Enregistrer</button></div>
  <form class="corps" id="f-recette" data-f="recette">
  <label class="champ">Nom de la recette<input name="titre" required maxlength="150" value="${esc(v.titre)}"></label>
  <div class="duo"><label class="champ">Type<select name="categorie">${Object.entries(CATS)
    .map(([k, t]) => `<option value="${k}" ${v.categorie === k ? 'selected' : ''}>${t}</option>`)
    .join('')}</select></label>
  <label class="champ">Personnes<input name="portions" type="number" inputmode="numeric" min="1" max="50" value="${v.portions || ''}"></label></div>
  <label class="champ">Ingrédients<small>Un par ligne, quantité d’abord. Exemple : 250 g de bœuf haché. « Sauce : » seul sur une ligne crée un intertitre</small><textarea name="ingredients">${esc(v.ingredients.join('\n'))}</textarea></label>
  <label class="champ">Préparation<small>Une étape par ligne</small><textarea name="etapes">${esc((v.etapes || []).join('\n'))}</textarea></label>
  <label class="champ">Photo<small>${v.photo ? 'Choisis un fichier pour remplacer la photo actuelle' : 'Facultatif'}</small><input type="file" name="photo" accept="image/*"></label>
  <label class="champ">Temps total en minutes<input name="temps" type="number" inputmode="numeric" min="1" max="2000" value="${v.temps || ''}"></label>
  <div class="champ" role="group" aria-label="Filtres"><div class="puces">${FILTRES.map(t => puce('bascule', t, t, (v.etiquettes || []).includes(t), 'second')).join('')}</div></div>
  <label class="champ">Lien vers l’original<input name="lien" type="url" placeholder="https://" value="${esc(v.lien)}"></label>
  <label class="champ">Notes<textarea name="notes">${esc(v.notes)}</textarea></label>
  ${r ? `<div class="actions"><button type="button" class="btn danger" data-a="supprimer">Supprimer la recette</button></div>` : ''}</form>`
  );
  formu.showModal();
  formu.scrollTop = 0;
}
async function enregistrerRecette(form) {
  const f = new FormData(form),
    lignes = k =>
      f
        .get(k)
        .split('\n')
        .map(s => s.trim().replace(/^[-•*]\s*/, ''))
        .filter(Boolean);
  const titre = f.get('titre').trim();
  if (!titre) return;
  const id =
    edition?.id ||
    M.sansAccent(titre)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) +
      '-' +
      Date.now().toString(36);
  const tags = [...form.querySelectorAll('[data-a=bascule][aria-pressed=true]')].map(b => b.dataset.v);
  // Un enregistrement repart de la version actuelle, pas de celle affichée à l'ouverture
  const r = {
    ...(trouver('recettes', id) || {}),
    id,
    titre,
    categorie: f.get('categorie'),
    portions: +f.get('portions') || null,
    temps: +f.get('temps') || null,
    ingredients: lignes('ingredients'),
    etapes: lignes('etapes'),
    notes: f.get('notes').trim(),
    lien: lienSur(f.get('lien').trim()),
    etiquettes: [...(edition?.etiquettes || []).filter(e => !FILTRES.includes(e)), ...tags]
  };
  delete r.incomplete;
  const fichier = f.get('photo');
  if (fichier?.size) {
    try {
      const b = await reduire(fichier),
        chemin = `photos/${id}-${Date.now().toString(36)}.jpg`;
      await idb('readwrite', t => {
        t.objectStore('photos').put(b, chemin);
        t.objectStore('attente').put(1, chemin);
      });
      r.photo = chemin;
      delete r.photoCredit;
      delete r.photoLien;
    } catch {
      annonce('Photo illisible : essaie en JPEG ou en PNG.');
      return;
    }
  }
  const neuf = ecrire('recettes', r);
  formu.close();
  annonce(edition ? 'Modifications enregistrées' : 'Recette ajoutée');
  if (ouverte) {
    ouverte.r = neuf;
    dessinerFiche();
  }
  rafraichir();
}
// Sur moncompte.github.io, le compte se lit dans l'adresse : il ne reste que la clé à coller.
// Les champs imitent une page de connexion pour que le téléphone propose de retenir la clé.
const DEPOT = 'mes-recettes-donnees';
const compteGitHub = () => (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '');
const formulaireConnexion = () => `<form data-f="connexion">
  <label class="champ">Compte GitHub<input name="compte" value="${esc(compteGitHub())}" required pattern="[\\w\\-]+" autocomplete="username" autocapitalize="off" spellcheck="false"></label>
  <label class="champ">Ta clé<small>La même sur tous tes appareils</small><input name="jeton" type="password" required autocomplete="current-password"></label>
  <button class="btn plein">Ouvrir mes recettes</button></form>`;
function ouvrirReglages() {
  peindre(
    formu,
    `<div class="barre"><button class="rond" data-a="fermer-form" aria-label="Fermer">${ico('croix')}</button><h2>Réglages</h2><span class="rond" hidden></span></div><div class="corps">
  <div class="entete"><h3>Portions habituelles</h3><span class="compteur"><button data-a="pref-portions" data-v="-1" aria-label="Moins">${ico('moins')}</button><span>${pref.portions} pers.</span><button data-a="pref-portions" data-v="1" aria-label="Plus">${ico('plus')}</button></span></div>
  <h3>Mes appareils</h3>${
    cfg
      ? `<p class="note ${erreurSync ? 'alerte' : ''}">${erreurSync ? esc(erreurSync) : `Connecté à ${esc(cfg.depot)}. Tes appareils partagent les mêmes recettes.`}</p>
  <div class="actions"><button class="btn plein" data-a="sync">Synchroniser maintenant</button><button class="btn" data-a="copier-cle">Copier ma clé</button></div><p class="discret">Colle cette clé sur un nouvel appareil pour y retrouver ton carnet. Elle donne accès à tes recettes : garde-la pour toi.</p><div class="actions"><button class="btn danger" data-a="deconnecter">Déconnecter cet appareil</button></div>`
      : formulaireConnexion()
  }
  <h3>Sauvegarde</h3><p class="discret">Un fichier avec toutes tes recettes, sans les photos.</p><div class="actions"><button class="btn" data-a="exporter">Télécharger</button><label class="btn">Importer<input type="file" id="importer" accept=".json,application/json" hidden></label></div></div>`
  );
  if (!formu.open) formu.showModal();
}
async function connecter(compte, jeton) {
  cfg = { depot: `${compte.trim()}/${DEPOT}`, jeton: jeton.trim() };
  annonce('Connexion en cours...');
  if (await sync()) {
    localStorage.setItem('connexion', JSON.stringify(cfg));
    adresses.clear();
    formu.close();
    annonce('Connecté');
    rafraichir();
  } else {
    const e = erreurSync;
    cfg = null;
    signaler('');
    annonce(e || 'Connexion impossible, réessaie.');
  }
}
