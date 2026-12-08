# Mes Notes

Application mobile de prise de notes **100 % locale** : aucune donnée ne quitte le téléphone.
React Native + Expo (TypeScript), stockage SQLite. Android en priorité, code compatible iOS.

## Fonctionnalités (V1)

- Créer, modifier, supprimer une note (titre + texte), avec **sauvegarde automatique**.
- Ajouter des images depuis la **galerie** (plusieurs à la fois) ou l'**appareil photo** ; affichage en vignettes et en plein écran ; suppression par appui long ou depuis la vue plein écran.
- Classer les notes dans des **dossiers** (un niveau) et leur ajouter des **étiquettes**.
- Filtrer la liste par dossier, par « Sans dossier » ou par étiquette.
- **Recherche** par mots-clés dans le titre et le texte : insensible à la casse et aux accents (« ete » trouve « Été »), tous les mots doivent être présents.
- Écran « Dossiers et étiquettes » : créer, renommer, supprimer. Supprimer un dossier **ne supprime pas** ses notes (elles passent « Sans dossier »).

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
│  ├─ _layout.tsx        navigation + ouverture de la base
│  ├─ index.tsx          liste, recherche, filtres
│  ├─ note/[id].tsx      édition d'une note (id « new » = création paresseuse)
│  └─ organize.tsx       gestion des dossiers et étiquettes
├─ db/                   interface Db, adaptateur expo-sqlite, migrations
├─ repositories/         logique métier : notes, folders, tags, images
├─ domain/               modèles, normalisation du texte, formats
├─ services/imageStorage.ts  copie / suppression des fichiers images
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
| `notes`       | `id`, `title`, `body`, `search_text` (titre + texte normalisés), `folder_id` → folders (SET NULL), `created_at`, `updated_at` |
| `tags`        | `id`, `name` (unique, sans casse) |
| `note_tags`   | `note_id` → notes (CASCADE), `tag_id` → tags (CASCADE) |
| `note_images` | `id`, `note_id` → notes (CASCADE), `file_path` (relatif), `width`, `height`, `position` |

Version du schéma dans `PRAGMA user_version` ; nouvelles migrations à ajouter à la fin de
`src/db/migrations.ts`.

## Limites connues de la V1

- Texte brut uniquement (pas de mise en forme, de listes à cocher ni de Markdown).
- Pas de réorganisation des images par glisser-déposer.
- Pas d'export / import de sauvegarde : désinstaller l'app efface les notes.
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
