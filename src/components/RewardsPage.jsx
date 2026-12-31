import { useRef } from 'react';
import { clippingPlatforms, linkedChannelsForAccount, rewardKind, workerLastSeen } from '../lib/api.js';
import { BTN_PRIMARY, PILL_CLS, SURFACE_BOX, TD_CLS, TH_CLS } from '../lib/ui.js';
import { ActionIcon } from './Icons.jsx';

const MENU_CLS =
  'account-actions-menu w-[180px] p-1.5 border border-[#ddd7ea] rounded-[10px] bg-white text-[#282432] shadow-[0_10px_30px_#18112626]';
const MENU_ITEM_CLS =
  'flex items-center gap-[9px] w-full px-3 py-2.5 border-0 rounded-[6px] bg-transparent text-inherit text-left text-[13px] hover:enabled:bg-[#f3eefb] hover:enabled:text-[#6441be] focus-visible:bg-[#f3eefb] focus-visible:text-[#6441be] disabled:cursor-not-allowed';

function ClippingAccountActions({ account, onEdit, onViewChannels, onCopyCommand, onDelete }) {
  const menuId = `clipping-actions-${account.id}`;
  const subId = `${menuId}-copy`;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const subRef = useRef(null);

  function positionMenu() {
    const btn = triggerRef.current;
    const menu = menuRef.current;
    if (!btn || !menu) return;
    const rect = btn.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(rect.right - 180, window.innerWidth - 188))}px`;
    menu.style.top = `${Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - 185))}px`;
  }

  function positionSubmenu(e) {
    const btn = e.currentTarget;
    const sub = subRef.current;
    if (!sub) return;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(210, window.innerWidth - 16);
    sub.style.width = `${width}px`;
    sub.style.left = `${Math.max(8, rect.right + width + 8 < window.innerWidth ? rect.right + 6 : rect.left - width - 6)}px`;
    const btnCount = sub.querySelectorAll('button').length;
    sub.style.top = `${Math.max(8, Math.min(rect.top, window.innerHeight - btnCount * 40 - 24))}px`;
  }

  function closeMenus() {
    if (subRef.current?.matches(':popover-open')) subRef.current.hidePopover();
    if (menuRef.current?.matches(':popover-open')) menuRef.current.hidePopover();
  }

  const platforms = clippingPlatforms(account);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="w-9 h-9 border border-[#ddd7ea] rounded-lg bg-white text-[#595561] text-[25px] leading-none inline-grid place-items-center hover:bg-[#f3eefb] hover:border-[#b49bff]"
        popoverTarget={menuId}
        aria-label={`Actions for ${account.name}`}
        onClick={positionMenu}
      >
        <span aria-hidden="true">⋮</span>
      </button>
      <div
        ref={menuRef}
        id={menuId}
        className={MENU_CLS}
        popover="auto"
        aria-label={`Actions for ${account.name}`}
      >
        <button
          type="button"
          className={MENU_ITEM_CLS}
          onClick={() => {
            closeMenus();
            onEdit(account.id);
          }}
        >
          <ActionIcon name="edit" />
          Edit name
        </button>
        <button
          type="button"
          className={MENU_ITEM_CLS}
          onClick={() => {
            closeMenus();
            onViewChannels(account.id);
          }}
        >
          <ActionIcon name="channels" />
          View channels
        </button>
        <button type="button" className={MENU_ITEM_CLS} popoverTarget={subId} onClick={positionSubmenu}>
          <ActionIcon name="copy" />
          <span>Copy command</span>
          <span className="flex ml-auto">
            <ActionIcon name="arrow" className="w-[13px] h-[13px]" />
          </span>
        </button>
        <div
          ref={subRef}
          id={subId}
          className={`${MENU_CLS} !w-[210px] max-w-[calc(100vw-16px)]`}
          popover="auto"
          aria-label="Copy platform login command"
        >
          {platforms.map(p => (
            <button
              key={p}
              type="button"
              className={MENU_ITEM_CLS}
              onClick={() => {
                closeMenus();
                onCopyCommand(account, p);
              }}
            >
              <ActionIcon name="platform" />
              {rewardKind(p)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${MENU_ITEM_CLS} text-[#a52d43] hover:enabled:!bg-[#fdecef] hover:enabled:!text-[#8e1e32] focus-visible:!bg-[#fdecef] focus-visible:!text-[#8e1e32]`}
          onClick={() => {
            closeMenus();
            onDelete(account.id);
          }}
        >
          <ActionIcon name="trash" />
          Delete account
        </button>
      </div>
    </>
  );
}

const PROFILE_TONES = {
  saved: 'bg-[#e5f5ef] text-[#236e56]',
  missing: 'bg-[#fff1da] text-[#875914]',
  unknown: 'bg-[#f0eef7] text-[#645577]'
};

export function RewardsPage({
  rewardAccounts,
  channels,
  onAddReward,
  onEditReward,
  onViewChannels,
  onCopyCommand,
  onDeleteReward
}) {
  return (
    <>
      <div className="flex justify-between items-center gap-4 max-[700px]:items-start">
        <div>
          <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
            Clipping accounts
          </h1>
          <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
            Manage the clipping accounts connected to your channels.
          </p>
        </div>
        <button
          type="button"
          className={`${BTN_PRIMARY} max-[700px]:whitespace-nowrap max-[700px]:p-[9px]`}
          onClick={onAddReward}
        >
          ＋ Add clipping account
        </button>
      </div>

      <div className={`${SURFACE_BOX} p-5 my-5`}>
        <p className="text-[#71707d] text-[14px] leading-[1.6]">
          Sign in on the worker with{' '}
          <code className="font-mono">npm run login -- &lt;account-id&gt; --platform &lt;platform&gt;</code>. Copy the
          command from the account’s row below. Use each browser profile only for its matching clipping account.
        </p>
      </div>

      {!rewardAccounts.length ? (
        <div className={`${SURFACE_BOX} p-[18px] text-[#787280] text-[14px]`}>
          Add a clipping account, sign in on the worker, then assign channels to it.
        </div>
      ) : (
        <div className={SURFACE_BOX}>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLS} scope="col">
                  Account
                </th>
                <th className={TH_CLS} scope="col">
                  Clipping platforms
                </th>
                <th className={TH_CLS} scope="col">
                  Channels
                </th>
                <th className={TH_CLS} scope="col">
                  Browser profile
                </th>
                <th className={TH_CLS} scope="col">
                  Home worker
                </th>
                <th className={TH_CLS} scope="col">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rewardAccounts.map((a, idx) => {
                const platforms = clippingPlatforms(a);
                const saved = a.worker?.hasBrowserProfile;
                const label =
                  saved === true
                    ? 'Profile saved · login not verified'
                    : saved === false
                      ? 'No saved profile'
                      : 'Not checked yet';
                const statusClass = saved === true ? 'saved' : saved === false ? 'missing' : 'unknown';
                const rowBorder = idx === rewardAccounts.length - 1 ? '!border-b-0' : '';

                return (
                  <tr key={a.id}>
                    <td className={`${TD_CLS} ${rowBorder} font-semibold`}>
                      {a.name}
                      <small className="block text-[#7e7889] text-xs font-normal mt-1">{a.id}</small>
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                        {platforms.map(p => (
                          <span key={p} className={PILL_CLS}>
                            {rewardKind(p)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>{linkedChannelsForAccount(channels, a.id).length}</td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      <div className="flex flex-wrap gap-1.5 max-w-[320px]">
                        {platforms.map(p => (
                          <span
                            key={p}
                            className={`profile-dot inline-flex items-center gap-1.5 px-[9px] py-1 rounded-[30px] text-xs font-semibold my-1 ${PROFILE_TONES[statusClass]}`}
                          >
                            {rewardKind(p)} · {label}
                          </span>
                        ))}
                      </div>
                      <small className="block text-[#7e7889] text-xs mt-1">
                        One shared browser profile. Website logins may need renewal.
                      </small>
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      {a.platform === 'vyro' ? (
                        '—'
                      ) : (
                        <>
                          {a.worker?.online ? `Online · ${a.worker.state}` : 'Offline'}
                          {a.worker?.lastSeen && (
                            <small className="block text-[#7e7889] text-xs mt-1">
                              Last seen {workerLastSeen(a.worker.lastSeen)}
                            </small>
                          )}
                        </>
                      )}
                    </td>
                    <td className={`${TD_CLS} ${rowBorder}`}>
                      <ClippingAccountActions
                        account={a}
                        onEdit={onEditReward}
                        onViewChannels={onViewChannels}
                        onCopyCommand={onCopyCommand}
                        onDelete={onDeleteReward}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
