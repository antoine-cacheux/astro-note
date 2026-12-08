/**
 * Compilation sous Windows : les fichiers intermédiaires C++ des modules natifs
 * ont des chemins qui dépassent la limite de 260 caractères de Windows
 * (« Filename longer than 260 characters »). CMAKE_OBJECT_PATH_MAX demande à CMake
 * de raccourcir ces chemins (nom haché) au-delà de 240 caractères. Sans effet
 * sur le contenu de l'APK.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = 'CMAKE_OBJECT_PATH_MAX';

module.exports = function withShortObjectPaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARKER)) return cfg;
    const anchor = 'defaultConfig {';
    const at = src.indexOf(anchor);
    if (at < 0) throw new Error('withShortObjectPaths : defaultConfig introuvable dans android/app/build.gradle');
    const insert = `
        externalNativeBuild {
            cmake {
                arguments "-D${MARKER}=240"
            }
        }`;
    src = src.slice(0, at + anchor.length) + insert + src.slice(at + anchor.length);
    cfg.modResults.contents = src;
    return cfg;
  });
};
