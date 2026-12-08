# Passation — reprendre le projet Astro Note

Ce fichier sert à reprendre le développement dans une **nouvelle session** (autre
ordinateur, Claude Code, autre développeur). Il complète le `README.md` (fonctionnalités,
architecture, compilation) et `AGENTS.md` (règles Expo du projet). À lire en premier.

## En bref

Astro Note est une application Android de prise de notes **100 % locale et privée**
(Expo SDK 58, React Native, TypeScript, SQLite). Aucune donnée ne quitte le téléphone :
pas de compte, pas de serveur, pas de permission Internet dans l'APK.

État au 8 décembre 2026 : **V1.3 terminée**, sur `master`, installée en APK signé sur le
téléphone de l'utilisateur et testée par lui (widget compris).

| Version | Contenu |
|---|---|
| V1 | Notes (titre + texte), images, dossiers, étiquettes, recherche, SQLite |
| V1.1 | Menu à onglets, éditeur de texte riche (TenTap), sauvegarde chiffrée `.mesnotes` |
| V1.2 | Images dans le texte (taille, recadrage, position), fond de note, thèmes Classique / Kawaii / Galaxie |
| V1.3 | Nom « Astro Note » et icône, widget Android, APK signé, corrections d'une revue de code |

## Choix faits avec l'utilisateur (ne pas les remettre en cause sans lui demander)

- **Confidentialité d'abord** : aucune dépendance réseau ; INTERNET, micro et
  « affichage par-dessus les autres apps » retirés du manifeste ; sauvegarde Google
  désactivée (`app.config.js`).
- **Sauvegarde** : manuelle, chiffrée (mot de passe obligatoire, scrypt + AES-256-GCM), export via
  le menu de partage Android (Drive…), import « Fusionner » ou « Tout remplacer » (avec
  aperçu du contenu, refus d'une sauvegarde vide, copie de secours annulable).
- **Dossiers** sur un seul niveau ; supprimer un dossier ne supprime pas ses notes.
- **Interface en français** uniquement.
- **Thème « Galaxie »** inspiré du space opera, sans nom, logo ni police d'une œuvre existante.
- **Compilation locale** de l'APK (pas EAS) pour que le code et la clé restent sur le PC.
- **Identifiant Android** : `com.astronote.app` (ne plus le changer : ce serait une autre app).
- Le format de sauvegarde garde l'extension `.mesnotes` et le format `mesnotes-backup`
  pour rester compatible avec les anciennes sauvegardes.

## Façon de travailler attendue

- Répondre en **français**.
- Proposer un plan et **demander validation** avant une grosse fonctionnalité ; poser une
  question plutôt que faire une hypothèse importante.
- Vérifier avant de déclarer fini : `npm run typecheck`, `npx expo lint`, `npx jest`,
  `npx expo-doctor`, puis test sur le téléphone.
- **Ne commiter / pousser que sur demande.** Habitude : branche `vX.Y`, commit, push,
  puis (sur demande) fusion en avance rapide dans `master` et suppression de la branche.
- Ne jamais éditer `android/` ou `ios/` à la main (générés) : passer par `app.json`,
  `app.config.js` ou un plugin de `plugins/`.
- **Téléphone de l'utilisateur** (branché en USB) : ne faire de capture d'écran ou de
  toucher que si Astro Note (ou Expo Go) est au premier plan. Ne jamais parcourir la
  galerie, Drive, les contacts ou d'autres apps : demander à l'utilisateur de faire ces
  étapes (import d'une sauvegarde, choix de photos, test du widget sur l'écran d'accueil).

## Mettre en place un nouvel ordinateur (Windows)

1. Cloner le dépôt (de préférence dans un chemin court) puis :
   `npm install --legacy-peer-deps`
2. Outils de compilation Android : JDK 17, SDK Android avec `platforms/android-37.0`,
   build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1 ; définir `JAVA_HOME` et
   `ANDROID_HOME`. `adb` est dans `platform-tools` du SDK.
3. **Clé de signature** : la recopier depuis l'ancien PC (dossier `.astronote` du profil
   utilisateur) et ajouter ses quatre propriétés `ASTRONOTE_*` dans
   `~/.gradle/gradle.properties` (voir README, section « Générer l'APK »).
   Sans la même clé, l'APK ne peut pas mettre à jour celui du téléphone.
   La clé et son mot de passe ne doivent **jamais** être commités.
4. Pour pousser sur GitLab : `glab auth login` (ou identifiants Git).

## Compiler et installer l'APK

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a   # ~5 min
adb install -r app/build/outputs/apk/release/app-release.apk     # garde les notes
```

Pièges déjà rencontrés sous Windows :
- « Filename longer than 260 characters » : corrigé par `plugins/withShortObjectPaths.js`.
- Ne **pas** compiler depuis un lecteur `subst` : l'autoliaison Expo et le codegen
  mélangent alors les lecteurs et échouent.
- Après un changement de chemin, supprimer `android/app/.cxx` avant de recompiler.

Développement rapide sans recompiler : `npx expo start` + Expo Go (le widget n'y
fonctionne pas ; les données d'Expo Go sont séparées de celles de l'APK).

## Points d'attention dans le code

- `index.ts` (point d'entrée) enregistre le widget avant Expo Router ; le widget
  (`src/widget/`) ouvre sa propre connexion SQLite (`busy_timeout`), car il tourne
  hors de l'interface.
- Le texte des notes est du HTML TenTap ; `src/domain/richText.ts` et
  `src/domain/widgetContent.ts` le lisent (texte brut, cases à cocher).
- L'éditeur est une WebView : sur Android, un fond transparent la rend invisible
  (fond opaque, ou `opacity: 0.99` avec une photo de fond).
- Ouvrir une note ne doit pas changer sa date de modification (premier contenu reçu de
  l'éditeur = référence, non enregistrée).
- Migrations SQLite : à ajouter à la fin de `src/db/migrations.ts` (`PRAGMA user_version`).

## Incident passé à garder en tête

Pendant la V1.1, des notes ont disparu du téléphone sans cause certaine (probablement un
« Tout remplacer » avec une sauvegarde vide pendant un rechargement du code). Elles ont été
restaurées depuis Drive. Depuis : aperçu avant import, refus d'une sauvegarde vide, copie
de secours avant remplacement. **Toute modification de l'import doit garder ces protections
et leurs tests** (`tests/backup.test.ts`).

## Pistes pour la suite

- **V2 : assistant IA local** (sans réseau) : voir la fin du README.
- Idées non commencées : export/sauvegarde automatique planifiée, rappels, glisser-déposer
  des images, mise en forme fine dans le widget, version iOS (le code reste compatible,
  le widget est Android uniquement).
