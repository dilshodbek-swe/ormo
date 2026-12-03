import type { Metadata } from 'next'
import { Suspense } from 'react'

import CouponsView from './_components/coupons-view'
import { getAdminCoupons } from './_lib/queries'

export const metadata: Metadata = { title: 'Kuponlar' }

/** Bazadan o'qish so'rov vaqtida — karkas (skelet) darhol ko'rinadi */
const CouponsLoader = async () => {
	const { coupons, categories } = await getAdminCoupons()
	return <CouponsView coupons={coupons} categories={categories} />
}

const CouponsSkeleton = () => (
	<div aria-hidden className='space-y-6'>
		<div className='space-y-3'>
			<div className='h-3 w-40 animate-pulse rounded bg-muted' />
			<div className='h-12 w-72 max-w-full animate-pulse rounded bg-muted' />
		</div>
		<div className='h-24 animate-pulse rounded-xl border bg-muted/30' />
		<div className='h-9 animate-pulse rounded-lg bg-muted/40' />
		<div className='grid gap-4 xl:grid-cols-2'>
			{[0, 1, 2, 3].map(index => (
				<div key={index} className='h-44 animate-pulse rounded-xl border bg-muted/30' />
			))}
		</div>
	</div>
)

const AdminCouponsPage = () => (
	<Suspense fallback={<CouponsSkeleton />}>
		<CouponsLoader />
	</Suspense>
)

export default AdminCouponsPage
