import type { Db, Deps } from '../db/types';
import { createFoldersRepo } from './folders';
import { createImagesRepo } from './images';
import { createNotesRepo } from './notes';
import { createSettingsRepo } from './settings';
import { createTagsRepo } from './tags';

export function createRepos(db: Db, deps: Deps) {
  return {
    notes: createNotesRepo(db, deps),
    folders: createFoldersRepo(db, deps),
    tags: createTagsRepo(db, deps),
    images: createImagesRepo(db, deps),
    settings: createSettingsRepo(db),
  };
}

export type Repos = ReturnType<typeof createRepos>;
