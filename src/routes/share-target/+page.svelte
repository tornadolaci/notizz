<script lang="ts">
  import { onMount } from 'svelte';

  import { authStore } from '$lib/stores/auth';
  import { generateId } from '$lib/utils/uuid';
  import { editBoard, readBoard } from '$lib/paper/storage';
  import type { Note } from '$lib/paper/merge';
  let error = $state(false);
  async function accept() {
    const user = authStore.getUser();
    if (!user) return;
    const start = location.hash.indexOf('?');
    const params = new URLSearchParams(start >= 0 ? location.hash.slice(start + 1) : location.search);
    const title = (params.get('title') || 'Megosztott tartalom').slice(0, 500);
    const url = params.get('url');
    const text =
      [params.get('text'), url ? 'Forrás: ' + url : ''].filter(Boolean).join('\n\n') || title;
    if (new TextEncoder().encode(text).length > 1048576) throw Error('too_large');
    const card: Note = { id: generateId(), kind: 'note', title, name: title, text };
    const { local } = await readBoard(user.id);
    await editBoard(user.id, local, [card, ...local]);
    const key = 'notizz-paper:' + user.id;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ ...JSON.parse(localStorage.getItem(key) || '{}'), active: card.id })
      );
    } catch { /* The note is already in IndexedDB. */ }
    // Back must not replay the share and create another note.
    location.replace('#/');
  }
  onMount(() => {
    void accept().catch(() => {
      error = true;
    });
  });
</script>

<p>{error ? 'A megosztott tartalmat nem sikerült menteni.' : 'Jegyzet mentése…'}</p>
{#if error}<a href="#/">Vissza</a>{/if}
