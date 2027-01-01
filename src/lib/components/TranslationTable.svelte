<script lang="ts">
	import * as m from '$lib/paraglide/messages.js';
	import type { Language, Word } from '$lib/types';
	import { getLanguageName } from '$lib/utils/language-names';

	interface Props {
		translations: Word | null;
		fromLang: Language;
		toLang: Language;
		showEmptyMessage?: boolean;
	}

	let { translations = null, fromLang, toLang, showEmptyMessage = true }: Props = $props();

	const fromLangName = $derived(getLanguageName(fromLang));
	const toLangName = $derived(getLanguageName(toLang));

	function isEmpty(obj: Word | null): boolean {
		return !obj || (Array.isArray(obj.translations) && obj.translations.length === 0);
	}
</script>

{#if !isEmpty(translations)}
	<div class="mb-8">
		<h2 class="text-2xl font-bold mb-4">{fromLangName} → {toLangName}</h2>

		<div class="overflow-x-auto">
			<table class="table">
				<thead>
					<tr>
						<th class="text-left">{fromLangName}</th>
						<th class="text-right">{toLangName}</th>
					</tr>
				</thead>
				<tbody>
					{#each translations?.translations ?? [] as translation, i (i)}
						<tr class="border-t">
							<td class="text-left px-3" lang={fromLang}>
								{translations?.word}
								<span class="badge badge-sm badge-outline ml-2" lang="en">{translation.type}</span>
							</td>
							<td class="text-right px-3" lang={toLang}>{translation.translation}</td>
						</tr>
						<tr>
							<td colspan="2" class="px-3" lang="en">
								<p class="mb-1 text-sm">{translation.description}</p>
								<p class="italic text-sm opacity-70">{translation.example}</p>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{:else if showEmptyMessage}
	<div class="alert alert-info alert-soft text-base-content">
		<svg
			xmlns="http://www.w3.org/2000/svg"
			fill="none"
			viewBox="0 0 24 24"
			class="h-6 w-6 shrink-0 stroke-current"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
			></path>
		</svg>
		<span>{m.no_translations_found()}</span>
	</div>
{/if}
