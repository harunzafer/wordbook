import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDbClient, WORDBOOK_TABLE_NAME } from '$lib/server/db/dynamodb';
import { capitalize } from '$lib/utils/text';
import type { SuggestRequest, SuggestResponse, Suggestion, Language } from '$lib/types';

/** The autocomplete list shows this many */
const MAX_SUGGESTIONS = 10;

interface SuggestIndex {
	name: string;
	partitionKey: string;
	sortKey: string;
}

const PREFIX_INDEX: SuggestIndex = {
	name: 'prefixIndex',
	partitionKey: 'prefix',
	sortKey: 'word'
};

/** Same as PREFIX_INDEX, but with accents stripped. Only non-English words are in it. */
const ASCII_PREFIX_INDEX: SuggestIndex = {
	name: 'asciiPrefixIndex',
	partitionKey: 'asciiPrefix',
	sortKey: 'ascii'
};

/**
 * Validates if a value is a non-empty string
 */
function isValidString(value: unknown): value is string {
	return typeof value === 'string' && value.trim() !== '';
}

/**
 * Validates the suggest request body
 */
function isValidRequest(data: unknown): data is SuggestRequest {
	if (typeof data !== 'object' || data === null) {
		return false;
	}

	const req = data as Record<string, unknown>;
	const requiredParams: (keyof SuggestRequest)[] = ['prefix', 'lang'];

	for (const param of requiredParams) {
		if (!isValidString(req[param])) {
			return false;
		}
	}

	return true;
}

/** A suggestion with its Zipf frequency score, which is only used for sorting */
interface RankedSuggestion extends Suggestion {
	frequency: number;
}

/**
 * Transform DynamoDB item to a suggestion
 * Removes unnecessary fields like translations, meanings, prefix
 */
function transformSuggestion(item: Record<string, unknown>): RankedSuggestion {
	return {
		word: item.word as string,
		lang: item.lang as Language,
		// Only non-English words have an accent-stripped form
		...(item.ascii ? { ascii: item.ascii as string } : {}),
		// Words without a frequency are rare words or phrases, so they go last
		frequency: typeof item.frequency === 'number' ? item.frequency : -1
	};
}

/**
 * Sort exact matches first, then the most common words, then alphabetically
 * Accents and case are ignored
 */
function rankSuggestions(items: RankedSuggestion[], prefix: string): RankedSuggestion[] {
	const foldedKey = (item: Suggestion) => (item.ascii ?? item.word).toLowerCase();
	const isExact = (item: Suggestion) =>
		foldedKey(item) === prefix || item.word.toLowerCase() === prefix;

	return items.sort((a, b) => {
		const exact = Number(isExact(b)) - Number(isExact(a));
		if (exact !== 0) return exact;
		if (a.frequency !== b.frequency) return b.frequency - a.frequency;

		const [keyA, keyB] = [foldedKey(a), foldedKey(b)];
		return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
	});
}

/**
 * Query suggestions from a specific index
 * Returns suggestions in both English and user's selected language
 *
 * Partition keys hold the first 3 characters in lowercase, but sort keys keep the word's
 * original casing and begins_with is case-sensitive, so `sortPrefix` must match that casing.
 */
async function getSuggestionsFromIndex(
	index: SuggestIndex,
	sortPrefix: string,
	lang: Language
): Promise<RankedSuggestion[]> {
	const suggestions: RankedSuggestion[] = [];
	let startKey: Record<string, unknown> | undefined;

	// DynamoDB returns at most 1 MB per page. Common prefixes ("con") take several pages, and
	// the most frequent words can be on any of them, so read them all before ranking.
	do {
		const response = await dynamoDbClient.send(
			new QueryCommand({
				TableName: WORDBOOK_TABLE_NAME,
				IndexName: index.name,
				KeyConditionExpression: `#pk = :prefix3 AND begins_with(#sk, :fullPrefix)`,
				FilterExpression: '#lang = :en OR #lang = :userLang',
				ProjectionExpression: '#word, #lang, #ascii, #frequency',
				ExpressionAttributeNames: {
					'#pk': index.partitionKey,
					'#sk': index.sortKey,
					'#word': 'word',
					'#lang': 'lang',
					'#ascii': 'ascii',
					'#frequency': 'frequency'
				},
				ExpressionAttributeValues: {
					':prefix3': sortPrefix.substring(0, 3).toLowerCase(),
					':fullPrefix': sortPrefix,
					':en': 'en',
					':userLang': lang
				},
				ExclusiveStartKey: startKey
			})
		);

		suggestions.push(...(response.Items ?? []).map(transformSuggestion));
		startKey = response.LastEvaluatedKey;
	} while (startKey);

	return suggestions;
}

/**
 * Get the best suggestions, deduplicated and ranked
 */
async function getSuggestions(prefix: string, lang: Language): Promise<Suggestion[]> {
	const prefixLower = prefix.toLowerCase();
	// The accent-stripped index can only match input that has no accents itself
	const isAscii = /^[\x20-\x7e]+$/.test(prefixLower);

	const optionalQueries: Promise<RankedSuggestion[]>[] = [];

	if (isAscii) {
		// Lets "ecole" find "école"
		optionalQueries.push(getSuggestionsFromIndex(ASCII_PREFIX_INDEX, prefixLower, lang));
	}

	if (lang === 'de') {
		// German nouns are stored capitalized ("Buch")
		optionalQueries.push(
			getSuggestionsFromIndex(
				isAscii ? ASCII_PREFIX_INDEX : PREFIX_INDEX,
				capitalize(prefixLower),
				lang
			)
		);
	}

	const [standard, optional] = await Promise.all([
		getSuggestionsFromIndex(PREFIX_INDEX, prefixLower, lang),
		Promise.allSettled(optionalQueries)
	]);

	// Use a Map for deduplication with composite key: word_lang
	const suggestionsMap = new Map<string, RankedSuggestion>();
	const addAll = (items: RankedSuggestion[]) =>
		items.forEach((item) => suggestionsMap.set(`${item.word}_${item.lang}`, item));

	addAll(standard);
	for (const result of optional) {
		if (result.status === 'fulfilled') {
			addAll(result.value);
		} else {
			// Still return the standard suggestions if an extra query fails
			console.error('Optional suggest query failed, continuing...', result.reason);
		}
	}

	return (
		rankSuggestions(Array.from(suggestionsMap.values()), prefixLower)
			.slice(0, MAX_SUGGESTIONS)
			// eslint-disable-next-line @typescript-eslint/no-unused-vars
			.map(({ frequency, ...suggestion }) => suggestion)
	);
}

/**
 * POST /api/suggest
 * Get word suggestions for autocomplete
 * Returns suggestions in both English and user's selected language
 */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const data = await request.json();

		// Validate request
		if (!isValidRequest(data)) {
			return json({ statusCode: 400, message: 'Invalid input.' }, { status: 400 });
		}

		const { prefix, lang } = data;

		// Get suggestions from both indexes (English + user's language)
		const suggestions = await getSuggestions(prefix, lang as Language);

		return json(suggestions as SuggestResponse);
	} catch (error) {
		console.error('Suggest API error:', error);
		return json(
			{
				statusCode: 500,
				message: 'Internal server error'
			},
			{ status: 500 }
		);
	}
};
