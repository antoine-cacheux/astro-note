import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NoteImage } from '../domain/models';
import { imageCachePolicy, imageUri } from '../services/imageStorage';
import { space } from '../ui/theme';
import { createStyles } from '../ui/ThemeProvider';

interface Props {
  image: NoteImage | null;
  onClose: () => void;
  onDelete: (image: NoteImage) => void;
}

/** Affichage plein écran d'une image de la note. */
export function ImageViewer({ image, onClose, onDelete }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={!!image} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {image && (
          <Image source={{ uri: imageUri(image.filePath) }} cachePolicy={imageCachePolicy(image.filePath)} style={styles.image} contentFit="contain" />
        )}
        <View style={[styles.bar, { top: insets.top + space.sm }]}>
          <Pressable onPress={onClose} hitSlop={12} style={styles.button} accessibilityLabel="Fermer">
            <MaterialIcons name="close" size={26} color="#fff" />
          </Pressable>
          <Pressable
            onPress={() => image && onDelete(image)}
            hitSlop={12}
            style={styles.button}
            accessibilityLabel="Supprimer l'image"
          >
            <MaterialIcons name="delete-outline" size={26} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: '#000' },
  image: { flex: 1 },
  bar: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
