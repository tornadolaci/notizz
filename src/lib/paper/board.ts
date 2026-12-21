import type { ISession } from '../api/types';
import { expireSession, getToken } from '../api/client';
import { editBoard, pending, readBoard, syncBoard, SyncError } from './storage';
import { same, type Card } from './merge';

export const INTERVAL = 5000;

async function requestBackgroundSync() {
  if (!navigator.serviceWorker) return;
  const registration = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
    sync?: { register(tag: string): Promise<void> };
  };
  await registration.sync?.register('notizz-outbox');
}

export interface View {
  receive(cards: Card[]): boolean;
  status(text: string, detail: string, tone?: 'synced' | 'pending' | 'error'): void;
  destroy(): void;
}

export function connect(
  session: ISession,
  create: (save: (cards: Card[]) => void, refresh: () => void) => View
) {
  const user = session.user.id;
  const abort = new AbortController();
  const options = { signal: abort.signal };
  let shown: Card[] = [];
  let initialized = false;
  let writes = 0,
    running = false,
    again = false,
    failed = false;
  let generation = 0;
  let serial = Promise.resolve();
  const view = create(commit, refresh);
  const channel =
    typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('notizz:' + user) : null;
  const alive = () => !abort.signal.aborted && getToken() === session.token;

  let connected = false;
  const queued = 'A helyi módosítások elküldésre várnak.';
  function reportFailure() {
    failed = true;
    view.status('Mentési hiba', 'A helyi tárhely nem írható. Ne zárd be a lapot!', 'error');
  }
  async function display() {
    const at = generation;
    const board = await readBoard(user);
    if (!alive() || writes || at !== generation || failed) return;
    if ((!initialized && board.revision) || !same(shown, board.local)) {
      if (view.receive(structuredClone(board.local))) {
        initialized = true;
        shown = board.local;
      }
    }
    if (!navigator.onLine) connected = false;
    if (pending(board)) {
      view.status(navigator.onLine && connected ? 'Mentés…' : 'Offline', queued, 'pending');
    } else if (!navigator.onLine) {
      view.status('Offline', 'A helyi másolatot látod.');
    } else if (connected && board.revision) {
      view.status('', 'Szinkronizálva', 'synced');
    }
  }
  function commit(cards: Card[]) {
    if (!alive() || same(shown, cards)) return;
    const before = shown;
    const after = structuredClone(cards);
    shown = after;
    generation++;
    writes++;
    serial = serial
      .then(async () => {
        try {
          await editBoard(user, before, after);
          channel?.postMessage('changed');
        } catch {
          reportFailure();
        } finally {
          writes--;
        }
        if (!writes && !failed && alive()) {
          await display();
          if (!navigator.onLine) void requestBackgroundSync().catch(() => {});
          refresh();
        }
      })
      .catch(reportFailure);
  }
  async function refresh() {
    if (!alive() || failed) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    const wasPending = await readBoard(user)
      .then(pending)
      .catch(() => false);
    try {
      const result = await syncBoard(session);
      if (!alive()) return;
      connected = true;
      await display();
      if (wasPending || !same(result.local, shown)) channel?.postMessage('changed');
    } catch (error) {
      if (!alive()) return;
      connected = false;
      if (error instanceof SyncError && error.status === 401) {
        expireSession(session.token);
        return;
      }
      if (wasPending) void requestBackgroundSync().catch(() => {});
      view.status(
        error instanceof SyncError ? 'Szinkronhiba' : 'Offline',
        error instanceof SyncError
          ? 'A szerver nem fogadta el a kérést (' + error.status + '). Újrapróbáljuk.'
          : wasPending
            ? queued
            : 'Nincs kapcsolat a szerverrel.',
        error instanceof SyncError ? 'error' : wasPending ? 'pending' : undefined
      );
    } finally {
      running = false;
      if (again) {
        again = false;
        void refresh();
      }
    }
  }
  function wake() {
    if (!document.hidden) void refresh();
  }
  void display().then(refresh).catch(reportFailure);
  const interval = setInterval(wake, INTERVAL);
  window.addEventListener('online', refresh, options);
  window.addEventListener('offline', () => void display().catch(reportFailure), options);
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) wake();
    },
    options
  );
  document.addEventListener('visibilitychange', wake, options);
  navigator.serviceWorker?.addEventListener('message', wake, options);
  channel?.addEventListener('message', () => void display().catch(reportFailure), options);
  return () => {
    clearInterval(interval);
    abort.abort();
    channel?.close();
    view.destroy();
  };
}
