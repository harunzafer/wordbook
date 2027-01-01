import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { BatchGetCommand, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDbClient, WORDBOOK_TABLE_NAME } from '$lib/server/db/dynamodb';
import { ASCII_PREFIX_INDEX } from '$lib/server/suggest';
import { rankTranslations, type EnglishWordInfo } from '$lib/server/translations';
import { findEntryOfForm, findEntryOfPlainForm } from '$lib/server/word-forms';
import { spellingsToTry } from '$lib/utils/text';
import type {
	LookupRequest,
	LookupResponse,
	Word,
	Translation,
	EnglishWordItem,
	NonEnglishWordItem,
	Language
} from '$lib/types';

/**
 * Validates if a value is a non-empty string
 */
function isValidString(value: unknown): value is string {
	return typeof value === 'string' && value.trim() !== '';
}

/**
 * Validates the lookup request body
 */
function isValidRequest(data: unknown): data is LookupRequest {
	if (typeof data !== 'object' || data === null) {
		return false;
	}

	const req = data as Record<string, unknown>;
	const requiredParams: (keyof LookupRequest)[] = ['word', 'from_lang', 'to_lang'];

	for (const param of requiredParams) {
		if (!isValidString(req[param])) {
			return false;
		}
	}

	return true;
}

/**
 * Transform English word meanings to Translation array
 * Ports logic from Python words.py:transform_meanings
 */
function transformMeanings(meanings: EnglishWordItem['meanings'], toLang: Language): Translation[] {
	const translations: Translation[] = [];

	for (const meaning of meanings) {
		const translationKey = `translations_${toLang}` as keyof typeof meaning;
		const translationArray = meaning[translationKey];

		if (Array.isArray(translationArray)) {
			const translationStr = translationArray.join(', ').trim();
			translations.push({
				translation: translationStr,
				type: meaning.type,
				example: meaning.sample_sentence,
				description: meaning.description
			});
		}
	}

	return translations;
}

/**
 * Transform non-English word translations to Translation array
 * Ports logic from Python words.py:transform_translations
 */
function transformTranslations(translations: NonEnglishWordItem['translations']): Translation[] {
	return translations.map((trans) => ({
		translation: trans.word,
		type: trans.type,
		example: trans.example,
		description: trans.description
	}));
}

/**
 * Transform DynamoDB item to Word response
 * Ports logic from Python words.py:transform_word
 */
function transformWord(
	item: EnglishWordItem | NonEnglishWordItem,
	fromLang: Language,
	toLang: Language
): Word {
	let translations: Translation[];

	if (fromLang === 'en' && 'meanings' in item) {
		translations = transformMeanings(item.meanings, toLang);
	} else if ('translations' in item) {
		translations = transformTranslations(item.translations);
	} else {
		translations = [];
	}

	return {
		word: item.word,
		lang: item.lang,
		translations
	};
}

type WordItem = EnglishWordItem | NonEnglishWordItem;

async function getWord(word: string, lang: string): Promise<WordItem | null> {
	const { Item } = await dynamoDbClient.send(
		new GetCommand({ TableName: WORDBOOK_TABLE_NAME, Key: { word, lang } })
	);
	return (Item as WordItem) ?? null;
}

/**
 * Find a word regardless of the casing it was typed in. Forms of a word lead to its entry
 * ("geliyorum" -> "gelmek"), and accents can be left out ("ecole" -> "école").
 */
async function findWord(
	word: string,
	lang: string
): Promise<{ item: WordItem; form?: string } | null> {
	// A name as typed comes before a form with the same letters: "Verdi" and "verdi" (gave)
	const hasCapitals = word !== word.toLocaleLowerCase(lang);
	const name = hasCapitals && (await getWord(word, lang));
	if (name) return { item: name };

	const byForm = await findByForm(await findEntryOfForm(word, lang), lang);
	if (byForm) return byForm;

	for (const candidate of spellingsToTry(word, lang)) {
		const item = await getWord(candidate, lang);
		if (item) return { item };
	}
	if (lang === 'en') return null;

	return (
		(await findWordWithoutAccents(word, lang)) ??
		(await findByForm(await findEntryOfPlainForm(word, lang), lang))
	);
}

async function findByForm(found: { form: string; entry: string } | undefined, lang: string) {
	const item = found && (await getWord(found.entry, lang));
	return item ? { item, form: found.form } : null;
}

/**
 * Find the most common word that looks like this without its accents ("ecole" -> "école")
 */
async function findWordWithoutAccents(
	word: string,
	lang: string
): Promise<{ item: NonEnglishWordItem } | null> {
	const results = await Promise.all(
		spellingsToTry(word, lang).map((candidate) =>
			dynamoDbClient.send(
				new QueryCommand({
					TableName: WORDBOOK_TABLE_NAME,
					IndexName: ASCII_PREFIX_INDEX.name,
					KeyConditionExpression: '#pk = :prefix AND #sk = :ascii',
					FilterExpression: '#lang = :lang',
					ExpressionAttributeNames: {
						'#pk': ASCII_PREFIX_INDEX.partitionKey,
						'#sk': ASCII_PREFIX_INDEX.sortKey,
						'#lang': 'lang'
					},
					ExpressionAttributeValues: {
						':prefix': candidate.substring(0, 3).toLowerCase(),
						':ascii': candidate,
						':lang': lang
					}
				})
			)
		)
	);
	const found = results.flatMap(({ Items }) => (Items ?? []) as NonEnglishWordItem[]);

	const [item] = found.sort((a, b) => (b.frequency ?? -1) - (a.frequency ?? -1));
	return item ? { item } : null;
}

/**
 * Put the best translations of a non-English word first
 */
async function withRankedTranslations(item: NonEnglishWordItem): Promise<NonEnglishWordItem> {
	// DynamoDB accepts 100 keys at a time; no word has that many different translations
	const words = [...new Set(item.translations.map(({ word }) => word))].slice(0, 100);
	if (words.length < 2) return item;

	try {
		const { Responses } = await dynamoDbClient.send(
			new BatchGetCommand({
				RequestItems: {
					[WORDBOOK_TABLE_NAME]: {
						Keys: words.map((word) => ({ word, lang: 'en' })),
						ProjectionExpression: '#word, #meanings, #frequency',
						ExpressionAttributeNames: {
							'#word': 'word',
							'#meanings': 'meanings',
							'#frequency': 'frequency'
						}
					}
				}
			})
		);
		const englishWords = (Responses?.[WORDBOOK_TABLE_NAME] ?? []) as EnglishWordInfo[];

		return {
			...item,
			translations: rankTranslations(item.translations, item.word, item.lang, englishWords)
		};
	} catch (error) {
		// The translations are still right, only in a less useful order
		console.error('Ranking translations failed, continuing...', error);
		return item;
	}
}

/**
 * POST /api/lookup
 * Lookup a word and return its translations
 */
export const POST: RequestHandler = async ({ request }) => {
	try {
		const data = await request.json();

		// Validate request
		if (!isValidRequest(data)) {
			return json({ statusCode: 400, message: 'Invalid input' }, { status: 400 });
		}

		const { word, from_lang, to_lang } = data;

		const found = await findWord(word, from_lang);

		// Check if word was found
		if (!found) {
			return json({ statusCode: 404, message: 'Word not found' }, { status: 404 });
		}

		// Transform and return the word
		const { item, form } = found;
		const ranked = 'translations' in item ? await withRankedTranslations(item) : item;
		const wordData = transformWord(ranked, from_lang as Language, to_lang as Language);

		return json({ ...wordData, form } satisfies LookupResponse);
	} catch (error) {
		console.error('Lookup API error:', error);
		return json(
			{
				statusCode: 500,
				message: 'Internal server error'
			},
			{ status: 500 }
		);
	}
};
