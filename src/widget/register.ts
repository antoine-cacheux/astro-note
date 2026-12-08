/**
 * Enregistre le widget auprès d'Android (appelé par le point d'entrée index.ts,
 * avant l'app). Rien n'est fait si le module natif est absent (iOS, Expo Go).
 */
import { widgetsAvailable } from './refresh';

export function registerWidgets(): void {
  if (!widgetsAvailable) return;
  /* eslint-disable @typescript-eslint/no-require-imports -- chargés seulement si le module natif existe */
  const lib = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { widgetTaskHandler } = require('./taskHandler') as typeof import('./taskHandler');
  const { WidgetConfigScreen } = require('./WidgetConfigScreen') as typeof import('./WidgetConfigScreen');
  /* eslint-enable @typescript-eslint/no-require-imports */
  lib.registerWidgetTaskHandler(widgetTaskHandler);
  lib.registerWidgetConfigurationScreen(WidgetConfigScreen);
}
