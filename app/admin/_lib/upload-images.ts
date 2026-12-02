import { uploadCatalogImage } from './upload-actions'

type Uploadable = { url: string; name: string; key?: string; file?: File }
export type UploadedImage = { key?: string; url: string; name: string }

const PARALLEL = 3

/** Bir marta yuklangan fayl qayta yuklanmaydi (masalan, saqlash xato bilan tugab, qayta bosilganda) */
const uploaded = new WeakMap<File, UploadedImage>()

/**
 * Formadagi rasmlarni saqlashga tayyorlaydi: yangi tanlangan fayllar (`file`) serverga yuklanadi
 * (bir vaqtda 3 tadan), qolganlari o'zgarishsiz. Tartib saqlanadi. Birinchi xatoda to'xtaydi.
 */
export const uploadImages = async (
	images: Uploadable[],
	scope: 'product' | 'category'
): Promise<{ ok: true; images: UploadedImage[] } | { ok: false; error: string }> => {
	const result: UploadedImage[] = images.map(image => {
		const done = image.file && uploaded.get(image.file)
		return done ?? { ...(image.key ? { key: image.key } : {}), url: image.url, name: image.name }
	})
	const pending = images.flatMap((image, index) => (image.file && !uploaded.has(image.file) ? [{ index, file: image.file }] : []))

	for (let start = 0; start < pending.length; start += PARALLEL) {
		const batch = pending.slice(start, start + PARALLEL)
		const responses = await Promise.all(
			batch.map(({ file }) => {
				const form = new FormData()
				form.set('file', file)
				form.set('scope', scope)
				return uploadCatalogImage(form).catch(() => ({ ok: false as const, error: `${file.name}: tarmoq xatosi` }))
			})
		)
		for (const [offset, item] of responses.entries()) {
			if (!item.ok) return { ok: false, error: item.error }
			uploaded.set(batch[offset].file, item.data)
			result[batch[offset].index] = item.data
		}
	}

	return { ok: true, images: result }
}

/** Server uchun: yuklangan rasm — faqat kalit va nom, statik rasm — URL va nom */
export const toImageInput = (image: UploadedImage) => (image.key ? { key: image.key, name: image.name } : { url: image.url, name: image.name })
