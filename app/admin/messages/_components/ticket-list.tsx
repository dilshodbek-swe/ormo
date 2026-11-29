'use client'

import { Inbox, Mail, Phone, Star } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'
import { ago, isEmail, slaTone, STATUS_META, type Ticket, waitingHours } from '../_lib/messages'

export const SLA_CLASS = {
	good: 'text-emerald-700 bg-emerald-500/10 border-emerald-500/30 dark:text-emerald-400',
	warn: 'text-amber-700 bg-amber-500/10 border-amber-500/30 dark:text-amber-400',
	late: 'text-rose-700 bg-rose-500/10 border-rose-500/30 dark:text-rose-400',
}

/** Kutish vaqti belgisi: soat (javob qancha kutilmoqda) — 2/8 soat chegaralari */
export const SlaBadge = ({ ticket }: { ticket: Ticket }) => {
	const hours = waitingHours(ticket)
	if (hours === null) return null
	const tone = slaTone(hours)
	return (
		<span className={cn('inline-flex shrink-0 items-center rounded-full border px-1.5 font-mono text-[10px] tabular-nums', SLA_CLASS[tone])} title='Javob kutmoqda'>
			{hours < 1 ? `${Math.max(1, Math.round(hours * 60))} daq` : `${Math.round(hours)} soat`}
		</span>
	)
}

interface TicketListProps {
	tickets: Ticket[]
	selectedId: string | null
	onSelect: (id: string) => void
	onToggleStar: (id: string) => void
}

/** Pochta ro'yxati: yangilari qalin, yulduzcha, kanal belgisi, mavzu va kutish vaqti */
const TicketList = ({ tickets, selectedId, onSelect, onToggleStar }: TicketListProps) => {
	const listRef = useRef<HTMLUListElement>(null)

	useEffect(() => {
		listRef.current?.querySelector(`[data-id="${selectedId}"]`)?.scrollIntoView({ block: 'nearest' })
	}, [selectedId])

	if (tickets.length === 0) {
		return (
			<div className='flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center'>
				<Inbox className='size-5 text-muted-foreground' />
				<p className='text-sm font-medium'>Bu yerda murojaat yo&apos;q</p>
			</div>
		)
	}

	return (
		<ul ref={listRef} className='divide-y overflow-hidden rounded-xl border bg-background'>
			{tickets.map(ticket => {
				const selected = ticket.id === selectedId
				const last = ticket.thread.filter(entry => entry.kind !== 'note').at(-1) ?? ticket.thread[0]
				const unread = ticket.status === 'new'
				const Channel = isEmail(ticket.contact) ? Mail : Phone
				return (
					<li key={ticket.id} data-id={ticket.id} className='relative'>
						<button
							type='button'
							onClick={() => onSelect(ticket.id)}
							aria-current={selected}
							className={cn('flex w-full gap-3 px-4 py-3.5 pr-10 text-left transition-colors hover:bg-muted/40', selected && 'bg-muted/70')}
						>
							<span aria-hidden className={cn('absolute inset-y-2 left-0 w-0.5 rounded-r-full', STATUS_META[ticket.status].dot, !unread && !selected && 'opacity-40')} />
							<span className='mt-1.5 flex size-2 shrink-0 items-center justify-center'>
								{unread && <span className='size-2 rounded-full bg-sky-500' />}
							</span>
							<span className='min-w-0 flex-1 space-y-1'>
								<span className='flex items-center gap-2'>
									<span className={cn('truncate text-sm', unread ? 'font-semibold' : 'font-medium')}>{ticket.name}</span>
									<Channel className='size-3 shrink-0 text-muted-foreground' aria-label={isEmail(ticket.contact) ? 'Email' : 'Telefon'} />
									<span className='ml-auto shrink-0 text-[11px] text-muted-foreground'>{ago(last.at)}</span>
								</span>
								<span className={cn('line-clamp-2 text-xs', unread ? 'text-foreground' : 'text-muted-foreground')}>
									{last.from === 'admin' && <span className='text-muted-foreground'>Siz: </span>}
									{last.text}
								</span>
								<span className='flex flex-wrap items-center gap-1.5'>
									<span className='font-mono text-[10px] text-muted-foreground'>#{ticket.id}</span>
									<span className='rounded-md border px-1.5 text-[10px] text-muted-foreground'>{ticket.topic}</span>
									<SlaBadge ticket={ticket} />
								</span>
							</span>
						</button>
						<button
							type='button'
							onClick={() => onToggleStar(ticket.id)}
							aria-label={ticket.starred ? 'Belgini olib tashlash' : 'Belgilash'}
							aria-pressed={ticket.starred}
							className='absolute top-3 right-2.5 flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
						>
							<Star className={cn('size-3.5', ticket.starred && 'fill-amber-400 text-amber-400')} />
						</button>
					</li>
				)
			})}
		</ul>
	)
}

export default TicketList
