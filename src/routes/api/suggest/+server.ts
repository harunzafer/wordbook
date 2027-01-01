import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDbClient, WORDBOOK_TABLE_NAME } from '$lib/server/db/dynamodb';
import { capitalize } from '$lib/utils/text';
import type { SuggestRequest, SuggestResponse, Suggestion, Language } from '$lib/types';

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

/**
 * Transform DynamoDB item to Suggestion format
 * Removes unnecessary fields like translations, meanings, prefix
 */
function transformSuggestion(item: Record<string, unknown>): Suggestion {
	const suggestion: Suggestion = {
		word: item.word as string,
		lang: item.lang as Language
	};

	// Include ascii field if present (for non-English words)
	if (item.ascii) {
		suggestion.ascii = item.ascii as string;
	}

	return suggestion;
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
): Promise<Suggestion[]> {
	const command = new QueryCommand({
		TableName: WORDBOOK_TABLE_NAME,
		IndexName: index.name,
		KeyConditionExpression: `#pk = :prefix3 AND begins_with(#sk, :fullPrefix)`,
		FilterExpression: '#lang = :en OR #lang = :userLang',
		// Use ExpressionAttributeNames for reserved keywords like "ascii"
		ExpressionAttributeNames: {
			'#pk': index.partitionKey,
			'#sk': index.sortKey,
			'#lang': 'lang'
		},
		ExpressionAttributeValues: {
			':prefix3': sortPrefix.substring(0, 3).toLowerCase(),
			':fullPrefix': sortPrefix,
			':en': 'en',
			':userLang': lang
		}
	});

	const response = await dynamoDbClient.send(command);
	return (response.Items ?? []).map(transformSuggestion);
}

/**
 * Get all suggestions, deduplicated and sorted alphabetically ignoring accents and case
 * (so an exact match always comes first)
 */
async function getSuggestions(prefix: string, lang: Language): Promise<Suggestion[]> {
	const prefixLower = prefix.toLowerCase();
	// The accent-stripped index can only match input that has no accents itself
	const isAscii = /^[\x20-\x7e]+$/.test(prefixLower);

	const optionalQueries: Promise<Suggestion[]>[] = [];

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
	const suggestionsMap = new Map<string, Suggestion>();
	const addAll = (items: Suggestion[]) =>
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

	const sortKey = (item: Suggestion) => (item.ascii ?? item.word).toLowerCase();
	return Array.from(suggestionsMap.values()).sort((a, b) => {
		const [keyA, keyB] = [sortKey(a), sortKey(b)];
		return keyA < keyB ? -1 : keyA > keyB ? 1 : 0;
	});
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
