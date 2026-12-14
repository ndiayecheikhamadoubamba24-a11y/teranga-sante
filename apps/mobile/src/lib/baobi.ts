// Baobi hors ligne : réponses écrites à l'avance et vérifiées, choisies par mots-clés.
// Fonctionne sans serveur ni Internet ; l'IA (fonction ai-chat) prend le relais quand elle est disponible.
// Textes à faire relire par un soignant. Aucune donnée n'est envoyée : tout se passe sur le téléphone.

export type BaobiAction = 'none' | 'centres' | 'infirmieres' | 'reserver' | 'jeu' | 'urgence';
type Intent = { id: string; words: string[]; reply: string; action: BaobiAction; weight?: number };

// Minuscules, sans accents ni apostrophes typographiques, pour comparer sans tenir compte des fautes courantes.
export const norm = (s: string) =>
  ` ${s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ')} `;

const INTENTS: Intent[] = [
  // ---------- Urgences (priorité haute) ----------
  {
    id: 'detresse', weight: 3, action: 'urgence',
    words: ['suicide', 'me tuer', 'mourir', 'en finir', 'plus envie de vivre', 'je veux mourir', 'me faire du mal', 'viol', 'violee', 'viole', 'force', 'agresse', 'frappe', 'battu'],
    reply: 'Je suis vraiment désolé que tu vives ça, et merci de me le dire 💚 Tu n’es pas seul·e. Si tu es en danger maintenant, appelle le SAMU au 1515. Après une agression sexuelle, va le plus vite possible dans un centre de santé : un traitement d’urgence peut te protéger, idéalement dans les premières heures et au plus tard dans les 72 heures. Une infirmière peut aussi t’écouter tout de suite, sans connaître ton nom.',
  },
  {
    id: 'risque', weight: 2.5, action: 'urgence',
    words: ['sans capote', 'sans preservatif', 'capote a craque', 'capote craque', 'capote dechire', 'preservatif a craque', 'preservatif casse', 'capote cassee', 'rapport non protege', 'pas protege', 'hier soir', 'cette nuit', 'ce matin', 'avant hier', 'rapport a risque', 'j ai peur d etre contamine', 'pris un risque', 'tpe', 'traitement d urgence', 'post exposition', 'aiguille', 'seringue'],
    reply: 'Merci de m’en parler, tu as bien fait. Si le rapport date de moins de 72 heures (3 jours), va TOUT DE SUITE dans un centre de santé ou aux urgences : un traitement d’urgence (le TPE) peut empêcher l’infection, et plus il commence tôt, mieux il marche. Tu peux aussi voir combien de temps il te reste dans l’application.',
  },
  // ---------- Transmission ----------
  {
    id: 'bisou', weight: 2.5, action: 'jeu',
    words: ['bisou', 'bise', 'embrasser', 'embrasse', 'salive', 'baiser', 'langue'],
    reply: 'Bonne nouvelle : le VIH ne se transmet pas par les bisous ni par la salive 😊 Il se transmet par le sang, le sperme, les sécrétions vaginales et le lait maternel. Embrasser quelqu’un ne présente aucun risque.',
  },
  {
    id: 'quotidien', weight: 2, action: 'jeu',
    words: ['moustique', 'repas', 'manger', 'plat', 'verre', 'boire', 'toilette', 'wc', 'piscine', 'serrer la main', 'toucher', 'calin', 'sueur', 'transpiration', 'tousse', 'eternue', 'dormir', 'lit', 'vetement', 'serviette'],
    reply: 'Non, aucun risque : le VIH ne se transmet ni par les moustiques, ni en partageant un repas ou un verre, ni par les toilettes, la piscine, la sueur, une poignée de main ou un câlin. On peut vivre, manger et dormir à côté d’une personne qui a le VIH sans aucun danger.',
  },
  {
    id: 'transmission', action: 'none',
    words: ['comment on attrape', 'comment on l attrape', 'se transmet', 'transmission', 'transmis', 'attraper', 'contamine', 'contaminer', 'contracter', 'fellation', 'sucer', 'oral', 'sodomie', 'anal', 'regles'],
    reply: 'Le VIH se transmet surtout lors de rapports sexuels sans préservatif (vaginaux ou anaux, plus rarement oraux), par le sang (seringues ou objets coupants partagés) et de la mère à l’enfant pendant la grossesse, l’accouchement ou l’allaitement, si la maman n’est pas traitée. Le préservatif et le dépistage régulier sont tes meilleurs alliés.',
  },
  {
    id: 'symptomes', action: 'centres',
    words: ['symptome', 'signe', 'bouton', 'fievre', 'fatigue', 'maigri', 'maigrir', 'diarrhee', 'je me sens malade', 'comment savoir', 'comment je sais', 'ca se voit', 'se voit'],
    reply: 'Souvent, le VIH ne donne aucun signe pendant des années : on peut se sentir très bien et l’avoir. Les petits signes du début (fièvre, fatigue, boutons) ressemblent à une grippe et ne prouvent rien. La seule façon de savoir, c’est de faire un test. Il est gratuit et confidentiel.',
  },
  {
    id: 'fenetre', action: 'centres',
    words: ['combien de temps', 'apres combien', 'quand faire le test', 'delai', 'trop tot', 'fiable', 'fenetre', '3 mois', 'trois mois', '6 semaines'],
    reply: 'Après un risque, un test peut ne pas encore voir une infection très récente : selon le test, il faut attendre entre 6 semaines et 3 mois pour un résultat sûr. Tu peux faire un premier test maintenant, puis le refaire plus tard. Et si le risque date de moins de 72 heures, va d’abord au centre pour le traitement d’urgence.',
  },
  // ---------- Prévention ----------
  {
    id: 'preservatif', action: 'centres',
    words: ['preservatif', 'capote', 'condom', 'kondom', 'se proteger', 'me proteger', 'protection', 'protege'],
    reply: 'Le préservatif, utilisé à chaque rapport et du début à la fin, protège du VIH et de la plupart des IST. Vérifie la date, ouvre l’emballage avec les doigts (pas avec les dents) et utilise du lubrifiant à base d’eau si besoin. Les centres de santé en donnent souvent gratuitement.',
  },
  {
    id: 'prep', action: 'infirmieres',
    words: ['prep', 'pre exposition', 'pilule contre le vih', 'medicament pour se proteger', 'comprime pour se proteger'],
    reply: 'La PrEP est un médicament qui protège du VIH avant une exposition, pour les personnes souvent exposées. Ce n’est pas un vaccin : elle se prend sur prescription, avec un test et un suivi régulier en centre. Elle ne protège pas des autres IST, donc le préservatif reste utile. Une infirmière peut te dire si elle est faite pour toi.',
  },
  {
    id: 'vaccin', action: 'jeu',
    words: ['vaccin', 'guerir', 'guerison', 'gueri', 'remede', 'tradipraticien', 'marabout', 'plante', 'medicament traditionnel'],
    reply: 'Il n’existe pas encore de vaccin ni de remède qui guérit le VIH, et aucune plante ni marabout ne peut le soigner : méfie-toi de ces promesses. Par contre, le traitement (les ARV) est très efficace : bien pris, il contrôle le virus et permet de vivre longtemps et en bonne santé.',
  },
  // ---------- Dépistage ----------
  {
    id: 'depister', action: 'reserver',
    words: ['depistage', 'depister', 'faire un test', 'faire le test', 'me tester', 'test vih', 'ou aller', 'centre', 'hopital', 'clinique', 'rendez vous', 'rdv', 'reserver'],
    reply: 'Tu peux te faire dépister gratuitement et de façon confidentielle dans un centre. Dans l’application, tu choisis un centre proche et un créneau, et tu reçois un code : à l’accueil, ce code remplace ton nom.',
  },
  {
    id: 'anonyme', action: 'reserver',
    words: ['anonyme', 'confidentiel', 'secret', 'quelqu un saura', 'on va savoir', 'reconnu', 'voisin', 'mes parents vont savoir', 'ma famille', 'honte', 'peur qu on me voie', 'nom'],
    reply: 'Ta démarche reste confidentielle : les soignants sont tenus au secret médical, et ton résultat n’est donné qu’à toi. Dans Teranga Santé, tu n’as ni nom ni numéro à donner : un code suffit pour ton rendez-vous. Personne n’a besoin de savoir, sauf si tu le choisis.',
  },
  {
    id: 'prix', weight: 1.5, action: 'centres',
    words: ['prix', 'cout', 'coute', 'combien ca coute', 'payer', 'gratuit', 'argent', 'cher', 'xalis', 'francs', 'fcfa'],
    reply: 'Le dépistage du VIH est gratuit au Sénégal, et le traitement (les ARV) aussi. Tu n’as pas besoin d’argent pour prendre soin de ta santé.',
  },
  {
    id: 'autotest', action: 'centres',
    words: ['autotest', 'auto test', 'test a la maison', 'test chez moi', 'kit', 'oral quick', 'trait', 'deux traits', 'un trait', 'reactif'],
    reply: 'L’autotest se fait chez toi en 20 minutes, avec un peu de salive ou une goutte de sang selon le modèle. Un seul trait au contrôle (C) : pas de VIH détecté. Deux traits, même pâles : il faut confirmer au centre, ce n’est pas encore un diagnostic. Pas de trait au contrôle : le test n’a pas marché. L’application te guide pas à pas.',
  },
  // ---------- Résultat et vie avec le VIH ----------
  {
    id: 'positif', weight: 1.5, action: 'infirmieres',
    words: ['positif', 'positive', 'seropositif', 'seropositive', 'j ai le vih', 'j ai le sida', 'resultat positif', 'test positif', 'je suis infecte', 'diagnostique'],
    reply: 'Tu n’es pas seul·e, et c’est normal d’avoir peur. Aujourd’hui le VIH se soigne très bien : le traitement est gratuit, et plus on commence tôt, mieux c’est. Si c’était un autotest, fais confirmer le résultat au centre. Une infirmière peut t’accompagner dès maintenant, sans connaître ton nom. Regarde aussi « Après mon test » dans l’onglet Moi.',
  },
  {
    id: 'negatif', action: 'centres',
    words: ['negatif', 'negative', 'resultat negatif', 'test negatif'],
    reply: 'Super nouvelle 🎉 Attention quand même : si ton dernier risque date de moins de 3 mois, refais un test plus tard pour être sûr·e. Pour rester négatif : préservatif à chaque rapport, et parle de la PrEP à une infirmière si tu es souvent exposé·e.',
  },
  {
    id: 'traitement', action: 'infirmieres',
    words: ['traitement', 'arv', 'antiretro', 'medicament', 'comprime', 'oublie', 'oubli', 'effets secondaires', 'arreter le traitement', 'charge virale', 'bilan'],
    reply: 'Le traitement (les ARV) se prend tous les jours, à peu près à la même heure, et il est gratuit. Ne l’arrête jamais sans en parler à ton équipe de soins, même si tu te sens bien. En cas d’oubli ou d’effet gênant, demande conseil à une infirmière. Dans l’app, « Je me soigne » te rappelle ta prise discrètement.',
  },
  {
    id: 'iei', action: 'none',
    words: ['indetectable', 'intransmissible', 'i i', 'u u', 'transmettre a mon partenaire', 'contaminer mon partenaire'],
    reply: 'Avec un traitement bien suivi, la quantité de virus dans le sang devient si basse qu’on ne la détecte plus : on dit « indétectable ». Une personne indétectable ne transmet pas le VIH lors des rapports sexuels. C’est prouvé scientifiquement : indétectable = intransmissible.',
  },
  {
    id: 'vivre', action: 'infirmieres',
    words: ['vivre avec', 'esperance de vie', 'mourir du sida', 'se marier', 'marier', 'mariage', 'avoir des enfants', 'enfant', 'bebe', 'enceinte', 'grossesse', 'allaiter', 'travailler', 'avenir'],
    reply: 'Oui, avec le VIH on peut vivre longtemps, travailler, se marier et avoir des enfants en bonne santé. Avec un traitement bien suivi, une maman peut éviter presque à coup sûr de transmettre le virus à son bébé. Une infirmière peut t’accompagner pour chaque projet.',
  },
  {
    id: 'annoncer', action: 'infirmieres',
    words: ['dire a mon partenaire', 'annoncer', 'prevenir mon partenaire', 'mon copain', 'ma copine', 'mon mari', 'ma femme', 'ma copine', 'partenaire'],
    reply: 'Parler à son ou sa partenaire, ce n’est pas facile, et tu choisis le bon moment. Une infirmière peut t’aider à préparer ce moment. Dans l’app, « Prévenir un partenaire » te propose un message bienveillant que tu envoies toi-même, de ton téléphone.',
  },
  {
    id: 'sida', action: 'jeu',
    words: ['difference vih sida', 'vih et sida', 'c est quoi le sida', 'c est quoi le vih', 'sida c est quoi', 'vih c est quoi', 'definition'],
    reply: 'Le VIH est le virus. Le sida est le stade avancé de la maladie, quand le virus a beaucoup affaibli les défenses du corps, faute de traitement. Aujourd’hui, avec les ARV, une personne qui a le VIH n’arrive généralement jamais au stade sida.',
  },
  {
    id: 'ist', action: 'centres',
    words: ['ist', 'mst', 'infection sexuelle', 'chlamydia', 'gonorrhee', 'chaude pisse', 'chaudepisse', 'syphilis', 'herpes', 'hepatite', 'ecoulement', 'brule', 'brulure', 'demange', 'pertes'],
    reply: 'Brûlures, écoulements, démangeaisons ou boutons au niveau du sexe peuvent être le signe d’une IST (infection sexuellement transmissible). La plupart se soignent facilement, mais il faut consulter : ne prends pas de médicament sans avis. Le préservatif protège de la plupart des IST.',
  },
  // ---------- Émotions et application ----------
  {
    id: 'peur', action: 'infirmieres',
    words: ['peur', 'stresse', 'stress', 'angoisse', 'inquiet', 'inquiete', 'panique', 'j arrive pas a dormir', 'triste', 'seul', 'seule', 'deprime', 'tiit', 'ragal'],
    reply: 'C’est normal d’avoir peur, et tu as bien fait d’en parler 💚 Respire doucement : tu n’es pas seul·e. Le plus important, c’est de savoir où tu en es, et ça se fait simplement. Dans l’app, « Ça va ? » propose une respiration guidée, et une infirmière peut t’écouter sans jugement.',
  },
  {
    id: 'infirmiere', action: 'infirmieres',
    words: ['infirmiere', 'docteur', 'medecin', 'parler a quelqu un', 'soignant', 'conseiller', 'aide moi', 'besoin d aide'],
    reply: 'Bien sûr : une vraie infirmière peut te répondre, sans jamais connaître ton nom. Choisis-en une près de chez toi et écris-lui.',
  },
  {
    id: 'jeu', action: 'jeu',
    words: ['jeu', 'quiz', 'jouer', 'vrai ou faux', 'apprendre', 'rumeur'],
    reply: 'Avec plaisir 😄 Le Vrai ou Faux démonte les rumeurs sur le VIH en une minute, avec une explication à chaque réponse. Tu gagnes des points pour ta région !',
  },
  // ---------- Politesse ----------
  {
    id: 'salut', action: 'none', weight: 0.6,
    words: ['salut', 'bonjour', 'bonsoir', 'hello', 'coucou', 'salam', 'asalamaleykoum', 'nanga def', 'na nga def', 'ca va', 'cava'],
    reply: 'Salut 👋 Je vais bien, merci ! Je suis là pour répondre à tes questions sur le VIH, le dépistage, la protection ou le traitement, sans jugement. Qu’est-ce qui te préoccupe ?',
  },
  {
    id: 'merci', action: 'none', weight: 0.6,
    words: ['merci', 'jerejef', 'jerejeff', 'diarama', 'thanks', 'cool', 'super', 'top'],
    reply: 'Avec plaisir 💚 Prends soin de toi. Si tu as une autre question, je suis là, à toute heure.',
  },
];

const FALLBACK = {
  id: 'fallback',
  action: 'infirmieres' as BaobiAction,
  reply: 'Je ne suis pas sûr d’avoir bien compris 🌱 Tu peux me parler de dépistage, d’autotest, de préservatif, de PrEP, d’un risque récent, d’un résultat ou du traitement. Pour une question sur ta situation personnelle, le mieux est d’écrire à une infirmière.',
};

const YES = /^ (oui|ok|okay|d accord|daccord|waaw|wao|yes|vas y|go|stp|svp|je veux|oui stp) $/;

/** Choisit la réponse la plus adaptée. `lastAction` sert à comprendre un simple « oui ». */
export function baobiReply(text: string, lastAction: BaobiAction = 'none'): { id: string; reply: string; action: BaobiAction } {
  const s = norm(text);
  if (YES.test(s) && lastAction !== 'none') {
    return { id: 'oui', action: lastAction, reply: 'D’accord ! Touche le bouton juste en dessous, je t’y emmène 👇' };
  }
  let best: Intent | null = null;
  let bestScore = 0;
  for (const it of INTENTS) {
    let score = 0;
    for (const w of it.words) {
      const k = norm(w);
      // mot entier (ou expression) ; les mots de 5 lettres et plus acceptent aussi un début de mot (« depist » → dépistage)
      const plural = k.trimEnd() + 's ';
      if (s.includes(k) || s.includes(plural)) score += k.trim().includes(' ') ? 2 : 1;
      else if (k.trim().length >= 5 && s.includes(' ' + k.trim().slice(0, -1))) score += 0.6;
    }
    score *= it.weight ?? 1;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return best ? { id: best.id, reply: best.reply, action: best.action } : FALLBACK;
}
