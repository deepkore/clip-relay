import { useEffect, useRef, useState } from 'react';
import { BTN_ICON, BTN_PRIMARY, BTN_PRIMARY_DANGER, BTN_SECONDARY, DIALOG_CLS } from '../lib/ui.js';
import { ChannelLogo, CopyInputField } from './Icons.jsx';
import { KeyStatusBadge } from './StatusBadge.jsx';

export function KeyModal({ open, channel, channelIndex, isRevoke, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  const [generatedKey, setGeneratedKey] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setGeneratedKey(null);
    setError('');
    setSubmitting(false);
  }, [open, channel?.slug, isRevoke]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && channel) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, channel]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (generatedKey) {
      onClose();
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await onConfirm(channel.slug, isRevoke);
      if (result?.key) {
        setGeneratedKey(result.key);
      } else {
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const title = isRevoke
    ? 'Revoke agent key'
    : channel?.agentKey
      ? 'Rotate agent key'
      : 'Create agent key';
  const buttonLabel = generatedKey
    ? 'Done'
    : isRevoke
      ? 'Revoke key'
      : channel?.agentKey
        ? 'Rotate key'
        : 'Generate key';

  return (
    <dialog
      ref={dialogRef}
      id="keyModal"
      className={`${DIALOG_CLS} !w-[min(520px,96vw)]`}
      aria-labelledby="keyModalTitle"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      {channel && (
        <form id="keyForm" onSubmit={handleSubmit}>
          <div className="flex justify-between items-center gap-4 mb-3.5">
            <h2 id="keyModalTitle" className="text-[20px] font-bold tracking-[-0.7px]">
              {title}
            </h2>
            <button type="button" className={BTN_ICON} aria-label="Close" onClick={onClose}>
              ×
            </button>
          </div>

          <div className="flex items-center gap-3 mb-3.5 p-3 border border-[#e3dfed] rounded-[10px] bg-[#faf9fd]">
            <ChannelLogo channel={channel} index={channelIndex} cover />
            <div className="min-w-0 grid gap-0.5">
              <strong className="text-[14px] text-[#23232e] break-words">{channel.name}</strong>
              <span className="font-mono text-xs text-[#7e7889]">/{channel.slug}/</span>
            </div>
            <div className="ml-auto">
              <KeyStatusBadge active={generatedKey ? true : channel.agentKey} />
            </div>
          </div>

          {generatedKey ? (
            <>
              <div className="grid gap-0.5 mb-3 px-3 py-2.5 border border-[#ead6a0] rounded-lg bg-[#fff8e6] text-[#7c560d] text-[13px]">
                <strong className="text-[13px]">Save this key now</strong>
                <span>For security, this key is shown only once.</span>
              </div>
              <CopyInputField
                id="generatedApiKey"
                label="Agent API key"
                value={generatedKey}
                readOnly
                inputClassName="font-mono !text-[0.8125rem]"
                ariaLabel="Copy API key"
                liveMessage="API key copied to clipboard"
              />
            </>
          ) : (
            <p className="text-[#71707d] text-[14px] leading-[1.6]">
              {isRevoke
                ? 'Agents using the current key for this channel will lose access immediately.'
                : channel.agentKey
                  ? 'Rotating creates a new key. Agents using the current key will lose access immediately.'
                  : 'Generate a channel-scoped Bearer token for uploading and publishing videos on this channel.'}
            </p>
          )}

          {error && (
            <p id="keyErr" className="text-[#a52d43] my-2.5 text-[14px]" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 mt-4">
            {!generatedKey && (
              <button type="button" className={BTN_SECONDARY} onClick={onClose}>
                Cancel
              </button>
            )}
            <button
              type="submit"
              className={isRevoke && !generatedKey ? BTN_PRIMARY_DANGER : BTN_PRIMARY}
              disabled={submitting}
            >
              {buttonLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
