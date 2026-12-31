import { PAGES } from '../lib/api.js';
import { Icon } from './Icons.jsx';

export function Sidebar({ activePage, demo, admin }) {
  return (
    <aside className="fixed inset-[0_auto_0_0] w-[222px] bg-[#171721] text-[#c1c0cd] flex flex-col px-4 py-7 z-[1] max-[930px]:w-[175px] max-[700px]:static max-[700px]:w-full max-[700px]:px-4 max-[700px]:py-3">
      <a
        className="brand flex gap-2.5 items-center text-white text-[25px] font-bold no-underline tracking-[-1.4px] mx-2 mb-[50px] max-[930px]:text-[23px] max-[700px]:mx-0 max-[700px]:mb-2.5 max-[700px]:text-[21px]"
        href="#overview"
      >
        <span className="brandmark relative w-8 h-8 rounded-[9px] bg-[#8761ff] grid place-items-center text-[0px] max-[700px]:w-[29px] max-[700px]:h-[29px]">
          ▰
        </span>
        ClipRelay
      </a>
      <small className="font-mono font-semibold text-[10px] leading-[1.4] tracking-[1.6px] text-[#9492a6] px-[13px] mb-3 max-[700px]:hidden">
        WORKSPACE
      </small>
      <nav id="nav" className="grid gap-[5px] max-[700px]:flex max-[700px]:overflow-auto max-[700px]:gap-[3px]">
        {Object.entries(PAGES).map(([key, label]) => {
          const iconName = key === 'guide' ? 'guide' : key === 'rewards' ? 'box' : key === 'schedules' ? 'route' : label;
          const isActive = activePage === key;
          return (
            <a
              key={key}
              href={`#${key}`}
              className={`flex items-center gap-[13px] no-underline text-[14px] font-medium px-3.5 py-3 rounded-[7px] max-[700px]:text-xs max-[700px]:gap-[5px] max-[700px]:px-[9px] max-[700px]:py-[7px] max-[700px]:whitespace-nowrap ${
                isActive
                  ? 'active text-white bg-[#302b43]'
                  : 'text-[#b6b5c5] hover:text-white hover:bg-[#302b43]'
              }`}
            >
              <Icon
                name={iconName}
                className={`max-[700px]:!w-3.5 max-[700px]:!h-3.5 ${isActive ? 'text-[#b39bff]' : ''}`}
              />
              {label}
            </a>
          );
        })}
      </nav>
      <footer className="mt-auto flex items-center gap-2.5 border-t border-[#373640] pt-[22px] px-[5px] text-[#efedf5] text-[13px] font-semibold max-[700px]:hidden">
        <span className="grid place-items-center bg-[#363241] text-[#d7c7ff] border border-[#514665] rounded-[9px] w-[34px] h-[34px] text-xs">
          CR
        </span>
        <span>
          Creator workspace
          <em id="mode" className="block text-[11px] not-italic text-[#aaa8ba] mt-[3px]">
            {demo ? 'Preview mode' : admin ? 'Administrator' : 'Locked'}
          </em>
        </span>
      </footer>
    </aside>
  );
}
