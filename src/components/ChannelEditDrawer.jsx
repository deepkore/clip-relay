import { useEffect, useId, useRef, useState } from 'react';
import { clippingPlatforms, detectCampaignPlatform, rewardKind } from '../lib/api.js';
import {
  BTN_DANGER_OUTLINE,
  BTN_ICON,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BTN_SM,
  BTN_TEXT,
  DRAWER_CLS,
  INPUT_CLS,
  LABEL_CLS,
  PILL_CLS
} from '../lib/ui.js';
import { ActionIcon, ChannelLogo, CopyInputField, Icon } from './Icons.jsx';
import { KeyStatusBadge } from './StatusBadge.jsx';

function makeInitialCampaigns(channel) {
  const existing =
    channel?.campaigns ??
    (channel?.campaignUrls || []).map(url => ({
      name: url.split('/').filter(Boolean).pop() || '',
      url
    }));
  return existing.map((item, idx) => ({
    localKey: `${item.id || 'c'}-${idx}-${Math.random().toString(36).slice(2)}`,
    id: item.id || '',
    name: item.name || '',
    url: item.url || '',
    platform: item.platform || ''
  }));
}

export function ChannelEditDrawer({
  open,
  channel,
  channelIndex,
  parentAccount,
  onClose,
  onSave,
  onConnectPlatform,
  onOpenKeyModal,
  onDeleteChannel,
  onToast
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [campaigns, setCampaigns] = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [webhook, setWebhook] = useState('');
  const [webhookToken, setWebhookToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(channel?.slug);

  useEffect(() => {
    if (!open) return;
    setName(channel?.name || '');
    setSlug(channel?.slug || '');
    setCampaigns(makeInitialCampaigns(channel));
    setCampaignId(channel?.campaign || '');
    setWebhook(channel?.webhook || '');
    setWebhookToken('');
    setError('');
    setSubmitting(false);
  }, [open, channel]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function addCampaignRow() {
    setCampaigns(prev => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        id: '',
        name: '',
        url: '',
        platform: ''
      }
    ]);
  }

  function updateCampaign(localKey, patch) {
    setCampaigns(prev => prev.map(row => (row.localKey === localKey ? { ...row, ...patch } : row)));
  }

  function removeCampaign(localKey) {
    setCampaigns(prev => prev.filter(row => row.localKey !== localKey));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name,
        slug,
        campaigns: campaigns.map(row => ({
          ...(row.id ? { id: row.id } : {}),
          name: row.name.trim(),
          url: row.url.trim()
        })),
        campaign: campaignId,
        webhook,
        ...(webhookToken ? { webhookToken } : {})
      };
      if (!isEdit && parentAccount) {
        const platforms = clippingPlatforms(parentAccount);
        payload.rewardAccountIds = Object.fromEntries(platforms.map(p => [p, parentAccount.id]));
        if (platforms.includes('contentrewards')) payload.rewardAccountId = parentAccount.id;
      }
      await onSave(isEdit ? channel.slug : null, payload);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={DRAWER_CLS}
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="flex justify-between items-start gap-4 mb-3.5">
          <h2 id={titleId} className="text-[20px] font-bold tracking-[-0.7px] break-words">
            {isEdit ? 'Edit channel' : 'Add channel'}
          </h2>
          <button type="button" className={BTN_ICON} aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        {isEdit && channel && (
          <div className="flex items-center gap-3 mb-4 px-3.5 py-3 border border-[#e3dfed] rounded-[10px] bg-[#faf9fd]">
            <ChannelLogo channel={channel} index={channelIndex} cover />
            <div>
              <strong className="block text-[15px] text-[#23232e]">{channel.name}</strong>
              <span className="font-mono text-xs text-[#7e7889]">/{channel.slug}/</span>
            </div>
          </div>
        )}

        {!isEdit && parentAccount && (
          <div className="flex items-center justify-between flex-wrap gap-2.5 mb-4 px-3.5 py-3 border border-[#ddd7ea] rounded-[10px] bg-[#f7f5fc]">
            <div>
              <span className="block font-mono font-semibold text-[10px] leading-[1.3] tracking-[1px] uppercase text-[#69509d] mb-[3px]">
                Clipping account
              </span>
              <strong className="block text-[14px] text-[#282432]">{parentAccount.name}</strong>
              <small className="block text-[#7e7889] text-xs mt-0.5">{parentAccount.id}</small>
            </div>
            <div className="flex flex-wrap gap-1.5 max-w-[320px]">
              {clippingPlatforms(parentAccount).map(p => (
                <span key={p} className={PILL_CLS}>
                  {rewardKind(p)}
                </span>
              ))}
            </div>
          </div>
        )}

        <label className={LABEL_CLS}>
          Channel name
          <input
            name="name"
            className={INPUT_CLS}
            value={name}
            onChange={e => setName(e.target.value)}
            required
            maxLength={100}
          />
        </label>

        <label className={LABEL_CLS}>
          R2 folder
          <input
            name="slug"
            className={INPUT_CLS}
            value={slug}
            onChange={e => setSlug(e.target.value)}
            readOnly={isEdit}
            required={!isEdit}
            pattern={isEdit ? undefined : '[a-z0-9](?:[a-z0-9]|-){0,47}'}
            placeholder="podpulse"
          />
        </label>

        <section className="my-4">
          <h3 className="text-[15px] font-bold mb-1">Campaigns</h3>
          <div>
            {campaigns.map(row => {
              const platform = detectCampaignPlatform(row.url) || row.platform || '';
              return (
                <div
                  key={row.localKey}
                  className="campaign-row my-3 p-3 border border-[#dddbe5] rounded-lg"
                  data-campaign-id={row.id}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`pill campaign-platform-pill inline-flex items-center gap-[5px] font-semibold text-[11px] px-[7px] py-1 rounded-[5px] ${
                        platform === 'vyro'
                          ? 'bg-[#e5f5ef] text-[#236e56]'
                          : 'bg-[#f0eaff] text-[#5f38c2]'
                      }`}
                      data-platform={platform}
                      hidden={!platform}
                    >
                      {platform ? rewardKind(platform) : ''}
                    </span>
                    <button
                      type="button"
                      className={`${BTN_TEXT} ml-auto`}
                      onClick={() => removeCampaign(row.localKey)}
                    >
                      Remove campaign
                    </button>
                  </div>
                  <CopyInputField
                    id={`campaign-name-${row.localKey}`}
                    label="Campaign name"
                    value={row.name}
                    onChange={e => updateCampaign(row.localKey, { name: e.target.value })}
                    maxLength={150}
                    placeholder="Summer campaign"
                    required
                    ariaLabel="Copy campaign name"
                    liveMessage="Campaign name copied to clipboard"
                    onCopy={() => onToast('Campaign name copied')}
                  />
                  <label className={`${LABEL_CLS} !my-1.5`}>
                    Campaign URL
                    <input
                      type="url"
                      className={INPUT_CLS}
                      value={row.url}
                      onChange={e => updateCampaign(row.localKey, { url: e.target.value })}
                      placeholder="https://contentrewards.com/c/campaigns/... or https://app.vyro.com/campaigns/..."
                      required
                    />
                  </label>
                </div>
              );
            })}
          </div>
          <button type="button" className={BTN_SECONDARY} onClick={addCampaignRow}>
            Add campaign
          </button>
          <p className="mt-2 text-[13px] text-[#71707d] leading-[1.6]">
            Give each campaign a unique name and URL (Content Rewards or Vyro). The platform is detected
            automatically from the URL.
          </p>
        </section>

        <section className="my-4">
          <h3 className="text-[15px] font-bold">YouTube</h3>
          <p className="text-[#71707d] text-[14px] leading-[1.6] my-1">
            {channel?.youtubeTitle ||
              (channel?.youtube ? 'Connected' : 'Connect your YouTube channel to publish videos.')}
          </p>
          {isEdit ? (
            <button
              type="button"
              className={BTN_SECONDARY}
              onClick={() => onConnectPlatform('youtube', channel.slug)}
            >
              {channel?.youtube ? 'Reconnect YouTube' : 'Connect YouTube'}
            </button>
          ) : (
            <p className="text-[#71707d] text-[14px] leading-[1.6]">Save this channel to connect YouTube.</p>
          )}
        </section>

        <section className="my-4">
          <h3 className="text-[15px] font-bold">Instagram</h3>
          <p className="text-[#71707d] text-[14px] leading-[1.6] my-1">
            {channel?.instagramTitle ||
              (channel?.instagram ? 'Connected' : 'Connect your Instagram account to publish Reels.')}
          </p>
          {isEdit ? (
            <button
              type="button"
              className={BTN_SECONDARY}
              onClick={() => onConnectPlatform('instagram', channel.slug)}
            >
              {channel?.instagram ? 'Reconnect Instagram' : 'Connect Instagram'}
            </button>
          ) : (
            <p className="text-[#71707d] text-[14px] leading-[1.6]">Save this channel to connect Instagram.</p>
          )}
        </section>

        <p className="text-[#71707d] text-[14px] leading-[1.6]">
          Each YouTube or Instagram account can be connected to only one channel.
        </p>

        {isEdit && channel && (
          <section className="my-4 p-3.5 border border-[#ddd7ea] rounded-[10px] bg-[#faf9fd]">
            <div className="flex items-center justify-between gap-2.5 flex-wrap">
              <h3 className="inline-flex items-center gap-[7px] text-[15px] font-bold text-[#282432]">
                <Icon name="API keys" className="!w-4 !h-4 text-[#69509d]" />
                Agent API key
              </h3>
              <KeyStatusBadge active={channel.agentKey} />
            </div>
            <p className="mt-1.5 mb-3 text-[13px] text-[#71707d] leading-[1.6]">
              Issue a channel-scoped Bearer token for uploading and publishing videos.
            </p>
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
          </section>
        )}

        <details className="my-3.5">
          <summary className="cursor-pointer text-[14px] font-semibold">Alternative webhook delivery</summary>
          <label className={LABEL_CLS}>
            Campaign ID
            <input
              name="campaign"
              className={INPUT_CLS}
              value={campaignId}
              onChange={e => setCampaignId(e.target.value)}
            />
          </label>
          <label className={LABEL_CLS}>
            Submission webhook URL
            <input
              name="webhook"
              type="url"
              className={INPUT_CLS}
              value={webhook}
              onChange={e => setWebhook(e.target.value)}
            />
          </label>
          <label className={LABEL_CLS}>
            Webhook bearer token
            <input
              name="webhookToken"
              type="password"
              autoComplete="new-password"
              className={INPUT_CLS}
              value={webhookToken}
              onChange={e => setWebhookToken(e.target.value)}
              placeholder={channel?.webhookToken ? 'Saved · leave blank to keep' : ''}
            />
          </label>
        </details>

        {isEdit && channel && (
          <section className="mt-[18px] p-3.5 border border-[#f0cfd6] rounded-[10px] bg-[#fff8f9]">
            <h3 className="text-[#8e1e32] text-[15px] font-bold">Remove channel</h3>
            <p className="mt-1.5 mb-3 text-[13px] text-[#71707d] leading-[1.6]">
              Permanently remove this channel and all uploads linked to it.
            </p>
            <button
              type="button"
              className={BTN_DANGER_OUTLINE}
              onClick={() => onDeleteChannel(channel.slug)}
            >
              <ActionIcon name="trash" />
              Remove channel
            </button>
          </section>
        )}

        {error && (
          <p id="err" className="text-[#a52d43] my-2.5 text-[14px]" role="alert">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2.5 mt-4">
          <button type="submit" className={BTN_PRIMARY} disabled={submitting}>
            {isEdit ? 'Save changes' : 'Create channel'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
