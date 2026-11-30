import type { Metadata } from 'next'

import SubscribersView from './_components/subscribers-view'

export const metadata: Metadata = { title: 'Obunachilar' }

const AdminSubscribersPage = () => <SubscribersView />

export default AdminSubscribersPage
