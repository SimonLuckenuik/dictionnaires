# Recevoir les réponses du jeu de validation

Le jeu (`/valider/`) envoie les réponses à [worker/index.ts](../../worker/index.ts), qui les range dans une base Cloudflare D1. Le forfait gratuit suffit.

La base `dictionnaires-validation` est créée et branchée dans [wrangler.jsonc](../../wrangler.jsonc). Les tables se créent toutes seules.

## Avant la première publication

Dans Cloudflare, ouvre **My Profile > API Tokens**, modifie le jeton utilisé par les publications du projet et ajoute la permission **Account > D1 > Edit**. Il ne l'a pas par défaut, et la publication du site pourrait échouer.

## Utiliser une autre base

1. Installe l'outil de Cloudflare et connecte-toi : `npm install -g cf`, puis `cf auth login`
2. Crée la base : `cf d1 create --name dictionnaires-validation --primary-location-hint enam`
3. Copie le `uuid` affiché à `database_id`, dans `wrangler.jsonc`. Ce numéro n'est pas un secret.

Pour débrancher le jeu, vide `api` dans [valider/config.json](../../valider/config.json) : il passe en mode essai, le dit, et les réponses restent sur l'appareil.

## Lire les résultats

**Bilan public**, en lecture seule, refait une fois par jour (vers 19 h ou 20 h au Québec, à la première lecture) :

- toutes les langues : <https://dictionnaires.simonluckenuik.workers.dev/valider/bilan.csv>
- une seule langue : `bilan-vi.csv`, `bilan-prs.csv`, etc.
- une ligne de statistiques par langue : `statistiques.csv`

Dans Google Sheets : `=IMPORTDATA("https://dictionnaires.simonluckenuik.workers.dev/valider/bilan-vi.csv")`. Dans Excel : **Données > À partir du web**.

| État | Sens |
|---|---|
| *approuvé* | 3 personnes d'accord, aucune erreur signalée |
| *à trancher* | au moins une erreur signalée |
| *en cours* | pas encore assez de réponses |

Le jeu lit aussi ce bilan : il montre d'abord les mots déjà commencés par d'autres, sans le dire, pour les régler vite. Il ne montre plus un mot approuvé ou qui a 5 réponses.

La colonne *Suggestions* donne seulement leur nombre. **Le texte écrit par les joueurs n'est pas public**, car n'importe qui peut écrire n'importe quoi. Pour le lire : `npm run validation`, qui crée dans `dist/validation/` les corrections suggérées et les mots proposés.

Une « personne » est en fait un appareil, et n'importe qui peut envoyer des réponses : relis avant de corriger.

## Corriger le dictionnaire

- Mot approuvé de `data-overrides/<langue>.txt` : enlève le `?` au début de la ligne. Il disparaît du jeu.
- Mauvaise traduction du Wiktionnaire : ajoute-la à `data-overrides/remove-links.json`.
- Nouveau mot ou correction : ajoute une ligne dans `data-overrides/<langue>.txt`.

## Essayer sur son ordinateur

Après `npm run build`, lance `npx wrangler dev`. La base d'essai reste dans `.wrangler/`, et la vraie n'est pas touchée.
