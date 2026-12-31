import { BTN_PRIMARY, BTN_TEXT, PILL_CLS, SURFACE_BOX } from '../lib/ui.js';
import { ChannelLogo, Icon, PipelineDiagram } from './Icons.jsx';
import { ActivityTable } from './ActivityTable.jsx';

export function OverviewPage({
  channels,
  jobs,
  rewardAccounts,
  demo,
  isPublishing,
  onEditChannel,
  onPublish,
  onAddTarget,
  onDispatch,
  onResolve,
  onAttachLink,
  onError
}) {
  const rewardName = id => rewardAccounts.find(a => a.id === id)?.name || 'Unassigned';
  const deliveries = jobs
    .flatMap(j => Object.values(j.targets || {}))
    .flatMap(d => (d.submissions?.length ? d.submissions : [d]))
    .filter(s => s.status === 'Delivered').length;

  return (
    <>
      <div className="flex justify-between items-center gap-4 max-[700px]:items-start">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
            Publishing overview
          </h1>
          <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
            Monitor your channels, video uploads, and campaign deliveries.
          </p>
        </div>
        <button
          type="button"
          className={`${BTN_PRIMARY} max-[700px]:whitespace-nowrap max-[700px]:p-[9px]`}
          onClick={() => {
            location.hash = 'rewards';
          }}
        >
          Manage clipping accounts
        </button>
      </div>

      <PipelineDiagram />

      <div className="grid grid-cols-3 gap-3.5 max-[700px]:gap-1.5">
        <div className="bg-white border border-[#e1dfe8] rounded-[11px] px-5 py-[17px] grid grid-cols-[1fr_auto] items-center gap-2 max-[930px]:p-3.5 max-[700px]:p-3 max-[700px]:flex max-[700px]:flex-col max-[700px]:items-start">
          <span className="text-[#666472] text-[13px] font-medium max-[700px]:text-xs">Channels</span>
          <strong className="text-[28px] leading-none font-semibold tracking-[-1.4px]">
            {channels.length}
          </strong>
          <i className="grid place-items-center rounded-[9px] bg-[#f0eaff] text-[#794dd8] w-9 h-9 col-start-2 row-span-2 max-[700px]:hidden">
            <Icon name="Channels" />
          </i>
        </div>
        <div className="bg-white border border-[#e1dfe8] rounded-[11px] px-5 py-[17px] grid grid-cols-[1fr_auto] items-center gap-2 max-[930px]:p-3.5 max-[700px]:p-3 max-[700px]:flex max-[700px]:flex-col max-[700px]:items-start">
          <span className="text-[#666472] text-[13px] font-medium max-[700px]:text-xs">Video uploads</span>
          <strong className="text-[28px] leading-none font-semibold tracking-[-1.4px]">
            {jobs.length}
          </strong>
          <i className="grid place-items-center rounded-[9px] bg-[#e5f5ef] text-[#28866a] w-9 h-9 col-start-2 row-span-2 max-[700px]:hidden">
            <Icon name="box" />
          </i>
        </div>
        <div className="bg-white border border-[#e1dfe8] rounded-[11px] px-5 py-[17px] grid grid-cols-[1fr_auto] items-center gap-2 max-[930px]:p-3.5 max-[700px]:p-3 max-[700px]:flex max-[700px]:flex-col max-[700px]:items-start">
          <span className="text-[#666472] text-[13px] font-medium max-[700px]:text-xs">
            Campaign deliveries
          </span>
          <strong className="text-[28px] leading-none font-semibold tracking-[-1.4px]">
            {deliveries}
          </strong>
          <i className="grid place-items-center rounded-[9px] bg-[#fff1da] text-[#ad7427] w-9 h-9 col-start-2 row-span-2 max-[700px]:hidden">
            <Icon name="send" />
          </i>
        </div>
      </div>

      <div className="flex justify-between items-center gap-4 mt-[26px] mb-[13px]">
        <h2 className="text-[20px] font-bold tracking-[-0.7px]">Your channels</h2>
        <a className={`${BTN_TEXT} no-underline`} href="#rewards">
          Manage clipping accounts →
        </a>
      </div>

      {channels.length ? (
        <div className="grid grid-cols-2 gap-[15px] max-[700px]:grid-cols-1">
          {channels.slice(0, 4).map((c, i) => {
            const campaignCount = (c.campaigns || c.campaignUrls)?.length || 0;
            return (
              <button
                key={c.slug}
                type="button"
                className="bg-white border border-[#e1dfe8] rounded-[11px] p-[18px] text-left block text-inherit hover:border-[#b9a5e9] transition-colors"
                onClick={() => onEditChannel(c.slug)}
              >
                <div className="flex items-center gap-3">
                  <ChannelLogo channel={c} index={i} />
                  <div>
                    <h3 className="text-base font-bold tracking-[-0.4px]">{c.name}</h3>
                    <span className="font-mono text-[#85808e] text-xs">/{c.slug}/</span>
                  </div>
                  <span className="ml-auto text-[#98919f]">↗</span>
                </div>
                <div className="flex gap-[7px] flex-wrap border-t border-[#efedf3] mt-[15px] pt-[13px]">
                  {c.youtube && (
                    <span className={PILL_CLS}>
                      <Icon name="youtube" className="!w-3.5 !h-3.5 text-[#d74b59]" />{' '}
                      {c.youtubeTitle || 'YouTube'}
                    </span>
                  )}
                  {c.instagram && (
                    <span className={PILL_CLS}>
                      <Icon name="instagram" className="!w-3.5 !h-3.5 text-[#bf4b95]" />{' '}
                      {c.instagramTitle || 'Instagram'}
                    </span>
                  )}
                  {!c.youtube && !c.instagram && (
                    <span className={PILL_CLS}>No publishing accounts</span>
                  )}
                  {c.rewardAccountId && (
                    <span className={PILL_CLS}>Content Rewards: {rewardName(c.rewardAccountId)}</span>
                  )}
                  {c.rewardAccountIds?.vyro && (
                    <span className={PILL_CLS}>Vyro: {rewardName(c.rewardAccountIds.vyro)}</span>
                  )}
                  {campaignCount > 0 && (
                    <span className={PILL_CLS}>
                      {campaignCount} campaign{campaignCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className={`${SURFACE_BOX} p-[18px] text-[#787280] text-[14px]`}>
          Add a channel to set up its R2 folder and publishing accounts.
        </div>
      )}

      <div className="flex justify-between items-center gap-4 mt-[26px] mb-[13px]">
        <h2 className="text-[20px] font-bold tracking-[-0.7px]">Recent activity</h2>
        <a className={`${BTN_TEXT} no-underline`} href="#activity">
          View activity →
        </a>
      </div>

      <ActivityTable
        items={jobs.slice(0, 4)}
        channels={channels}
        demo={demo}
        isPublishing={isPublishing}
        onPublish={onPublish}
        onAddTarget={onAddTarget}
        onDispatch={onDispatch}
        onResolve={onResolve}
        onAttachLink={onAttachLink}
        onError={onError}
      />
    </>
  );
}
