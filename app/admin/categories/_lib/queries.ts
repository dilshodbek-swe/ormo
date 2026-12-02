import 'server-only'

import type { Types } from 'mongoose'
import { connection } from 'next/server'

import { requireAdmin } from '@/lib/auth/require-admin'
import { CategoryModel } from '@/lib/db/models/category'
import { ProductModel } from '@/lib/db/models/product'
import { connectDB } from '@/lib/db/mongoose'
import type { AdminCategory, CategoryStats } from './types'

type StoredCategory = {
	_id: Types.ObjectId
	slug: string
	title: string
	description?: string | null
	image?: { url: string; name: string; key?: string | null } | null
	visible: boolean
	createdAt: Date
	updatedAt: Date
}

type StatsRow = CategoryStats & { _id: Types.ObjectId }

const EMPTY_STATS: CategoryStats = { total: 0, active: 0, units: 0, value: 0, discounted: 0 }

const serialize = (category: StoredCategory): AdminCategory => ({
	id: category.slug,
	title: category.title,
	description: category.description ?? '',
	image: category.image ? { url: category.image.url, name: category.image.name, ...(category.image.key ? { key: category.image.key } : {}) } : null,
	visible: category.visible,
	createdAt: category.createdAt.toISOString(),
	updatedAt: category.updatedAt.toISOString(),
})

/**
 * Kategoriyalar (do'kondagi tartibda) va har biridagi mahsulotlar statistikasi.
 * Statistika bazada hisoblanadi — mahsulotlarning o'zi client'ga yuborilmaydi.
 */
export const getAdminCategories = async () => {
	await connection()
	await requireAdmin()
	await connectDB()

	const [categories, rows, totalProducts] = await Promise.all([
		CategoryModel.find().sort({ order: 1, createdAt: 1 }).lean<StoredCategory[]>(),
		ProductModel.aggregate<StatsRow>([
			{
				$group: {
					_id: '$category',
					total: { $sum: 1 },
					active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
					units: { $sum: '$stock' },
					value: { $sum: { $multiply: ['$stock', '$price'] } },
					discounted: { $sum: { $cond: [{ $gt: ['$oldPrice', '$price'] }, 1, 0] } },
				},
			},
		]),
		ProductModel.estimatedDocumentCount(),
	])

	const byId = new Map(rows.map(row => [String(row._id), row]))
	const stats: Record<string, CategoryStats> = {}
	let categorized = 0
	for (const category of categories) {
		const row = byId.get(String(category._id))
		stats[category.slug] = row ? { total: row.total, active: row.active, units: row.units, value: row.value, discounted: row.discounted } : EMPTY_STATS
		categorized += row?.total ?? 0
	}

	return {
		categories: categories.map(serialize),
		stats,
		totalProducts,
		uncategorized: Math.max(totalProducts - categorized, 0),
	}
}

export type AdminCategoriesData = Awaited<ReturnType<typeof getAdminCategories>>
