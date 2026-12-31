import { BTN_PRIMARY, BTN_SECONDARY, LABEL_CLS } from '../lib/ui.js';
import { ActivityTable } from './ActivityTable.jsx';

export function ActivityPage({
  jobs,
  channels,
  rewardAccounts,
  rewardFilter,
  platformFilter,
  activityPage,
  activityPageSize,
  demo,
  isPublishing,
  onRewardFilterChange,
  onPlatformFilterChange,
  onPageChange,
  onPageSizeChange,
  onRefresh,
  onPublish,
  onAddTarget,
  onDispatch,
  onResolve,
  onAttachLink,
  onError
}) {
  const filtered = jobs.filter(
    j => (!rewardFilter || j.rewardAccountId === rewardFilter) && (!platformFilter || Object.hasOwn(j.targets || {}, platformFilter))
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / activityPageSize));
  const currentPage = Math.min(Math.max(1, activityPage), totalPages);
  const start = (currentPage - 1) * activityPageSize;
  const paged = filtered.slice(start, start + activityPageSize);

  return (
    <>
      <div className="flex justify-between items-center gap-4 max-[700px]:items-start">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
            Publishing activity
          </h1>
          <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
            Track each video from agent upload to campaign delivery.
          </p>
        </div>
        <button type="button" className={BTN_SECONDARY} onClick={onRefresh}>
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-2">
        <label className={LABEL_CLS}>
          Clipping account{' '}
          <select
            id="rewardFilter"
            className="ml-1.5 px-2.5 py-1.5 rounded-[6px] border border-[#d7d3e0] bg-white font-normal"
            value={rewardFilter}
            onChange={e => onRewardFilterChange(e.target.value)}
          >
            <option value="">All clipping accounts</option>
            {rewardAccounts.map(a => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL_CLS}>
          Platform{' '}
          <select
            id="platformFilter"
            className="ml-1.5 px-2.5 py-1.5 rounded-[6px] border border-[#d7d3e0] bg-white font-normal"
            value={platformFilter}
            onChange={e => onPlatformFilterChange(e.target.value)}
          >
            <option value="">All platforms</option>
            <option value="youtube">YouTube</option>
            <option value="instagram">Instagram</option>
          </select>
        </label>
      </div>

      <div className="flex justify-between items-center gap-4 mt-[26px] mb-[13px]">
        <h2 className="text-[20px] font-bold tracking-[-0.7px]">Video history</h2>
      </div>

      <ActivityTable
        items={paged}
        channels={channels}
        platform={platformFilter}
        demo={demo}
        isPublishing={isPublishing}
        onPublish={onPublish}
        onAddTarget={onAddTarget}
        onDispatch={onDispatch}
        onResolve={onResolve}
        onAttachLink={onAttachLink}
        onError={onError}
      />

      <div className="flex justify-between items-center mt-3.5 px-0.5 py-1 text-[13px] text-[#71707d] flex-wrap gap-2.5">
        <span>
          Showing {filtered.length ? start + 1 : 0}–{Math.min(start + activityPageSize, filtered.length)} of{' '}
          {filtered.length} videos
        </span>
        <div className="flex gap-1.5 items-center">
          <label className="inline-flex items-center gap-1.5 text-[13px] font-normal mr-2">
            Per page:{' '}
            <select
              id="activityPageSize"
              className="px-2 py-1 rounded-[6px] border border-[#d7d3e0] bg-white text-xs"
              value={activityPageSize}
              onChange={e => onPageSizeChange(Number(e.target.value) || 25)}
            >
              {[10, 25, 50, 100].map(sz => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`${BTN_SECONDARY} !px-3 !py-1.5 !text-xs min-w-[32px]`}
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            Previous
          </button>
          {totalPages <= 6 ? (
            Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
              <button
                key={p}
                type="button"
                className={`${p === currentPage ? BTN_PRIMARY : BTN_SECONDARY} !px-3 !py-1.5 !text-xs min-w-[32px]`}
                onClick={() => onPageChange(p)}
              >
                {p}
              </button>
            ))
          ) : (
            <span>
              Page {currentPage} of {totalPages}
            </span>
          )}
          <button
            type="button"
            className={`${BTN_SECONDARY} !px-3 !py-1.5 !text-xs min-w-[32px]`}
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  );
}
