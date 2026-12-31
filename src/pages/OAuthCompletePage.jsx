import { useEffect, useState } from 'react';
import { SURFACE_BOX } from '../lib/ui.js';

let cachedOAuthResult = null;

function parseOAuthResult() {
  if (window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('result') === 'connected';
    const platform = params.get('platform') === 'instagram' ? 'instagram' : 'youtube';
    const platformName = platform === 'instagram' ? 'Instagram' : 'YouTube';
    const error = params.get('error') || 'Please try connecting again.';
    const stage = params.get('stage');
    const displayError = stage ? `${stage}: ${error}` : error;
    cachedOAuthResult = { connected, platform, platformName, displayError, posted: false };
    return cachedOAuthResult;
  }
  if (cachedOAuthResult) return cachedOAuthResult;
  return {
    connected: false,
    platform: 'youtube',
    platformName: 'YouTube',
    displayError: 'Please try connecting again.',
    posted: false
  };
}

export function OAuthCompletePage() {
  const [state] = useState(parseOAuthResult);

  useEffect(() => {
    document.title = 'Account connection';
    if (window.opener && !state.posted) {
      state.posted = true;
      window.opener.postMessage(
        {
          type: `${state.platform}-connection`,
          connected: state.connected,
          error: state.connected ? undefined : state.displayError
        },
        window.location.origin
      );
    }
    if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [state]);

  return (
    <section className={`${SURFACE_BOX} max-w-[540px] mx-auto my-12 p-6`}>
      <h1 id="result" className="text-[28px] font-bold tracking-[-1px] leading-[1.2] mb-2">
        {state.connected ? `${state.platformName} connected` : 'Connection incomplete'}
      </h1>
      <p id="message" className="text-[#71707d] text-[14px] leading-[1.6] mb-4">
        {state.connected
          ? 'You can close this window and return to your channels.'
          : state.displayError}
      </p>
      <a className="text-[#623cc8] text-[14px] font-semibold underline underline-offset-[3px]" href="/#channels">
        Return to channels
      </a>
    </section>
  );
}
