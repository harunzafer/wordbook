<script module lang="ts">
	import type { Suggestion, SuggestResponse } from '$lib/types';
	import { Cache } from '$lib/utils/cache';

	// Shared by every search box, so it survives moving between pages
	const cache = new Cache<SuggestResponse>();
</script>

<script lang="ts">
	import Keyboard from './Keyboard.svelte';
	import type { Snippet } from 'svelte';
	import type { Language } from '$lib/types/language';
	import { delayed } from '$lib/utils/delayed.svelte';
	import * as m from '$lib/paraglide/messages.js';

	interface Props {
		placeholder?: string;
		lang?: string;
		onsubmit?: (word: string, lang: string) => void;
		languageSelector?: Snippet;
		disabled?: boolean;
	}

	let {
		placeholder = 'Search...',
		lang = 'fr',
		onsubmit,
		languageSelector,
		disabled = false
	}: Props = $props();

	const listId = $props.id();
	const optionId = (index: number) => `${listId}-option-${index}`;

	let inputValue = $state('');
	let inputElement: HTMLInputElement;
	let suggestions = $state<SuggestResponse>([]);
	let highlightIndex = $state<number | null>(null);
	let isLoading = $state(false);
	let debounceTimeout: ReturnType<typeof setTimeout> | undefined;
	let request: AbortController | undefined;

	const showSpinner = delayed(() => isLoading);

	const MIN_PREFIX_LENGTH = 3;
	const DEBOUNCE_DELAY = 300;
	const MAX_SUGGESTIONS = 10;

	function showSuggestions(results: SuggestResponse) {
		suggestions = results;
		highlightIndex = null;
	}

	/** Forget the search in progress, so a late answer can't replace a newer one */
	function cancelSearch() {
		clearTimeout(debounceTimeout);
		request?.abort();
		isLoading = false;
	}

	function closeSuggestions() {
		cancelSearch();
		showSuggestions([]);
	}

	async function fetchSuggestions(prefix: string, cacheKey: string) {
		const { signal } = (request = new AbortController());
		isLoading = true;
		try {
			// Search both English and user's selected language
			const response = await fetch('/api/suggest', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ prefix, lang }),
				signal
			});
			if (!response.ok) throw new Error(`Status ${response.status}`);

			const results: SuggestResponse = await response.json();
			cache.set(cacheKey, results);
			showSuggestions(results);
		} catch (error) {
			if (signal.aborted) return;
			console.error('Error fetching suggestions:', error);
			showSuggestions([]);
		}
		isLoading = false;
	}

	function handleInput() {
		cancelSearch();

		const prefix = inputValue.toLowerCase();
		if (prefix.length < MIN_PREFIX_LENGTH) {
			showSuggestions([]);
			return;
		}

		const cacheKey = `${lang}:${prefix}`;
		const cached = cache.get(cacheKey);
		if (cached) {
			showSuggestions(cached);
		} else {
			debounceTimeout = setTimeout(() => fetchSuggestions(prefix, cacheKey), DEBOUNCE_DELAY);
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		const limit = Math.min(suggestions.length, MAX_SUGGESTIONS);

		if (e.key === 'ArrowDown') {
			e.preventDefault();
			highlightIndex =
				highlightIndex === null || highlightIndex === limit - 1 ? 0 : highlightIndex + 1;
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			if (highlightIndex === null) return;
			highlightIndex = highlightIndex === 0 ? limit - 1 : highlightIndex - 1;
		} else if (e.key === 'Enter') {
			if (highlightIndex !== null && suggestions[highlightIndex]) {
				e.preventDefault();
				selectSuggestion(suggestions[highlightIndex]);
			}
		} else if (e.key === 'Escape') {
			closeSuggestions();
		}
	}

	function selectSuggestion(suggestion: Suggestion) {
		inputValue = suggestion.word;
		closeSuggestions();
		submitValue(suggestion.word, suggestion.lang);
	}

	function submitValue(word?: string, wordLang?: string) {
		const submittedWord = word || inputValue;
		const submittedLang = wordLang || 'en'; // Default to English if language unknown
		if (submittedWord && onsubmit) {
			onsubmit(submittedWord, submittedLang);
		}
	}

	function handleSubmit(e: Event) {
		e.preventDefault();
		if (highlightIndex !== null && suggestions[highlightIndex]) {
			selectSuggestion(suggestions[highlightIndex]);
		} else if (inputValue) {
			closeSuggestions();
			submitValue();
		}
	}

	function handleCharacterClick(character: string) {
		if (!inputElement) return;

		const start = inputElement.selectionStart ?? inputValue.length;
		const end = inputElement.selectionEnd ?? inputValue.length;

		// Insert character at cursor position
		inputValue = inputValue.slice(0, start) + character + inputValue.slice(end);

		// Restore focus and cursor position after the inserted character
		setTimeout(() => {
			inputElement.focus();
			const newPosition = start + character.length;
			inputElement.setSelectionRange(newPosition, newPosition);
		}, 0);

		handleInput();
	}
</script>

<div class="relative w-full">
	<form class="relative" onsubmit={handleSubmit} autocomplete="off">
		<div class="flex w-full gap-0">
			<div
				class="input-bordered input flex flex-1 items-center gap-0.5 rounded-r-none pr-1 focus-within:border-primary focus-within:outline-none"
			>
				<input
					bind:this={inputElement}
					bind:value={inputValue}
					type="text"
					class="grow focus:outline-none"
					{placeholder}
					autocomplete="off"
					spellcheck="false"
					role="combobox"
					aria-label={placeholder}
					aria-autocomplete="list"
					aria-expanded={suggestions.length > 0}
					aria-controls={listId}
					aria-activedescendant={highlightIndex !== null ? optionId(highlightIndex) : undefined}
					oninput={handleInput}
					onkeydown={handleKeydown}
					onblur={closeSuggestions}
				/>

				{#if showSpinner.current}
					<span
						data-testid="suggestions-loading"
						class="loading loading-sm loading-spinner text-primary"
						aria-hidden="true"
					></span>
				{/if}

				<!-- Language selector (if provided) -->
				{#if languageSelector}
					{@render languageSelector()}
				{/if}

				<!-- Show keyboard for user's selected language (for special characters) -->
				<Keyboard lang={lang as Language} oncharacterclick={handleCharacterClick} />
			</div>

			<button type="submit" class="btn rounded-l-none btn-primary" {disabled}>{m.translate_button()}</button>
		</div>
	</form>

	{#if suggestions.length > 0}
		<!-- Focus stays in the input, which handles the keyboard for the whole list -->
		<ul
			id={listId}
			role="listbox"
			tabindex="-1"
			onmousedown={(e) => e.preventDefault()}
			aria-label={m.aria_suggestions()}
			class="dropdown-content menu absolute top-full z-50 mt-2 max-h-90 w-full flex-col overflow-y-auto rounded-box bg-base-100 p-2 shadow"
		>
			{#each suggestions.slice(0, MAX_SUGGESTIONS) as suggestion, i (`${suggestion.word}_${suggestion.lang}`)}
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={optionId(i)}
					role="option"
					tabindex="-1"
					aria-selected={i === highlightIndex}
					onclick={() => selectSuggestion(suggestion)}
					onmouseenter={() => (highlightIndex = i)}
				>
					<div class={['flex w-full items-center gap-2', { 'menu-active': i === highlightIndex }]}>
						<span class="flex-1 font-semibold" lang={suggestion.lang}>
							{suggestion.word.slice(0, inputValue.length)}<span class="font-normal opacity-80"
								>{suggestion.word.slice(inputValue.length)}</span
							>
						</span>
						<span class="badge badge-outline badge-sm opacity-80"
							>{suggestion.lang.toUpperCase()}</span
						>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</div>
