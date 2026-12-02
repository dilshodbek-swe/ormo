'use client'

import { Check, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

export type Toast = { id: number; text: string; tone: 'success' | 'error' }

/** Pastki burchakdagi qisqa xabar: muvaffaqiyat 3 soniya, xato 5 soniya ko'rinadi */
export const useToast = () => {
	const [toast, setToast] = useState<Toast | null>(null)

	useEffect(() => {
		if (!toast) return
		const timer = setTimeout(() => setToast(null), toast.tone === 'error' ? 5000 : 3200)
		return () => clearTimeout(timer)
	}, [toast])

	const notify = useCallback((text: string, tone: Toast['tone'] = 'success') => setToast({ id: Date.now(), text, tone }), [])
	const dismiss = useCallback(() => setToast(null), [])

	return { toast, notify, dismiss }
}

const AdminToast = ({ toast, onClose }: { toast: Toast | null; onClose: () => void }) =>
	toast && (
		<div
			key={toast.id}
			role={toast.tone === 'error' ? 'alert' : 'status'}
			className='fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-sm animate-in items-center gap-2.5 rounded-xl border bg-foreground px-4 py-3 text-sm text-background shadow-2xl fade-in slide-in-from-bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6'
		>
			<span
				className={cn(
					'flex size-5 shrink-0 items-center justify-center rounded-full text-white',
					toast.tone === 'error' ? 'bg-destructive' : 'bg-emerald-500'
				)}
			>
				{toast.tone === 'error' ? <X className='size-3' /> : <Check className='size-3' />}
			</span>
			<span className='min-w-0 flex-1 truncate' title={toast.text}>
				{toast.text}
			</span>
			{toast.tone === 'error' && (
				<button type='button' onClick={onClose} aria-label='Yopish' className='text-background/60 hover:text-background'>
					<X className='size-3.5' />
				</button>
			)}
		</div>
	)

export default AdminToast
