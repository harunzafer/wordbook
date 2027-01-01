<script lang="ts">
	import { page } from '$app/state';
	import { deLocalizeUrl, getLocale } from '$lib/paraglide/runtime';

	interface Props {
		title: string;
		description: string;
		/** Canonical path, if it differs from the current URL's path */
		path?: string;
		noindex?: boolean;
	}

	let { title, description, path, noindex = false }: Props = $props();

	const SITE_URL = 'https://wordbook.ca';

	// The UI language comes from a cookie, not the URL, so /fr/about and /about are the same page.
	// That is also why there are no hreflang tags: they need a separate URL per language.
	const canonicalUrl = $derived(SITE_URL + (path ?? deLocalizeUrl(page.url).pathname));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<meta name="robots" content="noindex" />
	{:else}
		<link rel="canonical" href={canonicalUrl} />
	{/if}

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Wordbook" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:locale" content={getLocale()} />
	<meta name="twitter:card" content="summary" />
</svelte:head>
