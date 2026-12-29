// Constantes et petits outils partagés par tous les fichiers.
'use strict';

const M = window.Moteur;
const $ = s => document.querySelector(s);
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const CATS = { entree: 'Entrée', plat: 'Plat', dessert: 'Dessert', boisson: 'Boisson' };
const FILTRES = [
  'Rapide',
  'Congélation',
  'Protéiné',
  'Végétarien',
  'Goûter',
  'Fêtes',
  'Machine à pâtes',
  'Base'
];
const FICHIER = 'recettes.json';

/* ---------- Petits outils ---------- */
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const fr = s =>
  s
    .replace(/ ([:;!?»])(?=[\s<]|$)/g, '\u00a0$1')
    .replace(/(\d) (°C|g|kg|ml|cl|l|h|min|càs|càc)\b/g, '$1\u00a0$2');
const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const lienSur = u => (/^https?:\/\//i.test(u || '') ? u : '');
const pluriel = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
const duree = t =>
  t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ' ' + String(t % 60).padStart(2, '0') : ''}`;
let minuterie;
let annulation = null;
function annonce(t, annuler) {
  const a = $('#annonce');
  annulation = annuler || null;
  a.textContent = fr(t);
  if (annuler) a.insertAdjacentHTML('beforeend', '<button data-a="annuler">Annuler</button>');
  if (a.showPopover) {
    a.hidePopover();
    a.showPopover();
  }
  a.classList.add('vu');
  clearTimeout(minuterie);
  minuterie = setTimeout(
    () => {
      a.classList.remove('vu');
      annulation = null;
    },
    annuler ? 6000 : 2600
  );
}
