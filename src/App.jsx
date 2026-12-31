import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  apiRequest,
  clippingPlatforms,
  copyToClipboard,
  DEMO_CHANNELS,
  linkedChannelsForAccount,
  PAGES,
  publishablePlatforms,
  rewardKind
} from './lib/api.js';
import { createPublisher } from './lib/publishing.js';
import { BTN_PRIMARY } from './lib/ui.js';
import { Sidebar } from './components/Sidebar.jsx';
import { Header } from './components/Header.jsx';
import { Toast } from './components/Toast.jsx';
import { PipelineDiagram } from './components/Icons.jsx';
import { OverviewPage } from './components/OverviewPage.jsx';
import { RewardsPage } from './components/RewardsPage.jsx';
import { ActivityPage } from './components/ActivityPage.jsx';
import { SchedulesPage } from './components/SchedulesPage.jsx';
import { ApiGuidePage } from './components/ApiGuidePage.jsx';
import { AccountChannelsDrawer } from './components/AccountChannelsDrawer.jsx';
import { ChannelEditDrawer } from './components/ChannelEditDrawer.jsx';
import { KeyModal } from './components/KeyModal.jsx';
import {
  AttachPermalinkModal,
  ConfirmModal,
  DemoSetupModal,
  LoginModal,
  ReconcileModal,
  RewardAccountModal
} from './components/Modals.jsx';
import { OAuthCompletePage } from './pages/OAuthCompletePage.jsx';
import { DataDeletionPage, PrivacyPage, TermsPage } from './pages/LegalPages.jsx';

function resolveHashPage() {
  const raw = window.location.hash.slice(1);
  if (raw === 'channels') {
    window.location.hash = 'rewards';
    return 'rewards';
  }
  return PAGES[raw] ? raw : 'overview';
}

function Workspace() {
  const [page, setPage] = useState(resolveHashPage);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [demo, setDemo] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [channels, setChannels] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [rewardAccounts, setRewardAccounts] = useState([]);
  const [schedules, setSchedules] = useState([]);

  const [rewardFilter, setRewardFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState('');
  const [activityPage, setActivityPage] = useState(1);
  const [activityPageSize, setActivityPageSize] = useState(25);
  const [, setPublishTick] = useState(0);

  const [toast, setToast] = useState({ message: '', seq: 0 });
  const toastTimerRef = useRef(null);

  const [loginOpen, setLoginOpen] = useState(false);
  const [rewardModal, setRewardModal] = useState({ open: false, account: null });
  const [accountChannelsId, setAccountChannelsId] = useState(null);
  const [channelEdit, setChannelEdit] = useState({ open: false, slug: null, accountId: null });
  const [keyModal, setKeyModal] = useState({ open: false, slug: null, isRevoke: false });
  const [confirmState, setConfirmState] = useState({ open: false, title: '', message: '', buttonLabel: '', onConfirm: null });
  const [demoSetup, setDemoSetup] = useState({ open: false, setup: null, platformName: '' });
  const [reconcileState, setReconcileState] = useState({ open: false, job: null, platform: null, campaignUrl: '' });
  const [attachLinkJobId, setAttachLinkJobId] = useState(null);

  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const adminRef = useRef(admin);
  adminRef.current = admin;
  const demoRef = useRef(demo);
  demoRef.current = demo;
  const youtubeWindowRef = useRef(null);
  const instagramWindowRef = useRef(null);

  const showToast = useCallback((message, duration = 3500) => {
    clearTimeout(toastTimerRef.current);
    setToast(prev => ({ message, seq: prev.seq + 1 }));
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => ({ message: '', seq: prev.seq + 1 }));
    }, duration);
  }, []);

  const errorMsg = useCallback(message => showToast(message, 12000), [showToast]);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const api = useCallback(
    (path, body, method) =>
      apiRequest(path, body, method, () => {
        setAdmin(false);
      }),
    []
  );

  const publisher = useMemo(
    () =>
      createPublisher({
        step: (id, platform) => api(`videos/${id}/publish/${platform}`, {}),
        onUpdate: job => {
          setJobs(prev => prev.map(existing => (existing.id === job.id ? job : existing)));
        },
        onState: () => setPublishTick(n => n + 1)
      }),
    [api]
  );

  const loadChannelLogos = useCallback(
    async targetChannels => {
      const candidates = targetChannels.filter(c => c.youtube || c.instagram);
      if (!candidates.length) return;
      const logos = await Promise.all(
        candidates.map(async c => {
          try {
            const result = await api(`channels/${c.slug}/logo`, {});
            return [c.slug, result.logo];
          } catch {
            return null;
          }
        })
      );
      if (!adminRef.current) return;
      const map = new Map(logos.filter(Boolean));
      if (!map.size) return;
      setChannels(prev =>
        prev.map(c => (map.has(c.slug) ? { ...c, logo: map.get(c.slug) } : c))
      );
    },
    [api]
  );

  const reload = useCallback(
    async (isAdmin = adminRef.current, isDemo = demoRef.current) => {
      if (isDemo) return;
      const prevLogos = new Map(channelsRef.current.filter(c => c.logo).map(c => [c.slug, c.logo]));
      const r = await api('overview');
      const nextChannels = r.channels.map(c =>
        prevLogos.has(c.slug) ? { ...c, logo: prevLogos.get(c.slug) } : c
      );
      setChannels(nextChannels);
      setJobs(r.jobs);
      setRewardAccounts(r.rewardAccounts || []);
      setSchedules(r.schedules || []);
      if (isAdmin) {
        loadChannelLogos(nextChannels);
      }
    },
    [api, loadChannelLogos]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await api('status');
        if (cancelled) return;
        const isDemo = !s.configured;
        setDemo(isDemo);
        demoRef.current = isDemo;
        if (isDemo) {
          setChannels(DEMO_CHANNELS);
          setJobs([]);
        } else {
          const session = await api('auth/session');
          if (cancelled) return;
          const isAuth = Boolean(session.authenticated);
          setAdmin(isAuth);
          adminRef.current = isAuth;
          if (isAuth) await reload(true, false);
        }
      } catch {
        if (!cancelled) setUnavailable(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api, reload]);

  useEffect(() => {
    const onHashChange = () => setPage(resolveHashPage());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onBeforeUnload = e => {
      if (publisher.hasActive()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [publisher]);

  const anyModalOpen =
    loginOpen ||
    rewardModal.open ||
    Boolean(accountChannelsId) ||
    channelEdit.open ||
    keyModal.open ||
    confirmState.open ||
    demoSetup.open ||
    reconcileState.open ||
    Boolean(attachLinkJobId);

  useEffect(() => {
    if (!admin || page !== 'rewards' || anyModalOpen) return undefined;
    const id = setInterval(() => {
      reload().catch(() => {});
    }, 30000);
    return () => clearInterval(id);
  }, [admin, page, anyModalOpen, reload]);

  useEffect(() => {
    const onMessage = async event => {
      if (event.origin !== window.location.origin) return;
      if (event.source === youtubeWindowRef.current && event.data?.type === 'youtube-connection') {
        youtubeWindowRef.current.close();
        youtubeWindowRef.current = null;
        if (event.data.connected) {
          setChannelEdit({ open: false, slug: null, accountId: null });
          try {
            await reload();
            showToast('YouTube connected');
          } catch (error) {
            errorMsg(error.message);
          }
        } else {
          errorMsg(event.data.error || 'YouTube connection cancelled.');
        }
      }
      if (event.source === instagramWindowRef.current && event.data?.type === 'instagram-connection') {
        instagramWindowRef.current.close();
        instagramWindowRef.current = null;
        if (event.data.connected) {
          setChannelEdit({ open: false, slug: null, accountId: null });
          try {
            await reload();
            showToast('Instagram connected');
          } catch (error) {
            errorMsg(error.message);
          }
        } else {
          errorMsg(event.data.error || 'Instagram connection cancelled.');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [reload, showToast, errorMsg]);

  async function handleLogin(token) {
    await api('auth/login', { token });
    setAdmin(true);
    adminRef.current = true;
    await reload(true, false);
  }

  async function handleLogout() {
    try {
      await api('auth/logout', {});
      setAdmin(false);
      adminRef.current = false;
      setChannels([]);
      setJobs([]);
      setRewardAccounts([]);
      setSchedules([]);
      setRewardFilter('');
      setPlatformFilter('');
    } catch (err) {
      errorMsg(err.message);
    }
  }

  async function handleSaveReward(existingId, payload) {
    if (demo) {
      if (!existingId && rewardAccounts.some(a => a.id === payload.id)) {
        throw Error('Account ID is already in use.');
      }
      if (existingId) {
        setRewardAccounts(prev => prev.map(a => (a.id === existingId ? { ...a, ...payload } : a)));
      } else {
        setRewardAccounts(prev => [...prev, payload]);
      }
      return;
    }
    await api(`reward-accounts${existingId ? `/${encodeURIComponent(existingId)}` : ''}`, payload);
    await reload();
  }

  function requestDeleteReward(id) {
    const account = rewardAccounts.find(a => a.id === id);
    if (!account) return;
    const linked = linkedChannelsForAccount(channels, id);
    const linkedSlugs = new Set(linked.map(c => c.slug));
    const uploadCount = jobs.filter(j => linkedSlugs.has(j.channel)).length;
    const parts = [];
    if (linked.length) {
      parts.push(
        `Its ${linked.length} linked channel${linked.length === 1 ? '' : 's'} will be unlinked (not deleted)`
      );
    }
    if (uploadCount) {
      parts.push(
        `${uploadCount} linked upload${uploadCount === 1 ? '' : 's'} (including stored video and thumbnail files) will be permanently deleted`
      );
    }
    const detail = parts.length ? `${parts.join(' and ')}.` : 'This clears its saved worker status.';
    setConfirmState({
      open: true,
      title: 'Delete clipping account',
      message: `Are you sure you want to permanently delete clipping account ${account.name} (${account.id})? ${detail} This cannot be undone.`,
      buttonLabel: 'Delete account',
      onConfirm: async () => {
        if (demo) {
          setRewardAccounts(prev => prev.filter(a => a.id !== id));
          setJobs(prev => prev.filter(j => !linkedSlugs.has(j.channel)));
          setChannels(prev =>
            prev.map(c => {
              const next = { ...c };
              if (next.rewardAccountId === id) delete next.rewardAccountId;
              if (next.rewardAccountIds) {
                next.rewardAccountIds = Object.fromEntries(
                  Object.entries(next.rewardAccountIds).filter(([, v]) => v !== id)
                );
              }
              return next;
            })
          );
        } else {
          await api(`reward-accounts/${encodeURIComponent(id)}`, undefined, 'DELETE');
          await reload();
        }
        if (accountChannelsId === id) setAccountChannelsId(null);
        showToast('Clipping account deleted');
      }
    });
  }

  async function handleCopyRewardCommand(account, platform) {
    if (!clippingPlatforms(account).includes(platform)) return;
    const command = `npm run login -- ${account.id} --platform ${platform}`;
    const ok = await copyToClipboard(command);
    if (!ok) {
      errorMsg('Could not copy the command. Allow clipboard access and try again.');
      return;
    }
    showToast(`${rewardKind(platform)} login command copied`);
  }

  function openChannelEditor(slug, accountId = null) {
    if (!demo && !admin) {
      setLoginOpen(true);
      return;
    }
    if (!slug && !rewardAccounts.find(a => a.id === accountId)) {
      window.location.hash = 'rewards';
      return;
    }
    setChannelEdit({ open: true, slug: slug || null, accountId });
  }

  async function handleSaveChannel(existingSlug, payload) {
    if (demo) {
      if (!existingSlug && channels.some(x => x.slug === payload.slug)) {
        throw Error('That folder is already in use.');
      }
      if (existingSlug) {
        setChannels(prev => prev.map(c => (c.slug === existingSlug ? { ...c, ...payload } : c)));
      } else {
        setChannels(prev => [...prev, payload]);
      }
      showToast(existingSlug ? 'Channel updated' : 'Channel created');
      return;
    }
    await api(`channels${existingSlug ? `/${existingSlug}` : ''}`, payload);
    await reload();
    showToast(existingSlug ? 'Channel updated' : 'Channel created');
  }

  function requestDeleteChannel(slug) {
    const c = channels.find(x => x.slug === slug);
    if (!c) return;
    const videoCount = jobs.filter(j => j.channel === slug).length;
    setConfirmState({
      open: true,
      title: 'Remove channel',
      message: `Are you sure you want to permanently remove channel ${c.name} (/${c.slug}/)${
        videoCount
          ? ` and delete its ${videoCount} upload${videoCount === 1 ? '' : 's'} (including stored video and thumbnail files)`
          : ' and its campaign settings'
      }? This cannot be undone.`,
      buttonLabel: 'Remove channel',
      onConfirm: async () => {
        if (demo) {
          setChannels(prev => prev.filter(x => x.slug !== slug));
          setJobs(prev => prev.filter(j => j.channel !== slug));
        } else {
          await api(`channels/${encodeURIComponent(slug)}`, undefined, 'DELETE');
          await reload();
        }
        if (channelEdit.open && channelEdit.slug === slug) {
          setChannelEdit({ open: false, slug: null, accountId: null });
        }
        showToast('Channel removed');
      }
    });
  }

  async function handleConnectPlatform(platform, slug) {
    const platformName = platform === 'youtube' ? 'YouTube' : 'Instagram';
    try {
      if (demo) {
        const setup = await api('status');
        setChannelEdit({ open: false, slug: null, accountId: null });
        setDemoSetup({ open: true, setup, platformName });
        return;
      }
      const popup = window.open('about:blank', `cliprelay-${platform}`, 'width=600,height=760');
      if (!popup) throw Error(`Allow popups to connect ${platformName}.`);
      if (platform === 'youtube') youtubeWindowRef.current = popup;
      else instagramWindowRef.current = popup;
      try {
        const result = await api(`channels/${slug}/${platform}-connect`, {});
        popup.location = result.url;
      } catch (err) {
        popup.close();
        throw err;
      }
    } catch (err) {
      errorMsg(err.message);
    }
  }

  function openKeyModal(slug, isRevoke) {
    if (demo) {
      showToast('Configure the live workspace to issue agent keys.');
      return;
    }
    setKeyModal({ open: true, slug, isRevoke });
  }

  async function handleKeyConfirm(slug, isRevoke) {
    const result = await api(`channels/${encodeURIComponent(slug)}/${isRevoke ? 'revoke' : 'key'}`, {});
    await reload();
    if (!result.key) {
      showToast('Agent key revoked');
    }
    return result;
  }

  async function handlePublish(id, choice) {
    try {
      const job = jobs.find(j => j.id === id);
      const channel = channels.find(c => c.slug === job?.channel);
      if (!job || !channel) throw Error('Refresh Activity and try again.');
      const available = publishablePlatforms(job, channel);
      const selected = choice === 'both' ? ['youtube', 'instagram'] : [choice];
      if (selected.some(p => !available.includes(p))) {
        throw Error('This platform is already published or needs attention. Refresh Activity.');
      }
      for (const p of selected) {
        await publisher.run(id, p);
      }
      await reload();
      showToast('Publishing steps completed.');
    } catch (err) {
      errorMsg(err.message);
    }
  }

  async function handleAddTarget(id, platform, caption) {
    await api(`videos/${id}/targets/${platform}`, { [`${platform}Description`]: caption });
    await reload();
    showToast(`${platform === 'youtube' ? 'YouTube' : 'Instagram'} target added. Use Publish when ready.`);
  }

  async function handleDispatch(id, platform) {
    try {
      await api(`videos/${id}/dispatch/${platform}`, {});
    } catch (err) {
      errorMsg(err.message);
    } finally {
      await reload();
    }
  }

  async function handleRefresh() {
    try {
      await reload();
      showToast('Activity refreshed');
    } catch (err) {
      errorMsg(err.message);
    }
  }

  const activeAccountForDrawer = rewardAccounts.find(a => a.id === accountChannelsId) || null;
  const editingChannel = channelEdit.slug ? channels.find(c => c.slug === channelEdit.slug) || null : null;
  const editingChannelIndex = editingChannel ? channels.indexOf(editingChannel) : 0;
  const editingParentAccount = channelEdit.accountId
    ? rewardAccounts.find(a => a.id === channelEdit.accountId) || null
    : null;
  const keyChannel = keyModal.slug ? channels.find(c => c.slug === keyModal.slug) || null : null;
  const keyChannelIndex = keyChannel ? channels.indexOf(keyChannel) : 0;

  return (
    <>
      <Sidebar activePage={page} demo={demo} admin={admin} />
      <main className="ml-[222px] max-[930px]:ml-[175px] max-[700px]:ml-0">
        <Header activePage={page} demo={demo} admin={admin} onLogout={handleLogout} />
        <div
          id="content"
          tabIndex={-1}
          className="px-[4.5%] pt-[34px] pb-12 max-w-[1590px] mx-auto outline-none max-[700px]:px-4 max-[700px]:py-[23px]"
        >
          {loading ? null : unavailable ? (
            <>
              <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
                Workspace unavailable
              </h1>
              <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6]">
                Check the server connection and reload.
              </p>
            </>
          ) : !demo && !admin ? (
            <>
              <div className="flex justify-between items-center gap-4 max-[700px]:items-start">
                <div>
                  <h1 className="text-[clamp(28px,3vw,40px)] font-bold tracking-[-1.6px] leading-[1.15]">
                    Publishing workspace
                  </h1>
                  <p className="mt-2 text-[#71707d] text-[14px] leading-[1.6] max-[700px]:text-[13px]">
                    Unlock this workspace to manage channels and agent uploads.
                  </p>
                </div>
                <button
                  type="button"
                  className={`${BTN_PRIMARY} max-[700px]:whitespace-nowrap max-[700px]:p-[9px]`}
                  onClick={() => setLoginOpen(true)}
                >
                  Unlock workspace
                </button>
              </div>
              <PipelineDiagram />
            </>
          ) : page === 'overview' ? (
            <OverviewPage
              channels={channels}
              jobs={jobs}
              rewardAccounts={rewardAccounts}
              demo={demo}
              isPublishing={(id, p) => publisher.isActive(id, p)}
              onEditChannel={slug => openChannelEditor(slug)}
              onPublish={handlePublish}
              onAddTarget={handleAddTarget}
              onDispatch={handleDispatch}
              onResolve={(job, p, campaignUrl) =>
                setReconcileState({ open: true, job, platform: p, campaignUrl })
              }
              onAttachLink={id => setAttachLinkJobId(id)}
              onError={errorMsg}
            />
          ) : page === 'activity' ? (
            <ActivityPage
              jobs={jobs}
              channels={channels}
              rewardAccounts={rewardAccounts}
              rewardFilter={rewardFilter}
              platformFilter={platformFilter}
              activityPage={activityPage}
              activityPageSize={activityPageSize}
              demo={demo}
              isPublishing={(id, p) => publisher.isActive(id, p)}
              onRewardFilterChange={val => {
                setRewardFilter(val);
                setActivityPage(1);
              }}
              onPlatformFilterChange={val => {
                setPlatformFilter(val);
                setActivityPage(1);
              }}
              onPageChange={setActivityPage}
              onPageSizeChange={sz => {
                setActivityPageSize(sz);
                setActivityPage(1);
              }}
              onRefresh={handleRefresh}
              onPublish={handlePublish}
              onAddTarget={handleAddTarget}
              onDispatch={handleDispatch}
              onResolve={(job, p, campaignUrl) =>
                setReconcileState({ open: true, job, platform: p, campaignUrl })
              }
              onAttachLink={id => setAttachLinkJobId(id)}
              onError={errorMsg}
            />
          ) : page === 'rewards' ? (
            <RewardsPage
              rewardAccounts={rewardAccounts}
              channels={channels}
              onAddReward={() => setRewardModal({ open: true, account: null })}
              onEditReward={id =>
                setRewardModal({
                  open: true,
                  account: rewardAccounts.find(a => a.id === id) || null
                })
              }
              onViewChannels={id => setAccountChannelsId(id)}
              onCopyCommand={handleCopyRewardCommand}
              onDeleteReward={requestDeleteReward}
            />
          ) : page === 'schedules' ? (
            <SchedulesPage schedules={schedules} onRefresh={handleRefresh} />
          ) : (
            <ApiGuidePage />
          )}
        </div>
        <div
          className="flex flex-wrap gap-x-6 gap-y-3 px-[4.5%] pt-5 pb-7 border-t border-[#e1dfe8] text-[13px]"
          aria-label="Policies"
        >
          <a
            className="text-[#623cc8] underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-[#8761ff] focus-visible:outline-offset-4"
            href="/privacy.html"
          >
            Privacy Policy
          </a>
          <a
            className="text-[#623cc8] underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-[#8761ff] focus-visible:outline-offset-4"
            href="/terms.html"
          >
            Terms of Service
          </a>
          <a
            className="text-[#623cc8] underline underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-[#8761ff] focus-visible:outline-offset-4"
            href="/data-deletion.html"
          >
            Data Deletion &amp; Contact
          </a>
        </div>
      </main>

      <AccountChannelsDrawer
        account={activeAccountForDrawer}
        channels={channels}
        open={Boolean(accountChannelsId) && !channelEdit.open && !confirmState.open && !demoSetup.open}
        onClose={() => setAccountChannelsId(null)}
        onAddChannel={accountId => openChannelEditor(null, accountId)}
        onOpenChannel={(slug, accountId) => openChannelEditor(slug, accountId)}
        onOpenKeyModal={openKeyModal}
        onDeleteChannel={requestDeleteChannel}
        onToast={showToast}
        onError={errorMsg}
      />

      <ChannelEditDrawer
        open={channelEdit.open}
        channel={editingChannel}
        channelIndex={editingChannelIndex}
        parentAccount={editingParentAccount}
        onClose={() => setChannelEdit({ open: false, slug: null, accountId: null })}
        onSave={handleSaveChannel}
        onConnectPlatform={handleConnectPlatform}
        onOpenKeyModal={openKeyModal}
        onDeleteChannel={requestDeleteChannel}
        onToast={showToast}
      />

      <KeyModal
        open={keyModal.open}
        channel={keyChannel}
        channelIndex={keyChannelIndex}
        isRevoke={keyModal.isRevoke}
        onConfirm={handleKeyConfirm}
        onClose={() => setKeyModal({ open: false, slug: null, isRevoke: false })}
      />

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onLogin={handleLogin}
      />

      <RewardAccountModal
        open={rewardModal.open}
        account={rewardModal.account}
        onClose={() => setRewardModal({ open: false, account: null })}
        onSave={handleSaveReward}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        buttonLabel={confirmState.buttonLabel}
        onConfirm={confirmState.onConfirm || (async () => {})}
        onClose={() => setConfirmState(prev => ({ ...prev, open: false }))}
      />

      <DemoSetupModal
        open={demoSetup.open}
        setup={demoSetup.setup}
        platformName={demoSetup.platformName}
        onClose={() => setDemoSetup(prev => ({ ...prev, open: false }))}
      />

      <ReconcileModal
        open={reconcileState.open}
        job={reconcileState.job}
        platform={reconcileState.platform}
        campaignUrl={reconcileState.campaignUrl}
        onClose={() => setReconcileState(prev => ({ ...prev, open: false }))}
        onResolve={async (id, p, outcome, campaignUrl) => {
          await api(`videos/${id}/submission/${p}`, { step: 'resolve', outcome, campaignUrl });
          await reload();
        }}
        onToast={showToast}
      />

      <AttachPermalinkModal
        open={Boolean(attachLinkJobId)}
        jobId={attachLinkJobId}
        onClose={() => setAttachLinkJobId(null)}
        onAttach={async (id, url) => {
          await api(`videos/${id}/permalink/instagram`, { url });
          await reload();
        }}
      />

      <Toast message={toast.message} seq={toast.seq} topLayerTrigger={anyModalOpen} />
    </>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/oauth-complete.html' || path === '/oauth-complete') {
    return <OAuthCompletePage />;
  }
  if (path === '/privacy.html' || path === '/privacy') {
    return <PrivacyPage />;
  }
  if (path === '/terms.html' || path === '/terms') {
    return <TermsPage />;
  }
  if (path === '/data-deletion.html' || path === '/data-deletion') {
    return <DataDeletionPage />;
  }
  return <Workspace />;
}
