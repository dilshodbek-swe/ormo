import { z } from 'zod'

import { slugSchema } from './catalog'

/*
 * Kupon Server Action'lari uchun kiruvchi ma'lumot sxemasi. Client formasi bilan bir xil
 * qoidalar — lekin serverda qayta tekshiriladi (Server Action to'g'ridan-to'g'ri POST bilan
 * ham chaqirilishi mumkin).
 */

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const MAX_AMOUNT = 10_000_000_000

const day = (message: string) =>
	z
		.string()
		.regex(DAY, message)
		// 2026-02-31 kabi mavjud bo'lmagan kunlarni ham rad etadi (Date ularni keyingi oyga o'tkazib yuboradi)
		.refine(value => new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value, message)

export const couponCodeSchema = z
	.string()
	.trim()
	.toUpperCase()
	.min(3, 'Kod kamida 3 belgi')
	.max(24, "Ko'pi bilan 24 belgi")
	.regex(/^[A-Z0-9-]+$/, 'Faqat lotin harflari, raqam va "-"')

export const couponInputSchema = z
	.object({
		code: couponCodeSchema,
		description: z.string().trim().max(200, "Ko'pi bilan 200 belgi").default(''),
		type: z.enum(['percent', 'fixed']),
		value: z.number({ error: 'Son kiriting' }).int('Butun son kiriting').min(1, 'Musbat butun son kiriting').max(MAX_AMOUNT, 'Juda katta'),
		minOrder: z.number().int('Butun son kiriting').min(0, "Manfiy bo'lmasin").max(MAX_AMOUNT, 'Juda katta').default(0),
		maxUses: z.number().int('Butun son kiriting').min(1, 'Kamida 1').max(10_000_000, 'Juda katta').nullable().default(null),
		onePerCustomer: z.boolean().default(true),
		firstOrderOnly: z.boolean().default(false),
		/** Kategoriya slug'lari; bo'sh — barcha kategoriyalar */
		categories: z.array(slugSchema).max(100).default([]),
		startsAt: day("Sana noto'g'ri"),
		endsAt: day("Sana noto'g'ri").nullable().default(null),
		paused: z.boolean().default(false),
	})
	.superRefine((coupon, ctx) => {
		if (coupon.type === 'percent' && coupon.value > 90) ctx.addIssue({ code: 'custom', path: ['value'], message: 'Foiz 90 dan oshmasin' })
		if (coupon.type === 'fixed' && coupon.value < 1000) ctx.addIssue({ code: 'custom', path: ['value'], message: "Kamida 1 000 so'm" })
		if (coupon.type === 'fixed' && coupon.minOrder > 0 && coupon.value >= coupon.minOrder)
			ctx.addIssue({ code: 'custom', path: ['minOrder'], message: 'Chegirmadan katta bo‘lishi kerak' })
		if (coupon.endsAt && coupon.endsAt < coupon.startsAt)
			ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Boshlanishdan oldin bo‘lmasin' })
	})

export type CouponInput = z.input<typeof couponInputSchema>
export type CouponValues = z.output<typeof couponInputSchema>
