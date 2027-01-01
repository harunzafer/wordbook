<script lang="ts">
	import '../app.css';
	import Header from '$lib/components/Header.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';
	import { browser } from '$app/environment';
	import { navigating } from '$app/state';
	import { delayed } from '$lib/utils/delayed.svelte';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';

	let { children } = $props();

	const showProgress = delayed(() => navigating.to !== null);

	// Apply theme to document element
	$effect(() => {
		if (browser) {
			document.documentElement.setAttribute('data-theme', preferences.theme);
		}
	});
</script>

<svelte:head>
	<title>Wordbook - Online Dictionary</title>
</svelte:head>

<div class="flex min-h-screen flex-col">
	<Header />

	<main class="flex-1 container mx-auto px-4 py-8">
		{#if showProgress.current}
			<progress
				class="progress fixed inset-x-0 top-0 z-100 h-1 w-full rounded-none progress-primary"
				aria-label={m.loading()}
			></progress>
		{/if}
		{@render children()}
	</main>

	<footer class="footer footer-center bg-base-200 p-10 text-base-content">
		<div class="flex flex-wrap items-center justify-between gap-4 w-full max-w-6xl">
			<p class="text-sm">&copy; {new Date().getFullYear()} Wordbook. All rights reserved.</p>
			<div class="flex flex-wrap justify-center gap-x-4 gap-y-2">
				<a href={localizeHref('/privacy')} class="link link-hover text-sm">{m.footer_privacy()}</a>
				<a href={localizeHref('/terms')} class="link link-hover text-sm">{m.footer_terms()}</a>
			</div>
		</div>
	</footer>
</div>
