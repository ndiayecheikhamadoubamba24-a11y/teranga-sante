// Libellés de l'interface. Le wolof (wo) et le pulaar (ff) sont des PREMIÈRES TRADUCTIONS : elles doivent être
// relues et corrigées par des locuteurs natifs (et les termes de santé validés par un soignant) avant diffusion.
// Les clés manquantes, et les textes longs des écrans, retombent sur le français.
export type Lang = 'fr' | 'wo' | 'ff';

const fr = {
  tagline: "S'informer • Se protéger\n• Avancer ensemble",
  baobiHello: 'Salut ! Je suis Baobi ! Bienvenue sur Teranga Santé !',
  chooseLang: 'Choisissez votre langue :',
  createProfile: 'Crée ton profil',
  createProfileSub: 'Choisis un pseudo et ton avatar',
  pseudo: 'Mon pseudo',
  pseudoHint: 'Pas ton vrai nom 😉 Juste un surnom.',
  acceptTerms: 'J’accepte les conditions d’utilisation.',
  accessories: 'Accessoires (optionnel)',
  letsGo: "C'est parti !",
  getTested: 'Je me fais\ndépister',
  playLearn: 'Je joue\net j’apprends',
  treatment: 'Je me soigne',
  home: 'Accueil',
  games: 'Jeux',
  map: 'Carte',
  me: 'Moi',
  tookRisk: 'J’ai pris un risque',
  doSelfTest: 'Faire un autotest',
  myFollowUp: 'Mon suivi',
  aNurse: 'Une infirmière',
  aQuestion: 'Une question ?',
  listen: 'Écouter',
  callNurse: 'Appeler une infirmière',
  baobiGreeting:
    'Salut ! Moi c’est Baobi 🌳 Raconte-moi ce qui te préoccupe, avec tes mots : écris, ou touche le micro et parle. ' +
    'Tu peux aussi choisir une image en dessous. Il n’y a pas de mauvaise question, et personne ne saura qui tu es.',
  askPlaceholder: 'Écris ce que tu ressens ou ta question…',
  topicRisk: 'J’ai pris un risque',
  topicTest: 'Faire le test',
  topicProtect: 'Me protéger',
  topicPositive: 'Je suis positif',
  topicTreatment: 'Le traitement',
  topicFear: 'J’ai peur',
  listening: 'Je t’écoute… parle maintenant',
};

type Dict = typeof fr;

// Wolof — première traduction, à relire.
const wo: Partial<Dict> = {
  tagline: 'Xam • Aar sa bopp\n• Ànd jëm kanam',
  baobiHello: 'Salaamaalekum ! Maa ngi tudd Baobi ! Dalal ak jàmm ci Teranga Santé !',
  chooseLang: 'Tànnal sa làkk :',
  createProfile: 'Sosal sa profil',
  createProfileSub: 'Tànnal ab tur ak sa nataal',
  pseudo: 'Sama tur',
  pseudoHint: 'Du sa tur bu dëgg 😉 Ab sant rekk.',
  acceptTerms: 'Nangu naa sàrti jëfandikoo app bi.',
  letsGo: 'Nañu dem !',
  getTested: 'Saytu\nsama bopp',
  playLearn: 'Fo ak\njàng',
  treatment: 'Damay faju',
  home: 'Kër',
  games: 'Fo',
  map: 'Kart',
  me: 'Man',
  tookRisk: 'Def naa lu am njàqare',
  doSelfTest: 'Def autotest',
  myFollowUp: 'Sama topp',
  aNurse: 'Ab infirmiyeer',
  aQuestion: 'Am nga laaj ?',
  listen: 'Déglu',
  callNurse: 'Woo infirmiyeer',
  baobiGreeting:
    'Salaamaalekum ! Maa ngi tudd Baobi 🌳 Wax ma li la soxal, ak say kàddu : bindal, walla bësal mikro bi te wax. ' +
    'Mën nga it tànn ab nataal ci suuf. Amul laaj bu bon, te kenn du xam ki nga doon.',
  askPlaceholder: 'Bindal sa laaj walla li ngay yëg…',
  topicRisk: 'Def naa lu am njàqare',
  topicTest: 'Def test',
  topicProtect: 'Aar sama bopp',
  topicPositive: 'Am naa VIH',
  topicTreatment: 'Garab gi',
  topicFear: 'Dama tiit',
  listening: 'Maa ngi lay déglu… waxal leegi',
};

// Pulaar — première traduction, à relire.
const ff: Partial<Dict> = {
  tagline: 'Humpito • Reen hoore maa\n• Yahen yeeso kawral',
  baobiHello: 'No mbaɗɗaa ! Ko miin woni Baobi ! Bisimillaahi e Teranga Santé !',
  chooseLang: 'Suɓo ɗemngal maa :',
  createProfile: 'Sos profil maa',
  createProfileSub: 'Suɓo innde e natal maa',
  pseudo: 'Innde am',
  pseudoHint: 'Wonaa innde maa goonga 😉 Innde fijirde tan.',
  acceptTerms: 'Mi jaɓii sarɗiiji kuutorgal ngal.',
  letsGo: 'En njahee !',
  getTested: 'Ƴeewtaade\nɓandu am',
  playLearn: 'Fijde e\nekkitaade',
  treatment: 'Mi safrotoo',
  home: 'Galle',
  games: 'Fijirɗe',
  map: 'Karte',
  me: 'Miin',
  tookRisk: 'Mi waɗii ko hulɓinii',
  doSelfTest: 'Waɗde autotest',
  myFollowUp: 'Rewindaade am',
  aNurse: 'Infirmiyeer',
  aQuestion: 'A woodi naamnal ?',
  listen: 'Heɗo',
  callNurse: 'Noddu infirmiyeer',
  baobiGreeting:
    'No mbaɗɗaa ! Ko miin woni Baobi 🌳 Wiy kam ko haljini ma, e konnguɗi maa : winndu, walla ñoƴƴu mikro o, haalaa. ' +
    'A waawi kadi suɓaade natal les. Alaa naamnal bonngal, hay gooto anndataa ko an woni.',
  askPlaceholder: 'Winndu naamnal maa walla ko kaaldataa…',
  topicRisk: 'Mi waɗii ko hulɓinii',
  topicTest: 'Waɗde test',
  topicProtect: 'Reende hoore am',
  topicPositive: 'Mi woodi VIH',
  topicTreatment: 'Safaara',
  topicFear: 'Mi hulii',
  listening: 'Ina mi heɗaade ma… haal jooni',
};

const dicts: Record<Lang, Partial<Dict>> = { fr, wo, ff };

export function translate(lang: Lang, key: keyof Dict): string {
  return dicts[lang][key] ?? fr[key];
}
export type I18nKey = keyof Dict;
