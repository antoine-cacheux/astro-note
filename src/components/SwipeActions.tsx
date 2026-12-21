import Icon from '../ui/Icon';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Part de la largeur à parcourir vers la gauche pour la corbeille (« jusqu'au bout »). */
const TRASH_TRIGGER = 0.55;
/** Vers la droite (épingler) : geste plus court, sans confirmation. */
const PIN_TRIGGER = 0.35;

type Armed = 'pin' | 'trash' | null;

interface Props {
  children: ReactNode;
  /** Titre et message de la fenêtre de confirmation de la corbeille. */
  confirmTitle: string;
  confirmMessage: string;
  confirmLabel: string;
  /** Appelé après confirmation ; la carte reste hors de l'écran (la liste la retire). */
  onConfirm: () => void;
  /** Glisser vers la droite : épingle / désépingle (absent : geste désactivé). */
  pinned?: boolean;
  onTogglePin?: () => void;
}

/**
 * Carte que l'on fait glisser :
 * - vers la droite : épingle (ou désépingle) la note, la carte revient en place ;
 * - vers la gauche, jusqu'au bout : corbeille, après confirmation.
 * Lâchée avant le seuil, la carte revient.
 */
export function SwipeActions({
  children,
  confirmTitle,
  confirmMessage,
  confirmLabel,
  onConfirm,
  pinned,
  onTogglePin,
}: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [x] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  const [armed, setArmed] = useState<Armed>(null);
  const [gesture] = useState(() => createSwipeGesture(x, setArmed));
  useEffect(() => {
    gesture.setProps({ confirmTitle, confirmMessage, confirmLabel, onConfirm, onTogglePin });
  });

  // Chaque côté n'apparaît que dans son sens de glissement.
  const pinOpacity = x.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const trashOpacity = x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const pinArmed = armed === 'pin';
  const trashArmed = armed === 'trash';
  const pinInk = pinArmed ? t.colors.onAccent : t.colors.accent;
  const trashInk = trashArmed ? '#FFFFFF' : t.colors.danger;
  return (
    <View
      onLayout={(e) => {
        gesture.setWidth(e.nativeEvent.layout.width);
        setW(e.nativeEvent.layout.width);
      }}
    >
      {w > 0 && (
        <>
          {onTogglePin && (
            <Animated.View
              style={[
                styles.behind,
                { opacity: pinOpacity, backgroundColor: pinArmed ? t.colors.accent : t.colors.chipBg },
              ]}
              pointerEvents="none"
            >
              <View style={[styles.side, { transform: [{ scale: pinArmed ? 1.12 : 1 }] }]}>
                <Icon name="push-pin" filled={!pinned} size={24} color={pinInk} />
                <Text style={[styles.label, { color: pinInk }]}>{pinned ? 'Désépingler' : 'Épingler'}</Text>
              </View>
            </Animated.View>
          )}
          <Animated.View
            style={[
              styles.behind,
              styles.right,
              { opacity: trashOpacity, backgroundColor: trashArmed ? t.colors.danger : t.colors.chipBg },
            ]}
            pointerEvents="none"
          >
            <View style={[styles.side, { transform: [{ scale: trashArmed ? 1.12 : 1 }] }]}>
              <Text style={[styles.label, { color: trashInk }]}>{trashArmed ? 'Relâchez' : 'Corbeille'}</Text>
              <Icon name="delete" size={26} color={trashInk} />
            </View>
          </Animated.View>
        </>
      )}
      <Animated.View style={{ transform: [{ translateX: x }] }} {...gesture.responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

type GestureProps = Pick<Props, 'confirmTitle' | 'confirmMessage' | 'confirmLabel' | 'onConfirm' | 'onTogglePin'>;

/** Geste de glissement : suit le doigt, arme l'action au-delà du seuil, l'exécute au lâcher. */
function createSwipeGesture(x: Animated.Value, setArmed: (armed: Armed) => void) {
  let width = 0;
  let armed: Armed = null;
  let props: GestureProps | null = null;

  function setArmedOnce(value: Armed) {
    if (armed === value) return;
    armed = value;
    setArmed(value);
  }

  function back() {
    setArmedOnce(null);
    Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
  }

  function askConfirm() {
    Animated.timing(x, { toValue: -width, duration: 160, useNativeDriver: true }).start(() => {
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

  function armedFor(dx: number): Armed {
    if (width <= 0) return null;
    if (dx <= -width * TRASH_TRIGGER) return 'trash';
    if (dx >= width * PIN_TRIGGER && props?.onTogglePin) return 'pin';
    return null;
  }

  const responder = PanResponder.create({
    // Geste nettement horizontal : le défilement vertical de la liste reste libre.
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => x.stopAnimation(),
    onPanResponderMove: (_, g) => {
      // Sans épinglage, la carte ne part pas vers la droite (juste un peu de résistance).
      const dx = g.dx > 0 && !props?.onTogglePin ? Math.min(g.dx * 0.2, 24) : g.dx;
      x.setValue(dx);
      setArmedOnce(armedFor(dx));
    },
    onPanResponderRelease: (_, g) => {
      const action = armedFor(g.dx);
      if (action === 'trash') return askConfirm();
      if (action === 'pin') props?.onTogglePin?.();
      back();
    },
    onPanResponderTerminate: back,
  });

  return {
    responder,
    setWidth: (value: number) => {
      width = value;
    },
    setProps: (value: GestureProps) => {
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
    paddingHorizontal: 22,
  },
  right: { justifyContent: 'flex-end' },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontWeight: '600', fontSize: 14 },
}));
