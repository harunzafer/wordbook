import { expect, test } from 'vitest';
import { findEntryOfForm, findEntryOfPlainForm, parseWordForms } from '.';

test('reads the list and prefers the most common form without accents', () => {
	const { entries, withoutAccents } = parseWordForms('# comment\nkızın kız\nkızin kazmak\n');
	expect([...entries]).toEqual([
		['kızın', 'kız'],
		['kızin', 'kazmak']
	]);
	expect(withoutAccents.get('kizin')).toEqual({ form: 'kızın', entry: 'kız' });
});

test.each([
	// The examples this was made for
	['geliyorum', 'gelmek'],
	['evde', 'ev'],
	['çocuklarımızın', 'çocuk'],
	// Only in Resha, which has the stem ("et") and not the entry ("etmek")
	['ettiğini', 'etmek'],
	['yıldır', 'yıl'],
	['uğraşmaktan', 'uğraşmak'],
	// Corrected by hand
	['vardı', 'var'],
	['olacağını', 'olmak'],
	['gelecekten', 'gelecek'],
	['geleceğim', 'gelmek'],
	// Forms with an entry of their own, which has odd translations ("kalbi": giblets)
	['kalbi', 'kalp'],
	['ağacı', 'ağaç'],
	['suyu', 'su'],
	['sana', 'sen'],
	['onlara', 'onlar'],
	// Less common, but still everyday words
	['kitaplarımız', 'kitap'],
	['evlerimizde', 'ev'],
	// A short or rare word ("azı", molar) does not take the forms of a common one
	['azından', 'az'],
	['açacağını', 'açmak'],
	// Negative verbs
	['gelmiyor', 'gelmek'],
	// Turkish capitals: I is ı, and İ is i
	['İstediğim', 'istemek'],
	['GELİYORUM', 'gelmek']
])('%s leads to %s', async (form, entry) => {
	expect((await findEntryOfForm(form, 'tr'))?.entry).toBe(entry);
});

test('finds forms typed without accents', async () => {
	expect(await findEntryOfPlainForm('calisiyorum', 'tr')).toEqual({
		form: 'çalışıyorum',
		entry: 'çalışmak'
	});
});

test.each([
	// "how many", not a form of "kaçmak" (to escape)
	'kaç',
	// "obliged" and "over time", with an entry of their own
	'zorunda',
	'zamanla',
	// "research" and "payment", though they look like "don't research" and "don't pay"
	'araştırma',
	'ödeme',
	// "official", another spelling of "resmî", not only a form of "resim" (picture)
	'resmi',
	'onlar'
])('%s is a word of its own', async (word) => {
	expect(await findEntryOfForm(word, 'tr')).toBeUndefined();
});

test('languages without a list have no forms', async () => {
	expect(await findEntryOfForm('geliyorum', 'fr')).toBeUndefined();
	expect(await findEntryOfPlainForm('geliyorum', 'fr')).toBeUndefined();
});
