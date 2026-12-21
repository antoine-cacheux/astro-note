# Passation — reprendre le projet Astro Note

Ce fichier sert à reprendre le développement dans une **nouvelle session** (autre
ordinateur, Claude Code, autre développeur). Il complète le `README.md` (fonctionnalités,
architecture, compilation) et `AGENTS.md` (règles Expo du projet). À lire en premier.

## En bref

Astro Note est une application Android de prise de notes **100 % locale et privée**
(Expo SDK 58, React Native, TypeScript, SQLite). Aucune donnée ne quitte le téléphone :
pas de compte, pas de serveur, pas de permission Internet dans l'APK.

État au 21 décembre 2026 : **V1.16** en cours (branche `v1.16`, partie de `v1.15` ← `v1.14` ← `v1.13` ← `v1.12` ← `v1.11` ← `v1.10`) : icône espace, thème Gris, Couleurs du système sans contours, optimisations ; V1.15 : widget aux couleurs du système ; V1.14 : thème Beige, thème « Couleurs du système » (Material You), nouvelle icône argentée.
`master` = V1.8. Nouvelle clé de signature depuis décembre 2026 (voir « Clé de signature »).

| Version | Contenu |
|---|---|
| V1 | Notes (titre + texte), images, dossiers, étiquettes, recherche, SQLite |
| V1.1 | Menu à onglets, éditeur de texte riche (TenTap), sauvegarde chiffrée `.mesnotes` |
| V1.2 | Images dans le texte (taille, recadrage, position), fond de note, thèmes Classique / Kawaii / Galaxie |
| V1.3 | Nom « Astro Note » et icône, widget Android, APK signé, corrections d'une revue de code |
| V1.4 | Coffre : notes chiffrées (code du Coffre + empreinte), fermeture automatique, sauvegarde du Coffre chiffré |
| V1.5 | Corbeille 30 jours (Coffre compris), glisser pour supprimer, transitions d'écran sans superposition |
| V1.6 | Photos réduites à 2048 px à l'import, aperçu immédiat du texte à l'ouverture d'une note, bandeau « Annuler » après suppression, clavier qui ne cache plus le bouton du Coffre |
| V1.7 | Thèmes *Pixel* (LCD vert 4 tons) et *Zone* (soviétique rouillé) : icônes dessinées en SVG (`src/ui/iconArt.ts`, `ThemeIcon`), décors SVG, 4 polices OFL ; ajout de `react-native-svg` |
| V1.8 | *Galaxie* devient *Côté obscur* (id `galaxy` conservé) : noir et rouge, effets de sabre (`theme.saber`), icônes lumineuses, police Oxanium. *Zone* retiré (`resolveThemeId` : `zone` → `galaxy`). Titres d'en-tête via `ScreenTitle` (plus de « Réglag… ») |
| V1.9 | Style vert Android 17 (tokens `outline`, `outlineWidth`, rayons 12/20/28, `floatShadow`) clair/sombre selon le système (`classicDark`, choisi à l'affichage : `themeFor`). Thèmes Côté obscur et Pixel retirés (`resolveThemeChoice` : anciens thèmes → *Vert*, réenregistré au démarrage) avec leurs polices, icônes et décors. Menu en îlot (`IslandTabBar`, `useIslandInset`), boutons d'en-tête ronds (`RoundIconButton`), placeholder des listes de cases corrigé, nouvelle icône (note + anneau, vert forêt / sauge). |
| V1.10 | Éditeur personnalisé : page web compilée depuis `editor-web/` (Vite, `npm run editor:build` → `src/editor/editorHtml.js`, passée à `useEditorBridge({ customSource })`). Pont `astro` (`src/editor/astroProtocol.ts` partagé ; `AstroBridge.ts` côté app, `editor-web/astroWeb.ts` côté page) : tableaux, alignement, titres T4, retraits, recherche (sans accents), croix / poignée / tri « Terminés » des cases, liens et numéros cliquables. Barre d'outils en îlot + panneau Aa (`FormatToolbar.tsx`), `NoteSearchBar`, `TableMenuSheet`. Icône modernisée (fond clair, sans sauge). |
| V1.11 | Sélection par appui long dans les listes de notes (`NoteList` : prop `selection`, `SelectionBar`, `noteSelection.ts` : corbeille et déplacement annulables) et dans l'onglet Dossiers (renommer, supprimer ; plus de bouton ⋮). Menu principal : texte sous l'icône, icône pleine pour l'onglet actif. Icônes Material Symbols Rounded (`src/ui/Icon.tsx`, police réduite par `scripts/build-icons.py`). Poignée ⠿ à gauche de chaque case, glisser réparé (ombre et barre de dépôt hors de l'éditeur, positions relues dans la note au dépôt). |
| V1.12 | Plus d'en-têtes de navigation fixes (`headerShown: false`) : titre en tête du contenu (`PageHeader`), marge de barre d'état posée par `screenLayout` (sauf la note). Note : bloc du haut replié au défilement (message `astro-scroll` de `SCROLL_SCRIPT`, avec écart et longueur minimale pour éviter les boucles), barre d'outils masquée pendant la lecture. Menu sans texte, sélection en cases à cocher, lignes de cases plus espacées. |
| V1.13 | Migration v6 : `notes.pinned` (tri `pinned DESC, updated_at DESC`, `setPinned` sans toucher à `updated_at`) ; Coffre : `pinned` dans le JSON chiffré ; sauvegarde : colonne `pinned` (absente = 0). `SwipeActions` remplace `SwipeToDelete` (droite = épingler, gauche = corbeille). `android_ripple` + `useSelectAnimation` (NoteCard, lignes de dossiers). `TopFade` (dégradé `backgroundImage`) posé par `screenLayout`, et dans la note quand l'en-tête est replié. Bulle liquide de `IslandTabBar` (deux bords animés séparément). Compteur des dossiers collé à droite. |
| V1.14 | Thème principal « Beige » (id `classic` conservé). Thème `system` : module natif local `modules/astro-system-colors` (Kotlin, autolinké depuis `./modules`), lu par `src/ui/systemColors.ts` ; `systemTheme(palette, dark)` dans `theme.ts`, palette relue sur `AppState` actif ; cache de `createStyles` par objet thème (WeakMap). `noteAccent` : accent sur fond de note clair. Icône argentée simplifiée (`scripts/draw-app-icon.py`), monochrome pour les icônes à thème. |
| V1.15 | Widget : couleurs Material You (`WidgetLook` : `system` + `dark`, rôles accent2_50 / accent1_600 en clair, neutral1_800 / accent1_200 en sombre), bouton rond plein avec flèche SVG épaisse (`SvgWidget`), trait de séparation retiré ; redessiné quand la palette du téléphone change. |
| V1.16 | Icône : fiche droite + anneau, blanc sur dégradé bleu → violet (`scripts/draw-app-icon.py`). Thème principal « Gris » (gris doux façon Claude). `systemTheme` : `outlineWidth: 0` (boutons « Nouveau… » pleins à la place du pointillé). Optimisations : `createIconSet` importé directement (les ~4,5 Mo de polices de `@expo/vector-icons` ne sont plus embarqués), `react-native-svg` retiré (inutilisé depuis la V1.9), `NoteList` : cartes mémorisées (`NoteRow`, actions stables) et séparateur hors du rendu. |

## Choix faits avec l'utilisateur (ne pas les remettre en cause sans lui demander)

- **Confidentialité d'abord** : aucune dépendance réseau ; INTERNET, micro et
  « affichage par-dessus les autres apps » retirés du manifeste ; sauvegarde Google
  désactivée (`app.config.js`).
- **Sauvegarde** : manuelle, chiffrée (mot de passe obligatoire, scrypt + AES-256-GCM), export via
  le menu de partage Android (Drive…), import « Fusionner » ou « Tout remplacer » (avec
  aperçu du contenu, refus d'une sauvegarde vide, copie de secours annulable).
- **Dossiers** sur un seul niveau ; supprimer un dossier ne supprime pas ses notes.
- **Interface en français** uniquement.
- **Coffre** (V1.4) : un seul dossier spécial ; notes et images **chiffrées** (AES-256-GCM),
  clé tirée d'un **code propre au Coffre** ; empreinte pour l'usage courant (pas le PIN du
  téléphone : le Keystore ne l'accepte pas pour une clé liée à l'empreinte). Code oublié sans
  sauvegarde = notes perdues : c'est voulu et dit à l'utilisateur. Le Coffre reste chiffré
  dans les sauvegardes `.mesnotes` (il faut le mot de passe de la sauvegarde PUIS le code).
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
3. **Clé de signature** : depuis décembre 2026, l'app est signée avec une **nouvelle clé**
   (l'ancienne, restée sur l'ancien PC, ne sert plus). L'utilisateur la garde, encodée en
   texte avec ses mots de passe, dans une note de son **Coffre** (et une copie à part).
   La reconstituer en fichier `.jks` puis ajouter ses quatre propriétés `ASTRONOTE_*` dans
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
- L'éditeur n'est plus la page par défaut de TenTap : après une modification de
  `editor-web/` ou de `src/editor/astro*.ts`, relancer `npm run editor:build` et commiter
  `src/editor/editorHtml.js`. Le CSS des ponts est injecté par l'app (`ASTRO_EDITOR_CSS`).
- Dans l'éditeur, ne jamais modifier directement le DOM de la note (classes, styles) : ProseMirror
  le redessine aussitôt. Passer par des décorations, ou par des éléments ajoutés hors de l'éditeur.
- Migrations SQLite : à ajouter à la fin de `src/db/migrations.ts` (`PRAGMA user_version`).

## Incident passé à garder en tête

Pendant la V1.1, des notes ont disparu du téléphone sans cause certaine (probablement un
« Tout remplacer » avec une sauvegarde vide pendant un rechargement du code). Elles ont été
restaurées depuis Drive. Depuis : aperçu avant import, refus d'une sauvegarde vide, copie
de secours avant remplacement. **Toute modification de l'import doit garder ces protections
et leurs tests** (`tests/backup.test.ts`).

## Coffre : points d'attention

- Logique pure et testée : `src/vault/vaultCrypto.ts`, `src/vault/vaultRepo.ts`,
  `tests/vault.test.ts`. Côté app : `src/vault/session.ts` (clé en mémoire, fermeture
  automatique, empreinte), `src/data/noteSource.ts` (l'éditeur sert les deux types de notes).
- Toute action qui fait passer l'app en arrière-plan alors que le Coffre doit rester ouvert
  (sélecteur de photo, empreinte) passe par `keepVaultOpenDuring`.
- Les images déchiffrées (`vault-open/`) ne doivent jamais aller dans un cache disque :
  `imageCachePolicy` pour expo-image ; les copies temporaires de la galerie sont effacées.
- `FLAG_SECURE` (expo-screen-capture) est actif Coffre ouvert : les captures d'écran
  (y compris par `adb`) sont noires pendant ce temps.

## Corbeille : points d'attention

- Colonne `deleted_at` (migration v5) sur `notes` et `vault_notes` ; toutes les listes,
  compteurs, la recherche et le widget ignorent les notes de la corbeille.
- Purge au démarrage (`RepoProvider`) des notes supprimées depuis plus de 30 jours ; pour le
  Coffre, faite Coffre fermé (les images chiffrées partent au ménage suivant du Coffre).
- La date de suppression d'une note du Coffre est en clair (nécessaire à la purge sans code).
- Les écrans du Stack ont un fond opaque avec le décor dessiné dedans (`screenLayout`) :
  ne pas remettre `contentStyle` transparent, sinon l'écran précédent se voit pendant les
  transitions.

## Pistes pour la suite

- **V2 : assistant IA local** (sans réseau) : voir la fin du README.
- Idées non commencées : export/sauvegarde automatique planifiée, rappels, glisser-déposer
  des images, mise en forme fine dans le widget, version iOS (le code reste compatible,
  le widget est Android uniquement).
