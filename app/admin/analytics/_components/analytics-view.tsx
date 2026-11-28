'use client'

import { useState } from 'react'

import PageHeader from '@/components/shared/page-header'
import { cn, formatPrice } from '@/lib/utils'
import {
	categoryShare,
	cityShare,
	dailyCompare,
	funnel,
	orderHeatmap,
	ordersIn,
	periodEndLabel,
	RANGES,
	type RangeKey,
	summarize,
	topProducts,
} from '../_lib/analytics'
import CompareChart from './compare-chart'
import KpiCard from './kpi-card'
import { CategoryShare, Cities, Funnel, Heatmap, Panel, TopProducts } from './panels'

const compact = (value: number) =>
	value >= 1_000_000_000 ? `${(value / 1_000_000_000).toFixed(2)} mlrd` : value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)} mln` : formatPrice(value)

/** Analitika: davr tanlovi, KPI (oldingi davrga nisbatan), tushum taqqoslash va 4 ta tahlil paneli */
const AnalyticsView = () => {
	const [range, setRange] = useState<RangeKey>('14d')
	const days = RANGES.find(item => item.value === range)!.days

	const current = ordersIn(days)
	const previous = ordersIn(days, 1)
	const now = summarize(current)
	const before = summarize(previous)
	const series = dailyCompare(days)

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Umumiy · ${periodEndLabel()}gacha`}
				title={
					<>
						{compact(now.revenue)} so&apos;m <span className='text-muted-foreground'>· {days} kunda</span>
					</>
				}
				description="Tushum, buyurtmalar va mijozlar xulq-atvori. Har bir ko'rsatkich oldingi shunday davr bilan solishtiriladi."
				action={
					<div className='flex h-9 rounded-md border bg-background p-0.5' role='radiogroup' aria-label='Davr'>
						{RANGES.map(item => (
							<button
								key={item.value}
								type='button'
								role='radio'
								aria-checked={range === item.value}
								onClick={() => setRange(item.value)}
								className={cn(
									'rounded-[5px] px-3 text-sm transition-colors',
									range === item.value ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
								)}
							>
								{item.label}
							</button>
						))}
					</div>
				}
			/>

			<div className='space-y-4'>
				<div className='grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4'>
					<KpiCard label='Tushum' value={`${compact(now.revenue)} so'm`} now={now.revenue} before={before.revenue} spark={series.map(point => point.current)} />
					<KpiCard label='Buyurtmalar' value={String(now.orders)} now={now.orders} before={before.orders} spark={series.map(point => point.orders)} hint={`${now.units} dona mahsulot`} />
					<KpiCard label="O'rtacha chek" value={`${compact(now.average)} so'm`} now={now.average} before={before.average} hint={`${now.customers} ta mijoz`} />
					<KpiCard
						label='Bekor qilingan'
						value={`${Math.round(now.cancelRate * 100)}%`}
						now={now.cancelRate}
						before={before.cancelRate}
						inverse
						hint='barcha buyurtmalardan'
					/>
				</div>

				<Panel title='Kunlik tushum' hint='joriy va oldingi davr'>
					<CompareChart data={series} />
				</Panel>

				<div className='grid gap-4 xl:grid-cols-2'>
					<Panel title='Top mahsulotlar' hint="tushum bo'yicha">
						<TopProducts items={topProducts(current)} />
					</Panel>
					<div className='grid gap-4'>
						<Panel title='Kategoriyalar' hint='tushum ulushi'>
							<CategoryShare items={categoryShare(current)} />
						</Panel>
						<Panel title='Shaharlar' hint='eng faol 5 ta'>
							<Cities items={cityShare(current)} />
						</Panel>
					</div>
				</div>

				<div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]'>
					<Panel title='Qachon buyurtma beriladi' hint='hafta kuni × soat'>
						<Heatmap grid={orderHeatmap(current)} />
					</Panel>
					<Panel title='Konversiya voronkasi' hint='bosqichma-bosqich'>
						<Funnel steps={funnel(now.orders)} />
					</Panel>
				</div>

				<p className='px-1 font-mono text-[11px] text-muted-foreground'>
					namunaviy buyurtmalar asosida · voronkaning dastlabki bosqichlari taxminiy — tashriflar analitikasi ulanganda haqiqiy bo&apos;ladi
				</p>
			</div>
		</>
	)
}

export default AnalyticsView
