import { formatPublishDate, statusTone } from '../lib/api.js';

const TONE_CLASSES = {
  success: 'bg-[#e5f5ef] text-[#236e56] border-[#b8dfcd]',
  pending: 'bg-[#fff5db] text-[#805b13] border-[#ead6a0]',
  progress: 'bg-[#eaf2ff] text-[#2459a6] border-[#c4d8f5]',
  scheduled: 'bg-[#f0eaff] text-[#6941b0] border-[#d8c9f3]',
  warning: 'bg-[#fff0df] text-[#934b12] border-[#efc69e]',
  error: 'bg-[#fdecef] text-[#a52d43] border-[#efbdc6]',
  neutral: 'bg-[#f1f2f5] text-[#555b69] border-[#dce0e6]'
};

export function StatusBadge({ status }) {
  const tone = statusTone(status);
  return (
    <span
      className={`tag inline-flex items-center leading-[1.4] whitespace-nowrap px-[9px] py-[5px] border rounded-[30px] text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      }`}
    >
      {status}
    </span>
  );
}

export function PublishDate({ value }) {
  const formatted = formatPublishDate(value);
  if (!formatted) return <span className="block text-[#7e7889] text-xs mt-1">—</span>;
  return <time dateTime={formatted.iso}>{formatted.label}</time>;
}

export function KeyStatusBadge({ active }) {
  return (
    <span
      className={`tag inline-flex items-center leading-[1.4] whitespace-nowrap px-[9px] py-[5px] border rounded-[30px] text-[11px] font-semibold ${
        active ? TONE_CLASSES.success : TONE_CLASSES.neutral
      }`}
    >
      {active ? 'Active' : 'No key'}
    </span>
  );
}
