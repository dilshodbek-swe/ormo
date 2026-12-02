import type { Metadata } from 'next'
import { Suspense } from 'react'

import ProductsView from './_components/products-view'
import { getAdminCatalog } from './_lib/queries'

export const metadata: Metadata = { title: 'Mahsulotlar' }

/** Bazadan o'qish so'rov vaqtida — karkas (skelet) darhol ko'rinadi */
const ProductsLoader = async () => {
	const { products, categories } = await getAdminCatalog()
	return <ProductsView products={products} categories={categories} />
}

const ProductsSkeleton = () => (
	<div aria-hidden className='space-y-6'>
		<div className='space-y-3'>
			<div className='h-3 w-40 animate-pulse rounded bg-muted' />
			<div className='h-12 w-72 max-w-full animate-pulse rounded bg-muted' />
		</div>
		<div className='h-24 animate-pulse rounded-xl border bg-muted/30' />
		<div className='h-10 animate-pulse rounded-lg bg-muted/40' />
		<div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
			{[0, 1, 2, 3, 4, 5].map(index => (
				<div key={index} className='aspect-[4/5] animate-pulse rounded-xl border bg-muted/30' />
			))}
		</div>
	</div>
)

const AdminProductsPage = () => (
	<Suspense fallback={<ProductsSkeleton />}>
		<ProductsLoader />
	</Suspense>
)

export default AdminProductsPage
