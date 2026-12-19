// Arrow keys walk the matches, Enter takes the highlighted one, Escape closes
// the list. With no match highlighted, Enter does whatever the field does.
export function suggestionKeyDown(event, { items, activeIndex, onActive, onPick, onClose, onEnter }) {
  if (event.key === 'Escape') {
    if (items.length) {
      event.preventDefault();
      onClose?.();
    }
    return;
  }

  if (!items.length) {
    if (event.key === 'Enter') {
      event.preventDefault();
      onEnter?.();
    }
    return;
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    onActive(activeIndex < 0 ? 0 : (activeIndex + 1) % items.length);
    return;
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    onActive(activeIndex <= 0 ? items.length - 1 : activeIndex - 1);
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    if (activeIndex >= 0 && items[activeIndex]) onPick(items[activeIndex]);
    else onEnter?.();
  }
}