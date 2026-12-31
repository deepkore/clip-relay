import { useEffect, useRef, useState } from 'react';
import { copyToClipboard, linkedChannelsForAccount } from '../lib/api.js';
import {
  BTN_DANGER_OUTLINE,
  BTN_ICON,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SM,
  BTN_TEXT,
  DRAWER_CLS,
  PILL_CLS
} from '../lib/ui.js';
import { ActionIcon, ChannelLogo, CopySvgIcons, Icon } from './Icons.jsx';
import { KeyStatusBadge } from './StatusBadge.jsx';

function ChannelEntryCard({
  channel,
  index,
  onOpenChannel,
  onOpenKeyModal,
  onDeleteChannel,
  onToast,
  onError
}) {
  const [copiedSlug, setCopiedSlug] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const ytLabel = channel.youtubeTitle || (channel.youtube ? 'Connected' : 'Not connected');
  const igLabel = channel.instagramTitle || (channel.instagram ? 'Connected' : 'Not connected');
  const campaignCount = (channel.campaigns || channel.campaignUrls)?.length || 0;

  async function handleCopySlug() {
    const ok = await copyToClipboard(channel.slug);
    if (!ok) {
      onError('Could not copy the channel slug. Allow clipboard access and try again.');
      return;
    }
    setCopiedSlug(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopiedSlug(false), 2000);
    onToast('Channel slug copied');
  }

  return (
    <div
      className="border border-[#ddd7ea] rounded-xl bg-white overflow-hidden transition-[border-color,box-shadow] duration-150 hover:border-[#b49bff] hover:shadow-[0_6px_20px_#2a1c520d]"
      data-channel-card={channel.slug}
    >
      <div className="relative grid gap-3.5 w-full text-left px-5 pt-[18px] pb-3.5 bg-white text-inherit hover:bg-[#f6f2ff] transition-colors">
        <button
          type="button"
          className="absolute inset-0 w-full h-full p-0 border-0 rounded-none bg-transparent cursor-pointer z-0 focus-visible:outline-2 focus-visible:outline-[#b49bff] focus-visible:-outline-offset-[3px]"
          aria-label={`Open ${channel.name}`}
          onClick={() => onOpenChannel(channel.slug)}
        />
        <div className="relative z-[1] pointer-events-none flex items-center gap-3">
          <ChannelLogo channel={channel} index={index} cover />
          <div className="min-w-0 grid gap-0.5">
            <strong className="text-base tracking-[-0.3px] text-[#23232e] break-words">{channel.name}</strong>
            <div className="inline-flex items-center gap-1 min-w-0 max-w-full justify-self-start">
              <span className="font-mono text-xs text-[#7e7889] overflow-hidden text-ellipsis whitespace-nowrap">
                /{channel.slug}/
              </span>
              <button
                type="button"
                className={`relative z-[2] pointer-events-auto inline-grid place-items-center w-6 h-6 p-0 border rounded-[6px] shrink-0 transition-[background-color,color,border-color] duration-150 focus-visible:outline-2 focus-visible:outline-[#b49bff] focus-visible:outline-offset-1 ${
                  copiedSlug
                    ? 'bg-[#e5f5ef] border-[#b8dfcd] text-[#236e56]'
                    : 'border-transparent bg-transparent text-[#7e7889] hover:bg-[#ece6fb] hover:border-[#d8ccf5] hover:text-[#5b38bf]'
                }`}
                aria-label={`Copy channel slug ${channel.slug}`}
                title="Copy slug"
                onClick={handleCopySlug}
              >
                <CopySvgIcons copied={copiedSlug} sizeClass="w-[13px] h-[13px]" />
              </button>
              <span className="sr-only" aria-live="polite">
                {copiedSlug ? 'Channel slug copied to clipboard' : ''}
              </span>
            </div>
          </div>
          <span className="ml-auto text-[#98919f]" aria-hidden="true">
            ↗
          </span>
        </div>
        <div className="relative z-[1] pointer-events-none flex flex-wrap gap-1.5">
          <span className={`${PILL_CLS} ${channel.youtube ? '' : 'opacity-65'}`}>
            <Icon name="youtube" className="!w-3.5 !h-3.5 text-[#d74b59]" /> {ytLabel}
          </span>
          <span className={`${PILL_CLS} ${channel.instagram ? '' : 'opacity-65'}`}>
            <Icon name="instagram" className="!w-3.5 !h-3.5 text-[#bf4b95]" /> {igLabel}
          </span>
          {campaignCount > 0 && (
            <span className={PILL_CLS}>
              {campaignCount} campaign{campaignCount === 1 ? '' : 's'}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2.5 px-5 py-3 border-t border-[#efedf3] bg-[#faf9fd]">
        <div className="inline-flex items-center gap-[7px] text-xs font-semibold text-[#413d4f]">
          <Icon name="API keys" className="!w-[15px] !h-[15px] text-[#69509d]" />
          <span>Agent API key</span>
          <KeyStatusBadge active={channel.agentKey} />
        </div>
        <div className="inline-flex items-center flex-wrap gap-1.5">
          <button
            type="button"
            className={`${BTN_SECONDARY} ${BTN_SM}`}
            onClick={() => onOpenKeyModal(channel.slug, false)}
          >
            <Icon name="API keys" className="!w-3.5 !h-3.5" />
            {channel.agentKey ? 'Rotate key' : 'Create key'}
          </button>
          {channel.agentKey && (
            <button
              type="button"
              className={`${BTN_DANGER_OUTLINE} ${BTN_SM}`}
              onClick={() => onOpenKeyModal(channel.slug, true)}
            >
              Revoke
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2.5 px-5 pt-2.5 pb-3 border-t border-[#efedf3] bg-white">
        <button type="button" className={BTN_TEXT} onClick={() => onOpenChannel(channel.slug)}>
          View details →
        </button>
        <button
          type="button"
          className={`${BTN_DANGER_OUTLINE} ${BTN_SM}`}
          onClick={() => onDeleteChannel(channel.slug)}
        >
          <ActionIcon name="trash" />
          Remove channel
        </button>
      </div>
    </div>
  );
}

export function AccountChannelsDrawer({
  account,
  channels,
  open,
  onClose,
  onAddChannel,
  onOpenChannel,
  onOpenKeyModal,
  onDeleteChannel,
  onToast,
  onError
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && account) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, account]);

  if (!account) {
    return (
      <dialog
        ref={dialogRef}
        id="accountChannels"
        className={DRAWER_CLS}
        aria-labelledby="accountChannelsTitle"
      />
    );
  }

  const linked = linkedChannelsForAccount(channels, account.id);

  return (
    <dialog
      ref={dialogRef}
      id="accountChannels"
      className={DRAWER_CLS}
      aria-labelledby="accountChannelsTitle"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="flex justify-between items-start gap-4 mb-3.5">
        <div>
          <h2 id="accountChannelsTitle" className="text-[20px] font-bold tracking-[-0.7px] break-words">
            {account.name} · Channels
          </h2>
          <small className="block text-[#7e7889] text-xs mt-1">
            {account.id} · {linked.length} channel{linked.length === 1 ? '' : 's'}
          </small>
        </div>
        <button type="button" className={BTN_ICON} aria-label="Close channels" onClick={onClose}>
          ×
        </button>
      </div>
      <button type="button" className={BTN_PRIMARY} onClick={() => onAddChannel(account.id)}>
        ＋ Add channel
      </button>
      <div className="grid gap-4 mt-6">
        {linked.length ? (
          linked.map((c, i) => (
            <ChannelEntryCard
              key={c.slug}
              channel={c}
              index={i}
              onOpenChannel={slug => onOpenChannel(slug, account.id)}
              onOpenKeyModal={onOpenKeyModal}
              onDeleteChannel={onDeleteChannel}
              onToast={onToast}
              onError={onError}
            />
          ))
        ) : (
          <p className="p-[18px] text-[#787280] text-[14px]">
            No channels connected yet. Add a channel to get started.
          </p>
        )}
      </div>
    </dialog>
  );
}
