import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { ThemeIcon } from './ThemeIcon';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Part de la largeur à parcourir pour déclencher la suppression (« jusqu'au bout »). */
const TRIGGER = 0.55;

interface Props {
  children: ReactNode;
  /** Titre et message de la fenêtre de confirmation. */
  confirmTitle: string;
  confirmMessage: string;
  confirmLabel: string;
  /** Appelé après confirmation ; la carte reste hors de l'écran (la liste la retire). */
  onConfirm: () => void;
}

/**
 * Carte qu'on fait glisser vers la gauche ou la droite pour la supprimer :
 * une poubelle apparaît derrière ; il faut aller jusqu'au bout (plus de la
 * moitié de la largeur) puis confirmer. Lâchée avant, la carte revient.
 */
export function SwipeToDelete({ children, confirmTitle, confirmMessage, confirmLabel, onConfirm }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [x] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  const [armed, setArmed] = useState(false);
  const [gesture] = useState(() => createSwipeGesture(x, setArmed));
  useEffect(() => {
    gesture.setProps({ confirmTitle, confirmMessage, confirmLabel, onConfirm });
  });

  // Poubelle du côté découvert ; elle grossit une fois le seuil franchi.
  const leftOpacity = x.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const rightOpacity = x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const iconScale = armed ? 1.25 : 1;
  const label = armed ? 'Relâchez' : 'Corbeille';

  const ink = armed ? (t.iconSet === 'pixel' ? t.colors.onAccent : '#FFFFFF') : t.colors.danger;
  const icon = (
    <Animated.View style={{ transform: [{ scale: iconScale }] }}>
      {t.iconSet === 'material' ? <MaterialIcons name="delete" size={26} color={ink} /> : <ThemeIcon name="trash" size={26} color={ink} />}
    </Animated.View>
  );
  return (
    <View
      onLayout={(e) => {
        gesture.setWidth(e.nativeEvent.layout.width);
        setW(e.nativeEvent.layout.width);
      }}
    >
      {w > 0 && (
        <View style={[styles.behind, { backgroundColor: armed ? t.colors.danger : t.colors.chipBg }]} pointerEvents="none">
          <Animated.View style={[styles.side, { opacity: leftOpacity }]}>
            {icon}
            <Text style={[styles.label, armed && styles.labelArmed]}>{label}</Text>
          </Animated.View>
          <Animated.View style={[styles.side, styles.right, { opacity: rightOpacity }]}>
            <Text style={[styles.label, armed && styles.labelArmed]}>{label}</Text>
            {icon}
          </Animated.View>
        </View>
      )}
      <Animated.View style={{ transform: [{ translateX: x }] }} {...gesture.responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

type ConfirmProps = Pick<Props, 'confirmTitle' | 'confirmMessage' | 'confirmLabel' | 'onConfirm'>;

/** Geste de glissement : suit le doigt, arme la suppression au-delà du seuil, demande confirmation. */
function createSwipeGesture(x: Animated.Value, setArmed: (armed: boolean) => void) {
  let width = 0;
  let armed = false;
  let props: ConfirmProps | null = null;

  function setArmedOnce(value: boolean) {
    if (armed === value) return;
    armed = value;
    setArmed(value);
  }

  function back() {
    setArmedOnce(false);
    Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
  }

  function askConfirm(direction: number) {
    Animated.timing(x, { toValue: direction * width, duration: 160, useNativeDriver: true }).start(() => {
      if (!props) return back();
      Alert.alert(
        props.confirmTitle,
        props.confirmMessage,
        [
          { text: 'Annuler', style: 'cancel', onPress: back },
          { text: props.confirmLabel, style: 'destructive', onPress: props.onConfirm },
        ],
        { cancelable: true, onDismiss: back },
      );
    });
  }

  const responder = PanResponder.create({
    // Geste nettement horizontal : le défilement vertical de la liste reste libre.
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => x.stopAnimation(),
    onPanResponderMove: (_, g) => {
      x.setValue(g.dx);
      setArmedOnce(Math.abs(g.dx) >= width * TRIGGER);
    },
    onPanResponderRelease: (_, g) => {
      if (width > 0 && Math.abs(g.dx) >= width * TRIGGER) askConfirm(Math.sign(g.dx));
      else back();
    },
    onPanResponderTerminate: back,
  });

  return {
    responder,
    setWidth: (value: number) => {
      width = value;
    },
    setProps: (value: ConfirmProps) => {
      props = value;
    },
  };
}

const useStyles = createStyles((t) => ({
  behind: {
    ...StyleSheet.absoluteFill,
    borderRadius: t.radius.md,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
  },
  right: { justifyContent: 'flex-end' },
  label: { color: t.colors.danger, fontWeight: '600', fontSize: 14 },
  labelArmed: { color: t.iconSet === 'pixel' ? t.colors.onAccent : '#FFFFFF' },
}));
