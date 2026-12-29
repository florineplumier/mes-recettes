// L’onglet Semaine, du vendredi au jeudi, et la feuille « repas ».
'use strict';

/* Semaine : chaque repas = { id, semaine: vendredi, jour ou '' (à placer), recette ou texte, portions, congele, note } */
const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const debut = () => M.ajouterJours(M.debutSemaine(aujourdhui()), 7 * F.decal);
const dire = (iso, opt) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-BE', opt);
const nomJour = iso => {
  if (!iso) return 'À placer';
  const t = dire(iso, { weekday: 'long', day: 'numeric' });
  return t[0].toUpperCase() + t.slice(1);
};
const repasDe = (sem = debut()) =>
  vivants('semaine')
    .filter(x => x.semaine === sem)
    .sort((a, b) =>
      (a.jour || '9') < (b.jour || '9') ? -1 : (a.jour || '9') > (b.jour || '9') ? 1 : a.cree - b.cree
    );
const titreRepas = x => (x.recette ? trouver('recettes', x.recette)?.titre || 'Recette supprimée' : x.texte);
function navSemaine() {
  const d = debut(),
    f = M.ajouterJours(d, 6),
    memeMois = d.slice(0, 7) === f.slice(0, 7);
  const nom = { '-1': 'Semaine passée', 0: 'Cette semaine', 1: 'Semaine prochaine' }[F.decal];
  return `<div class="nav-semaine"><button class="rond" data-a="decaler" data-v="-1" aria-label="Semaine précédente">${ico('gauche')}</button><p aria-live="polite"><b>${nom || 'Semaine'}</b>du ${dire(d, memeMois ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${dire(f, { day: 'numeric', month: 'long' })}</p><button class="rond" data-a="decaler" data-v="1" aria-label="Semaine suivante">${ico('droite')}</button></div>`;
}
function vueSemaine(el) {
  const l = repasDe(),
    jours = [...Array(7).keys()].map(n => M.ajouterJours(debut(), n)),
    auj = aujourdhui();
  if (l.some(x => !x.jour)) jours.push('');
  const carte = x => {
    const r = x.recette && trouver('recettes', x.recette);
    return `<li class="repas"><button class="nom" data-a="${r ? 'ouvrir' : 'repas'}" data-id="${esc(r ? r.id : x.id)}" data-p="${esc(x.id)}">${r ? imgHtml(r) : ''}<span>${esc(titreRepas(x))}${x.note ? `<small>${esc(x.note)}</small>` : ''}</span></button>
    <button class="rond" data-a="repas" data-id="${esc(x.id)}" aria-label="Modifier : ${esc(titreRepas(x))}">${ico('crayon')}</button>
    <label class="congelo"><input type="checkbox" data-g="${esc(x.id)}" ${x.congele ? 'checked' : ''}>Je l’ai au congélo</label>
    <button class="rond" data-a="oter-repas" data-id="${esc(x.id)}" aria-label="Supprimer : ${esc(titreRepas(x))}">${ico('croix')}</button></li>`;
  };
  peindre(
    el,
    `<div class="etroit">${navSemaine()}${jours
      .map(
        j =>
          `<section class="jour ${j === auj ? 'auj' : ''}"><div class="entete"><h3>${nomJour(j)}${j === auj ? '<em>Aujourd’hui</em>' : ''}</h3>${j ? `<button class="btn petit" data-a="ajouter-repas" data-v="${j}" aria-label="Ajouter un repas ${nomJour(j)}">${ico('plus')}Ajouter</button>` : ''}</div><ul>${
            l
              .filter(x => (x.jour || '') === j)
              .map(carte)
              .join('') || '<li class="discret">Rien de prévu</li>'
          }</ul></section>`
      )
      .join('')}
  ${l.length ? '<div class="actions"><a class="btn plein" href="#courses">Voir les courses de cette semaine</a></div>' : ''}</div>`
  );
}

const menuActuel = () =>
  repasDe()
    .filter(x => x.recette && !x.congele)
    .map(x => ({ repas: x, recette: trouver('recettes', x.recette), portions: x.portions || 1 }))
    .filter(m => m.recette);

/* ---------- Feuille « repas » : choisir un jour, choisir un plat, modifier un repas ---------- */
const feuille = $('#choix');
let choix = null; // { recette, portions } | { jour, remplace } | { repas }
const nouveauRepas = o =>
  ecrire('semaine', {
    id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    semaine: debut(),
    jour: '',
    recette: null,
    texte: '',
    portions: null,
    congele: false,
    note: '',
    cree: Date.now(),
    ...o
  });
function ouvrirChoix(o) {
  choix = o;
  dessinerChoix();
  if (!feuille.open) feuille.showModal();
  feuille.scrollTop = 0;
}
const listeJours = (action, actuel) =>
  `${navSemaine()}<ul class="jours">${[...Array(7).keys()]
    .map(n => M.ajouterJours(debut(), n))
    .concat('')
    .map(j => {
      const deja = repasDe()
        .filter(x => (x.jour || '') === j && x.id !== choix.repas)
        .map(titreRepas);
      return `<li><button data-a="${action}" data-v="${j}" aria-pressed="${actuel === debut() + j}"><b>${j ? nomJour(j) : 'Sans jour précis'}</b><small>${esc(deja.join(', '))}</small></button></li>`;
    })
    .join('')}</ul>`;
function dessinerChoix() {
  const barre = t =>
    `<div class="barre"><button class="rond" data-a="fermer-choix" aria-label="Fermer">${ico('croix')}</button><h2>${t}</h2><span class="rond vide-rond"></span></div>`;
  if (choix.recette)
    return peindre(
      feuille,
      `${barre('Quel jour ?')}<div class="corps"><p class="discret">${esc(trouver('recettes', choix.recette).titre)}</p>${listeJours('placer')}</div>`
    );
  if (choix.repas) {
    const x = trouver('semaine', choix.repas),
      r = x.recette && trouver('recettes', x.recette);
    return peindre(
      feuille,
      `${barre('Modifier le repas')}<div class="corps">
    ${x.recette ? `<h3>${esc(titreRepas(x))}</h3>` : `<label class="champ">Plat<input class="saisie" data-r="texte" maxlength="200" value="${esc(x.texte)}"></label>`}
    <div class="actions haut-serre"><button class="btn" data-a="changer-plat">${x.recette ? 'Changer de plat' : 'Choisir une recette'}</button></div>
    <label class="congelo"><input type="checkbox" data-g="${esc(x.id)}" ${x.congele ? 'checked' : ''}>Je l’ai au congélo, pas besoin des ingrédients</label>
    ${r ? `<div class="entete"><h3>Portions</h3>${compteur(r, x.portions || 1, 'portions-repas', x.id)}</div>` : ''}
    <label class="champ">Note<textarea class="saisie courte" data-r="note" maxlength="500" placeholder="Sortir du congélo le matin, inviter maman...">${esc(x.note)}</textarea></label>
    <h3>Jour</h3>${listeJours('deplacer', x.semaine + (x.jour || ''))}
    <div class="actions"><button class="btn danger" data-a="retirer-repas">Retirer de la semaine</button><button class="btn plein" data-a="fermer-choix">Terminé</button></div></div>`
    );
  }
  peindre(
    feuille,
    `${barre(choix.remplace ? 'Changer de plat' : nomJour(choix.jour))}<form class="corps" data-f="plat"><div class="cherche">${ico('loupe')}<input id="plat" name="texte" placeholder="Cherche une recette ou écris un plat" aria-label="Cherche une recette ou écris un plat" autocomplete="off" enterkeyhint="done"></div><ul class="plats" id="plats"></ul></form>`
  );
  majPlats();
}
function majPlats() {
  const t = $('#plat').value.trim(),
    mots = M.sansAccent(t).split(/\s+/).filter(Boolean);
  const l = vivants('recettes')
    .filter(r => {
      const n = M.sansAccent([r.titre, ...r.ingredients].join(' '));
      return mots.every(m => n.includes(m));
    })
    .map(r => [mots.every(m => M.sansAccent(r.titre).includes(m)) ? 0 : 1, r.favori ? 0 : 1, r])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2].titre.localeCompare(b[2].titre, 'fr'))
    .slice(0, 40)
    .map(x => x[2]);
  peindre(
    $('#plats'),
    (t
      ? `<li><button class="ecrire">${ico('crayon')}<span>Noter « ${esc(t)} »<small>Texte libre, sans recette</small></span></button></li>`
      : '') +
      l
        .map(
          r =>
            `<li><button type="button" data-a="prendre" data-id="${esc(r.id)}">${imgHtml(r)}<span>${esc(r.titre)}<small>${sousTitre(r)}</small></span></button></li>`
        )
        .join('')
  );
}
function poserPlat(o) {
  if (choix.remplace) {
    const x = trouver('semaine', choix.remplace);
    ecrire('semaine', { ...x, congele: false, ...o });
    ouvrirChoix({ repas: x.id });
  } else {
    nouveauRepas({ jour: choix.jour, semaine: M.debutSemaine(choix.jour), ...o });
    feuille.close();
    annonce('Ajouté : ' + nomJour(choix.jour).toLowerCase());
  }
}
feuille.addEventListener('close', () => {
  choix = null;
  if (ouverte) {
    const y = dlg.scrollTop;
    dessinerFiche();
    dlg.scrollTop = y;
  }
  rafraichir();
});
