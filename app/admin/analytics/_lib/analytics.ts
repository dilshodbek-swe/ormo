import { getOrderCount, getOrderTotal } from '@/lib/data/orders'
import type { ProductCategory } from '@/lib/data/products'
import { type AdminOrder, adminOrders, SAMPLE_NOW } from '../../orders/_lib/sample-orders'

/*
 * Analitika — admin buyurtmalaridan (namunaviy) hisoblanadi. "Bugun" — namunaviy ma'lumotlar
 * langari (SAMPLE_NOW). Tashrif/ko'rish/savat bosqichlari bizda hali yig'ilmaydi — voronkadagi
 * ular namunaviy koeffitsientlar bilan (UI'da aniq belgilangan).
 */

export type RangeKey = '7d' | '14d' | '30d'
export const RANGES: { value: RangeKey; label: string; days: number }[] = [
	{ value: '7d', label: '7 kun', days: 7 },
	{ value: '14d', label: '14 kun', days: 14 },
	{ value: '30d', label: '30 kun', days: 30 },
]

const DAY = 86_400_000
const pad = (value: number) => String(value).padStart(2, '0')
const dayKey = (time: number) => {
	const date = new Date(time)
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Davr oxiri — namunaviy "bugun"ning oxiri */
const END = (() => {
	const date = new Date(SAMPLE_NOW)
	date.setHours(24, 0, 0, 0)
	return date.getTime()
})()

const paid = (order: AdminOrder) => order.status !== 'cancelled'

/** [start, end) — offset=1 bo'lsa oldingi shunday davr */
export const ordersIn = (days: number, offset = 0) => {
	const end = END - offset * days * DAY
	const start = end - days * DAY
	return adminOrders.filter(order => {
		const time = new Date(order.createdAt).getTime()
		return time >= start && time < end
	})
}

export const summarize = (orders: AdminOrder[]) => {
	const settled = orders.filter(paid)
	const revenue = settled.reduce((sum, order) => sum + getOrderTotal(order), 0)
	const customers = new Set(settled.map(order => order.customer.email)).size
	return {
		revenue,
		orders: settled.length,
		average: settled.length ? Math.round(revenue / settled.length) : 0,
		units: settled.reduce((sum, order) => sum + getOrderCount(order), 0),
		customers,
		cancelRate: orders.length ? (orders.length - settled.length) / orders.length : 0,
	}
}

/** Kunlik qatorlar: joriy va oldingi davr bir xil indeksda (taqqoslash uchun) */
export const dailyCompare = (days: number) =>
	Array.from({ length: days }, (_, index) => {
		const currentStart = END - (days - index) * DAY
		const previousStart = currentStart - days * DAY
		const sum = (start: number) =>
			adminOrders
				.filter(order => paid(order) && dayKey(new Date(order.createdAt).getTime()) === dayKey(start))
				.reduce((acc, order) => ({ revenue: acc.revenue + getOrderTotal(order), orders: acc.orders + 1 }), { revenue: 0, orders: 0 })
		const current = sum(currentStart)
		const previous = sum(previousStart)
		return { key: dayKey(currentStart), previousKey: dayKey(previousStart), current: current.revenue, previous: previous.revenue, orders: current.orders }
	})

export const topProducts = (orders: AdminOrder[], limit = 6) => {
	const map = new Map<string, { id: string; name: string; brand: string; image: string; revenue: number; units: number }>()
	for (const order of orders.filter(paid)) {
		for (const line of order.items) {
			const entry = map.get(line.product.id) ?? { id: line.product.id, name: line.product.name, brand: line.product.brand, image: line.product.image, revenue: 0, units: 0 }
			entry.revenue += line.price * line.quantity
			entry.units += line.quantity
			map.set(line.product.id, entry)
		}
	}
	return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export const CATEGORY_ORDER: ProductCategory[] = ['cameras', 'drones', 'stabilizers', 'accessories']
export const CATEGORY_LABELS: Record<ProductCategory, string> = {
	cameras: 'Kameralar',
	drones: 'Dronlar',
	stabilizers: 'Stabilizatorlar',
	accessories: 'Aksessuarlar',
}
/** dataviz kategorial palitrasi, 1–4 slotlar (light/dark tekshirilgan) — yonida doim nom yoziladi */
export const CATEGORY_TONES: Record<ProductCategory, string> = {
	cameras: 'bg-[#2a78d6] dark:bg-[#3987e5]',
	drones: 'bg-[#eb6834] dark:bg-[#d95926]',
	stabilizers: 'bg-[#1baf7a] dark:bg-[#199e70]',
	accessories: 'bg-[#eda100] dark:bg-[#c98500]',
}

export const categoryShare = (orders: AdminOrder[]) => {
	const totals = Object.fromEntries(CATEGORY_ORDER.map(category => [category, 0])) as Record<ProductCategory, number>
	for (const order of orders.filter(paid)) for (const line of order.items) totals[line.product.category] += line.price * line.quantity
	const sum = Object.values(totals).reduce((a, b) => a + b, 0)
	return CATEGORY_ORDER.map(category => ({ category, revenue: totals[category], share: sum ? totals[category] / sum : 0 }))
}

export const cityShare = (orders: AdminOrder[], limit = 5) => {
	const map = new Map<string, { revenue: number; orders: number }>()
	for (const order of orders.filter(paid)) {
		const entry = map.get(order.customer.city) ?? { revenue: 0, orders: 0 }
		entry.revenue += getOrderTotal(order)
		entry.orders += 1
		map.set(order.customer.city, entry)
	}
	return [...map.entries()].map(([city, value]) => ({ city, ...value })).sort((a, b) => b.revenue - a.revenue).slice(0, limit)
}

export const WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
/** 7 kun × 8 ta 3-soatlik bo'lak: qachon buyurtma beriladi */
export const orderHeatmap = (orders: AdminOrder[]) => {
	const grid = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => 0))
	for (const order of orders) {
		const date = new Date(order.createdAt)
		grid[(date.getDay() + 6) % 7][Math.floor(date.getHours() / 3)] += 1
	}
	return grid
}

/**
 * Voronka: tashrif → mahsulot ko'rish → savatga → rasmiylashtirish → buyurtma.
 * Faqat oxirgi bosqich haqiqiy (buyurtmalar soni); oldingilari namunaviy koeffitsientlar.
 */
export const funnel = (orderCount: number) => {
	const checkout = Math.round(orderCount * 1.55)
	const cart = Math.round(checkout * 2.4)
	const views = Math.round(cart * 4.1)
	const visits = Math.round(views * 1.9)
	return [
		{ label: 'Tashriflar', value: visits, sample: true },
		{ label: "Mahsulot ko'rdi", value: views, sample: true },
		{ label: "Savatga qo'shdi", value: cart, sample: true },
		{ label: 'Rasmiylashtirdi', value: checkout, sample: true },
		{ label: 'Buyurtma berdi', value: orderCount, sample: false },
	]
}

export const periodEndLabel = () => {
	const date = new Date(SAMPLE_NOW)
	const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
	return `${date.getDate()}-${months[date.getMonth()]}`
}
