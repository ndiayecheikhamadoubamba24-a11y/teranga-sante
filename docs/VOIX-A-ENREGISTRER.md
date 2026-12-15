# Voix à enregistrer en wolof et en pulaar

Le bouton **🔊 Écouter** lit les écrans à voix haute pour les personnes qui lisent peu ou pas.
En français, c'est la voix du téléphone (hors ligne, rien n'est envoyé). Les téléphones n'ont pas
de bonne voix en wolof ni en pulaar : il faut donc **de vrais enregistrements**, par une voix humaine.
Quand la langue de l'app est le wolof ou le pulaar et que l'enregistrement existe, l'app le joue ;
sinon elle lit le texte français.

## Le plus simple : depuis l'espace pro (CNLS, infirmières)

1. Se connecter à l'espace pro avec un compte **administration nationale** (CNLS), **infirmière** ou super admin.
2. Aller dans **Contenus › Voix de l'app**, choisir **Wolof** ou **Pulaar**.
3. Pour chaque écran : lire le texte traduit et cliquer sur **Enregistrer**, puis **Arrêter**. On peut réécouter,
   **Réenregistrer**, **Supprimer**, ou **Importer** un vocal déjà enregistré (téléphone, WhatsApp : mp3, m4a, opus, amr…).
   **Importer plusieurs vocaux** envoie tous les fichiers d'un coup : nommer chaque fichier avec la clé de l'écran
   (`risque.mp3`, `autotest-0.m4a`, `apres-positif.opus`…).
4. C'est tout : l'enregistrement est publié tout de suite (bucket public « audio », dossier `ecrans/<langue>/`),
   et le bouton « Écouter » de l'application le joue aux jeunes qui ont choisi cette langue, **sans nouvelle version de l'app**
   (il faut seulement une connexion Internet au moment de l'écoute).

Les fiches d'information (**Contenus › Infos santé**) ont aussi un bouton **Enregistrer** pour leur version audio.

La voix de la personne qui enregistre est publiée : recueillir son accord écrit avant (voix d'un soignant, d'un pair éducateur…).

## Autre méthode : intégrer les fichiers dans l'application

1. Faire traduire et relire chaque texte ci-dessous par une personne qui parle la langue
   (et faire valider le contenu médical par l'expert du projet).
2. Enregistrer au calme, voix posée, téléphone à 20 cm. Format **mp3 ou m4a**, mono, moins de 1 min.
3. Nommer le fichier avec la **clé** du tableau : `assets/voices/wo/risque.mp3`, `assets/voices/ff/risque.mp3`…
4. Déclarer le fichier dans `apps/mobile/src/lib/voices.ts` :

```ts
export const CLIPS: Record<string, { wo?: number; ff?: number }> = {
  risque: { wo: require('../../assets/voices/wo/risque.mp3'), ff: require('../../assets/voices/ff/risque.mp3') },
};
```

5. Refaire l'APK (les fichiers audio sont intégrés à l'app).

## Les textes (version française de référence)

| Clé | Écran | Texte à traduire et enregistrer |
|---|---|---|
| `accueil` | Accueil | Bienvenue sur Teranga Santé. Le bouton bleu : je me fais dépister, pour trouver un centre près de toi. Le bouton orange : je joue et j'apprends. Le bouton vert : je me soigne. En dessous : j'ai pris un risque, et l'autotest guidé. En bas, Baobi, l'arbre, répond à tes questions : tu peux lui parler avec le micro. |
| `risque` | J'ai pris un risque | Rapport sans préservatif, préservatif qui a craqué, ou rapport forcé : un traitement d'urgence, le TPE, peut empêcher le VIH. Il faut le commencer le plus tôt possible, au plus tard 72 heures après. Va dans un centre de santé maintenant, et dis à l'accueil que tu viens pour un traitement d'urgence. Si tout est fermé, va aux urgences d'un hôpital. En cas de danger ou de violence, appelle le SAMU au 1515. |
| `autotest-0` | Autotest, étape 1 | Étape 1, préparer. Lis la notice de ton kit. Vérifie la date et l'emballage. Installe-toi dans un endroit calme, avec 30 minutes devant toi. |
| `autotest-1` | Autotest, étape 2 | Étape 2, prélever. Selon ton kit, passe l'embout le long des gencives, ou prends une goutte de sang au bout du doigt. Suis bien la notice, puis passe au minuteur. |
| `autotest-2` | Autotest, étape 3 | Étape 3, attendre. Pose le test à plat et lance le minuteur. Ne lis pas le résultat avant la fin. |
| `autotest-3` | Autotest, étape 4 | Étape 4, lire le résultat. Un seul trait, au contrôle C : pas de VIH détecté, mais refais un test plus tard si ton risque est récent. Deux traits, même très pâles : il faut un test de confirmation au centre ; un traitement existe. Pas de trait au contrôle C : le test n'a pas marché, refais-le avec un nouveau kit. |
| `apres-choix` | Après mon test | Quel est ton résultat ? Touche : mon test est négatif, mon test est positif, ou je ne sais pas. Ton choix n'est enregistré nulle part. |
| `apres-negatif` | Après mon test, négatif | Bonne nouvelle : aucun VIH n'a été détecté. Si ton dernier risque date de moins de 3 mois, refais un test plus tard. Pour rester négatif : le préservatif à chaque rapport, et la PrEP si tu es souvent exposé. Si tu prends un nouveau risque, tu as 72 heures pour un traitement d'urgence. |
| `apres-positif` | Après mon test, positif | Tu n'es pas seul. Aujourd'hui, le VIH se soigne très bien. Une infirmière peut t'écouter tout de suite, sans connaître ton nom. Un autotest positif doit être confirmé au centre de santé, c'est gratuit et confidentiel. Le traitement est gratuit, et le plus tôt est le mieux. Quand le virus devient indétectable, il ne se transmet plus. |
| `apres-invalide` | Après mon test, doute | Si le trait de contrôle C n'apparaît pas, le test n'a pas marché. Refais-le avec un nouveau kit, ou va au centre : c'est gratuit. Une infirmière peut aussi t'aider à lire ton résultat. |
| `suivi` | Mon suivi | Avec un traitement bien suivi, on vit longtemps et en bonne santé. Ici, tu trouves : ton traitement, avec un rappel discret ; tes bilans ; ton infirmière ; et du soutien. (Puis les 5 conseils de l'écran.) |

Les réponses de Baobi sont lues en français par la voix du téléphone : elles changent à chaque question
et ne peuvent pas être enregistrées à l'avance.
