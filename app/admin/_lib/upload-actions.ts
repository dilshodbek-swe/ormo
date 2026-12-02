'use server'

import { type ActionResult, fail } from '@/lib/action-result'
import { requireAdmin } from '@/lib/auth/require-admin'
import { saveImage, type StoredImage } from '@/lib/storage/images'

/**
 * Bitta rasmni yuklaydi (mahsulot yoki kategoriya uchun). Har bir fayl alohida so'rovda —
 * shunda 10 ta rasm bitta katta so'rovga to'planmaydi va har birining xatosi alohida ko'rinadi.
 * Hajm chegarasi: next.config.ts → `serverActions.bodySizeLimit`.
 */
export const uploadCatalogImage = async (formData: FormData): Promise<ActionResult<StoredImage>> => {
	const admin = await requireAdmin()

	const file = formData.get('file')
	const scope = formData.get('scope')
	if (!(file instanceof File)) return fail('Fayl tanlanmagan')
	if (scope !== 'product' && scope !== 'category') return fail("Noma'lum yuklash turi")

	try {
		const result = await saveImage(file, { uploadedBy: admin.clerkId, scope })
		return result.ok ? { ok: true, data: result.image } : fail(`${file.name}: ${result.error}`)
	} catch (error) {
		console.error('[uploadCatalogImage]', error)
		return fail(`${file.name}: yuklab bo‘lmadi. Qayta urinib ko‘ring`)
	}
}
