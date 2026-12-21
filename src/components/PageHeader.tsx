import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { RoundIconButton } from './RoundIconButton';
import { ScreenTitle } from './ScreenTitle';

interface Props {
  title: string;
  /** Bouton retour (écrans ouverts depuis un autre). */
  back?: boolean;
  /** Boutons à droite du titre. */
  right?: ReactNode;
}

/**
 * Titre d'écran, placé en tête du contenu : il défile avec lui au lieu de rester
 * fixe en haut de l'écran.
 */
export function PageHeader({ title, back, right }: Props) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {back && <RoundIconButton icon="arrow-back" onPress={() => router.back()} accessibilityLabel="Retour" />}
      <View style={styles.title}>
        <ScreenTitle
          style={{
            fontFamily: t.fonts.title,
            fontWeight: t.fonts.title ? undefined : '600',
            color: t.colors.text,
            fontSize: back ? 22 : 26,
          }}
        >
          {title}
        </ScreenTitle>
      </View>
      {right && <View style={styles.right}>{right}</View>}
    </View>
  );
}

const useStyles = createStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingTop: space.xs },
  title: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));
