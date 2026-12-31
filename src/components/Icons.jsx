import { useEffect, useRef, useState } from 'react';

export function Icon({ name, className = '' }) {
  const cls = `icon w-[19px] h-[19px] fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round] shrink-0 ${className}`.trim();
  switch (name) {
    case 'Overview':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'Channels':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <rect x="3" y="7" width="18" height="14" rx="3" />
          <path d="M7 3h10m-6 8 5 3-5 3z" />
        </svg>
      );
    case 'API keys':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <circle cx="8" cy="9" r="5" />
          <path d="m12 12 8 8 2-2-2-2 1-2-2-1" />
        </svg>
      );
    case 'Activity':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="M2 12h4l3-7 5 14 3-7h5" />
        </svg>
      );
    case 'guide':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v14" />
        </svg>
      );
    case 'route':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <circle cx="4" cy="12" r="2" />
          <circle cx="20" cy="5" r="2" />
          <circle cx="20" cy="19" r="2" />
          <path d="M6 12h4q3 0 3-4t5-3M10 12q3 0 3 4t5 3" />
        </svg>
      );
    case 'wave':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="M2 10v4m4-8v12m4-15v18m4-16v14m4-11v8m4-6v4" />
        </svg>
      );
    case 'clap':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="m3 8 17-5 1 5-17 5zM4 13h17v8H4zM7 7l3 3m3-5 3 3" />
        </svg>
      );
    case 'youtube':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <rect x="2" y="5" width="20" height="14" rx="4" />
          <path d="m10 9 5 3-5 3z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <path d="M17 7h.1" />
        </svg>
      );
    case 'send':
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="m2 11 19-8-6 18-4-7-9-3zm9 3 10-11" />
        </svg>
      );
    case 'box':
    default:
      return (
        <svg aria-hidden="true" className={cls} viewBox="0 0 24 24">
          <path d="m3 7 9-5 9 5-9 5zM3 7v10l9 5 9-5V7m-9 5v10" />
        </svg>
      );
  }
}

export function ActionIcon({ name, className = 'w-[17px] h-[17px]' }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'copy' && (
        <>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4" />
        </>
      )}
      {name === 'edit' && <path d="m15 4 5 5M4 20l4-1L20 7a2 2 0 0 0-5-5L3 14l-1 6z" />}
      {name === 'channels' && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </>
      )}
      {name === 'arrow' && <path d="m9 5 7 7-7 7" />}
      {name === 'platform' && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18" />
        </>
      )}
      {name === 'trash' && (
        <path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v6m4-6v6" />
      )}
    </svg>
  );
}

export function CopySvgIcons({ copied = false, sizeClass = 'w-4 h-4' }) {
  return (
    <>
      <svg
        className={`${sizeClass} shrink-0 ${copied ? 'hidden' : 'block'}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </svg>
      <svg
        className={`${sizeClass} shrink-0 ${copied ? 'block' : 'hidden'}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="20 6 9 17 4 12" />
      </svg>
    </>
  );
}

export function LogoImage({ logo, cover = false }) {
  if (typeof logo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(logo)) {
    return (
      <img
        src={logo}
        alt=""
        width={43}
        height={43}
        decoding="async"
        className={`block w-full h-full ${cover ? 'object-cover' : 'object-contain'}`}
      />
    );
  }
  return <Icon name="wave" />;
}

export function ChannelLogo({ channel, index = 0, sizeClass = 'w-[43px] h-[43px] rounded-[11px]', cover = false }) {
  const bg =
    index % 2
      ? 'bg-gradient-to-br from-[#ff9863] to-[#db5066]'
      : 'bg-gradient-to-br from-[#9b6dff] to-[#5f34be]';
  return (
    <span
      className={`logo ${sizeClass} grid place-items-center text-white shrink-0 overflow-hidden ${bg}`}
      data-channel-logo={channel?.slug || ''}
    >
      {channel?.logo ? (
        <LogoImage logo={channel.logo} cover={cover} />
      ) : (
        <Icon name={index % 2 ? 'clap' : 'wave'} className="!w-[23px] !h-[23px]" />
      )}
    </span>
  );
}

export function PipelineDiagram() {
  return (
    <section className="flow flow-bg mt-[25px] mb-[18px] rounded-[14px] relative overflow-hidden text-white px-[26px] pt-[21px] pb-4 max-[930px]:p-4 max-[700px]:mt-[17px]">
      <div className="flex justify-between items-center gap-4">
        <h2 className="text-[17px] max-[700px]:text-[15px] tracking-[-0.7px] font-bold flex items-center gap-[9px]">
          <Icon name="route" /> Publishing pipeline
        </h2>
        <span className="font-mono text-[10px] font-semibold leading-[1.4] tracking-[1px] text-[#cec2ed] border border-[#676078] rounded-[5px] px-[7px] py-[3px]">
          ROUTE MAP
        </span>
      </div>
      <svg
        className="route block w-full h-[156px] max-[930px]:h-[145px] max-[700px]:h-auto max-[700px]:min-h-[105px]"
        viewBox="0 0 750 162"
        role="img"
        aria-label="Agent sends video to R2, which distributes to YouTube and Instagram and delivers links to campaigns"
      >
        <defs>
          <linearGradient id="lid" x2="1" y2="1">
            <stop stopColor="#d8cdff" />
            <stop offset="1" stopColor="#8c6bff" />
          </linearGradient>
          <linearGradient id="side">
            <stop stopColor="#795bd1" />
            <stop offset="1" stopColor="#b099ff" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="#9884c8" strokeWidth="1.5" strokeDasharray="4 5">
          <path d="M84 70H315M385 70h33q14 0 14-14v-9q0-12 13-12h36m-96 35h33q14 0 14 14v9q0 12 13 12h36M596 35h15q12 0 12 12v10q0 13 14 13h20m-61 35h15q12 0 12-12V83q0-13 14-13" />
        </g>
        <g fill="#b49bff">
          <circle cx="207" cy="70" r="3" />
          <circle cx="429" cy="61" r="3" />
          <circle cx="621" cy="91" r="3" />
        </g>
        <g transform="translate(39 47)">
          <rect width="48" height="45" rx="11" fill="#373246" stroke="#77668c" />
          <path d="m13 15 7 7-7 7m11 0h10" fill="none" stroke="#d1bbff" strokeWidth="3" />
        </g>
        <text x="63" y="116" textAnchor="middle">
          LLM agent
        </text>
        <text className="mini" x="63" y="131" textAnchor="middle">
          Upload API
        </text>
        <g transform="translate(351 62)">
          <ellipse cy="33" rx="54" ry="14" fill="#a282ff" opacity=".12" />
          <path d="m-43 3 43-22 43 22v12L0 37l-43-22z" fill="url(#side)" />
          <path d="m-43 3 43-22 43 22L0 25z" fill="#ba9fff" />
          <path d="m-43 -10 43-22 43 22V2L0 24-43 2z" fill="url(#side)" />
          <path d="m-43-10 43-22 43 22L0 12z" fill="url(#lid)" />
          <path d="m-12-10 12-6 12 6-12 6z" fill="#7858ce" />
        </g>
        <text x="351" y="121" textAnchor="middle">
          Cloudflare R2
        </text>
        <text className="mini" x="351" y="137" textAnchor="middle">
          Channel folders
        </text>
        <g fill="#393445" stroke="#71657e">
          <rect x="479" y="19" width="118" height="32" rx="8" />
          <rect x="479" y="89" width="118" height="32" rx="8" />
          <rect x="655" y="47" width="46" height="45" rx="11" />
        </g>
        <rect x="490" y="28" width="20" height="14" rx="4" fill="#fb656f" />
        <path d="m498 31 6 4-6 4" fill="white" />
        <g stroke="#ef8fc0" fill="none" strokeWidth="2">
          <rect x="491" y="97" width="16" height="16" rx="4" />
          <circle cx="499" cy="105" r="3" />
        </g>
        <text x="517" y="40">
          YouTube
        </text>
        <text x="517" y="110">
          Instagram
        </text>
        <path d="m667 70 8 7 15-17" fill="none" stroke="#a0e8c0" strokeWidth="3" />
        <text x="678" y="116" textAnchor="middle">
          Campaign
        </text>
        <text className="mini" x="678" y="131" textAnchor="middle">
          Post link
        </text>
      </svg>
    </section>
  );
}

export function CopyInputField({
  id,
  label,
  value,
  onChange,
  readOnly = false,
  required = false,
  maxLength,
  placeholder,
  inputClassName = '',
  ariaLabel,
  liveMessage,
  onCopy
}) {
  const inputRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function handleCopy() {
    if (!inputRef.current) return;
    const text = inputRef.current.value;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      inputRef.current.focus();
      inputRef.current.select();
      document.execCommand('copy');
    }
    inputRef.current.focus();
    inputRef.current.select();
    setCopied(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
    if (onCopy) onCopy();
  }

  return (
    <div className="my-1.5">
      <label htmlFor={id} className="block text-[0.875rem] font-semibold text-[#0f172a] mb-2">
        {label}
      </label>
      <div className="flex items-center bg-white border-[1.5px] border-[#cbd5e1] rounded-[10px] p-1 transition-[border-color,box-shadow] duration-200 focus-within:border-[#3b82f6] focus-within:shadow-[0_0_0_3px_rgba(59,130,246,0.15)]">
        <input
          ref={inputRef}
          id={id}
          className={`copy-input flex-1 w-auto mt-0 border-0 rounded-none bg-transparent px-3 py-2 text-[0.9375rem] text-[#0f172a] outline-none focus-visible:outline-none min-w-0 text-ellipsis ${inputClassName}`.trim()}
          value={value}
          onChange={onChange}
          readOnly={readOnly}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
        />
        <button
          type="button"
          className={`inline-flex items-center justify-center gap-1.5 min-w-[102px] shrink-0 px-3.5 py-2 text-[0.875rem] font-semibold text-white border-0 rounded-[7px] transition-[background-color,transform] duration-200 active:scale-[0.97] ${
            copied ? 'bg-[#16a34a] copied' : 'bg-[#0f172a] hover:bg-[#1e293b]'
          }`}
          aria-label={ariaLabel}
          onClick={handleCopy}
        >
          <CopySvgIcons copied={copied} sizeClass="w-4 h-4" />
          <span className="btn-text">{copied ? 'Copied!' : 'Copy'}</span>
        </button>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? liveMessage : ''}
      </span>
    </div>
  );
}
