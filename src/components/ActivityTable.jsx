import { Fragment, useState } from 'react';
import { publishablePlatforms } from '../lib/api.js';
import { BTN_PRIMARY, BTN_SECONDARY, BTN_TEXT, SURFACE_BOX, TD_CLS, TH_CLS } from '../lib/ui.js';
import { Icon, LogoImage } from './Icons.jsx';
import { PublishDate, StatusBadge } from './StatusBadge.jsx';

function AddTargetControl({ job, platform, onAddTarget, onError }) {
  const addId = `add-target-${job.id}-${platform}`;
  const [description, setDescription] = useState(job[`${platform}Description`] || job.title || '');

  async function handleSubmit() {
    const trimmed = description.trim();
    if (!trimmed) {
      onError('Enter a description before adding the target.');
      return;
    }
    const pop = document.getElementById(addId);
    if (pop?.matches(':popover-open')) pop.hidePopover();
    try {
      await onAddTarget(job.id, platform, trimmed);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <>
      <button type="button" className={`${BTN_SECONDARY} !px-[9px] !py-1.5 !text-xs`} popoverTarget={addId}>
        Add target
      </button>
      <div
        id={addId}
        className="publish-popover max-w-[min(360px,90vw)] max-h-[80vh] overflow-auto mt-2 p-3.5 border border-[#ddd7ea] rounded-[10px] bg-white text-[#282432] shadow-[0_16px_48px_#18112630] text-[13px]"
        popover="auto"
      >
        <strong className="block mb-2.5">Add {platform === 'youtube' ? 'YouTube' : 'Instagram'} target</strong>
        <label className="block text-[13px] font-semibold mt-[9px]">
          {platform === 'youtube' ? 'YouTube description' : 'Instagram Reel caption'}
          <textarea
            name="description"
            maxLength={platform === 'youtube' ? 5000 : 2200}
            required
            className="block w-full min-h-[70px] mt-[5px] p-2 border border-[#d7d3e0] rounded-[6px] resize-y font-normal"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </label>
        <button type="button" className={`${BTN_PRIMARY} mt-2.5`} onClick={handleSubmit}>
          Add target
        </button>
      </div>
    </>
  );
}

export function ActivityTable({
  items,
  channels,
  platform = '',
  demo,
  isPublishing,
  onPublish,
  onAddTarget,
  onDispatch,
  onResolve,
  onAttachLink,
  onError
}) {
  const [dispatchingKey, setDispatchingKey] = useState(null);

  if (!items.length) {
    return (
      <div className={SURFACE_BOX}>
        <p className="p-[18px] text-[#787280] text-[14px]">
          Videos appear here when your agent requests an upload.
        </p>
      </div>
    );
  }

  const visible = platform ? [platform] : ['youtube', 'instagram'];

  return (
    <div className={SURFACE_BOX}>
      <table className="w-full border-collapse text-left text-[13px] table-fixed min-w-[1130px]">
        <thead>
          <tr>
            <th className={`${TH_CLS} w-[180px]`}>Video</th>
            <th className={`${TH_CLS} w-[135px]`}>Channel</th>
            <th className={`${TH_CLS} w-[140px]`}>Campaign</th>
            <th className={`${TH_CLS} w-[170px]`}>Action</th>
            <th className={`${TH_CLS} w-[70px] text-center`}>Platform</th>
            <th className={`${TH_CLS} w-[185px]`}>Status</th>
            <th className={`${TH_CLS} w-[140px]`}>Delivered</th>
            <th className={`${TH_CLS} w-[110px]`}>Post link</th>
          </tr>
        </thead>
        <tbody>
          {items.map((job, jobIndex) => {
            const channel = channels.find(c => c.slug === job.channel);
            const publishing = isPublishing(job.id, 'youtube') || isPublishing(job.id, 'instagram');
            const popoverId = `publish-${job.id}`;
            const available = publishablePlatforms(job, channel);
            const campaignLabel = job.campaignName || 'Campaign';
            const campaignUrls = job.campaignUrls?.length
              ? job.campaignUrls
              : job.campaignUrl
                ? [job.campaignUrl]
                : [];
            const isLastJob = jobIndex === items.length - 1;

            return visible.map((p, index) => {
              const d = job.targets?.[p];
              const status = d?.status || (channel?.[p] ? 'Not added' : 'Not connected');
              const showProgress =
                d && !d.error && ['Publishing', 'Processing on YouTube', 'Uploaded'].includes(status);
              const uploadPct =
                showProgress && Number.isFinite(d.uploadedBytes) && d.totalBytes && d.uploadedBytes < d.totalBytes
                  ? Math.floor((d.uploadedBytes / d.totalBytes) * 100)
                  : 100;
              const submissionErrors = (d?.submissions || []).filter(s => s.error && s.status !== 'Delivered');
              const reviewItems = (d?.submissions || []).filter(s => s.status === 'Check submission');
              const awaitingSubmission = (d?.submissions || []).some(s => s.status === 'Awaiting submission');
              const infoId = `status-${job.id}-${p}`;
              const dispatchId = `${job.id}/${p}`;

              const hasDetails =
                !d ||
                showProgress ||
                Boolean(d.publishedAt) ||
                Boolean(d.error) ||
                submissionErrors.length > 0 ||
                reviewItems.length > 0 ||
                awaitingSubmission;

              const isGroupEnd = index === visible.length - 1;
              const rowBorder = isLastJob && isGroupEnd
                ? '!border-b-0'
                : isGroupEnd
                  ? '!border-b-2 !border-[#e5e1ec]'
                  : '!border-b !border-dashed !border-[#e5e1ec]';

              return (
                <tr key={`${job.id}-${p}`}>
                  {index === 0 && (
                    <>
                      <td
                        className={`${TD_CLS} font-semibold align-middle break-words ${
                          isLastJob ? '!border-b-0' : '!border-b-2 !border-[#e5e1ec]'
                        }`}
                        rowSpan={visible.length}
                      >
                        {job.title}
                      </td>
                      <td
                        className={`${TD_CLS} align-middle ${
                          isLastJob ? '!border-b-0' : '!border-b-2 !border-[#e5e1ec]'
                        }`}
                        rowSpan={visible.length}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span className="w-7 h-7 rounded-[7px] grid place-items-center text-white bg-gradient-to-br from-[#9b6dff] to-[#5f34be] shrink-0 overflow-hidden [&>svg]:!w-[17px] [&>svg]:!h-[17px]">
                            <LogoImage logo={channel?.logo} />
                          </span>
                          <span>{channel?.name || job.channel}</span>
                        </span>
                      </td>
                      <td
                        className={`${TD_CLS} align-middle ${
                          isLastJob ? '!border-b-0' : '!border-b-2 !border-[#e5e1ec]'
                        }`}
                        rowSpan={visible.length}
                      >
                        {campaignUrls.length
                          ? campaignUrls.map((url, idx) => (
                              <Fragment key={url}>
                                {idx > 0 && <br />}
                                <a className="text-[#6441be]" target="_blank" rel="noreferrer" href={url}>
                                  {campaignLabel}
                                </a>
                              </Fragment>
                            ))
                          : campaignLabel}
                      </td>
                      <td
                        className={`${TD_CLS} align-middle ${
                          isLastJob ? '!border-b-0' : '!border-b-2 !border-[#e5e1ec]'
                        }`}
                        rowSpan={visible.length}
                      >
                        {!demo && (available.length > 0 || publishing) && (
                          <>
                            <button
                              type="button"
                              className={`${BTN_PRIMARY} min-w-[96px] whitespace-nowrap shadow-[0_2px_5px_#48348230] hover:enabled:shadow-[0_4px_10px_#48348235]`}
                              popoverTarget={available.length ? popoverId : undefined}
                              disabled={publishing}
                            >
                              {publishing ? (
                                'Publishing… keep this page open'
                              ) : (
                                <>
                                  Publish <span className="text-[11px] ml-[3px]" aria-hidden="true">▾</span>
                                </>
                              )}
                            </button>
                            {available.length > 0 && (
                              <div
                                id={popoverId}
                                className="publish-popover max-w-[min(360px,90vw)] max-h-[80vh] overflow-auto mt-2 p-3.5 border border-[#ddd7ea] rounded-[10px] bg-white text-[#282432] shadow-[0_16px_48px_#18112630] text-[13px]"
                                popover="auto"
                              >
                                <strong className="block mb-2.5">Publish {job.title}</strong>
                                <div className="flex gap-1.5 flex-wrap">
                                  {available.length === 2 && (
                                    <button
                                      type="button"
                                      className={`${BTN_TEXT} border border-[#ded8eb] rounded-[6px] !px-2.5 !py-[7px]`}
                                      popoverTarget={popoverId}
                                      popoverTargetAction="hide"
                                      onClick={() => onPublish(job.id, 'both')}
                                    >
                                      Both
                                    </button>
                                  )}
                                  {available.map(opt => (
                                    <button
                                      key={opt}
                                      type="button"
                                      className={`${BTN_TEXT} border border-[#ded8eb] rounded-[6px] !px-2.5 !py-[7px]`}
                                      popoverTarget={popoverId}
                                      popoverTargetAction="hide"
                                      onClick={() => onPublish(job.id, opt)}
                                    >
                                      {opt === 'youtube' ? 'YouTube' : 'Instagram'}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </td>
                    </>
                  )}
                  <td className={`${TD_CLS} ${rowBorder} text-center`}>
                    <span
                      className="inline-flex items-center justify-center whitespace-nowrap"
                      aria-label={p === 'youtube' ? 'YouTube' : 'Instagram'}
                      title={p === 'youtube' ? 'YouTube' : 'Instagram'}
                    >
                      <Icon name={p} className={p === 'youtube' ? 'text-[#d74b59]' : 'text-[#bf4b95]'} />
                    </span>
                  </td>
                  <td className={`${TD_CLS} ${rowBorder}`}>
                    <div className="flex items-center flex-wrap gap-1.5">
                      <StatusBadge status={status} />
                      {hasDetails && (
                        <>
                          <button
                            type="button"
                            className="inline-grid place-items-center w-6 h-6 p-0 border-0 rounded-full bg-transparent text-[#716687] text-[19px] leading-none hover:bg-[#f0ecf7] hover:text-[#5434a2]"
                            popoverTarget={infoId}
                            aria-label={`More ${p === 'youtube' ? 'YouTube' : 'Instagram'} status details`}
                            title="Status details"
                          >
                            ⓘ
                          </button>
                          <div
                            id={infoId}
                            className="status-popover max-w-[min(360px,90vw)] max-h-[70vh] overflow-auto mt-1.5 px-3.5 py-3 border border-[#ddd7ea] rounded-[9px] bg-white text-[#282432] shadow-[0_16px_48px_#18112630] text-[13px]"
                            popover="auto"
                          >
                            {!d ? (
                              <small className="block text-[#7e7889] text-xs">
                                {channel?.[p]
                                  ? 'This video has no target for this connected platform. Add it here before publishing.'
                                  : 'Connect this platform in Channels before publishing.'}
                              </small>
                            ) : (
                              <div className="grid gap-2">
                                {showProgress && (
                                  <small className="block text-[#7e7889] text-xs">
                                    {uploadPct < 100 ? `Publishing ${uploadPct}%` : 'Publish 100%'}
                                  </small>
                                )}
                                {d.publishedAt && (
                                  <small className="block text-[#7e7889] text-xs">
                                    Published <PublishDate value={d.publishedAt} />
                                  </small>
                                )}
                                {d.error && <small className="block text-[#7e7889] text-xs">{d.error}</small>}
                                {submissionErrors.map((s, idx) => (
                                  <small key={idx} className="block text-[#7e7889] text-xs">
                                    {s.error}
                                  </small>
                                ))}
                                {reviewItems.map((s, idx) => (
                                  <small key={idx} className="block text-[#7e7889] text-xs">
                                    <button
                                      type="button"
                                      className={BTN_TEXT}
                                      onClick={() => {
                                        const pop = document.getElementById(infoId);
                                        if (pop?.matches(':popover-open')) pop.hidePopover();
                                        onResolve(job, p, s.campaignUrl);
                                      }}
                                    >
                                      Resolve
                                    </button>
                                  </small>
                                ))}
                                {awaitingSubmission && (
                                  <small className="block text-[#7e7889] text-xs">
                                    {d.homeDelivery?.accepted
                                      ? 'Home PC queued'
                                      : d.homeDelivery?.error || 'Ready to send to home PC'}{' '}
                                    <button
                                      type="button"
                                      className={BTN_TEXT}
                                      disabled={dispatchingKey === dispatchId}
                                      onClick={async () => {
                                        setDispatchingKey(dispatchId);
                                        try {
                                          await onDispatch(job.id, p);
                                        } finally {
                                          setDispatchingKey(null);
                                        }
                                      }}
                                    >
                                      Send to home PC
                                    </button>
                                  </small>
                                )}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                      {!demo && !d && channel?.[p] && (
                        <AddTargetControl
                          job={job}
                          platform={p}
                          onAddTarget={onAddTarget}
                          onError={onError}
                        />
                      )}
                    </div>
                  </td>
                  <td className={`${TD_CLS} ${rowBorder}`}>
                    {d?.deliveredAt ? (
                      <PublishDate value={d.deliveredAt} />
                    ) : (
                      <span className="block text-[#7e7889] text-xs mt-1">—</span>
                    )}
                  </td>
                  <td className={`${TD_CLS} ${rowBorder}`}>
                    {d?.url ? (
                      <a className="text-[#6441be]" target="_blank" rel="noreferrer" href={d.url}>
                        View post ↗
                      </a>
                    ) : !demo && d?.needsPermalink ? (
                      <button type="button" className={BTN_TEXT} onClick={() => onAttachLink(job.id)}>
                        Attach link
                      </button>
                    ) : (
                      <span className="block text-[#7e7889] text-xs mt-1">—</span>
                    )}
                  </td>
                </tr>
              );
            });
          })}
        </tbody>
      </table>
    </div>
  );
}
