'use no memo';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { ACTION_TOGGLE, NoteWidget } from './NoteWidget';
import { forgetWidget, loadWidgetState, NOTE_WIDGET, toggleWidgetTask } from './widgetData';

/** Événements du widget (ajout, mise à jour, toucher…), reçus même app fermée. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const { widgetInfo, widgetAction } = props;
  if (widgetInfo.widgetName !== NOTE_WIDGET) return;

  try {
    switch (widgetAction) {
      case 'WIDGET_DELETED':
        await forgetWidget(widgetInfo.widgetId);
        return;
      case 'WIDGET_CLICK':
        if (props.clickAction === ACTION_TOGGLE) {
          const { noteId, index } = props.clickActionData ?? {};
          if (typeof noteId === 'string' && typeof index === 'number') {
            await toggleWidgetTask(noteId, index);
          }
        }
        break;
      default:
        break;
    }
    const state = await loadWidgetState(widgetInfo.widgetId);
    props.renderWidget(<NoteWidget state={state} />);
  } catch (e) {
    console.error('[widget]', widgetAction, e);
  }
}
