export interface UndoEntry {
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  previousValue: string;
}

let lastFillUndoStack: UndoEntry[] = [];

/**
 * Sets an input, select, or textarea value using native property descriptor setters
 * to ensure modern reactive frameworks (React, Angular, Vue, Svelte) register the change.
 */
export function setElementValue(
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string
): boolean {
  try {
    const isSelect = el instanceof HTMLSelectElement;
    const isTextArea = el instanceof HTMLTextAreaElement;

    if (isSelect) {
      // Find matching option by value or text
      const cleanVal = value.trim().toLowerCase();
      let matched = false;

      for (let i = 0; i < el.options.length; i++) {
        const opt = el.options[i];
        if (
          opt.value.trim().toLowerCase() === cleanVal ||
          opt.text.trim().toLowerCase() === cleanVal ||
          opt.text.trim().toLowerCase().includes(cleanVal)
        ) {
          el.selectedIndex = i;
          matched = true;
          break;
        }
      }

      if (!matched && el.options.length > 0) {
        // Fallback: direct value assignment
        el.value = value;
      }

      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      highlightElement(el);
      return true;
    }

    // Input or TextArea
    const prototype = isTextArea
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;

    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    // Dispatch full suite of bubbling events
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: value }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));

    highlightElement(el);
    return true;
  } catch (err) {
    console.warn('[KinFill] Error injecting value into field:', err);
    return false;
  }
}

/**
 * Provides a gentle highlight outline on filled fields that gracefully fades away.
 */
function highlightElement(el: HTMLElement): void {
  const originalOutline = el.style.outline;
  const originalTransition = el.style.transition;

  el.style.transition = 'outline 0.2s ease-in-out';
  el.style.outline = '2px solid #2F6FED';

  setTimeout(() => {
    el.style.outline = '2px solid transparent';
    setTimeout(() => {
      el.style.outline = originalOutline;
      el.style.transition = originalTransition;
    }, 400);
  }, 1200);
}

/**
 * Saves an undo snapshot of the current values of targeted elements.
 */
export function recordUndoSnapshot(
  elements: Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
): void {
  lastFillUndoStack = elements.map((el) => ({
    element: el,
    previousValue: el.value,
  }));
}

/**
 * Restores previous values from the last undo snapshot.
 */
export function restoreUndoSnapshot(): number {
  let restoredCount = 0;
  for (const entry of lastFillUndoStack) {
    if (entry.element && document.body.contains(entry.element)) {
      setElementValue(entry.element, entry.previousValue);
      restoredCount++;
    }
  }
  lastFillUndoStack = [];
  return restoredCount;
}
