'use client'

import { CalendarClock, FilePen, Plus, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'
import { AUDIENCES, type Campaign, type CampaignStatus } from '../_lib/newsletter'

const STATUS: Record<CampaignStatus, { label: string; className: string; icon: typeof Send }> = {
	sent: { label: 'Yuborilgan', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400', icon: Send },
	scheduled: { label: 'Rejalashtirilgan', className: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400', icon: CalendarClock },
	draft: { label: 'Qoralama', className: 'text-muted-foreground', icon: FilePen },
}

interface CampaignsTabProps {
	campaigns: Campaign[]
	onOpen: (campaign: Campaign) => void
	onCreate: () => void
}

/** Kampaniyalar ro'yxati: holat, auditoriya va yuborilganlar uchun ochish/bosish/bekor qilish chiziqlari */
const CampaignsTab = ({ campaigns, onOpen, onCreate }: CampaignsTabProps) => (
	<div className='space-y-3'>
		<ul className='space-y-3'>
			{campaigns.map(campaign => {
				const meta = STATUS[campaign.status]
				const sent = campaign.status === 'sent'
				return (
					<li key={campaign.id}>
						<button
							type='button'
							onClick={() => onOpen(campaign)}
							className='grid w-full gap-4 rounded-xl border bg-background p-4 text-left transition-colors hover:border-foreground/25 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-center'
						>
							<span className='min-w-0 space-y-1.5'>
								<span className='flex items-center gap-2'>
									<span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium', meta.className)}>
										<meta.icon className='size-3' />
										{meta.label}
									</span>
									<span className='truncate text-xs text-muted-foreground'>
										{campaign.at ? formatDate(campaign.at, { year: false, time: true }) : 'sana yo‘q'} · {AUDIENCES.find(item => item.value === campaign.audience)?.label}
									</span>
								</span>
								<span className='block truncate font-medium'>{campaign.subject || 'Mavzusiz'}</span>
								<span className='block truncate text-xs text-muted-foreground'>{campaign.preheader || '—'}</span>
							</span>

							{sent ? (
								<span className='grid grid-cols-4 gap-3'>
									<Metric label='Yuborildi' value={String(campaign.recipients)} />
									<Metric label='Ochildi' value={pct(campaign.opens, campaign.recipients)} ratio={campaign.opens / Math.max(campaign.recipients, 1)} />
									<Metric label='Bosildi' value={pct(campaign.clicks, campaign.recipients)} ratio={campaign.clicks / Math.max(campaign.recipients, 1)} />
									<Metric label='Bekor' value={String(campaign.unsubscribes)} />
								</span>
							) : (
								<span className='text-sm text-muted-foreground md:text-right'>{campaign.status === 'draft' ? 'Tahrirlashni davom ettirish →' : "Yuborilishini kutmoqda — o'zgartirish mumkin →"}</span>
							)}
						</button>
					</li>
				)
			})}
		</ul>
		<Button variant='outline' className='h-11 w-full border-dashed' onClick={onCreate}>
			<Plus />
			Yangi kampaniya
		</Button>
	</div>
)

const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '—')

const Metric = ({ label, value, ratio }: { label: string; value: string; ratio?: number }) => (
	<span className='min-w-0 space-y-1'>
		<span className='block truncate text-[10px] tracking-wide text-muted-foreground uppercase'>{label}</span>
		<span className='block font-mono text-sm font-medium tabular-nums'>{value}</span>
		{ratio !== undefined && (
			<span className='block h-1 overflow-hidden rounded-full bg-muted'>
				<span className='block h-full rounded-full bg-foreground/70' style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
			</span>
		)}
	</span>
)

export default CampaignsTab
