# Accès USSD (téléphones sans Internet)

Objectif : permettre à un jeune qui n'a pas de smartphone, ou pas de crédit Internet, de composer un code court
(par exemple `*123#`) pour trouver un centre de dépistage, savoir quoi faire après un risque, ou joindre l'urgence.

## Ce qui est prêt dans le code

La fonction Edge `supabase/functions/ussd` répond au menu :

```
Teranga Santé (gratuit, confidentiel)
1. Trouver un centre de dépistage   → choix de la région → 3 centres (ouverts d'abord), avec leur téléphone
2. J'ai pris un risque (72 h)        → délai du TPE, aller tout de suite dans un centre
3. Le dépistage, comment ça marche   → gratuit, confidentiel, sans nom
4. Urgence                           → SAMU 1515
```

- Format utilisé : celui de la plupart des agrégateurs (POST `sessionId`, `serviceCode`, `phoneNumber`, `text`,
  réponse `CON …` / `END …`). **À adapter** au format exact du partenaire retenu.
- **Confidentialité** : le numéro de l'appelant n'est ni lu, ni enregistré, ni journalisé. Le menu ne pose
  aucune question personnelle. Seules les données publiques des centres sont lues.
- Protection : secret partagé `USSD_SECRET`, envoyé par l'agrégateur dans l'en-tête `x-ussd-secret`.
- Déploiement : `supabase functions deploy ussd --no-verify-jwt`. L'agrégateur n'a pas de session Supabase :
  c'est le secret qui protège la fonction.

## Ce qui doit être fait par l'équipe

1. **Choisir un partenaire** : un opérateur (Orange/Sonatel, Free, Expresso) ou un agrégateur USSD/SMS qui
   opère au Sénégal. Comparer le coût du code court et de la session, et vérifier si la session peut être
   **gratuite pour l'utilisateur**. Pour un service de santé publique, un partenariat avec le CNLS ou le
   ministère facilite souvent l'obtention d'un code gratuit.
2. **Obtenir un code court** et les autorisations nécessaires auprès de l'autorité de régulation des
   télécommunications (ARTP), selon ce que le partenaire indique.
3. **Faire valider les textes** par un soignant. Ils doivent tenir en 160 à 182 caractères par écran.
   Les faire traduire en wolof et en pulaar : l'USSD est justement utilisé par les personnes qui lisent peu le français.
4. **Mettre à jour la politique de confidentialité** si le partenaire conserve des journaux de session
   (numéro, date) : le nommer comme destinataire et indiquer sa durée de conservation.
5. Brancher l'URL de la fonction chez le partenaire, puis tester sur de vrais téléphones basiques.
