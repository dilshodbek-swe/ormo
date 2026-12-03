import 'server-only'

import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from 'mongoose'

export const COUPON_TYPES = ['percent', 'fixed'] as const
/** Mijoz kiritadigan kod: katta lotin harflari, raqam va "-" */
export const COUPON_CODE_PATTERN = /^[A-Z0-9-]{3,24}$/
/** Kunlar do'kon vaqtida (Asia/Tashkent) "YYYY-MM-DD" ko'rinishida — vaqt zonasi siljishisiz solishtiriladi */
export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const wholeNumber = { validator: Number.isInteger, message: '{PATH} butun son bo‘lishi kerak' }

/**
 * Promo-kod. Holat (faol/rejalashtirilgan/to'xtatilgan/limit tugagan/muddati o'tgan) saqlanmaydi —
 * `paused`, sanalar va `uses`/`maxUses` dan hisoblanadi. `uses`, `discountGiven`, `revenue` —
 * buyurtmalar tomonidan `$inc` bilan yangilanadi (admin formasi ularga tegmaydi).
 */
const couponSchema = new Schema(
	{
		code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: COUPON_CODE_PATTERN },
		description: { type: String, trim: true, default: '', maxlength: 200 },
		type: { type: String, enum: COUPON_TYPES, required: true },
		/** percent — foiz (1–90), fixed — so'm */
		value: {
			type: Number,
			required: true,
			min: 1,
			validate: [
				wholeNumber,
				{
					validator(this: { type?: string }, value: number) {
						// update so'rovlarida `this` hujjat emas — u yerda tekshiruv Zod'da
						return this?.type !== 'percent' || value <= 90
					},
					message: 'Foiz 90 dan oshmasin',
				},
			],
		},
		/** Minimal buyurtma summasi, so'm (0 — cheklovsiz) */
		minOrder: { type: Number, default: 0, min: 0, validate: wholeNumber },
		/** Umumiy ishlatish limiti (null — cheklovsiz) */
		maxUses: {
			type: Number,
			default: null,
			min: 1,
			validate: { validator: (value: number | null) => value === null || Number.isInteger(value), message: 'Limit butun son bo‘lishi kerak' },
		},
		onePerCustomer: { type: Boolean, default: true },
		firstOrderOnly: { type: Boolean, default: false },
		/** Bo'sh — barcha kategoriyalarga */
		categories: { type: [{ type: Schema.Types.ObjectId, ref: 'Category' }], default: [] },
		startsAt: { type: String, required: true, match: DAY_PATTERN },
		endsAt: {
			type: String,
			default: null,
			match: DAY_PATTERN,
			validate: {
				validator(this: { startsAt?: string }, value: string | null) {
					return !value || typeof this?.startsAt !== 'string' || value >= this.startsAt
				},
				message: 'Tugash sanasi boshlanishdan oldin bo‘lmasin',
			},
		},
		paused: { type: Boolean, default: false },
		uses: { type: Number, default: 0, min: 0, validate: wholeNumber },
		discountGiven: { type: Number, default: 0, min: 0 },
		revenue: { type: Number, default: 0, min: 0 },
	},
	{ timestamps: true }
)

// Savatda kodni tekshirish: kod bo'yicha (unique) + amal qilayotganlarni tanlash
couponSchema.index({ paused: 1, startsAt: 1, endsAt: 1 })
// Kategoriya o'chirilganda unga bog'langan kuponlarni topish
couponSchema.index({ categories: 1 })

export type Coupon = InferSchemaType<typeof couponSchema>
export type CouponDocument = HydratedDocument<Coupon>

export const CouponModel = (models.Coupon as Model<Coupon> | undefined) ?? model<Coupon>('Coupon', couponSchema)
