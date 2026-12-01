import { contactInfo, openingHours } from '@/app/(browse)/contact/_components/contact-info'
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from '@/lib/store/cart/cart-pricing'

/*
 * Sozlamalarning boshlang'ich qiymatlari — saytda hozir ishlatilayotgan konstantalardan
 * (contact-info, cart-pricing). Backend ulanganda `StoreSettings` hujjati shu shaklda saqlanadi,
 * sayt esa konstantalar o'rniga shu hujjatdan o'qiydi.
 */

export const WEEK = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'] as const

export interface DayHours {
	open: boolean
	from: string
	to: string
}

const pad = (value: number) => `${String(value).padStart(2, '0')}:00`

/** contact-info'dagi guruhlangan ish vaqtidan — har kun alohida (Du=0 … Ya=6) */
export const defaultHours = (): DayHours[] =>
	WEEK.map((_, index) => {
		const jsDay = (index + 1) % 7
		const group = openingHours.find(item => item.days.includes(jsDay))
		return group?.open !== undefined && group.close !== undefined
			? { open: true, from: pad(group.open), to: pad(group.close) }
			: { open: false, from: '10:00', to: '18:00' }
	})

export const defaultGeneral = { name: 'Ormo', tagline: "Kameralar, dronlar va gadjetlar do'koni", currency: "so'm" }

export const defaultContact = {
	phone: contactInfo.phone,
	email: contactInfo.email,
	telegram: contactInfo.telegram,
	address: contactInfo.address,
	landmark: contactInfo.landmark,
}

export const defaultDelivery = { freeFrom: FREE_SHIPPING_FROM, fee: SHIPPING_FEE, days: '1–3' }

export const PAYMENT_METHODS = [
	{ id: 'click', label: 'Click', hint: 'Hamyon · 1% komissiya' },
	{ id: 'payme', label: 'Payme', hint: 'Hamyon · 1% komissiya' },
	{ id: 'uzcard', label: 'Uzcard', hint: 'Karta · 0.6%' },
	{ id: 'humo', label: 'Humo', hint: 'Karta · 0.6%' },
	{ id: 'cash', label: 'Naqd pul', hint: 'Kuryerga, yetkazganda' },
] as const

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]['id']

export const defaultPayments = {
	enabled: { click: true, payme: true, uzcard: true, humo: true, cash: true } as Record<PaymentMethodId, boolean>,
	cashLimit: 20_000_000,
}
