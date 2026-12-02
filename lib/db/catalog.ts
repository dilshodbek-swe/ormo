import 'server-only'

import { existingImageKeys, deleteImages, imageUrl } from '@/lib/storage/images'
import { slugify } from '@/lib/utils'
import type { ImageInput } from '@/lib/validation/catalog'
import { CategoryModel } from './models/category'
import { ProductModel } from './models/product'

/*
 * Katalog (mahsulot + kategoriya) uchun umumiy server yordamchilari: rasmlarni tekshirish,
 * ishlatilmay qolgan rasmlarni tozalash, takrorlanmas slug va Mongo xatolarini tushunish.
 */

export type StoredImage = { url: string; name: string; key?: string }

/**
 * Client yuborgan rasmlarni saqlashga tayyorlaydi: yuklangan rasm GridFS'da haqiqatan bormi —
 * tekshiriladi va URL serverda quriladi (client yuborgan URL'ga ishonilmaydi).
 */
export const resolveImages = async (inputs: ImageInput[]): Promise<{ ok: true; images: StoredImage[] } | { ok: false; error: string }> => {
	const keys = inputs.flatMap(image => ('url' in image ? [] : [image.key]))
	const found = await existingImageKeys(keys)
	if (keys.some(key => !found.has(key))) return { ok: false, error: 'Rasm topilmadi — uni qaytadan yuklang' }

	return {
		ok: true,
		images: inputs.map(image => ('url' in image ? { url: image.url, name: image.name } : { key: image.key, url: imageUrl(image.key), name: image.name })),
	}
}

export const imageKeys = (images: ({ key?: string | null } | null | undefined)[]) =>
	images.flatMap(image => (image?.key ? [image.key] : []))

/**
 * Boshqa hech bir mahsulot yoki kategoriyada ishlatilmayotgan rasmlarni GridFS'dan o'chiradi.
 * (Nusxa olingan mahsulot asl mahsulot bilan bir xil rasmlarni ishlatadi.) Xato bo'lsa — faqat log:
 * asosiy amal allaqachon bajarilgan, qolgan fayl keyinroq tozalanishi mumkin.
 */
export const releaseImages = async (keys: string[]) => {
	const unique = [...new Set(keys)]
	if (!unique.length) return

	try {
		const [inProducts, inCategories] = await Promise.all([
			ProductModel.distinct('images.key', { 'images.key': { $in: unique } }),
			CategoryModel.distinct('image.key', { 'image.key': { $in: unique } }),
		])
		const used = new Set([...inProducts, ...inCategories].map(String))
		await deleteImages(unique.filter(key => !used.has(key)))
	} catch (error) {
		console.error('[releaseImages]', error)
	}
}

/** Mahsulot uchun takrorlanmas slug: "sony-alpha-a6400", band bo'lsa "...-2", "...-3" */
export const uniqueProductSlug = async (source: string, exceptId?: string) => {
	const base = slugify(source).slice(0, 100).replace(/-+$/, '') || 'mahsulot'
	const taken = new Set(
		(
			await ProductModel.find(
				{ slug: { $regex: `^${base}(?:-\\d+)?$` }, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
				{ slug: 1 }
			).lean<{ slug: string }[]>()
		).map(item => item.slug)
	)
	if (!taken.has(base)) return base
	for (let index = 2; ; index++) if (!taken.has(`${base}-${index}`)) return `${base}-${index}`
}

/** MongoDB'ning takrorlanmas indeks xatosi (E11000) bo'lsa — qaysi maydon band ekanini qaytaradi */
export const duplicateKeyField = (error: unknown) => {
	if (typeof error !== 'object' || error === null || (error as { code?: unknown }).code !== 11000) return null
	const pattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern
	return pattern ? (Object.keys(pattern)[0] ?? 'unknown') : 'unknown'
}
