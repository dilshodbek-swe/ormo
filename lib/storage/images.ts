import 'server-only'

import mongoose from 'mongoose'

import { connectDB } from '@/lib/db/mongoose'

/*
 * Admin yuklagan rasmlar MongoDB GridFS'da (`images.files` / `images.chunks`) saqlanadi va
 * `/api/images/<id>` orqali beriladi — alohida storage xizmati shart emas. Keyinchalik S3 yoki
 * Cloudinary'ga o'tilsa, faqat shu modul almashtiriladi: qolgan kod `{ key, url }`ga tayanadi.
 */

// `mongodb` drayveri mongoose ichida keladi — alohida paket o'rnatmasdan shu yerdan olamiz
const { GridFSBucket, ObjectId } = mongoose.mongo
type ObjectId = InstanceType<typeof ObjectId>

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024
const BUCKET = 'images'

/** Ruxsat etilgan turlar va fayl boshidagi "sehrli baytlar" — `file.type` brauzerdan keladi, unga ishonmaymiz */
const SIGNATURES: { type: string; test: (bytes: Uint8Array) => boolean }[] = [
	{ type: 'image/jpeg', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
	{ type: 'image/png', test: b => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => b[i] === byte) },
	{ type: 'image/webp', test: b => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' },
	{ type: 'image/avif', test: b => ascii(b, 4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(b, 8, 12)) },
]

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))

export const detectImageType = (bytes: Uint8Array) => SIGNATURES.find(signature => signature.test(bytes))?.type ?? null

export const imageUrl = (key: string) => `/api/images/${key}`

const getBucket = async () => {
	await connectDB()
	const db = mongoose.connection.db
	if (!db) throw new Error('MongoDB ulanmagan')
	return new GridFSBucket(db, { bucketName: BUCKET })
}

const toObjectId = (key: string) => (ObjectId.isValid(key) && String(new ObjectId(key)) === key ? new ObjectId(key) : null)

export type StoredImage = { key: string; url: string; name: string }

/** Fayl nomidan yo'l va boshqaruv belgilarini olib tashlaydi */
const cleanName = (name: string) =>
	(name.split(/[\\/]/).pop() ?? 'rasm')
		.replace(/[\u0000-\u001f\u007f]/g, '')
		.trim()
		.slice(0, 120) || 'rasm'

export type SaveImageResult = { ok: true; image: StoredImage } | { ok: false; error: string }

/** Faylni tekshiradi (hajm, haqiqiy turi) va GridFS'ga yozadi */
export const saveImage = async (file: File, meta: { uploadedBy: string; scope: 'product' | 'category' }): Promise<SaveImageResult> => {
	if (file.size === 0) return { ok: false, error: "Fayl bo'sh" }
	if (file.size > IMAGE_MAX_BYTES) return { ok: false, error: 'Rasm 5 MB dan oshmasin' }

	const bytes = new Uint8Array(await file.arrayBuffer())
	const contentType = detectImageType(bytes)
	if (!contentType) return { ok: false, error: 'Faqat JPG, PNG, WebP yoki AVIF' }

	const name = cleanName(file.name)
	const bucket = await getBucket()
	const id = new ObjectId()

	await new Promise<void>((resolve, reject) => {
		const stream = bucket.openUploadStreamWithId(id, name, {
			metadata: { contentType, uploadedBy: meta.uploadedBy, scope: meta.scope, size: bytes.byteLength },
		})
		stream.once('finish', () => resolve())
		stream.once('error', reject)
		stream.end(Buffer.from(bytes))
	})

	const key = String(id)
	return { ok: true, image: { key, url: imageUrl(key), name } }
}

export const imageExists = async (key: string) => {
	const id = toObjectId(key)
	if (!id) return false
	const bucket = await getBucket()
	return (await bucket.find({ _id: id }, { limit: 1, projection: { _id: 1 } }).toArray()).length > 0
}

/** Faqat mavjud kalitlarni qaytaradi (client yuborgan, lekin bazada yo'q kalitlarni rad etish uchun) */
export const existingImageKeys = async (keys: string[]) => {
	const ids = keys.map(toObjectId).filter((id): id is ObjectId => id !== null)
	if (!ids.length) return new Set<string>()
	const bucket = await getBucket()
	const found = await bucket.find({ _id: { $in: ids } }, { projection: { _id: 1 } }).toArray()
	return new Set(found.map(file => String(file._id)))
}

export const openImage = async (key: string) => {
	const id = toObjectId(key)
	if (!id) return null
	const bucket = await getBucket()
	const [file] = await bucket.find({ _id: id }, { limit: 1 }).toArray()
	if (!file) return null
	return {
		contentType: String(file.metadata?.contentType ?? 'application/octet-stream'),
		length: file.length,
		uploadDate: file.uploadDate,
		stream: () => bucket.openDownloadStream(id),
	}
}

/** Rasmlarni o'chiradi; topilmaganlari jimgina o'tkazib yuboriladi */
export const deleteImages = async (keys: string[]) => {
	const ids = [...new Set(keys)].map(toObjectId).filter((id): id is ObjectId => id !== null)
	if (!ids.length) return
	const bucket = await getBucket()
	await Promise.all(
		ids.map(id =>
			bucket.delete(id).catch((error: unknown) => {
				if (!(error instanceof Error && /not found/i.test(error.message))) throw error
			})
		)
	)
}
