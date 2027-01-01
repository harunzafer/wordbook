<script lang="ts">
	import { page } from '$app/state';
	import {
		baseLocale,
		deLocalizeUrl,
		getLocale,
		locales,
		localizeHref,
		type Locale
	} from '$lib/paraglide/runtime';
	import { stripTrailingSlash } from '$lib/utils/text';

	interface Props {
		title: string;
		description: string;
		/** Path without a UI language prefix, if it differs from the current URL's path */
		path?: string;
		/** False if the page content is English whatever the UI language */
		translated?: boolean;
		noindex?: boolean;
	}

	let { title, description, path, translated = true, noindex = false }: Props = $props();

	const SITE_URL = 'https://wordbook.ca';

	const basePath = $derived(path ?? deLocalizeUrl(page.url).pathname);
	const urlFor = (locale: Locale) =>
		SITE_URL + stripTrailingSlash(localizeHref(basePath, { locale }));

	// Untranslated pages are duplicates under every language prefix, so they all point to English
	const canonicalUrl = $derived(urlFor(translated ? getLocale() : baseLocale));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<meta name="robots" content="noindex" />
	{:else}
		<link rel="canonical" href={canonicalUrl} />
		{#if translated}
			{#each locales as locale (locale)}
				<link rel="alternate" hreflang={locale} href={urlFor(locale)} />
			{/each}
			<link rel="alternate" hreflang="x-default" href={urlFor(baseLocale)} />
		{/if}
	{/if}

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Wordbook" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={canonicalUrl} />
	<meta property="og:locale" content={getLocale()} />
	<meta name="twitter:card" content="summary" />
</svelte:head>
