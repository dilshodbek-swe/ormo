'use client'

import Image from 'next/image'
import { type ReactNode, useState } from 'react'

import { cn, formatPrice } from '@/lib/utils'
import { CATEGORY_LABELS, CATEGORY_TONES, type categoryShare, type cityShare, type funnel, type topProducts, WEEKDAYS_SHORT } from '../_lib/analytics'

const compact = (value: number) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)} mln` : formatPrice(value))

export const Panel = ({ title, hint, children, className }: { title: string; hint?: string; children: ReactNode; className?: string }) => (
	<section className={cn('flex min-w-0 flex-col rounded-xl border bg-background', className)}>
		<div className='flex items-baseline justify-between gap-3 border-b px-5 py-3.5'>
			<h2 className='font-medium'>{title}</h2>
			{hint && <p className='truncate text-xs text-muted-foreground'>{hint}</p>}
		</div>
		<div className='flex-1 p-5'>{children}</div>
	</section>
)

/** Eng ko'p tushum keltirgan mahsulotlar — o'rin, rasm, chiziq va qiymat */
export const TopProducts = ({ items }: { items: ReturnType<typeof topProducts> }) => {
	const max = Math.max(...items.map(item => item.revenue), 1)
	if (!items.length) return <Empty />
	return (
		<ol className='space-y-3'>
			{items.map((item, index) => (
				<li key={item.id} className='grid grid-cols-[1.25rem_2.5rem_minmax(0,1fr)] items-center gap-3'>
					<span className='font-mono text-xs text-muted-foreground'>{index + 1}</span>
					<span className='relative size-10 overflow-hidden rounded-md border bg-white'>
						<Image src={item.image} alt='' fill sizes='40px' className='object-contain p-1 mix-blend-multiply' />
					</span>
					<span className='min-w-0 space-y-1'>
						<span className='flex items-baseline justify-between gap-2 text-sm'>
							<span className='truncate'>{item.name}</span>
							<span className='shrink-0 font-mono text-xs tabular-nums'>{compact(item.revenue)}</span>
						</span>
						<span className='flex items-center gap-2'>
							<span className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
								<span className='block h-full rounded-full bg-foreground/70 transition-[width] duration-700' style={{ width: `${(item.revenue / max) * 100}%` }} />
							</span>
							<span className='w-10 text-right font-mono text-[10px] text-muted-foreground'>{item.units} dona</span>
						</span>
					</span>
				</li>
			))}
		</ol>
	)
}

/** Kategoriyalar ulushi: bitta qatlamli chiziq (2px oraliq) + har biriga nom va qiymat */
export const CategoryShare = ({ items }: { items: ReturnType<typeof categoryShare> }) => (
	<div className='space-y-5'>
		<div className='flex h-4 gap-0.5 overflow-hidden rounded-md bg-muted'>
			{items.map(item =>
				item.share > 0 ? (
					<span
						key={item.category}
						title={`${CATEGORY_LABELS[item.category]}: ${Math.round(item.share * 100)}%`}
						className={cn('h-full transition-[flex-grow] duration-700', CATEGORY_TONES[item.category])}
						style={{ flexGrow: item.share }}
					/>
				) : null
			)}
		</div>
		<ul className='space-y-2.5'>
			{items.map(item => (
				<li key={item.category} className='flex items-center gap-2.5 text-sm'>
					<span className={cn('size-2.5 shrink-0 rounded-[3px]', CATEGORY_TONES[item.category])} />
					<span className='flex-1'>{CATEGORY_LABELS[item.category]}</span>
					<span className='font-mono text-xs text-muted-foreground tabular-nums'>{compact(item.revenue)}</span>
					<span className='w-10 text-right font-mono text-xs font-medium tabular-nums'>{Math.round(item.share * 100)}%</span>
				</li>
			))}
		</ul>
	</div>
)

/** Shaharlar — o'q-chiziqli ro'yxat */
export const Cities = ({ items }: { items: ReturnType<typeof cityShare> }) => {
	const max = Math.max(...items.map(item => item.revenue), 1)
	if (!items.length) return <Empty />
	return (
		<ul className='space-y-2.5'>
			{items.map(item => (
				<li key={item.city} className='space-y-1'>
					<div className='flex items-baseline justify-between text-sm'>
						<span>{item.city}</span>
						<span className='font-mono text-xs text-muted-foreground tabular-nums'>
							{item.orders} ta · {compact(item.revenue)}
						</span>
					</div>
					<div className='h-1.5 overflow-hidden rounded-full bg-muted'>
						<div className='h-full rounded-full bg-foreground/70 transition-[width] duration-700' style={{ width: `${(item.revenue / max) * 100}%` }} />
					</div>
				</li>
			))}
		</ul>
	)
}

const SLOTS = ['00', '03', '06', '09', '12', '15', '18', '21']

/** Hafta kuni × soat issiqlik xaritasi — bitta rang, och→to'q; hover'da aniq son */
export const Heatmap = ({ grid }: { grid: number[][] }) => {
	const [hover, setHover] = useState<{ day: number; slot: number } | null>(null)
	const max = Math.max(...grid.flat(), 1)
	const peak = grid.flatMap((row, day) => row.map((count, slot) => ({ day, slot, count }))).sort((a, b) => b.count - a.count)[0]

	return (
		<div className='space-y-3'>
			<div className='grid grid-cols-[1.75rem_repeat(8,minmax(0,1fr))] gap-1'>
				<span />
				{SLOTS.map(slot => (
					<span key={slot} className='text-center font-mono text-[9px] text-muted-foreground'>
						{slot}
					</span>
				))}
				{grid.map((row, day) => (
					<div key={day} className='contents'>
						<span className='flex items-center font-mono text-[10px] text-muted-foreground'>{WEEKDAYS_SHORT[day]}</span>
						{row.map((count, slot) => (
							<span
								key={slot}
								onPointerEnter={() => setHover({ day, slot })}
								onPointerLeave={() => setHover(null)}
								title={`${WEEKDAYS_SHORT[day]} ${SLOTS[slot]}:00–${String((slot + 1) * 3).padStart(2, '0')}:00 — ${count} ta`}
								className={cn('h-7 rounded-[4px] transition-transform', hover?.day === day && hover.slot === slot && 'scale-110 ring-1 ring-foreground')}
								style={{ background: count ? `color-mix(in oklab, var(--color-foreground) ${15 + (count / max) * 75}%, transparent)` : 'var(--color-muted)' }}
							/>
						))}
					</div>
				))}
			</div>
			<p className='text-xs text-muted-foreground'>
				{hover
					? `${WEEKDAYS_SHORT[hover.day]}, ${SLOTS[hover.slot]}:00–${String((hover.slot + 1) * 3).padStart(2, '0')}:00 — ${grid[hover.day][hover.slot]} ta buyurtma`
					: peak?.count
						? `Eng qizg'in: ${WEEKDAYS_SHORT[peak.day]}, ${SLOTS[peak.slot]}:00 dan keyin — ${peak.count} ta`
						: "Bu davrda buyurtma yo'q"}
			</p>
		</div>
	)
}

/** Konversiya voronkasi: har bosqich — oldingisiga nisbatan foiz; namunaviy bosqichlar shtrixli */
export const Funnel = ({ steps }: { steps: ReturnType<typeof funnel> }) => {
	const top = Math.max(steps[0]?.value ?? 1, 1)
	return (
		<ol className='space-y-2'>
			{steps.map((step, index) => {
				const fromPrev = index ? (steps[index - 1].value ? step.value / steps[index - 1].value : 0) : 1
				return (
					<li key={step.label} className='grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm'>
						<span className='truncate text-muted-foreground'>{step.label}</span>
						<span className='h-7 overflow-hidden rounded-md bg-muted/60'>
							<span
								className={cn(
									'flex h-full items-center rounded-md px-2 font-mono text-[11px] font-medium transition-[width] duration-700',
									step.sample ? 'bg-[repeating-linear-gradient(-45deg,color-mix(in_oklab,var(--color-foreground)_22%,transparent)_0_5px,color-mix(in_oklab,var(--color-foreground)_12%,transparent)_5px_10px)]' : 'bg-foreground text-background'
								)}
								style={{ width: `${Math.max((step.value / top) * 100, 6)}%` }}
							>
								{step.value.toLocaleString('ru-RU')}
							</span>
						</span>
						<span className='text-right font-mono text-xs tabular-nums'>{index ? `${(fromPrev * 100).toFixed(0)}%` : '—'}</span>
					</li>
				)
			})}
			<li className='flex items-center gap-2 pt-2 text-[11px] text-muted-foreground'>
				<span className='h-2.5 w-4 rounded-[2px] bg-[repeating-linear-gradient(-45deg,color-mix(in_oklab,var(--color-foreground)_22%,transparent)_0_3px,transparent_3px_6px)]' />
				namunaviy (tashriflar hali yig&apos;ilmaydi)
				<span className='ml-2 h-2.5 w-4 rounded-[2px] bg-foreground' />
				buyurtmalar soni
			</li>
		</ol>
	)
}

const Empty = () => <p className='py-6 text-center text-sm text-muted-foreground'>Bu davrda ma&apos;lumot yo&apos;q</p>
