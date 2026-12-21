import Icon from '../../ui/Icon';
import { ThemeIcon } from '../../components/ThemeIcon';
import type { ThemeIconName } from '../../components/ThemeIcon';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Animated, BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSelectAnimation } from '../../components/NoteCard';
import { useIslandInset } from '../../components/IslandTabBar';
import { NameDialog } from '../../components/NameDialog';
import { PageHeader } from '../../components/PageHeader';
import { SelectionBar } from '../../components/SelectionBar';
import { useRepos, useVault } from '../../data/RepoProvider';
import { enqueueWrite, whenWritesIdle } from '../../data/writeQueue';
import type { Folder } from '../../domain/models';
import { space } from '../../ui/theme';
import { createStyles, useTheme } from '../../ui/ThemeProvider';

type Dialog = { kind: 'new' } | { kind: 'rename'; folder: Folder } | null;

/** Onglet Dossiers : naviguer dans les dossiers et les gérer. */
export default function FoldersScreen() {
  const t = useTheme();
  const styles = useStyles();
  const repos = useRepos();
  const vault = useVault();
  const router = useRouter();
  const islandInset = useIslandInset();
  const [vaultCount, setVaultCount] = useState<number | null>(null);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [unfiled, setUnfiled] = useState(0);
  const [trashCount, setTrashCount] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    await whenWritesIdle();
    const [f, u, v, hasVault, trash] = await Promise.all([
      repos.folders.list(),
      repos.folders.countUnfiled(),
      vault.count(),
      vault.exists(),
      repos.notes.countTrash(),
    ]);
    setTrashCount(trash);
    setVaultCount(hasVault ? v : null);
    setFolders(f);
    setUnfiled(u);
    setLoaded(true);
  }, [repos, vault]);

  useFocusEffect(
    useCallback(() => {
      load().catch((e) => console.error(e));
    }, [load]),
  );

  async function write(task: () => Promise<unknown>) {
    await enqueueWrite(task);
    await load();
  }

  const open = (id: string) => router.push({ pathname: '/folder/[id]', params: { id } });

  // --- Sélection (appui long) : renommer, supprimer --------------------------
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const selected = useMemo(() => folders.filter((f) => selectedIds.has(f.id)), [folders, selectedIds]);
  const selecting = selected.length > 0;
  const clearSelection = () => setSelectedIds(new Set());

  function toggle(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Retour Android : sort du mode sélection.
  useEffect(() => {
    if (!selecting) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedIds(new Set());
      return true;
    });
    return () => sub.remove();
  }, [selecting]);

  function confirmDeleteSelected() {
    const chosen = selected;
    const notes = chosen.reduce((sum, f) => sum + f.noteCount, 0);
    const many = chosen.length > 1;
    Alert.alert(
      many ? `Supprimer ${chosen.length} dossiers ?` : `Supprimer « ${chosen[0].name} » ?`,
      notes > 0
        ? `Les notes ne sont pas supprimées : ${notes > 1 ? `${notes} notes passeront` : '1 note passera'} dans « Sans dossier ».`
        : many
          ? 'Ces dossiers sont vides.'
          : 'Ce dossier est vide.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            clearSelection();
            write(async () => {
              for (const f of chosen) await repos.folders.remove(f.id);
            }).catch((e) => {
              console.error('Suppression de dossiers', e);
              Alert.alert('Erreur', "Les dossiers n'ont pas pu être supprimés.");
            });
          },
        },
      ],
    );
  }

  return (
    <>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: islandInset + space.xl }]}
      >
        <PageHeader title="Dossiers" />
        <View style={[styles.card, styles.vaultCard]}>
          <Row
            icon="lock"
            accent
            label="Coffre"
            detail={vaultCount === null ? 'Notes chiffrées, protégées par un code' : undefined}
            count={vaultCount ?? undefined}
            onPress={() => router.push('/vault')}
          />
        </View>

        <View style={styles.card}>
          <Row icon="inbox" label="Sans dossier" count={unfiled} onPress={() => open('none')} />
          {folders.map((f) => (
            <Row
              key={f.id}
              icon="folder"
              label={f.name}
              count={f.noteCount}
              onPress={() => (selecting ? toggle(f.id) : open(f.id))}
              onLongPress={() => toggle(f.id)}
              selectionMode={selecting}
              selected={selectedIds.has(f.id)}
            />
          ))}
        </View>

        {loaded && folders.length === 0 && (
          <Text style={styles.hint}>Créez des dossiers pour classer vos notes (Maison, Travail…).</Text>
        )}

        {folders.length > 0 && !selecting && (
          <Text style={styles.tip}>Appui long sur un dossier pour le renommer ou le supprimer.</Text>
        )}

        <Pressable
          onPress={() => setDialog({ kind: 'new' })}
          style={({ pressed }) => [styles.newButton, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <ThemeIcon name="newFolder" size={22} color={t.colors.accent} />
          <Text style={styles.newText}>Nouveau dossier</Text>
        </Pressable>

        <View style={[styles.card, styles.trashCard]}>
          <Row
            icon="trash"
            label="Corbeille"
            detail={`Notes supprimées, gardées 30 jours`}
            count={trashCount}
            onPress={() => router.push('/trash')}
          />
        </View>
      </ScrollView>

      {selecting && (
        <SelectionBar
          count={selected.length}
          noun="dossier"
          bottom={islandInset + space.sm}
          onClose={clearSelection}
          actions={[
            {
              icon: 'edit',
              label: 'Renommer',
              disabled: selected.length !== 1,
              onPress: () => {
                const folder = selected[0];
                clearSelection();
                setDialog({ kind: 'rename', folder });
              },
            },
            { icon: 'delete-outline', label: 'Supprimer', danger: true, onPress: confirmDeleteSelected },
          ]}
        />
      )}

      <NameDialog
        visible={dialog !== null}
        title={dialog?.kind === 'rename' ? 'Renommer le dossier' : 'Nouveau dossier'}
        placeholder="Nom du dossier"
        confirmLabel={dialog?.kind === 'rename' ? 'Renommer' : 'Créer'}
        initialValue={dialog?.kind === 'rename' ? dialog.folder.name : ''}
        onSubmit={(name) =>
          dialog?.kind === 'rename'
            ? write(() => repos.folders.rename(dialog.folder.id, name))
            : write(() => repos.folders.create(name))
        }
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function Row(props: {
  icon: ThemeIconName;
  label: string;
  /** Texte secondaire sous le nom. */
  detail?: string;
  accent?: boolean;
  count?: number;
  onPress: () => void;
  onLongPress?: () => void;
  /** Mode sélection : case à cocher, cochée si `selected`. */
  selectionMode?: boolean;
  selected?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles();
  const pick = useSelectAnimation(!!props.selected);
  const checkable = props.selectionMode && props.onLongPress;
  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      delayLongPress={350}
      // Diffusion depuis le point touché, comme sur les cartes de notes.
      android_ripple={{ color: t.colors.accent + '33', foreground: true }}
      style={styles.row}
      accessibilityRole={checkable ? 'checkbox' : 'button'}
      accessibilityState={checkable ? { checked: !!props.selected } : undefined}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: t.colors.accentSoft, opacity: pick }]}
      />
      <ThemeIcon name={props.icon} size={22} color={props.accent ? t.colors.accent : t.colors.textMuted} />
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, props.accent && styles.accentLabel]} numberOfLines={1}>
          {props.label}
        </Text>
        {props.detail && <Text style={styles.detail}>{props.detail}</Text>}
      </View>
      {props.count !== undefined && <Text style={styles.count}>{props.count}</Text>}
      {checkable && (
        <Animated.View
          style={{
            transform: [{ scale: pick.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1.25, 1] }) }],
          }}
        >
          <Icon
            name={props.selected ? 'check-box' : 'check-box-outline-blank'}
            filled={props.selected}
            size={24}
            color={props.selected ? t.colors.accent : t.colors.textMuted}
          />
        </Animated.View>
      )}
    </Pressable>
  );
}

const useStyles = createStyles((t) => ({
  screen: { flex: 1 }, // fond transparent : le décor du thème apparaît derrière
  content: { padding: space.lg, paddingTop: 0, paddingBottom: space.xl * 2 },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: t.outlineWidth,
    borderColor: t.colors.outline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.border,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, color: t.colors.text },
  accentLabel: { fontWeight: '600' },
  detail: { fontSize: 12, color: t.colors.textMuted, marginTop: 2 },
  vaultCard: { marginBottom: space.lg },
  trashCard: { marginTop: space.xl },
  count: { color: t.colors.textMuted, minWidth: 20, textAlign: 'right' },
  tip: { color: t.colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: space.md },
  hint: { color: t.colors.textMuted, marginTop: space.lg, textAlign: 'center', lineHeight: 20 },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.lg,
    paddingVertical: space.md,
    borderRadius: t.radius.md,
    // Sans contours (Couleurs du système) : bouton tonal plein à la place du pointillé.
    borderWidth: t.outlineWidth ? 1 : 0,
    borderColor: t.colors.accent,
    borderStyle: 'dashed',
    backgroundColor: t.outlineWidth ? undefined : t.colors.accentSoft,
  },
  newText: { color: t.colors.accent, fontSize: 16, fontWeight: '600' },
}));
