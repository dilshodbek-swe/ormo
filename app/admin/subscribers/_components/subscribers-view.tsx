'use client'

import { Check, Mail, Plus, Send } from 'lucide-react'
import { useEffect, useState } from 'react'

import PageHeader from '@/components/shared/page-header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AUDIENCES, type Campaign, iso, NOW, sampleCampaigns, sampleSubscribers } from '../_lib/newsletter'
import CampaignComposer, { type ComposerState, type Draft } from './campaign-composer'
import CampaignsTab from './campaigns-tab'
import SubscribersTab from './subscribers-tab'

type Tab = 'subscribers' | 'campaigns'

/**
 * Newsletter (namunaviy rejim): obunachilar va kampaniyalar. Obunani bekor qilish/o'chirish,
 * kampaniya yaratish, rejalashtirish va "yuborish" shu sahifa xotirasida — haqiqiy xat ketmaydi.
 * Backend ulanganda: email provayder (masalan, Resend) + `requireAdmin()` Server Action'lar.
 */
const SubscribersView = () => {
	const [tab, setTab] = useState<Tab>('subscribers')
	const [subscribers, setSubscribers] = useState(sampleSubscribers)
	const [campaigns, setCampaigns] = useState(sampleCampaigns)
	const [composer, setComposer] = useState<ComposerState>(null)
	const [toast, setToast] = useState<{ id: number; text: string } | null>(null)

	useEffect(() => {
		if (!toast) return
		const timer = setTimeout(() => setToast(null), 3000)
		return () => clearTimeout(timer)
	}, [toast])
	const notify = (text: string) => setToast(current => ({ id: (current?.id ?? 0) + 1, text }))

	const active = subscribers.filter(item => item.status === 'active').length
	const scheduled = campaigns.filter(item => item.status === 'scheduled').length

	const save = async (draft: Draft, mode: 'draft' | 'send' | 'schedule', existing: Campaign | null) => {
		await new Promise(resolve => setTimeout(resolve, 500)) // namunaviy "provayder"
		const reach = subscribers.filter(AUDIENCES.find(item => item.value === draft.audience)!.match).length
		const fields = {
			subject: draft.subject.trim(),
			preheader: draft.preheader.trim(),
			body: draft.body.trim(),
			ctaLabel: draft.ctaLabel.trim(),
			ctaUrl: draft.ctaUrl.trim(),
			audience: draft.audience,
			status: mode === 'draft' ? ('draft' as const) : mode === 'schedule' ? ('scheduled' as const) : ('sent' as const),
			at: mode === 'draft' ? null : mode === 'schedule' ? `${draft.schedule}:00` : iso(NOW),
			recipients: mode === 'send' ? reach : 0,
		}
		if (existing) setCampaigns(list => list.map(item => (item.id === existing.id ? { ...item, ...fields } : item)))
		else setCampaigns(list => [{ ...fields, id: `cmp_${list.length + 1}_${fields.subject.length}`, opens: 0, clicks: 0, unsubscribes: 0 }, ...list])
		setComposer(null)
		setTab('campaigns')
		notify(mode === 'draft' ? 'Qoralama saqlandi' : mode === 'schedule' ? 'Kampaniya rejalashtirildi' : `${reach} ta obunachiga yuborildi (namunaviy)`)
	}

	return (
		<>
			<PageHeader
				eyebrow={`Admin · Mijozlar · newsletter`}
				title={
					<>
						{active} ta obunachi <span className='text-muted-foreground'>· {scheduled ? `${scheduled} kampaniya navbatda` : 'yangiliklarni kutmoqda'}</span>
					</>
				}
				description="Bosh sahifadagi obuna formasidan, ro'yxatdan o'tish va buyurtma paytida yig'ilgan emaillar. Kampaniya yozing, ko'rinishini tekshiring va yuboring."
				action={
					<Button onClick={() => setComposer({ campaign: null })} className='h-9'>
						<Plus />
						Yangi kampaniya
					</Button>
				}
			/>

			<div className='space-y-6'>
				<div className='flex w-fit rounded-lg border bg-background p-1' role='tablist' aria-label='Bo‘limlar'>
					{(
						[
							['subscribers', 'Obunachilar', Mail, subscribers.length],
							['campaigns', 'Kampaniyalar', Send, campaigns.length],
						] as const
					).map(([value, label, Icon, count]) => (
						<button
							key={value}
							type='button'
							role='tab'
							aria-selected={tab === value}
							onClick={() => setTab(value)}
							className={cn(
								'flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm transition-colors',
								tab === value ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground'
							)}
						>
							<Icon className='size-4' />
							{label}
							<span className={cn('rounded-full px-1.5 font-mono text-[10px] tabular-nums', tab === value ? 'bg-background/20' : 'bg-muted')}>{count}</span>
						</button>
					))}
				</div>

				{tab === 'subscribers' ? (
					<SubscribersTab
						subscribers={subscribers}
						onToggle={id => {
							const target = subscribers.find(item => item.id === id)
							setSubscribers(list => list.map(item => (item.id === id ? { ...item, status: item.status === 'active' ? 'unsubscribed' : 'active' } : item)))
							notify(target?.status === 'active' ? `${target.email} obunadan chiqarildi` : `${target?.email} qayta obuna qilindi`)
						}}
						onDelete={id => {
							const target = subscribers.find(item => item.id === id)
							setSubscribers(list => list.filter(item => item.id !== id))
							notify(`${target?.email} o'chirildi`)
						}}
					/>
				) : (
					<CampaignsTab campaigns={campaigns} onOpen={campaign => setComposer({ campaign })} onCreate={() => setComposer({ campaign: null })} />
				)}

				<p className='px-1 font-mono text-[11px] text-muted-foreground'>
					namunaviy rejim — bosh sahifadagi forma hozircha yubormaydi, xatlar haqiqatan ketmaydi; o&apos;zgarishlar sahifa yangilanguncha saqlanadi
				</p>
			</div>

			<CampaignComposer
				state={composer}
				subscribers={subscribers}
				onClose={() => setComposer(null)}
				onSave={save}
				onTest={() => notify('Test xat sizning emailingizga yuborildi (namunaviy)')}
			/>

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

export default SubscribersView
