import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';

export const WHEEL_ITEM_H = 44;
const VISIBLE_ROWS = 5;

// One snapping column: the value in the middle band is the selection, the ones
// above and below fade away. Arrow keys move the selection for the keyboard.
export default function TimeWheel({ label, values, value, onChange, format }) {
  const id = useId();
  const node = useRef(null);
  const timer = useRef(null);
  const index = Math.max(0, values.indexOf(value));

  // Follow the selection, including the value it opens on.
  useEffect(() => {
    const element = node.current;
    if (!element) return;
    const target = index * WHEEL_ITEM_H;
    if (Math.abs(element.scrollTop - target) > 2) {
      element.scrollTo({ top: target, behavior: 'smooth' });
    }
  }, [index]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // A scroll settles on the nearest row and that row becomes the value.
  const settle = () => {
    const element = node.current;
    if (!element) return;
    const next = Math.min(values.length - 1, Math.max(0, Math.round(element.scrollTop / WHEEL_ITEM_H)));
    if (values[next] !== value) onChange(values[next]);
  };

  const move = (delta) => {
    const next = Math.min(values.length - 1, Math.max(0, index + delta));
    if (values[next] !== value) onChange(values[next]);
  };

  return (
    <div
      ref={node}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${id}-${index}`}
      onScroll={() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(settle, 130);
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          move(-1);
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          move(1);
        } else if (event.key === 'PageUp') {
          event.preventDefault();
          move(-5);
        } else if (event.key === 'PageDown') {
          event.preventDefault();
          move(5);
        } else if (event.key === 'Home') {
          event.preventDefault();
          onChange(values[0]);
        } else if (event.key === 'End') {
          event.preventDefault();
          onChange(values[values.length - 1]);
        }
      }}
      className="h-[220px] flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl focus-visible:outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{
        paddingTop: ((VISIBLE_ROWS - 1) / 2) * WHEEL_ITEM_H,
        paddingBottom: ((VISIBLE_ROWS - 1) / 2) * WHEEL_ITEM_H,
      }}
    >
      {values.map((item, position) => (
        <div
          key={item}
          id={`${id}-${position}`}
          role="option"
          aria-selected={item === value}
          onClick={() => onChange(item)}
          className={cn(
            'flex snap-center items-center justify-center font-heading tabular-nums transition-all',
            item === value
              ? 'text-2xl font-bold text-foreground'
              : 'text-lg font-medium text-muted-foreground/50'
          )}
          style={{ height: WHEEL_ITEM_H }}
        >
          {format ? format(item) : item}
        </div>
      ))}
    </div>
  );
}