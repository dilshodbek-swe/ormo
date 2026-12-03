'use server'

import mongoose from 'mongoose'
import { refresh } from 'next/cache'
import { z } from 'zod'

import { type ActionResult, fail, SAVE_FAILED } from '@/lib/action-result'
import { requireAdmin } from '@/lib/auth/require-admin'
import { duplicateKeyField, imageKeys, releaseImages, resolveImages } from '@/lib/db/catalog'
import { CategoryModel } from '@/lib/db/models/category'
import { CouponModel } from '@/lib/db/models/coupon'
import { ProductModel } from '@/lib/db/models/product'
import { connectDB } from '@/lib/db/mongoose'
import { categoryInputSchema, fieldErrors, slugSchema } from '@/lib/validation/catalog'

/*
 * Kategoriyalar CRUD. Kategoriya client'da slug bilan aniqlanadi (slug takrorlanmas indeksga ega).
 * Mahsulotlar kategoriyaga `_id` orqali bog'langan — slug o'zgarsa ularga tegilmaydi.
 */

const NOT_FOUND = 'Kategoriya topilmadi — u o‘chirilgan bo‘lishi mumkin'

const slugTaken = (slug: string) => fail(`«${slug}» band`, { slug: `«${slug}» band — boshqa nom tanlang` })

export const createCategory = async (input: unknown): Promise<ActionResult<{ slug: string }>> => {
	await requireAdmin()
	const parsed = categoryInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))
	const { image, ...fields } = parsed.data

	try {
		await connectDB()
		if (await CategoryModel.exists({ slug: fields.slug })) return slugTaken(fields.slug)

		const images = await resolveImages(image ? [image] : [])
		if (!images.ok) return fail(images.error, { image: images.error })

		// Yangi kategoriya ro'yxat oxiriga
		const last = await CategoryModel.findOne({}, { order: 1 }).sort({ order: -1 }).lean<{ order: number }>()
		await CategoryModel.create({ ...fields, image: images.images[0] ?? null, order: (last?.order ?? -1) + 1 })
	} catch (error) {
		if (duplicateKeyField(error) === 'slug') return slugTaken(fields.slug)
		console.error('[createCategory]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true, data: { slug: fields.slug } }
}

export const updateCategory = async (currentSlug: unknown, input: unknown): Promise<ActionResult<{ slug: string }>> => {
	await requireAdmin()
	const current = slugSchema.safeParse(currentSlug)
	if (!current.success) return fail(NOT_FOUND)
	const parsed = categoryInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))
	const { image, ...fields } = parsed.data

	try {
		await connectDB()
		if (fields.slug !== current.data && (await CategoryModel.exists({ slug: fields.slug }))) return slugTaken(fields.slug)

		const images = await resolveImages(image ? [image] : [])
		if (!images.ok) return fail(images.error, { image: images.error })
		const nextImage = images.images[0] ?? null

		const previous = await CategoryModel.findOneAndUpdate(
			{ slug: current.data },
			{ $set: { ...fields, image: nextImage } },
			{ runValidators: true, projection: { image: 1 } }
		).lean<{ image?: { key?: string | null } | null }>()
		if (!previous) return fail(NOT_FOUND)

		if (previous.image?.key && previous.image.key !== nextImage?.key) await releaseImages([previous.image.key])
	} catch (error) {
		if (duplicateKeyField(error) === 'slug') return slugTaken(fields.slug)
		console.error('[updateCategory]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true, data: { slug: fields.slug } }
}

export const setCategoryVisible = async (slug: unknown, visible: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const parsedSlug = slugSchema.safeParse(slug)
	if (!parsedSlug.success || typeof visible !== 'boolean') return fail(NOT_FOUND)

	try {
		await connectDB()
		const filter = visible ? { slug: parsedSlug.data, image: { $ne: null } } : { slug: parsedSlug.data }
		const result = await CategoryModel.updateOne(filter, { $set: { visible } })
		if (!result.matchedCount) {
			const exists = await CategoryModel.exists({ slug: parsedSlug.data })
			return fail(exists ? "Do'konda ko'rinishi uchun avval rasm qo'shing" : NOT_FOUND)
		}
	} catch (error) {
		console.error('[setCategoryVisible]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true }
}

/** Yangi tartib: barcha kategoriya slug'lari, kerakli ketma-ketlikda (ro'yxat to'liq bo'lishi shart) */
export const reorderCategories = async (slugs: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const parsed = z.array(slugSchema).max(500).safeParse(slugs)
	if (!parsed.success || new Set(parsed.data).size !== parsed.data.length) return fail("Noto'g'ri tartib")

	try {
		await connectDB()
		const existing = await CategoryModel.find({}, { slug: 1 }).lean<{ slug: string }[]>()
		const known = new Set(existing.map(category => category.slug))
		// Boshqa admin shu orada kategoriya qo'shgan/o'chirgan bo'lsa — eski ro'yxat bilan ustidan yozmaymiz
		if (known.size !== parsed.data.length || parsed.data.some(slug => !known.has(slug)))
			return fail("Ro'yxat o'zgargan — sahifani yangilab, qaytadan urinib ko'ring")

		await CategoryModel.bulkWrite(
			parsed.data.map((slug, order) => ({ updateOne: { filter: { slug }, update: { $set: { order } } } }))
		)
	} catch (error) {
		console.error('[reorderCategories]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true }
}

/**
 * O'chirish. Kategoriyada mahsulot bo'lsa, ular `moveTo` kategoriyasiga ko'chiriladi —
 * ko'chirish, kuponlarni yangilash va o'chirish bitta tranzaksiyada (yarim yo'lda to'xtab,
 * mahsulot "egasiz" yoki kupon noto'g'ri kategoriyaga bog'langan holda qolmaydi).
 */
export const deleteCategory = async (slug: unknown, moveTo?: unknown): Promise<ActionResult<{ moved: number }>> => {
	await requireAdmin()
	const parsedSlug = slugSchema.safeParse(slug)
	if (!parsedSlug.success) return fail(NOT_FOUND)
	const target = moveTo === undefined || moveTo === null ? null : slugSchema.safeParse(moveTo)
	if (target && (!target.success || target.data === parsedSlug.data)) return fail("Ko'chiriladigan kategoriya noto'g'ri")

	let moved = 0
	let imageKey: string | null = null
	await connectDB()
	const session = await mongoose.startSession()

	try {
		const outcome = await session.withTransaction(async () => {
			const category = await CategoryModel.findOne({ slug: parsedSlug.data }, { image: 1 }).session(session).lean<{
				_id: mongoose.Types.ObjectId
				image?: { key?: string | null } | null
			}>()
			if (!category) return fail(NOT_FOUND)

			const count = await ProductModel.countDocuments({ category: category._id }).session(session)
			let destinationId: mongoose.Types.ObjectId | null = null
			if (count > 0) {
				if (!target?.success) return fail(`Kategoriyada ${count} ta mahsulot bor — ularni qayerga ko'chirishni tanlang`)
				const destination = await CategoryModel.findOne({ slug: target.data }, { _id: 1 }).session(session).lean<{ _id: mongoose.Types.ObjectId }>()
				if (!destination) return fail("Ko'chiriladigan kategoriya topilmadi")
				const result = await ProductModel.updateMany({ category: category._id }, { $set: { category: destination._id } }, { session })
				moved = result.modifiedCount
				destinationId = destination._id
			}

			// Shu kategoriyaga cheklangan kuponlar: mahsulotlar bilan birga yangi kategoriyaga o'tadi.
			// Ko'chirish bo'lmasa va kupon faqat shu kategoriyaga edi — u "barcha kategoriyalar"ga
			// aylanib ketmasligi uchun to'xtatiladi (admin keyin qayta sozlaydi)
			if (destinationId) {
				await CouponModel.updateMany({ categories: category._id }, { $addToSet: { categories: destinationId } }, { session })
			} else {
				await CouponModel.updateMany({ categories: [category._id] }, { $set: { paused: true } }, { session })
			}
			await CouponModel.updateMany({ categories: category._id }, { $pull: { categories: category._id } }, { session })

			await CategoryModel.deleteOne({ _id: category._id }, { session })
			imageKey = imageKeys([category.image])[0] ?? null
			return null
		})
		if (outcome) return outcome
	} catch (error) {
		console.error('[deleteCategory]', error)
		return fail('O‘chirib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring')
	} finally {
		await session.endSession()
	}

	if (imageKey) await releaseImages([imageKey])
	refresh()
	return { ok: true, data: { moved } }
}
