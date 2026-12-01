import type { Metadata } from 'next'
import { Suspense } from 'react'

import SettingsView from './_components/settings-view'
import { getIntegrationChecks } from './_lib/integrations'

export const metadata: Metadata = { title: 'Sozlamalar' }

/** Integratsiyalar so'rov vaqtida tekshiriladi — karkas (skelet) darhol ko'rinadi */
const SettingsLoader = async () => {
	const checks = await getIntegrationChecks()
	const checkedAt = new Intl.DateTimeFormat('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Tashkent' }).format(new Date())
	return <SettingsView checks={checks} checkedAt={checkedAt} />
}

const SettingsSkeleton = () => (
	<div aria-hidden className='space-y-6'>
		<div className='space-y-3'>
			<div className='h-3 w-32 animate-pulse rounded bg-muted' />
			<div className='h-12 w-64 animate-pulse rounded bg-muted' />
		</div>
		{[0, 1, 2].map(index => (
			<div key={index} className='h-44 animate-pulse rounded-xl border bg-muted/30' />
		))}
	</div>
)

const AdminSettingsPage = () => (
	<Suspense fallback={<SettingsSkeleton />}>
		<SettingsLoader />
	</Suspense>
)

export default AdminSettingsPage
