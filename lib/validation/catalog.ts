import { z } from 'zod'

/*
 * Katalog Server Action'lari uchun kiruvchi ma'lumot sxemalari. Client'dagi forma tekshiruvi
 * faqat qulaylik uchun — Server Action to'g'ridan-to'g'ri POST bilan ham chaqirilishi mumkin,
 * shuning uchun har bir qiymat serverda shu yerda qayta tekshiriladi.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const OBJECT_ID = /^[a-f0-9]{24}$/
/** `public/images` ichidagi statik fayl (namunaviy katalog rasmlari) */
const STATIC_IMAGE = /^\/images\/(?!.*\.\.)[\w\-./]+\.(?:png|jpe?g|webp|avif)$/i

const MAX_PRICE = 10_000_000_000
const MAX_STOCK = 1_000_000

const text = (max: number) => z.string().trim().max(max, `Ko'pi bilan ${max} belgi`)

export const objectIdSchema = z.string().regex(OBJECT_ID, "Noto'g'ri ID")
export const slugSchema = z
	.string()
	.trim()
	.toLowerCase()
	.min(1, 'Manzilni kiriting')
	.max(60, "Ko'pi bilan 60 belgi")
	.regex(SLUG_PATTERN, 'Faqat kichik lotin harflari, raqam va "-"')

/**
 * Rasm: yoki yuklangan (`key` — GridFS ID, `url` serverda qayta quriladi),
 * yoki `public/images` dagi statik fayl. Boshqa har qanday URL (tashqi sayt, `javascript:`) rad etiladi.
 */
export const imageInputSchema = z.union([
	z.object({ key: objectIdSchema, name: text(200).min(1) }),
	z.object({ key: z.undefined().optional(), url: z.string().regex(STATIC_IMAGE, "Rasm manzili noto'g'ri"), name: text(200).min(1) }),
])
export type ImageInput = z.infer<typeof imageInputSchema>

const amount = (label: string) =>
	z
		.number({ error: `${label} son bo'lishi kerak` })
		.int(`${label} butun son bo'lishi kerak`)
		.max(MAX_PRICE, `${label} juda katta`)

export const PRODUCT_STATUS_VALUES = ['active', 'draft', 'archived'] as const

export const productInputSchema = z
	.object({
		name: text(120).min(2, 'Nomi kamida 2 ta belgi'),
		brand: text(60).min(1, 'Brendni kiriting'),
		category: slugSchema,
		description: text(5000).default(''),
		price: amount('Narx').min(1, "Narx musbat son bo'lishi kerak"),
		/** Chegirmagacha narx; chegirma bo'lmasa — null */
		oldPrice: amount('Eski narx').nullable().default(null),
		stock: z.number().int('Butun son kiriting').min(0, "Manfiy bo'lmasin").max(MAX_STOCK, 'Juda katta'),
		sku: text(40)
			.toUpperCase()
			.regex(/^[A-Z0-9][A-Z0-9\-_.]*$|^$/, 'Faqat lotin harflari, raqam va "-"')
			.default(''),
		status: z.enum(PRODUCT_STATUS_VALUES),
		images: z.array(imageInputSchema).max(10, "Ko'pi bilan 10 ta rasm").default([]),
		specs: z
			.array(z.object({ label: text(60).min(1, 'Nomini kiriting'), value: text(300).min(1, 'Qiymatini kiriting') }))
			.max(30, "Ko'pi bilan 30 ta xususiyat")
			.default([]),
	})
	.superRefine((product, ctx) => {
		if (product.oldPrice !== null && product.oldPrice <= product.price)
			ctx.addIssue({ code: 'custom', path: ['oldPrice'], message: 'Eski narx joriy narxdan katta bo‘lishi kerak' })
		if (product.status === 'active' && product.images.length === 0)
			ctx.addIssue({ code: 'custom', path: ['images'], message: "Faol mahsulotda kamida bitta rasm bo'lishi shart" })

		const seen = new Set<string>()
		for (const spec of product.specs) {
			const key = spec.label.toLowerCase()
			if (seen.has(key)) ctx.addIssue({ code: 'custom', path: ['specs'], message: `«${spec.label}» takrorlangan` })
			seen.add(key)
		}
	})
export type ProductInput = z.input<typeof productInputSchema>
export type ProductValues = z.output<typeof productInputSchema>

export const productStatusSchema = z.enum(PRODUCT_STATUS_VALUES)

export const categoryInputSchema = z
	.object({
		title: text(60).min(2, 'Nomi kamida 2 ta belgi'),
		slug: slugSchema,
		description: text(160).default(''),
		image: imageInputSchema.nullable().default(null),
		visible: z.boolean().default(true),
	})
	.superRefine((category, ctx) => {
		if (category.visible && !category.image)
			ctx.addIssue({ code: 'custom', path: ['image'], message: "Do'konda ko'rinadigan kategoriyaga rasm kerak" })
	})
export type CategoryInput = z.input<typeof categoryInputSchema>
export type CategoryValues = z.output<typeof categoryInputSchema>

/** Zod xatolarini forma uchun `{ maydon: birinchi xabar }` ko'rinishiga keltiradi */
export const fieldErrors = (error: z.ZodError) => {
	const result: Record<string, string> = {}
	for (const issue of error.issues) {
		const field = String(issue.path[0] ?? 'form')
		result[field] ??= issue.message
	}
	return result
}
