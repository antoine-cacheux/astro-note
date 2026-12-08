# Mes Notes

Application mobile de prise de notes **100 % locale** : aucune donnée ne quitte le téléphone.
React Native + Expo (TypeScript), stockage SQLite. Android en priorité, code compatible iOS.

## Fonctionnalités (V1.1)

- **Menu en bas de l'écran** : Accueil · Dossiers · Réglages.
- **Accueil** : notes récentes en premier, recherche, filtres par étiquette.
- **Dossiers** : « Sans dossier » et chaque dossier avec son nombre de notes ; ouvrir un
  dossier liste ses notes, et le bouton + y crée directement une note.
- Créer, modifier, supprimer une note (titre + texte), avec **sauvegarde automatique**.
- **Texte mis en forme** : titres (T1–T3), gras, italique, souligné, barré, couleur du texte,
  surlignage, listes à puces ou numérotées, cases à cocher, citation, annuler/rétablir.
  La barre de mise en forme apparaît au-dessus du clavier pendant la saisie du texte.
- **Sauvegarde chiffrée** (Réglages) : export de toutes les notes, dossiers, étiquettes et
  images dans un fichier `.mesnotes` protégé par mot de passe, à enregistrer sur Google
  Drive ou ailleurs via le menu de partage ; import en mode « Fusionner » ou « Tout remplacer ».
- Ajouter des images depuis la **galerie** (plusieurs à la fois) ou l'**appareil photo** ; affichage en vignettes et en plein écran ; suppression par appui long ou depuis la vue plein écran.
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

### Générer un APK autonome (sans Expo Go)

Nécessite le JDK 17 et le SDK Android (via Android Studio) :

```bash
npx expo run:android --variant release
```

L'APK final **n'a pas la permission Internet** et désactive la sauvegarde Google (voir
`app.config.js`). Pour un build de *développement* relié à Metro, lancer avec
`NOTES_ALLOW_NETWORK=1`.

## Tests et qualité

```bash
npm test            # tests de la logique métier (Jest, SQLite réel en mémoire)
npm run typecheck   # TypeScript (app + tests)
npm run lint        # ESLint (config Expo)
```

Les tests couvrent la création / modification / suppression des notes, les dossiers, les
étiquettes, les images (côté base), la recherche (accents, casse, plusieurs mots, caractères
`%` et `_`) et les migrations.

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
│  ├─ note/[id].tsx      éditeur riche (id « new » = création paresseuse)
│  └─ tags.tsx           gestion des étiquettes
├─ db/                   interface Db, adaptateur expo-sqlite, migrations
├─ repositories/         logique métier : notes, folders, tags, images, settings
├─ backup/               archive zip, chiffrement, export / import (testés)
├─ domain/               modèles, normalisation du texte, formats
├─ services/             fichiers images, sauvegarde côté téléphone (partage, sélection)
├─ data/                 contexte React des dépôts, file d'écriture
├─ components/ hooks/ ui/
tests/                   tests Jest + adaptateur node:sqlite
```

La logique métier ne dépend que d'une petite interface `Db` : le même code tourne sur
`expo-sqlite` dans l'app et sur `node:sqlite` dans les tests.

### Schéma de la base

| Table         | Colonnes principales |
|---------------|----------------------|
| `folders`     | `id`, `name` (unique, sans casse), `created_at` |
| `notes`       | `id`, `title`, `body` (HTML), `body_text` (texte brut), `search_text` (titre + texte normalisés), `folder_id` → folders (SET NULL), `created_at`, `updated_at` |
| `tags`        | `id`, `name` (unique, sans casse) |
| `note_tags`   | `note_id` → notes (CASCADE), `tag_id` → tags (CASCADE) |
| `note_images` | `id`, `note_id` → notes (CASCADE), `file_path` (relatif), `width`, `height`, `position` |
| `settings`    | `key`, `value` (ex. date du dernier export) |

Version du schéma dans `PRAGMA user_version` ; nouvelles migrations à ajouter à la fin de
`src/db/migrations.ts`.

## Limites connues

- Pas de réorganisation des images par glisser-déposer ; les images restent sous le titre,
  pas au milieu du texte.
- La sauvegarde n'est **pas automatique** : il faut penser à exporter régulièrement
  (Réglages signale un export de plus de 14 jours). Android ne dit pas à l'app si le
  fichier a bien été enregistré dans Drive : « Dernier export » indique la création du fichier.
- L'export et l'import se font en mémoire : avec plusieurs centaines de Mo de photos,
  un téléphone modeste peut manquer de mémoire.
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
