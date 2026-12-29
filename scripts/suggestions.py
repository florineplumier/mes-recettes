#!/usr/bin/env python3
"""Alimente l'onglet Idées : lit les flux publics de blogs de cuisine francophones et
enregistre, pour chaque recette, titre, photo, temps, ingrédients et lien vers l'original.
La marche à suivre n'est pas recopiée : elle se lit sur le site de l'auteur.
Aucune IA, aucune dépendance. Lancé chaque semaine par GitHub (.github/workflows/suggestions.yml)."""
import html, json, re, sys, time, urllib.parse, urllib.request, urllib.robotparser
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SITES = [  # pour ajouter un blog WordPress : une ligne ici
    "https://www.undejeunerdesoleil.com",
    "https://www.hervecuisine.com",
    "https://www.healthyfoodcreation.fr",
    "https://www.quatresaisonsaujardin.com",
]
PAGES_PAR_SITE = 4
MAX_TOTAL = 400
SORTIE = Path(__file__).resolve().parent.parent / "suggestions.json"
AGENT = "RecettesPerso/1.0 (carnet de recettes personnel)"


def lire(url):
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read(4_000_000).decode("utf-8", "ignore")


def texte(v):
    if isinstance(v, list):
        v = v[0] if v else ""
    v = re.sub(r"<[^>]+>", " ", html.unescape(html.unescape(str(v or ""))))
    return re.sub(r"\s+", " ", v).strip()


def minutes(v):
    m = re.fullmatch(r"P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?.*", str(v or ""))
    t = int(m.group(1) or 0) * 60 + int(m.group(2) or 0) if m else 0
    return t if 0 < t < 1440 else None


def image(v):
    if isinstance(v, list):
        v = v[0] if v else ""
    if isinstance(v, dict):
        v = v.get("url", "")
    return v if isinstance(v, str) and v.startswith("https://") else ""


def recettes(page):
    """Cherche les objets schema.org « Recipe » dans la page."""
    for bloc in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', page, re.S):
        try:
            pile = [json.loads(bloc, strict=False)]
        except ValueError:
            continue
        while pile:
            o = pile.pop()
            if isinstance(o, list):
                pile += o
            elif isinstance(o, dict):
                t = o.get("@type")
                if t == "Recipe" or (isinstance(t, list) and "Recipe" in t):
                    yield o
                pile += [v for v in o.values() if isinstance(v, (dict, list))]


DESSERT = r"dessert|g[aâ]teau|biscuit|cookie|tarte aux? (pomme|poire|fraise|citron|chocolat)|cr[eê]pe sucr|brioche|cake au chocolat|mousse au|nougat|glac[eé]|sorbet|madeleine|financier|confiture|b[uû]che|muffin|go[uû]ter|chocolat|p[aâ]tisserie|crumble|flan|bonbon|truffe|galette des rois|boisson|petit.d[eé]jeuner"
ENTREE = r"entr[eé]e|ap[eé]ritif|ap[eé]ro|soupe|velout[eé]|salade|verrine|tartinade|houmous|starter"


def categorie(o, ing):
    # Du sucre et rien de salé : c'est un dessert, quoi qu'en dise la rubrique du site
    tout = " ".join(ing).lower()
    if re.search(r"sucre|miel|chocolat", tout) and not re.search(r"\b(poivre|oignons?|ail|poulet|b[oœ]e?uf|porc|jambon|saumon|poisson|moutarde|bouillon|soja|parmesan|tomates?|levure de boulanger|levure fra[iî]che)\b", tout):
        return "dessert"
    c = texte(", ".join(o["recipeCategory"]) if isinstance(o.get("recipeCategory"), list) else o.get("recipeCategory")).lower()
    for t in (c, texte(o.get("name")).lower()):
        if re.search(DESSERT, t):
            return "dessert"
        if re.search(ENTREE, t):
            return "entree"
        if re.search(r"plat", t):
            return "plat"
    return "plat"


def fiche(o, url, site):
    ing = o.get("recipeIngredient") or o.get("ingredients") or []
    ing = [t for t in (texte(i) for i in (ing if isinstance(ing, list) else [])) if t][:40]
    titre = texte(o.get("name"))
    if not titre or len(ing) < 3:
        return None
    por = re.search(r"\d+", texte(o.get("recipeYield")))
    por = int(por.group()) if por else None
    return {
        "id": "idee-" + re.sub(r"[^a-z0-9]+", "-", urllib.parse.urlparse(url).path.lower()).strip("-")[-80:],
        "titre": titre, "categorie": categorie(o, ing), "ingredients": ing, "photo": image(o.get("image")),
        "portions": por if por and por < 50 else None,
        "temps": minutes(o.get("totalTime")) or minutes(o.get("cookTime")),
        "lien": url, "source": site,
    }


def moissonner(site, connues):
    nom = urllib.parse.urlparse(site).netloc.replace("www.", "")
    robots = urllib.robotparser.RobotFileParser()
    try:
        robots.parse(lire(site + "/robots.txt").splitlines())
    except Exception:
        robots.parse([])
    trouvees = []
    for page in range(1, PAGES_PAR_SITE + 1):
        flux_url = f"{site}/feed/" + (f"?paged={page}" if page > 1 else "")
        if not robots.can_fetch(AGENT, flux_url):
            break
        try:
            flux = lire(flux_url)
        except Exception as e:
            print(f"{nom} page {page} : {e}", file=sys.stderr)
            break
        for item in re.findall(r"<item>(.*?)</item>", flux, re.S):
            m = re.search(r"<link>\s*(?:<!\[CDATA\[)?(https?://[^<\]\s]+)", item)
            if not m:
                continue
            url = html.unescape(m.group(1)).split("?")[0].replace("http://", "https://")
            if url in connues or not robots.can_fetch(AGENT, url):
                continue
            try:
                f = next((x for x in (fiche(o, url, nom) for o in recettes(lire(url))) if x), None)
                if f:
                    trouvees.append(f)
            except Exception as e:
                print(f"{url} : {e}", file=sys.stderr)
            time.sleep(0.5)
    print(f"{nom} : {len(trouvees)} nouvelles")
    return trouvees


def main():
    try:
        anciennes = json.loads(SORTIE.read_text("utf-8"))["idees"]
    except Exception:
        anciennes = []
    connues = {i["lien"] for i in anciennes}
    with ThreadPoolExecutor(len(SITES)) as ex:
        nouvelles = [f for l in ex.map(lambda s: moissonner(s, connues), SITES) for f in l]
    if not nouvelles:
        print("Rien de nouveau, fichier inchangé.")
        return
    vues, tout = set(), []
    for f in nouvelles + anciennes:
        if f["id"] not in vues:
            vues.add(f["id"])
            tout.append(f)
    SORTIE.write_text(json.dumps({"maj": time.strftime("%Y-%m-%d"), "idees": tout[:MAX_TOTAL]}, ensure_ascii=False, indent=0), "utf-8")
    print(f"{len(tout[:MAX_TOTAL])} idées au total")


if __name__ == "__main__":
    main()
