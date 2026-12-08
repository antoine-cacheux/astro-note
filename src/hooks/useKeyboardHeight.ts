import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Hauteur actuelle du clavier (0 s'il est fermé).
 * Sur Android, en affichage bord à bord, la fenêtre n'est plus redimensionnée
 * et KeyboardAvoidingView ne suffit pas : on décale le contenu nous-mêmes.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => {
      // Chevauchement réel depuis le bas de l'écran : sur Android, `height`
      // n'inclut pas la barre de navigation système, que le clavier recouvre.
      const overlap = Dimensions.get('screen').height - e.endCoordinates.screenY;
      setHeight(Math.max(e.endCoordinates.height, overlap));
    });
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
