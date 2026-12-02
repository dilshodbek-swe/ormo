import type { Metadata } from 'next'
import { Suspense } from 'react'

import CategoriesView from './_components/categories-view'
import { getAdminCategories } from './_lib/queries'

export const metadata: Metadata = { title: 'Kategoriyalar' }

/** Bazadan o'qish so'rov vaqtida — karkas (skelet) darhol ko'rinadi */
const CategoriesLoader = async () => {
	const data = await getAdminCategories()
	return <CategoriesView {...data} />
}

const CategoriesSkeleton = () => (
	<div aria-hidden className='space-y-6'>
		<div className='space-y-3'>
			<div className='h-3 w-40 animate-pulse rounded bg-muted' />
			<div className='h-12 w-80 max-w-full animate-pulse rounded bg-muted' />
		</div>
		<div className='grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]'>
			<div className='space-y-3'>
				{[0, 1, 2, 3].map(index => (
					<div key={index} className='h-24 animate-pulse rounded-xl border bg-muted/30' />
				))}
			</div>
			<div className='h-72 animate-pulse rounded-xl border bg-muted/30' />
		</div>
	</div>
)

const AdminCategoriesPage = () => (
	<Suspense fallback={<CategoriesSkeleton />}>
		<CategoriesLoader />
	</Suspense>
)

export default AdminCategoriesPage
