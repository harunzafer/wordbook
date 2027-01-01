<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import AutoComplete from './AutoComplete.svelte';
	import LanguageSelector from './LanguageSelector.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';
	import { NO_LANGUAGE_SELECTED } from '$lib/types/language';
	import * as m from '$lib/paraglide/messages.js';
	import { localizeHref } from '$lib/paraglide/runtime';

	interface Props {
		placeholder?: string;
		showTooltip?: boolean;
	}

	let { placeholder = m.search_placeholder(), showTooltip = false }: Props = $props();

	let tooltipVisible = $state(false);

	// Determine effective language for autocomplete
	const effectiveLang = $derived(
		preferences.language !== NO_LANGUAGE_SELECTED ? preferences.language : 'es'
	);

	onMount(() => {
		// Show tooltip if enabled and no language is selected (globe icon showing)
		if (showTooltip && preferences.language === NO_LANGUAGE_SELECTED) {
			tooltipVisible = true;
			// Mark as visited
			if (preferences.isFirstVisit()) {
				preferences.markVisited();
			}
			// No auto-hide - stays visible until user selects a language
		}
	});

	function handleSearch(word: string, lang: string) {
		if (word && word.trim()) {
			// Determine the other language (not the suggestion's language)
			const otherLang = lang === 'en' ? effectiveLang : 'en';
			// Navigate to: fromLang-toLang/word
			goto(localizeHref(`/${lang}-${otherLang}/${encodeURIComponent(word.trim())}`));
		}
	}

	function hideTooltip() {
		tooltipVisible = false;
	}

	function showTooltipIfNeeded() {
		// Show tooltip again if globe is still showing (user didn't select a language)
		if (showTooltip && preferences.language === NO_LANGUAGE_SELECTED) {
			tooltipVisible = true;
		}
	}
</script>

<div class="w-full relative">
	<AutoComplete
		{placeholder}
		lang={effectiveLang}
		onsubmit={handleSearch}
		disabled={preferences.language === NO_LANGUAGE_SELECTED}
	>
		{#snippet languageSelector()}
			<div class="relative">
				<LanguageSelector
					bind:value={preferences.language}
					onchange={hideTooltip}
					onclick={hideTooltip}
					onclose={showTooltipIfNeeded}
					compact={true}
				/>
				{#if tooltipVisible}
					<!-- Tooltip arrow, placed here so it always points at the language button -->
					<div
						data-testid="tooltip-arrow"
						class="absolute top-full left-1/2 mt-2 h-0 w-0 -translate-x-1/2 border-r-8 border-b-8 border-l-8 border-r-transparent border-b-primary border-l-transparent"
					></div>
				{/if}
			</div>
		{/snippet}
	</AutoComplete>

	{#if tooltipVisible}
		<div
			class="absolute top-full mt-3 right-0 sm:right-25 w-max max-w-full sm:max-w-none bg-primary text-primary-content px-4 py-2 rounded-lg shadow-lg z-2"
			role="status"
		>
			<div class="flex items-center gap-2">
				<span>👆 {m.tooltip_select_language()}</span>
				<button
					type="button"
					class="btn btn-ghost btn-xs btn-circle text-primary-content hover:text-base-content"
					onclick={hideTooltip}
					aria-label={m.aria_close_tooltip()}
				>
					✕
				</button>
			</div>
		</div>
	{/if}
</div>
