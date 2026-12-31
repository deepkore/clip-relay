import { useEffect, useId, useRef, useState } from 'react';
import { clippingPlatforms, copyToClipboard, isValidGmailId, rewardKind } from '../lib/api.js';
import {
  BTN_ICON,
  BTN_PRIMARY,
  BTN_PRIMARY_DANGER,
  BTN_SECONDARY,
  BTN_TEXT,
  DIALOG_CLS,
  INPUT_CLS,
  LABEL_CLS
} from '../lib/ui.js';

function ModalDialog({ open, onClose, title, submitLabel, danger = false, showCancel = false, onSubmit, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setError('');
      setSubmitting(false);
    }
  }, [open, title]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(e);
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
      className={DIALOG_CLS}
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={handleSubmit}>
        <div className="flex justify-between items-center gap-4 mb-3.5">
          <h2 id={titleId} className="text-[20px] font-bold tracking-[-0.7px]">
            {title}
          </h2>
          <button type="button" className={BTN_ICON} aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
        {error && (
          <p className="text-[#a52d43] my-2.5 text-[14px]" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2.5 mt-4">
          {showCancel && (
            <button type="button" className={BTN_SECONDARY} onClick={onClose}>
              Cancel
            </button>
          )}
          <button type="submit" className={danger ? BTN_PRIMARY_DANGER : BTN_PRIMARY} disabled={submitting}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function LoginModal({ open, onClose, onLogin }) {
  const [token, setToken] = useState('');
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    if (open) {
      setToken('');
      setConsent(false);
    }
  }, [open]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Unlock workspace"
      submitLabel="Unlock"
      onSubmit={() => onLogin(token)}
    >
      <label className={LABEL_CLS}>
        Workspace admin token
        <input
          name="token"
          type="password"
          required
          autoComplete="current-password"
          className={INPUT_CLS}
          value={token}
          onChange={e => setToken(e.target.value)}
        />
      </label>
      <label className="flex gap-2.5 items-start font-normal leading-[1.6] text-[13px] my-3.5 text-[#282432]">
        <input
          type="checkbox"
          required
          name="policyConsent"
          className="w-[18px] h-[18px] shrink-0 mt-0.5"
          checked={consent}
          onChange={e => setConsent(e.target.checked)}
        />
        <span>
          I agree to the{' '}
          <a className="text-[#623cc8] underline underline-offset-[3px]" href="/privacy.html" target="_blank" rel="noopener">
            Privacy Policy
          </a>{' '}
          and{' '}
          <a className="text-[#623cc8] underline underline-offset-[3px]" href="/terms.html" target="_blank" rel="noopener">
            Terms of Service
          </a>
          , including the YouTube Terms of Service.
        </span>
      </label>
    </ModalDialog>
  );
}

export function RewardAccountModal({ open, account, onClose, onSave }) {
  const isEdit = Boolean(account?.id);
  const existingPlatforms = account ? clippingPlatforms(account) : ['contentrewards'];
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [platforms, setPlatforms] = useState(['contentrewards']);

  useEffect(() => {
    if (!open) return;
    setName(account?.name || '');
    setId(account?.id || '');
    setPlatforms(account ? clippingPlatforms(account) : ['contentrewards']);
  }, [open, account]);

  function togglePlatform(p) {
    setPlatforms(prev => (prev.includes(p) ? prev.filter(item => item !== p) : [...prev, p]));
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit clipping account' : 'Add clipping account'}
      submitLabel="Save"
      onSubmit={async () => {
        const normalizedId = (isEdit ? account.id : id).trim().toLowerCase();
        if (!isValidGmailId(normalizedId)) {
          throw Error('Clipping account ID must be a valid email address ending with @gmail.com.');
        }
        if (!platforms.length) {
          throw Error('Select at least one clipping platform.');
        }
        await onSave(isEdit ? account.id : null, {
          name,
          id: normalizedId,
          platforms,
          platform: account?.platform || platforms[0]
        });
      }}
    >
      <label className={LABEL_CLS}>
        Account name
        <input
          name="name"
          required
          maxLength={100}
          className={INPUT_CLS}
          value={name}
          onChange={e => setName(e.target.value)}
        />
      </label>
      <label className={LABEL_CLS}>
        Account ID (Gmail)
        <input
          name="id"
          className={INPUT_CLS}
          value={id}
          onChange={e => setId(e.target.value)}
          readOnly={isEdit}
          required={!isEdit}
          type={isEdit ? 'text' : 'email'}
          maxLength={74}
          placeholder="creator@gmail.com"
        />
      </label>
      <fieldset className="border border-[#dddbe5] rounded-lg px-3.5 py-2 my-3.5">
        <legend className="text-[13px] font-semibold px-1 text-[#282432]">Clipping platforms</legend>
        {['contentrewards', 'vyro'].map(p => (
          <label key={p} className="flex items-center gap-2 text-[13px] font-semibold my-2.5 text-[#282432]">
            <input
              type="checkbox"
              className="w-auto m-0"
              checked={platforms.includes(p)}
              disabled={isEdit && existingPlatforms.includes(p)}
              onChange={() => togglePlatform(p)}
            />
            {rewardKind(p)}
          </label>
        ))}
      </fieldset>
      <p className="text-[#71707d] text-[14px] leading-[1.6]">
        Platform logins share this clipping account’s browser profile.
      </p>
    </ModalDialog>
  );
}

export function ConfirmModal({ open, title, message, buttonLabel, onConfirm, onClose }) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      submitLabel={buttonLabel}
      danger
      showCancel
      onSubmit={onConfirm}
    >
      <p className="text-[#71707d] text-[14px] leading-[1.6]">{message}</p>
    </ModalDialog>
  );
}

export function DemoSetupModal({ open, setup, platformName, onClose }) {
  const missing = setup?.missing || [];
  const invalid = setup?.invalid || [];
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Complete workspace setup"
      submitLabel="Close"
      onSubmit={async () => {}}
    >
      <p className="text-[#71707d] text-[14px] leading-[1.6]">
        Add the missing settings to your local .env file or Vercel environment variables.
      </p>
      <ul className="list-disc pl-5 my-2.5 text-[#71707d] text-[14px]">
        {missing.map(name => (
          <li key={name}>
            <code className="font-mono">{name}</code>
          </li>
        ))}
        {invalid.map((msg, i) => (
          <li key={i}>{msg}</li>
        ))}
      </ul>
      <p className="text-[#71707d] text-[14px] leading-[1.6]">
        Restart the local server or redeploy, then reload this page. Configure storage before connecting{' '}
        {platformName}.
      </p>
    </ModalDialog>
  );
}

export function ReconcileModal({ open, job, platform, campaignUrl, onClose, onResolve, onToast }) {
  const [outcome, setOutcome] = useState('');
  const clipUrl = job?.targets?.[platform]?.url || '';

  useEffect(() => {
    if (open) setOutcome('');
  }, [open, job?.id, platform]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Reconcile browser submission"
      submitLabel="Save outcome"
      onSubmit={() => onResolve(job.id, platform, outcome, campaignUrl)}
    >
      <p className="text-[#71707d] text-[14px] leading-[1.6]">
        Stop the worker and check this exact post in the campaign’s Submissions list.
      </p>
      {clipUrl ? (
        <>
          <label className={LABEL_CLS}>
            Published clip link
            <input id="reviewClipLink" className={INPUT_CLS} readOnly value={clipUrl} />
          </label>
          <p className="text-[14px] my-2">
            <a
              className="text-[#623cc8] underline underline-offset-[3px]"
              target="_blank"
              rel="noopener noreferrer"
              href={clipUrl}
            >
              Open clip ↗
            </a>{' '}
            <button
              type="button"
              className={BTN_TEXT}
              onClick={async () => {
                const ok = await copyToClipboard(clipUrl);
                if (ok) onToast('Clip link copied');
                else {
                  const input = document.getElementById('reviewClipLink');
                  input?.focus();
                  input?.select();
                  onToast('Link selected. Press Ctrl+C to copy.');
                }
              }}
            >
              Copy link
            </button>
          </p>
        </>
      ) : (
        <p className="text-[#71707d] text-[14px] leading-[1.6]">
          The published clip link is unavailable. Refresh Activity before resolving.
        </p>
      )}
      {campaignUrl && (
        <p className="text-[14px] my-2">
          <a
            className="text-[#623cc8] underline underline-offset-[3px]"
            target="_blank"
            rel="noopener noreferrer"
            href={campaignUrl}
          >
            Open Content Rewards campaign ↗
          </a>
        </p>
      )}
      <label className={LABEL_CLS}>
        What did you find?
        <select
          required
          name="outcome"
          className={INPUT_CLS}
          value={outcome}
          onChange={e => setOutcome(e.target.value)}
        >
          <option value="">Choose an outcome</option>
          <option value="received">The campaign received this post</option>
          <option value="absent">The post is absent — allow retry</option>
        </select>
      </label>
    </ModalDialog>
  );
}

export function AttachPermalinkModal({ open, jobId, onClose, onAttach }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (open) setUrl('');
  }, [open, jobId]);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Attach published Reel"
      submitLabel="Attach link"
      onSubmit={() => onAttach(jobId, url)}
    >
      <label className={LABEL_CLS}>
        Instagram permalink
        <input
          name="url"
          type="url"
          required
          className={INPUT_CLS}
          value={url}
          onChange={e => setUrl(e.target.value)}
        />
      </label>
    </ModalDialog>
  );
}
