'use server'

import type { Types } from 'mongoose'
import { refresh } from 'next/cache'

import { type ActionResult, fail, SAVE_FAILED } from '@/lib/action-result'
import { requireAdmin } from '@/lib/auth/require-admin'
import { duplicateKeyField } from '@/lib/db/catalog'
import { CategoryModel } from '@/lib/db/models/category'
import { CouponModel } from '@/lib/db/models/coupon'
import { connectDB } from '@/lib/db/mongoose'
import { fieldErrors, objectIdSchema } from '@/lib/validation/catalog'
import { couponInputSchema, type CouponValues } from '@/lib/validation/coupon'

/*
 * Kuponlar CRUD. Har bir amalda admin huquqi va kiruvchi ma'lumot qayta tekshiriladi.
 * Statistika maydonlari (`uses`, `discountGiven`, `revenue`) bu yerda o'zgartirilmaydi —
 * ular buyurtmalar tomonidan yangilanadi.
 */

const NOT_FOUND = 'Kupon topilmadi — u o‘chirilgan bo‘lishi mumkin'
const codeTaken = (code: string) => fail(`${code} allaqachon bor`, { code: `«${code}» allaqachon bor` })

/** Do'kon vaqti (Asia/Tashkent) bo'yicha bugungi kun: "YYYY-MM-DD" */
const storeToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())

/** Formadan kelgan qiymatlar → hujjat maydonlari (kategoriya slug'lari `_id`ga) */
const toDocument = async (values: CouponValues) => {
	const slugs = [...new Set(values.categories)]
	const categories = slugs.length
		? await CategoryModel.find({ slug: { $in: slugs } }, { _id: 1 }).lean<{ _id: Types.ObjectId }[]>()
		: []
	if (categories.length !== slugs.length)
		return fail('Kategoriya topilmadi', { categories: 'Tanlangan kategoriya o‘chirilgan — ro‘yxatni yangilang' })

	return { ok: true as const, fields: { ...values, categories: categories.map(category => category._id) } }
}

const saveError = (error: unknown, code: string, scope: string) => {
	if (duplicateKeyField(error) === 'code') return codeTaken(code)
	console.error(scope, error)
	return fail(SAVE_FAILED)
}

export const createCoupon = async (input: unknown): Promise<ActionResult<{ id: string }>> => {
	await requireAdmin()
	const parsed = couponInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))

	try {
		await connectDB()
		if (await CouponModel.exists({ code: parsed.data.code })) return codeTaken(parsed.data.code)
		const document = await toDocument(parsed.data)
		if (!document.ok) return document

		const created = await CouponModel.create(document.fields)
		refresh()
		return { ok: true, data: { id: String(created._id) } }
	} catch (error) {
		return saveError(error, parsed.data.code, '[createCoupon]')
	}
}

export const updateCoupon = async (id: unknown, input: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const couponId = objectIdSchema.safeParse(id)
	if (!couponId.success) return fail(NOT_FOUND)
	const parsed = couponInputSchema.safeParse(input)
	if (!parsed.success) return fail("Formadagi xatolarni to'g'rilang", fieldErrors(parsed.error))
	const { maxUses, code } = parsed.data

	try {
		await connectDB()
		if (await CouponModel.exists({ code, _id: { $ne: couponId.data } })) return codeTaken(code)
		const document = await toDocument(parsed.data)
		if (!document.ok) return document

		// Limit allaqachon ishlatilganidan kam bo'lmasin — shart filtrda, shunda shu orada
		// buyurtma kelib qolsa ham tekshiruv va yozuv bitta atomik amal bo'ladi
		const result = await CouponModel.updateOne(
			{ _id: couponId.data, ...(maxUses !== null ? { uses: { $lte: maxUses } } : {}) },
			{ $set: document.fields },
			{ runValidators: true }
		)
		if (!result.matchedCount) {
			const current = await CouponModel.findById(couponId.data, { uses: 1 }).lean<{ uses?: number }>()
			if (!current) return fail(NOT_FOUND)
			const message = `Allaqachon ${current.uses ?? 0} marta ishlatilgan`
			return fail(message, { maxUses: message })
		}
	} catch (error) {
		return saveError(error, code, '[updateCoupon]')
	}

	refresh()
	return { ok: true }
}

/** Nusxa: yangi kod, to'xtatilgan holatda, statistika noldan, bugundan boshlanadi */
export const duplicateCoupon = async (id: unknown): Promise<ActionResult<{ code: string }>> => {
	await requireAdmin()
	const couponId = objectIdSchema.safeParse(id)
	if (!couponId.success) return fail(NOT_FOUND)

	try {
		await connectDB()
		const source = await CouponModel.findById(couponId.data)
			.select('-_id -__v -createdAt -updatedAt -uses -discountGiven -revenue')
			.lean()
		if (!source) return fail(NOT_FOUND)

		const base = source.code.slice(0, 21)
		let code = ''
		for (let index = 2; index < 100 && !code; index++) {
			const candidate = `${base}-${index}`
			if (!(await CouponModel.exists({ code: candidate }))) code = candidate
		}
		if (!code) return fail('Bo‘sh kod topilmadi — kuponni qo‘lda yarating')

		const today = storeToday()
		await CouponModel.create({
			...source,
			code,
			paused: true,
			startsAt: today,
			endsAt: source.endsAt && source.endsAt < today ? null : source.endsAt,
		})
		refresh()
		return { ok: true, data: { code } }
	} catch (error) {
		console.error('[duplicateCoupon]', error)
		return fail(SAVE_FAILED)
	}
}

export const setCouponPaused = async (id: unknown, paused: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const couponId = objectIdSchema.safeParse(id)
	if (!couponId.success || typeof paused !== 'boolean') return fail(NOT_FOUND)

	try {
		await connectDB()
		const result = await CouponModel.updateOne({ _id: couponId.data }, { $set: { paused } })
		if (!result.matchedCount) return fail(NOT_FOUND)
	} catch (error) {
		console.error('[setCouponPaused]', error)
		return fail(SAVE_FAILED)
	}

	refresh()
	return { ok: true }
}

/** O'chirish. Ishlatilgan kupon ham o'chiriladi — buyurtmalar kod va chegirmani o'zida saqlaydi */
export const deleteCoupon = async (id: unknown): Promise<ActionResult> => {
	await requireAdmin()
	const couponId = objectIdSchema.safeParse(id)
	if (!couponId.success) return fail(NOT_FOUND)

	try {
		await connectDB()
		await CouponModel.deleteOne({ _id: couponId.data })
	} catch (error) {
		console.error('[deleteCoupon]', error)
		return fail('O‘chirib bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring')
	}

	refresh()
	return { ok: true }
}
