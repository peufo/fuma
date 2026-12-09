<script lang="ts" generics="Item">
	import { ChevronsUpDownIcon, SearchIcon, XIcon } from '@lucide/svelte'
	import type { RemoteFormField } from '$app/server'
	import { untrack, type Snippet } from 'svelte'
	import { createAttachmentKey } from 'svelte/attachments'
	import type { ClassValue, HTMLButtonAttributes, HTMLLiAttributes } from 'svelte/elements'
	import { tip } from '../action/tip.js'
	import { useCommand } from '../command/useCommand.svelte.js'
	import Loading from '../loading/Loading.svelte'
	import { type Placement, type PopoverType, usePopover } from '../popover/usePopover.svelte.js'
	import Issues from './Issues.svelte'
	import {
		defaultGetLabel,
		defaultGetValue,
		type ItemsSource,
		useItems
	} from './useItems.svelte.js'

	let {
		label,
		items,
		getValue = defaultGetValue,
		getLabel = (item) => defaultGetLabel(item, getValue),
		filter,
		searchable,
		debounceMs,
		selected = defaultSnippet,
		proposal = defaultSnippet,
		field,
		value = $bindable(),
		placeholder = 'Selectionner une valeur',
		class: klass,
		nullable,
		disabled = false,
		hint,
		append,
		labelAppend,
		trigger: triggerSnippet,
		header,
		proposalAppend,
		onSelect,
		hotKey,
		variant = 'block',
		placement = 'bottom-start',
		propsLi
	}: {
		/** Un tableau déjà chargé, une fonction (synchrone ou non), ou une remote query. */
		items: ItemsSource<Item>
		label?: string
		getValue?: (item: NoInfer<Item>) => string
		/** Libellé affiché à défaut de snippet, et base du filtre d'une source tableau. */
		getLabel?: (item: NoInfer<Item>) => string
		/** Ne s'applique qu'à une source tableau: une fonction porte son propre filtre. */
		filter?: (item: NoInfer<Item>, search: string) => boolean
		/** Par défaut: toujours pour une fonction, au-delà de 7 entrées pour un tableau. */
		searchable?: boolean
		debounceMs?: number
		selected?: Snippet<[Item]>
		proposal?: Snippet<[Item, { popover: PopoverType; isSelected: boolean; isFocus: boolean }]>
		proposalAppend?: Snippet<
			[Item, { popover: PopoverType; isSelected: boolean; isFocus: boolean }]
		>
		field?: RemoteFormField<string>
		/**
		 * L'item, pas sa valeur soumise. Un parent qui le repilote après coup — remise à
		 * zéro, changement de jeu d'options — doit le lier par `bind:`: passé en simple
		 * prop, un `$bindable` cesse de suivre le parent dès que le composant y a écrit.
		 */
		value?: NoInfer<Item>
		placeholder?: string
		class?: ClassValue
		nullable?: boolean
		/** La valeur reste soumise, mais la sélection ne peut plus changer. */
		disabled?: boolean
		hint?: Snippet<[Item | undefined]>
		/** Rendu à droite du champ de recherche: une action « créer », typiquement. */
		append?: Snippet<[PopoverType]>
		/** Rendu à droite du libellé. Sans effet sur la variante `floating`. */
		labelAppend?: Snippet
		/**
		 * Remplace le faux champ qui ouvre la liste: un bouton « Ajouter », typiquement, quand
		 * choisir ajoute une ligne au lieu de remplir le champ. `props` s'étale sur le bouton.
		 */
		trigger?: Snippet<[{ props: HTMLButtonAttributes; value: Item | undefined }]>
		header?: Snippet<[PopoverType]>
		onSelect?: (item: NoInfer<Item> | undefined, popover: PopoverType) => void
		hotKey?: string
		variant?: 'floating' | 'block'
		/** Position de la liste par rapport au déclencheur, figée au montage. */
		placement?: Placement
		propsLi?: HTMLLiAttributes
	} = $props()

	const inputId = $props.id()
	let trigger = $state<HTMLButtonElement>()

	let search = $state('')
	// Une énumération courte n'a que faire d'un champ de recherche; une fonction, elle, ne
	// peut pas s'en passer, puisque le composant ne sait pas la filtrer.
	const isSearchable = $derived(searchable ?? (Array.isArray(items) ? items.length > 7 : true))
	const query = useItems({
		source: () => items,
		search: () => search,
		getLabel: (item) => getLabel(item),
		filter: () => filter,
		debounceMs: (() => debounceMs)()
	})
	const options = $derived(query.current ?? [])

	// `value` porte l'item et non sa valeur soumise: celle-ci s'en dérive par `getValue`,
	// alors que l'inverse demanderait une requête. C'est aussi ce qui rend l'état initial
	// gratuit — pas de `defaultValue` à réconcilier avec la valeur du champ.
	const submittedValue = $derived(value ? getValue(value) : undefined)

	export const popover = usePopover({
		placement: (() => placement)(),
		listenFocus: false,
		listenFocusout: true,
		onShow: () => command.focusTrigger(),
		// Un bouton désactivé n'émet plus ni clic ni focus; le raccourci, lui, écoute la
		// fenêtre et ouvrirait un popover qu'aucun geste ne peut plus atteindre.
		hotKey: (() => (disabled ? undefined : hotKey))()
	})
	export const command = useCommand({
		isEnable: () => popover.isOpen,
		isPending: () => query.loading,
		onSelect: (index) => {
			popover.hide()
			const item = options[index]
			onSelect?.(item, popover)
			if (!item) return
			value = item
		}
	})

	// L'annonce suit la valeur et non le geste: le parent peut l'écrire lui-même par `bind:`
	// — un item créé dans un tiroir — sans passer par la liste.
	//
	// La ligne de base est prise au montage: annoncer la valeur initiale l'écrirait dans
	// l'état du champ, qui cesserait dès lors de consulter la valeur passée à `as()`.
	let announced = untrack(() => submittedValue)
	$effect(() => {
		if (submittedValue === announced) return
		announced = submittedValue
		// L'input caché suffit à soumettre; `set` garde la validation du formulaire à jour.
		field?.set(submittedValue)
		// Un choix n'émet aucun évènement de formulaire: l'input caché est écrit par le code.
		// Sans cette annonce, ce qui surveille le formulaire (une barre de sauvegarde) ne voit
		// pas une valeur que le parent a posée lui-même.
		trigger?.dispatchEvent(new Event('change', { bubbles: true }))
	})

	const isButtonSetNullVisible = $derived(nullable && value)

	// Une clé créée une fois: recréée à chaque calcul, l'attachment se rejouerait.
	const captureTrigger = {
		[createAttachmentKey()]: (node: HTMLButtonElement) => {
			trigger = node
			return () => (trigger = undefined)
		}
	}
	// Ce que porte le déclencheur, qu'il soit le faux champ ou celui du snippet `trigger`.
	const triggerProps = $derived<HTMLButtonAttributes>({
		id: inputId,
		type: 'button',
		disabled,
		...popover.trigger,
		...(isSearchable ? {} : command.trigger),
		...captureTrigger
	})
</script>

{#snippet defaultSnippet(item: Item)}
	<span>{getLabel(item)}</span>
{/snippet}

{#snippet triggerButton()}
	{#if triggerSnippet}
		{@render triggerSnippet({ props: triggerProps, value })}
	{:else}
		<button
			{...triggerProps}
			class={['input w-full', field?.issues()?.length && 'input-error', klass]}
		>
			<!-- Le libellé ne pèse rien dans la largeur intrinsèque: un texte long se tronque au lieu
			     d'élargir le champ et son conteneur. -->
			<div class="grow truncate text-left contain-inline-size">
				{#if !value}
					<span class="opacity-60">{placeholder}</span>
				{:else}
					<!-- item.icon not rerender if not wrapped in #key -->
					{#key value}{@render selected(value)}{/key}
				{/if}
			</div>
			<ChevronsUpDownIcon size={14} opacity={0.7} />
		</button>
	{/if}
{/snippet}

<!-- Rien à soumettre tant qu'aucune valeur n'est choisie: `as('hidden')` refuse une
     valeur vide. -->
{#if field && submittedValue}
	<input {...field.as('hidden', submittedValue)} />
{/if}

<div class="contents">
	{#if !label}
		{@render triggerButton()}
		<Issues {field} />
		{@render hint?.(value)}
	{:else if variant === 'floating'}
		<label class="floating-label">
			<span>{label}</span>
			{@render triggerButton()}
			<Issues {field} />
			{@render hint?.(value)}
		</label>
	{:else}
		<fieldset class="fieldset">
			<label class="label text-wrap" for={inputId}>
				<span>{label}</span>
				{@render labelAppend?.()}
			</label>
			{@render triggerButton()}
			<Issues {field} />
			{@render hint?.(value)}
		</fieldset>
	{/if}

	<div
		{...popover.content}
		class={['my-2 rounded-box border bg-base-100 shadow-xl']}
		style="min-width: anchor-size(width);"
		tabindex="-1"
	>
		{#if isSearchable || isButtonSetNullVisible || append || header}
			<div class="sticky top-0 z-10 flex gap-2 bg-base-100/10 p-1 backdrop-blur-md">
				{#if header}
					{@render header(popover)}
				{:else}
					{#if isSearchable}
						<label class="input grow input-ghost input-sm">
							<SearchIcon opacity={0.6} size={20} />
							<input
								type="search"
								placeholder="Recherche"
								autocomplete="off"
								bind:value={search}
								{...command.trigger}
							/>
						</label>
					{:else}
						<div class="grow"></div>
					{/if}
					{#if isButtonSetNullVisible}
						<button
							class="btn btn-square btn-soft btn-sm"
							type="button"
							onclick={() => {
								value = undefined
								onSelect?.(undefined, popover)
								popover.hide()
							}}
							use:tip={{ content: 'Pas de sélection' }}
						>
							<XIcon />
						</button>
					{/if}
					{@render append?.(popover)}
				{/if}
			</div>
		{/if}

		<ul
			class={[
				'menu max-h-80 w-full flex-nowrap gap-1 p-1',
				(isSearchable || append || header) && 'pt-0'
			]}
		>
			{#if popover.wasOpened}
				{#each options as item, index (getValue(item))}
					{@const isSelected = submittedValue === getValue(item)}
					{@const isFocus = index === command.focusIndex}
					<li {...propsLi}>
						<button
							{...command.item(index)}
							class={[
								isSelected && 'border border-hard',
								isFocus && 'menu-focus',
								'grow scroll-mt-13 scroll-mb-2'
							]}
							type="button"
							tabindex="-1"
							role="option"
						>
							{@render proposal(item, { popover, isSelected, isFocus })}
						</button>
						{@render proposalAppend?.(item, { popover, isSelected, isFocus })}
					</li>
				{/each}
			{/if}
		</ul>

		<Loading {query} />
	</div>
</div>

<style>
	div[popover] {
		border-color: color-mix(in oklab, var(--color-base-content) 20%, #0000);
	}
</style>
