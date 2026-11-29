import { adminOrders, SAMPLE_NOW } from '../../orders/_lib/sample-orders'

/*
 * Murojaatlar — /contact formasidan (ticket raqami, mavzu, ism, telefon yoki email, xabar).
 * Forma hozircha hech qayerga yubormaydi (TODO) — backend ulanganda `Ticket` hujjati yaratiladi.
 * Bu yerda har murojaat — yozishma: mijoz xabari, bizning javoblarimiz, qo'ng'iroq qaydlari.
 */

export const TOPICS = ['Buyurtma', 'Kafolat va servis', 'Mahsulot tanlash', 'Hamkorlik', 'Boshqa'] as const
export type Topic = (typeof TOPICS)[number]

export type TicketStatus = 'new' | 'open' | 'answered' | 'closed'
export const STATUS_META: Record<TicketStatus, { label: string; dot: string }> = {
	new: { label: 'Yangi', dot: 'bg-sky-500' },
	open: { label: 'Ochiq', dot: 'bg-amber-500' },
	answered: { label: 'Javob berilgan', dot: 'bg-emerald-500' },
	closed: { label: 'Yopilgan', dot: 'bg-muted-foreground/50' },
}
export const STATUS_ORDER: TicketStatus[] = ['new', 'open', 'answered', 'closed']

export interface ThreadEntry {
	id: string
	from: 'customer' | 'admin'
	/** email — xat yuborildi; call — qo'ng'iroq qaydi; note — ichki izoh (mijoz ko'rmaydi) */
	kind: 'message' | 'email' | 'call' | 'note'
	text: string
	at: string
}

export interface Ticket {
	id: string
	topic: Topic
	name: string
	/** Telefon yoki email — formadagi bitta maydon */
	contact: string
	status: TicketStatus
	starred: boolean
	thread: ThreadEntry[]
	createdAt: string
}

export const isEmail = (contact: string) => contact.includes('@')

/** Namunaviy "hozir" — barcha nisbiy vaqtlar shunga nisbatan (hydration barqaror) */
export const NOW = SAMPLE_NOW

const HOUR = 3_600_000
const pad = (value: number) => String(value).padStart(2, '0')
const iso = (time: number) => {
	const date = new Date(time)
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

/** "12 daq", "5 soat", "2 kun" — namunaviy soatga nisbatan */
export const ago = (at: string) => {
	const minutes = Math.max(0, Math.round((NOW - new Date(at).getTime()) / 60_000))
	if (minutes < 60) return `${minutes} daq`
	const hours = Math.round(minutes / 60)
	return hours < 24 ? `${hours} soat` : `${Math.round(hours / 24)} kun`
}

/** Javob kutish vaqti (soat): oxirgi yozuv mijozdan bo'lsa — shundan beri */
export const waitingHours = (ticket: Ticket) => {
	if (ticket.status === 'closed') return null
	const last = ticket.thread.filter(entry => entry.kind !== 'note').at(-1)
	if (!last || last.from !== 'customer') return null
	return (NOW - new Date(last.at).getTime()) / HOUR
}

/** SLA: 2 soatgacha — yaxshi, 8 soatgacha — ogohlantirish, undan ko'p — kechikdi */
export const slaTone = (hours: number) => (hours < 2 ? 'good' : hours < 8 ? 'warn' : 'late')

interface Seed {
	topic: Topic
	text: string
	hoursAgo: number
	status: TicketStatus
	reply?: { kind: ThreadEntry['kind']; text: string; after: number }
	followUp?: { text: string; after: number }
	starred?: boolean
	useEmail?: boolean
}

const SEEDS: Seed[] = [
	{ topic: 'Buyurtma', text: "ORM-25132 buyurtmam qachon yetib keladi? Kuryer telefonini ko'tarmayapti.", hoursAgo: 0.7, status: 'new', starred: true },
	{ topic: 'Kafolat va servis', text: "Osmo Pocket'da gimbal qaltirayapti, kafolat bo'yicha almashtirsa bo'ladimi? Sotib olganimga 3 oy bo'ldi.", hoursAgo: 2.5, status: 'new', useEmail: true },
	{ topic: 'Mahsulot tanlash', text: "Vlog uchun Sony ZV-E10 yoki Nikon Z50 — qaysi biri yaxshi? Byudjet 10 mln atrofida.", hoursAgo: 5, status: 'new' },
	{ topic: 'Hamkorlik', text: "Salom! Biz 12 kishilik prodakshn studiyamiz, ulgurji narxlar va bo'lib to'lash bo'yicha gaplashsak bo'ladimi?", hoursAgo: 9, status: 'open', useEmail: true, starred: true, reply: { kind: 'note', text: 'Sotuv bo‘limiga yo‘naltirildi, ertaga qo‘ng‘iroq.', after: 1 } },
	{ topic: 'Buyurtma', text: "Promo-kod KADR5 savatda ishlamadi, chegirmasiz to'lab qo'ydim. Farqini qaytarasizmi?", hoursAgo: 14, status: 'open' },
	{ topic: 'Boshqa', text: 'Showroomga shanba kuni kelsam, dronni sinab ko‘rish mumkinmi?', hoursAgo: 20, status: 'answered', reply: { kind: 'call', text: "Qo'ng'iroq qilindi: shanba 11:00 ga yozildi, Mavic Air 2 tayyorlab qo'yiladi.", after: 2 } },
	{ topic: 'Kafolat va servis', text: "Sigma 85mm linzaning fokus halqasi qattiq aylanyapti. Servis markazingiz qayerda?", hoursAgo: 30, status: 'open', useEmail: true, reply: { kind: 'email', text: "Assalomu alaykum! Servis markazimiz showroomda ishlaydi (Amir Temur ko'chasi). Linzani olib keling — diagnostika bepul.", after: 3 }, followUp: { text: 'Rahmat, ertaga olib boraman.', after: 5 } },
	{ topic: 'Mahsulot tanlash', text: "Dron uchun qo'shimcha batareya bormi? Mavic Air 2 ga.", hoursAgo: 46, status: 'answered', reply: { kind: 'call', text: "Qo'ng'iroq: batareya omborda yo'q, 5 kunda keladi — kelganda SMS yuboramiz.", after: 4 } },
	{ topic: 'Buyurtma', text: "Manzilni o'zgartirish kerak edi, buyurtma hali jo'natilmaganmi?", hoursAgo: 58, status: 'closed', reply: { kind: 'call', text: "Manzil Chilonzorga o'zgartirildi, mijoz tasdiqladi.", after: 0.5 } },
	{ topic: 'Hamkorlik', text: 'Blogerlar bilan hamkorlik dasturingiz bormi? 40 ming obunachim bor.', hoursAgo: 80, status: 'closed', useEmail: true, reply: { kind: 'email', text: "Taklifingiz uchun rahmat! Hozircha blogerlar dasturi yo'q, ochilganda sizga yozamiz.", after: 6 } },
	{ topic: 'Boshqa', text: "Saytda inglizcha versiya bo'ladimi?", hoursAgo: 104, status: 'closed', useEmail: true, reply: { kind: 'email', text: "Rejamizda bor — keyingi yil boshida qo'shiladi.", after: 8 } },
]

const generate = (): Ticket[] => {
	const customers = [...new Map(adminOrders.map(order => [order.customer.name, order.customer])).values()]
	return SEEDS.map((seed, index) => {
		const customer = customers[index % customers.length]
		const created = NOW - seed.hoursAgo * HOUR
		const thread: ThreadEntry[] = [{ id: `${index}-0`, from: 'customer', kind: 'message', text: seed.text, at: iso(created) }]
		if (seed.reply) thread.push({ id: `${index}-1`, from: 'admin', kind: seed.reply.kind, text: seed.reply.text, at: iso(created + seed.reply.after * HOUR) })
		if (seed.followUp) thread.push({ id: `${index}-2`, from: 'customer', kind: 'message', text: seed.followUp.text, at: iso(created + seed.followUp.after * HOUR) })
		return {
			id: `ORM-${4821 - index * 37}`,
			topic: seed.topic,
			name: customer.name,
			contact: seed.useEmail ? customer.email : customer.phone,
			status: seed.status,
			starred: seed.starred ?? false,
			thread,
			createdAt: iso(created),
		}
	})
}

export const sampleTickets = generate()

export const REPLY_TEMPLATES = [
	{ label: 'Salomlashish', text: "Assalomu alaykum! Murojaatingiz uchun rahmat, Ormo jamoasidan yozyapmiz." },
	{ label: 'Buyurtma holati', text: "Buyurtmangiz yo'lda, kuryer bugun 18:00 gacha yetkazadi. Kuzatish: Dashboard → Buyurtmalar." },
	{ label: 'Kafolat', text: "Mahsulot rasmiy kafolatda. Iltimos, chek va mahsulotni showroomga olib keling — 1 kunda tekshirib beramiz." },
	{ label: 'Qaytarish', text: "14 kun ichida bepul qaytarish mumkin. Kuryerimiz o'zi olib ketadi, mablag' 3 ish kunida qaytadi." },
]
