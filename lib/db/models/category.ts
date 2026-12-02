import 'server-only'

import { type HydratedDocument, type InferSchemaType, type Model, model, models, Schema } from 'mongoose'

/** URL'dagi nom: faqat kichik lotin harflari, raqam va "-" (masalan `action-cameras`) */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const CATEGORY_DESCRIPTION_LIMIT = 160

/**
 * Rasm: `key` — GridFS'dagi fayl ID'si (admin yuklagan rasm). `key` bo'lmasa — `public/`dagi
 * statik fayl (`/images/...`). Mahsulot rasmlari ham shu shaklda.
 */
export const imageSchema = new Schema(
	{
		url: { type: String, required: true, trim: true },
		name: { type: String, required: true, trim: true, maxlength: 200 },
		key: { type: String, trim: true },
	},
	{ _id: false }
)

/**
 * Kategoriya. `slug` — do'kondagi manzil (/catalog?category=<slug>), `order` — bosh sahifa va
 * katalogdagi tartib (kichigi oldinda). Mahsulotlar kategoriyaga `_id` orqali bog'lanadi, shuning
 * uchun slug o'zgarsa mahsulotlarni ko'chirish shart emas.
 */
const categorySchema = new Schema(
	{
		slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60, match: SLUG_PATTERN },
		title: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
		description: { type: String, trim: true, default: '', maxlength: CATEGORY_DESCRIPTION_LIMIT },
		image: { type: imageSchema, default: null },
		visible: { type: Boolean, default: true, index: true },
		order: { type: Number, required: true, default: 0, index: true },
	},
	{ timestamps: true }
)

export type Category = InferSchemaType<typeof categorySchema>
export type CategoryDocument = HydratedDocument<Category>

export const CategoryModel = (models.Category as Model<Category> | undefined) ?? model<Category>('Category', categorySchema)
