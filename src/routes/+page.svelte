<script lang="ts">
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth';
  import { connect } from '$lib/paper/board';
  import { mountPaper } from '$lib/paper/view.js';
  let host: HTMLDivElement;
  onMount(() => {
    const session = authStore.getSession();
    if (!session) return;
    return connect(session, (commit, refresh) =>
      mountPaper(
        host,
        session,
        commit,
        refresh,
        () => authStore.signOut(),
        location.hash.startsWith('#/settings')
      )
    );
  });
</script>

<div bind:this={host}></div>
