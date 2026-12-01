'use client'

import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'

import PageHeader from '@/components/shared/page-header'
import { cn } from '@/lib/utils'
import type { IntegrationCheck } from '../_lib/integrations'
import { ContactSection, DangerSection, DeliverySection, GeneralSection, HoursSection, IntegrationsSection, PaymentsSection } from './sections'

const NAV = [
	{ id: 'general', label: "Do'kon" },
	{ id: 'contact', label: 'Aloqa' },
	{ id: 'hours', label: 'Ish vaqti' },
	{ id: 'delivery', label: 'Yetkazish' },
	{ id: 'payments', label: "To'lov usullari" },
	{ id: 'integrations', label: 'Integratsiyalar' },
	{ id: 'danger', label: 'Xavfli zona' },
]

/**
 * Sozlamalar — Vercel uslubi: chapda yopishqoq bo'limlar menyusi (o'qilayotgani belgilanadi),
 * o'ngda kartalar. Integratsiyalar — haqiqiy server tekshiruvi; qolganlari namunaviy saqlash.
 */
const SettingsView = ({ checks, checkedAt }: { checks: IntegrationCheck[]; checkedAt: string }) => {
	const [active, setActive] = useState(NAV[0].id)
	const [toast, setToast] = useState<{ id: number; text: string } | null>(null)

	useEffect(() => {
		if (!toast) return
		const timer = setTimeout(() => setToast(null), 2800)
		return () => clearTimeout(timer)
	}, [toast])
	const notify = (text: string) => setToast(current => ({ id: (current?.id ?? 0) + 1, text }))

	// Qaysi bo'lim ekranning yuqori qismida — menyuda shu belgilanadi (header ostidan o'tgan oxirgisi)
	useEffect(() => {
		const update = () => {
			let current = NAV[0].id
			for (const item of NAV) {
				const element = document.getElementById(item.id)
				if (element && element.getBoundingClientRect().top <= 140) current = item.id
			}
			// Sahifa oxirida — oxirgi bo'lim (u yuqoriga yeta olmasligi mumkin)
			if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = NAV[NAV.length - 1].id
			setActive(current)
		}
		update()
		window.addEventListener('scroll', update, { passive: true })
		return () => window.removeEventListener('scroll', update)
	}, [])

	const issues = checks.filter(check => check.state !== 'ok').length

	return (
		<>
			<PageHeader
				eyebrow='Admin · Tizim'
				title='Sozlamalar'
				description="Do'kon ma'lumotlari, ish vaqti, yetkazish va to'lov. Pastda — tashqi xizmatlarning jonli holati."
			/>

			<div className='grid gap-8 lg:grid-cols-[11rem_minmax(0,1fr)]'>
				<nav aria-label="Sozlamalar bo'limlari" className='-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none] lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0'>
					{NAV.map(item => (
						<a
							key={item.id}
							href={`#${item.id}`}
							onClick={() => setActive(item.id)}
							aria-current={active === item.id ? 'location' : undefined}
							className={cn(
								'flex shrink-0 items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm transition-colors',
								active === item.id ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
								item.id === 'danger' && 'text-destructive/80 hover:text-destructive'
							)}
						>
							{item.label}
							{item.id === 'integrations' && issues > 0 && <span className='size-1.5 rounded-full bg-amber-500' title={`${issues} ta ogohlantirish`} />}
						</a>
					))}
				</nav>

				<div className='min-w-0 space-y-6'>
					<GeneralSection notify={notify} />
					<ContactSection notify={notify} />
					<HoursSection notify={notify} />
					<DeliverySection notify={notify} />
					<PaymentsSection notify={notify} />
					<IntegrationsSection checks={checks} checkedAt={checkedAt} />
					<DangerSection notify={notify} />
					<p className='px-1 font-mono text-[11px] text-muted-foreground'>
						integratsiyalar — haqiqiy tekshiruv · qolgan sozlamalar namunaviy saqlanadi (sayt hozircha konstantalardan o&apos;qiydi)
					</p>
				</div>
			</div>

			{toast && (
				<div
					key={toast.id}
					role='status'
					className='fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm animate-in items-center gap-2.5 rounded-xl border bg-foreground px-4 py-3 text-sm text-background shadow-2xl fade-in slide-in-from-bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6'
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

export default SettingsView
