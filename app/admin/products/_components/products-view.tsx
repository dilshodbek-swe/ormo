'use client'

import { FolderPlus, PackagePlus, PackageSearch, Plus } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from 'react'

import PageHeader from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import AdminToast, { useToast } from '../../_components/admin-toast'
import ImportSampleButton from '../../_components/import-sample-button'
import { toImageInput, uploadImages } from '../../_lib/upload-images'
import { createProduct, deleteProduct, duplicateProduct, setProductStatus, updateProduct } from '../_lib/actions'
import {
	type AdminProduct,
	type CategoryOption,
	draftToInput,
	type ProductDraft,
	PRODUCT_STATUS,
	type ProductStatus,
} from '../_lib/types'
import DeleteDialog from './delete-dialog'
import ProductEditor, { type EditorState, type SaveOutcome } from './editor/product-editor'
import type { ProductActions } from './product-bits'
import ProductGrid from './product-grid'
import ProductList from './product-list'
import ProductsStats from './products-stats'
import ProductsToolbar, { type CategoryFilter, type SortKey, type StatusFilter, type ViewMode } from './products-toolbar'

/* Ko'rinish tanlovi (kartalar/ro'yxat) — faqat shu brauzer uchun qulaylik; storage yopiq bo'lsa xotirada */
const VIEW_KEY = 'ormo:admin-products-view'
const VIEW_EVENT = 'ormo:admin-products-view'
let viewFallback: ViewMode = 'grid'

const readView = (): ViewMode => {
	try {
		const saved = localStorage.getItem(VIEW_KEY)
		if (saved === 'grid' || saved === 'list') return saved
	} catch {}
	return viewFallback
}

const subscribeView = (onChange: () => void) => {
	window.addEventListener(VIEW_EVENT, onChange)
	window.addEventListener('storage', onChange)
	return () => {
		window.removeEventListener(VIEW_EVENT, onChange)
		window.removeEventListener('storage', onChange)
	}
}

const sorters: Record<SortKey, (a: AdminProduct, b: AdminProduct) => number> = {
	updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
	name: (a, b) => a.name.localeCompare(b.name),
	price: (a, b) => b.price - a.price,
	stock: (a, b) => a.stock - b.stock,
}

/** Server javobini kutmasdan ro'yxatda darhol ko'rsatiladigan o'zgarishlar */
type OptimisticChange = { type: 'status'; id: string; status: ProductStatus } | { type: 'delete'; id: string }

const applyChange = (list: AdminProduct[], change: OptimisticChange) =>
	change.type === 'delete'
		? list.filter(product => product.id !== change.id)
		: list.map(product => (product.id === change.id ? { ...product, status: change.status, updatedAt: new Date().toISOString() } : product))

interface ProductsViewProps {
	products: AdminProduct[]
	categories: CategoryOption[]
}

/**
 * Mahsulotlar CRUD. Ro'yxat serverdan keladi; har bir amal — `requireAdmin()` bilan himoyalangan
 * Server Action (`_lib/actions.ts`), muvaffaqiyatdan keyin sahifa yangi ma'lumot bilan qayta chiziladi.
 * Arxivlash va o'chirish ro'yxatda darhol ko'rinadi (optimistic), xato bo'lsa — qaytariladi.
 */
const ProductsView = ({ products: serverProducts, categories }: ProductsViewProps) => {
	const [products, applyOptimistic] = useOptimistic(serverProducts, applyChange)
	const [, startTransition] = useTransition()
	const [status, setStatus] = useState<StatusFilter>('all')
	const [category, setCategory] = useState<CategoryFilter>('all')
	const [query, setQuery] = useState('')
	const [sort, setSort] = useState<SortKey>('updated')
	const view = useSyncExternalStore(subscribeView, readView, () => 'grid' as ViewMode)
	const [editor, setEditor] = useState<EditorState>(null)
	const [deleting, setDeleting] = useState<AdminProduct | null>(null)
	const { toast, notify, dismiss } = useToast()
	const searchRef = useRef<HTMLInputElement>(null)
	const canCreate = categories.length > 0

	const changeView = (value: ViewMode) => {
		viewFallback = value
		try {
			localStorage.setItem(VIEW_KEY, value)
		} catch {}
		window.dispatchEvent(new Event(VIEW_EVENT))
	}

	const openCreate = () => {
		if (canCreate) setEditor({ mode: 'create' })
	}

	// "/" — qidiruv, "N" — yangi mahsulot (matn yozilmayotganda, panel yopiq bo'lsa)
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement | null
			if (event.metaKey || event.ctrlKey || event.altKey) return
			if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return
			if (document.querySelector('[role=dialog]')) return
			if (event.key === '/') {
				event.preventDefault()
				searchRef.current?.focus()
			} else if (event.key.toLowerCase() === 'n' && canCreate) {
				event.preventDefault()
				setEditor({ mode: 'create' })
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [canCreate])


	const q = query.trim().toLowerCase()
	const searched = products.filter(
		product =>
			(category === 'all' || product.category === category) &&
			(!q || `${product.name} ${product.brand} ${product.sku} ${product.slug}`.toLowerCase().includes(q))
	)
	const statusCounts = {
		all: searched.length,
		...Object.fromEntries((Object.keys(PRODUCT_STATUS) as ProductStatus[]).map(key => [key, searched.filter(product => product.status === key).length])),
	} as Record<StatusFilter, number>
	const visible = searched.filter(product => status === 'all' || product.status === status).sort(sorters[sort])

	const save = async (draft: ProductDraft, existing?: AdminProduct): Promise<SaveOutcome> => {
		const uploaded = await uploadImages(draft.images, 'product')
		if (!uploaded.ok) return { error: uploaded.error, fields: { images: uploaded.error } }

		const input = draftToInput(draft, uploaded.images.map(toImageInput))
		const result = existing ? await updateProduct(existing.id, input) : await createProduct(input)
		if (!result.ok) return { error: result.error, fields: result.fields }

		setEditor(null)
		if (existing) notify(`«${input.name}» saqlandi`)
		else {
			setSort('updated')
			notify(`«${input.name}» qo'shildi · ${categories.find(item => item.id === input.category)?.label ?? ''}`)
		}
	}

	/** Optimistic o'zgarish + Server Action; xato bo'lsa ro'yxat server holatiga qaytadi */
	const mutate = (change: OptimisticChange | null, action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
		startTransition(async () => {
			if (change) applyOptimistic(change)
			const result = await action()
			notify(result.ok ? success : (result.error ?? 'Xatolik yuz berdi'), result.ok ? 'success' : 'error')
		})

	const actions: ProductActions = {
		onEdit: product => setEditor({ mode: 'edit', product }),
		onDuplicate: product => mutate(null, () => duplicateProduct(product.id), 'Nusxa qoralama sifatida yaratildi'),
		onToggleArchive: product => {
			const next: ProductStatus = product.status === 'archived' ? 'draft' : 'archived'
			mutate(
				{ type: 'status', id: product.id, status: next },
				() => setProductStatus(product.id, next),
				next === 'archived' ? `«${product.name}» arxivlandi` : `«${product.name}» qoralamaga qaytarildi`
			)
		},
		onDelete: product => setDeleting(product),
	}

	const confirmDelete = (product: AdminProduct) => {
		setDeleting(null)
		mutate({ type: 'delete', id: product.id }, () => deleteProduct(product.id), `«${product.name}» o'chirildi`)
	}

	const resetFilters = () => {
		setStatus('all')
		setCategory('all')
		setQuery('')
	}

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Katalog · ${products.length} ta`}
				title='Mahsulotlar'
				description="Katalogni boshqaring: qo'shing, tahrirlang, arxivlang. Har bir mahsulotga 10 tagacha rasm."
				action={
					<Button onClick={openCreate} disabled={!canCreate} className='h-9'>
						<Plus />
						Yangi mahsulot
						<kbd className='rounded border border-background/30 px-1 font-mono text-[10px] opacity-70'>N</kbd>
					</Button>
				}
			/>

			<div className='space-y-6'>
				<ProductsStats products={products} />

				<ProductsToolbar
					status={status}
					onStatusChange={setStatus}
					statusCounts={statusCounts}
					categories={categories}
					category={category}
					onCategoryChange={setCategory}
					query={query}
					onQueryChange={setQuery}
					sort={sort}
					onSortChange={setSort}
					view={view}
					onViewChange={changeView}
					searchRef={searchRef}
				/>

				{!canCreate && products.length === 0 ? (
					<EmptyState
						icon={<FolderPlus className='size-5' />}
						title="Katalog bo'sh"
						text="Mahsulot qo'shishdan oldin kamida bitta kategoriya yarating — yoki namunaviy katalogni import qiling."
						action={
							<div className='flex flex-col items-center gap-3'>
								<Button nativeButton={false} render={<Link href='/admin/categories' />}>Kategoriya yaratish</Button>
								<ImportSampleButton />
							</div>
						}
					/>
				) : products.length === 0 ? (
					<EmptyState
						icon={<PackagePlus className='size-5' />}
						title="Katalog bo'sh"
						text="Birinchi mahsulotni qo'shing — u shu yerda paydo bo'ladi."
						action={<Button onClick={openCreate}>Mahsulot qo&apos;shish</Button>}
					/>
				) : visible.length === 0 ? (
					<EmptyState
						icon={<PackageSearch className='size-5' />}
						title='Hech narsa topilmadi'
						text="Filtr yoki qidiruv so'zini o'zgartirib ko'ring."
						action={
							<button type='button' onClick={resetFilters} className='text-sm underline underline-offset-4'>
								Filtrlarni tozalash
							</button>
						}
					/>
				) : view === 'grid' ? (
					<ProductGrid products={visible} actions={actions} />
				) : (
					<ProductList products={visible} actions={actions} />
				)}

				<p className='px-1 font-mono text-[11px] text-muted-foreground'>
					{visible.length} / {products.length} ta
				</p>
			</div>

			<ProductEditor state={editor} categories={categories} onClose={() => setEditor(null)} onSave={save} />
			<DeleteDialog product={deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} />

			<AdminToast toast={toast} onClose={dismiss} />
		</>
	)
}

const EmptyState = ({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action: ReactNode }) => (
	<div className='flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center'>
		<span className='flex size-11 items-center justify-center rounded-xl border bg-background text-muted-foreground'>{icon}</span>
		<div className='space-y-1'>
			<p className='font-medium'>{title}</p>
			<p className='max-w-sm text-sm text-muted-foreground'>{text}</p>
		</div>
		{action}
	</div>
)

export default ProductsView
