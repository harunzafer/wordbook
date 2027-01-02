/**
 * Build the list that leads Turkish word forms to their dictionary entry ("geliyorum" -> "gelmek").
 * Runs on local files only, apart from downloading the two sources the first time.
 *
 * Input:  scripts/data/wordbook.jsonl                  (from download-table.ts)
 *         scripts/data/frequency-lists/tr-combined.tsv (the most common words, best first)
 *         scripts/data/word-forms/wiktionary.tsv       (Wiktionary, CC BY-SA 4.0, extracted by
 *                                                      https://kaikki.org/dictionary/Turkish/)
 *         scripts/data/word-forms/wiktionary-words.txt (the same source: words that are more than
 *                                                      a form of another word)
 *         scripts/data/word-forms/resha.txt            (Resha Turkish Stemmer, MIT,
 *                                                      https://github.com/harunzafer/resha-turkish-stemmer)
 * Output: src/lib/server/word-forms/tr.txt             ("form entry" per line, most common first)
 *
 * Run it again when words are added to the dictionary: forms can only lead to existing entries.
 *
 * Usage: node scripts/build-word-forms.ts
 */
import { createReadStream, existsSync } from 'node:fs';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';

const DATA = new URL('./data/', import.meta.url).pathname;
const OUTPUT = new URL('../src/lib/server/word-forms/tr.txt', import.meta.url).pathname;
const WIKTIONARY = `${DATA}word-forms/wiktionary.tsv`;
const REAL_WORDS = `${DATA}word-forms/wiktionary-words.txt`;
const RESHA = `${DATA}word-forms/resha.txt`;
const WIKTIONARY_URL = 'https://kaikki.org/dictionary/Turkish/kaikki.org-dictionary-Turkish.jsonl';
const RESHA_URL =
	'https://raw.githubusercontent.com/harunzafer/resha-turkish-stemmer/master/src/main/resources/generated.dict';
/** Rarer forms are left out */
const MOST_COMMON = 100_000;

const lower = (word: string) => word.normalize('NFC').toLocaleLowerCase('tr');

interface WiktionaryEntry {
	word?: string;
	pos?: string;
	forms?: { form?: string; tags?: string[] }[];
	senses?: { form_of?: { word?: string }[]; alt_of?: { word?: string }[] }[];
}

/** Checked by hand: the sources lead these to the wrong word */
const CORRECTIONS: Record<string, string> = {
	vardı: 'var',
	varsa: 'var',
	zamanlardı: 'zaman',
	gözle: 'göz',
	altına: 'alt',
	iple: 'ip',
	yolla: 'yol',
	sana: 'sen',
	oldu: 'olmak',
	verdi: 'vermek',
	eden: 'etmek',
	der: 'demek',
	sağlar: 'sağlamak',
	başlar: 'başlamak',
	tamamlar: 'tamamlamak',
	arta: 'artmak',
	arttır: 'artmak',
	kafesi: 'kafes',
	içerim: 'içmek',
	duyun: 'duymak',
	ısın: 'ısınmak',
	dolmuştur: 'dolmak',
	kurun: 'kurmak',
	kurda: 'kurt',
	inler: 'inlemek',
	neyden: 'ne',
	aldan: 'aldanmak',
	etmenin: 'etmek',
	deyin: 'demek',
	uğrunda: 'uğruna',
	kurunun: 'kuru',
	kafesine: 'kafes',
	kafesinin: 'kafes',
	kafesinde: 'kafes',
	kafesinden: 'kafes',
	kapa: 'kapamak'
};

/** Checked by hand: words of their own ("kaç" is "how many"), which need their own entry */
const NOT_FORMS = new Set(
	(
		'ise kaç oysa öte ey aman ardında art ulu es it tanı hadise tutsak çeki azı azar türkü yaman ' +
		'kuma karış ekin sersem ser etraf desene ney beli bala mala gözleme la rahibe dolmuş kalım harekât ' +
		'onlar bunlar şunlar keyfi gama arda tebrikler tahmini doğuştan bilerek tersine parka finale paslanmaz kaymaz uğra'
	).split(' ')
);

/** Short or rare words that look like the base of common forms: "etmenin" is not from "etmen" */
const NEVER_BASES = new Set(
	'etmen dek ney azı açacak çekecek er ak rast azar bitmez harbi değin diye ant ar us do olur al bak'.split(
		' '
	)
);

/** Save only what is used here: the full download is 460 MB */
async function downloadWiktionary() {
	const response = await fetch(WIKTIONARY_URL);
	if (!response.ok || !response.body) throw new Error(`Wiktionary: status ${response.status}`);

	const pairs = new Set<string>();
	const realWords = new Set<string>();
	for await (const line of createInterface({ input: Readable.fromWeb(response.body) })) {
		const { word, pos, forms = [], senses = [] }: WiktionaryEntry = JSON.parse(line);
		if (!word || pos === 'name') continue;

		const bases = senses.map((s) => [...(s.form_of ?? []), ...(s.alt_of ?? [])]);
		for (const { word: base } of bases.flat()) {
			if (base) pairs.add(`${lower(word)}\t${lower(base)}`);
		}
		// "kalbi" is only a form of "kalp". "araştırma" is a form of "araştırmak" but also a word
		// with forms of its own, and "resmi" another spelling of "resmî".
		const isOnlyForm = senses.length > 0 && senses.every((s) => s.form_of?.length);
		if (!isOnlyForm || forms.length > 0) realWords.add(lower(word));

		// An entry that is only a form of another word has no forms of its own
		if (bases.length > 0 && bases.every((b) => b.length > 0)) continue;
		for (const { form, tags = [] } of forms) {
			const isHeading = tags.some((t) => t === 'table-tags' || t === 'inflection-template');
			if (form && !isHeading) pairs.add(`${lower(form)}\t${lower(word)}`);
		}
	}
	await writeFile(`${WIKTIONARY}.tmp`, [...pairs].join('\n'));
	await writeFile(REAL_WORDS, [...realWords].join('\n'));
	await rename(`${WIKTIONARY}.tmp`, WIKTIONARY);
}

async function downloadResha() {
	const response = await fetch(RESHA_URL);
	if (!response.ok) throw new Error(`Resha: status ${response.status}`);
	await writeFile(RESHA, await response.text());
}

/** Read "key<tab>value" lines, for the given keys only */
async function readPairs(path: string, isWanted: (key: string) => boolean) {
	const pairs = new Map<string, string[]>();
	for await (const line of createInterface({ input: createReadStream(path) })) {
		const [key, value] = line.split('\t').map(lower);
		if (!value || !isWanted(key)) continue;
		pairs.set(key, [...(pairs.get(key) ?? []), value]);
	}
	return pairs;
}

if (!existsSync(WIKTIONARY) || !existsSync(REAL_WORDS)) await downloadWiktionary();
if (!existsSync(RESHA)) await downloadResha();

// Lowercase spelling -> spelling in the dictionary
const entries = new Map<string, string>();
for await (const line of createInterface({ input: createReadStream(`${DATA}wordbook.jsonl`) })) {
	const item = JSON.parse(line);
	if (item.lang.S !== 'tr') continue;

	// Some words are in the dictionary twice, like "ben" and "Ben"
	const [word, key] = [item.word.S, lower(item.word.S)];
	if (word === key || !entries.has(key)) entries.set(key, word);
}

const ranks = new Map(
	(await readFile(`${DATA}frequency-lists/tr-combined.tsv`, 'utf8'))
		.trimEnd()
		.split('\n')
		.map((line, rank) => [line.split('\t')[0], rank])
);
const mostCommon = [...ranks.keys()].slice(0, MOST_COMMON);

// The dictionary has entries for some forms too, with odd translations ("kalbi": giblets). Those
// lead to the base word as well, unless they are words of their own, like nouns ending in -ma.
// Names keep their entry: "Sudan" is not "sudan" (of water).
const realWords = new Set((await readFile(REAL_WORDS, 'utf8')).split('\n'));
const maybeForms = [...entries]
	.filter(([key, word]) => key === word && !realWords.has(key) && !/ |m[ae]k?$/.test(key))
	.map(([key]) => key);

const forms = [
	...new Set([
		...mostCommon.filter((word) => !entries.has(word)),
		...maybeForms,
		...Object.keys(CORRECTIONS)
	])
].sort((a, b) => (ranks.get(a) ?? Infinity) - (ranks.get(b) ?? Infinity) || 0);
const formSet = new Set(forms);

const wiktionary = await readPairs(WIKTIONARY, (form) => formSet.has(form));
// All of it: a stem can have a stem itself
const resha = await readPairs(RESHA, () => true);

const canBeBase = (word: string) => entries.has(word) && !NEVER_BASES.has(word);

/** "gel" -> "gelmek", "al" -> "almak" */
function infinitive(stem: string): string {
	const lastVowel = stem.match(/[aıoueiöü](?=[^aıoueiöü]*$)/)?.[0] ?? 'e';
	return stem + ('aıou'.includes(lastVowel) ? 'mak' : 'mek');
}

const isInfinitive = (word: string) => /m[ae]k$/.test(word);

/** What a verb, but not a noun, can have after its stem */
const VERB_ENDING =
	/^(y?[ae]c[ae][kğ]|[dt][ıiuü](?!r)|m[ıiuü]ş|[ıiuü]?yor|y?[ae]n|[aeıiuü]?r(?!l)|m[ae](?!k)|y?[ıiuü]p$|y?[ae]r[ae]k|y?[ae]l[ıi]m|s[ae]|y?[ae]bil|m[ae]k)/;

/** What a noun can never have: "alınır" is from "alınmak", not from "alın" */
const VERB_ONLY_ENDING =
	/^(y?[ae]c[ae][kğ]|[dt][ıiuü][kğ]|[ıiuü]?yor|[aeıiuü]r(?!l)|m[ae](?!k)|y?[ıiuü]p$|y?[ae]r[ae]k|y?[ae]bil)/;

const SOFTENED: Record<string, string> = { b: 'p', c: 'ç', d: 't', ğ: 'k' };

/** The dictionary words that a stem from Resha can stand for */
function entriesOfStem(form: string, stem: string): string[] {
	const ending = form.slice(stem.length);

	// Resha keeps the negative: "gelmiyor" -> "gelme", but the entry is "gelmek"
	const positive = stem.match(/^(.+)m[ae]$/)?.[1];
	if (positive && VERB_ENDING.test(ending) && entries.has(infinitive(positive))) {
		return [infinitive(positive)];
	}

	const last = stem.at(-1) ?? '';
	const noun = [stem, stem.slice(0, -1) + (SOFTENED[last] ?? last)].filter(canBeBase);
	const verb = [infinitive(stem)].filter((w) => entries.has(w));
	if (VERB_ONLY_ENDING.test(ending)) return verb;
	return VERB_ENDING.test(ending) ? [...verb, ...noun] : [...noun, ...verb];
}

function findInResha(form: string, depth = 0): string | undefined {
	const stem = resha.get(form)?.[0];
	if (!stem || stem === form || depth > 3) return undefined;
	return entriesOfStem(form, stem).find((w) => w !== form) ?? findInResha(stem, depth + 1);
}

function findInWiktionary(form: string): string | undefined {
	const bases = (wiktionary.get(form) ?? []).filter((base) => base !== form && canBeBase(base));
	if (bases.length < 2) return bases[0];

	// With several possibilities, use the one Resha's language model chose, or the most common
	const choice = findInResha(form);
	if (choice && bases.includes(choice)) return choice;
	return bases.sort((a, b) => (ranks.get(a) ?? Infinity) - (ranks.get(b) ?? Infinity))[0];
}

/** Nouns in the dictionary that people rarely mean: "olmasını" and "olacağını" are from "olmak" */
const RATHER_VERBS: Record<string, string> = {
	olma: 'olmak',
	olacak: 'olmak',
	yapma: 'yapmak',
	alacak: 'almak',
	tutacak: 'tutmak'
};

/** "gelecekten" is from "gelecek" (future), but "geleceğim" from "gelmek" (to come) */
const FUTURE_NOUN = /^(gelecek|içecek|yiyecek)(te|ten|ler.*)?$|^(geleceğ|içeceğ|yiyeceğ)(i|e|in)$/;

function correct(form: string, base: string | undefined): string | undefined {
	if (NOT_FORMS.has(form)) return undefined;
	if (CORRECTIONS[form]) return CORRECTIONS[form];

	// "onlara" is from "onlar" (they), not from "o" (he, she, it)
	const plural = form.match(/^(on|bun|şun)lar(?=.)/);
	if (plural) return plural[0];

	const noun = form.match(FUTURE_NOUN);
	if (noun) return noun[1] ?? noun[3].replace(/ğ$/, 'k');
	return base && (RATHER_VERBS[base] ?? base);
}

const lines: string[] = [];
const stats = { wiktionary: 0, resha: 0 };
for (const form of forms) {
	const fromWiktionary = findInWiktionary(form);
	// Resha has a stem for real words too, so it can't tell which entries are only forms
	const fromResha = entries.get(form) === form ? undefined : findInResha(form);
	const base = correct(form, fromWiktionary ?? fromResha);
	if (!base) continue;
	if (!entries.has(base)) throw new Error(`No entry for "${base}", the base of "${form}"`);

	stats[fromWiktionary ? 'wiktionary' : 'resha']++;
	lines.push(`${form} ${entries.get(base)}`);
}

const header = [
	'# Turkish word forms and their dictionary entry. Made by scripts/build-word-forms.ts',
	'# Sources: Wiktionary (CC BY-SA 4.0) and Resha Turkish Stemmer (MIT)'
];
await writeFile(OUTPUT, [...header, ...lines].join('\n') + '\n');
console.log(`${forms.length} forms, ${lines.length} lead to an entry:`, stats);
