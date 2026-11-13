import type { FieldDescriptor } from '../core/matcher';

/**
 * Checks whether an element is visible to the human user (thwarting hidden-field harvesting).
 */
export function isElementVisible(el: HTMLElement): boolean {
  if (el.hidden || el.style.display === 'none' || el.style.visibility === 'hidden') {
    return false;
  }
  if (el.hasAttribute('disabled') || el.hasAttribute('readonly')) {
    return false;
  }
  if (typeof el.checkVisibility === 'function') {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) {
      return false;
    }
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Checks whether a form input, select, or radio button has already been filled by the user
 * or an earlier step (e.g. multi-passenger booking).
 * If already filled, KinFill preserves existing values and does not overwrite them.
 */
export function isElementAlreadyFilled(el: HTMLElement): boolean {
  if (el instanceof HTMLSelectElement) {
    if (el.selectedIndex <= 0) return false;
    const selectedOpt = el.options[el.selectedIndex];
    if (!selectedOpt) return false;
    const val = (selectedOpt.value || '').trim();
    const txt = (selectedOpt.text || '').trim().toLowerCase();
    if (!val || txt === '' || txt.startsWith('select') || txt.startsWith('choose') || txt.includes('--') || txt.startsWith('pick')) {
      return false;
    }
    return true;
  }

  if (el instanceof HTMLInputElement) {
    if (el.type === 'radio') {
      if (el.checked) return true;
      if (el.name) {
        const root = el.form || el.closest('form') || el.ownerDocument || document;
        const checkedInGroup = root.querySelector(`input[type="radio"][name="${CSS.escape(el.name)}"]:checked`);
        return Boolean(checkedInGroup);
      }
      return false;
    }
    if (el.type === 'checkbox') {
      return el.checked;
    }
    return Boolean(el.value && el.value.trim().length > 0);
  }

  if (el instanceof HTMLTextAreaElement) {
    return Boolean(el.value && el.value.trim().length > 0);
  }

  return false;
}

/**
 * Extracts label text associated with an input element.
 */
export function extractLabelText(el: HTMLElement): string {
  // 1. Check aria-labelledby
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const labelEl = document.getElementById(labelledBy);
    if (labelEl && labelEl.textContent) {
      return labelEl.textContent.trim();
    }
  }

  // 2. Check <label for="...">
  if (el.id) {
    const labelFor = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (labelFor && labelFor.textContent) {
      return labelFor.textContent.trim();
    }
  }

  // 3. Check closest enclosing <label>
  const enclosingLabel = el.closest('label');
  if (enclosingLabel && enclosingLabel.textContent) {
    // Clone without the input itself to avoid duplicate text
    const clone = enclosingLabel.cloneNode(true) as HTMLElement;
    const innerInputs = clone.querySelectorAll('input, select, textarea');
    innerInputs.forEach((i) => i.remove());
    return (clone.textContent || '').trim();
  }

  // 4. Check preceding sibling or nearby container label
  const parent = el.parentElement;
  if (parent) {
    const prev = el.previousElementSibling;
    if (prev && ['LABEL', 'SPAN', 'DIV'].includes(prev.tagName) && prev.textContent) {
      const text = prev.textContent.trim();
      if (text.length > 0 && text.length < 50) {
        return text;
      }
    }
  }

  return '';
}

export interface ScannedElementInfo {
  descriptor: FieldDescriptor;
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
}

/**
 * Scans the active document for all visible fillable form inputs.
 */
export function scanFillableElements(): ScannedElementInfo[] {
  const elements = Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"]):not([type="file"]), select, textarea'
    )
  );

  const scanned: ScannedElementInfo[] = [];

  for (const el of elements) {
    if (!isElementVisible(el)) continue;

    const descriptor: FieldDescriptor = {
      elementId: el.id || undefined,
      name: el.name || undefined,
      autocomplete: el.getAttribute('autocomplete') || undefined,
      type: (el instanceof HTMLSelectElement ? 'select' : el.type || 'text').toLowerCase(),
      placeholder: el.getAttribute('placeholder') || undefined,
      ariaLabel: el.getAttribute('aria-label') || undefined,
      label: extractLabelText(el),
      maxLength: (el as HTMLInputElement).maxLength > 0 ? (el as HTMLInputElement).maxLength : undefined,
      isFilled: isElementAlreadyFilled(el),
    };

    scanned.push({ descriptor, element: el });
  }

  return scanned;
}
