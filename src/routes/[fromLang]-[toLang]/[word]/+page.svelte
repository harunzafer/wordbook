<script lang="ts">
	import Seo from '$lib/components/Seo.svelte';
	import SearchBox from '$lib/components/SearchBox.svelte';
	import TranslationSkeleton from '$lib/components/TranslationSkeleton.svelte';
	import TranslationTable from '$lib/components/TranslationTable.svelte';
	import { navigating, page } from '$app/state';
	import { delayed } from '$lib/utils/delayed.svelte';
	import type { PageData } from './$types';
	import { localizeHref } from '$lib/paraglide/runtime';
	import type { Language, Word } from '$lib/types';
	import { getLanguageName } from '$lib/utils/language-names';
	import * as m from '$lib/paraglide/messages.js';

	let { data }: { data: PageData } = $props();

	const showSkeleton = delayed(() => navigating.to?.route.id === page.route.id);

	/** The first translations of a word, without repeats or blanks */
	function summarize(word: Word | null): string {
		const words = (word?.translations ?? []).map((entry) => entry.translation).filter(Boolean);
		return [...new Set(words)].slice(0, 3).join(', ');
	}

	const pairName = (from: Language, to: Language) =>
		`${getLanguageName(from)} → ${getLanguageName(to)}`;

	const languagePair = $derived(pairName(data.fromLang, data.toLang));
	const reverseWord = $derived(data.reverse?.form ?? data.reverse?.word ?? '');
	const reverseSummary = $derived(summarize(data.reverse));
	const title = $derived(`${data.word}: ${languagePair} - Wordbook`);
	const description = $derived.by(() => {
		const entries = data.translations?.translations ?? [];
		if (entries.length === 0) return m.no_translations_found();

		return `${data.word} (${languagePair}): ${summarize(data.translations)}. ${entries[0].description}`;
	});
	const canonicalPath = $derived(
		`/${data.fromLang}-${data.toLang}/${encodeURIComponent(data.word)}`
	);
</script>

<Seo {title} {description} path={canonicalPath} noindex={data.notFound} />

<div class="container mx-auto max-w-4xl px-4 py-8">
	<!-- Search Section -->
	<div class="mb-8">
		<h1 class="mb-4 text-3xl font-bold">{m.word_lookup_title()}</h1>
		<SearchBox />
	</div>

	<!-- Translation Results -->
	<div class="mt-8">
		{#if showSkeleton.current}
			<TranslationSkeleton />
		{:else}
			{#if reverseSummary}
				<p class="mb-6">
					{m.see_also()}:
					<a
						class="link"
						href={localizeHref(
							`/${data.toLang}-${data.fromLang}/${encodeURIComponent(reverseWord)}`
						)}
						><span lang={data.toLang}>{reverseWord}</span> ({pairName(
							data.toLang,
							data.fromLang
						)})</a
					>
					<span lang={data.fromLang}>{reverseSummary}</span>
				</p>
			{/if}
			{#if data.translations?.form}
				<p class="mb-6" lang={data.fromLang}>
					{data.translations.form} → <strong>{data.translations.word}</strong>
				</p>
			{/if}
			<TranslationTable
				translations={data.translations}
				fromLang={data.fromLang}
				toLang={data.toLang}
			/>
		{/if}
	</div>
</div>
