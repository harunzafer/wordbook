/**
 * A tiny stand-in for DynamoDB, serving the words in words.json. It has the same keys and
 * indexes as the real table, and like the real one rejects an index that doesn't exist.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

type Value = { S?: string; N?: string };
type Item = Record<string, Value>;

const PORT = Number(process.env.PORT);
// Small pages, so that every search also tests reading more than one
const PAGE_SIZE = 2;
const INDEXES: Record<string, [partitionKey: string, sortKey: string]> = {
	prefixIndex: ['prefix', 'word'],
	asciiPrefixIndex: ['asciiPrefix', 'ascii']
};

const items: Item[] = JSON.parse(readFileSync(new URL('./words.json', import.meta.url), 'utf8'));
const byBytes = (a = '', b = '') => Buffer.compare(Buffer.from(a), Buffer.from(b));

class RequestError extends Error {}

function getItem({ Key }: { Key: Item }) {
	const item = items.find((i) => i.word.S === Key.word.S && i.lang.S === Key.lang.S);
	return item ? { Item: item } : {};
}

function batchGetItem({ RequestItems }: { RequestItems: Record<string, { Keys: Item[] }> }) {
	const found = Object.entries(RequestItems).map(([table, { Keys }]) => [
		table,
		Keys.flatMap((Key) => getItem({ Key }).Item ?? [])
	]);
	return { Responses: Object.fromEntries(found) };
}

function query(request: {
	IndexName: string;
	ExpressionAttributeValues: Record<string, Value>;
	ExclusiveStartKey?: { position: { N: string } };
}) {
	const index = INDEXES[request.IndexName];
	if (!index) {
		throw new RequestError(`The table does not have the specified index: ${request.IndexName}`);
	}

	const [partitionKey, sortKey] = index;
	const values = request.ExpressionAttributeValues;

	// Looking up one word without its accents
	if (values[':ascii']) {
		const Items = items.filter(
			(i) =>
				i[partitionKey]?.S === values[':prefix'].S &&
				i[sortKey]?.S === values[':ascii'].S &&
				i.lang.S === values[':lang'].S
		);
		return { Items, Count: Items.length };
	}

	const matches = items
		.filter((i) => i[partitionKey]?.S === values[':prefix3'].S)
		.filter((i) => i[sortKey]?.S?.startsWith(values[':fullPrefix'].S ?? ''))
		.sort((a, b) => byBytes(a[sortKey].S, b[sortKey].S));

	const start = Number(request.ExclusiveStartKey?.position.N ?? 0);
	const end = start + PAGE_SIZE;
	// Like DynamoDB, filter after paging, so a page can be empty without being the last
	const page = matches
		.slice(start, end)
		.filter((i) => i.lang.S === values[':en'].S || i.lang.S === values[':userLang'].S);

	return {
		Items: page,
		Count: page.length,
		...(end < matches.length ? { LastEvaluatedKey: { position: { N: String(end) } } } : {})
	};
}

createServer(async (request, response) => {
	const send = (status: number, body: unknown) => {
		response.writeHead(status, { 'content-type': 'application/x-amz-json-1.0' });
		response.end(JSON.stringify(body));
	};
	if (request.method === 'GET') return send(200, { ready: true });

	let body = '';
	for await (const chunk of request) body += chunk;

	try {
		const operation = String(request.headers['x-amz-target']).split('.')[1];
		if (operation === 'GetItem') return send(200, getItem(JSON.parse(body)));
		if (operation === 'BatchGetItem') return send(200, batchGetItem(JSON.parse(body)));
		if (operation === 'Query') return send(200, query(JSON.parse(body)));
		throw new RequestError(`Not supported by the fake: ${operation}`);
	} catch (error) {
		const type = 'com.amazon.coral.validate#ValidationException';
		send(400, { __type: type, message: String(error) });
	}
}).listen(PORT, '127.0.0.1');
