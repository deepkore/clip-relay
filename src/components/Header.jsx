import { PAGES } from '../lib/api.js';
import { BTN_TEXT } from '../lib/ui.js';

export function Header({ activePage, demo, admin, onLogout }) {
  return (
    <header className="h-[62px] bg-white border-b border-[#e1e1e8] px-[4.5%] flex justify-between items-center text-[#757581] text-xs max-[700px]:h-[44px]">
      <span>
        Workspace <b className="mx-2.5 text-[#b0adba]">/</b>{' '}
        <strong id="crumb" className="text-[#41414e] font-medium">
          {PAGES[activePage] || PAGES.overview}
        </strong>
      </span>
      <div className="flex items-center gap-2">
        <span
          id="modeTop"
          className="mode-dot bg-[#f0eef7] text-[#645577] px-[9px] py-[5px] border border-[#e3dfed] rounded-[30px] text-[11px] font-semibold"
        >
          {demo ? 'Demo workspace' : 'Live workspace'}
        </span>
        {admin && (
          <button type="button" id="signout" className={BTN_TEXT} onClick={onLogout}>
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}
