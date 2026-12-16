# Comet

PWA de gestion de projet et de tâches — fichier unique, sans framework, données locales, installable sur macOS (Safari → « Ajouter au Dock »), Windows (Edge ou Chrome → « Installer ») et iOS (Safari → « Sur l'écran d'accueil »). Même architecture que Cockpit.

## Déploiement initial

1. Crée un dépôt GitHub public, par exemple `comet-app`.
2. Dépose-y les 9 fichiers de ce dossier : `index.html`, `manifest.json`, `glass-kit.js`, `glass-kit.LICENSES.txt`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `favicon-32.png`, `README.md`.
3. **Settings → Pages** : branche `main`, dossier racine `/`, puis enregistre.
4. Une à deux minutes plus tard, l'app est à l'adresse `https://<ton-pseudo>.github.io/comet-app/`.

## Mettre à jour l'app

À chaque nouvelle version, un seul fichier change : **`index.html`** (le numéro est écrit deux fois dedans : dans le commentaire d'en-tête et dans `APP_VERSION`).

- **À l'ouverture** : l'app compare son `APP_VERSION` à celui du fichier en ligne ; s'il est plus récent, elle se recharge seule.
- **En cours d'utilisation** : nouvelle recherche toutes les 30 minutes et à chaque retour sur l'app. Une nouvelle version s'annonce par un bandeau « Mettre à jour maintenant », sans jamais recharger pendant une saisie.
- **À la main** : Réglages → Application → « Rechercher une mise à jour ».
- La recherche automatique se coupe dans Réglages (réglage propre à chaque appareil).
- Une version en ligne plus *ancienne* que celle de l'appareil n'est jamais installée (pas de boucle de rechargement si GitHub Pages sert encore l'ancien fichier juste après un envoi).

`glass-kit.js` ne change que si le kit Verre liquide est recompilé ; ses licences MIT (`glass-kit.LICENSES.txt`) doivent rester à côté.

## Mot de passe

À la première ouverture, l'app demande un prénom et un mot de passe (6 caractères minimum), redemandé à chaque ouverture.

- Seule une empreinte salée du mot de passe est stockée (PBKDF2-SHA-256, 150 000 itérations), jamais le mot de passe.
- Face ID / Touch ID / Windows Hello en raccourci (Réglages → Sécurité), verrouillage automatique après inactivité, bouton « Verrouiller ».
- Ce mot de passe **verrouille l'écran**, il ne chiffre pas le stockage local du navigateur. Le chiffrement concerne ce qui part en synchronisation (ci-dessous).
- « Mot de passe oublié ? » efface les données **de cet appareil**. Le coffre de synchronisation n'est pas touché : il suffit de le reconnecter.
- Nécessite HTTPS (le cas sur GitHub Pages) ; ne fonctionne pas en ouvrant le fichier en `file://`.

## Synchronisation chiffrée

Les données sont chiffrées **sur l'appareil** avant de partir dans un Gist privé de ton compte GitHub.

1. **github.com/settings/tokens** → Generate new token (classic) → coche uniquement **`gist`**.
2. Dans l'app : Réglages → Données → colle le token et choisis un **mot de passe de chiffrement** (8 caractères minimum) → Connecter.
3. Sur chaque autre appareil : même token, même mot de passe de chiffrement.

- Chiffrement AES-256-GCM ; la clé est dérivée du mot de passe de chiffrement par PBKDF2-SHA-256 (250 000 itérations, sel aléatoire propre au coffre). Le token seul ne permet donc pas de lire le coffre.
- Le mot de passe de chiffrement n'est pas récupérable. Oublié, le coffre en ligne devient illisible (les données locales restent intactes).
- Le token et la clé dérivée restent sur l'appareil ; ils ne sont ni synchronisés ni exportés.
- Synchro automatique à l'ouverture, au retour sur l'app et 1,5 s après chaque modification. **Fusion élément par élément** : deux appareils modifiés chacun de leur côté ne s'écrasent pas ; pour un même élément, la modification la plus récente l'emporte. Les suppressions sont propagées.
- Fichier du coffre : `comet-sync.json`. Pour tout révoquer : supprime le token et/ou le Gist sur GitHub.

## Sauvegarde

Réglages → Données → **Exporter** télécharge un JSON complet **en clair** (à ranger en lieu sûr). **Importer** propose de fusionner ou de remplacer. Export **.ics** des tâches datées pour Calendrier, Outlook ou Google Agenda.

## Rappels

- **Rappels intelligents** (page Aujourd'hui) : retards, échéances qui approchent (prévenu 7 jours avant en importance critique, 3 en haute, 1 en normale), heure passée, tâches « en cours » qui stagnent, tâches importantes sans date, journées trop chargées, projets en fin de course.
- **À l'heure** : rappel avant une tâche à heure fixe, rappel à une date précise, brief du jour. Ils s'affichent dans l'app, et en notification du système si tu l'actives.
- **Limite connue** : sans serveur d'envoi, une notification ne peut partir que si l'app est ouverte (au premier plan ou en arrière-plan sur ordinateur). Sur iPhone, les rappels sont donc visibles à l'ouverture de l'app. La pastille chiffrée sur l'icône fonctionne sur l'app installée.

## Saisie rapide

`Appeler Paul demain 14h #client @Refonte !!` → échéance, heure, tag, projet et importance.

Compris : `aujourd'hui`, `demain`, `après-demain`, `lundi`…`dimanche`, `semaine prochaine`, `dans 3 jours`, `12/01`, `le 3 mars`, `14h`, `9h30`, `#tag` (créé s'il n'existe pas), `@projet` (début du nom), `!` haute, `!!` critique, `!-` basse, `tous les jours`, `toutes les semaines`, `tous les mois`.

## Structure des données

Synchronisées et exportées :

- `comet_tasks` — tâches (titre, notes, projet, statut, importance 1–4, tags, échéance, heure, récurrence, rappel, sous-tâches)
- `comet_projects` — projets (nom, description, couleur, échéance, statut)
- `comet_tags` — tags (nom, couleur)
- `comet_settings` — réglages communs (premier jour de la semaine, délais de rappel…)

Chaque élément porte `updatedAt` ; un élément supprimé reste 180 jours sous la forme `{ id, deleted: true }` pour que la suppression se propage.

Propres à l'appareil, jamais synchronisées ni exportées : `comet_auth`, `comet_sync`, `comet_biometric_credential_id`, `comet_theme`, `comet_accent`, `comet_glass`, `comet_device`, `comet_ui`, `comet_fired`, `comet_dismissed`, `comet_update`, `comet_last_version`, `comet_last_export`.

## Nom et couleurs

L'app s'est appelée « Projet » en 0.0.1. Depuis la 0.0.2 : nom Comet, clés de stockage `comet_*` (les anciennes clés `projet_*` sont reprises automatiquement au premier lancement, puis supprimées), coffre `comet-sync.json` (un coffre `projet-sync.json` existant reste lu).

Palette tirée de l'icône : bleu de l'étoile en accent (`#3674B8` en clair, `#9CC3EC` en sombre), brun du fond pour les neutres (texte, bordures, fonds, thème sombre). Police : Google Sans. D'autres accents se choisissent dans Réglages → Apparence.

## Verre liquide

Même kit que Cockpit et Dessiner. Réglages → Apparence → Verre liquide le coupe. Si `glass-kit.js` est absent, l'app garde son style simple, sans erreur. Dans un navigateur automatisé, le verre est coupé par défaut ; `?glass=1` l'active, `?glass=0` force l'arrêt.
