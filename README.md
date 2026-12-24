<p align="center"><img src="public/icon-192.png" width="96" alt=""></p>

# Dictionnaire

**[Français](#français) · [English](#english)**

---

## Français

Un dictionnaire multilingue gratuit, conçu pour les élèves du primaire et du secondaire au Québec. Il fonctionne sans Internet, comprend les mots mal écrits et est pensé pour être accessible à tous.

> **État du projet :** prototype. Les traductions proviennent du Wiktionnaire, écrit par des bénévoles, et n'ont pas été vérifiées par une équipe linguistique.

**Essayer en ligne :** https://dictionnaires.simonluckenuik.workers.dev

### À qui s'adresse-t-il?

- Aux élèves, y compris ceux qui apprennent encore le français.
- Aux élèves en situation de handicap.
- Au personnel enseignant et aux équipes informatiques des écoles.

### Ce qu'il fait

- **Langues :** français, anglais, espagnol et arabe. À l'essai, pas encore vérifiés : **chinois mandarin, dari, persan, portugais, roumain, russe, ukrainien et vietnamien**.
- **Plus de 420 000 mots français**, avec des mots québécois comme *dépanneur*, *tuque* et *cégep*.
- **Recherche tolérante :** `elehpant` trouve *éléphant*, `farmasi` trouve *pharmacie*, `chevaux` trouve *cheval*.
- **Sens séparés :** *avocat* (le fruit) et *avocat* (le métier) ne sont pas mélangés.
- **Affichage au choix :** taille du texte, couleurs, contraste élevé, espacement, police et mode simple.
- **Lecture à voix haute**, si l'appareil a une voix pour la langue.
- **Interface** en français, anglais, espagnol et arabe.

### Installation

Tous les fichiers sont dans les [versions publiées](https://github.com/SimonLuckenuik/dictionnaires/releases/latest).

| Fichier | Pour qui | Comment faire |
|---|---|---|
| `dictionnaire-….zip` | Ordinateurs Windows et Mac | **Extraire** le ZIP, garder tout le dossier, puis ouvrir `dictionnaire.html` |
| `dictionnaire-simple-….html` | Quand un seul fichier est possible | Ouvrir le fichier. Vocabulaire réduit aux mots courants |
| `dictionnaire-examens-….zip` | Épreuves ministérielles | Voir ci-dessous |
| `dictionnaire-site-web-….zip` | Équipes informatiques | Héberger le contenu comme site web statique. L'application peut ensuite être installée, fonctionne hors connexion et se met à jour. C'est la version conseillée pour les Chromebooks |

Il faut un navigateur récent : Chrome ou Edge 111, Safari 16.4, Firefox 128, ou une version plus récente. Le dictionnaire a été testé sous Windows avec Chrome et Edge, mais **pas encore sur Mac ni sur Chromebook**.

### Éditions pour les épreuves

| Édition | Contenu |
|---|---|
| Bilingue | Traduction de mots et d'expressions, **sans aucune définition** |
| Français seulement | Définitions en français, **sans aucune traduction** |

Le contenu interdit est absent des fichiers. Ces éditions bloquent les connexions et n'enregistrent pas les recherches. Elles ont été conçues à partir de l'annexe de l'[Info-Sanction 21-22-11](docs/reference/info-sanction-21-22-11-outils-numeriques.md).

**Elles ne sont pas approuvées par le ministère de l'Éducation.** L'école doit vérifier que l'outil est permis pour l'épreuve et appliquer les mesures de surveillance exigées.

Pour s'exercer en classe, la version normale offre aussi un **mode entraînement** dans les réglages. Il suit les mêmes règles, mais il ne convient pas à une vraie épreuve, car on peut le quitter.

### Accessibilité et vie privée

L'objectif est la norme WCAG 2.2, niveau AA. Des tests automatiques vérifient l'accessibilité, les contrastes (aussi pour le daltonisme) et l'utilisation au clavier. Les essais avec de vrais lecteurs d'écran restent à faire.

Aucun compte, aucune publicité, aucun suivi. Les recherches restent sur l'appareil.

### Contribuer

- **Signaler une erreur ou un mot inapproprié :** [ouvrir un signalement](https://github.com/SimonLuckenuik/dictionnaires/issues).
- **Vous parlez une des langues à l'essai?** Des listes à vérifier existent pour le [dari](data-overrides/prs.txt), le [vietnamien](data-overrides/vi.txt), le [persan](data-overrides/fa.txt), l'[ukrainien](data-overrides/uk.txt) et le [chinois](data-overrides/zh.txt).
- **Ajouter une langue :** [guide](docs/adding-a-language.md) (en anglais).
- **Développement :** [AGENTS.md](AGENTS.md), [REQUIREMENTS.md](REQUIREMENTS.md) et [CHANGELOG.md](CHANGELOG.md) (en anglais).

### Sources et licence

Les données viennent du [Wiktionnaire](https://fr.wiktionary.org), extraites par [Kaikki.org](https://kaikki.org), sous licence [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). Les dictionnaires produits ici sont offerts sous la même licence. Certains mots en dari viennent du [Wiktionary anglais](https://en.wiktionary.org), sous la même licence.

Le code est offert sous la licence libre [GNU GPL 3.0 ou ultérieure](LICENSE). Les écoles peuvent utiliser, copier et modifier le dictionnaire gratuitement. Toute version modifiée qui est distribuée doit rester libre et en indiquer la source.

---

## English

A free multilingual dictionary designed for elementary and high school students in Quebec. It works without the Internet, understands misspelled words and aims to be accessible to everyone.

> **Project status:** prototype. Translations come from the French Wiktionary, which is written by volunteers, and have not been checked by a language team.

**Try it online:** https://dictionnaires.simonluckenuik.workers.dev

### Who is it for?

- Students, including those still learning French.
- Students with disabilities.
- Teachers and school IT teams.

### What it does

- **Languages:** French, English, Spanish and Arabic. As trials, not reviewed yet: **Dari, Mandarin Chinese, Persian, Portuguese, Romanian, Russian, Ukrainian and Vietnamese**.
- **More than 420,000 French words**, including Quebec words such as *dépanneur*, *tuque* and *cégep*.
- **Forgiving search:** `elehpant` finds *éléphant*, `farmasi` finds *pharmacie*, `chevaux` finds *cheval*.
- **Separate meanings:** *avocat* (avocado) and *avocat* (lawyer) are not mixed up.
- **Adjustable display:** text size, colours, high contrast, spacing, font and a simple mode.
- **Read aloud**, when the device has a voice for the language.
- **Interface** in French, English, Spanish and Arabic.

### Installation

All files are in the [published releases](https://github.com/SimonLuckenuik/dictionnaires/releases/latest).

| File | For | What to do |
|---|---|---|
| `dictionnaire-….zip` | Windows and Mac computers | **Extract** the ZIP, keep the whole folder, then open `dictionnaire.html` |
| `dictionnaire-simple-….html` | When only one file is possible | Open the file. Its vocabulary is limited to common words |
| `dictionnaire-examens-….zip` | Ministry exams | See below |
| `dictionnaire-site-web-….zip` | IT teams | Host the contents as a static website. The app can then be installed, works offline and updates itself. This is the recommended version for Chromebooks |

A recent browser is needed: Chrome or Edge 111, Safari 16.4, Firefox 128, or later. The dictionary has been tested on Windows with Chrome and Edge, but **not yet on Mac or Chromebook**.

### Exam editions

| Edition | Contents |
|---|---|
| Bilingual | Translates words and expressions, **with no definitions** |
| French only | Definitions in French, **with no translation** |

The files do not contain the forbidden content at all. These editions block connections and do not save searches. They were designed from the appendix to [Info-Sanction 21-22-11](docs/reference/info-sanction-21-22-11-outils-numeriques.md) (in French).

**They are not approved by the Ministère de l'Éducation.** The school must check that the tool is allowed for the exam and apply the required supervision measures.

For practice in class, the everyday version also has a **practice mode** in the settings. It follows the same rules, but is not suitable for a real exam because students can leave it.

### Accessibility and privacy

The goal is WCAG 2.2 level AA. Automated tests check accessibility, contrast (including for colour blindness) and keyboard use. Testing with real screen readers remains to be done.

No accounts, no ads, no tracking. Searches stay on the device.

### Contributing

- **Report a mistake or an unsuitable word:** [open an issue](https://github.com/SimonLuckenuik/dictionnaires/issues).
- **Do you speak one of the trial languages?** There are lists to review for [Dari](data-overrides/prs.txt), [Vietnamese](data-overrides/vi.txt), [Persian](data-overrides/fa.txt), [Ukrainian](data-overrides/uk.txt) and [Chinese](data-overrides/zh.txt).
- **Add a language:** [guide](docs/adding-a-language.md).
- **Development:** [AGENTS.md](AGENTS.md), [REQUIREMENTS.md](REQUIREMENTS.md) and [CHANGELOG.md](CHANGELOG.md).

### Sources and licence

Data comes from the [French Wiktionary](https://fr.wiktionary.org), extracted by [Kaikki.org](https://kaikki.org), under the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) licence. The dictionaries produced here are available under the same licence. Some Dari words come from the [English Wiktionary](https://en.wiktionary.org), under the same licence.

The code is free software under the [GNU GPL 3.0 or later](LICENSE). Schools may use, copy and modify the dictionary at no cost. Any modified version that is distributed must stay free and name its source.
