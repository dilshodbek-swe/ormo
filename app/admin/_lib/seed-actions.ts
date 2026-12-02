'use server'

import { refresh } from 'next/cache'

import { type ActionResult, fail } from '@/lib/action-result'
import { requireAdmin } from '@/lib/auth/require-admin'
import { CategoryModel } from '@/lib/db/models/category'
import { ProductModel } from '@/lib/db/models/product'
import { connectDB } from '@/lib/db/mongoose'
import { sampleCategories } from '../categories/_lib/sample-categories'
import { sampleProducts } from '../products/_lib/sample-products'

/**
 * Bo'sh bazaga do'konning namunaviy katalogini (kategoriyalar + mahsulotlar) yozadi —
 * admin panelni darhol sinab ko'rish uchun. Katalogda biror narsa bo'lsa — hech narsa qilmaydi,
 * shuning uchun mavjud ma'lumot hech qachon ustidan yozilmaydi.
 */
export const importSampleCatalog = async (): Promise<ActionResult<{ categories: number; products: number }>> => {
	await requireAdmin()

	try {
		await connectDB()
		const [categoryCount, productCount] = await Promise.all([CategoryModel.estimatedDocumentCount(), ProductModel.estimatedDocumentCount()])
		if (categoryCount > 0 || productCount > 0) return fail("Katalog bo'sh emas — namunaviy ma'lumot faqat bo'sh bazaga yoziladi")

		const categories = await CategoryModel.insertMany(
			sampleCategories.map((category, order) => ({
				slug: category.id,
				title: category.title,
				description: category.description.slice(0, 160),
				image: category.image ? { url: category.image.url, name: category.image.name } : null,
				visible: category.visible,
				order,
			}))
		)
		const bySlug = new Map(categories.map(category => [category.slug, category._id]))

		const usedSkus = new Set<string>()
		const products = sampleProducts.flatMap(product => {
			const category = bySlug.get(product.category)
			if (!category) return []
			let sku: string | undefined = product.sku || undefined
			if (sku && usedSkus.has(sku)) sku = undefined
			if (sku) usedSkus.add(sku)
			return [
				{
					slug: product.slug,
					name: product.name,
					brand: product.brand,
					category,
					description: product.description,
					price: product.price,
					oldPrice: Math.max(product.oldPrice, product.price),
					stock: product.stock,
					sku,
					status: product.status,
					images: product.images.slice(0, 10).map(image => ({ url: image.url, name: image.name })),
					specs: product.specs.slice(0, 30).map(spec => ({ label: spec.label, value: spec.value })),
				},
			]
		})
		await ProductModel.insertMany(products)

		refresh()
		return { ok: true, data: { categories: categories.length, products: products.length } }
	} catch (error) {
		console.error('[importSampleCatalog]', error)
		return fail("Namunaviy katalogni yozib bo'lmadi. Qayta urinib ko'ring")
	}
}
