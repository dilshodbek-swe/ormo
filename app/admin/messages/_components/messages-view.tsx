'use client'

import { Check, Inbox, Search, Star } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'

import PageHeader from '@/components/shared/page-header'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { NOW, sampleTickets, slaTone, type Ticket, TOPICS, type Topic, waitingHours } from '../_lib/messages'
import TicketList from './ticket-list'
import TicketThread, { type TicketActions } from './ticket-thread'

const LG_QUERY = '(min-width: 1024px)'
const subscribeLg = (onChange: () => void) => {
	const media = window.matchMedia(LG_QUERY)
	media.addEventListener('change', onChange)
	return () => media.removeEventListener('change', onChange)
}
const useIsLarge = () => useSyncExternalStore(subscribeLg, () => window.matchMedia(LG_QUERY).matches, () => true)

type Box = 'inbox' | 'answered' | 'closed' | 'starred'
const BOXES: { value: Box; label: string; match: (ticket: Ticket) => boolean }[] = [
	{ value: 'inbox', label: 'Kiruvchi', match: ticket => ticket.status === 'new' || ticket.status === 'open' },
	{ value: 'answered', label: 'Javob berilgan', match: ticket => ticket.status === 'answered' },
	{ value: 'closed', label: 'Yopilgan', match: ticket => ticket.status === 'closed' },
	{ value: 'starred', label: 'Belgilangan', match: ticket => ticket.starred },
]

const pad = (value: number) => String(value).padStart(2, '0')
/** Namunaviy soatga mos "hozir" — yangi yozuvlar yozishma oxirida chiqsin */
const nowIso = () => {
	const date = new Date(NOW + 60_000)
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

/** Birinchi javobgacha o'rtacha vaqt (soat) — mijozning ilk xabaridan bizning ilk javobimizgacha */
const firstResponseHours = (tickets: Ticket[]) => {
	const times = tickets.flatMap(ticket => {
		const reply = ticket.thread.find(entry => entry.from === 'admin' && entry.kind !== 'note')
		return reply ? [(new Date(reply.at).getTime() - new Date(ticket.createdAt).getTime()) / 3_600_000] : []
	})
	return times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0
}

/**
 * Murojaatlar (namunaviy rejim): pochta qutisi + yozishma. Yangi murojaat ochilganda "o'qilgan" bo'ladi,
 * email/qo'ng'iroq qaydi — "javob berilgan", E — yopish. Backend ulanganda: /contact formasi `Ticket` yaratadi,
 * email javob esa haqiqiy xat yuboradi (`requireAdmin()` Server Action).
 */
const MessagesView = () => {
	const [tickets, setTickets] = useState(sampleTickets)
	const [box, setBox] = useState<Box>('inbox')
	const [topic, setTopic] = useState<Topic | null>(null)
	const [query, setQuery] = useState('')
	const [selectedId, setSelectedId] = useState<string | null>(null)
	const [sheetOpen, setSheetOpen] = useState(false)
	const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
	const isLarge = useIsLarge()

	useEffect(() => {
		if (!toast) return
		const timer = setTimeout(() => setToast(null), 2600)
		return () => clearTimeout(timer)
	}, [toast])
	const notify = (text: string) => setToast(current => ({ id: (current?.id ?? 0) + 1, text }))

	const update = (id: string, change: (ticket: Ticket) => Ticket) => setTickets(list => list.map(ticket => (ticket.id === id ? change(ticket) : ticket)))

	const q = query.trim().toLowerCase()
	const filtered = tickets.filter(
		ticket =>
			(!topic || ticket.topic === topic) &&
			(!q || `${ticket.id} ${ticket.name} ${ticket.contact} ${ticket.thread.map(entry => entry.text).join(' ')}`.toLowerCase().includes(q))
	)
	const visible = filtered
		.filter(BOXES.find(item => item.value === box)!.match)
		.sort((a, b) => (b.thread.at(-1)?.at ?? '').localeCompare(a.thread.at(-1)?.at ?? ''))
	const selected = tickets.find(ticket => ticket.id === selectedId) ?? null

	const unread = tickets.filter(ticket => ticket.status === 'new').length
	const waiting = tickets.map(waitingHours).filter((hours): hours is number => hours !== null)
	const late = waiting.filter(hours => slaTone(hours) === 'late').length
	const firstResponse = firstResponseHours(tickets)

	const select = (id: string) => {
		setSelectedId(id)
		// Ochilgan yangi murojaat — o'qilgan
		update(id, ticket => (ticket.status === 'new' ? { ...ticket, status: 'open' } : ticket))
		if (!isLarge) setSheetOpen(true)
	}

	const actions: TicketActions = {
		onSend: (id, entry) => {
			update(id, ticket => ({
				...ticket,
				status: entry.kind === 'note' ? (ticket.status === 'new' ? 'open' : ticket.status) : 'answered',
				thread: [...ticket.thread, { ...entry, id: `${id}-${ticket.thread.length}`, from: 'admin', at: nowIso() }],
			}))
			notify(entry.kind === 'note' ? 'Izoh saqlandi' : entry.kind === 'call' ? "Qo'ng'iroq qayd qilindi" : 'Email yuborildi (namunaviy)')
		},
		onClose: id => {
			update(id, ticket => ({ ...ticket, status: 'closed' }))
			notify(`#${id} yopildi`)
			if (box !== 'closed') {
				const index = visible.findIndex(ticket => ticket.id === id)
				const next = visible[index + 1] ?? visible[index - 1]
				setSelectedId(next && next.id !== id ? next.id : null)
				if (!next) setSheetOpen(false)
			}
		},
		onReopen: id => {
			update(id, ticket => ({ ...ticket, status: 'open' }))
			notify(`#${id} qayta ochildi`)
		},
	}

	// J/K — o'tish, E — yopish, R — javob maydoniga
	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement | null
			if (event.metaKey || event.ctrlKey || event.altKey) return
			if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return
			const key = event.key.toLowerCase()
			const index = visible.findIndex(ticket => ticket.id === selectedId)
			if (key === 'j' || key === 'k') {
				event.preventDefault()
				const next = visible[key === 'j' ? Math.min(index + 1, visible.length - 1) : Math.max(index - 1, 0)]
				if (next) select(next.id)
			} else if (key === 'e' && selected && selected.status !== 'closed') {
				event.preventDefault()
				actions.onClose(selected.id)
			} else if (key === 'r' && selected) {
				event.preventDefault()
				document.getElementById('ticket-reply')?.focus()
			}
		}
		window.addEventListener('keydown', onKeyDown)
		return () => window.removeEventListener('keydown', onKeyDown)
	})

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Mijozlar · ${tickets.length} ta murojaat`}
				title={
					unread ? (
						<>
							{unread} ta yangi <span className='text-muted-foreground'>murojaat.</span>
						</>
					) : (
						<>
							Hammasi o&apos;qilgan. <span className='text-muted-foreground'>Zo&apos;r!</span>
						</>
					)
				}
				description="Aloqa sahifasidagi formadan kelgan xabarlar. Email — xat bilan, telefon — qo'ng'iroq qaydi bilan javob bering. J/K, E — yopish, R — javob."
			/>

			<div className='space-y-6'>
				<div className='grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4'>
					<Stat label='Yangi' value={unread} hint="o'qilmagan" dot={unread > 0 ? 'bg-sky-500' : undefined} />
					<Stat label='Javob kutmoqda' value={waiting.length} hint={late ? `${late} tasi 8 soatdan oshgan` : 'kechikish yo‘q'} dot={late ? 'bg-rose-500' : undefined} />
					<Stat label='Birinchi javob' value={firstResponse < 1 ? `${Math.round(firstResponse * 60)} daq` : `${firstResponse.toFixed(1)} soat`} hint="o'rtacha, maqsad — 2 soat" />
					<Stat label='Yopilgan' value={tickets.filter(ticket => ticket.status === 'closed').length} hint={`${tickets.length} tadan`} />
				</div>

				<div className='space-y-3'>
					<div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
						<div className='flex flex-wrap gap-1' role='tablist' aria-label='Qutilar'>
							{BOXES.map(item => {
								const active = box === item.value
								const count = filtered.filter(item.match).length
								return (
									<button
										key={item.value}
										type='button'
										role='tab'
										aria-selected={active}
										onClick={() => setBox(item.value)}
										className={cn(
											'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
											active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
										)}
									>
										{item.value === 'inbox' && <Inbox className='size-3.5' />}
										{item.value === 'starred' && <Star className='size-3.5' />}
										{item.label}
										<span className={cn('rounded-full px-1.5 font-mono text-[10px] tabular-nums', active ? 'bg-background/20' : 'bg-muted')}>{count}</span>
									</button>
								)
							})}
						</div>
						<label className='flex h-9 min-w-0 items-center rounded-md border bg-background focus-within:ring-3 focus-within:ring-ring/30 lg:w-72'>
							<Search className='ml-3 size-4 shrink-0 text-muted-foreground' />
							<input
								value={query}
								onChange={event => setQuery(event.target.value)}
								placeholder='Ism, kontakt, #raqam, matn...'
								aria-label='Murojaatlarni qidirish'
								className='h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground'
							/>
						</label>
					</div>
					<div className='flex flex-wrap gap-1.5'>
						{TOPICS.map(item => {
							const active = topic === item
							return (
								<button
									key={item}
									type='button'
									aria-pressed={active}
									onClick={() => setTopic(active ? null : item)}
									className={cn(
										'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
										active ? 'border-foreground bg-foreground/5 font-medium' : 'border-dashed text-muted-foreground hover:border-solid hover:text-foreground'
									)}
								>
									{item} <span className='font-mono text-[10px] text-muted-foreground'>{tickets.filter(ticket => ticket.topic === item).length}</span>
								</button>
							)
						})}
					</div>
				</div>

				<div className='grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)] lg:items-start'>
					<TicketList tickets={visible} selectedId={selectedId} onSelect={select} onToggleStar={id => update(id, ticket => ({ ...ticket, starred: !ticket.starred }))} />
					{isLarge && (
						<aside className='sticky top-20 h-[calc(100svh-7rem)] overflow-hidden rounded-xl border bg-background'>
							{selected ? (
								<TicketThread ticket={selected} actions={actions} />
							) : (
								<div className='flex h-full flex-col items-center justify-center gap-3 p-8 text-center'>
									<span className='flex size-12 items-center justify-center rounded-2xl border bg-muted/40'>
										<Inbox className='size-5' />
									</span>
									<p className='font-space-grotesk text-lg font-bold'>Murojaatni tanlang</p>
									<p className='max-w-xs text-sm text-muted-foreground'>Chapdagi ro&apos;yxatdan bosing yoki J tugmasini bosing.</p>
								</div>
							)}
						</aside>
					)}
				</div>

				<p className='px-1 font-mono text-[11px] text-muted-foreground'>
					namunaviy rejim — /contact formasi hozircha yubormaydi; javoblar sahifa yangilanguncha saqlanadi
				</p>
			</div>

			{!isLarge && (
				<Sheet open={sheetOpen && Boolean(selected)} onOpenChange={setSheetOpen}>
					<SheetContent className='w-full gap-0 overflow-hidden p-0 data-[side=right]:sm:max-w-lg'>
						<SheetTitle className='sr-only'>Murojaat</SheetTitle>
						{selected && <TicketThread ticket={selected} actions={actions} />}
					</SheetContent>
				</Sheet>
			)}

			{toast && (
				<div
					key={toast.id}
					role='status'
					className='fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xs animate-in items-center gap-2.5 rounded-xl border bg-foreground px-4 py-3 text-sm text-background shadow-2xl fade-in slide-in-from-bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6'
				>
					<span className='flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white'>
						<Check className='size-3' />
					</span>
					<span className='min-w-0 truncate'>{toast.text}</span>
				</div>
			)}
		</>
	)
}

const Stat = ({ label, value, hint, dot }: { label: string; value: string | number; hint: string; dot?: string }) => (
	<div className='min-w-0 bg-background p-4 sm:p-5'>
		<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>{label}</p>
		<p className='mt-2 flex items-center gap-2 font-space-grotesk text-2xl font-bold tracking-tight whitespace-nowrap tabular-nums sm:text-3xl'>
			{value}
			{dot && (
				<span className='relative flex size-2'>
					<span className={cn('absolute inset-0 animate-ping rounded-full opacity-70', dot)} />
					<span className={cn('relative size-2 rounded-full', dot)} />
				</span>
			)}
		</p>
		<p className='mt-1 truncate text-xs text-muted-foreground'>{hint}</p>
	</div>
)

export default MessagesView
