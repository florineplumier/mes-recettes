// La fiche d’une recette.
'use strict';

/* ---------- Fiche ---------- */
const dlg = $('#fiche'),
  formu = $('#formulaire');
let ouverte = null,
  ecran = null;
let repasOuvert = null; // repas d'où l'on ouvre la fiche : ses portions suivent
function ouvrirFiche(r, idee) {
  const x = repasOuvert && trouver('semaine', repasOuvert);
  repasOuvert = null;
  ouverte = {
    r,
    idee,
    repas: x?.recette === r.id ? x.id : null,
    portions: (x?.recette === r.id && x.portions) || portionsDefaut(r),
    faits: new Set()
  };
  dessinerFiche();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  navigator.wakeLock
    ?.request('screen')
    .then(v => {
      if (dlg.open) ecran = v;
      else v.release();
    })
    .catch(() => {}); // l'écran reste allumé en cuisine
}
function ingredientsHtml() {
  const { r, portions, faits } = ouverte,
    f = portions / (r.portions || 1);
  return r.ingredients
    .map((t, k) => {
      const i = M.lire(t);
      if (i.titre) return `<li class="partie"><h4>${esc(i.n)}</h4></li>`;
      return `<li><label><input type="checkbox" data-i="${k}" ${faits.has('i' + k) ? 'checked' : ''}><span>${esc(i.n[0]?.toUpperCase() + i.n.slice(1))}</span><span class="q">${i.q == null ? '' : esc(M.quantite(i.q * f, i.u))}</span></label></li>`;
    })
    .join('');
}
function dessinerFiche() {
  const { r, idee, portions, faits } = ouverte,
    n = r.nutrition,
    lien = lienSur(r.lien);
  peindre(
    dlg,
    `<div class="barre"><button class="rond" data-a="fermer" aria-label="Fermer">${ico('croix')}</button><span class="pousse"></span>${idee ? '' : `<button class="btn petit" data-a="modifier">Modifier</button><button class="rond fav" data-a="favori" data-id="${esc(r.id)}" aria-pressed="${!!r.favori}" aria-label="Favori">${ico('coeur')}</button>`}</div>
  <div class="corps">${r.photo ? imgHtml(r) : ''}<h2>${esc(r.titre)}</h2>
  <div class="infos"><span>${CATS[r.categorie]}</span>${r.temps ? `<span>${duree(r.temps)}</span>` : ''}${(r.etiquettes || []).map(e => `<span>${esc(e)}</span>`).join('')}${r.incomplete ? '<span class="alerte">À compléter</span>' : ''}</div>
  ${r.conservation ? `<p class="discret">Conservation : ${esc(r.conservation)}</p>` : ''}
  ${r.notes ? `<p class="note ${r.incomplete ? 'alerte' : ''}">${esc(r.notes)}</p>` : ''}
  <div class="entete"><h3>Ingrédients</h3>${compteur(r, portions, 'portions-fiche')}</div><ul class="coche" id="ingredients">${ingredientsHtml()}</ul>
  <h3>Préparation</h3>${r.etapes?.length ? `<ol class="etapes">${r.etapes.map((e, k) => `<li><button data-a="etape" data-v="${k}" aria-pressed="${faits.has('e' + k)}"><span>${esc(e)}</span></button></li>`).join('')}</ol>` : `<p class="discret">${lien ? 'La marche à suivre se lit sur le site de l’auteur.' : 'Pas encore de marche à suivre.'}</p>`}
  ${lien && !r.etapes?.length ? `<div class="actions"><a class="btn plein" href="${esc(lien)}" target="_blank" rel="noopener noreferrer">Voir la marche à suivre</a></div>` : ''}
  ${n ? `<h3>Valeurs par personne</h3><div class="infos"><span>${n.calories} kcal</span><span>${n.proteines} g de protéines</span>${n.lipides ? `<span>${n.lipides} g de lipides</span>` : ''}${n.glucides ? `<span>${n.glucides} g de glucides</span>` : ''}</div>` : ''}
  ${r.source || lien ? `<p class="discret">Source : ${lien ? `<a href="${esc(lien)}" target="_blank" rel="noopener noreferrer">${esc(r.source || lien)}</a>` : esc(r.source)}</p>` : ''}
  ${r.photoCredit ? `<p class="discret">Photo d’illustration : ${lienSur(r.photoLien) ? `<a href="${esc(r.photoLien)}" target="_blank" rel="noopener noreferrer">${esc(r.photoCredit)}</a>` : esc(r.photoCredit)}</p>` : ''}
  ${
    !idee && repasDe().some(x => x.recette === r.id)
      ? `<p class="discret">Déjà prévu : ${repasDe()
          .filter(x => x.recette === r.id)
          .map(x => nomJour(x.jour).toLowerCase())
          .join(', ')}</p>`
      : ''
  }
  <div class="actions">${idee ? `<button class="btn plein" data-a="adopter" data-id="${esc(r.id)}">Ajouter à mes recettes</button><button class="btn" data-a="refuser" data-id="${esc(r.id)}">Pas pour moi</button>` : `<button class="btn plein" data-a="planifier" data-id="${esc(r.id)}">Ajouter à ma semaine</button>`}</div></div>`
  );
}
dlg.addEventListener('close', () => {
  ecran?.release();
  ecran = null;
  ouverte = null;
  if (location.hash.startsWith('#r/')) history.replaceState(null, '', '#' + vue);
  rafraichir();
});
