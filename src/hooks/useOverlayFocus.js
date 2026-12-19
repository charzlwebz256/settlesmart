import { useEffect, useRef } from 'react';
import { firstFocusable, trapTab } from '@/lib/focusTrap';

// An open panel takes the focus, keeps Tab inside it, closes on Escape and hands
// the focus back to whatever opened it.
export default function useOverlayFocus(open, containerRef, options = {}) {
  const { onClose, initialFocus } = options;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const timer = setTimeout(() => {
      const target = initialFocus?.current || firstFocusable(containerRef.current);
      if (target && typeof target.focus === 'function') target.focus();
    }, 0);

    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current?.();
        return;
      }
      trapTab(containerRef.current, event);
    };
    document.addEventListener('keydown', onKey);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, [open, containerRef, initialFocus]);
}