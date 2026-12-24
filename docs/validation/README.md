# Recevoir les réponses du jeu de validation

Le jeu (`/valider/`) envoie les réponses à [worker/index.ts](../../worker/index.ts), qui les range dans une base Cloudflare D1. Le forfait gratuit suffit.

Tant que la base n'est pas branchée, le jeu fonctionne en mode essai : il le dit, et les réponses restent sur l'appareil.

## Brancher la base (une seule fois)

1. Dans le dossier du projet, connecte-toi à Cloudflare : `npx wrangler login`
2. Crée la base : `npx wrangler d1 create dictionnaires-validation`. Si la commande propose de modifier la configuration, réponds non. Elle affiche un `database_id`.
3. Dans [wrangler.jsonc](../../wrangler.jsonc), enlève le `//` devant la ligne `d1_databases` et colle le `database_id`. Ce numéro n'est pas un secret.
4. Dans Cloudflare, ouvre **My Profile > API Tokens**, modifie le jeton utilisé par les publications du projet et ajoute la permission **Account > D1 > Edit**. Il ne l'a pas par défaut, et la publication du site pourrait échouer.
5. Dans [valider/config.json](../../valider/config.json), mets `"api": "reponses"`.
6. Publie une nouvelle version du dictionnaire.

Les tables se créent toutes seules à la première réponse.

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

Après `npm run build`, décommente la ligne `d1_databases` (n'importe quel `database_id` convient), puis lance `npx wrangler dev`. La base d'essai reste dans `.wrangler/`.
