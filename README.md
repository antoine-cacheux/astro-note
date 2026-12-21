# Astro Note

Application mobile de prise de notes **100 % locale** : aucune donnée ne quitte le téléphone.
React Native + Expo (TypeScript), stockage SQLite. Android en priorité, code compatible iOS.

## Fonctionnalités (V1.16)

- **Menu en bas de l'écran** : Accueil · Dossiers · Réglages.
- **Accueil** : notes récentes en premier, recherche, filtres par étiquette.
- **Dossiers** : « Sans dossier » et chaque dossier avec son nombre de notes ; ouvrir un
  dossier liste ses notes, et le bouton + y crée directement une note.
- Créer, modifier, supprimer une note (titre + texte), avec **sauvegarde automatique**.
- **Sélection par appui long** : un appui long sur une note la coche (case à cocher) ; toucher d'autres notes
  les ajoute (ou les retire) ; l'îlot en bas permet de les **déplacer** dans un dossier
  (ou un nouveau dossier) ou de les mettre à la **corbeille**, avec « Annuler ». Même
  principe dans l'onglet Dossiers pour **renommer** ou **supprimer** des dossiers.
- **Glisser une carte** dans les listes :
  - vers la **droite** : **épingle** la note (ou la désépingle), sans confirmation. Les
    notes épinglées restent en tête de liste, avec une punaise ;
  - vers la **gauche** : poubelle ; il faut aller jusqu'au bout, puis confirmer.
- **Animations** : diffusion depuis le point touché sur les cartes et les dossiers, sélection
  en fondu (fond vert tendre, case qui « saute ») ; dans le menu principal, la bulle de
  l'onglet actif s'étire vers le nouvel onglet comme un liquide aspiré ; en haut des écrans,
  le contenu qui défile disparaît dans un fondu opaque.
- **Corbeille** (Dossiers → Corbeille ; Coffre → icône poubelle pour la corbeille du Coffre) :
  les notes supprimées y restent 30 jours (restaurer, supprimer définitivement, vider), puis
  sont effacées au démarrage suivant. Elles sont incluses dans les sauvegardes. Après une
  suppression, un bandeau « Annuler » permet de la défaire pendant 5 secondes.
- **Photos allégées** : à l'ajout, une photo est ramenée à 2048 px sur son plus grand côté
  (quelques centaines de Ko au lieu de plusieurs Mo), sans différence visible à l'écran.
- **Texte mis en forme** : bouton **Aa** de la barre d'outils, qui ouvre un panneau au-dessus
  du clavier : titres T1–T4 et Corps, gras, italique, souligné, barré, retrait, listes
  numérotées, à puces ou à cases, alignement gauche / centre / droite, couleur du texte et
  surlignage.
- **Barre d'outils de la note** en îlot flottant (au-dessus du clavier pendant la saisie) :
  Aa, liste de cases, tableau, galerie, appareil photo, annuler, rétablir, fermer le clavier.
- **Listes de cases** : la ligne en cours d'édition montre une croix (supprimer l'élément,
  annulable) et une poignée ⠿ pour la déplacer ; un élément coché descend en bas de la liste,
  sous une section « Terminés · 3/8 » repliable.
- **Tableaux** (3 colonnes × 2 lignes au départ), qui défilent seuls horizontalement ; le
  bouton ⋮ de la cellule en cours insère ou supprime lignes et colonnes, ou le tableau.
- **Recherche dans une note** (loupe en haut) : résultats surlignés, compteur « 2/7 »,
  précédent / suivant, sans tenir compte des accents ni des majuscules.
- **Liens cliquables** : adresses web, e-mails et numéros de téléphone s'ouvrent d'un toucher
  quand on n'est pas en train d'écrire.
- **Sauvegarde chiffrée** (Réglages) : export de toutes les notes, dossiers, étiquettes et
  images dans un fichier `.mesnotes` protégé par mot de passe, à enregistrer sur Google
  Drive ou ailleurs via le menu de partage ; import en mode « Fusionner » ou « Tout remplacer ».
- **Images dans le texte**, depuis la galerie ou l'appareil photo, insérées à l'endroit du
  curseur (recadrage proposé à l'ajout). Toucher une image ouvre un menu : taille (petite,
  moyenne, grande, pleine largeur), agrandir en plein écran, **recadrer**, monter, descendre,
  supprimer.
- **Style** inspiré d'Android sur Pixel (Material You) : coins très arrondis, contours fins,
  boutons ronds, menu principal en **îlot flottant** (icônes seules) en bas de l'écran.
- **Lecture dégagée** : le titre de chaque écran défile avec son contenu. Dans une note, le
  bloc du haut (boutons, titre, dossier, étiquettes) et la barre d'outils s'effacent quand
  on fait défiler le texte, et reviennent en haut du texte ou pendant la saisie.
- **Thèmes** (Réglages → Apparence) : *Gris* (par défaut ; nuances de gris doux, façon Claude,
  **clair ou sombre selon le réglage du téléphone**), *Couleurs du système* (Android 12 et
  plus : la palette Material You du téléphone, comme les applis Google ; elle suit le fond
  d'écran et le style choisis, relue à chaque retour dans l'app, clair ou sombre ; surfaces
  pleines **sans contours**, comme Android 17) et *Kawaii* (pastels, formes rondes, petits
  cœurs, police Fredoka, embarquée dans l'app sous licence SIL OFL). Couleurs, rayons et
  contours sont des tokens de thème (`src/ui/theme.ts`).
- **Fond de note** (icône palette) : une couleur parmi 10 teintes douces et/ou une photo
  personnelle, atténuée pour garder le texte lisible. Le fond apparaît aussi sur la carte
  de la note dans les listes.
- **Widget Android** « Note » (écran d'accueil) : affiche une note choisie, défile à
  l'intérieur, et **coche / décoche les cases** sans ouvrir l'app. Toucher le titre ou un
  texte ouvre la note (ou le bouton rond avec la flèche). Pour changer de note : appui long
  sur le widget → « Reconfigurer ». Plusieurs widgets peuvent afficher des notes
  différentes. Sur Android 12 et plus, le widget prend les **couleurs du système**
  (Material You, clair ou sombre), comme les widgets Google voisins ; sinon il suit le
  thème de l'app et la couleur de fond de la note.
- **Coffre** (onglet Dossiers, en tête) : notes **chiffrées** sur le téléphone, protégées par un
  code propre au Coffre (6 caractères minimum), ou par l'**empreinte** une fois activée.
  On y range une note (ou on l'en sort) depuis le choix du dossier de la note. Le Coffre se
  **referme dès qu'on quitte l'app** ; tant qu'il est ouvert, les captures d'écran sont
  bloquées et l'aperçu dans les apps récentes est masqué. Ses notes n'apparaissent ni dans
  l'accueil, ni dans la recherche générale, ni dans les étiquettes, ni dans le widget ; une
  recherche est possible dans le Coffre ouvert. Réglages → Coffre : changer le code,
  empreinte, verrouiller. **Code oublié = notes du Coffre perdues** (sauf sauvegarde dont on
  connaît le code).
- Classer les notes dans des **dossiers** (un niveau) et leur ajouter des **étiquettes**.
- **Recherche** par mots-clés dans le titre et le texte : insensible à la casse et aux accents (« ete » trouve « Été »), tous les mots doivent être présents.
- Dossiers et étiquettes : créer, renommer, supprimer (dossiers dans l'onglet Dossiers,
  étiquettes dans Réglages → Gérer les étiquettes). Supprimer un dossier **ne supprime pas**
  ses notes (elles passent « Sans dossier »).

## Sauvegarde et restauration

1. Réglages → **Exporter une sauvegarde**, choisir un mot de passe (8 caractères minimum).
2. Dans le menu de partage, choisir **Drive** (ou Fichiers, une clé USB…).
3. Sur un nouveau téléphone : Réglages → **Importer une sauvegarde** → choisir le fichier
   (directement dans Drive) → mot de passe. L'app affiche alors le contenu de la sauvegarde
   (date, nombre de notes, d'images…) avant de proposer :
   - **Fusionner** : ajoute les notes absentes, ne supprime rien ;
   - **Tout remplacer** : restauration à l'identique. Une copie de l'état précédent est
     gardée sur le téléphone (Réglages → « Annuler le dernier remplacement »), et une
     sauvegarde sans note ne peut jamais remplacer des notes existantes.

**Le mot de passe est indispensable** : sans lui, la sauvegarde est illisible, y compris
pour vous. Il n'est conservé nulle part.

**Coffre** : la sauvegarde contient le Coffre **tel qu'il est stocké, chiffré** (sans avoir à
l'ouvrir). Après restauration, il s'ouvre avec le **code qu'il avait lors de la sauvegarde**.
« Tout remplacer » remplace aussi le Coffre (une sauvegarde antérieure à la V1.4 le laisse
intact). « Fusionner » reprend le Coffre de la sauvegarde si le téléphone n'en a pas, ajoute
ses notes absentes s'il s'agit du même Coffre, et sinon demande le code du Coffre de la
sauvegarde pour rechiffrer ses notes avec le Coffre du téléphone (ou les ignore).

Format du fichier : en-tête `MESNOTES`, version, paramètres de dérivation de clé
**scrypt** (N = 2^15, r = 8, p = 1) et sel aléatoire, puis une archive zip (`manifest.json`,
`data.json`, `images/`) chiffrée en **AES-256-GCM** (l'en-tête est authentifié). Un fichier
modifié ou un mauvais mot de passe est détecté, et l'import ne touche alors à rien.

## Lancer l'application sur Android

### Prérequis

- Node.js ≥ 22.13 (les tests utilisent le module intégré `node:sqlite`).
- Sur le téléphone : l'application **Expo Go** (Play Store), compatible SDK 58.
- Optionnel : les *platform-tools* Android (`adb`) pour passer par le câble USB.

### Installation

```bash
npm install --legacy-peer-deps
```

> `--legacy-peer-deps` contourne un conflit de dépendances optionnelles des outils Expo
> (`react-dom`), sans effet sur l'application.

### Option A : en Wi-Fi (le plus simple)

PC et téléphone sur le même réseau Wi-Fi :

```bash
npx expo start
```

Scannez le QR code affiché avec l'application Expo Go.

### Option B : par câble USB (débogage USB activé)

```bash
adb reverse tcp:8081 tcp:8081
npx expo start --localhost
adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081"
```

> Expo Go ne contient pas le module natif du widget : l'app y fonctionne, mais sans widget.
> Les notes d'Expo Go sont **séparées** de celles de l'APK : pour les transférer, exporter
> une sauvegarde depuis Expo Go puis l'importer dans l'APK.

### Générer l'APK (application installée)

Prérequis (installés une fois) : JDK 17 et SDK Android (platform `android-37.0`,
build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1), avec `JAVA_HOME` et `ANDROID_HOME`.

```bash
npx expo prebuild --platform android      # régénère android/ depuis app.json (ne pas l'éditer)
cd android && ./gradlew assembleRelease     # → android/app/build/outputs/apk/release/app-release.apk
adb install -r app/build/outputs/apk/release/app-release.apk
```

- **Signature** : le plugin `plugins/withReleaseSigning.js` signe l'APK avec la clé lue dans
  `~/.gradle/gradle.properties` (`ASTRONOTE_STORE_FILE`, `ASTRONOTE_STORE_PASSWORD`,
  `ASTRONOTE_KEY_ALIAS`, `ASTRONOTE_KEY_PASSWORD`). La clé n'est **pas** dans le dépôt.
  **Sauvegardez-la** : toute mise à jour doit être signée avec la même clé ; sans elle, il
  faut désinstaller l'app (et perdre ses notes) pour installer une nouvelle version.
  Sans ces propriétés, l'APK est signé avec la clé de débogage (tests uniquement).
- L'APK **n'a pas la permission Internet** et désactive la sauvegarde Google (voir
  `app.config.js`). Pour un build de *développement* relié à Metro
  (`npx expo run:android`), lancer avec `NOTES_ALLOW_NETWORK=1`.
- Identifiant Android : `com.astronote.app` ; liens internes `astronote://note/<id>`.

## Icône

L'icône (une fiche droite entourée d'un anneau épais, en blanc sur un léger dégradé bleu →
violet, sans petits détails pour rester lisible en petit) est dans `assets/` : `icon.png` et les trois
calques de l'icône adaptative Android (premier plan, fond, monochrome). Avec « Icônes à
thème » activé sur le téléphone, Android colore la version monochrome aux couleurs du
système. Elle est dessinée par `scripts/draw-app-icon.py` (Pillow).

## Icônes

Les icônes sont celles de **Material Symbols Rounded** (Google, licence Apache 2.0), en
contour ou pleines (`src/ui/Icon.tsx`). La police est réduite aux icônes utilisées : après
avoir utilisé un nouveau nom d'icône, la régénérer (instructions en tête de
`scripts/build-icons.py`).

## Éditeur de texte

La page web de l'éditeur est compilée depuis `editor-web/` (TenTap + extensions Tiptap
tableaux et alignement, et le pont « astro » : recherche, listes de cases, liens) :

```bash
npm run editor:build   # régénère src/editor/editorHtml.js (à commiter)
```

## Tests et qualité

```bash
npm test            # tests de la logique métier (Jest, SQLite réel en mémoire)
npm run typecheck   # TypeScript (app + tests)
npm run lint        # ESLint (config Expo)
```

Les tests couvrent la création / modification / suppression des notes, les dossiers, les
étiquettes, les images (côté base), la recherche (accents, casse, plusieurs mots, caractères
`%` et `_`) et les migrations.

## Coffre : fonctionnement

- Une **clé maîtresse** aléatoire (256 bits) chiffre en **AES-256-GCM** chaque note du Coffre
  (titre, texte, étiquettes, fond, dates : une seule valeur dans la table `vault_notes`) et
  chaque image (`vault/<nom>`). L'identifiant de la note ou de l'image est authentifié : un
  chiffré déplacé est refusé.
- La clé maîtresse est **enveloppée** par une clé tirée du code (scrypt N = 2^15, r = 8, p = 1)
  et rangée dans le réglage `vault:key`. Changer de code ne rechiffre rien.
- **Empreinte** : une copie de la clé maîtresse est gardée par `expo-secure-store` dans le
  Keystore d'Android, avec `requireAuthentication` (empreinte « forte » uniquement : Android
  n'accepte pas le PIN du téléphone pour ce type de clé). Ajouter une empreinte au téléphone
  efface cette copie : l'app redemande alors le code, puis réactive l'empreinte.
- Coffre ouvert : la clé n'existe qu'en mémoire ; les images nécessaires sont déchiffrées dans
  `vault-open/` (dossier privé de l'app), effacé à la fermeture et au démarrage. Le cache
  d'images ne les garde qu'en mémoire.
- Fermeture automatique en passant en arrière-plan, sauf pendant le choix d'une photo ou la
  confirmation d'empreinte lancés par l'app (`keepVaultOpenDuring`).

## Confidentialité

- Aucune dépendance réseau, aucun appel à un service externe, aucun compte, aucune télémétrie.
- Les données sont dans le dossier privé de l'app : base `notes.db` (SQLite) et dossier
  `images/` (les photos y sont **copiées** ; la base ne stocke qu'un chemin relatif).
- Build final : permission `android.permission.INTERNET` retirée et `allowBackup: false`.
- En développement, Expo Go dialogue avec Metro sur votre PC (réseau local ou USB) pour
  charger le code ; vos notes, elles, ne transitent pas.

## Architecture

```
src/
├─ app/                  écrans (expo-router)
│  ├─ _layout.tsx        pile de navigation + ouverture de la base
│  ├─ (tabs)/            menu du bas : index (Accueil), folders, settings
│  ├─ folder/[id].tsx    notes d'un dossier (« none » = sans dossier)
│  ├─ note/[id].tsx      éditeur riche (id « new » = création paresseuse ; vault=1 : note du Coffre)
│  ├─ vault.tsx          Coffre : création, ouverture, liste de ses notes
│  └─ tags.tsx           gestion des étiquettes
├─ db/                   interface Db, adaptateur expo-sqlite, migrations
├─ repositories/         logique métier : notes, folders, tags, images, settings
├─ backup/               archive zip, chiffrement, export / import (testés)
├─ domain/               modèles, normalisation du texte, formats, contenu du widget
├─ vault/                Coffre : chiffrement (vaultCrypto), notes chiffrées (vaultRepo),
│                        session, empreinte et fermeture automatique (session)
├─ widget/               widget Android : rendu, touchers, écran de choix, mises à jour
├─ services/             fichiers images, sauvegarde côté téléphone (partage, sélection)
├─ data/                 contexte React des dépôts, file d'écriture
├─ components/ hooks/ ui/
tests/                   tests Jest + adaptateur node:sqlite
index.ts                 point d'entrée : enregistre le widget puis lance Expo Router
plugins/                 plugin de configuration (signature de l'APK)
scripts/                 génération des icônes
```

La logique métier ne dépend que d'une petite interface `Db` : le même code tourne sur
`expo-sqlite` dans l'app et sur `node:sqlite` dans les tests.

### Schéma de la base

| Table         | Colonnes principales |
|---------------|----------------------|
| `folders`     | `id`, `name` (unique, sans casse), `created_at` |
| `notes`       | `id`, `title`, `body` (HTML, images incluses par chemin relatif `images/…`), `body_text` (texte brut), `search_text` (titre + texte normalisés), `folder_id` → folders (SET NULL), `bg_color`, `bg_image`, `deleted_at` (corbeille), `pinned` (0/1, V1.13), `created_at`, `updated_at` |
| `tags`        | `id`, `name` (unique, sans casse) |
| `note_tags`   | `note_id` → notes (CASCADE), `tag_id` → tags (CASCADE) |
| `note_images` | `id`, `note_id` → notes (CASCADE), `file_path` (relatif), `width`, `height`, `position` — index des images du texte, recalculé à chaque enregistrement (vignette, nettoyage des fichiers) |
| `settings`    | `key`, `value` (ex. date du dernier export, thème, `widget:<id>` → note affichée, `vault:key` clé du Coffre enveloppée, `vault:biometric`) |
| `vault_notes` | `id`, `data` (note du Coffre chiffrée, base64) |

Version du schéma dans `PRAGMA user_version` ; nouvelles migrations à ajouter à la fin de
`src/db/migrations.ts`.

## Limites connues

- Le texte des notes (éditeur) garde la police du système.
- Les images se déplacent avec « Monter » / « Descendre » (d'un paragraphe à la fois),
  pas par glisser-déposer.
- Un fichier d'image retiré d'une note reste sur le téléphone jusqu'au prochain démarrage
  de l'app (nettoyage automatique), pour que « Annuler » puisse le remettre.
- Widget : le texte y est affiché sans mise en forme fine (gras, couleurs, souligné) ; les
  images y sont signalées par « Image ». Une case cochée y apparaît grisée (pas barrée).
  Après une modification dans l'app, le widget se met à jour en quittant l'app.
- La sauvegarde n'est **pas automatique** : il faut penser à exporter régulièrement
  (Réglages signale un export de plus de 14 jours). Android ne dit pas à l'app si le
  fichier a bien été enregistré dans Drive : « Dernier export » indique la création du fichier.
- L'export et l'import se font en mémoire : avec plusieurs centaines de Mo de photos,
  un téléphone modeste peut manquer de mémoire.
- Coffre : la recherche n'y porte que sur le Coffre ouvert (pas dans l'accueil) ; ses notes
  ne peuvent pas être affichées dans le widget. Le nombre de notes du Coffre reste visible
  sans l'ouvrir. Pas de PIN du téléphone pour ouvrir le Coffre (empreinte ou code).
- L'éditeur de texte est une page web locale (WebView, sans accès réseau) : son premier
  affichage prend une fraction de seconde.
- Sur Android, si le système ferme l'app pendant la prise de photo (mémoire faible),
  la photo peut être perdue (`ImagePicker.getPendingResultAsync` non géré).

## Pistes pour la V2 : assistant IA local

Objectif : ajouter un assistant **qui tourne sur le téléphone**, sans casser la promesse
« rien ne sort de l'appareil ».

1. **Passer à un build de développement** (`npx expo run:android`) : les modules d'IA
   embarquée contiennent du code natif, absent d'Expo Go.
2. **Choisir le moteur d'inférence** (à évaluer sur le téléphone cible) :
   - `llama.rn` (llama.cpp) avec un petit modèle quantifié au format GGUF (1 à 4 Go) ;
   - ou l'IA intégrée au système quand elle existe (ex. Gemini Nano via AICore sur
     certains Android, Apple Foundation Models sur iOS), sans modèle à embarquer.
3. **Distribuer le modèle sans réseau** : l'app n'ayant pas la permission Internet, le modèle
   doit être importé depuis un fichier (sélecteur de fichiers), ou l'on décide
   explicitement d'autoriser un téléchargement unique, sans jamais envoyer de données.
4. **Recherche sémantique** : calculer un *embedding* par note (petit modèle local) et le
   stocker en SQLite (extension vectorielle de type `sqlite-vec`), pour retrouver les notes
   par le sens et non plus seulement par mots-clés. Passer aussi la recherche plein texte
   en FTS5.
5. **Fonctions de l'assistant** : questions sur ses notes (RAG local), résumé d'une note,
   suggestion d'étiquettes et de dossier, transcription vocale locale.
6. **Points d'attention** : taille de l'app et du modèle, mémoire et batterie, temps de
   réponse sur les téléphones d'entrée de gamme, et désactivation possible de l'assistant.
