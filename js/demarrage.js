// Actions des boutons, navigation et démarrage. Chargé en dernier.
'use strict';

/* ---------- Actions ---------- */
function versRecette(i) {
  const { score, raisons, id, ...r } = i;
  return {
    ...r,
    id: id.replace(/^idee-/, 'web-'),
    idee: id,
    etapes: [],
    etiquettes: i.temps && i.temps <= 30 ? ['Rapide'] : [],
    notes: '',
    favori: false
  };
}
const ACTIONS = {
  ouvrir: b => {
    repasOuvert = b.dataset.p || null;
    location.hash = '#r/' + b.dataset.id;
  },
  fermer: () => dlg.close(),
  'fermer-form': () => formu.close(),
  favori: b => {
    const r = trouver('recettes', b.dataset.id);
    if (!r) return;
    const n = ecrire('recettes', { ...r, favori: !r.favori });
    if (ouverte?.r.id === n.id) {
      ouverte.r = n;
      b.setAttribute('aria-pressed', n.favori);
    } else rafraichir();
  },
  planifier: b => {
    const id = b.dataset.id;
    ouvrirChoix({
      recette: id,
      portions: ouverte?.r.id === id ? ouverte.portions : portionsDefaut(trouver('recettes', id))
    });
  },
  placer: b => {
    nouveauRepas({ jour: b.dataset.v, recette: choix.recette, portions: choix.portions });
    feuille.close();
    annonce(b.dataset.v ? 'Prévu ' + nomJour(b.dataset.v).toLowerCase() : 'Ajouté à la semaine');
  },
  decaler: b => {
    F.decal += +b.dataset.v;
    const v = b.dataset.v;
    if (feuille.open) {
      const y = feuille.scrollTop;
      dessinerChoix();
      feuille.scrollTop = y;
    } else rafraichir();
    (feuille.open ? feuille : $('#vue')).querySelector(`[data-a=decaler][data-v="${v}"]`)?.focus();
  },
  'ajouter-repas': b => {
    ouvrirChoix({ jour: b.dataset.v });
    $('#plat').focus();
  },
  repas: b => ouvrirChoix({ repas: b.dataset.id }),
  prendre: b => {
    const r = trouver('recettes', b.dataset.id);
    poserPlat({ recette: r.id, texte: '', portions: portionsDefaut(r) });
  },
  'changer-plat': () => {
    ouvrirChoix({ remplace: choix.repas });
    $('#plat').focus();
  },
  deplacer: b => {
    ecrire('semaine', { ...trouver('semaine', choix.repas), semaine: debut(), jour: b.dataset.v });
    const y = feuille.scrollTop;
    dessinerChoix();
    feuille.scrollTop = y;
    annonce(b.dataset.v ? 'Déplacé à ' + nomJour(b.dataset.v).toLowerCase() : 'Jour retiré');
  },
  'oter-repas': b => {
    const x = trouver('semaine', b.dataset.id);
    effacer('semaine', x.id);
    rafraichir();
    annonce('Plat supprimé', () => ecrire('semaine', x));
  },
  annuler: () => {
    const f = annulation;
    if (!f) return;
    f();
    rafraichir();
    annonce('Plat remis');
  },
  'retirer-repas': () => {
    effacer('semaine', choix.repas);
    feuille.close();
    annonce('Retiré de la semaine');
  },
  'fermer-choix': () => feuille.close(),
  'portions-repas': b => {
    const x = trouver('semaine', b.dataset.id);
    ecrire('semaine', { ...x, portions: Math.min(50, Math.max(1, (x.portions || 1) + +b.dataset.v)) });
    if (feuille.open) {
      const y = feuille.scrollTop;
      dessinerChoix();
      feuille.scrollTop = y;
    } else rafraichir();
  },
  'portions-fiche': b => {
    ouverte.portions = Math.min(50, Math.max(1, ouverte.portions + +b.dataset.v));
    const x = ouverte.repas && trouver('semaine', ouverte.repas);
    if (x) ecrire('semaine', { ...x, portions: ouverte.portions });
    $('#ingredients').innerHTML = fr(ingredientsHtml());
    b.parentElement.children[1].textContent = ouverte.r.portions
      ? `${ouverte.portions} pers.`
      : `× ${ouverte.portions}`;
  },
  etape: b => {
    const k = 'e' + b.dataset.v,
      on = !ouverte.faits.has(k);
    ouverte.faits[on ? 'add' : 'delete'](k);
    b.setAttribute('aria-pressed', on);
  },
  favoris: () => {
    F.favori = !F.favori;
    majResultats();
  },
  cat: b => {
    F.cat = F.cat === b.dataset.v ? '' : b.dataset.v;
    majResultats();
  },
  tag: b => {
    F.tag = F.tag === b.dataset.v ? '' : b.dataset.v;
    majResultats();
  },
  'effacer-filtres': () => {
    Object.assign(F, { texte: '', cat: '', favori: false, tag: '' });
    vueRecettes($('#vue'));
  },
  hasard: () => {
    const l = filtrees();
    location.hash = '#r/' + l[Math.floor(Math.random() * l.length)].id;
  },
  ajouter: () => ouvrirFormulaire(),
  modifier: () => ouvrirFormulaire(ouverte.r),
  bascule: b => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  supprimer: () => {
    if (!confirm(`Supprimer « ${edition.titre} » de tes recettes ?`)) return;
    effacer('recettes', edition.id);
    vivants('semaine')
      .filter(x => x.recette === edition.id)
      .forEach(x => ecrire('semaine', { ...x, recette: null, texte: edition.titre }));
    formu.close();
    dlg.close();
    annonce('Recette supprimée');
  },
  'idee-cat': b => {
    F.ideeCat = F.ideeCat === b.dataset.v ? '' : b.dataset.v;
    rafraichir();
  },
  'plus-idees': () => {
    F.nbIdees += 24;
    rafraichir();
  },
  'voir-idee': b =>
    ouvrirFiche(
      idees.find(i => i.id === b.dataset.id),
      true
    ),
  adopter: b => {
    ecrire('recettes', versRecette(idees.find(i => i.id === b.dataset.id)));
    dlg.close();
    rafraichir();
    annonce('Ajoutée à tes recettes');
  },
  refuser: b => {
    const i = idees.find(x => x.id === b.dataset.id);
    ecrire('refus', { id: i.id, categorie: i.categorie, ingredients: i.ingredients });
    dlg.close();
    rafraichir();
    annonce('On ne te la proposera plus');
  },
  'retirer-extra': b => {
    effacer('extras', b.dataset.id);
    rafraichir();
  },
  vider: () => {
    if (!confirm('Décocher tout et retirer tes ajouts ? Les plats de la semaine restent.')) return;
    vivants('extras').forEach(e => effacer('extras', e.id));
    vivants('coches')
      .filter(c => c.id.startsWith(debut()))
      .forEach(c => effacer('coches', c.id));
    rafraichir();
  },
  partager: async () => {
    const t = [
      ...vivants('extras')
        .filter(e => !e.coche)
        .map(e => '- ' + e.texte),
      ...M.courses(menuActuel()).flatMap(r => {
        const l = r.lignes.filter(x => !estCoche(x));
        return l.length
          ? ['', r.nom, ...l.map(x => `- ${x.nom}${x.quantite ? ' : ' + x.quantite : ''}`)]
          : [];
      })
    ]
      .join('\n')
      .trim();
    try {
      if (navigator.share) await navigator.share({ title: 'Liste de courses', text: t });
      else {
        await navigator.clipboard.writeText(t);
        annonce('Liste copiée');
      }
    } catch (e) {
      if (e.name !== 'AbortError') annonce('Envoi impossible sur cet appareil');
    }
  },
  reglages: () => ouvrirReglages(),
  'pref-portions': b => {
    pref.portions = Math.min(12, Math.max(1, pref.portions + +b.dataset.v));
    localStorage.setItem('preferences', JSON.stringify(pref));
    b.parentElement.children[1].textContent = pref.portions + ' pers.';
  },
  sync: async () => {
    annonce('Synchronisation...');
    const ok = await sync();
    ouvrirReglages();
    annonce(ok ? 'Tout est à jour' : erreurSync || 'Déjà en cours');
  },
  'copier-cle': async () => {
    try {
      await navigator.clipboard.writeText(cfg.jeton);
      annonce('Clé copiée');
    } catch {
      annonce('Copie refusée par le navigateur');
    }
  },
  deconnecter: async () => {
    if (!confirm('Déconnecter cet appareil ? Tes recettes restent sur GitHub.')) return;
    cfg = null;
    localStorage.removeItem('connexion');
    signaler('');
    ouvrirReglages();
  },
  exporter: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texteDonnees(D)], { type: 'application/json' }));
    a.download = FICHIER;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) ACTIONS[b.dataset.a](b);
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') {
    F.texte = e.target.value;
    majResultats();
  } else if (e.target.id === 'plat') majPlats();
  else if (e.target.dataset.r && choix?.repas) {
    const v = e.target.value.trim();
    if (v || e.target.dataset.r === 'note')
      ecrire('semaine', { ...trouver('semaine', choix.repas), [e.target.dataset.r]: v });
  }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.i && ouverte) ouverte.faits[t.checked ? 'add' : 'delete']('i' + t.dataset.i);
  else if (t.dataset.c)
    t.checked ? ecrire('coches', { id: t.dataset.c, quantite: t.dataset.q }) : effacer('coches', t.dataset.c);
  else if (t.dataset.g) {
    ecrire('semaine', { ...trouver('semaine', t.dataset.g), congele: t.checked });
    majPastille();
  } else if (t.dataset.e) {
    ecrire('extras', { ...trouver('extras', t.dataset.e), coche: t.checked });
  } else if (t.id === 'importer' && t.files[0]) {
    try {
      const d = JSON.parse(await t.files[0].text());
      if (!Array.isArray(d.recettes) || !d.recettes.every(r => (r.id && r.titre) || r.supprime)) throw 0;
      D = M.fusion(D, d);
      revision++;
      garder();
      planifierSync();
      formu.close();
      rafraichir();
      annonce('Recettes importées');
    } catch {
      annonce('Ce fichier ne contient pas de recettes.');
    }
  }
});
document.addEventListener('submit', e => {
  const f = e.target;
  e.preventDefault();
  const v = new FormData(f);
  if (f.dataset.f === 'recette') enregistrerRecette(f);
  else if (f.dataset.f === 'extra') {
    const texte = v.get('texte').trim();
    if (texte) {
      ecrire('extras', { id: 'x' + Date.now().toString(36), texte, cree: Date.now() });
      rafraichir();
      $('[data-f=extra] input').focus();
    }
  } else if (f.dataset.f === 'plat') {
    const texte = v.get('texte').trim();
    if (texte) poserPlat({ recette: null, texte, portions: null });
  } else if (f.dataset.f === 'connexion') connecter(v.get('compte'), v.get('jeton'));
});

/* ---------- Navigation et démarrage ---------- */
function router() {
  const h = location.hash.slice(1),
    r = h.startsWith('r/') && trouver('recettes', decodeURIComponent(h.slice(2)));
  if (!r || !$('#vue').firstChild) {
    if (dlg.open) dlg.close();
    const nouvelle = TITRES[h] ? h : 'recettes';
    if (nouvelle !== vue) {
      vue = nouvelle;
      $('#vue').textContent = '';
      scrollTo(0, 0);
    }
    $('#titre').textContent = TITRES[vue];
    document
      .querySelectorAll('.onglets a')
      .forEach(a =>
        a.getAttribute('href') === '#' + vue
          ? a.setAttribute('aria-current', 'page')
          : a.removeAttribute('aria-current')
      );
    rafraichir();
  }
  if (r) ouvrirFiche(r);
}
addEventListener('hashchange', router);
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sync();
  else if (cfg && syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
    sync();
  }
});

(async () => {
  if (LOCAL && !cfg) {
    // aperçu sur l'ordinateur : lit le dossier donnees/ voisin
    try {
      const r = await fetch('../donnees/' + FICHIER, { cache: 'no-store' });
      if (r.ok) {
        D = M.fusion(D, await r.json());
        garder();
      }
    } catch {}
  }
  router();
  sync();
  try {
    idees = (await (await fetch('suggestions.json')).json()).idees;
    if (vue === 'idees') rafraichir();
  } catch {}
  if ('serviceWorker' in navigator && !LOCAL) navigator.serviceWorker.register('sw.js');
  navigator.storage?.persist?.();
})();
