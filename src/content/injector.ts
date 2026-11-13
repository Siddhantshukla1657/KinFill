import { extractLabelText } from './scanner';

export interface UndoEntry {
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  previousValue: string;
  previousChecked?: boolean;
}

let lastFillUndoStack: UndoEntry[] = [];

/**
 * Normalizes gender values for cross-option comparison.
 */
function getGenderAliases(val: string): string[] {
  const clean = val.trim().toLowerCase();
  if (clean === 'male' || clean === 'm' || clean === '1') {
    return ['male', 'm', '1', 'man', 'boy', 'he', 'him', 'पुरुष'];
  }
  if (clean === 'female' || clean === 'f' || clean === '2') {
    return ['female', 'f', '2', 'woman', 'girl', 'she', 'her', 'महिला', 'स्त्री'];
  }
  if (clean === 'other' || clean === 'o' || clean === '3') {
    return ['other', 'o', '3', 'transgender', 'third gender', 'non-binary', 'nonbinary', 't'];
  }
  return [clean];
}

/**
 * Checks if option text or value matches an alias list.
 */
function isOptionMatch(
  opt: HTMLOptionElement,
  cleanVal: string,
  aliases: string[]
): boolean {
  const optVal = opt.value.trim().toLowerCase();
  const optText = opt.text.trim().toLowerCase();
  const optLabel = (opt.label || '').trim().toLowerCase();

  // 1. Exact match on any alias
  for (const a of aliases) {
    if (optVal === a || optText === a || optLabel === a) {
      return true;
    }
  }

  // 2. Contains match
  if (cleanVal.length > 2 && (optText.includes(cleanVal) || optVal.includes(cleanVal))) {
    return true;
  }

  // 3. Starts-with match for single-letter or prefix options (e.g. "M - Male")
  if (aliases.includes('male') && (optVal === 'm' || optText.startsWith('male') || optText.startsWith('m -') || optText.startsWith('m/'))) {
    return true;
  }
  if (aliases.includes('female') && (optVal === 'f' || optText.startsWith('female') || optText.startsWith('f -') || optText.startsWith('f/'))) {
    return true;
  }

  return false;
}

/**
 * Sets an input, select, radio, or textarea value using native property descriptor setters
 * to ensure modern reactive frameworks (React, Angular, Vue, Svelte) register the change.
 */
export function setElementValue(
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string
): boolean {
  try {
    const isSelect = el instanceof HTMLSelectElement;
    const isTextArea = el instanceof HTMLTextAreaElement;
    const isRadio = el instanceof HTMLInputElement && el.type === 'radio';
    const isCheckbox = el instanceof HTMLInputElement && el.type === 'checkbox';

    // 1. SELECT DROPDOWN
    if (isSelect) {
      const cleanVal = value.trim().toLowerCase();
      const aliases = getGenderAliases(cleanVal);
      let matchedIndex = -1;

      for (let i = 0; i < el.options.length; i++) {
        if (isOptionMatch(el.options[i], cleanVal, aliases)) {
          matchedIndex = i;
          break;
        }
      }

      if (matchedIndex >= 0) {
        const targetOpt = el.options[matchedIndex];

        // 1. Mark individual option selected states
        for (let i = 0; i < el.options.length; i++) {
          el.options[i].selected = (i === matchedIndex);
        }
        el.selectedIndex = matchedIndex;

        // 2. Invoke native prototype descriptor setter to bypass React / Vue / Angular wrappers
        const valDescriptor = Object.getOwnPropertyDescriptor(
          window.HTMLSelectElement.prototype,
          'value'
        );
        if (valDescriptor && valDescriptor.set) {
          valDescriptor.set.call(el, targetOpt.value);
        } else {
          el.value = targetOpt.value;
        }

        // 3. Reset React valueTracker so synthetic change event is recognized
        const tracker = (el as any)._valueTracker;
        if (tracker && typeof tracker.setValue === 'function') {
          tracker.setValue('');
        }
      } else if (el.options.length > 0) {
        // Fallback: direct assignment
        el.value = value;
      }

      el.dispatchEvent(new Event('focus', { bubbles: true }));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('blur', { bubbles: true }));
      highlightElement(el);
      return matchedIndex >= 0 || el.value === value;
    }

    // 2. RADIO BUTTON
    if (isRadio) {
      const cleanVal = value.trim().toLowerCase();
      const aliases = getGenderAliases(cleanVal);

      const radioVal = (el.value || '').trim().toLowerCase();
      const radioLabel = extractLabelText(el).toLowerCase();
      const radioId = (el.id || '').toLowerCase();
      const radioAria = (el.getAttribute('aria-label') || '').toLowerCase();
      const combined = `${radioVal} ${radioLabel} ${radioId} ${radioAria}`;

      // Check if this specific radio button represents the planned value
      let shouldCheck = false;
      for (const a of aliases) {
        if (radioVal === a || radioLabel === a || radioId.includes(a) || radioAria.includes(a)) {
          shouldCheck = true;
          break;
        }
      }

      // Also handle gender substring matches (avoiding "female" matching "male")
      if (!shouldCheck) {
        if (aliases.includes('male') && !combined.includes('female')) {
          if (combined.includes('male') || radioVal === 'm') {
            shouldCheck = true;
          }
        } else if (aliases.includes('female')) {
          if (combined.includes('female') || radioVal === 'f') {
            shouldCheck = true;
          }
        } else if (aliases.includes('other')) {
          if (combined.includes('other') || combined.includes('trans')) {
            shouldCheck = true;
          }
        }
      }

      if (shouldCheck) {
        el.checked = true;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        highlightElement(el);
        return true;
      } else {
        return true;
      }
    }

    // 3. CHECKBOX
    if (isCheckbox) {
      const cleanVal = value.trim().toLowerCase();
      const shouldCheck = ['true', 'yes', '1', 'on'].includes(cleanVal) || el.value.toLowerCase() === cleanVal;
      el.checked = shouldCheck;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      highlightElement(el);
      return true;
    }

    // 4. INPUT (text, date, tel, email, etc.) or TEXTAREA
    const prototype = isTextArea
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;

    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }

    const tracker = (el as any)._valueTracker;
    if (tracker && typeof tracker.setValue === 'function') {
      tracker.setValue('');
    }

    // Dispatch full suite of bubbling events for React/Angular/Vue
    el.dispatchEvent(new Event('focus', { bubbles: true }));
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
    previousChecked:
      el instanceof HTMLInputElement && ['radio', 'checkbox'].includes(el.type)
        ? el.checked
        : undefined,
  }));
}

/**
 * Restores previous values from the last undo snapshot.
 */
export function restoreUndoSnapshot(): number {
  let restoredCount = 0;
  for (const entry of lastFillUndoStack) {
    if (entry.element && document.body.contains(entry.element)) {
      if (
        entry.element instanceof HTMLInputElement &&
        ['radio', 'checkbox'].includes(entry.element.type)
      ) {
        entry.element.checked = Boolean(entry.previousChecked);
        entry.element.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        setElementValue(entry.element, entry.previousValue);
      }
      restoredCount++;
    }
  }
  lastFillUndoStack = [];
  return restoredCount;
}
