/**
 * Leads forms of a word to its dictionary entry, like Turkish "geliyorum" to "gelmek"
 * The lists are made by scripts/build-word-forms.ts.
 */
const LISTS: Record<string, () => Promise<{ default: string }>> = {
	tr: () => import('./tr.txt?raw')
};

interface WordForms {
	entries: Map<string, string>;
	/** The same, for forms typed without accents. The most common form wins. */
	withoutAccents: Map<string, { form: string; entry: string }>;
}

const loaded = new Map<string, Promise<WordForms>>();

export const removeAccents = (word: string) =>
	word.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');

export function parseWordForms(list: string): WordForms {
	const entries: WordForms['entries'] = new Map();
	const withoutAccents: WordForms['withoutAccents'] = new Map();

	for (const line of list.split('\n')) {
		if (!line || line.startsWith('#')) continue;

		const split = line.indexOf(' ');
		const [form, entry] = [line.slice(0, split), line.slice(split + 1)];
		entries.set(form, entry);

		const plain = removeAccents(form);
		if (!withoutAccents.has(plain)) withoutAccents.set(plain, { form, entry });
	}

	return { entries, withoutAccents };
}

function load(lang: string): Promise<WordForms> | undefined {
	if (!loaded.has(lang) && lang in LISTS) {
		loaded.set(
			lang,
			LISTS[lang]().then((list) => parseWordForms(list.default))
		);
	}
	return loaded.get(lang);
}

/**
 * Find the dictionary entry for a form of a word
 */
export async function findEntryOfForm(
	word: string,
	lang: string
): Promise<{ form: string; entry: string } | undefined> {
	const forms = await load(lang);
	const form = word.toLocaleLowerCase(lang);
	const entry = forms?.entries.get(form);

	return entry ? { form, entry } : undefined;
}

/**
 * The same, for a form typed without its accents ("calisiyorum" for "çalışıyorum")
 */
export async function findEntryOfPlainForm(
	word: string,
	lang: string
): Promise<{ form: string; entry: string } | undefined> {
	return (await load(lang))?.withoutAccents.get(removeAccents(word.toLocaleLowerCase(lang)));
}
