<script lang="ts">
	import { InputNumber } from '#lib/input/index.ts'

	let value = $state(42)
</script>

<div class="space-y-4 p-4">
	<InputNumber label="Number" bind:value />
	<InputNumber label="Number" bind:value variant="floating" />
	<InputNumber label="With suffix" suffix="mm" bind:value />
	<div class="flex items-end gap-3">
		<InputNumber label="Compact" suffix="pce" size="sm" class="w-28" bind:value />
		<InputNumber aria-label="Bare, in a row" suffix="pce" size="sm" class="w-28" bind:value />
		<InputNumber aria-label="Invalid" size="sm" class="w-28" invalid bind:value />
	</div>
	<p class="mt-2 text-sm opacity-60">Value: {value}</p>
</div>
