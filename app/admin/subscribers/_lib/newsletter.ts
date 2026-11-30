import { SAMPLE_NOW } from '../../orders/_lib/sample-orders'

/*
 * Newsletter: obunachilar va kampaniyalar. Bosh sahifadagi forma hozircha yubormaydi (TODO) —
 * backend ulanganda `Subscriber` hujjati yaratiladi, kampaniyalar esa email provayder orqali ketadi.
 * Hammasi namunaviy, "hozir" — SAMPLE_NOW (hydration barqaror bo'lishi uchun).
 */

export const NOW = SAMPLE_NOW
const DAY = 86_400_000

export type SubscriberStatus = 'active' | 'unsubscribed' | 'bounced'
export type Source = 'home' | 'signup' | 'checkout'

export const STATUS_META: Record<SubscriberStatus, { label: string; dot: string }> = {
	active: { label: 'Faol', dot: 'bg-emerald-500' },
	unsubscribed: { label: 'Bekor qilgan', dot: 'bg-muted-foreground/50' },
	bounced: { label: 'Yetib bormadi', dot: 'bg-rose-500' },
}
export const STATUS_ORDER: SubscriberStatus[] = ['active', 'unsubscribed', 'bounced']

export const SOURCE_META: Record<Source, { label: string; tone: string }> = {
	home: { label: 'Bosh sahifa', tone: 'bg-[#2a78d6] dark:bg-[#3987e5]' },
	signup: { label: "Ro'yxatdan o'tishda", tone: 'bg-[#eb6834] dark:bg-[#d95926]' },
	checkout: { label: 'Buyurtmada', tone: 'bg-[#1baf7a] dark:bg-[#199e70]' },
}
export const SOURCE_ORDER: Source[] = ['home', 'signup', 'checkout']

export interface Subscriber {
	id: string
	email: string
	source: Source
	status: SubscriberStatus
	subscribedAt: string
	/** Nechta kampaniya yuborilgan / ochilgan */
	received: number
	opened: number
}

export type Audience = 'all' | 'engaged' | 'new'
export const AUDIENCES: { value: Audience; label: string; hint: string; match: (subscriber: Subscriber) => boolean }[] = [
	{ value: 'all', label: 'Barcha faollar', hint: 'Har bir faol obunachi', match: subscriber => subscriber.status === 'active' },
	{
		value: 'engaged',
		label: 'Qiziquvchilar',
		hint: 'Xatlarning yarmidan ko‘pini ochganlar',
		match: subscriber => subscriber.status === 'active' && subscriber.received > 0 && subscriber.opened / subscriber.received > 0.5,
	},
	{
		value: 'new',
		label: 'Yangilar',
		hint: "So'nggi 30 kunda qo'shilganlar",
		match: subscriber => subscriber.status === 'active' && NOW - new Date(subscriber.subscribedAt).getTime() < 30 * DAY,
	},
]

export type CampaignStatus = 'sent' | 'scheduled' | 'draft'
export interface Campaign {
	id: string
	subject: string
	preheader: string
	body: string
	ctaLabel: string
	ctaUrl: string
	audience: Audience
	status: CampaignStatus
	/** sent — yuborilgan vaqt; scheduled — rejalashtirilgan vaqt */
	at: string | null
	recipients: number
	opens: number
	clicks: number
	unsubscribes: number
}

const createRandom = (seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
	return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
}

const pad = (value: number) => String(value).padStart(2, '0')
export const iso = (time: number) => {
	const date = new Date(time)
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

const NAMES = ['aziza', 'jasur', 'madina', 'bekzod', 'nilufar', 'sardor', 'dilnoza', 'otabek', 'kamola', 'shoxrux', 'gulnora', 'ulugbek', 'malika', 'timur', 'zarina', 'rustam', 'feruza', 'anvar', 'lola', 'eldor']
const DOMAINS = ['gmail.com', 'mail.ru', 'inbox.uz', 'yandex.ru', 'icloud.com']

const generate = (): Subscriber[] => {
	const random = createRandom(4242)
	const list: Subscriber[] = []
	// 90 kun ichida: o'sib boruvchi obuna oqimi (keyingi haftalarda ko'proq)
	for (let day = 90; day >= 0; day--) {
		const chance = 0.35 + (90 - day) / 120
		const count = random() < chance ? (random() < 0.3 ? 2 : 1) : 0
		for (let index = 0; index < count; index++) {
			const name = NAMES[Math.floor(random() * NAMES.length)]
			const time = NOW - day * DAY - random() * DAY * 0.9
			const sourceRoll = random()
			const statusRoll = random()
			const received = Math.min(5, Math.floor(day / 18))
			list.push({
				id: `sub_${list.length + 1}`,
				email: `${name}${Math.floor(random() * 900 + 10)}@${DOMAINS[Math.floor(random() * DOMAINS.length)]}`,
				source: sourceRoll < 0.58 ? 'home' : sourceRoll < 0.82 ? 'signup' : 'checkout',
				status: statusRoll < 0.86 ? 'active' : statusRoll < 0.96 ? 'unsubscribed' : 'bounced',
				subscribedAt: iso(time),
				received,
				opened: Math.round(received * (0.25 + random() * 0.7)),
			})
		}
	}
	return list.reverse()
}

export const sampleSubscribers = generate()

export const sampleCampaigns: Campaign[] = [
	{
		id: 'cmp_5',
		subject: 'Qora juma: 25% gacha chegirma 🔥',
		preheader: '4 kun — kameralar, dronlar va gimballar eng arzon narxda',
		body: "Yilning eng katta aksiyasi boshlandi!\n\nQORAJUMA25 promo-kodi bilan 3 mln so'mdan yuqori har qanday xaridga 25% chegirma. Aksiya 30-noyabrgacha davom etadi.",
		ctaLabel: 'Aksiyani ko‘rish',
		ctaUrl: '/deals',
		audience: 'all',
		status: 'scheduled',
		at: iso(NOW + 3.5 * DAY),
		recipients: 0,
		opens: 0,
		clicks: 0,
		unsubscribes: 0,
	},
	{
		id: 'cmp_4',
		subject: 'Yangi kelganlar: Nikon Z50 vlog to‘plami',
		preheader: 'Vloggerlar uchun eng ixcham to‘plam omborda',
		body: "Kutilgan Nikon Z50 vlog to'plami nihoyat omborda. Mikrofon va tripod bilan birga — boshlash uchun hammasi bir qutida.",
		ctaLabel: 'Batafsil',
		ctaUrl: '/shop/nikon-z50-vlog-kit',
		audience: 'engaged',
		status: 'sent',
		at: iso(NOW - 6 * DAY),
		recipients: 41,
		opens: 27,
		clicks: 9,
		unsubscribes: 0,
	},
	{
		id: 'cmp_3',
		subject: 'Hafta takliflari: har kuni yangi chegirma',
		preheader: 'Dushanbadan yakshanbagacha — 7 xil kun taklifi',
		body: "Har kuni bitta mahsulot maxsus narxda. Bugungi taklifni o'tkazib yubormang!",
		ctaLabel: 'Bugungi taklif',
		ctaUrl: '/deals',
		audience: 'all',
		status: 'sent',
		at: iso(NOW - 20 * DAY),
		recipients: 58,
		opens: 31,
		clicks: 12,
		unsubscribes: 2,
	},
	{
		id: 'cmp_2',
		subject: 'Dron uchirishni o‘rganmoqchimisiz?',
		preheader: 'Boshlovchilar uchun 5 maslahat + bepul master-klass',
		body: "Showroomimizda har shanba bepul dron master-klassi o'tkazamiz. Joylar soni cheklangan.",
		ctaLabel: "Ro'yxatdan o'tish",
		ctaUrl: '/contact',
		audience: 'all',
		status: 'sent',
		at: iso(NOW - 41 * DAY),
		recipients: 44,
		opens: 18,
		clicks: 4,
		unsubscribes: 1,
	},
	{
		id: 'cmp_1',
		subject: 'Qishki to‘plam — qoralama',
		preheader: '',
		body: 'Qishki suratga olish uchun to‘plam: ...',
		ctaLabel: 'Ko‘rish',
		ctaUrl: '/deals',
		audience: 'new',
		status: 'draft',
		at: null,
		recipients: 0,
		opens: 0,
		clicks: 0,
		unsubscribes: 0,
	},
]

/** Kunlik: faol obunachilar soni (yig'ma) va shu kungi yangilar — 90 kun */
export const growthSeries = (subscribers: Subscriber[], days = 90) =>
	Array.from({ length: days }, (_, index) => {
		const end = new Date(NOW - (days - 1 - index) * DAY)
		end.setHours(24, 0, 0, 0)
		const start = end.getTime() - DAY
		const until = subscribers.filter(subscriber => new Date(subscriber.subscribedAt).getTime() < end.getTime())
		return {
			date: new Date(start),
			total: until.filter(subscriber => subscriber.status === 'active').length,
			added: until.filter(subscriber => new Date(subscriber.subscribedAt).getTime() >= start).length,
		}
	})

export const ago = (at: string) => {
	const days = Math.floor((NOW - new Date(at).getTime()) / DAY)
	return days <= 0 ? 'bugun' : days === 1 ? 'kecha' : days < 30 ? `${days} kun oldin` : `${Math.floor(days / 30)} oy oldin`
}

export const downloadSubscribersCsv = (list: Subscriber[]) => {
	const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
	const rows = [
		['Email', 'Holat', 'Manba', "Qo'shilgan", 'Yuborilgan', 'Ochilgan'],
		...list.map(item => [item.email, STATUS_META[item.status].label, SOURCE_META[item.source].label, item.subscribedAt.replace('T', ' '), item.received, item.opened]),
	]
	const csv = '﻿' + rows.map(row => row.map(escape).join(',')).join('\n')
	const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
	Object.assign(document.createElement('a'), { href: url, download: 'ormo-obunachilar.csv' }).click()
	URL.revokeObjectURL(url)
}
