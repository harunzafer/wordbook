/**
 * Download the whole Wordbook table to scripts/data/wordbook.jsonl, one item per line in
 * DynamoDB's own typed JSON, so the file is also an exact backup. Only reads from DynamoDB.
 *
 * Usage: node --env-file=.env scripts/download-table.ts
 */
import { createReadStream, createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';
import {
	DescribeTableCommand,
	DynamoDBClient,
	ScanCommand,
	type AttributeValue
} from '@aws-sdk/client-dynamodb';

const TABLE_NAME = 'Wordbook';
const OUTPUT = new URL('./data/wordbook.jsonl', import.meta.url).pathname;
const SEGMENTS = 6;

const client = new DynamoDBClient({ region: process.env.AWS_REGION, maxAttempts: 10 });

const { Table: table } = await client.send(new DescribeTableCommand({ TableName: TABLE_NAME }));
if (table?.BillingModeSummary?.BillingMode !== 'PAY_PER_REQUEST') {
	throw new Error('Table is not on on-demand billing; a full scan would starve the live site');
}
if (table.TableStatus !== 'ACTIVE') {
	throw new Error(`Table is ${table.TableStatus}; try again when it is ACTIVE`);
}

const keys = new Set<string>();
let readUnits = 0;

async function downloadSegment(segment: number): Promise<string> {
	const path = `${OUTPUT}.part${segment}`;
	const file = createWriteStream(path);
	let startKey: Record<string, AttributeValue> | undefined;

	do {
		const page = await client.send(
			new ScanCommand({
				TableName: TABLE_NAME,
				Segment: segment,
				TotalSegments: SEGMENTS,
				ExclusiveStartKey: startKey,
				ReturnConsumedCapacity: 'TOTAL'
			})
		);
		readUnits += page.ConsumedCapacity?.CapacityUnits ?? 0;

		let chunk = '';
		for (const item of page.Items ?? []) {
			keys.add(`${item.lang.S}\t${item.word.S}`);
			chunk += JSON.stringify(item) + '\n';
		}
		if (chunk && !file.write(chunk)) await once(file, 'drain');
		startKey = page.LastEvaluatedKey;
	} while (startKey);

	file.end();
	await once(file, 'finish');
	return path;
}

const started = Date.now();
const parts = await Promise.all(Array.from({ length: SEGMENTS }, (_, i) => downloadSegment(i)));

// Only replace an earlier download once every segment is complete
const merged = createWriteStream(`${OUTPUT}.tmp`);
merged.setMaxListeners(0); // every pipeline below adds its own listeners
for (const part of parts) {
	await pipeline(createReadStream(part), merged, { end: false });
}
merged.end();
await once(merged, 'finish');
await rename(`${OUTPUT}.tmp`, OUTPUT);
await Promise.all(parts.map((part) => rm(part)));

console.log(
	`Downloaded ${keys.size} items in ${Math.round((Date.now() - started) / 1000)}s ` +
		`(${Math.round(readUnits)} read units). AWS's last count was ${table.ItemCount}.`
);
