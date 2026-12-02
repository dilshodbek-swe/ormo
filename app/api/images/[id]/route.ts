import { Readable } from 'node:stream'

import { openImage } from '@/lib/storage/images'

/**
 * GridFS'dagi rasmni beradi. Har bir yuklash yangi ID oladi va fayl hech qachon o'zgarmaydi —
 * shuning uchun brauzer va CDN uni bir yilga keshlashi mumkin (`immutable`).
 */
export const GET = async (request: Request, { params }: RouteContext<'/api/images/[id]'>) => {
	const { id } = await params

	try {
		const image = await openImage(id)
		if (!image) return new Response('Topilmadi', { status: 404 })

		const etag = `"${id}"`
		const headers = {
			'Content-Type': image.contentType,
			'Cache-Control': 'public, max-age=31536000, immutable',
			ETag: etag,
			'X-Content-Type-Options': 'nosniff',
		}
		if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers })

		return new Response(Readable.toWeb(image.stream()) as ReadableStream, {
			headers: { ...headers, 'Content-Length': String(image.length) },
		})
	} catch (error) {
		console.error('[api/images]', id, error)
		return new Response('Server xatosi', { status: 500 })
	}
}
