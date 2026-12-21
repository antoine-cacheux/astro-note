/**
 * Accès aux données pour le widget de l'écran d'accueil.
 *
 * Le widget tourne hors de l'interface de l'app (tâche Android en arrière-plan,
 * écran de configuration) : il ouvre sa propre connexion à la même base.
 */
import { openDatabaseAsync } from 'expo-sqlite';
import { deps } from '../data/RepoProvider';
import { createExpoDb } from '../db/expoDb';
import { migrate } from '../db/migrations';
import type { Db } from '../db/types';
import { noteToWidgetRows, toggleTaskInHtml, type WidgetRow } from '../domain/widgetContent';
import { createRepos, type Repos } from '../repositories';
import { Appearance } from 'react-native';
import { getSystemPalette, type SystemPalette } from '../ui/systemColors';
import { resolveThemeChoice, themeFor, type Theme } from '../ui/theme';

export const DB_NAME = 'notes.db';
export const NOTE_WIDGET = 'Note';
const SETTING_THEME = 'theme';
const widgetKey = (widgetId: number) => `widget:${widgetId}`;

let opening: Promise<{ db: Db; repos: Repos }> | null = null;

/** Connexion partagée (créée une fois par processus). */
export function widgetStore(): Promise<{ db: Db; repos: Repos }> {
  opening ??= (async () => {
    const sqlite = await openDatabaseAsync(DB_NAME);
    // L'app peut écrire en même temps : on attend au lieu d'échouer.
    await sqlite.execAsync('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000;');
    const db = createExpoDb(sqlite);
    await migrate(db);
    return { db, repos: createRepos(db, deps) };
  })().catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

export interface WidgetNote {
  id: string;
  title: string;
  rows: WidgetRow[];
  bgColor: string | null;
}

/**
 * Couleurs du widget : celles du système (Material You, comme les widgets Google
 * voisins) quand le téléphone en fournit, sinon celles du thème de l'app.
 */
export interface WidgetLook {
  theme: Theme;
  system: SystemPalette | null;
  dark: boolean;
}

export type WidgetState =
  | ({ kind: 'unconfigured' } & WidgetLook)
  | ({ kind: 'missing' } & WidgetLook)
  | ({ kind: 'note'; note: WidgetNote } & WidgetLook);

async function currentLook(repos: Repos): Promise<WidgetLook> {
  const id = await repos.settings.get(SETTING_THEME);
  const dark = Appearance.getColorScheme() === 'dark';
  const system = getSystemPalette();
  return { theme: themeFor(resolveThemeChoice(id), dark, system), system, dark };
}

export async function getWidgetNoteId(widgetId: number): Promise<string | null> {
  const { repos } = await widgetStore();
  return repos.settings.get(widgetKey(widgetId));
}

export async function setWidgetNoteId(widgetId: number, noteId: string): Promise<void> {
  const { repos } = await widgetStore();
  await repos.settings.set(widgetKey(widgetId), noteId);
}

export async function forgetWidget(widgetId: number): Promise<void> {
  const { repos } = await widgetStore();
  await repos.settings.remove(widgetKey(widgetId));
}

/** Tout ce qu'il faut pour dessiner le widget n° widgetId. */
export async function loadWidgetState(widgetId: number): Promise<WidgetState> {
  const { repos } = await widgetStore();
  const look = await currentLook(repos);
  const noteId = await repos.settings.get(widgetKey(widgetId));
  if (!noteId) return { kind: 'unconfigured', ...look };
  const note = await repos.notes.getById(noteId);
  if (!note || note.deletedAt !== null) return { kind: 'missing', ...look };
  return {
    kind: 'note',
    ...look,
    note: { id: note.id, title: note.title, rows: noteToWidgetRows(note.body), bgColor: note.bgColor },
  };
}

/** Coche / décoche une case de la note depuis le widget. */
export async function toggleWidgetTask(noteId: string, taskIndex: number): Promise<void> {
  const { db, repos } = await widgetStore();
  await db.transaction(async () => {
    const note = await repos.notes.getById(noteId);
    if (!note || note.deletedAt !== null) return;
    const body = toggleTaskInHtml(note.body, taskIndex);
    if (body !== null) await repos.notes.update(noteId, { body });
  });
}

/** Notes proposées dans l'écran de choix du widget (les plus récentes d'abord). */
export async function listNotesForWidget() {
  const { repos } = await widgetStore();
  return repos.notes.list({});
}
