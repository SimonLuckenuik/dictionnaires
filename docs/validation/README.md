# Recevoir les réponses du jeu de validation

Le jeu (`/valider/`) envoie les réponses à une feuille Google. À faire une seule fois, environ 5 minutes.

1. Crée une feuille sur [sheets.new](https://sheets.new) et donne-lui un nom.
2. Ouvre **Extensions > Apps Script**. Remplace tout le contenu par celui de [Code.gs](Code.gs), puis enregistre.
3. Choisis **Déployer > Nouveau déploiement**, type **Application Web** :
   - Exécuter en tant que : **Moi**
   - Qui a accès : **Tout le monde**
4. Autorise l'accès. Google avertit que l'application n'est pas validée, car c'est ton propre script : **Paramètres avancés > Accéder au projet**.
5. Copie l'adresse qui se termine par `/exec` dans [`valider/config.json`](../../valider/config.json), à `api`.
6. Publie une nouvelle version du dictionnaire. Le jeu est alors relié à la feuille.

Tant que `api` est vide, le jeu fonctionne en mode essai : il le dit, et les réponses restent sur l'appareil.

## Lire les résultats

- **Réponses** : une ligne par réponse. Ne la modifie pas.
- **Mots proposés** : les mots absents, avec leur traduction.
- **Bilan** : pour chaque mot, le nombre de personnes d'accord, les erreurs signalées et les suggestions. Menu **Dictionnaire > Mettre à jour le bilan**.
  - *approuvé* : 3 personnes d'accord, aucune erreur signalée
  - *à trancher* : au moins une erreur signalée
  - *en cours* : pas encore assez de réponses

Une « personne » est en fait un appareil. L'adresse du script est visible dans la page : n'importe qui peut envoyer des réponses, donc relis avant de corriger.

## Corriger le dictionnaire

- Mot approuvé de `data-overrides/<langue>.txt` : enlève le `?` au début de la ligne. Il disparaît du jeu.
- Mauvaise traduction du Wiktionnaire : ajoute-la à `data-overrides/remove-links.json`.
- Nouveau mot ou correction : ajoute une ligne dans `data-overrides/<langue>.txt`.

## Changer le script

Après une modification : **Déployer > Gérer les déploiements > Modifier > Nouvelle version**. L'adresse reste la même. Un *nouveau* déploiement donnerait une autre adresse.
