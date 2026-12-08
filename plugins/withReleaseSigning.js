/**
 * Signe l'APK de production avec la clé d'Astro Note, si elle est configurée.
 *
 * La clé et ses mots de passe ne sont PAS dans le dépôt : ils sont lus dans
 * ~/.gradle/gradle.properties (propriétés ASTRONOTE_STORE_FILE,
 * ASTRONOTE_STORE_PASSWORD, ASTRONOTE_KEY_ALIAS, ASTRONOTE_KEY_PASSWORD).
 * Sans elles, l'APK est signé avec la clé de débogage (tests seulement).
 *
 * Toutes les mises à jour doivent être signées avec la même clé : la perdre
 * oblige à désinstaller l'app (et donc ses notes) pour installer une nouvelle version.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
        release {
            if (project.hasProperty('ASTRONOTE_STORE_FILE')) {
                storeFile file(ASTRONOTE_STORE_FILE)
                storePassword ASTRONOTE_STORE_PASSWORD
                keyAlias ASTRONOTE_KEY_ALIAS
                keyPassword ASTRONOTE_KEY_PASSWORD
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes('ASTRONOTE_STORE_FILE')) return cfg;

    const signingStart = src.indexOf('signingConfigs {');
    const release = src.indexOf('release {', src.indexOf('buildTypes {'));
    if (signingStart < 0 || release < 0) {
      throw new Error('withReleaseSigning : structure de android/app/build.gradle inattendue');
    }
    // Choix de la clé dans le type « release ».
    const releaseEnd = src.indexOf('}', release);
    const block = src.slice(release, releaseEnd).replace(
      'signingConfig signingConfigs.debug',
      "signingConfig project.hasProperty('ASTRONOTE_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
    );
    src = src.slice(0, release) + block + src.slice(releaseEnd);
    // Déclaration de la clé de production.
    const insertAt = signingStart + 'signingConfigs {'.length;
    src = src.slice(0, insertAt) + SIGNING + src.slice(insertAt);

    cfg.modResults.contents = src;
    return cfg;
  });
};
