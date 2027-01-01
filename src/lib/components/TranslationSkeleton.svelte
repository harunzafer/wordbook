<!-- Same shape as TranslationTable. The progress bar in the layout announces the loading. -->
<div data-testid="translation-skeleton" aria-hidden="true">
	<div class="mb-4 h-8 w-56 skeleton"></div>
	{#each { length: 3 }, i (i)}
		<div class="flex flex-col gap-3 border-t border-base-content/5 px-3 py-4">
			<div class="flex justify-between">
				<div class="h-5 w-32 skeleton"></div>
				<div class="h-5 w-24 skeleton"></div>
			</div>
			<div class="h-4 w-full skeleton"></div>
			<div class="h-4 w-2/3 skeleton"></div>
		</div>
	{/each}
</div>
