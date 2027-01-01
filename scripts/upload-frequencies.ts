/**
 * Set the `frequency` field on words in DynamoDB, using scripts/data/frequencies.jsonl.
 * Only that field is changed, and words that are not in the table are never created.
 *
 * Without --write this is a dry run: it contacts nothing and only reports the cost.
 * An interrupted upload continues where it stopped; repeating an update is harmless.
 *
 * Needs a key that allows dynamodb:UpdateItem on the table. The app's own key is read-only on
 * purpose, so put a temporary key in .env.upload (ignored by git) and delete it afterwards.
 *
 * Usage: node scripts/upload-frequencies.ts
 *        node --env-file=.env.upload scripts/upload-frequencies.ts --write [--limit=100]
 */
import { createReadStream, existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import {
	ConditionalCheckFailedException,
	DynamoDBClient,
	UpdateItemCommand,
	type AttributeValue
} from '@aws-sdk/client-dynamodb';

const TABLE_NAME = 'Wordbook';
const DATA = new URL('./data/', import.meta.url).pathname;
const PROGRESS = `${DATA}upload-progress.txt`;
const BATCH = 1000;
const CONCURRENCY = 50;
const USD_PER_MILLION_WRITES = 0.625; // on-demand, us-east-1

interface Entry {
	word: string;
	lang: string;
	frequency: number;
}

const write = process.argv.includes('--write');
const limitArg = process.argv.find((arg) => arg.startsWith('--limit='));
const limit = limitArg ? Number(limitArg.split('=')[1]) : Infinity;
if (!(limit > 0)) throw new Error('--limit must be a positive number');

const entries: Entry[] = (await readFile(`${DATA}frequencies.jsonl`, 'utf8'))
	.trimEnd()
	.split('\n')
	.map((line) => JSON.parse(line));

await (write ? upload() : dryRun());

/** Approximate item size by DynamoDB's own rules */
function sizeOf(value: AttributeValue): number {
	if (value.S !== undefined) return Buffer.byteLength(value.S);
	if (value.L) return 3 + value.L.reduce((sum, v) => sum + 1 + sizeOf(v), 0);
	if (value.M) return 3 + mapSize(value.M) + Object.keys(value.M).length;
	return 21; // largest possible number; other types are not used in this table
}

function mapSize(map: Record<string, AttributeValue>): number {
	return Object.entries(map).reduce((sum, [k, v]) => sum + Buffer.byteLength(k) + sizeOf(v), 0);
}

async function dryRun() {
	const scored = new Set(entries.map((entry) => `${entry.lang}\t${entry.word}`));
	let writeUnits = 0;

	for await (const line of createInterface({ input: createReadStream(`${DATA}wordbook.jsonl`) })) {
		const item = JSON.parse(line);
		if (!scored.has(`${item.lang.S}\t${item.word.S}`)) continue;

		// Every index the word is in stores a full copy, which has to be written too
		const copies = 1 + Number('prefix' in item) + Number('asciiPrefix' in item);
		writeUnits += copies * Math.ceil((mapSize(item) + 30) / 1024);
	}

	const cost = (writeUnits / 1e6) * USD_PER_MILLION_WRITES;
	console.log(`Dry run: ${entries.length} words to update, nothing sent.`);
	console.log(`About ${writeUnits} write units, or $${cost.toFixed(2)}.`);
}

async function upload() {
	const client = new DynamoDBClient({
		region: process.env.AWS_REGION ?? 'us-east-1',
		maxAttempts: 10
	});
	const start = existsSync(PROGRESS) ? Number(await readFile(PROGRESS, 'utf8')) : 0;
	const end = Math.min(entries.length, start + limit);
	let missing = 0;
	console.log(`Updating words ${start + 1} to ${end} of ${entries.length}`);

	for (let offset = start; offset < end; offset += BATCH) {
		const batch = entries.slice(offset, Math.min(offset + BATCH, end));
		let next = 0;

		const worker = async () => {
			while (next < batch.length) {
				const { word, lang, frequency } = batch[next++];
				try {
					await client.send(
						new UpdateItemCommand({
							TableName: TABLE_NAME,
							Key: { word: { S: word }, lang: { S: lang } },
							UpdateExpression: 'SET frequency = :frequency',
							ConditionExpression: 'attribute_exists(word)',
							ExpressionAttributeValues: { ':frequency': { N: String(frequency) } }
						})
					);
				} catch (error) {
					if (!(error instanceof ConditionalCheckFailedException)) throw error;
					missing++;
				}
			}
		};

		// Any other error stops the upload before this batch is recorded as done
		await Promise.all(Array.from({ length: CONCURRENCY }, worker));
		await writeFile(PROGRESS, String(offset + batch.length));
		if ((offset - start) % (BATCH * 20) === 0) console.log(`${offset + batch.length} done`);
	}

	console.log(`Finished at ${end} of ${entries.length}. ${missing} words were not in the table.`);
}
