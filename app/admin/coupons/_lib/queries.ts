import 'server-only'

import type { Types } from 'mongoose'
import { connection } from 'next/server'

import { requireAdmin } from '@/lib/auth/require-admin'
import { CategoryModel } from '@/lib/db/models/category'
import { CouponModel } from '@/lib/db/models/coupon'
import { connectDB } from '@/lib/db/mongoose'
import type { CategoryOption } from '../../products/_lib/types'
import type { Coupon } from './types'

type StoredCoupon = {
	_id: Types.ObjectId
	code: string
	description?: string | null
	type: 'percent' | 'fixed'
	value: number
	minOrder?: number | null
	maxUses?: number | null
	onePerCustomer?: boolean | null
	firstOrderOnly?: boolean | null
	categories?: Types.ObjectId[]
	startsAt: string
	endsAt?: string | null
	paused?: boolean | null
	uses?: number | null
	discountGiven?: number | null
	revenue?: number | null
	createdAt: Date
}

/** Mongo hujjati → client'ga uzatiladigan oddiy obyekt (kategoriyalar slug bilan) */
const serialize = (coupon: StoredCoupon, slugs: Map<string, string>): Coupon => ({
	id: String(coupon._id),
	code: coupon.code,
	description: coupon.description ?? '',
	type: coupon.type,
	value: coupon.value,
	minOrder: coupon.minOrder ?? 0,
	maxUses: coupon.maxUses ?? null,
	onePerCustomer: coupon.onePerCustomer ?? true,
	firstOrderOnly: coupon.firstOrderOnly ?? false,
	categories: (coupon.categories ?? []).flatMap(id => slugs.get(String(id)) ?? []),
	startsAt: coupon.startsAt,
	endsAt: coupon.endsAt ?? null,
	paused: coupon.paused ?? false,
	uses: coupon.uses ?? 0,
	discountGiven: coupon.discountGiven ?? 0,
	revenue: coupon.revenue ?? 0,
	createdAt: coupon.createdAt.toISOString(),
})

/** Barcha kuponlar (yangisi tepada) va forma uchun kategoriyalar. Faqat adminlar uchun. */
export const getAdminCoupons = async (): Promise<{ coupons: Coupon[]; categories: CategoryOption[] }> => {
	await connection()
	await requireAdmin()
	await connectDB()

	const [coupons, categories] = await Promise.all([
		CouponModel.find().sort({ createdAt: -1 }).limit(1000).lean<StoredCoupon[]>(),
		CategoryModel.find({}, { slug: 1, title: 1 }).sort({ order: 1, createdAt: 1 }).lean<{ _id: Types.ObjectId; slug: string; title: string }[]>(),
	])

	const slugs = new Map(categories.map(category => [String(category._id), category.slug]))
	return {
		coupons: coupons.map(coupon => serialize(coupon, slugs)),
		categories: categories.map(category => ({ id: category.slug, label: category.title })),
	}
}
