'use client'

import { Plus, Search, TicketPercent } from 'lucide-react'
import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'

import PageHeader from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import AdminToast, { useToast } from '../../_components/admin-toast'
import type { CategoryOption } from '../../products/_lib/types'
import { createCoupon, deleteCoupon, duplicateCoupon, setCouponPaused, updateCoupon } from '../_lib/actions'
import {
	type Coupon,
	type CouponDraft,
	couponDraftToInput,
	type CouponStatus,
	getStatus,
	STATUS_META,
	STATUS_ORDER,
	todayKey,
} from '../_lib/types'
import CouponEditor, { type CouponEditorState, type CouponSaveOutcome } from './coupon-editor'
import CouponTicket, { type CouponActions } from './coupon-ticket'
import CouponsStats from './coupons-stats'
import DeleteCouponDialog from './delete-coupon-dialog'

/** Server javobini kutmasdan darhol ko'rsatiladigan o'zgarishlar */
type OptimisticChange = { type: 'paused'; id: string; paused: boolean } | { type: 'delete'; id: string }

const applyChange = (list: Coupon[], change: OptimisticChange) =>
	change.type === 'delete'
		? list.filter(coupon => coupon.id !== change.id)
		: list.map(coupon => (coupon.id === change.id ? { ...coupon, paused: change.paused } : coupon))

interface CouponsViewProps {
	coupons: Coupon[]
	categories: CategoryOption[]
}

/**
 * Kuponlar CRUD. Ro'yxat serverdan keladi; har bir amal — `requireAdmin()` bilan himoyalangan
 * Server Action (`_lib/actions.ts`). Holat (faol/rejalashtirilgan/tugagan...) sanalardan va limitdan
 * avtomatik hisoblanadi. To'xtatish va o'chirish darhol ko'rinadi (optimistic), xato bo'lsa qaytariladi.
 */
const CouponsView = ({ coupons: serverCoupons, categories }: CouponsViewProps) => {
	const [coupons, applyOptimistic] = useOptimistic(serverCoupons, applyChange)
	const [, startTransition] = useTransition()
	const [status, setStatus] = useState<CouponStatus | 'all'>('all')
	const [query, setQuery] = useState('')
	const [editor, setEditor] = useState<CouponEditorState>(null)
	const [deleting, setDeleting] = useState<Coupon | null>(null)
	const { toast, notify, dismiss } = useToast()
	const searchRef = useRef<HTMLInputElement>(null)
	const today = todayKey()

	// "/" — qidiruv, "N" — yangi kupon
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement | null
			if (event.metaKey || event.ctrlKey || event.altKey) return
			if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return
			if (document.querySelector('[role=dialog]')) return
			if (event.key === '/') {
				event.preventDefault()
				searchRef.current?.focus()
			} else if (event.key.toLowerCase() === 'n') {
				event.preventDefault()
				setEditor({ mode: 'create' })
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	}, [])

	const statuses = Object.fromEntries(coupons.map(coupon => [coupon.id, getStatus(coupon, today)])) as Record<string, CouponStatus>
	const q = query.trim().toLowerCase()
	const searched = coupons.filter(coupon => !q || `${coupon.code} ${coupon.description}`.toLowerCase().includes(q))
	const counts = Object.fromEntries(STATUS_ORDER.map(key => [key, searched.filter(coupon => statuses[coupon.id] === key).length])) as Record<CouponStatus, number>
	// Holat tartibida (faollar tepada), ichida — yangi boshlanganlari oldin
	const visible = searched
		.filter(coupon => status === 'all' || statuses[coupon.id] === status)
		.sort(
			(a, b) =>
				STATUS_ORDER.indexOf(statuses[a.id]) - STATUS_ORDER.indexOf(statuses[b.id]) || b.startsAt.localeCompare(a.startsAt)
		)

	const save = async (draft: CouponDraft, existing?: Coupon): Promise<CouponSaveOutcome> => {
		const input = couponDraftToInput(draft)
		const result = existing ? await updateCoupon(existing.id, input) : await createCoupon(input)
		if (!result.ok) return { error: result.error, fields: result.fields }
		setEditor(null)
		notify(existing ? `${input.code} saqlandi` : `${input.code} yaratildi`)
	}

	/** Optimistic o'zgarish + Server Action; xato bo'lsa ro'yxat server holatiga qaytadi */
	const mutate = (change: OptimisticChange | null, action: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
		startTransition(async () => {
			if (change) applyOptimistic(change)
			const result = await action()
			notify(result.ok ? success : (result.error ?? 'Xatolik yuz berdi'), result.ok ? 'success' : 'error')
		})

	const togglePause = (coupon: Coupon) =>
		mutate(
			{ type: 'paused', id: coupon.id, paused: !coupon.paused },
			() => setCouponPaused(coupon.id, !coupon.paused),
			coupon.paused ? `${coupon.code} yana ishlaydi` : `${coupon.code} to'xtatildi`
		)

	const actions: CouponActions = {
		onEdit: coupon => setEditor({ mode: 'edit', coupon }),
		onDuplicate: coupon =>
			startTransition(async () => {
				const result = await duplicateCoupon(coupon.id)
				notify(result.ok ? `${result.data.code} — to'xtatilgan nusxa yaratildi` : result.error, result.ok ? 'success' : 'error')
			}),
		onTogglePause: togglePause,
		onDelete: coupon => setDeleting(coupon),
	}

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Savdo · ${coupons.length} ta`}
				title={
					<>
						Kuponlar <span className='text-muted-foreground'>· {counts.active ?? 0} faol</span>
					</>
				}
				description='Promo-kodlar: foiz yoki summa, minimal buyurtma, limit va muddat. Holat sanalardan avtomatik hisoblanadi.'
				action={
					<Button onClick={() => setEditor({ mode: 'create' })} className='h-9'>
						<Plus />
						Yangi kupon
						<kbd className='rounded border border-background/30 px-1 font-mono text-[10px] opacity-70'>N</kbd>
					</Button>
				}
			/>

			<div className='space-y-6'>
				<CouponsStats coupons={coupons} statuses={statuses} />

				<div className='flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between'>
					<div className='flex flex-wrap gap-1' role='tablist' aria-label="Holat bo'yicha">
						{(['all', ...STATUS_ORDER] as const).map(key => {
							const active = status === key
							return (
								<button
									key={key}
									type='button'
									role='tab'
									aria-selected={active}
									onClick={() => setStatus(key)}
									className={cn(
										'flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
										active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
									)}
								>
									{key !== 'all' && <span className={cn('size-1.5 rounded-full', STATUS_META[key].dot)} />}
									{key === 'all' ? 'Hammasi' : STATUS_META[key].label}
									<span className={cn('rounded-full px-1.5 font-mono text-[10px] tabular-nums', active ? 'bg-background/20' : 'bg-muted')}>
										{key === 'all' ? searched.length : counts[key]}
									</span>
								</button>
							)
						})}
					</div>
					<label className='relative flex h-9 min-w-0 items-center rounded-md border bg-background focus-within:ring-3 focus-within:ring-ring/30 xl:w-64'>
						<Search className='ml-3 size-4 shrink-0 text-muted-foreground' />
						<input
							ref={searchRef}
							value={query}
							onChange={event => setQuery(event.target.value)}
							onKeyDown={event => {
								if (event.key === 'Escape') {
									setQuery('')
									event.currentTarget.blur()
								}
							}}
							placeholder='Kod yoki izoh...'
							aria-label='Kuponlarni qidirish'
							className='h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground'
						/>
						<kbd className='mr-2.5 rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground'>/</kbd>
					</label>
				</div>

				{visible.length === 0 ? (
					<div className='flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center'>
						<span className='flex size-11 items-center justify-center rounded-xl border bg-background text-muted-foreground'>
							<TicketPercent className='size-5' />
						</span>
						<p className='font-medium'>{coupons.length ? 'Hech narsa topilmadi' : "Hali kupon yo'q"}</p>
						<Button variant='outline' onClick={() => (coupons.length ? (setStatus('all'), setQuery('')) : setEditor({ mode: 'create' }))}>
							{coupons.length ? 'Filtrlarni tozalash' : 'Birinchi kuponni yaratish'}
						</Button>
					</div>
				) : (
					<ul className='grid grid-cols-1 gap-4 xl:grid-cols-2'>
						{visible.map((coupon, index) => (
							<li key={coupon.id} className='min-w-0 animate-in fade-in slide-in-from-bottom-1 fill-mode-backwards' style={{ animationDelay: `${index * 30}ms` }}>
								<CouponTicket coupon={coupon} status={statuses[coupon.id]} today={today} actions={actions} categoryOptions={categories} />
							</li>
						))}
					</ul>
				)}

				<p className='px-1 font-mono text-[11px] text-muted-foreground'>
					{visible.length} / {coupons.length} ta · savat hozircha faqat ORMO10 va KADR5 ni qabul qiladi — buyurtmalar backend&apos;i ulanganda shu kuponlar ishlaydi
				</p>
			</div>

			<CouponEditor
				state={editor}
				categories={categories}
				takenCodes={exceptId => coupons.filter(coupon => coupon.id !== exceptId).map(coupon => coupon.code)}
				onClose={() => setEditor(null)}
				onSave={save}
			/>
			<DeleteCouponDialog
				coupon={deleting}
				onClose={() => setDeleting(null)}
				onConfirm={coupon => {
					setDeleting(null)
					mutate({ type: 'delete', id: coupon.id }, () => deleteCoupon(coupon.id), `${coupon.code} o'chirildi`)
				}}
				onPause={coupon => {
					togglePause(coupon)
					setDeleting(null)
				}}
			/>

			<AdminToast toast={toast} onClose={dismiss} />
		</>
	)
}

export default CouponsView
