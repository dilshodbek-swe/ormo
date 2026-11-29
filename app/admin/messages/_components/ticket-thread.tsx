'use client'

import { Archive, ArchiveRestore, Mail, NotebookPen, Phone, PhoneCall, Send } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'
import { isEmail, REPLY_TEMPLATES, STATUS_META, type ThreadEntry, type Ticket } from '../_lib/messages'
import { SlaBadge } from './ticket-list'

export interface TicketActions {
	onSend: (id: string, entry: Pick<ThreadEntry, 'kind' | 'text'>) => void
	onClose: (id: string) => void
	onReopen: (id: string) => void
}

const KIND_META: Record<ThreadEntry['kind'], { label: string; icon: typeof Mail }> = {
	message: { label: 'Formadan', icon: Mail },
	email: { label: 'Email yuborildi', icon: Mail },
	call: { label: "Qo'ng'iroq qaydi", icon: PhoneCall },
	note: { label: 'Ichki izoh', icon: NotebookPen },
}

/** Yozishma: mijoz xabarlari chapda, bizniki o'ngda; ichki izohlar — sariq, faqat jamoaga */
const TicketThread = ({ ticket, actions }: { ticket: Ticket; actions: TicketActions }) => {
	const email = isEmail(ticket.contact)

	return (
		<div className='flex h-full min-h-0 flex-col'>
			<div className='space-y-2 border-b p-4 pr-12 lg:pr-4'>
				<div className='flex items-center gap-2'>
					<span className='font-mono text-xs text-muted-foreground'>#{ticket.id}</span>
					<span className='rounded-md border px-1.5 text-[11px]'>{ticket.topic}</span>
					<span className='ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px]'>
						<span className={cn('size-1.5 rounded-full', STATUS_META[ticket.status].dot)} />
						{STATUS_META[ticket.status].label}
					</span>
				</div>
				<div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
					<h2 className='font-space-grotesk text-lg font-bold tracking-tight'>{ticket.name}</h2>
					<a
						href={email ? `mailto:${ticket.contact}?subject=${encodeURIComponent(`Ormo · #${ticket.id}`)}` : `tel:${ticket.contact.replace(/\s/g, '')}`}
						className='inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline'
					>
						{email ? <Mail className='size-3.5' /> : <Phone className='size-3.5' />}
						{ticket.contact}
					</a>
					<SlaBadge ticket={ticket} />
				</div>
			</div>

			<ol className='flex-1 space-y-4 overflow-y-auto bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[16px_16px] p-4'>
				{ticket.thread.map(entry => {
					const mine = entry.from === 'admin'
					const Icon = KIND_META[entry.kind].icon
					return (
						<li key={entry.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
							<div
								className={cn(
									'max-w-[85%] space-y-1.5 rounded-2xl px-4 py-3 text-sm shadow-sm',
									entry.kind === 'note'
										? 'rounded-br-md border border-dashed border-amber-500/40 bg-amber-500/10'
										: mine
											? 'rounded-br-md bg-foreground text-background'
											: 'rounded-bl-md border bg-background'
								)}
							>
								<p className={cn('flex items-center gap-1.5 text-[10px] tracking-wide uppercase', mine && entry.kind !== 'note' ? 'text-background/60' : 'text-muted-foreground')}>
									<Icon className='size-3' />
									{KIND_META[entry.kind].label} · {formatDate(entry.at, { year: false, time: true })}
								</p>
								<p className='leading-relaxed whitespace-pre-line'>{entry.text}</p>
							</div>
						</li>
					)
				})}
			</ol>

			{ticket.status === 'closed' ? (
				<div className='flex items-center justify-between gap-3 border-t bg-muted/30 p-4'>
					<p className='text-sm text-muted-foreground'>Murojaat yopilgan.</p>
					<Button variant='outline' onClick={() => actions.onReopen(ticket.id)}>
						<ArchiveRestore />
						Qayta ochish
					</Button>
				</div>
			) : (
				<Composer key={ticket.id} ticket={ticket} actions={actions} />
			)}
		</div>
	)
}

type Mode = 'reply' | 'call' | 'note'

/** Javob maydoni: kanalga mos (email → xat, telefon → qo'ng'iroq qaydi) yoki ichki izoh */
const Composer = ({ ticket, actions }: { ticket: Ticket; actions: TicketActions }) => {
	const email = isEmail(ticket.contact)
	const [mode, setMode] = useState<Mode>(email ? 'reply' : 'call')
	const [text, setText] = useState('')
	const textRef = useRef<HTMLTextAreaElement>(null)

	const send = () => {
		const value = text.trim()
		if (!value) return
		actions.onSend(ticket.id, { kind: mode === 'note' ? 'note' : mode === 'call' ? 'call' : 'email', text: value })
		setText('')
	}

	const tabs: { value: Mode; label: string; icon: ReactNode; show: boolean }[] = [
		{ value: 'reply', label: 'Email javob', icon: <Mail className='size-3.5' />, show: email },
		{ value: 'call', label: "Qo'ng'iroq qaydi", icon: <PhoneCall className='size-3.5' />, show: !email },
		{ value: 'note', label: 'Ichki izoh', icon: <NotebookPen className='size-3.5' />, show: true },
	]

	return (
		<div className={cn('space-y-2 border-t p-3', mode === 'note' && 'bg-amber-500/5')}>
			<div className='flex items-center gap-1'>
				{tabs
					.filter(tab => tab.show)
					.map(tab => (
						<button
							key={tab.value}
							type='button'
							onClick={() => {
								setMode(tab.value)
								textRef.current?.focus()
							}}
							className={cn(
								'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors',
								mode === tab.value ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
							)}
						>
							{tab.icon}
							{tab.label}
						</button>
					))}
				<button
					type='button'
					onClick={() => actions.onClose(ticket.id)}
					title='Yopish (E)'
					className='ml-auto inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
				>
					<Archive className='size-3.5' />
					Yopish
					<kbd className='rounded border px-1 font-mono text-[10px]'>E</kbd>
				</button>
			</div>
			{mode !== 'note' && (
				<div className='flex flex-wrap gap-1'>
					{REPLY_TEMPLATES.map(template => (
						<button
							key={template.label}
							type='button'
							onClick={() => {
								setText(current => (current ? `${current}\n${template.text}` : template.text))
								textRef.current?.focus()
							}}
							className='rounded-full border border-dashed px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-solid hover:text-foreground'
						>
							{template.label}
						</button>
					))}
				</div>
			)}
			<div className='rounded-lg border bg-background focus-within:ring-3 focus-within:ring-ring/30'>
				<textarea
					ref={textRef}
					id='ticket-reply'
					value={text}
					onChange={event => setText(event.target.value)}
					onKeyDown={event => {
						if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
							event.preventDefault()
							send()
						}
					}}
					rows={3}
					placeholder={mode === 'note' ? 'Jamoa uchun izoh — mijoz ko‘rmaydi' : mode === 'call' ? "Qo'ng'iroq natijasi: nima kelishildi?" : `${ticket.name} ga javob...`}
					aria-label='Javob matni'
					className='block w-full resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground'
				/>
				<div className='flex items-center justify-between gap-2 border-t px-2 py-1.5'>
					<span className='font-mono text-[10px] text-muted-foreground'>Ctrl ↵ — yuborish · R — fokus</span>
					<Button size='sm' disabled={!text.trim()} onClick={send}>
						<Send />
						{mode === 'note' ? 'Saqlash' : mode === 'call' ? 'Qayd qilish' : 'Yuborish'}
					</Button>
				</div>
			</div>
		</div>
	)
}

export default TicketThread
