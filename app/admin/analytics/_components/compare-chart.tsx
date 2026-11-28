'use client'

import { useId, useState } from 'react'

import { formatDate, formatPrice } from '@/lib/utils'

interface ComparePoint {
	key: string
	previousKey: string
	current: number
	previous: number
	orders: number
}

const compact = (value: number) => (value >= 1_000_000 ? `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)} mln` : value ? `${Math.round(value / 1000)}K` : '0')

const niceMax = (value: number) => {
	if (value <= 0) return 1
	const power = 10 ** Math.floor(Math.log10(value))
	return ([1, 2, 2.5, 5, 10].find(step => step * power >= value) ?? 10) * power
}

/**
 * Kunlik tushum: joriy davr (to'q chiziq + maydon) va oldingi davr (shtrix chiziq) — bitta o'q.
 * 2 seriya: legend doim bor + oxirida to'g'ridan-to'g'ri yorliqlar; hover — ikkala qiymat.
 */
const CompareChart = ({ data }: { data: ComparePoint[] }) => {
	const gradientId = useId()
	const [active, setActive] = useState<number | null>(null)
	const max = niceMax(Math.max(...data.flatMap(point => [point.current, point.previous])))
	const last = data.length - 1
	const x = (index: number) => (last ? (index / last) * 100 : 50)
	const y = (value: number) => 100 - (value / max) * 100
	const path = (pick: (point: ComparePoint) => number) => data.map((point, index) => `${index ? 'L' : 'M'}${x(index)},${y(pick(point))}`).join(' ')
	const current = path(point => point.current)
	const previous = path(point => point.previous)
	const point = active !== null ? data[active] : null
	const totalNow = data.reduce((sum, item) => sum + item.current, 0)
	const totalBefore = data.reduce((sum, item) => sum + item.previous, 0)

	return (
		<div>
			{/* Legend — chiziq namunasi bilan (rang yagona belgi emas: shtrix/yaxlit) */}
			<div className='mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs'>
				<span className='flex items-center gap-2'>
					<span className='h-0.5 w-5 rounded-full bg-foreground' />
					Joriy davr <span className='font-mono text-muted-foreground'>{formatPrice(totalNow)}</span>
				</span>
				<span className='flex items-center gap-2 text-muted-foreground'>
					<span className='w-5 border-t-2 border-dashed border-muted-foreground/60' />
					Oldingi davr <span className='font-mono'>{formatPrice(totalBefore)}</span>
				</span>
			</div>

			<div className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-3'>
				<div className='flex h-56 flex-col justify-between text-right font-mono text-[10px] text-muted-foreground tabular-nums'>
					<span>{compact(max)}</span>
					<span>{compact(max / 2)}</span>
					<span>0</span>
				</div>
				<div
					className='relative h-56 touch-none'
					role='img'
					aria-label={`Kunlik tushum, joriy ${formatPrice(totalNow)}, oldingi ${formatPrice(totalBefore)}`}
					onPointerMove={event => {
						const rect = event.currentTarget.getBoundingClientRect()
						setActive(Math.max(0, Math.min(last, Math.round(((event.clientX - rect.left) / rect.width) * last))))
					}}
					onPointerLeave={() => setActive(null)}
				>
					{[0, 50, 100].map(top => (
						<span key={top} aria-hidden className='absolute inset-x-0 border-t border-dashed border-border' style={{ top: `${top}%` }} />
					))}
					<svg viewBox='0 0 100 100' preserveAspectRatio='none' className='absolute inset-0 size-full overflow-visible' aria-hidden>
						<defs>
							<linearGradient id={gradientId} x1='0' x2='0' y1='0' y2='1'>
								<stop offset='0%' stopColor='currentColor' stopOpacity='0.16' />
								<stop offset='100%' stopColor='currentColor' stopOpacity='0' />
							</linearGradient>
						</defs>
						<path d={`${current} L100,100 L0,100 Z`} fill={`url(#${gradientId})`} className='text-foreground' />
						<path d={previous} fill='none' stroke='currentColor' strokeWidth='2' strokeDasharray='4 4' vectorEffect='non-scaling-stroke' className='text-muted-foreground/60' />
						<path d={current} fill='none' stroke='currentColor' strokeWidth='2' strokeLinejoin='round' vectorEffect='non-scaling-stroke' className='text-foreground' />
					</svg>

					{point && active !== null && (
						<>
							<span aria-hidden className='pointer-events-none absolute inset-y-0 w-px bg-foreground/25' style={{ left: `${x(active)}%` }} />
							<span
								aria-hidden
								className='pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground'
								style={{ left: `${x(active)}%`, top: `${y(point.current)}%` }}
							/>
							<div
								className='pointer-events-none absolute top-0 z-10 min-w-44 space-y-1.5 rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg'
								style={{ left: `${x(active)}%`, transform: `translateX(${x(active) > 65 ? 'calc(-100% - 10px)' : '10px'})` }}
							>
								<div className='flex items-center justify-between gap-3'>
									<span className='flex items-center gap-1.5'>
										<span className='h-0.5 w-3 bg-foreground' />
										{formatDate(`${point.key}T12:00:00`, { year: false })}
									</span>
									<span className='font-mono font-semibold tabular-nums'>{formatPrice(point.current)}</span>
								</div>
								<div className='flex items-center justify-between gap-3 text-muted-foreground'>
									<span className='flex items-center gap-1.5'>
										<span className='w-3 border-t-2 border-dashed border-muted-foreground/60' />
										{formatDate(`${point.previousKey}T12:00:00`, { year: false })}
									</span>
									<span className='font-mono tabular-nums'>{formatPrice(point.previous)}</span>
								</div>
								<p className='text-muted-foreground'>{point.orders} ta buyurtma</p>
							</div>
						</>
					)}
				</div>
				<span />
				<div className='mt-2 flex justify-between font-mono text-[10px] text-muted-foreground'>
					<span>{formatDate(`${data[0].key}T12:00:00`, { year: false })}</span>
					<span>{formatDate(`${data[last].key}T12:00:00`, { year: false })}</span>
				</div>
			</div>
		</div>
	)
}

export default CompareChart
