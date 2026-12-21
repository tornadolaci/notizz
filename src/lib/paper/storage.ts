import { openDB, type DBSchema } from 'idb';
import type { ISession } from '../api/types';
import { changes, mergeCards, same, type Card } from './merge';

// A durable, coalescing outbox. The difference between base and local is
// the set of pending edits. Only a server response can advance base.
export interface Workspace {
  revision: string;
  base: Card[];
  local: Card[];
  // A POST can reach MySQL even if the device loses the reply.
  inFlight?: Card[];
}
interface OfflineDB extends DBSchema {
  boards: { key: string; value: Workspace };
  session: { key: string; value: ISession };
}
const open = () =>
  openDB<OfflineDB>('notizz-paper-v1', 1, {
    upgrade(db) {
      db.createObjectStore('boards');
      db.createObjectStore('session');
    },
  });
let connection: ReturnType<typeof open> | undefined;
function database() {
  return (connection ??= open());
}
export async function deviceSession() {
  return (await database()).get('session', 'active');
}
export async function trust(session: ISession) {
  await (await database()).put('session', session, 'active');
}
export async function forget(token: string) {
  const tx = (await database()).transaction('session', 'readwrite');
  if ((await tx.store.get('active'))?.token === token) await tx.store.delete('active');
  await tx.done;
}
export async function readBoard(user: string): Promise<Workspace> {
  return (await (await database()).get('boards', user)) ?? { base: [], local: [], revision: '' };
}
async function change(user: string, update: (board: Workspace) => void) {
  const tx = (await database()).transaction('boards', 'readwrite');
  const board = (await tx.store.get(user)) ?? { base: [], local: [], revision: '' };
  update(board);
  await tx.store.put(board, user);
  await tx.done;
  return board;
}
export function editBoard(user: string, before: Card[], after: Card[]) {
  return change(user, (board) => {
    board.local = mergeCards(before, after, board.local);
  });
}
export const pending = (board: Workspace) => !!board.inFlight || !same(board.base, board.local);
export class SyncError extends Error {
  constructor(public status: number) {
    super('Notizz sync: ' + status);
  }
}

interface Snapshot {
  user: string;
  revision: string;
  cards: Card[];
  applied: boolean;
}
export async function syncBoard(session: ISession) {
  const {
    token,
    user: { id: user },
  } = session;
  // Serialize tabs and the background worker without locking the offline editor.
  const exchange = async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      if ((await deviceSession())?.token !== token) throw new SyncError(401);
      const sent = await readBoard(user);
      // Resolve an interrupted request before sending a newer local version.
      const posting = !!sent.revision && !sent.inFlight && pending(sent);
      if (posting) {
        await change(user, (board) => {
          if (board.revision === sent.revision) board.inFlight = sent.local;
        });
      }
      const query =
        !posting && sent.revision ? '?revision=' + encodeURIComponent(sent.revision) : '';
      const response = await fetch(import.meta.env.BASE_URL + 'api/sync' + query, {
        method: posting ? 'POST' : 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: 'Bearer ' + token,
          'X-Auth-Token': token,
          'Content-Type': 'application/json',
        },
        body: posting
          ? JSON.stringify({ user, revision: sent.revision, ...changes(sent.base, sent.local) })
          : undefined,
      });
      if (!response.ok) {
        if (posting && response.status >= 400 && response.status < 500) {
          await change(user, (board) => {
            if (board.revision === sent.revision) delete board.inFlight;
          });
        }
        if (response.status === 401) await forget(token);
        throw new SyncError(response.status);
      }
      const result: Snapshot =
        response.status === 204 && !posting && sent.revision
          ? { user, revision: sent.revision, cards: sent.base, applied: false }
          : await response.json();
      if (result.user !== user || !result.revision || !Array.isArray(result.cards))
        throw new SyncError(502);
      if (!posting && sent.revision === result.revision && !pending(sent)) return sent;
      // Writes made while this request was in flight remain pending, even if
      // the user undid the exact action being acknowledged.
      const current = await change(user, (board) => {
        if (board.revision !== sent.revision) return;
        const acknowledged = sent.inFlight && same(sent.inFlight, result.cards);
        delete board.inFlight;
        board.local = mergeCards(
          result.applied ? sent.local : acknowledged ? sent.inFlight! : sent.base,
          board.local,
          result.cards
        );
        board.base = result.cards;
        board.revision = result.revision;
      });
      if (!pending(current)) return current;
    }
    throw new SyncError(409);
  };
  return navigator.locks ? navigator.locks.request('notizz-sync:' + user, exchange) : exchange();
}
