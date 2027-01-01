/**
 * Work out a frequency for every word in the local copy of the table.
 * Runs entirely on local files; nothing is read from or written to DynamoDB.
 *
 * Input:  scripts/data/wordbook.jsonl             (from download-table.ts)
 *         scripts/data/frequency-lists/{lang}.txt (FrequencyWords 2018, CC BY-SA 4.0,
 *         https://github.com/hermitdave/FrequencyWords, built from OpenSubtitles 2018)
 * Output: scripts/data/frequencies.jsonl          ({ word, lang, frequency } per line)
 *
 * The frequency is a Zipf score: log10 of occurrences per billion words, so scores can be
 * compared between languages. Words that are not in the list get no frequency.
 *
 * Usage: node scripts/add-frequencies.ts
 */
import { createReadStream, createWriteStream } from 'node:fs';
import { readFile, rename } from 'node:fs/promises';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

const DATA = new URL('./data/', import.meta.url).pathname;
const LANGUAGES = ['en', 'fr', 'de', 'it', 'pl', 'pt', 'es', 'tr'];

// Turkish lowercases I and İ differently from every other language here
const normalize = (word: string, lang: string) =>
	word.normalize('NFC').toLocaleLowerCase(lang === 'tr' ? 'tr' : 'en');

async function loadScores(lang: string): Promise<Map<string, number>> {
	const counts = new Map<string, number>();
	let total = 0;

	for (const line of (await readFile(`${DATA}frequency-lists/${lang}.txt`, 'utf8')).split('\n')) {
		const split = line.lastIndexOf(' ');
		const count = Number(line.slice(split + 1));
		if (split < 1 || !(count > 0)) continue;

		const word = normalize(line.slice(0, split), lang);
		counts.set(word, (counts.get(word) ?? 0) + count);
		total += count;
	}

	for (const [word, count] of counts) {
		counts.set(word, Math.round(Math.log10((count / total) * 1e9) * 100) / 100);
	}
	return counts;
}

const scores = new Map(
	await Promise.all(LANGUAGES.map(async (lang) => [lang, await loadScores(lang)] as const))
);

const stats = new Map<string, { words: number; scored: number; phrases: number }>();
const output = createWriteStream(`${DATA}frequencies.jsonl.tmp`);

for await (const line of createInterface({ input: createReadStream(`${DATA}wordbook.jsonl`) })) {
	const item = JSON.parse(line);
	const word: string = item.word.S;
	const lang: string = item.lang.S;

	const stat = stats.get(lang) ?? { words: 0, scored: 0, phrases: 0 };
	stats.set(lang, stat);

	// The lists only hold single words
	if (/\s/.test(word)) {
		stat.phrases++;
		continue;
	}
	stat.words++;

	const frequency = scores.get(lang)?.get(normalize(word, lang));
	if (frequency === undefined) continue;
	stat.scored++;

	if (!output.write(JSON.stringify({ word, lang, frequency }) + '\n')) {
		await once(output, 'drain');
	}
}

output.end();
await once(output, 'finish');
await rename(`${DATA}frequencies.jsonl.tmp`, `${DATA}frequencies.jsonl`);

console.table(
	Object.fromEntries(
		[...stats].map(([lang, s]) => [
			lang,
			{ ...s, 'scored %': Math.round((s.scored / Math.max(s.words, 1)) * 100) }
		])
	)
);
