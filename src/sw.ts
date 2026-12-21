import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { deviceSession, syncBoard, SyncError } from './lib/paper/storage';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(
  new NavigationRoute(createHandlerBoundToURL(import.meta.env.BASE_URL + 'index.html'), {
    denylist: [/\/api\//],
  })
);

async function drain() {
  const session = await deviceSession();
  if (!session) return;
  try {
    await syncBoard(session);
  } catch (error) {
    if (!(error instanceof SyncError && error.status === 401)) throw error;
  }
  for (const client of await self.clients.matchAll({ type: 'window' }))
    client.postMessage('notizz-synced');
}

self.addEventListener('sync', (event) => {
  const task = event as ExtendableEvent & { tag: string };
  if (task.tag === 'notizz-outbox') task.waitUntil(drain());
});
