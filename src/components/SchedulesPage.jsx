import { BTN_SECONDARY, SURFACE_BOX, TD_CLS, TH_CLS } from '../lib/ui.js';
import { PublishDate } from './StatusBadge.jsx';

export function SchedulesPage({ schedules, onRefresh }) {
  return (
    <>
      <div className="flex justify-between items-center gap-4 mb-5 max-[700px]:items-start">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
            Schedules
          </h1>
          <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
            Stored in PostgreSQL with the latest run result.
          </p>
        </div>
        <button type="button" className={BTN_SECONDARY} onClick={onRefresh}>
          Refresh
        </button>
      </div>

      <div className={SURFACE_BOX}>
        {schedules.length ? (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLS}>Schedule</th>
                <th className={TH_CLS}>When</th>
                <th className={TH_CLS}>Action</th>
                <th className={TH_CLS}>Last run</th>
                <th className={TH_CLS}>Result</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((s, idx) => {
                const rowBorder = idx === schedules.length - 1 ? '!border-b-0' : '';
                return (
                  <tr key={s.id}>
                    <td className={`${TD_CLS} ${rowBorder} font-semibold`}>{s.id}</td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      <code className="font-mono">{s.expression}</code>
                      <small className="block text-[#7e7889] text-xs mt-1">{s.timezone}</small>
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>{s.path}</td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      <PublishDate value={s.lastStartedAt} />
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      {s.lastStatus || 'Never run'}
                      {s.lastResult?.publishedCount !== undefined && (
                        <small className="block text-[#7e7889] text-xs mt-1">
                          {s.lastResult.publishedCount} posts, {s.lastResult.errors?.length || 0} errors
                        </small>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="p-[18px] text-[#787280] text-[14px]">Run the database setup to load schedules.</p>
        )}
      </div>
    </>
  );
}
