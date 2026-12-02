'use client'

import { DatabaseZap, Loader2 } from 'lucide-react'
import { useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'
import { importSampleCatalog } from '../_lib/seed-actions'

/** Bo'sh katalogni do'konning namunaviy kategoriya va mahsulotlari bilan to'ldiradi */
const ImportSampleButton = () => {
	const [pending, startTransition] = useTransition()
	const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

	const run = () =>
		startTransition(async () => {
			setMessage(null)
			const result = await importSampleCatalog()
			setMessage(
				result.ok
					? { ok: true, text: `${result.data.categories} ta kategoriya va ${result.data.products} ta mahsulot qo'shildi` }
					: { ok: false, text: result.error }
			)
		})

	return (
		<div className='flex flex-col items-center gap-2'>
			<Button type='button' variant='outline' onClick={run} disabled={pending}>
				{pending ? <Loader2 className='animate-spin' /> : <DatabaseZap />}
				Namunaviy katalogni import qilish
			</Button>
			{message && (
				<p role='status' className={message.ok ? 'text-xs text-emerald-600 dark:text-emerald-400' : 'text-xs text-destructive'}>
					{message.text}
				</p>
			)}
		</div>
	)
}

export default ImportSampleButton
