<script lang="ts">
  import Layout from './routes/+layout.svelte';
  import HomePage from './routes/+page.svelte';
  import ShareTargetPage from './routes/share-target/+page.svelte';
  import ResetPasswordPage from './routes/reset-password/+page.svelte';

  const path = () => location.hash.slice(1).split('?')[0] || '/';
  let route = $state(path());
</script>

<svelte:window
  onhashchange={() => {
    route = path();
  }}
/>
<Layout publicRoute={route === '/reset-password'}>
  {#if route === '/reset-password'}
    <ResetPasswordPage />
  {:else if route === '/share-target'}
    <ShareTargetPage />
  {:else}
    {#key route}
      <HomePage />
    {/key}
  {/if}
</Layout>
