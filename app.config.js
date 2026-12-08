/**
 * Configuration dynamique, appliquée par-dessus app.json.
 *
 * Confidentialité (V1 : aucune donnée ne quitte le téléphone) :
 * - android.allowBackup = false : Android ne copie pas les données de l'app
 *   sur Google Drive (sauvegarde automatique activée par défaut sinon).
 * - permission INTERNET retirée du manifeste : l'app installée ne PEUT pas
 *   communiquer avec un serveur.
 *
 * Un build de développement (`npx expo run:android`) a besoin du réseau pour
 * joindre Metro : lancer alors avec NOTES_ALLOW_NETWORK=1.
 * (Expo Go n'est pas concerné : il utilise ses propres permissions.)
 */
module.exports = ({ config }) => {
  const allowNetwork = process.env.NOTES_ALLOW_NETWORK === '1';
  return {
    ...config,
    android: {
      ...config.android,
      allowBackup: false,
      blockedPermissions: allowNetwork ? [] : ['android.permission.INTERNET'],
    },
  };
};
