/**
 * Redessine les widgets « Note » posés sur l'écran d'accueil, après une
 * modification faite dans l'app. Sans effet hors Android ou sans le module
 * natif (ex. Expo Go).
 */
import { Platform, TurboModuleRegistry } from 'react-native';

export const widgetsAvailable = Platform.OS === 'android' && TurboModuleRegistry.get('AndroidWidget') != null;

let timer: ReturnType<typeof setTimeout> | null = null;

export function refreshNoteWidgets(delayMs = 800): void {
  if (!widgetsAvailable) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void redraw();
  }, delayMs);
}

async function redraw(): Promise<void> {
  try {
    const { requestWidgetUpdate } = await import('react-native-android-widget');
    const { NoteWidget } = await import('./NoteWidget');
    const { loadWidgetState, NOTE_WIDGET } = await import('./widgetData');
    await requestWidgetUpdate({
      widgetName: NOTE_WIDGET,
      renderWidget: async (info) => <NoteWidget state={await loadWidgetState(info.widgetId)} />,
    });
  } catch (e) {
    console.error('[widget] mise à jour', e);
  }
}
