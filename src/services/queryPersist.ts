import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';

// Keeps the last copy of the public map data on the phone, so the map and the
// project lists open instantly on the next launch. Fresh data still loads in
// the background and replaces it (the saved copy counts as already stale).
//
// Saved as files, not AsyncStorage: the pins are over 1 MB, and Android's
// AsyncStorage can't read back values near 2 MB, so the copy would silently
// stop working as the project list grows.

const PERSISTED: { key: string; queryKey: readonly unknown[] }[] = [
  { key: 'mappingg.cache.pins.v1', queryKey: ['pins'] },
  { key: 'mappingg.cache.mapData.v1', queryKey: ['mapData'] },
];
const MAX_AGE = 14 * 24 * 60 * 60_000;

interface Saved {
  at: number;
  data: unknown;
}

let dir: Directory | null | undefined;
function cacheDir(): Directory | null {
  if (dir !== undefined) return dir;
  try {
    const d = new Directory(Paths.document, 'query-cache');
    if (!d.exists) d.create({ intermediates: true, idempotent: true });
    dir = d;
  } catch {
    dir = null;
  }
  return dir;
}

const fileFor = (key: string): File | null => {
  const d = cacheDir();
  return d ? new File(d, `${key}.json`) : null;
};

async function read(key: string): Promise<Saved | null> {
  const file = fileFor(key);
  let raw: string | null = null;
  if (file?.exists) raw = await file.text();
  // Copies saved by earlier versions of the app (AsyncStorage) are read once.
  else raw = await AsyncStorage.getItem(key).catch(() => null);
  if (!raw) return null;
  const saved = JSON.parse(raw) as Saved;
  return saved && typeof saved.at === 'number' ? saved : null;
}

async function write(key: string, saved: Saved): Promise<void> {
  const file = fileFor(key);
  if (!file) return;
  await file.write(JSON.stringify(saved));
  // The old AsyncStorage copy is no longer needed.
  await AsyncStorage.removeItem(key).catch(() => undefined);
}

/** Puts the saved copies into the query cache (call before the first screen). */
export async function restoreQueries(client: QueryClient): Promise<void> {
  await Promise.all(
    PERSISTED.map(async ({ key, queryKey }) => {
      try {
        const saved = await read(key);
        if (!saved || Date.now() - saved.at > MAX_AGE) return;
        if (client.getQueryData(queryKey) !== undefined) return;
        // updatedAt 0 → stale, so screens refetch at once while showing this copy.
        client.setQueryData(queryKey, saved.data, { updatedAt: 0 });
      } catch {
        /* a broken copy is simply ignored */
      }
    }),
  );
}

/** Saves each persisted query whenever fresh data arrives. Returns an unsubscribe. */
export function persistQueries(client: QueryClient): () => void {
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const q = event.query;
    // Skip the restored copy itself (updatedAt 0).
    if (!q.state.dataUpdatedAt) return;
    const match = PERSISTED.find((p) => JSON.stringify(p.queryKey) === JSON.stringify(q.queryKey));
    if (!match) return;
    write(match.key, { at: Date.now(), data: q.state.data }).catch(() => undefined);
  });
}
