import { useEffect, useRef } from 'react';

export function Toast({ message, seq, topLayerTrigger }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (message) {
      el.setAttribute('popover', 'manual');
      if (el.matches(':popover-open')) {
        el.hidePopover();
      }
      el.showPopover();
    } else if (el.matches(':popover-open')) {
      el.hidePopover();
    }
  }, [message, seq, topLayerTrigger]);

  return (
    <div
      id="toast"
      ref={ref}
      role="status"
      className="fixed bottom-[18px] right-5 bg-[#272435] text-white rounded-lg px-4 py-3 text-[13px] z-[3] empty:hidden"
    >
      {message}
    </div>
  );
}
