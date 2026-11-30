'use client'

import { Loader2, Monitor, Send, Smartphone } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import FormField from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { cn, formatDate } from '@/lib/utils'
import { AUDIENCES, type Audience, type Campaign, NOW, type Subscriber } from '../_lib/newsletter'

export type ComposerState = { campaign: Campaign | null } | null

type Draft = Pick<Campaign, 'subject' | 'preheader' | 'body' | 'ctaLabel' | 'ctaUrl' | 'audience'> & { schedule: string }

interface CampaignComposerProps {
	state: ComposerState
	subscribers: Subscriber[]
	onClose: () => void
	onSave: (draft: Draft, mode: 'draft' | 'send' | 'schedule', existing: Campaign | null) => Promise<void>
	onTest: () => void
}

const CampaignComposer = ({ state, subscribers, onClose, onSave, onTest }: CampaignComposerProps) => (
	<Sheet open={Boolean(state)} onOpenChange={open => !open && onClose()}>
		<SheetContent className='w-full gap-0 overflow-hidden p-0 data-[side=right]:sm:max-w-5xl'>
			{state && (
				<Composer key={state.campaign?.id ?? 'new'} campaign={state.campaign} subscribers={subscribers} onSave={onSave} onTest={onTest} onCancel={onClose} />
			)}
		</SheetContent>
	</Sheet>
)

const SUBJECT_LIMIT = 60

interface ComposerProps {
	campaign: Campaign | null
	subscribers: Subscriber[]
	onSave: CampaignComposerProps['onSave']
	onTest: () => void
	onCancel: () => void
}

/** Chapda forma, o'ngda jonli ko'rinish: pochta qutisidagi qator + xatning o'zi (desktop/telefon) */
const Composer = ({ campaign, subscribers, onSave, onTest, onCancel }: ComposerProps) => {
	const readOnly = campaign?.status === 'sent'
	const [draft, setDraft] = useState<Draft>(() => ({
		subject: campaign?.subject ?? '',
		preheader: campaign?.preheader ?? '',
		body: campaign?.body ?? '',
		ctaLabel: campaign?.ctaLabel ?? 'Do‘konga o‘tish',
		ctaUrl: campaign?.ctaUrl ?? '/shop',
		audience: campaign?.audience ?? 'all',
		schedule: campaign?.status === 'scheduled' && campaign.at ? campaign.at.slice(0, 16) : '',
	}))
	const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
	const [confirming, setConfirming] = useState(false)
	const [saving, setSaving] = useState(false)
	const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(current => ({ ...current, [key]: value }))

	const audience = AUDIENCES.find(item => item.value === draft.audience)!
	const reach = subscribers.filter(audience.match).length
	const valid = draft.subject.trim().length >= 3 && draft.body.trim().length >= 10
	const scheduled = Boolean(draft.schedule) && new Date(draft.schedule).getTime() > NOW

	const save = async (mode: 'draft' | 'send' | 'schedule') => {
		setSaving(true)
		await onSave(draft, mode, campaign)
		setSaving(false)
	}

	return (
		<div className='grid h-full min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]'>
			<div className='flex min-h-0 flex-col border-r'>
				<div className='border-b p-5 pr-12 lg:pr-5'>
					<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>
						{readOnly ? 'Yuborilgan kampaniya' : campaign ? 'Tahrirlash' : 'Yangi kampaniya'}
					</p>
					<SheetTitle className='mt-1 truncate font-space-grotesk text-2xl font-bold tracking-tight'>{draft.subject || 'Mavzusiz xat'}</SheetTitle>
					<SheetDescription className='text-xs'>
						{readOnly && campaign?.at ? `${formatDate(campaign.at, { time: true })} da ${campaign.recipients} kishiga yuborilgan` : 'Xat va auditoriya'}
					</SheetDescription>
				</div>

				<fieldset disabled={readOnly} className='flex-1 space-y-5 overflow-y-auto p-5 disabled:opacity-80'>
					<FormField
						id='cmp-subject'
						label='Mavzu'
						action={
							<span className={cn('font-mono text-[10px]', draft.subject.length > SUBJECT_LIMIT ? 'text-amber-600' : 'text-muted-foreground')}>
								{draft.subject.length}/{SUBJECT_LIMIT}
							</span>
						}
						hint={draft.subject.length > SUBJECT_LIMIT ? "Telefonda qisqarib ko'rinadi" : undefined}
					>
						<Input id='cmp-subject' value={draft.subject} onChange={event => set('subject', event.target.value)} placeholder='Qora juma: 25% gacha chegirma 🔥' className='h-9' />
					</FormField>
					<FormField id='cmp-preheader' label='Oldindan ko‘rinish matni' hint='Pochta qutisida mavzu yonida chiqadi'>
						<Input id='cmp-preheader' value={draft.preheader} onChange={event => set('preheader', event.target.value)} placeholder='4 kun — eng arzon narxlar' className='h-9' />
					</FormField>
					<FormField id='cmp-body' label='Matn'>
						<Textarea id='cmp-body' value={draft.body} onChange={event => set('body', event.target.value)} rows={6} placeholder='Xat matni... Bo‘sh qator — yangi xatboshi.' />
					</FormField>
					<div className='grid gap-4 sm:grid-cols-2'>
						<FormField id='cmp-cta' label='Tugma matni'>
							<Input id='cmp-cta' value={draft.ctaLabel} onChange={event => set('ctaLabel', event.target.value)} className='h-9' />
						</FormField>
						<FormField id='cmp-url' label='Havola'>
							<Input id='cmp-url' value={draft.ctaUrl} onChange={event => set('ctaUrl', event.target.value)} className='h-9 font-mono' />
						</FormField>
					</div>

					<div className='space-y-2'>
						<p className='text-sm font-medium'>Auditoriya</p>
						<div className='grid gap-2 sm:grid-cols-3 lg:grid-cols-1 2xl:grid-cols-3' role='radiogroup' aria-label='Auditoriya'>
							{AUDIENCES.map(item => {
								const checked = draft.audience === item.value
								return (
									<button
										key={item.value}
										type='button'
										role='radio'
										aria-checked={checked}
										onClick={() => set('audience', item.value as Audience)}
										className={cn('rounded-lg border p-3 text-left transition-colors', checked ? 'border-foreground ring-1 ring-foreground' : 'hover:bg-muted/40')}
									>
										<span className='flex items-baseline justify-between gap-2'>
											<span className='text-sm font-medium'>{item.label}</span>
											<span className='font-mono text-xs tabular-nums'>{subscribers.filter(item.match).length}</span>
										</span>
										<span className='block text-[11px] text-muted-foreground'>{item.hint}</span>
									</button>
								)
							})}
						</div>
					</div>

					{!readOnly && (
						<FormField id='cmp-schedule' label='Rejalashtirish' hint={draft.schedule ? (scheduled ? 'Shu vaqtda avtomatik yuboriladi' : 'O‘tgan vaqt — darhol yuboriladi') : 'Bo‘sh — hoziroq yuborish'}>
							<Input id='cmp-schedule' type='datetime-local' value={draft.schedule} onChange={event => set('schedule', event.target.value)} className='h-9 font-mono' />
						</FormField>
					)}
				</fieldset>

				{!readOnly && (
					<div className='space-y-2 border-t bg-muted/30 p-4'>
						{confirming ? (
							<div className='flex flex-col gap-2 sm:flex-row sm:items-center'>
								<p className='flex-1 text-sm'>
									<span className='font-mono font-semibold'>{reach}</span> ta obunachiga {scheduled ? `${formatDate(draft.schedule, { year: false, time: true })} da` : 'hozir'} yuborilsinmi?
								</p>
								<div className='flex gap-2'>
									<Button variant='outline' onClick={() => setConfirming(false)}>
										Yo&apos;q
									</Button>
									<Button disabled={saving} onClick={() => save(scheduled ? 'schedule' : 'send')}>
										{saving && <Loader2 className='animate-spin' />}
										Ha, {scheduled ? 'rejalashtirish' : 'yuborish'}
									</Button>
								</div>
							</div>
						) : (
							<div className='flex flex-wrap gap-2'>
								<Button variant='ghost' onClick={onTest} disabled={!valid}>
									Test xat
								</Button>
								<span className='flex-1' />
								<Button variant='outline' onClick={onCancel}>
									Bekor
								</Button>
								<Button variant='outline' disabled={saving || !draft.subject.trim()} onClick={() => save('draft')}>
									Qoralama
								</Button>
								<Button disabled={!valid || reach === 0} onClick={() => setConfirming(true)}>
									<Send />
									{scheduled ? 'Rejalashtirish' : 'Yuborish'}
									<span className='font-mono text-xs opacity-70'>{reach}</span>
								</Button>
							</div>
						)}
					</div>
				)}
			</div>

			{/* Jonli ko'rinish */}
			<div className='hidden min-h-0 flex-col bg-muted/30 lg:flex'>
				<div className='flex items-center justify-between border-b px-5 py-3 pr-14'>
					<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>Ko&apos;rinish</p>
					<div className='flex rounded-md border bg-background p-0.5'>
						{(
							[
								['desktop', Monitor],
								['mobile', Smartphone],
							] as const
						).map(([value, Icon]) => (
							<button
								key={value}
								type='button'
								aria-label={value === 'desktop' ? 'Kompyuter' : 'Telefon'}
								onClick={() => setDevice(value)}
								className={cn('flex size-7 items-center justify-center rounded-[5px] [&_svg]:size-3.5', device === value ? 'bg-muted' : 'text-muted-foreground')}
							>
								<Icon />
							</button>
						))}
					</div>
				</div>
				<div className='flex-1 space-y-4 overflow-y-auto p-5'>
					{/* Pochta qutisidagi qator */}
					<div className={cn('mx-auto rounded-lg border bg-background px-4 py-3 transition-all', device === 'mobile' ? 'max-w-[22rem]' : 'max-w-xl')}>
						<div className='flex items-center gap-3'>
							<span className='flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground'>
								<span className='size-3 rotate-45 rounded-[2px] bg-background' />
							</span>
							<div className='min-w-0 flex-1'>
								<p className='flex items-baseline justify-between gap-2 text-sm'>
									<span className='font-semibold'>Ormo</span>
									<span className='shrink-0 text-[11px] text-muted-foreground'>{draft.schedule && scheduled ? formatDate(draft.schedule, { year: false, time: true }) : 'hozir'}</span>
								</p>
								<p className='truncate text-sm font-medium'>{draft.subject || 'Mavzu'}</p>
								<p className='truncate text-xs text-muted-foreground'>{draft.preheader || 'Oldindan ko‘rinish matni'}</p>
							</div>
						</div>
					</div>

					{/* Xatning o'zi */}
					<Email device={device}>
						<div className='flex items-center gap-2 border-b px-6 py-4'>
							<span className='size-3 rotate-45 rounded-[2px] bg-neutral-900' />
							<span className='font-space-grotesk text-lg font-bold tracking-tight text-neutral-900'>Ormo</span>
						</div>
						<div className='space-y-4 px-6 py-6'>
							<h3 className='font-space-grotesk text-2xl leading-tight font-bold tracking-tight text-balance text-neutral-900'>{draft.subject || 'Mavzu'}</h3>
							{(draft.body || 'Xat matni shu yerda ko‘rinadi.').split(/\n{2,}/).map((paragraph, index) => (
								<p key={index} className='text-sm leading-relaxed whitespace-pre-line text-neutral-600'>
									{paragraph}
								</p>
							))}
							{draft.ctaLabel && (
								<span className='inline-flex rounded-lg bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white'>{draft.ctaLabel}</span>
							)}
						</div>
						<div className='space-y-1 border-t bg-neutral-50 px-6 py-4 text-[11px] text-neutral-500'>
							<p>Siz ormo.uz yangiliklariga obuna bo&apos;lgansiz.</p>
							<p className='underline'>Obunani bekor qilish</p>
						</div>
					</Email>
				</div>
			</div>
		</div>
	)
}

/** Xat "qog'ozi" — doim yorug' (email mijozlari kabi), telefon rejimida tor */
const Email = ({ device, children }: { device: 'desktop' | 'mobile'; children: ReactNode }) => (
	<div className={cn('mx-auto overflow-hidden rounded-xl border bg-white shadow-sm transition-all', device === 'mobile' ? 'max-w-[22rem]' : 'max-w-xl')}>{children}</div>
)

export type { Draft }
export default CampaignComposer
