import type { PageLoad } from './$types';
import { browser } from '$app/environment';
import { error, redirect } from '@sveltejs/kit';
import type { Language } from '$lib/types/language';
import { ALL_LANGUAGES } from '$lib/types/language';
import type { LookupResponse } from '$lib/types';
import { Cache } from '$lib/utils/cache';

/** Words that are not in the dictionary are saved as null */
const lookups = new Cache<LookupResponse | null>();

export const load: PageLoad = async ({ params, fetch, url }) => {
	const { fromLang, toLang, word } = params;

	// Validate both languages are supported
	if (
		!ALL_LANGUAGES.includes(fromLang as Language) ||
		!ALL_LANGUAGES.includes(toLang as Language)
	) {
		throw error(400, `Unsupported language pair: ${fromLang}-${toLang}`);
	}

	// Validate that either fromLang or toLang is English
	if (fromLang !== 'en' && toLang !== 'en') {
		throw error(400, 'One language must be English');
	}

	// Validate word parameter
	if (!word || word.trim().length === 0) {
		throw error(400, 'Word parameter is required');
	}

	// Keep the casing: the lookup API needs it for German nouns and proper names
	const normalizedWord = word.trim();

	/** Returns null if the word is not in the dictionary, and undefined if the lookup failed */
	async function lookup(from: string, to: string): Promise<LookupResponse | null | undefined> {
		const cacheKey = `${from}-${to}/${normalizedWord}`;
		const cached = lookups.get(cacheKey);
		if (cached !== undefined) return cached;

		try {
			const response = await fetch('/api/lookup', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ word: normalizedWord, from_lang: from, to_lang: to })
			});
			if (!response.ok && response.status !== 404) throw new Error(`Status ${response.status}`);

			const result: LookupResponse | null = response.ok ? await response.json() : null;
			// This also runs on the server, where a cache would be shared by all visitors
			if (browser) lookups.set(cacheKey, result);
			return result;
		} catch (err) {
			console.error('Error fetching translations:', err);
			return undefined;
		}
	}

	// The search box doesn't know the language of a typed word and assumes English, so always
	// check the other language of the pair too
	const [translations, reverse] = await Promise.all([
		lookup(fromLang, toLang),
		fromLang === toLang ? null : lookup(toLang, fromLang)
	]);

	if (translations === null && reverse) {
		const sitePrefix = url.pathname.split(`/${fromLang}-${toLang}/`)[0];
		const target = reverse.form ?? reverse.word;
		redirect(307, `${sitePrefix}/${toLang}-${fromLang}/${encodeURIComponent(target)}`);
	}

	return {
		// Prefer the dictionary's own spelling ("book" for /en-fr/Book)
		word: translations?.word ?? normalizedWord,
		notFound: translations === null,
		fromLang: fromLang as Language,
		toLang: toLang as Language,
		translations: translations ?? null,
		/** The same spelling in the other language, like English and French "pain" */
		reverse: reverse ?? null
	};
};
