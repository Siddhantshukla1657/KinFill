import type { FieldDescriptor } from '../core/matcher';

/**
 * Checks whether an element is visible to the human user (thwarting hidden-field harvesting).
 */
export function isElementVisible(el: HTMLElement): boolean {
  if (el.hidden || el.style.display === 'none' || el.style.visibility === 'hidden') {
    return false;
  }
  if (el.hasAttribute('disabled')) {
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

  // 4. Check immediate previous sibling element (LABEL, SPAN, P, DIV, etc.)
  const prev = el.previousElementSibling;
  if (prev && ['LABEL', 'SPAN', 'DIV', 'P', 'H4', 'H5'].includes(prev.tagName) && prev.textContent) {
    const text = prev.textContent.trim();
    if (text.length > 0 && text.length < 60) {
      return text;
    }
  }

  // 5. Check parent container ONLY if it is an isolated single-field wrapper (e.g. .form-group, .select-wrapper)
  let curr: HTMLElement | null = el.parentElement;
  for (
    let depth = 0;
    depth < 2 && curr && !['FORM', 'BODY', 'MAIN', 'FIELDSET', 'TABLE', 'TBODY'].includes(curr.tagName);
    depth++
  ) {
    const inputsInContainer = curr.querySelectorAll('input, select, textarea');
    // Only associate if this wrapper contains only this input (prevent cross-field label contamination)
    if (inputsInContainer.length === 1) {
      const label = curr.querySelector('label');
      if (label && label.textContent && !label.contains(el)) {
        const text = label.textContent.trim();
        if (text.length > 0 && text.length < 60) {
          return text;
        }
      }
      const prevSibling = curr.previousElementSibling;
      if (
        prevSibling &&
        ['LABEL', 'SPAN', 'DIV', 'P'].includes(prevSibling.tagName) &&
        prevSibling.textContent
      ) {
        const text = prevSibling.textContent.trim();
        if (text.length > 0 && text.length < 60) {
          return text;
        }
      }
    }
    curr = curr.parentElement;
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

    let optionsSummary: string | undefined;
    let placeholder = el.getAttribute('placeholder') || undefined;

    if (el instanceof HTMLSelectElement) {
      const opts = Array.from(el.options);
      optionsSummary = opts.slice(0, 15).map((o) => o.text.trim()).join(' ');
      if (!placeholder && opts.length > 0) {
        const opt0Text = (opts[0].text || '').trim();
        if (opt0Text) placeholder = opt0Text;
      }
    }

    const descriptor: FieldDescriptor = {
      elementId: el.id || undefined,
      name: el.name || undefined,
      autocomplete: el.getAttribute('autocomplete') || undefined,
      type: (el instanceof HTMLSelectElement ? 'select' : el.type || 'text').toLowerCase(),
      placeholder,
      ariaLabel: el.getAttribute('aria-label') || undefined,
      label: extractLabelText(el),
      maxLength: (el as HTMLInputElement).maxLength > 0 ? (el as HTMLInputElement).maxLength : undefined,
      isFilled: isElementAlreadyFilled(el),
      optionsSummary,
    };

    scanned.push({ descriptor, element: el });
  }

  return scanned;
}
