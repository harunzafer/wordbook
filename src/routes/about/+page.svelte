<script lang="ts">
	import Seo from '$lib/components/Seo.svelte';
</script>

<Seo
	title="About Wordbook - Your Multilingual Dictionary"
	description="Wordbook is an online dictionary for English learners, with simple definitions, example sentences and translations in 8 languages."
	translated={false}
/>

<div class="prose max-w-4xl mx-auto" lang="en">
	<h1>Welcome to Wordbook</h1>

	<p>
		Wordbook is your go-to online dictionary for English learners. We understand that language
		learning can be challenging, so we've designed Wordbook to provide simple and accessible
		translations, making it easier for you to understand and use new words in English.
	</p>

	<h2>What Sets Us Apart</h2>

	<p>At Wordbook, we focus on three key elements:</p>

	<ol>
		<li>
			<strong>Simple Word Descriptions:</strong> We present clear and concise descriptions of each
			word, ensuring that you grasp its meaning quickly and easily. Our goal is to provide you with
			accurate definitions without overwhelming you with unnecessary complexity.
		</li>
		<li>
			<strong>Example Usage in English:</strong> We believe that seeing words in context is crucial
			for effective language learning. That's why we provide simple example sentences in English to
			demonstrate how the word is used in everyday conversations.
		</li>
		<li>
			<strong>Focus on Common Translations:</strong> We curate and present the most commonly used
			translations of a word, allowing you to quickly grasp the primary meanings without being overwhelmed
			by an extensive list of options.
		</li>
	</ol>

	<p>
		Wordbook is designed to be your English learning companion, empowering you to unlock the world
		of English at your fingertips!
	</p>

	<h2>Credits</h2>

	<p>
		Word suggestions are ordered using
		<a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> by Hermit Dave, based
		on <a href="https://opus.nlpl.eu/OpenSubtitles2018.php">OpenSubtitles 2018</a> and licensed
		under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. We converted
		the word counts to frequency scores.
	</p>

	<p>
		Forms of Turkish words lead to their dictionary entry using data from
		<a href="https://en.wiktionary.org/">Wiktionary</a>, extracted by
		<a href="https://kaikki.org/">kaikki.org</a> and licensed under
		<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, and from
		<a href="https://github.com/harunzafer/resha-turkish-stemmer">Resha Turkish Stemmer</a>. We kept
		only common forms.
	</p>
</div>
