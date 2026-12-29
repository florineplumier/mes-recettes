// Les onglets Recettes, Idées et Courses.
'use strict';

/* ---------- Vues ---------- */
const F = { texte: '', cat: '', favori: false, tag: '', ideeCat: '', nbIdees: 24, decal: 0 };
let vue = 'recettes';
const TITRES = { recettes: 'Mes recettes', semaine: 'Ma semaine', courses: 'Courses', idees: 'Idées' };

function filtrees() {
  const mots = M.sansAccent(F.texte).split(/\s+/).filter(Boolean);
  return vivants('recettes')
    .filter(
      r =>
        (!F.cat || r.categorie === F.cat) &&
        (!F.favori || r.favori) &&
        (!F.tag || (r.etiquettes || []).includes(F.tag)) &&
        (!mots.length ||
          (t => mots.every(m => t.includes(m)))(
            M.sansAccent([r.titre, ...r.ingredients, ...(r.etiquettes || [])].join(' '))
          ))
    )
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
}
const puce = (a, v, t, actif, cl = '') =>
  `<button class="puce ${cl}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!actif}">${t}</button>`;
const boutonFav = r =>
  `<button class="${'sur fav'}" data-a="favori" data-id="${esc(r.id)}" aria-pressed="${!!r.favori}" aria-label="Favori : ${esc(r.titre)}">${ico('coeur')}</button>`;
const boutonListe = r => {
  const on = repasDe().some(x => x.recette === r.id);
  return `<button class="sur liste" data-a="planifier" data-id="${esc(r.id)}" aria-pressed="${on}" aria-label="Ajouter à la semaine : ${esc(r.titre)}">${ico(on ? 'ok' : 'plus')}</button>`;
};
const sousTitre = r =>
  [CATS[r.categorie], r.temps && duree(r.temps), r.incomplete && 'à compléter'].filter(Boolean).join(' · ');

function vueRecettes(el) {
  if (!vivants('recettes').length) return peindre(el, accueil());
  peindre(
    el,
    `<div class="cherche">${ico('loupe')}<input id="q" type="search" placeholder="Un plat, un ingrédient..." aria-label="Rechercher une recette" value="${esc(F.texte)}" autocomplete="off"></div>
  <div class="puces" id="puces"></div><div id="resultats"></div>`
  );
  majResultats();
}
function majResultats() {
  const p = $('#puces'),
    x = p.scrollLeft;
  peindre(
    p,
    puce('favoris', '', ico('coeur') + 'Favoris', F.favori) +
      Object.entries(CATS)
        .map(([k, v]) => puce('cat', k, v + 's', F.cat === k))
        .join('') +
      FILTRES.map(t => puce('tag', t, t, F.tag === t, 'second')).join('')
  );
  p.scrollLeft = x;
  const l = filtrees();
  peindre(
    $('#resultats'),
    `<div class="ligne"><span>${pluriel(l.length, 'recette')}</span>${l.length > 1 ? `<button class="btn beurre petit" data-a="hasard">${ico('de')}Choisis pour moi</button>` : ''}</div>` +
      (l.length
        ? `<ul class="grille">${l.map(r => `<li class="carte"><button class="ouvre" data-a="ouvrir" data-id="${esc(r.id)}">${imgHtml(r)}<h2>${esc(r.titre)}</h2><p>${sousTitre(r)}</p></button>${boutonListe(r)}${boutonFav(r)}</li>`).join('')}</ul>`
        : `<div class="vide"><h2>Aucune recette ne correspond</h2><p>Retire un filtre ou cherche un autre ingrédient.</p><button class="btn" data-a="effacer-filtres">Effacer les filtres</button></div>`)
  );
}
const accueil = () =>
  cfg
    ? '<div class="vide"><h2>Ton carnet est vide</h2><p>Ajoute une première recette.</p><button class="btn plein" data-a="ajouter">Ajouter une recette</button></div>'
    : `<div class="etroit"><div class="vide"><h2>Ouvre ton carnet</h2><p>À faire une seule fois sur cet appareil.</p></div>${formulaireConnexion()}</div>`;

function vueIdees(el) {
  const cat = vivants('recettes'),
    refus = vivants('refus');
  const exclus = new Set([...refus.map(r => r.id), ...cat.map(r => r.idee).filter(Boolean)]);
  const l = M.classer(
    idees.filter(i => !exclus.has(i.id)),
    cat,
    refus.filter(r => r.ingredients)
  ).filter(i => !F.ideeCat || i.categorie === F.ideeCat);
  peindre(
    el,
    `<p class="discret">Des recettes de blogs de cuisine, classées selon les ingrédients de ton catalogue. Tes favoris comptent triple.</p>
  <div class="puces">${Object.entries(CATS)
    .filter(([k]) => idees.some(i => i.categorie === k))
    .map(([k, v]) => puce('idee-cat', k, v + 's', F.ideeCat === k))
    .join('')}</div>
  ${
    l.length
      ? `<ul class="grille">${l
          .slice(0, F.nbIdees)
          .map(
            i =>
              `<li class="carte idee"><button class="ouvre" data-a="voir-idee" data-id="${esc(i.id)}">${imgHtml(i)}<h2>${esc(i.titre)}</h2><p>${esc(i.source)}${i.temps ? ' · ' + duree(i.temps) : ''}</p></button>${i.raisons.length ? `<p class="discret">Comme chez toi : ${esc(i.raisons.join(', '))}</p>` : ''}<div class="actions"><button class="btn plein petit" data-a="adopter" data-id="${esc(i.id)}">Ajouter</button><button class="btn petit" data-a="refuser" data-id="${esc(i.id)}">Pas pour moi</button></div></li>`
          )
          .join(
            ''
          )}</ul>${l.length > F.nbIdees ? '<div class="vide"><button class="btn" data-a="plus-idees">Voir plus d’idées</button></div>' : ''}`
      : '<div class="vide"><h2>Plus d’idées pour le moment</h2><p>De nouvelles recettes arrivent chaque semaine.</p></div>'
  }`
  );
}

const compteur = (r, p, a, id = r.id) =>
  `<span class="compteur"><button data-a="${a}" data-id="${esc(id)}" data-v="-1" aria-label="Moins">${ico('moins')}</button><span>${r.portions ? p + ' pers.' : '× ' + p}</span><button data-a="${a}" data-id="${esc(id)}" data-v="1" aria-label="Plus">${ico('plus')}</button></span>`;
const cleCoche = l => debut() + ' ' + l.cle; // cocher « oignons » cette semaine ne les coche pas la semaine suivante
const estCoche = l => {
  const c = trouver('coches', cleCoche(l));
  return !!c && c.quantite === l.quantite;
};
function vueCourses(el) {
  const menu = menuActuel(),
    extras = vivants('extras').sort((a, b) => a.cree - b.cree),
    rayons = M.courses(menu);
  const ajout = `<form class="ajout" data-f="extra"><input class="saisie" name="texte" placeholder="Autre chose à acheter" aria-label="Autre chose à acheter" autocomplete="off" enterkeyhint="done"><button class="btn plein" aria-label="Ajouter à la liste">${ico('plus')}</button></form>`;
  const prevus = repasDe(),
    congeles = prevus.filter(x => x.congele),
    libres = prevus.filter(x => !x.recette && !x.congele);
  const infos =
    (congeles.length
      ? `<p class="discret">Au congélo, pas dans la liste : ${esc(congeles.map(titreRepas).join(', '))}</p>`
      : '') +
    (libres.length
      ? `<p class="discret">Écrits à la main, ajoute toi-même leurs ingrédients : ${esc(libres.map(titreRepas).join(', '))}</p>`
      : '');
  if (!menu.length && !extras.length)
    return peindre(
      el,
      `<div class="etroit">${navSemaine()}${infos}<div class="vide"><h2>Ta liste est vide</h2><p>Les ingrédients des plats prévus dans la semaine s’ajoutent ici, additionnés et rangés par rayon.</p><a class="btn plein" href="#semaine">Préparer ma semaine</a></div>${ajout}</div>`
    );
  const ligne = l =>
    `<li><label><input type="checkbox" data-c="${esc(cleCoche(l))}" data-q="${esc(l.quantite)}" ${estCoche(l) ? 'checked' : ''}><span>${esc(l.nom[0].toUpperCase() + l.nom.slice(1))}</span><span class="q">${esc(l.quantite)}</span></label></li>`;
  peindre(
    el,
    `<div class="etroit">${navSemaine()}<ul class="menu">${menu.map(m => `<li><button class="nom" data-a="ouvrir" data-id="${esc(m.recette.id)}" data-p="${esc(m.repas.id)}">${esc(m.recette.titre)}<small>${nomJour(m.repas.jour)}</small></button>${compteur(m.recette, m.portions, 'portions-repas', m.repas.id)}</li>`).join('')}</ul>${infos}
  ${ajout}
  ${extras.length ? `<h3>Ajouts</h3><ul class="coche">${extras.map(e => `<li><label><input type="checkbox" data-e="${esc(e.id)}" ${e.coche ? 'checked' : ''}><span>${esc(e.texte)}</span></label><button class="rond" data-a="retirer-extra" data-id="${esc(e.id)}" aria-label="Retirer ${esc(e.texte)}">${ico('croix')}</button></li>`).join('')}</ul>` : ''}
  ${rayons.map(r => `<div class="entete"><h3>${r.nom}</h3></div>${r.nom === 'Fond de placard' ? '<p class="discret">À vérifier avant de partir.</p>' : ''}<ul class="coche">${r.lignes.map(ligne).join('')}</ul>`).join('')}
  <div class="actions"><button class="btn" data-a="partager">Envoyer la liste</button><button class="btn danger" data-a="vider">Remettre la liste à zéro</button></div></div>`
  );
}

function majPastille() {
  const n = menuActuel().length + vivants('extras').filter(e => !e.coche).length;
  $('#pastille').hidden = !n;
  $('#pastille').textContent = n;
}
function rafraichir() {
  majPastille();
  if (vue === 'recettes' && $('#q') && vivants('recettes').length)
    majResultats(); // garde le curseur dans la recherche
  else ({ recettes: vueRecettes, semaine: vueSemaine, idees: vueIdees, courses: vueCourses })[vue]($('#vue'));
}
const portionsDefaut = r => (r.portions > 1 ? r.portions : r.portions === 1 ? pref.portions : 1);
