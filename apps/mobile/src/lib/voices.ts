// Enregistrements humains en wolof (wo) et pulaar (ff) pour la lecture à voix haute.
// Les téléphones n'ont pas de bonne voix de synthèse dans ces langues : on joue un vrai enregistrement quand il existe,
// sinon la voix française du téléphone. Textes à enregistrer : docs/VOIX-A-ENREGISTRER.md.
// Pour ajouter un enregistrement : déposer le fichier dans assets/voices/ puis, par exemple :
//   risque: { wo: require('../../assets/voices/wo/risque.mp3'), ff: require('../../assets/voices/ff/risque.mp3') },
export const CLIPS: Record<string, { wo?: number; ff?: number }> = {};
