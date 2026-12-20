import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ValidationError } from '../domain/models';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  visible: boolean;
  title: string;
  placeholder?: string;
  initialValue?: string;
  confirmLabel?: string;
  /** Propositions cliquables sous le champ (ex. étiquettes existantes). */
  suggestions?: string[];
  onSubmit: (value: string) => Promise<void>;
  onClose: () => void;
}

/** Boîte de dialogue de saisie d'un nom (Alert.prompt n'existe pas sur Android). */
export function NameDialog(props: Props) {
  return (
    <Modal statusBarTranslucent navigationBarTranslucent visible={props.visible} transparent animationType="fade" onRequestClose={props.onClose}>
      {/* Contenu monté seulement à l'ouverture : la saisie repart de initialValue. */}
      {props.visible && <DialogContent {...props} />}
    </Modal>
  );
}

function DialogContent({
  title,
  placeholder,
  initialValue = '',
  confirmLabel = 'Valider',
  suggestions = [],
  onSubmit,
  onClose,
}: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(v = value) {
    if (busy) return;
    setBusy(true);
    try {
      await onSubmit(v);
      onClose();
    } catch (e) {
      setError(e instanceof ValidationError ? e.message : 'Une erreur est survenue.');
      if (!(e instanceof ValidationError)) console.error(e);
    } finally {
      setBusy(false);
    }
  }

  const needle = value.trim().toLowerCase();
  const shown = suggestions
    .filter((s) => !needle || s.toLowerCase().includes(needle))
    .slice(0, 8);

  return (
    <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <TextInput
            autoFocus
            value={value}
            onChangeText={(t) => {
              setValue(t);
              setError(null);
            }}
            placeholder={placeholder}
            placeholderTextColor={t.colors.textMuted}
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={() => submit()}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          {shown.length > 0 && (
            <View style={styles.suggestions}>
              {shown.map((s) => (
                <Pressable key={s} onPress={() => submit(s)} style={styles.suggestion}>
                  <Text style={styles.suggestionText}>{s}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.actions}>
            <Pressable onPress={onClose} style={styles.button} hitSlop={8}>
              <Text style={styles.cancel}>Annuler</Text>
            </Pressable>
            <Pressable onPress={() => submit()} style={styles.button} hitSlop={8} disabled={busy}>
              <Text style={styles.confirm}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: {
    flex: 1,
    backgroundColor: t.colors.overlay,
    justifyContent: 'center',
    padding: space.xl,
  },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: t.outlineWidth, borderColor: t.colors.outline, padding: space.lg },
  title: { fontSize: 18, fontWeight: '600', color: t.colors.text, marginBottom: space.md },
  input: {
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    borderRadius: t.radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 16,
    color: t.colors.text,
  },
  error: { color: t.colors.danger, marginTop: space.sm },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  suggestion: {
    backgroundColor: t.colors.chipBg,
    borderRadius: t.radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  suggestionText: { color: t.colors.text },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.lg, marginTop: space.lg },
  button: { paddingVertical: space.xs, paddingHorizontal: space.sm },
  cancel: { color: t.colors.textMuted, fontSize: 15, fontWeight: '600' },
  confirm: { color: t.colors.accent, fontSize: 15, fontWeight: '600' },
}));
