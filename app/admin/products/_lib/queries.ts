import 'server-only'

import type { Types } from 'mongoose'
import { connection } from 'next/server'

import { requireAdmin } from '@/lib/auth/require-admin'
import { CategoryModel } from '@/lib/db/models/category'
import { ProductModel, type ProductStatusValue } from '@/lib/db/models/product'
import { connectDB } from '@/lib/db/mongoose'
import type { AdminProduct, CategoryOption } from './types'

export type StoredProduct = {
	_id: Types.ObjectId
	slug: string
	name: string
	brand: string
	category: Types.ObjectId
	description?: string | null
	price: number
	oldPrice: number
	stock: number
	sku?: string | null
	status: ProductStatusValue
	images?: { url: string; name: string; key?: string | null }[]
	specs?: { label: string; value: string }[]
	createdAt: Date
	updatedAt: Date
}

type CategoryRef = { slug: string; title: string }

/** Mongo hujjati → client'ga uzatiladigan oddiy obyekt */
export const serializeProduct = (product: StoredProduct, categories: Map<string, CategoryRef>): AdminProduct => {
	const id = String(product._id)
	const category = categories.get(String(product.category))
	return {
		id,
		slug: product.slug,
		name: product.name,
		brand: product.brand,
		category: category?.slug ?? '',
		categoryTitle: category?.title ?? 'Kategoriyasiz',
		description: product.description ?? '',
		price: product.price,
		oldPrice: product.oldPrice,
		stock: product.stock,
		sku: product.sku ?? '',
		status: product.status,
		images: (product.images ?? []).map((image, index) => ({
			id: image.key ?? `${id}-${index}`,
			url: image.url,
			name: image.name,
			...(image.key ? { key: image.key } : {}),
		})),
		specs: (product.specs ?? []).map((spec, index) => ({ id: `${id}-spec-${index}`, label: spec.label, value: spec.value })),
		createdAt: product.createdAt.toISOString(),
		updatedAt: product.updatedAt.toISOString(),
	}
}

/**
 * Admin katalogi: barcha mahsulotlar (oxirgi o'zgargani tepada) va forma uchun kategoriyalar.
 * Himoya layout'da ham bor, lekin query o'zi ham `requireAdmin()`ni chaqiradi.
 */
export const getAdminCatalog = async (): Promise<{ products: AdminProduct[]; categories: CategoryOption[] }> => {
	await connection()
	await requireAdmin()
	await connectDB()

	const [categories, products] = await Promise.all([
		CategoryModel.find({}, { slug: 1, title: 1 }).sort({ order: 1, createdAt: 1 }).lean<({ _id: Types.ObjectId } & CategoryRef)[]>(),
		ProductModel.find().sort({ updatedAt: -1 }).limit(2000).lean<StoredProduct[]>(),
	])

	const byId = new Map(categories.map(category => [String(category._id), category]))
	return {
		products: products.map(product => serializeProduct(product, byId)),
		categories: categories.map(category => ({ id: category.slug, label: category.title })),
	}
}
