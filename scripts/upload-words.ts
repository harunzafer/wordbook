/**
 * Add new words to DynamoDB, from scripts/data/new-words/{lang}.txt.
 * Only adds: a word that already has an entry is skipped, never replaced.
 *
 * Each line is one meaning: word|type|English|definition|example in the language|example in English
 * Added words also go into the local copy (wordbook.jsonl). Afterwards, run build-word-forms.ts
 * again, because the lookup checks the form list first.
 *
 * Without --write this is a dry run that contacts nothing. Needs a key that allows
 * dynamodb:PutItem on the table: put a temporary key in .env.upload (ignored by git) and delete
 * it afterwards.
 *
 * Usage: node scripts/upload-words.ts tr
 *        node --env-file=.env.upload scripts/upload-words.ts tr --write [--only=kaç]
 */
import { appendFile, readFile } from 'node:fs/promises';
import {
	ConditionalCheckFailedException,
	DynamoDBClient,
	PutItemCommand,
	type AttributeValue
} from '@aws-sdk/client-dynamodb';

const TABLE_NAME = 'Wordbook';
const DATA = new URL('./data/', import.meta.url).pathname;
const CONCURRENCY = 10;

const lang = process.argv[2];
if (!/^[a-z]{2}$/.test(lang ?? '')) throw new Error('Give a language, like "tr"');
const write = process.argv.includes('--write');
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice('--only='.length);

const lower = (word: string) => word.normalize('NFC').toLocaleLowerCase(lang);
const removeAccents = (word: string) =>
	word.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');

/** Zipf scores, the same as in add-frequencies.ts */
async function loadScores(): Promise<Map<string, number>> {
	const counts = new Map<string, number>();
	let total = 0;
	for (const line of (await readFile(`${DATA}frequency-lists/${lang}.txt`, 'utf8')).split('\n')) {
		const [word, count] = [line.slice(0, line.lastIndexOf(' ')), Number(line.split(' ').at(-1))];
		if (!word || !(count > 0)) continue;
		counts.set(lower(word), (counts.get(lower(word)) ?? 0) + count);
		total += count;
	}
	const zipf = (count: number) => Math.round(Math.log10((count / total) * 1e9) * 100) / 100;
	return new Map([...counts].map(([word, count]) => [word, zipf(count)]));
}

const meanings = new Map<string, AttributeValue[]>();
for (const line of (await readFile(`${DATA}new-words/${lang}.txt`, 'utf8')).trim().split('\n')) {
	const fields = line.normalize('NFC').split('|');
	if (fields.length !== 6 || fields.some((f) => !f.trim())) throw new Error(`Bad line: ${line}`);

	const [word, type, translation, description, , example] = fields;
	const meaning = { word: translation, type, description, example };
	const M = Object.fromEntries(Object.entries(meaning).map(([k, v]) => [k, { S: v }]));
	meanings.set(word, [...(meanings.get(word) ?? []), { M }]);
}

const scores = await loadScores();
const items = [...meanings]
	.filter(([word]) => !only || word === only)
	.map(([word, L]): Record<string, AttributeValue> => {
		const ascii = removeAccents(word);
		// Most people type "resmi" for "resmî"
		const frequency =
			scores.get(lower(word)) ?? scores.get(lower(word).replace(/[âîû]/g, (c) => removeAccents(c)));
		return {
			word: { S: word },
			lang: { S: lang },
			ascii: { S: ascii },
			prefix: { S: word.toLowerCase().slice(0, 3) },
			asciiPrefix: { S: ascii.toLowerCase().slice(0, 3) },
			...(frequency === undefined ? {} : { frequency: { N: String(frequency) } }),
			translations: { L }
		};
	});

const existing = new Set<string>();
for (const line of (await readFile(`${DATA}wordbook.jsonl`, 'utf8')).split('\n')) {
	if (line.includes(`"lang":{"S":"${lang}"}`)) existing.add(JSON.parse(line).word.S);
}
const known = items.filter((item) => existing.has(item.word.S ?? ''));
console.log(`${items.length} words, ${known.length} already in the local copy of the table`);

if (!write) {
	console.log('Dry run, nothing sent. Without a frequency:');
	console.log(items.flatMap((item) => (item.frequency ? [] : [item.word.S])).join(' ') || 'none');
	console.log(JSON.stringify(items[0], null, 2));
} else {
	const client = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'us-east-1' });
	const result = { added: 0, skipped: [] as (string | undefined)[] };
	let next = 0;

	const worker = async () => {
		while (next < items.length) {
			const Item = items[next++];
			try {
				await client.send(
					new PutItemCommand({
						TableName: TABLE_NAME,
						Item,
						ConditionExpression: 'attribute_not_exists(word)'
					})
				);
				await appendFile(`${DATA}wordbook.jsonl`, JSON.stringify(Item) + '\n');
				result.added++;
			} catch (error) {
				if (!(error instanceof ConditionalCheckFailedException)) throw error;
				result.skipped.push(Item.word.S);
			}
		}
	};
	await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	console.log(`${result.added} added, ${result.skipped.length} already there:`, result.skipped);
}
