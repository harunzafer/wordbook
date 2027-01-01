<script lang="ts">
	import Seo from '$lib/components/Seo.svelte';
	import SearchBox from '$lib/components/SearchBox.svelte';
	import TranslationTable from '$lib/components/TranslationTable.svelte';
	import type { PageData } from './$types';
	import { getLanguageName } from '$lib/utils/language-names';
	import * as m from '$lib/paraglide/messages.js';

	let { data }: { data: PageData } = $props();

	const languagePair = $derived(
		`${getLanguageName(data.fromLang)} → ${getLanguageName(data.toLang)}`
	);
	const title = $derived(`${data.word}: ${languagePair} - Wordbook`);
	const description = $derived.by(() => {
		const entries = data.translations?.translations ?? [];
		if (entries.length === 0) return m.no_translations_found();

		const words = [...new Set(entries.map((entry) => entry.translation))].slice(0, 3).join(', ');
		return `${data.word} (${languagePair}): ${words}. ${entries[0].description}`;
	});
	const canonicalPath = $derived(
		`/${data.fromLang}-${data.toLang}/${encodeURIComponent(data.word)}`
	);
</script>

<Seo {title} {description} path={canonicalPath} noindex={data.notFound} />

<div class="container mx-auto px-4 py-8 max-w-4xl">
	<!-- Search Section -->
	<div class="mb-8">
		<h1 class="text-3xl font-bold mb-4">{m.word_lookup_title()}</h1>
		<SearchBox />
	</div>

	<!-- Translation Results -->
	<div class="mt-8">
		<TranslationTable
			translations={data.translations}
			fromLang={data.fromLang}
			toLang={data.toLang}
		/>
	</div>
</div>
