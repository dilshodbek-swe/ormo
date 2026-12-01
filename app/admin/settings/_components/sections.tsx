'use client'

import { Check, CircleAlert, CircleX, RefreshCw } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useSyncExternalStore, useTransition } from 'react'

import FormField from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn, formatPrice } from '@/lib/utils'
import {
	type DayHours,
	defaultContact,
	defaultDelivery,
	defaultGeneral,
	defaultHours,
	defaultPayments,
	PAYMENT_METHODS,
	WEEK,
} from '../_lib/defaults'
import type { HealthState, IntegrationCheck } from '../_lib/integrations'
import SettingCard from './setting-card'

type Notify = (text: string) => void

/** Namunaviy saqlash — backend ulanganda `requireAdmin()` Server Action */
const fakeSave = () => new Promise(resolve => setTimeout(resolve, 450))
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Bitta karta uchun: qiymat, boshlang'ich qiymat, dirty va saqlash */
const useSetting = <T,>(initial: T, label: string, notify: Notify) => {
	const [saved, setSaved] = useState(initial)
	const [value, setValue] = useState(initial)
	return {
		value,
		setValue,
		dirty: !same(value, saved),
		reset: () => setValue(saved),
		save: async () => {
			await fakeSave()
			setSaved(value)
			notify(`${label} saqlandi`)
		},
	}
}

export const GeneralSection = ({ notify }: { notify: Notify }) => {
	const setting = useSetting(defaultGeneral, "Umumiy ma'lumot", notify)
	const set = (patch: Partial<typeof defaultGeneral>) => setting.setValue(current => ({ ...current, ...patch }))
	return (
		<SettingCard
			id='general'
			title="Do'kon"
			description='Brauzer sarlavhasi, emaillar va xaridor cheklarida ko‘rinadi.'
			hint='Valyuta hozircha faqat so‘m'
			dirty={setting.dirty}
			onSave={setting.save}
			onReset={setting.reset}
		>
			<div className='grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]'>
				<FormField id='store-name' label='Nomi'>
					<Input id='store-name' value={setting.value.name} onChange={event => set({ name: event.target.value })} className='h-9 max-w-xs' />
				</FormField>
				<FormField id='store-tagline' label='Shior'>
					<Input id='store-tagline' value={setting.value.tagline} onChange={event => set({ tagline: event.target.value })} className='h-9' />
				</FormField>
			</div>
		</SettingCard>
	)
}

export const ContactSection = ({ notify }: { notify: Notify }) => {
	const setting = useSetting(defaultContact, 'Aloqa', notify)
	const set = (patch: Partial<typeof defaultContact>) => setting.setValue(current => ({ ...current, ...patch }))
	return (
		<SettingCard
			id='contact'
			title="Aloqa ma'lumotlari"
			description="/contact sahifasi, footer va emaillar pastida chiqadi."
			hint="Telefon +998 formatida"
			dirty={setting.dirty}
			onSave={setting.save}
			onReset={setting.reset}
		>
			<div className='grid gap-4 sm:grid-cols-3'>
				<FormField id='contact-phone' label='Telefon'>
					<Input id='contact-phone' value={setting.value.phone} onChange={event => set({ phone: event.target.value })} className='h-9 font-mono' />
				</FormField>
				<FormField id='contact-email' label='Email'>
					<Input id='contact-email' type='email' value={setting.value.email} onChange={event => set({ email: event.target.value })} className='h-9 font-mono' />
				</FormField>
				<FormField id='contact-telegram' label='Telegram'>
					<Input id='contact-telegram' value={setting.value.telegram} onChange={event => set({ telegram: event.target.value })} className='h-9 font-mono' />
				</FormField>
				<div className='sm:col-span-2'>
					<FormField id='contact-address' label='Manzil'>
						<Input id='contact-address' value={setting.value.address} onChange={event => set({ address: event.target.value })} className='h-9' />
					</FormField>
				</div>
				<FormField id='contact-landmark' label="Mo'ljal">
					<Input id='contact-landmark' value={setting.value.landmark} onChange={event => set({ landmark: event.target.value })} className='h-9' />
				</FormField>
			</div>
		</SettingCard>
	)
}

/* Joriy vaqt — faqat brauzerda (soat zonasi farqi hydration'ni buzmasin), har daqiqada yangilanadi */
const subscribeMinute = (onChange: () => void) => {
	const timer = setInterval(onChange, 30_000)
	return () => clearInterval(timer)
}
const getMinuteKey = () => {
	const now = new Date()
	return `${(now.getDay() + 6) % 7}|${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export const HoursSection = ({ notify }: { notify: Notify }) => {
	const setting = useSetting(defaultHours(), 'Ish vaqti', notify)
	const nowKey = useSyncExternalStore(subscribeMinute, getMinuteKey, () => null)
	const [todayIndex, nowTime] = nowKey ? [Number(nowKey.split('|')[0]), nowKey.split('|')[1]] : [null, null]
	const today = todayIndex !== null ? setting.value[todayIndex] : null
	const openNow = Boolean(today?.open && nowTime && nowTime >= today.from && nowTime < today.to)
	const invalid = setting.value.some(day => day.open && day.from >= day.to)

	const update = (index: number, patch: Partial<DayHours>) =>
		setting.setValue(current => current.map((day, dayIndex) => (dayIndex === index ? { ...day, ...patch } : day)))

	return (
		<SettingCard
			id='hours'
			title='Ish vaqti'
			description="Showroom va qo'llab-quvvatlash ishlaydigan soatlar. /contact sahifasida jonli holat sifatida ko'rinadi."
			hint={invalid ? <span className='text-destructive'>Yopilish ochilishdan keyin bo‘lsin</span> : 'Toshkent vaqti bilan'}
			dirty={setting.dirty}
			onSave={invalid ? undefined : setting.save}
			onReset={setting.reset}
			action={
				nowKey && (
					<span className={cn('inline-flex items-center gap-1.5 self-center rounded-full border px-2.5 py-0.5 text-xs', openNow ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground')}>
						<span className={cn('size-1.5 rounded-full', openNow ? 'animate-pulse bg-emerald-500' : 'bg-muted-foreground/50')} />
						Hozir {openNow ? 'ochiq' : 'yopiq'}
					</span>
				)
			}
		>
			<ol className='divide-y rounded-lg border'>
				{setting.value.map((day, index) => (
					<li key={WEEK[index]} className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 sm:grid-cols-[9rem_auto_minmax(0,1fr)]', index === todayIndex && 'bg-muted/40')}>
						<span className='flex items-center gap-2 text-sm'>
							{WEEK[index]}
							{index === todayIndex && <span className='rounded border px-1 font-mono text-[9px] text-muted-foreground uppercase'>bugun</span>}
						</span>
						<Switch checked={day.open} onCheckedChange={open => update(index, { open })} aria-label={`${WEEK[index]} ochiq`} />
						<span className='col-span-2 flex items-center gap-2 sm:col-span-1 sm:justify-end'>
							{day.open ? (
								<>
									<Input type='time' value={day.from} onChange={event => update(index, { from: event.target.value })} aria-label={`${WEEK[index]} ochilish`} className='h-8 w-28 font-mono' />
									<span className='text-muted-foreground'>—</span>
									<Input type='time' value={day.to} onChange={event => update(index, { to: event.target.value })} aria-label={`${WEEK[index]} yopilish`} aria-invalid={day.from >= day.to} className='h-8 w-28 font-mono' />
								</>
							) : (
								<span className='text-sm text-muted-foreground'>Dam olish</span>
							)}
						</span>
					</li>
				))}
			</ol>
		</SettingCard>
	)
}

const SAMPLE_CARTS = [1_200_000, 3_800_000, 7_500_000]

export const DeliverySection = ({ notify }: { notify: Notify }) => {
	const setting = useSetting(defaultDelivery, 'Yetkazish', notify)
	const { freeFrom, fee } = setting.value
	return (
		<SettingCard
			id='delivery'
			title='Yetkazib berish'
			description='Bepul yetkazish chegarasi savatdagi hisoblagichda va mahsulot sahifasida ko‘rinadi.'
			hint={`Hozir saytda: ${formatPrice(defaultDelivery.freeFrom)} dan bepul`}
			dirty={setting.dirty}
			onSave={setting.save}
			onReset={setting.reset}
		>
			<div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'>
				<div className='space-y-4'>
					<div className='space-y-2'>
						<div className='flex items-baseline justify-between'>
							<p className='text-sm font-medium'>Bepul yetkazish</p>
							<p className='font-mono text-sm font-semibold tabular-nums'>{formatPrice(freeFrom)} dan</p>
						</div>
						<input
							type='range'
							min={0}
							max={10_000_000}
							step={250_000}
							value={freeFrom}
							onChange={event => setting.setValue(current => ({ ...current, freeFrom: Number(event.target.value) }))}
							aria-label='Bepul yetkazish chegarasi'
							className='w-full accent-foreground'
						/>
						<div className='flex justify-between font-mono text-[10px] text-muted-foreground'>
							<span>doim bepul</span>
							<span>10 mln</span>
						</div>
					</div>
					<div className='grid grid-cols-2 gap-4'>
						<FormField id='delivery-fee' label="Yetkazish narxi (so'm)">
							<Input
								id='delivery-fee'
								inputMode='numeric'
								value={fee}
								onChange={event => setting.setValue(current => ({ ...current, fee: Number(event.target.value.replace(/\D/g, '')) || 0 }))}
								className='h-9 font-mono'
							/>
						</FormField>
						<FormField id='delivery-days' label='Muddat (kun)'>
							<Input id='delivery-days' value={setting.value.days} onChange={event => setting.setValue(current => ({ ...current, days: event.target.value }))} className='h-9 font-mono' />
						</FormField>
					</div>
				</div>

				{/* Jonli misol: uchta savat va ularning yetkazish narxi */}
				<div className='space-y-2 rounded-lg border bg-muted/20 p-4'>
					<p className='font-mono text-[10px] tracking-widest text-muted-foreground uppercase'>Mijoz ko&apos;radi</p>
					{SAMPLE_CARTS.map(cart => {
						const free = cart >= freeFrom
						return (
							<div key={cart} className='space-y-1.5 rounded-md bg-background p-2.5'>
								<div className='flex items-baseline justify-between text-xs'>
									<span>
										Savat <span className='font-mono'>{formatPrice(cart)}</span>
									</span>
									<span className={cn('font-mono font-medium', free ? 'text-emerald-600 dark:text-emerald-400' : '')}>{free ? 'bepul' : `+${formatPrice(fee)}`}</span>
								</div>
								<div className='h-1 overflow-hidden rounded-full bg-border'>
									<div
										className='h-full rounded-full bg-linear-to-r from-amber-300 via-orange-500 to-rose-500 transition-[width] duration-500'
										style={{ width: `${freeFrom ? Math.min((cart / freeFrom) * 100, 100) : 100}%` }}
									/>
								</div>
								{!free && <p className='text-[10px] text-muted-foreground'>bepulgacha {formatPrice(freeFrom - cart)}</p>}
							</div>
						)
					})}
				</div>
			</div>
		</SettingCard>
	)
}

export const PaymentsSection = ({ notify }: { notify: Notify }) => {
	const setting = useSetting(defaultPayments, "To'lov usullari", notify)
	const enabledCount = Object.values(setting.value.enabled).filter(Boolean).length
	return (
		<SettingCard
			id='payments'
			title="To'lov usullari"
			description="Checkout'da qaysi usullar ko'rinadi. Kamida bittasi yoqilgan bo'lishi kerak."
			hint={`${enabledCount} ta usul yoqilgan`}
			dirty={setting.dirty}
			onSave={setting.save}
			onReset={setting.reset}
		>
			<ul className='divide-y rounded-lg border'>
				{PAYMENT_METHODS.map(method => {
					const on = setting.value.enabled[method.id]
					const last = on && enabledCount === 1
					return (
						<li key={method.id} className='flex items-center justify-between gap-4 px-3 py-2.5'>
							<span>
								<span className='block text-sm font-medium'>{method.label}</span>
								<span className='block text-xs text-muted-foreground'>{last ? 'Oxirgi usul — o‘chirib bo‘lmaydi' : method.hint}</span>
							</span>
							<Switch
								checked={on}
								disabled={last}
								onCheckedChange={checked => setting.setValue(current => ({ ...current, enabled: { ...current.enabled, [method.id]: checked } }))}
								aria-label={method.label}
							/>
						</li>
					)
				})}
			</ul>
			{setting.value.enabled.cash && (
				<FormField id='cash-limit' label="Naqd to'lov chegarasi (so'm)" hint='Bundan qimmat buyurtmalarda naqd pul taklif qilinmaydi'>
					<Input
						id='cash-limit'
						inputMode='numeric'
						value={setting.value.cashLimit}
						onChange={event => setting.setValue(current => ({ ...current, cashLimit: Number(event.target.value.replace(/\D/g, '')) || 0 }))}
						className='h-9 max-w-xs font-mono'
					/>
				</FormField>
			)}
		</SettingCard>
	)
}

const STATE_META: Record<HealthState, { icon: ReactNode; label: string; className: string }> = {
	ok: { icon: <Check className='size-3.5' />, label: 'Ishlamoqda', className: 'bg-emerald-500 text-white' },
	warn: { icon: <CircleAlert className='size-3.5' />, label: 'Diqqat', className: 'bg-amber-500 text-white' },
	down: { icon: <CircleX className='size-3.5' />, label: 'Ishlamayapti', className: 'bg-rose-500 text-white' },
}

/** Integratsiyalar — haqiqiy server tekshiruvi; "Qayta tekshirish" sahifani serverdan yangilaydi */
export const IntegrationsSection = ({ checks, checkedAt }: { checks: IntegrationCheck[]; checkedAt: string }) => {
	const router = useRouter()
	const [pending, startTransition] = useTransition()
	const healthy = checks.filter(check => check.state === 'ok').length

	return (
		<SettingCard
			id='integrations'
			title='Integratsiyalar'
			description='Tashqi xizmatlar holati — server tomonida hozir tekshirildi. Kalitlarning qiymati ko‘rsatilmaydi, faqat bor-yo‘qligi.'
			hint={`${healthy}/${checks.length} tasi to'liq ishlamoqda · ${checkedAt} da tekshirildi`}
			action={
				<Button variant='outline' size='sm' disabled={pending} onClick={() => startTransition(() => router.refresh())}>
					<RefreshCw className={cn(pending && 'animate-spin')} />
					Qayta tekshirish
				</Button>
			}
		>
			<ul className='grid gap-3 sm:grid-cols-2'>
				{checks.map(check => (
					<li key={check.id} className='rounded-lg border p-4'>
						<div className='flex items-start gap-3'>
							<span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', STATE_META[check.state].className)} title={STATE_META[check.state].label}>
								{STATE_META[check.state].icon}
							</span>
							<div className='min-w-0'>
								<p className='font-medium'>{check.name}</p>
								<p className='text-xs text-muted-foreground'>{check.summary}</p>
							</div>
						</div>
						{check.facts.length > 0 && (
							<dl className='mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs'>
								{check.facts.map(fact => (
									<div key={fact.label} className='flex gap-1.5'>
										<dt className='text-muted-foreground'>{fact.label}</dt>
										<dd className='font-mono'>{fact.value}</dd>
									</div>
								))}
							</dl>
						)}
					</li>
				))}
			</ul>
		</SettingCard>
	)
}

/** Xavfli zona: texnik xizmat rejimi — yoqish nomni yozib tasdiqlanadi */
export const DangerSection = ({ notify }: { notify: Notify }) => {
	const [maintenance, setMaintenance] = useState(false)
	const [confirming, setConfirming] = useState(false)
	const [typed, setTyped] = useState('')

	return (
		<SettingCard
			id='danger'
			tone='danger'
			title='Xavfli zona'
			description={"Texnik xizmat rejimida do'kon sahifalari o'rniga «Tez orada qaytamiz» ko'rinadi. Admin panel ishlashda davom etadi."}
			hint={maintenance ? <span className='font-medium text-destructive'>Do&apos;kon hozir yopiq (namunaviy)</span> : 'Hozir do‘kon ochiq'}
			action={
				maintenance ? (
					<Button
						variant='outline'
						size='sm'
						onClick={() => {
							setMaintenance(false)
							notify("Do'kon qayta ochildi (namunaviy)")
						}}
					>
						Rejimni o&apos;chirish
					</Button>
				) : (
					!confirming && (
						<Button variant='destructive' size='sm' onClick={() => setConfirming(true)}>
							Texnik xizmat rejimi
						</Button>
					)
				)
			}
		>
			{confirming && !maintenance && (
				<div className='space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 animate-in fade-in'>
					<p className='text-sm'>
						Mijozlar xarid qila olmaydi. Tasdiqlash uchun <span className='rounded bg-background px-1 font-mono font-medium'>ormo</span> deb yozing:
					</p>
					<div className='flex flex-col gap-2 sm:flex-row'>
						<Input value={typed} onChange={event => setTyped(event.target.value)} autoFocus className='h-9 font-mono sm:max-w-xs' aria-label='Tasdiqlash' />
						<Button variant='outline' onClick={() => setConfirming(false)}>
							Bekor
						</Button>
						<Button
							variant='destructive'
							disabled={typed.trim().toLowerCase() !== 'ormo'}
							onClick={() => {
								setMaintenance(true)
								setConfirming(false)
								setTyped('')
								notify('Texnik xizmat rejimi yoqildi (namunaviy)')
							}}
						>
							Yoqish
						</Button>
					</div>
				</div>
			)}
		</SettingCard>
	)
}
