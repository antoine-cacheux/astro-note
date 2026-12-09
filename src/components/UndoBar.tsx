import { useEffect, useState } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notifyNotesChanged } from '../data/changes';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

/** Durée d'affichage du bandeau. */
const DURATION_MS = 5000;

interface Offer {
  id: number;
  message: string;
  undo: () => Promise<unknown>;
}

let current: Offer | null = null;
let nextId = 1;
const subscribers = new Set<(offer: Offer | null) => void>();

function publish(offer: Offer | null) {
  current = offer;
  subscribers.forEach((s) => s(offer));
}

/**
 * Affiche quelques secondes « message — Annuler ». `undo` est lancé si
 * l'utilisateur touche Annuler ; les listes se rechargent ensuite.
 */
export function showUndo(message: string, undo: () => Promise<unknown>): void {
  publish({ id: nextId++, message, undo });
}

/** Bandeau global (posé une fois, au-dessus de tous les écrans). */
export function UndoBar() {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [offer, setOffer] = useState<Offer | null>(current);
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    subscribers.add(setOffer);
    return () => {
      subscribers.delete(setOffer);
    };
  }, []);

  useEffect(() => {
    if (!offer) return;
    Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
        if (current?.id === offer.id) publish(null);
      });
    }, DURATION_MS);
    return () => clearTimeout(timer);
  }, [offer, opacity]);

  if (!offer) return null;

  function undo() {
    if (!offer) return;
    publish(null);
    offer
      .undo()
      .then(notifyNotesChanged)
      .catch((e) => console.error('Annulation', e));
  }

  return (
    <Animated.View style={[styles.bar, { bottom: insets.bottom + 76, opacity }]} accessibilityLiveRegion="polite">
      <Text style={styles.message} numberOfLines={2}>
        {offer.message}
      </Text>
      <Pressable onPress={undo} hitSlop={10} accessibilityRole="button" style={styles.button}>
        <Text style={[styles.action, { color: t.colors.accent }]}>Annuler</Text>
      </Pressable>
    </Animated.View>
  );
}

const useStyles = createStyles((t) => ({
  bar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    paddingLeft: space.lg,
    paddingRight: space.md,
    borderRadius: t.radius.md,
    backgroundColor: t.dark ? t.colors.surface : '#2B2B2B',
    borderWidth: t.dark ? 1 : 0,
    borderColor: t.colors.border,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  message: { flex: 1, color: t.dark ? t.colors.text : '#FFFFFF', fontSize: 15 },
  button: { paddingHorizontal: space.sm, paddingVertical: space.xs },
  action: { fontSize: 15, fontWeight: '700', textTransform: 'uppercase' },
}));
