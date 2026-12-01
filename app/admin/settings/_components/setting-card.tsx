'use client'

import { Loader2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface SettingCardProps {
	id?: string
	title: string
	description: ReactNode
	children: ReactNode
	/** Pastki chapdagi izoh */
	hint?: ReactNode
	dirty?: boolean
	onSave?: () => Promise<void> | void
	onReset?: () => void
	tone?: 'default' | 'danger'
	/** O'ng pastki burchakda boshqa amal (Saqlash o'rniga) */
	action?: ReactNode
}

/**
 * Vercel sozlamalari kartasi: sarlavha, tavsif, maydon(lar); pastda izoh va "Saqlash".
 * Saqlash faqat o'zgarish bo'lsa yoqiladi; "Bekor" — boshlang'ich holatga qaytaradi.
 */
const SettingCard = ({ id, title, description, children, hint, dirty = false, onSave, onReset, tone = 'default', action }: SettingCardProps) => {
	const [saving, setSaving] = useState(false)

	return (
		<section id={id} className={cn('scroll-mt-24 overflow-hidden rounded-xl border bg-background', tone === 'danger' && 'border-destructive/40')}>
			<div className='space-y-4 p-5 sm:p-6'>
				<div className='space-y-1'>
					<h2 className='font-space-grotesk text-lg font-bold tracking-tight'>{title}</h2>
					<p className='text-sm text-muted-foreground'>{description}</p>
				</div>
				{children}
			</div>
			<div
				className={cn(
					'flex flex-col gap-3 border-t px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6',
					tone === 'danger' ? 'border-destructive/30 bg-destructive/5' : 'bg-muted/40'
				)}
			>
				<div className='flex min-w-0 items-center gap-2 text-xs text-muted-foreground'>
					{dirty && <span className='size-1.5 shrink-0 rounded-full bg-amber-500' />}
					<span>{dirty ? "Saqlanmagan o'zgarishlar" : hint}</span>
				</div>
				<div className='flex justify-end gap-2'>
					{action}
					{onSave && (
						<>
							{dirty && onReset && (
								<Button variant='ghost' size='sm' onClick={onReset} disabled={saving}>
									Bekor
								</Button>
							)}
							<Button
								size='sm'
								disabled={!dirty || saving}
								onClick={async () => {
									setSaving(true)
									await onSave()
									setSaving(false)
								}}
							>
								{saving && <Loader2 className='animate-spin' />}
								Saqlash
							</Button>
						</>
					)}
				</div>
			</div>
		</section>
	)
}

export default SettingCard
