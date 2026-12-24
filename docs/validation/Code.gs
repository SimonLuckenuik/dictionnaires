/**
 * Reçoit les réponses du jeu de validation et les range dans cette feuille Google.
 * Installation : voir README.md dans le même dossier.
 */
const FEUILLES = {
  reponses: ['Réponses', ['Date', 'Langue', 'Français', 'Nature', 'Traduction', 'Réponse', 'Suggestion', 'Appareil']],
  mots: ['Mots proposés', ['Date', 'Langue', 'Français', 'Traduction', 'Note', 'Appareil']],
  bilan: ['Bilan', ['Langue', 'Français', 'Nature', 'Traduction', 'Juste', 'À corriger', 'Ne sait pas', 'Suggestions', 'État']],
};
const REPONSES = { ok: 'juste', fix: 'à corriger', skip: 'ne sait pas' };
/** Nombre de personnes d'accord pour approuver un mot, sans aucune erreur signalée. */
const APPROBATIONS = 3;

function doPost(e) {
  const recu = JSON.parse(e.postData.contents);
  if (!Array.isArray(recu.answers) || recu.answers.length > 100) throw new Error('Envoi invalide');
  const date = new Date();
  const appareil = texte(recu.device);
  const reponses = [];
  const mots = [];
  recu.answers.forEach((a) => {
    if (a.kind === 'new') mots.push([date, texte(a.lang), texte(a.fr), texte(a.tr), texte(a.note), appareil]);
    else if (REPONSES[a.verdict])
      reponses.push([date, texte(a.lang), texte(a.fr), texte(a.pos), texte(a.tr), REPONSES[a.verdict], texte(a.suggestion), appareil]);
  });
  const verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    ajouter('reponses', reponses);
    ajouter('mots', mots);
    SpreadsheetApp.flush();
  } finally {
    verrou.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

/** L'apostrophe garde le texte tel quel : une réponse ne peut pas devenir une formule. */
function texte(valeur) {
  const t = String(valeur == null ? '' : valeur).trim().slice(0, 300);
  return t ? "'" + t : '';
}

function feuille(nom) {
  const [titre, colonnes] = FEUILLES[nom];
  const classeur = SpreadsheetApp.getActiveSpreadsheet();
  let f = classeur.getSheetByName(titre);
  if (!f) {
    f = classeur.insertSheet(titre);
    f.getRange(1, 1, 1, colonnes.length).setValues([colonnes]).setFontWeight('bold');
    f.setFrozenRows(1);
  }
  return f;
}

function ajouter(nom, lignes) {
  if (!lignes.length) return;
  const f = feuille(nom);
  f.getRange(f.getLastRow() + 1, 1, lignes.length, lignes[0].length).setValues(lignes);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Dictionnaire').addItem('Mettre à jour le bilan', 'mettreAJourBilan').addToUi();
}

/** Refait la feuille Bilan : une ligne par mot. */
function mettreAJourBilan() {
  const lignes = bilan(feuille('reponses').getDataRange().getValues().slice(1));
  const f = feuille('bilan');
  if (f.getLastRow() > 1) f.getRange(2, 1, f.getLastRow() - 1, f.getLastColumn()).clearContent();
  if (lignes.length) f.getRange(2, 1, lignes.length, lignes[0].length).setValues(lignes);
}

/** Seule la dernière réponse d'un appareil compte pour un mot : un envoi répété ne change donc rien. */
function bilan(reponses) {
  const dernieres = new Map();
  reponses.forEach((r) => dernieres.set([r[1], r[2], r[3], r[4], r[7]].join('|'), r));
  const mots = new Map();
  dernieres.forEach((r) => {
    const cle = [r[1], r[2], r[3], r[4]].join('|');
    if (!mots.has(cle)) mots.set(cle, { mot: r.slice(1, 5), juste: 0, erreur: 0, passe: 0, suggestions: new Map() });
    const m = mots.get(cle);
    if (r[5] === REPONSES.ok) m.juste++;
    else if (r[5] === REPONSES.fix) m.erreur++;
    else m.passe++;
    const s = String(r[6]).trim();
    if (r[5] === REPONSES.fix && s) m.suggestions.set(s, (m.suggestions.get(s) || 0) + 1);
  });
  return [...mots.values()]
    .sort((a, b) => b.erreur - a.erreur || b.juste - a.juste)
    .map((m) => [
      ...m.mot.map(texte),
      m.juste,
      m.erreur,
      m.passe,
      texte([...m.suggestions].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} (${n})`).join(', ')),
      m.erreur ? 'à trancher' : m.juste >= APPROBATIONS ? 'approuvé' : 'en cours',
    ]);
}
