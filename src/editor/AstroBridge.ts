/**
 * Pont « astro », côté app : envoie les commandes à l'éditeur personnalisé
 * (editor-web/astroWeb.ts) et y injecte le style des tableaux, de la recherche
 * et des outils de liste. Aucune dépendance à Tiptap ici (code natif).
 */
import { BridgeExtension } from '@10play/tentap-editor';
import { ASTRO_BRIDGE, ASTRO_COMMAND, type AstroCommand, type AstroState } from './astroProtocol';
import { ASTRO_EDITOR_CSS } from './astroCss';

export interface AstroInstance {
  astro: (command: AstroCommand) => void;
}

export const AstroBridge = new BridgeExtension<AstroState, AstroInstance, { type: string; payload?: AstroCommand }>({
  forceName: ASTRO_BRIDGE,
  extendCSS: ASTRO_EDITOR_CSS,
  extendEditorInstance: (sendBridgeMessage) => ({
    astro: (command: AstroCommand) => sendBridgeMessage({ type: ASTRO_COMMAND, payload: command }),
  }),
});

/** État de l'éditeur, avec les champs du pont astro (absents tant que la page n'a rien publié). */
export function astroState(state: object): Partial<AstroState> {
  return state as Partial<AstroState>;
}
