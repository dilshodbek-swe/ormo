/**
 * Server Action natijasi. Kutilgan xatolar (validatsiya, band slug va h.k.) `throw` qilinmaydi —
 * client ularni forma ichida ko'rsatadi. `fields` — maydon nomi → xabar.
 */
export type ActionResult<T = undefined> =
	| (T extends undefined ? { ok: true; data?: undefined } : { ok: true; data: T })
	| { ok: false; error: string; fields?: Record<string, string> }

export const fail = (error: string, fields?: Record<string, string>) => ({ ok: false as const, error, fields })

export const SAVE_FAILED = 'Saqlab bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring'
