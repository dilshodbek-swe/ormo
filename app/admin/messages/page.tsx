import type { Metadata } from 'next'

import MessagesView from './_components/messages-view'

export const metadata: Metadata = { title: 'Xabarlar' }

const AdminMessagesPage = () => <MessagesView />

export default AdminMessagesPage
