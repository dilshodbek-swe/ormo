import 'server-only'

import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from 'mongoose'

import { imageSchema, SLUG_PATTERN } from './category'

export const PRODUCT_STATUSES = ['active', 'draft', 'archived'] as const
export const PRODUCT_LIMITS = {
	images: 10,
	specs: 30,
	/** So'mda — xato bilan qo'shilgan ortiqcha nol'larni ushlab qoladi */
	maxPrice: 10_000_000_000,
	maxStock: 1_000_000,
} as const

const specSchema = new Schema(
	{
		label: { type: String, required: true, trim: true, maxlength: 60 },
		value: { type: String, required: true, trim: true, maxlength: 300 },
	},
	{ _id: false }
)

const isWholeAmount = { validator: Number.isInteger, message: '{PATH} butun son bo‘lishi kerak' }

/**
 * Mahsulot. Narxlar so'mda, butun son. `oldPrice` — chegirmagacha narx (chegirma yo'q bo'lsa
 * `price` bilan teng). `slug` — do'kondagi manzil (/shop/<slug>), birinchi rasm — asosiy (cover).
 */
const productSchema = new Schema(
	{
		slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120, match: SLUG_PATTERN },
		name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
		brand: { type: String, required: true, trim: true, maxlength: 60 },
		category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
		description: { type: String, trim: true, default: '', maxlength: 5000 },
		price: { type: Number, required: true, min: 1, max: PRODUCT_LIMITS.maxPrice, validate: isWholeAmount },
		oldPrice: {
			type: Number,
			required: true,
			max: PRODUCT_LIMITS.maxPrice,
			validate: [
				isWholeAmount,
				{
					validator(this: { price?: number }, value: number) {
						// update so'rovlarida `this` hujjat emas — u yerda tekshiruv Zod'da
						return typeof this?.price !== 'number' || value >= this.price
					},
					message: 'Eski narx joriy narxdan kichik bo‘lmasin',
				},
			],
		},
		stock: { type: Number, required: true, default: 0, min: 0, max: PRODUCT_LIMITS.maxStock, validate: isWholeAmount },
		/** Ombor kodi; bo'sh bo'lishi mumkin, to'ldirilsa — takrorlanmas */
		sku: { type: String, trim: true, uppercase: true, maxlength: 40 },
		status: { type: String, enum: PRODUCT_STATUSES, default: 'draft', index: true },
		images: {
			type: [imageSchema],
			default: [],
			validate: { validator: (list: unknown[]) => list.length <= PRODUCT_LIMITS.images, message: `Ko'pi bilan ${PRODUCT_LIMITS.images} ta rasm` },
		},
		specs: {
			type: [specSchema],
			default: [],
			validate: { validator: (list: unknown[]) => list.length <= PRODUCT_LIMITS.specs, message: `Ko'pi bilan ${PRODUCT_LIMITS.specs} ta xususiyat` },
		},
	},
	{ timestamps: true }
)

// SKU faqat to'ldirilgan bo'lsa takrorlanmas (bo'sh/yo'q SKU'lar ko'p bo'lishi mumkin)
productSchema.index({ sku: 1 }, { unique: true, partialFilterExpression: { sku: { $type: 'string', $gt: '' } } })
// Do'kon katalogi: kategoriya bo'yicha faol mahsulotlar, yangisi oldin
productSchema.index({ status: 1, category: 1, createdAt: -1 })
// Rasm o'chirilganda boshqa joyda ishlatilmayotganini tez tekshirish uchun
productSchema.index({ 'images.key': 1 }, { sparse: true })
productSchema.index({ name: 'text', brand: 'text', sku: 'text' }, { weights: { name: 5, brand: 3, sku: 1 } })

export type Product = InferSchemaType<typeof productSchema>
export type ProductStatusValue = (typeof PRODUCT_STATUSES)[number]
export type ProductDocument = HydratedDocument<Product>

export const ProductModel = (models.Product as Model<Product> | undefined) ?? model<Product>('Product', productSchema)
