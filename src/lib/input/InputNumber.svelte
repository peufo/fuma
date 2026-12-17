<script lang="ts">
	import type { RemoteFormField } from '$app/server'
	import Issues from './Issues.svelte'
	import type { InputProps } from './type.js'
	import type { Snippet } from 'svelte'

	let {
		label,
		field,
		value = $bindable(),
		class: klass,
		variant = 'block',
		labelAppend,
		suffix,
		size = 'md',
		invalid = false,
		issues = true,
		...props
	}: {
		/** Sans libellé, le champ seul, sans `fieldset` : dans une ligne, nommé par `aria-label`. */
		label?: string
		field?: RemoteFormField<number>
		/**
		 * Sans `field`, la valeur liée. Avec, la valeur initiale du champ — celui-ci prend
		 * ensuite le relais et devient la source de vérité.
		 */
		value?: number | null
		variant?: 'floating' | 'block'
		/** Rendu à droite du libellé. Sans effet sur la variante `floating`. */
		labelAppend?: Snippet
		/** Dans le cadre du champ, après la saisie : une unité. Variante `block` seulement. */
		suffix?: string | Snippet
		/** `sm` : un champ compact, dans une ligne ou parmi d'autres champs côte à côte. */
		size?: 'sm' | 'md'
		/** Le cadre en erreur sans `field`, quand l'appelant tient la validation. */
		invalid?: boolean
		/** Les messages du champ sous lui ; à taire quand l'appelant les affiche ailleurs. */
		issues?: boolean
	} & Omit<InputProps, 'size'> = $props()

	const inputId = $props.id()
	const framed = $derived(suffix !== undefined && variant === 'block')
	const bare = $derived(label === undefined && variant === 'block')
	const sizeClass = $derived(size === 'sm' && 'input-sm')
	const inputProps = $derived({
		id: inputId,
		// Encadré, c'est le `label` autour qui porte le style de champ ; seul et nu, le champ prend
		// aussi la classe de l'appelant.
		class: framed ? 'grow' : ['input', bare ? klass : 'w-full', sizeClass],
		placeholder: variant === 'floating' ? label : '',
		'aria-invalid': invalid || undefined,
		...props
	})
</script>

{#snippet snippetInput()}
	{#if field}
		{#if value === undefined || value === null}
			<input {...inputProps} {...field.as('number')} />
		{:else}
			<input {...inputProps} {...field.as('number', value)} />
		{/if}
	{:else}
		<input {...inputProps} type="number" bind:value />
	{/if}
{/snippet}

{#snippet snippetField()}
	{#if framed}
		<label class={['input', bare ? klass : 'w-full', sizeClass]}>
			{@render snippetInput()}
			{#if typeof suffix === 'string'}
				<span class={['opacity-60', size === 'sm' ? 'text-xs' : 'text-sm']}>{suffix}</span>
			{:else}
				{@render suffix?.()}
			{/if}
		</label>
	{:else}
		{@render snippetInput()}
	{/if}
{/snippet}

{#if variant === 'floating'}
	<label class={['floating-label', klass]}>
		<span>{label}</span>
		{@render snippetInput()}
		{#if issues}<Issues {field} />{/if}
	</label>
{:else if bare}
	{@render snippetField()}
	{#if issues}<Issues {field} />{/if}
{:else}
	<fieldset class={['fieldset', klass]}>
		<label class="label text-wrap" for={inputId}>
			<span>{label}</span>
			{@render labelAppend?.()}
		</label>
		{@render snippetField()}
		{#if issues}<Issues {field} />{/if}
	</fieldset>
{/if}

<style>
	input[aria-invalid='true'],
	label:has(> input[aria-invalid='true']) {
		--input-color: var(--color-error);
	}
</style>
