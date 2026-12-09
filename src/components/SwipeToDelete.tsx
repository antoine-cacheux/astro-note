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
  // Longueur de la lame (0 → 1) : pleine quand le seuil est atteint.
  const reach = Math.max(1, w * TRIGGER);
  const leftLength = x.interpolate({ inputRange: [0, reach], outputRange: [0.02, 1], extrapolate: 'clamp' });
  const rightLength = x.interpolate({ inputRange: [-reach, 0], outputRange: [1, 0.02], extrapolate: 'clamp' });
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
      {w > 0 && t.saber && (
        // Côté obscur : une lame rouge s'allume depuis le bord et suit le doigt.
        <View style={[styles.behind, { backgroundColor: t.colors.chipBg }]} pointerEvents="none">
          <Animated.View style={[styles.saberSide, { opacity: leftOpacity }]}>
            <View style={styles.hilt} />
            <Animated.View
              style={[
                styles.saberBlade,
                armed && styles.saberArmed,
                { width: w * TRIGGER - 40, transformOrigin: 'left center', transform: [{ scaleX: leftLength }] },
              ]}
            />
          </Animated.View>
          <Animated.View style={[styles.saberSide, styles.saberRight, { opacity: rightOpacity }]}>
            <View style={styles.hilt} />
            <Animated.View
              style={[
                styles.saberBlade,
                armed && styles.saberArmed,
                { width: w * TRIGGER - 40, transformOrigin: 'right center', transform: [{ scaleX: rightLength }] },
              ]}
            />
          </Animated.View>
          {armed && <Text style={[styles.label, styles.saberLabel]}>Relâchez</Text>}
        </View>
      )}
      {w > 0 && !t.saber && (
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
  saberSide: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  saberRight: { flexDirection: 'row-reverse' },
  hilt: { width: 18, height: 8, borderRadius: 2, backgroundColor: '#5A5C66', borderWidth: 1, borderColor: '#8A8D98' },
  saberBlade: {
    height: 4,
    borderRadius: 2,
    backgroundColor: t.saber?.core,
    boxShadow: t.saber ? `0px 0px 8px 2px ${t.saber.blade}` : undefined,
  },
  saberArmed: { height: 6, boxShadow: t.saber ? `0px 0px 14px 4px ${t.saber.blade}` : undefined },
  saberLabel: { position: 'absolute', alignSelf: 'center', left: 0, right: 0, textAlign: 'center', bottom: 6, color: t.colors.accent },
  labelArmed: { color: t.iconSet === 'pixel' ? t.colors.onAccent : '#FFFFFF' },
}));
