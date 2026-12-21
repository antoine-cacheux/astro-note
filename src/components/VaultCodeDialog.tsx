import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { space } from '../ui/theme';
import { createStyles, useTheme } from '../ui/ThemeProvider';
import { MIN_VAULT_CODE_LENGTH } from '../vault/vaultCrypto';

interface Props {
  visible: boolean;
  /** new : nouveau code + confirmation ; enter : saisie simple. */
  mode: 'new' | 'enter';
  title: string;
  text?: string;
  confirmLabel: string;
  error?: string | null;
  onSubmit: (code: string) => void;
  onClose: () => void;
}

/** Saisie d'un code du Coffre (nouveau code, ou code d'un Coffre sauvegardé). */
export function VaultCodeDialog(props: Props) {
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

function Content({ mode, title, text, confirmLabel, error, onSubmit, onClose }: Props) {
  const t = useTheme();
  const styles = useStyles();
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [visible, setVisible] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function submit() {
    if (mode === 'new') {
      if (code.length < MIN_VAULT_CODE_LENGTH) {
        setLocalError(`Au moins ${MIN_VAULT_CODE_LENGTH} caractères.`);
        return;
      }
      if (code !== confirm) {
        setLocalError('Les deux codes ne sont pas identiques.');
        return;
      }
    } else if (!code) return;
    setLocalError(null);
    onSubmit(code);
  }

  const shownError = localError ?? error;
  return (
    <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        {text && <Text style={styles.text}>{text}</Text>}
        <View style={styles.inputRow}>
          <TextInput
            autoFocus
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setLocalError(null);
            }}
            placeholder={mode === 'new' ? 'Nouveau code' : 'Code du Coffre'}
            placeholderTextColor={t.colors.textMuted}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            returnKeyType={mode === 'new' ? 'next' : 'done'}
            onSubmitEditing={mode === 'enter' ? submit : undefined}
          />
          <Pressable onPress={() => setVisible((v) => !v)} hitSlop={8} accessibilityLabel="Afficher le code">
            <MaterialIcons name={visible ? 'visibility-off' : 'visibility'} size={22} color={t.colors.textMuted} />
          </Pressable>
        </View>
        {mode === 'new' && (
          <View style={styles.inputRow}>
            <TextInput
              value={confirm}
              onChangeText={(v) => {
                setConfirm(v);
                setLocalError(null);
              }}
              placeholder="Confirmer le code"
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
            <Text style={styles.confirm}>{confirmLabel}</Text>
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
