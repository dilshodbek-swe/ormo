import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

import { cn } from '@/lib/utils'

interface KpiCardProps {
	label: string
	value: string
	now: number
	before: number
	/** O'sish yomon bo'lsa (masalan, bekor qilishlar) */
	inverse?: boolean
	spark?: number[]
	hint?: string
}

/** Bitta seriyali mitti chiziq — trend ko'rinsin, o'qlarsiz */
const Sparkline = ({ values }: { values: number[] }) => {
	const max = Math.max(...values, 1)
	const last = values.length - 1
	const points = values.map((value, index) => `${last ? (index / last) * 100 : 50},${28 - (value / max) * 26}`).join(' ')
	return (
		<svg viewBox='0 0 100 30' preserveAspectRatio='none' className='h-8 w-full text-foreground' aria-hidden>
			<polyline points={`0,30 ${points} 100,30`} fill='currentColor' opacity='0.06' stroke='none' />
			<polyline points={points} fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinejoin='round' vectorEffect='non-scaling-stroke' />
		</svg>
	)
}

const KpiCard = ({ label, value, now, before, inverse = false, spark, hint }: KpiCardProps) => {
	const change = before ? ((now - before) / before) * 100 : null
	const up = (change ?? 0) >= 0
	const good = inverse ? !up : up

	return (
		<div className='flex min-w-0 flex-col bg-background p-4 sm:p-5'>
			<div className='flex items-center justify-between gap-2'>
				<p className='truncate font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>{label}</p>
				{change === null ? (
					<span className='font-mono text-[11px] text-muted-foreground'>{now ? 'yangi' : '—'}</span>
				) : (
					<span
						title='Oldingi shunday davrga nisbatan'
						className={cn('inline-flex items-center font-mono text-[11px] tabular-nums', good ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}
					>
						{up ? <ArrowUpRight className='size-3' /> : <ArrowDownRight className='size-3' />}
						{Math.abs(change).toFixed(0)}%
					</span>
				)}
			</div>
			<p className='mt-2 font-space-grotesk text-xl font-bold tracking-tight whitespace-nowrap tabular-nums sm:text-3xl'>{value}</p>
			{hint && <p className='truncate text-xs text-muted-foreground'>{hint}</p>}
			{spark && <div className='mt-auto pt-3'><Sparkline values={spark} /></div>}
		</div>
	)
}

export default KpiCard
