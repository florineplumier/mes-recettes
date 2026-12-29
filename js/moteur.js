// Règles de calcul, sans IA : lecture des ingrédients, liste de courses, recommandations.
// Fonctionne dans le navigateur (window.Moteur) et dans Node (tests).
(function (racine) {
  const sansAccent = s =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe')
      .replace(/Œ/g, 'OE')
      .toLowerCase();
  const FRACTIONS = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

  // Unité écrite -> [unité de calcul, facteur]
  const UNITES = [
    [/^(kg|kilos?)\b\.?/i, 'g', 1000],
    [/^(g|gr|grammes?)\b\.?/i, 'g', 1],
    [/^(cl)\b\.?/i, 'ml', 10],
    [/^(ml)\b\.?/i, 'ml', 1],
    [/^(dl)\b\.?/i, 'ml', 100],
    [/^(l|litres?)\b\.?/i, 'ml', 1000],
    [/^(c(uill[eè]re)?s?\.?\s*(à|a)\s*(soupe|s\b\.?)|c[àa]s\b|cs\b)/i, 'càs', 1],
    [/^(c(uill[eè]re)?s?\.?\s*(à|a)\s*(caf[ée]|th[ée]|c\b\.?)|c[àa]c\b|cc\b)/i, 'càc', 1],
    [/^(pinc[ée]es?)(?=\s|$)/i, 'pincée', 1],
    [/^(gousses?)\b/i, 'gousse', 1],
    [/^(feuilles?)\b/i, 'feuille', 1],
    [/^(tranches?)\b/i, 'tranche', 1],
    [/^(sachets?)\b/i, 'sachet', 1],
    [/^(boules?)\b/i, 'boule', 1],
    [/^(cubes?)\b/i, 'cube', 1],
    [/^(filets?)(?=\s+d)/i, 'filet', 1],
    [/^(bo[iî]tes?)\b/i, 'boîte', 1],
    [/^(bottes?)\b/i, 'botte', 1],
    [/^(branches?|brins?)\b/i, 'brin', 1],
    [/^(pots?)\b/i, 'pot', 1],
    [/^(verres?)\b/i, 'verre', 1]
  ];

  function lireNombre(s) {
    let m = s.match(/^(\d+)\s*([½¼¾⅓⅔])/);
    if (m) return [+m[1] + FRACTIONS[m[2]], m[0].length];
    m = s.match(/^[½¼¾⅓⅔]/);
    if (m) return [FRACTIONS[m[0]], 1];
    m = s.match(/^(\d+)\s+(\d)\/(\d)(?!\d)/);
    if (m) return [+m[1] + m[2] / m[3], m[0].length];
    m = s.match(/^(\d+)\s*\/\s*(\d+)/);
    if (m && +m[2]) return [m[1] / m[2], m[0].length];
    m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:-|à|a)\s*(\d+(?:[.,]\d+)?)(?=\s)/); // 3-4 tranches : on retient le maximum
    if (m) return [parseFloat(m[2].replace(',', '.')), m[0].length];
    m = s.match(/^\d+(?:[.,]\d+)?/);
    if (m) return [parseFloat(m[0].replace(',', '.')), m[0].length];
    return null;
  }

  // "250 g de bœuf haché" -> { q: 250, u: 'g', n: 'bœuf haché' }
  function lire(ligne) {
    let s = ligne
      .replace(/\u00a0/g, ' ')
      .replace(/^[\s\-•*·]+/, '')
      .trim();
    let q = null,
      u = '';
    const nb = lireNombre(s);
    if (!nb && /:$/.test(s)) return { q, u, n: s.replace(/\s*:$/, ''), titre: true }; // "Sauce :" sépare les parties d'une recette
    if (nb) {
      q = nb[0];
      s = s.slice(nb[1]).trim();
      for (const [re, unite, facteur] of UNITES) {
        const m = s.match(re);
        if (m) {
          u = unite;
          q *= facteur;
          s = s.slice(m[0].length).trim();
          break;
        }
      }
    } else {
      s = s.replace(/^quelques\s+/i, '');
      for (const [re] of UNITES.slice(8))
        if (re.test(s) && / d(e |['’])/.test(s)) {
          s = s.replace(re, '').trim();
          break;
        }
    }
    s = s.replace(/^(?:de la |de l['’]\s*|du |des |de |d['’]\s*)/i, '').trim();
    return { q, u, n: s };
  }

  function nombre(q) {
    if (q >= 100) return String(Math.round(q));
    if (q >= 20) return String(Math.round(q));
    const e = Math.floor(q + 0.02),
      r = q - e;
    if (r < 0.05) return String(e);
    for (const [v, t] of [
      [0.25, '¼'],
      [1 / 3, '⅓'],
      [0.5, '½'],
      [2 / 3, '⅔'],
      [0.75, '¾']
    ])
      if (Math.abs(r - v) < 0.045) return (e ? e + ' ' : '') + t;
    return String(Math.round(q * 10) / 10).replace('.', ',');
  }
  const PLURIELS = {
    pincée: 1,
    gousse: 1,
    feuille: 1,
    tranche: 1,
    sachet: 1,
    boule: 1,
    cube: 1,
    filet: 1,
    boîte: 1,
    botte: 1,
    brin: 1,
    pot: 1,
    verre: 1
  };
  function quantite(q, u) {
    if (q == null) return '';
    if (u === 'g' && q >= 1000) return String(Math.round(q / 10) / 100).replace('.', ',') + ' kg';
    if (u === 'ml' && q >= 1000) return String(Math.round(q / 10) / 100).replace('.', ',') + ' l';
    if ((u === 'g' || u === 'ml') && q >= 2) return Math.round(q) + ' ' + u;
    return nombre(q) + (u ? ' ' + u + (PLURIELS[u] && q >= 2 ? 's' : '') : '');
  }

  // Nom commun à deux écritures du même ingrédient : "Oignons" et "oignon jaune"
  const SYNONYMES = [
    [/^(petite )?(courge )?butternut|^courge butternut/, 'courge butternut'],
    [/^oignons?( jaunes?)?$/, 'oignon'],
    [/^pates? (d')?orzo|^orzo/, 'pâtes orzo'],
    [/^citrons?( jaunes?)?$/, 'citron'],
    [/^petites? courgettes?$/, 'courgette'],
    [/^(gousses? d'ail|ail)( ecrasees?)?$/, 'ail'],
    [/^(boeuf|viande) hachee?( de boeuf)?$/, 'bœuf haché'],
    [/^beurre( fondu| doux| mou| pommade)?( coupe.*| a temperature.*)?$/, 'beurre'],
    [/^creme (fraiche )?epaisse$/, 'crème fraîche épaisse'],
    [/^creme (fraiche )?liquide( entiere)?$/, 'crème liquide'],
    [/^(filets?|blancs?) de poulet$/, 'blanc de poulet'],
    [/^parmesan( rape)?$/, 'parmesan râpé'],
    [/^comte( rape)?$/, 'comté'],
    [/^basilic( frais)?$/, 'basilic frais'],
    [/^persil( frais| plat)?$/, 'persil']
  ];
  function nomCourt(n) {
    const propre = n
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s*\d+\s*%.*/, '')
      .split(/,| ou /)[0]
      .trim();
    const s = sansAccent(propre).replace(/’/g, "'");
    for (const [re, v] of SYNONYMES) if (re.test(s)) return v;
    // "oignon haché finement" et "oignon" s'achètent pareil ; "bœuf haché", lui, garde son nom
    return MOTIFS.find(([, re]) => re.test(s))[0] === 0
      ? propre
          .replace(
            /\s+(finement|grossièrement|hachée?s?|ciselée?s?|émincée?s?|écrasée?s?|pressée?s?|blanchi.*|coupée?s? .*|en (gros |petits )?(cubes|dés|morceaux|tranches|quartiers).*)(?=\s|$)/gi,
            ''
          )
          .trim() || propre
      : propre;
  }
  const cle = n =>
    sansAccent(nomCourt(n))
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(' ')
      .map(m => (m.length > 3 ? m.replace(/(s|x)$/, '') : m))
      .join(' ');

  const RAYONS = [
    'Fruits et légumes',
    'Viandes et poissons',
    'Frais et crèmerie',
    'Épicerie',
    'Autres',
    'Fond de placard'
  ];
  // Premier motif trouvé = rayon. L'ordre compte ("bouillon de légumes" avant "légumes").
  const MOTIFS = [
    [
      5,
      /^(sel|poivre|fleur de sel|eau|huile|muscade|noix de muscade|cumin|curry|cannelle|origan|thym|laurier|gingembre en poudre|piment|flocon|vinaigre|graines? de|herbes? de provence|ras el|curcuma)\b|paprika|en poudre$/
    ],
    [
      3,
      /spaghetti|tagliatelle|pappardelle|fettuccin|penne|lasagne|nouille|farine|fecule|compote|sirop|liqueur|semoule|lentille|bouillon|coulis|concasse|concentre|passata|lait de coco|tomates? sech|sauce|noisette|amande|noix|chocolat|poudre|sucre/
    ],
    [
      2,
      /pate feuillete|pate brise|pate a pizza|feuillete|ravioli|gnocchi|burrata|mozzarella|ricotta|feta|parmesan|comte|cheddar|emmental|gruyere|fromage|cottage|beurre|creme|lait|yaourt|\boeuf|bechamel|mascarpone|chevre|raclette|skyr|tofu|maquee|halloumi|squacquerone|pecorino|gorgonzola|fontina/
    ],
    [
      1,
      /poulet|dinde|veau|boeuf|porc|agneau|canard|volaille|viande|saucisse|jambon|lardon|bacon|chorizo|saumon|cabillaud|thon|crevette|poisson|truite|colin|\bmoule|merguez|calamar|calmar|scampi|coppa|pancetta|^hache|hachis/
    ],
    [
      0,
      /\bail\b|oignon|echalote|carotte|celeri|pomme|patate|courge|butternut|potimarron|potiron|aubergine|poivron|tomate|epinard|citron|persil|basilic|aneth|coriandre|sauge|ciboulette|menthe|romarin|poireau|champignon|brocoli|chou|salade|roquette|concombre|avocat|haricot|petits? pois|fenouil|navet|panais|betterave|radis|orange|poire|banane|fraise|framboise|gingembre|mangue|legume|fruit|endive|asperge|raisin|chicon|citrouille|kiwi|myrtille|paksoy|bok choy|estragon|cerfeuil/
    ],
    [3, /./]
  ];
  function rayon(n) {
    const s = sansAccent(n).replace(/’/g, "'");
    return MOTIFS.find(([, re]) => re.test(s))[0];
  }

  // menu : [{ recette, portions }] -> liste groupée par rayon
  function courses(menu) {
    const lignes = new Map();
    for (const { recette, portions } of menu) {
      const f = portions / (recette.portions || 1);
      for (const texte of recette.ingredients) {
        const parts = /^sel (et|&) poivre$/i.test(texte.trim()) ? ['sel', 'poivre'] : [texte];
        for (const p of parts) {
          const i = lire(p),
            k = cle(i.n);
          if (!k || k === 'eau' || i.titre || /\(ci-dessus\)/.test(p)) continue; // "(ci-dessus)" : préparé dans la même recette
          if (!lignes.has(k))
            lignes.set(k, {
              cle: k,
              nom: nomCourt(i.n),
              rayon: rayon(nomCourt(i.n)),
              sommes: new Map(),
              sansQuantite: false,
              recettes: new Set()
            });
          const l = lignes.get(k);
          l.recettes.add(recette.titre);
          if (i.q == null) l.sansQuantite = true;
          else l.sommes.set(i.u, (l.sommes.get(i.u) || 0) + i.q * f);
        }
      }
    }
    const res = RAYONS.map(nom => ({ nom, lignes: [] }));
    for (const l of lignes.values()) {
      // On arrondit vers le haut ce qui s'achète à la pièce
      const q = [...l.sommes].map(([u, v]) =>
        quantite(
          ['', 'gousse', 'feuille', 'tranche', 'cube', 'sachet', 'boule'].includes(u)
            ? Math.ceil(v - 0.05)
            : v,
          u
        )
      );
      l.quantite = l.rayon === 5 ? '' : q.join(' + ');
      l.recettes = [...l.recettes];
      res[l.rayon].lignes.push(l);
    }
    res.forEach(r => r.lignes.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
    return res.filter(r => r.lignes.length);
  }

  const VIDES = new Set(
    'de du des la le les en au aux a et ou avec pour sans sur une un d l frais fraiche fraiches fraiche rape rapee seche secs entier entiere petit petite petits petites grand gros grosse cuit cuite cuill cuillere cuilleres soupe cafe env environ facultatif option gout bien belle beau beaux belles bio jaune blanc blanche rouge vert verte noir noire liquide epaisse epais poudre hache hachee fondu fondue morceau morceaux tranche tranches gousse gousses feuille feuilles demi mini doux douce moulu moulue taille moyenne moyen moyens bouquet branche branches brin brins poignee quelques selon votre choix type g kg ml cl terre cube feuilletee deja etalee'
      .split(' ')
      .flatMap(m => [m, m.length > 3 ? m.replace(/(s|x)$/, '') : m])
  );
  // Ingrédients trop courants pour dire quoi que ce soit des goûts
  const COMMUNS = new Set(
    'sel poivre eau huile olive ail oignon beurre sucre farine lait oeuf creme levure pincee fleur muscade pate bouillon thym persil basilic origan paprika citron'.split(
      ' '
    )
  );
  const ecritures = new Map(); // 'pate' -> 'pâtes', pour l'affichage
  function motsCles(ingredients) {
    const s = new Set();
    for (const t of ingredients.filter(t => !lire(t).titre))
      for (const m of cle(lire(t).n).split(' '))
        if (m.length > 2 && !VIDES.has(m) && !COMMUNS.has(m) && !/\d/.test(m)) {
          s.add(m);
          if (!ecritures.has(m))
            ecritures.set(
              m,
              nomCourt(lire(t).n)
                .toLowerCase()
                .split(/[\s'’]+/)
                .find(x => cle(x) === m) || m
            );
        }
    return s;
  }
  // Goût = ingrédients présents dans le catalogue ; les favoris comptent triple, les idées refusées en négatif.
  function classer(idees, catalogue, refus = []) {
    const gout = {};
    for (const cat of ['entree', 'plat', 'dessert', 'boisson']) gout[cat] = new Map();
    const ajoute = (r, p) => {
      for (const m of motsCles(r.ingredients))
        for (const c in gout) {
          const sale = x => x === 'entree' || x === 'plat',
            pc = c === r.categorie || (sale(c) && sale(r.categorie)) ? p : p * 0.15;
          gout[c].set(m, (gout[c].get(m) || 0) + pc);
        }
    };
    catalogue.forEach(r => ajoute(r, r.favori ? 3 : 1));
    refus.forEach(r => ajoute(r, -1));
    return idees
      .map(i => {
        const g = gout[i.categorie] || gout.plat;
        const touches = [...motsCles(i.ingredients)].map(m => [m, g.get(m) || 0]);
        const score =
          touches.reduce((t, [, p]) => t + Math.sign(p) * Math.sqrt(Math.abs(p)), 0) /
          Math.sqrt(touches.length + 3);
        const raisons = touches
          .filter(([, p]) => p >= 2)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([m]) => ecritures.get(m));
        return { ...i, score, raisons };
      })
      .sort((a, b) => b.score - a.score);
  }

  // Semaine de repas : du vendredi au jeudi. Dates en texte 'AAAA-MM-JJ', calculées en UTC pour ignorer l'heure d'été.
  const ajouterJours = (iso, n) => {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const debutSemaine = iso => ajouterJours(iso, -((new Date(iso + 'T00:00:00Z').getUTCDay() + 2) % 7));

  // Fusion de deux copies des données : pour chaque élément, la modification la plus récente gagne.
  const COLLECTIONS = ['recettes', 'semaine', 'coches', 'extras', 'refus'];
  function fusion(a, b) {
    const r = { version: 1 };
    for (const c of COLLECTIONS) {
      const m = new Map();
      for (const e of [...((a && a[c]) || []), ...((b && b[c]) || [])]) {
        const x = m.get(e.id);
        if (!x || (e.maj || 0) > (x.maj || 0)) m.set(e.id, e);
      }
      r[c] = [...m.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    }
    return r;
  }

  const api = {
    ajouterJours,
    debutSemaine,
    lire,
    quantite,
    courses,
    classer,
    fusion,
    cle,
    rayon,
    sansAccent,
    COLLECTIONS,
    RAYONS
  };
  if (typeof module !== 'undefined') module.exports = api;
  else racine.Moteur = api;
})(this);
