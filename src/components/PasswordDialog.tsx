import MaterialIcons from '@expo/vector-icons/MaterialIcons';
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
import { MIN_PASSWORD_LENGTH } from '../backup/crypto';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';

interface Props {
  visible: boolean;
  /** export : saisie + confirmation ; import : saisie simple. */
  mode: 'export' | 'import';
  /** Erreur à afficher (ex. mot de passe incorrect), gérée par l'appelant. */
  error?: string | null;
  onSubmit: (password: string) => void;
  onClose: () => void;
}

export function PasswordDialog(props: Props) {
  return (
    <Modal
      statusBarTranslucent
      navigationBarTranslucent
      visible={props.visible}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      {props.visible && <Content {...props} />}
    </Modal>
  );
}

function Content({ mode, error, onSubmit, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function submit() {
    if (mode === 'export') {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setLocalError(`Au moins ${MIN_PASSWORD_LENGTH} caractères.`);
        return;
      }
      if (password !== confirm) {
        setLocalError('Les deux mots de passe ne sont pas identiques.');
        return;
      }
    } else if (!password) {
      return;
    }
    setLocalError(null);
    onSubmit(password);
  }

  const shownError = localError ?? error;

  return (
    <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.card}>
        <Text style={styles.title}>
          {mode === 'export' ? 'Protéger la sauvegarde' : 'Mot de passe de la sauvegarde'}
        </Text>
        {mode === 'export' && (
          <Text style={styles.text}>
            La sauvegarde est chiffrée avec ce mot de passe. Il sera demandé pour la restaurer.{' '}
            <Text style={styles.warning}>S’il est oublié, la sauvegarde est irrécupérable.</Text>
          </Text>
        )}
        <View style={styles.inputRow}>
          <TextInput
            autoFocus
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              setLocalError(null);
            }}
            placeholder="Mot de passe"
            placeholderTextColor={t.colors.textMuted}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            returnKeyType={mode === 'export' ? 'next' : 'done'}
            onSubmitEditing={mode === 'import' ? submit : undefined}
          />
          <Pressable onPress={() => setVisible((v) => !v)} hitSlop={8} accessibilityLabel="Afficher le mot de passe">
            <MaterialIcons name={visible ? 'visibility-off' : 'visibility'} size={22} color={t.colors.textMuted} />
          </Pressable>
        </View>
        {mode === 'export' && (
          <View style={styles.inputRow}>
            <TextInput
              value={confirm}
              onChangeText={(t) => {
                setConfirm(t);
                setLocalError(null);
              }}
              placeholder="Confirmer le mot de passe"
              placeholderTextColor={t.colors.textMuted}
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          </View>
        )}
        {shownError && <Text style={styles.error}>{shownError}</Text>}
        <View style={styles.actions}>
          <Pressable onPress={onClose} style={styles.button} hitSlop={8}>
            <Text style={styles.cancel}>Annuler</Text>
          </Pressable>
          <Pressable onPress={submit} style={styles.button} hitSlop={8}>
            <Text style={styles.confirm}>{mode === 'export' ? 'Exporter' : 'Importer'}</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = createStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.overlay, justifyContent: 'center', padding: space.xl },
  card: { backgroundColor: t.colors.surface, borderRadius: t.radius.lg, borderWidth: t.outlineWidth, borderColor: t.colors.outline, padding: space.lg, gap: space.md },
  title: { fontSize: 18, fontWeight: '600', color: t.colors.text },
  text: { color: t.colors.textMuted, lineHeight: 20 },
  warning: { color: t.colors.danger, fontWeight: '600' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    borderRadius: t.radius.sm,
    paddingRight: space.md,
  },
  input: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.sm, fontSize: 16, color: t.colors.text },
  error: { color: t.colors.danger },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.lg },
  button: { paddingVertical: space.xs, paddingHorizontal: space.sm },
  cancel: { color: t.colors.textMuted, fontSize: 15, fontWeight: '600' },
  confirm: { color: t.colors.accent, fontSize: 15, fontWeight: '600' },
}));
