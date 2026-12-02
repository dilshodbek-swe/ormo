'use server'

import type { Types } from 'mongoose'
import { refresh } from 'next/cache'

import { type ActionResult, fail, SAVE_FAILED } from '@/lib/action-result'
import { requireAdmin } from '@/lib/auth/require-admin'
import { duplicateKeyField, imageKeys, releaseImages, resolveImages, uniqueProductSlug } from '@/lib/db/catalog'
import { CategoryModel } from '@/lib/db/models/category'
import { ProductModel } from '@/lib/db/models/product'
import { connectDB } from '@/lib/db/mongoose'
import { fieldErrors, objectIdSchema, productInputSchema, productStatusSchema, type ProductValues } from '@/lib/validation/catalog'

/*
 * Mahsulotlar CRUD. Server Action to'g'ridan-to'g'ri POST bilan ham chaqirilishi mumkin —
 * shuning uchun har birida admin huquqi va kiruvchi ma'lumot qaytadan tekshiriladi.
 * Muvaffaqiyatli o'zgarishdan keyin `refresh()` — sahifa yangi ma'lumot bilan qayta chiziladi.
 */

type Saved = { id: string; slug: string }

/** Formadan kelgan qiymatlar → hujjat maydonlari (kategoriya slug'i `_id`ga, rasmlar tekshirilgan holda) */
const toDocument = async (values: ProductValues) => {
	const category = await CategoryModel.findOne({ slug: values.category }, { _id: 1 }).lean<{ _id: Types.ObjectId }>()
	if (!category) return fail('Kategoriya topilmadi', { category: 'Kategoriya topilmadi — ro‘yxatni yangilang' })

	const images = await resolveImages(values.images)
	if (!images.ok) return fail(images.error, { images: images.error })

	return {
		ok: true as const,
		fields: {
			name: values.name,
			brand: values.brand,
			category: category._id,
			description: values.description,
			price: values.price,
			oldPrice: values.oldPrice ?? values.price,
			stock: values.stock,
			// Bo'sh SKU saqlanmaydi — takrorlanmas indeks faqat to'ldirilganlarga qo'llanadi
			sku: values.sku || undefined,
			status: values.status,
			images: images.images,
			specs: values.specs,
		},
	}
}

const saveError = (error: unknown, scope: string) => {
	const field = duplicateKeyField(error)
	if (field === 'sku') return fail('Bu SKU boshqa mahsulotda bor', { sku: 'Bu SKU band — boshqasini kiriting' })
	if (field === 'slug') return fail('Mahsulot manzili band. Qaytadan urinib ko‘ring')
	console.error(scope, error)
	return fail(SAVE_FAILED)
}

export const createProduct = async (input: unknown): Promise<ActionResult<Saved>> => {
	await requireAdmin()
	const parsed = productInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))

	try {
		await connectDB()
		const document = await toDocument(parsed.data)
		if (!document.ok) return document

		const slug = await uniqueProductSlug(`${parsed.data.brand} ${parsed.data.name}`)
		const created = await ProductModel.create({ ...document.fields, slug })
		refresh()
		return { ok: true, data: { id: String(created._id), slug } }
	} catch (error) {
		return saveError(error, '[createProduct]')
	}
}

/** Slug (do'kondagi manzil) o'zgarmaydi — eski havolalar ishlashda davom etadi */
export const updateProduct = async (id: unknown, input: unknown): Promise<ActionResult<Saved>> => {
	await requireAdmin()
	const productId = objectIdSchema.safeParse(id)
	if (!productId.success) return fail('Mahsulot topilmadi')
	const parsed = productInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))

	try {
		await connectDB()
		const document = await toDocument(parsed.data)
		if (!document.ok) return document

		const { sku, ...fields } = document.fields
		const previous = await ProductModel.findByIdAndUpdate(
			productId.data,
			sku ? { $set: { ...fields, sku } } : { $set: fields, $unset: { sku: 1 } },
			{ runValidators: true, projection: { slug: 1, images: 1 } }
		).lean<{ slug: string; images?: { key?: string | null }[] }>()
		if (!previous) return fail('Mahsulot topilmadi — u o‘chirilgan bo‘lishi mumkin')

		const kept = new Set(imageKeys(fields.images))
		await releaseImages(imageKeys(previous.images ?? []).filter(key => !kept.has(key)))

		refresh()
		return { ok: true, data: { id: productId.data, slug: previous.slug } }
	} catch (error) {
		return saveError(error, '[updateProduct]')
	}
}

/** Nusxa — qoralama sifatida, rasmlar asl mahsulot bilan umumiy (fayl ko'paytirilmaydi) */
export const duplicateProduct = async (id: unknown): Promise<ActionResult<Saved>> => {
	await requireAdmin()
	const productId = objectIdSchema.safeParse(id)
	if (!productId.success) return fail('Mahsulot topilmadi')

	try {
		await connectDB()
		const source = await ProductModel.findById(productId.data).select('-_id -__v -createdAt -updatedAt').lean()
		if (!source) return fail('Mahsulot topilmadi — u o‘chirilgan bo‘lishi mumkin')

		const { slug: sourceSlug, sku: sourceSku, ...rest } = source

		let sku: string | undefined
		if (sourceSku) {
			const base = `${sourceSku}-COPY`.slice(0, 40)
			for (let index = 1; index < 50 && !sku; index++) {
				const candidate = index === 1 ? base : `${base.slice(0, 36)}-${index}`
				if (!(await ProductModel.exists({ sku: candidate }))) sku = candidate
			}
		}

		const slug = await uniqueProductSlug(`${sourceSlug}-nusxa`)
		const name = `${source.name} (nusxa)`.slice(0, 120)
		const created = await ProductModel.create({ ...rest, name, slug, sku, status: 'draft' })
		refresh()
		return { ok: true, data: { id: String(created._id), slug } }
	} catch (error) {
		return saveError(error, '[duplicateProduct]')
	}
}

/** Holatni o'zgartirish (arxivlash/qaytarish/nashr qilish) */
export const setProductStatus = async (id: unknown, status: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const productId = objectIdSchema.safeParse(id)
	const nextStatus = productStatusSchema.safeParse(status)
	if (!productId.success) return fail('Mahsulot topilmadi')
	if (!nextStatus.success) return fail("Noma'lum holat")

	try {
		await connectDB()
		if (nextStatus.data === 'active') {
			const product = await ProductModel.findById(productId.data, { 'images.url': 1 }).lean<{ images?: unknown[] }>()
			if (!product) return fail('Mahsulot topilmadi')
			if (!product.images?.length) return fail("Faol mahsulotda kamida bitta rasm bo'lishi shart")
		}
		const result = await ProductModel.updateOne({ _id: productId.data }, { $set: { status: nextStatus.data } })
		if (!result.matchedCount) return fail('Mahsulot topilmadi — u o‘chirilgan bo‘lishi mumkin')
	} catch (error) {
		console.error('[setProductStatus]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true }
}

export const deleteProduct = async (id: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const productId = objectIdSchema.safeParse(id)
	if (!productId.success) return fail('Mahsulot topilmadi')

	try {
		await connectDB()
		const removed = await ProductModel.findByIdAndDelete(productId.data, { projection: { images: 1 } }).lean<{
			images?: { key?: string | null }[]
		}>()
		// Allaqachon o'chirilgan bo'lsa ham maqsadga erishilgan — xato emas
		if (removed) await releaseImages(imageKeys(removed.images ?? []))
	} catch (error) {
		console.error('[deleteProduct]', error)
		return fail('O‘chirib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring')
	}

	refresh()
	return { ok: true }
}
