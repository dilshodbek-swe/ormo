import 'server-only'

import mongoose from 'mongoose'
import { connection } from 'next/server'

import { requireAdmin } from '@/lib/auth/require-admin'
import { UserModel } from '@/lib/db/models/user'
import { connectDB } from '@/lib/db/mongoose'

export type HealthState = 'ok' | 'warn' | 'down'

export interface IntegrationCheck {
	id: 'clerk' | 'webhook' | 'mongodb' | 'maps'
	name: string
	state: HealthState
	summary: string
	/** Qo'shimcha faktlar (qiymatlar emas — faqat holat) */
	facts: { label: string; value: string }[]
}

const has = (name: string) => Boolean(process.env[name]?.trim())

/** Clerk kaliti test yoki live ekanini prefiksdan aniqlaymiz (kalitning o'zi chiqarilmaydi) */
const clerkMode = () => {
	const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? ''
	return key.startsWith('pk_live_') ? 'Live' : key.startsWith('pk_test_') ? 'Test' : "Noma'lum"
}

const checkMongo = async (): Promise<IntegrationCheck> => {
	if (!has('MONGODB_URI')) {
		return { id: 'mongodb', name: 'MongoDB', state: 'down', summary: 'MONGODB_URI sozlanmagan', facts: [] }
	}
	try {
		await connectDB()
		const started = performance.now()
		await mongoose.connection.db?.admin().ping()
		const latency = Math.round(performance.now() - started)
		const users = await UserModel.estimatedDocumentCount()
		return {
			id: 'mongodb',
			name: 'MongoDB',
			state: latency > 400 ? 'warn' : 'ok',
			summary: latency > 400 ? 'Ulangan, lekin sekin javob bermoqda' : 'Ulangan',
			facts: [
				{ label: 'Kechikish', value: `${latency} ms` },
				{ label: 'Baza', value: process.env.MONGODB_DB ?? 'ormo' },
				{ label: 'Foydalanuvchilar', value: String(users) },
			],
		}
	} catch (error) {
		console.error('[settings] MongoDB tekshiruvi', error)
		return { id: 'mongodb', name: 'MongoDB', state: 'down', summary: 'Ulanib bo‘lmadi', facts: [] }
	}
}

/**
 * Integratsiyalar holati — haqiqiy tekshiruv (so'rov vaqtida). Faqat adminlar uchun.
 * Muhit o'zgaruvchilarining QIYMATLARI hech qachon client'ga uzatilmaydi — faqat bor/yo'qligi.
 */
export const getIntegrationChecks = async (): Promise<IntegrationCheck[]> => {
	await connection()
	await requireAdmin()

	const clerkReady = has('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY') && has('CLERK_SECRET_KEY')
	const mode = clerkMode()
	const mapsKey = has('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY')
	const customMap = has('NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID')

	return [
		{
			id: 'clerk',
			name: 'Clerk',
			state: clerkReady ? (mode === 'Live' ? 'ok' : 'warn') : 'down',
			summary: clerkReady ? (mode === 'Live' ? 'Live rejimda' : 'Test rejimida — productiondan oldin live kalitlarga o‘ting') : 'Kalitlar sozlanmagan',
			facts: [
				{ label: 'Rejim', value: mode },
				{ label: 'Secret key', value: has('CLERK_SECRET_KEY') ? 'bor' : "yo'q" },
			],
		},
		{
			id: 'webhook',
			name: 'Clerk webhook',
			state: has('CLERK_WEBHOOK_SIGNING_SECRET') ? 'ok' : 'warn',
			summary: has('CLERK_WEBHOOK_SIGNING_SECRET') ? 'Imzo kaliti sozlangan' : "Imzo kaliti yo'q — foydalanuvchilar bazaga sinxron bo'lmaydi",
			facts: [{ label: 'Endpoint', value: '/api/webhooks/clerk' }],
		},
		await checkMongo(),
		{
			id: 'maps',
			name: 'Google Maps',
			state: mapsKey ? (customMap ? 'ok' : 'warn') : 'warn',
			summary: mapsKey ? (customMap ? 'Ishlamoqda' : 'Ishlamoqda, DEMO_MAP_ID bilan') : "Kalit yo'q — manzillarda sxematik xarita",
			facts: [
				{ label: 'API key', value: mapsKey ? 'bor' : "yo'q" },
				{ label: 'Map ID', value: customMap ? 'maxsus' : 'DEMO' },
			],
		},
	]
}
