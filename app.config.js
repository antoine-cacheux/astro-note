/**
 * Configuration dynamique, appliquée par-dessus app.json.
 *
 * Confidentialité (V1 : aucune donnée ne quitte le téléphone) :
 * - android.allowBackup = false : Android ne copie pas les données de l'app
 *   sur Google Drive (sauvegarde automatique activée par défaut sinon).
 * - permission INTERNET retirée du manifeste : l'app installée ne PEUT pas
 *   communiquer avec un serveur.
 *
 * Permissions retirées aussi : micro (RECORD_AUDIO, ajouté par le sélecteur d'images
 * pour la vidéo, inutile ici) et affichage par-dessus les autres apps
 * (SYSTEM_ALERT_WINDOW, ajouté pour les outils de développement).
 *
 * Un build de développement (`npx expo run:android`) a besoin du réseau pour
 * joindre Metro : lancer alors avec NOTES_ALLOW_NETWORK=1.
 * (Expo Go n'est pas concerné : il utilise ses propres permissions.)
 */
module.exports = ({ config }) => {
  const allowNetwork = process.env.NOTES_ALLOW_NETWORK === '1';
  // ASTRONOTE_VERIF=1 : APK de vérification, installé À CÔTÉ de la vraie app (autre
  // identifiant, données séparées), pour tester l'import d'une sauvegarde sans risque.
  const verif = process.env.ASTRONOTE_VERIF === '1';
  return {
    ...config,
    ...(verif ? { name: 'Astro Note Vérif', scheme: 'astronoteverif' } : {}),
    android: {
      ...config.android,
      ...(verif ? { package: 'com.astronote.app.verif' } : {}),
      allowBackup: false,
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        ...(allowNetwork ? [] : ['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW']),
      ],
    },
  };
};
