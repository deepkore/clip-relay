import { useEffect } from 'react';

const LINK_CLS = 'text-[#623cc8] underline underline-offset-[3px] hover:text-[#422292] break-words';
const H2_CLS = 'text-[21px] font-bold leading-[1.4] mt-8 mb-3 text-[#292633]';
const P_CLS = 'text-[#514d5f] my-3';

function LegalLayout({ title, eyebrow = 'ClipRelay / Legal', subtitle, updated, children }) {
  useEffect(() => {
    document.title = `${title} · ClipRelay`;
  }, [title]);

  return (
    <div className="min-h-screen bg-[#f7f7fa] text-[#292633] font-sans text-base leading-[1.75]">
      <header className="bg-[#171721] text-white py-6 px-[max(24px,calc((100%-880px)/2))] flex gap-6 items-center justify-between flex-wrap max-[540px]:px-6 max-[540px]:py-5">
        <a className="text-white text-[25px] font-bold no-underline tracking-[-1px]" href="/">
          ClipRelay
        </a>
        <nav className="flex gap-5 flex-wrap text-[14px] max-[540px]:gap-3" aria-label="Legal">
          <a className="text-white hover:underline" href="/privacy.html">
            Privacy Policy
          </a>
          <a className="text-white hover:underline" href="/terms.html">
            Terms of Service
          </a>
          <a className="text-white hover:underline" href="/data-deletion.html">
            Data Deletion &amp; Contact
          </a>
        </nav>
      </header>
      <main className="max-w-[880px] mx-auto my-12 px-6 max-[540px]:mt-7">
        <p className="text-[13px] text-[#696075] uppercase tracking-[2px] font-bold">{eyebrow}</p>
        <h1 className="text-[clamp(32px,6vw,48px)] font-bold tracking-[-1.5px] leading-[1.15] my-3">{title}</h1>
        <p className={P_CLS}>{subtitle}</p>
        <p className="text-[13px] text-[#696075]">Last updated: {updated}</p>
        <article className="bg-white border border-[#e1dfe8] rounded-2xl p-[clamp(20px,4vw,40px)] mt-4">
          {children}
        </article>
      </main>
      <footer className="max-w-[880px] mx-auto mt-8 px-6 pb-8 text-[14px]">
        <nav className="flex flex-wrap gap-5" aria-label="Footer">
          <a className={LINK_CLS} href="/">
            Back to workspace
          </a>
          <a className={LINK_CLS} href="/privacy.html">
            Privacy Policy
          </a>
          <a className={LINK_CLS} href="/terms.html">
            Terms of Service
          </a>
          <a className={LINK_CLS} href="/data-deletion.html">
            Data Deletion &amp; Contact
          </a>
        </nav>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="Your videos. Your channels. Your instructions."
      updated="November 27, 2026"
    >
      <div className="bg-[#eee8fc] border-l-4 border-[#8761ff] rounded-lg px-[22px] py-[18px] mb-7">
        <p className="m-0 text-[#514d5f]">
          ClipRelay helps you schedule and publish videos to accounts you connect. We use the information needed to
          operate that workflow. We do not sell your personal information or use it for advertising.
        </p>
      </div>
      <h2 className={H2_CLS}>Who this policy covers</h2>
      <p className={P_CLS}>
        This policy explains how ClipRelay handles information when you use this publishing workspace, connect a
        channel, upload content, or request support.
      </p>
      <h2 className={H2_CLS}>Information used to provide the service</h2>
      <ul className="list-disc pl-6 text-[#514d5f] space-y-2 my-3">
        <li>
          <strong>Connected accounts:</strong> YouTube channel IDs and names, and OAuth authorization tokens that let
          us identify your channel and upload videos with your permission. ClipRelay uses YouTube API Services. Google
          handles sign-in; we do not ask for or store your Google password.
        </li>
        <li>
          <strong>Content and publishing instructions:</strong> videos, thumbnails, titles, descriptions, captions,
          selected destinations, schedules, campaign details, and publishing settings you or your authorized agents
          provide.
        </li>
        <li>
          <strong>Operational records:</strong> upload and publishing status, resulting post IDs and links, error
          information, workspace sessions, and access credentials needed to run and secure the service. Hosting
          providers may process technical request information such as IP addresses and request logs.
        </li>
        <li>
          <strong>Optional integrations:</strong> connected Instagram account details and authorization tokens, and
          reward-account or campaign information when you configure those features.
        </li>
      </ul>
      <h2 className={H2_CLS}>How information is used and shared</h2>
      <p className={P_CLS}>
        We use this information to connect your accounts, store and process uploads, carry out publishing instructions,
        show results, troubleshoot failures, and secure the workspace. Authorized workspace administrators and agents
        can access information needed for those tasks.
      </p>
      <p className={P_CLS}>
        Content and associated metadata are sent to YouTube or other destinations you select. Videos and thumbnails are
        stored in Cloudflare R2; application records are stored in the configured PostgreSQL database. Hosting and
        infrastructure providers process information to operate the service. If you enable campaign delivery,
        published post links and relevant campaign details are sent to your configured campaign service or worker.
      </p>
      <p className={P_CLS}>
        We do not sell user data, use Google user data for advertising, or use it to train general-purpose AI models.
        Our use and transfer of information received from Google APIs will adhere to the{' '}
        <a className={LINK_CLS} href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including its Limited Use requirements.
      </p>
      <h2 className={H2_CLS}>Cookies and security</h2>
      <p className={P_CLS}>
        ClipRelay uses essential session cookies to keep the workspace signed in and temporary authorization cookies to
        secure account connections. It does not use advertising or analytics cookies. Stored platform tokens are
        encrypted in the application database. Keep your workspace token and agent API keys private.
      </p>
      <h2 className={H2_CLS}>Retention and deletion</h2>
      <p className={P_CLS}>
        Uploads, channel connections, and publishing records are retained to support your workspace and publishing
        history until removed by the operator. Uploads are not automatically deleted when publishing finishes. You can
        request removal of connected-account information, uploaded files, and associated publishing records using our{' '}
        <a className={LINK_CLS} href="/data-deletion.html">
          data-deletion instructions
        </a>
        . Disconnecting access does not itself remove videos already published on YouTube.
      </p>
      <h2 className={H2_CLS}>Your choices and Google services</h2>
      <p className={P_CLS}>
        You decide which accounts to connect and which content to submit for publishing. You can revoke ClipRelay’s
        Google access at any time through{' '}
        <a className={LINK_CLS} href="https://security.google.com/settings/security/permissions">
          Google Account permissions
        </a>
        . Revocation prevents further authorized access and may cause pending publishing tasks to fail. Request deletion
        separately so the operator can remove stored information and stop pending tasks.
      </p>
      <p className={P_CLS}>
        Google’s handling of information is described in the{' '}
        <a className={LINK_CLS} href="https://policies.google.com/privacy">
          Google Privacy Policy
        </a>
        . Use of YouTube is also subject to the{' '}
        <a className={LINK_CLS} href="https://www.youtube.com/t/terms">
          YouTube Terms of Service
        </a>
        .
      </p>
      <h2 className={H2_CLS}>Contact and policy updates</h2>
      <p className={P_CLS}>
        For privacy questions, complaints, or deletion requests, contact the workspace operator who provided your
        ClipRelay access. Include your channel URL or ID and the scope of your request. Never send passwords, access
        tokens, or API keys.
      </p>
      <p className={P_CLS}>
        Changes to this policy will be published here with an updated date. We will request renewed consent before using
        Google user data for a materially different purpose.
      </p>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="Clear terms for scheduling and publishing."
      updated="November 27, 2026"
    >
      <div className="bg-[#eee8fc] border-l-4 border-[#8761ff] rounded-lg px-[22px] py-[18px] mb-7">
        <p className="m-0 text-[#514d5f]">
          You provide the videos and publishing instructions; ClipRelay sends them to the connected accounts you
          authorize.
        </p>
      </div>
      <h2 className={H2_CLS}>Using ClipRelay</h2>
      <p className={P_CLS}>
        By using ClipRelay, you agree to these terms and the{' '}
        <a className={LINK_CLS} href="/privacy.html">
          Privacy Policy
        </a>
        . By using this API client, you also agree to be bound by the{' '}
        <a className={LINK_CLS} href="https://www.youtube.com/t/terms">
          YouTube Terms of Service
        </a>
        . ClipRelay uses YouTube API Services and is not endorsed by YouTube or Google.
      </p>
      <h2 className={H2_CLS}>Your accounts and content</h2>
      <p className={P_CLS}>
        Only connect accounts you own or are authorized to manage. You retain ownership of your content and grant
        ClipRelay permission to store, process, and transmit it as needed to carry out your instructions. You are
        responsible for having the rights to upload and publish your videos, music, images, and other materials, and for
        following the rules of each destination platform.
      </p>
      <h2 className={H2_CLS}>Publishing authorization</h2>
      <p className={P_CLS}>
        Submitting content for publishing authorizes ClipRelay to upload it to the selected connected accounts using
        your chosen settings and the service’s publishing workflow. Review your channel, content, visibility, and timing
        before submission. Instructions submitted by agents using your API keys are treated as authorized instructions.
        Keep those keys secure.
      </p>
      <h2 className={H2_CLS}>Availability and scheduling</h2>
      <p className={P_CLS}>
        Publishing depends on platform permissions, quotas, processing, network availability, and the configured
        scheduler. Exact publication times, successful uploads, reach, and campaign rewards are not guaranteed. Check
        publishing status and resolve errors. Revoking platform access may stop pending tasks but does not undo
        completed uploads.
      </p>
      <h2 className={H2_CLS}>Acceptable use</h2>
      <p className={P_CLS}>
        Do not use ClipRelay for unlawful content, copyright infringement, spam, unauthorized account access, or
        attempts to bypass platform restrictions or service security.
      </p>
      <h2 className={H2_CLS}>Stopping use and deleting data</h2>
      <p className={P_CLS}>
        You can stop using the service and revoke platform access at any time. Follow the{' '}
        <a className={LINK_CLS} href="/data-deletion.html">
          data-deletion instructions
        </a>{' '}
        to request removal of stored data and cancellation of pending tasks. Manage or delete videos already published
        using the destination platform.
      </p>
      <h2 className={H2_CLS}>Service responsibility</h2>
      <p className={P_CLS}>
        The service is provided as available. To the extent permitted by applicable law, ClipRelay does not warrant
        uninterrupted or error-free operation and is not responsible for third-party platform decisions or outages.
        Nothing in these terms excludes rights or responsibilities that cannot lawfully be excluded.
      </p>
      <h2 className={H2_CLS}>Contact and changes</h2>
      <p className={P_CLS}>
        For privacy questions, complaints, or deletion requests, contact the workspace operator who provided your
        ClipRelay access. Include your channel URL or ID and the scope of your request. Never send passwords, access
        tokens, or API keys.
      </p>
      <p className={P_CLS}>
        Updated terms will be published on this page. Review the current terms before continuing to use the service.
      </p>
    </LegalLayout>
  );
}

export function DataDeletionPage() {
  return (
    <LegalLayout
      title="Data Deletion & Contact"
      subtitle="Control access and request removal of your data."
      updated="November 27, 2026"
    >
      <div className="bg-[#eee8fc] border-l-4 border-[#8761ff] rounded-lg px-[22px] py-[18px] mb-7">
        <p className="m-0 text-[#514d5f]">
          Revoking access and deleting stored data are separate actions. Use the steps below to do both.
        </p>
      </div>
      <h2 className={H2_CLS}>1. Revoke YouTube access</h2>
      <p className={P_CLS}>
        Open{' '}
        <a className={LINK_CLS} href="https://security.google.com/settings/security/permissions">
          Google Account permissions
        </a>
        , select the application used to connect ClipRelay, and remove its access. This prevents future authorized
        YouTube API requests. For other connected platforms, remove the application through that platform’s account
        settings.
      </p>
      <h2 className={H2_CLS}>2. Request deletion from ClipRelay</h2>
      <p className={P_CLS}>
        For privacy questions, complaints, or deletion requests, contact the workspace operator who provided your
        ClipRelay access. Include your channel URL or ID and the scope of your request. Never send passwords, access
        tokens, or API keys.
      </p>
      <p className={P_CLS}>
        State whether you want to delete a specific upload or all data associated with a channel. Ask the operator to
        stop pending publishing tasks and remove connected-account tokens and identifiers, uploaded videos and
        thumbnails, and associated publishing and campaign records. The operator may need to verify that you control
        the affected channel before deleting data.
      </p>
      <h2 className={H2_CLS}>3. Manage content already published</h2>
      <p className={P_CLS}>
        Removing data from ClipRelay does not delete posts from YouTube, Instagram, or campaign destinations. Use{' '}
        <a className={LINK_CLS} href="https://studio.youtube.com/">
          YouTube Studio
        </a>{' '}
        or the relevant platform to manage or delete published content.
      </p>
      <h2 className={H2_CLS}>Questions or complaints</h2>
      <p className={P_CLS}>
        Contact the workspace operator using the same channel through which you received workspace access. For details
        about information processed by ClipRelay, read the{' '}
        <a className={LINK_CLS} href="/privacy.html">
          Privacy Policy
        </a>
        .
      </p>
    </LegalLayout>
  );
}
