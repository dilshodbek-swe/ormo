'use client'

import { Download, MailX, RotateCcw, Search, Trash2 } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'
import {
	ago,
	downloadSubscribersCsv,
	growthSeries,
	NOW,
	SOURCE_META,
	SOURCE_ORDER,
	STATUS_META,
	STATUS_ORDER,
	type Subscriber,
	type SubscriberStatus,
} from '../_lib/newsletter'

interface SubscribersTabProps {
	subscribers: Subscriber[]
	onToggle: (id: string) => void
	onDelete: (id: string) => void
}

const DAY = 86_400_000

/** Obunachilar: o'sish grafigi, manbalar, ro'yxat (holat filtri, qidiruv, CSV) */
const SubscribersTab = ({ subscribers, onToggle, onDelete }: SubscribersTabProps) => {
	const [status, setStatus] = useState<SubscriberStatus | 'all'>('active')
	const [query, setQuery] = useState('')
	const [confirmId, setConfirmId] = useState<string | null>(null)

	const active = subscribers.filter(item => item.status === 'active')
	const thisMonth = subscribers.filter(item => NOW - new Date(item.subscribedAt).getTime() < 30 * DAY).length
	const prevMonth = subscribers.filter(item => {
		const age = NOW - new Date(item.subscribedAt).getTime()
		return age >= 30 * DAY && age < 60 * DAY
	}).length
	const received = subscribers.reduce((sum, item) => sum + item.received, 0)
	const opened = subscribers.reduce((sum, item) => sum + item.opened, 0)
	const unsubscribed = subscribers.filter(item => item.status === 'unsubscribed').length

	const q = query.trim().toLowerCase()
	const searched = subscribers.filter(item => !q || item.email.toLowerCase().includes(q))
	const visible = searched.filter(item => status === 'all' || item.status === status)

	return (
		<div className='space-y-6'>
			<div className='grid gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]'>
				<div className='grid grid-cols-2 gap-px bg-border'>
					<Stat label='Faol' value={active.length} hint={`${subscribers.length} ta jami`} />
					<Stat
						label='30 kunda yangi'
						value={`+${thisMonth}`}
						hint={prevMonth ? `${thisMonth >= prevMonth ? '↑' : '↓'} ${Math.abs(Math.round(((thisMonth - prevMonth) / prevMonth) * 100))}% oldingi oyga` : '—'}
					/>
					<Stat label='Ochish darajasi' value={`${received ? Math.round((opened / received) * 100) : 0}%`} hint='barcha xatlar bo‘yicha' />
					<Stat label='Bekor qilgan' value={`${Math.round((unsubscribed / Math.max(subscribers.length, 1)) * 100)}%`} hint={`${unsubscribed} kishi`} />
				</div>
				<div className='flex flex-col gap-4 bg-background p-5'>
					<GrowthChart subscribers={subscribers} />
					<SourceBar subscribers={active} />
				</div>
			</div>

			<div className='flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between'>
				<div className='flex flex-wrap gap-1' role='tablist' aria-label="Holat bo'yicha">
					{(['all', ...STATUS_ORDER] as const).map(key => {
						const selected = status === key
						return (
							<button
								key={key}
								type='button'
								role='tab'
								aria-selected={selected}
								onClick={() => setStatus(key)}
								className={cn(
									'flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
									selected ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
								)}
							>
								{key !== 'all' && <span className={cn('size-1.5 rounded-full', STATUS_META[key].dot)} />}
								{key === 'all' ? 'Hammasi' : STATUS_META[key].label}
								<span className={cn('rounded-full px-1.5 font-mono text-[10px] tabular-nums', selected ? 'bg-background/20' : 'bg-muted')}>
									{key === 'all' ? searched.length : searched.filter(item => item.status === key).length}
								</span>
							</button>
						)
					})}
				</div>
				<div className='flex gap-2'>
					<label className='flex h-9 min-w-0 flex-1 items-center rounded-md border bg-background focus-within:ring-3 focus-within:ring-ring/30 lg:w-64 lg:flex-none'>
						<Search className='ml-3 size-4 shrink-0 text-muted-foreground' />
						<input
							value={query}
							onChange={event => setQuery(event.target.value)}
							placeholder='Email qidirish...'
							aria-label='Obunachilarni qidirish'
							className='h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none placeholder:text-muted-foreground'
						/>
					</label>
					<Button variant='outline' className='h-9' onClick={() => downloadSubscribersCsv(visible)} disabled={!visible.length}>
						<Download />
						CSV
						<span className='font-mono text-xs text-muted-foreground'>{visible.length}</span>
					</Button>
				</div>
			</div>

			{visible.length === 0 ? (
				<p className='rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground'>Hech kim topilmadi</p>
			) : (
				<div className='overflow-hidden rounded-xl border bg-background'>
					<div className='hidden grid-cols-[minmax(0,1.6fr)_9rem_8rem_8rem_5.5rem] gap-4 border-b bg-muted/40 px-4 py-2.5 font-mono text-[10px] tracking-widest text-muted-foreground uppercase md:grid'>
						<span>Email</span>
						<span>Manba</span>
						<span>Ochish</span>
						<span>Qo&apos;shilgan</span>
						<span />
					</div>
					<ul className='max-h-[34rem] divide-y overflow-y-auto'>
						{visible.map(item => {
							const rate = item.received ? item.opened / item.received : null
							return (
								<li key={item.id} className='group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 md:grid-cols-[minmax(0,1.6fr)_9rem_8rem_8rem_5.5rem]'>
									<span className='flex min-w-0 items-center gap-2.5'>
										<span className={cn('size-1.5 shrink-0 rounded-full', STATUS_META[item.status].dot)} title={STATUS_META[item.status].label} />
										<span className={cn('truncate font-mono text-sm', item.status !== 'active' && 'text-muted-foreground line-through decoration-muted-foreground/40')}>{item.email}</span>
									</span>
									<span className='hidden items-center gap-1.5 text-xs text-muted-foreground md:flex'>
										<span className={cn('size-2 rounded-[2px]', SOURCE_META[item.source].tone)} />
										{SOURCE_META[item.source].label}
									</span>
									<span className='hidden items-center gap-2 md:flex'>
										{rate === null ? (
											<span className='text-xs text-muted-foreground'>hali xat yo&apos;q</span>
										) : (
											<>
												<span className='flex gap-px' aria-hidden>
													{Array.from({ length: item.received }, (_, index) => (
														<span key={index} className={cn('h-3 w-1.5 rounded-[1px]', index < item.opened ? 'bg-foreground/70' : 'bg-border')} />
													))}
												</span>
												<span className='font-mono text-[11px] text-muted-foreground'>
													{item.opened}/{item.received}
												</span>
											</>
										)}
									</span>
									<span className='hidden text-xs text-muted-foreground md:block' title={formatDate(item.subscribedAt, { time: true })}>
										{ago(item.subscribedAt)}
									</span>
									<span className='flex justify-end gap-0.5'>
										{confirmId === item.id ? (
											<>
												<button type='button' onClick={() => setConfirmId(null)} className='rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted'>
													Yo&apos;q
												</button>
												<button
													type='button'
													onClick={() => {
														onDelete(item.id)
														setConfirmId(null)
													}}
													className='rounded-md bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20'
												>
													O&apos;chir
												</button>
											</>
										) : (
											<>
												{item.status !== 'bounced' && (
													<IconButton label={item.status === 'active' ? 'Obunani bekor qilish' : 'Qayta obuna qilish'} onClick={() => onToggle(item.id)}>
														{item.status === 'active' ? <MailX /> : <RotateCcw />}
													</IconButton>
												)}
												<IconButton label="Butunlay o'chirish" onClick={() => setConfirmId(item.id)} danger>
													<Trash2 />
												</IconButton>
											</>
										)}
									</span>
								</li>
							)
						})}
					</ul>
				</div>
			)}
		</div>
	)
}

/** Faol obunachilar soni (yig'ma maydon) — bitta seriya; hover'da kun, jami va o'sha kungi yangilar */
const GrowthChart = ({ subscribers }: { subscribers: Subscriber[] }) => {
	const gradientId = useId()
	const [active, setActive] = useState<number | null>(null)
	const data = growthSeries(subscribers)
	const max = Math.max(...data.map(point => point.total), 1)
	const last = data.length - 1
	const x = (index: number) => (index / last) * 100
	const y = (value: number) => 100 - (value / max) * 92
	const line = data.map((point, index) => `${index ? 'L' : 'M'}${x(index)},${y(point.total)}`).join(' ')
	const point = active !== null ? data[active] : data[last]

	return (
		<div>
			<div className='flex items-baseline justify-between gap-3'>
				<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>Faol obunachilar · 90 kun</p>
				<p className='text-right text-xs'>
					<span className='font-mono font-semibold tabular-nums'>{point.total}</span>
					<span className='text-muted-foreground'>
						{' '}
						· {formatDate(point.date, { year: false })}
						{point.added > 0 && <span className='text-emerald-600 dark:text-emerald-400'> +{point.added}</span>}
					</span>
				</p>
			</div>
			<div
				className='relative mt-3 h-32 touch-none'
				onPointerMove={event => {
					const rect = event.currentTarget.getBoundingClientRect()
					setActive(Math.max(0, Math.min(last, Math.round(((event.clientX - rect.left) / rect.width) * last))))
				}}
				onPointerLeave={() => setActive(null)}
				role='img'
				aria-label={`Faol obunachilar: ${data[last].total}`}
			>
				<svg viewBox='0 0 100 100' preserveAspectRatio='none' className='absolute inset-0 size-full overflow-visible' aria-hidden>
					<defs>
						<linearGradient id={gradientId} x1='0' x2='0' y1='0' y2='1'>
							<stop offset='0%' stopColor='currentColor' stopOpacity='0.2' />
							<stop offset='100%' stopColor='currentColor' stopOpacity='0' />
						</linearGradient>
					</defs>
					<path d={`${line} L100,100 L0,100 Z`} fill={`url(#${gradientId})`} className='text-foreground' />
					<path d={line} fill='none' stroke='currentColor' strokeWidth='2' vectorEffect='non-scaling-stroke' strokeLinejoin='round' className='text-foreground' />
				</svg>
				{active !== null && (
					<>
						<span aria-hidden className='pointer-events-none absolute inset-y-0 w-px bg-foreground/25' style={{ left: `${x(active)}%` }} />
						<span
							aria-hidden
							className='pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground'
							style={{ left: `${x(active)}%`, top: `${y(data[active].total)}%` }}
						/>
					</>
				)}
			</div>
		</div>
	)
}

/** Manbalar: qaysi formadan kelgan — qatlamli chiziq + nomli legend */
const SourceBar = ({ subscribers }: { subscribers: Subscriber[] }) => {
	const total = Math.max(subscribers.length, 1)
	return (
		<div className='space-y-2'>
			<div className='flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted'>
				{SOURCE_ORDER.map(source => {
					const count = subscribers.filter(item => item.source === source).length
					return count ? <span key={source} className={SOURCE_META[source].tone} style={{ flexGrow: count / total }} /> : null
				})}
			</div>
			<div className='flex flex-wrap gap-x-4 gap-y-1 text-xs'>
				{SOURCE_ORDER.map(source => {
					const count = subscribers.filter(item => item.source === source).length
					return (
						<span key={source} className='flex items-center gap-1.5'>
							<span className={cn('size-2 rounded-[2px]', SOURCE_META[source].tone)} />
							{SOURCE_META[source].label}
							<span className='font-mono text-muted-foreground'>{Math.round((count / total) * 100)}%</span>
						</span>
					)
				})}
			</div>
		</div>
	)
}

const Stat = ({ label, value, hint }: { label: string; value: string | number; hint: string }) => (
	<div className='min-w-0 bg-background p-4'>
		<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>{label}</p>
		<p className='mt-1.5 font-space-grotesk text-2xl font-bold tracking-tight tabular-nums'>{value}</p>
		<p className='truncate text-xs text-muted-foreground'>{hint}</p>
	</div>
)

const IconButton = ({ label, onClick, danger = false, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) => (
	<button
		type='button'
		aria-label={label}
		title={label}
		onClick={onClick}
		className={cn(
			'flex size-7 items-center justify-center rounded-md text-muted-foreground opacity-60 transition-all group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100 [&_svg]:size-3.5',
			danger ? 'hover:text-destructive' : 'hover:text-foreground'
		)}
	>
		{children}
	</button>
)

export default SubscribersTab
