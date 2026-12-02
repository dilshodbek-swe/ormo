'use client'

import { FolderPlus, Plus } from 'lucide-react'
import { useEffect, useOptimistic, useState, useTransition } from 'react'

import PageHeader from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import AdminToast, { useToast } from '../../_components/admin-toast'
import ImportSampleButton from '../../_components/import-sample-button'
import { toImageInput, uploadImages } from '../../_lib/upload-images'
import { createCategory, deleteCategory, reorderCategories, setCategoryVisible, updateCategory } from '../_lib/actions'
import type { AdminCategoriesData } from '../_lib/queries'
import type { AdminCategory, CategoryDraft } from '../_lib/types'
import CategoryBoard, { type CategoryActions } from './category-board'
import CategoryEditor, { type CategoryEditorState, type CategorySaveOutcome } from './category-editor'
import CategoryShare from './category-share'
import DeleteCategoryDialog from './delete-category-dialog'
import StorefrontPreview from './storefront-preview'

/** Server javobini kutmasdan darhol ko'rsatiladigan o'zgarishlar */
type OptimisticChange =
	| { type: 'visible'; id: string; visible: boolean }
	| { type: 'order'; ids: string[] }
	| { type: 'delete'; id: string }

const applyChange = (list: AdminCategory[], change: OptimisticChange) => {
	switch (change.type) {
		case 'visible':
			return list.map(item => (item.id === change.id ? { ...item, visible: change.visible } : item))
		case 'order': {
			const byId = new Map(list.map(item => [item.id, item]))
			return change.ids.flatMap(id => byId.get(id) ?? [])
		}
		case 'delete':
			return list.filter(item => item.id !== change.id)
	}
}

/**
 * Kategoriyalar CRUD: tartib, ko'rinish, yaratish/tahrirlash va o'chirish. Ro'yxat va statistika
 * serverdan keladi; har bir amal — `requireAdmin()` bilan himoyalangan Server Action. Tartib, ko'rinish
 * va o'chirish ro'yxatda darhol aks etadi (optimistic) — xato bo'lsa server holatiga qaytadi.
 */
const CategoriesView = ({ categories: serverCategories, stats, totalProducts, uncategorized }: AdminCategoriesData) => {
	const [categories, applyOptimistic] = useOptimistic(serverCategories, applyChange)
	const [, startTransition] = useTransition()
	const [editor, setEditor] = useState<CategoryEditorState>(null)
	const [deleting, setDeleting] = useState<AdminCategory | null>(null)
	const { toast, notify, dismiss } = useToast()

	// "N" — yangi kategoriya (matn yozilmayotganda, oyna yopiq bo'lsa)
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement | null
			if (event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== 'n') return
			if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return
			if (document.querySelector('[role=dialog]')) return
			event.preventDefault()
			setEditor({ mode: 'create' })
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [])

	const productCount = (id: string) => stats[id]?.total ?? 0
	const visibleCount = categories.filter(category => category.visible).length

	const save = async (draft: CategoryDraft, existing?: AdminCategory): Promise<CategorySaveOutcome> => {
		const uploaded = await uploadImages(draft.image ? [draft.image] : [], 'category')
		if (!uploaded.ok) return { error: uploaded.error, fields: { image: uploaded.error } }

		const input = {
			title: draft.title.trim(),
			slug: draft.slug.trim(),
			description: draft.description.trim(),
			image: uploaded.images[0] ? toImageInput(uploaded.images[0]) : null,
			visible: draft.visible,
		}
		const result = existing ? await updateCategory(existing.id, input) : await createCategory(input)
		if (!result.ok) return { error: result.error, fields: result.fields }

		setEditor(null)
		notify(existing ? `«${input.title}» saqlandi` : `«${input.title}» yaratildi — ro'yxat oxirida`)
	}

	/** Optimistic o'zgarish + Server Action; xato bo'lsa ro'yxat server holatiga qaytadi */
	const mutate = (change: OptimisticChange, action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
		startTransition(async () => {
			applyOptimistic(change)
			const result = await action()
			notify(result.ok ? success : (result.error ?? 'Xatolik yuz berdi'), result.ok ? 'success' : 'error')
		})

	const actions: CategoryActions = {
		onEdit: category => setEditor({ mode: 'edit', category }),
		onToggleVisible: category =>
			mutate(
				{ type: 'visible', id: category.id, visible: !category.visible },
				() => setCategoryVisible(category.id, !category.visible),
				category.visible ? `«${category.title}» do'kondan yashirildi` : `«${category.title}» do'konda ko'rinadi`
			),
		onMove: (from, to) => {
			if (to < 0 || to >= categories.length || from === to) return
			const next = categories.map(category => category.id)
			const [id] = next.splice(from, 1)
			next.splice(to, 0, id)
			const title = categories[from].title
			mutate({ type: 'order', ids: next }, () => reorderCategories(next), `«${title}» ${to + 1}-o'ringa ko'chirildi`)
		},
		onDelete: category => setDeleting(category),
	}

	const confirmDelete = (category: AdminCategory, moveTo?: string) => {
		setDeleting(null)
		const target = categories.find(item => item.id === moveTo)
		const count = productCount(category.id)
		mutate(
			{ type: 'delete', id: category.id },
			() => deleteCategory(category.id, moveTo),
			target && count ? `«${category.title}» o'chirildi · ${count} mahsulot → ${target.title}` : `«${category.title}» o'chirildi`
		)
	}

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Katalog · ${categories.length} ta`}
				title={
					<>
						Kategoriyalar <span className='text-muted-foreground'>· {visibleCount} ko&apos;rinadi</span>
					</>
				}
				description="Tartibni sudrab o'zgartiring — do'kon bosh sahifasi o'ngdagi ko'rinishda darhol yangilanadi."
				action={
					<Button onClick={() => setEditor({ mode: 'create' })} className='h-9'>
						<Plus />
						Yangi kategoriya
						<kbd className='rounded border border-background/30 px-1 font-mono text-[10px] opacity-70'>N</kbd>
					</Button>
				}
			/>

			<div className='grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start'>
				<div className='space-y-3'>
					{categories.length === 0 ? (
						<div className='flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center'>
							<span className='flex size-11 items-center justify-center rounded-xl border bg-background text-muted-foreground'>
								<FolderPlus className='size-5' />
							</span>
							<p className='font-medium'>Kategoriya yo&apos;q</p>
							<Button onClick={() => setEditor({ mode: 'create' })}>Birinchisini yaratish</Button>
							{totalProducts === 0 && <ImportSampleButton />}
						</div>
					) : (
						<CategoryBoard categories={categories} stats={stats} totalProducts={totalProducts} actions={actions} />
					)}
					{uncategorized > 0 && (
						<p className='px-1 font-mono text-[11px] text-muted-foreground'>{uncategorized} ta mahsulot kategoriyasiz</p>
					)}
				</div>

				<aside className='grid gap-4 md:grid-cols-2 md:items-start xl:sticky xl:top-20 xl:grid-cols-1'>
					<StorefrontPreview categories={categories} />
					<CategoryShare categories={categories} stats={stats} totalProducts={totalProducts} />
				</aside>
			</div>

			<CategoryEditor
				state={editor}
				takenSlugs={exceptId => categories.filter(category => category.id !== exceptId).map(category => category.id)}
				productCount={productCount}
				onClose={() => setEditor(null)}
				onSave={save}
			/>
			<DeleteCategoryDialog
				category={deleting}
				categories={categories}
				productCount={productCount}
				onClose={() => setDeleting(null)}
				onConfirm={confirmDelete}
			/>

			<AdminToast toast={toast} onClose={dismiss} />
		</>
	)
}

export default CategoriesView
