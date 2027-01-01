import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDbClient, WORDBOOK_TABLE_NAME } from '$lib/server/db/dynamodb';
import { planQueries, rankSuggestions } from '$lib/server/suggest';
import type { RankedSuggestion, SuggestQuery } from '$lib/server/suggest';
import type { SuggestRequest, SuggestResponse, Suggestion, Language } from '$lib/types';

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
 * Transform DynamoDB item to a suggestion
 * Removes unnecessary fields like translations, meanings, prefix
 */
function transformSuggestion(item: Record<string, unknown>): RankedSuggestion {
	return {
		word: item.word as string,
		lang: item.lang as Language,
		// Only non-English words have an accent-stripped form
		...(item.ascii ? { ascii: item.ascii as string } : {}),
		frequency: typeof item.frequency === 'number' ? item.frequency : -1
	};
}

/**
 * Query suggestions from a specific index
 * Returns suggestions in both English and user's selected language
 *
 * Partition keys hold the first 3 characters in lowercase, but sort keys keep the word's
 * original casing and begins_with is case-sensitive, so `sortPrefix` must match that casing.
 */
async function getSuggestionsFromIndex(
	{ index, sortPrefix }: SuggestQuery,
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
 * Get the best suggestions for a prefix, in English and the user's language
 */
async function getSuggestions(prefix: string, lang: Language): Promise<Suggestion[]> {
	const { required, optional } = planQueries(prefix, lang);

	const [standard, extra] = await Promise.all([
		getSuggestionsFromIndex(required, lang),
		Promise.allSettled(optional.map((query) => getSuggestionsFromIndex(query, lang)))
	]);

	const found = [...standard];
	for (const result of extra) {
		if (result.status === 'fulfilled') {
			found.push(...result.value);
		} else {
			// Still return the standard suggestions if an extra query fails
			console.error('Optional suggest query failed, continuing...', result.reason);
		}
	}

	return rankSuggestions(found, prefix);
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
