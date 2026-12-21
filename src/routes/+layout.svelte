<script lang="ts">
  import { onMount, type Snippet } from 'svelte';

  import AuthModal from '$lib/components/auth/AuthModal.svelte';
  import AuthGate from '$lib/components/auth/AuthGate.svelte';
  import { authStore, isInitialized, authSession } from '$lib/stores/auth';
  import { watchTheme } from '$lib/theme';
  import { getToken } from '$lib/api/client';
  let { children, publicRoute }: { children: Snippet; publicRoute: boolean } = $props();
  let showAuthModal = $state(false);
  onMount(() => {
    const stopTheme = watchTheme();
    let checking = false;
    async function restore() {
      if (checking) return;
      checking = true;
      try {
        await authStore.initialize();
      } finally {
        checking = false;
      }
    }
    void restore();
    function retry() {
      if (getToken() && !authStore.getSession()) void restore();
    }
    // The first launch after upgrading may have an old token but no local profile.
    const timer = setInterval(retry, 5000);
    const accountChanged = (event: StorageEvent) => {
      if (event.key === 'notizz_auth_token' || event.key === null) location.reload();
    };
    window.addEventListener('storage', accountChanged);
    window.addEventListener('online', retry);
    return () => {
      stopTheme();
      clearInterval(timer);
      window.removeEventListener('storage', accountChanged);
      window.removeEventListener('online', retry);
    };
  });
</script>

{#if !$isInitialized}
  <p class="loading" role="status">Betöltés…</p>
{:else if $authSession || publicRoute}
  {#key $authSession?.user.id}
    {@render children()}
  {/key}
{:else}
  <AuthGate
    onLogin={() => {
      showAuthModal = true;
    }}
  />
{/if}
<AuthModal
  bind:isOpen={showAuthModal}
  onClose={() => {
    showAuthModal = false;
  }}
  onSuccess={() => {
    showAuthModal = false;
  }}
/>
