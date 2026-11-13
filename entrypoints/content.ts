import { scanFillableElements, isElementAlreadyFilled } from '../src/content/scanner';
import { setElementValue, recordUndoSnapshot, restoreUndoSnapshot } from '../src/content/injector';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    // Listen for extension commands and messages
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (message.action === 'PING_CONTENT') {
        sendResponse({ status: 'ready' });
        return true;
      }

      if (message.action === 'EXECUTE_FILL') {
        handleExecuteFill(message.personId).then((result) => {
          sendResponse(result);
        });
        return true; // async response
      }

      if (message.action === 'UNDO_LAST_FILL') {
        const count = restoreUndoSnapshot();
        showToast(`Undid fill for ${count} fields.`);
        sendResponse({ restoredCount: count });
        return true;
      }
    });
  },
});

async function handleExecuteFill(personId?: string): Promise<{ success: boolean; filledCount: number; message: string }> {
  const scanned = scanFillableElements();
  if (scanned.length === 0) {
    showToast('KinFill: No fillable fields found on this page.');
    return { success: false, filledCount: 0, message: 'No fillable fields found' };
  }

  // Request resolved values from background worker
  const descriptors = scanned.map((s) => s.descriptor);
  const response = await chrome.runtime.sendMessage({
    action: 'RESOLVE_FILL_PLAN',
    personId,
    descriptors,
  });

  if (!response || !response.plan || response.plan.length === 0) {
    showToast('KinFill: No matching fields could be filled.');
    return { success: false, filledCount: 0, message: 'No matching fields' };
  }

  const elementsToFill: Array<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = [];
  const validPlans: Array<{ element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement; value: string }> = [];

  for (const item of response.plan) {
    const target = scanned[item.index];
    if (target && target.element) {
      // Rule: If a field is already filled, do not edit it (preserves Passenger 1 when filling Passenger 2)
      if (isElementAlreadyFilled(target.element)) {
        continue;
      }
      elementsToFill.push(target.element);
      validPlans.push({ element: target.element, value: item.value });
    }
  }

  if (validPlans.length === 0) {
    showToast('KinFill: Matching fields are already filled. (No empty fields to overwrite)');
    return { success: true, filledCount: 0, message: 'Matching fields already filled' };
  }

  // Record snapshot for undo
  recordUndoSnapshot(elementsToFill);

  // Apply values
  let filledCount = 0;
  for (const plan of validPlans) {
    const ok = setElementValue(plan.element, plan.value);
    if (ok) filledCount++;
  }

  showToast(`KinFill: Filled ${filledCount} fields. (Click Undo in popup)`);
  return { success: true, filledCount, message: `Filled ${filledCount} fields` };
}

/**
 * Renders a lightweight, non-intrusive notification toast on the page.
 */
function showToast(text: string): void {
  const existing = document.getElementById('kinfill-toast-container');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'kinfill-toast-container';
  Object.assign(toast.style, {
    position: 'fixed',
    bottom: '24px',
    right: '24px',
    backgroundColor: '#16181D',
    color: '#FFFFFF',
    padding: '10px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    zIndex: '2147483647',
    pointerEvents: 'none',
    transition: 'opacity 0.25s ease-out, transform 0.25s ease-out',
    opacity: '0',
    transform: 'translateY(10px)',
  });
  toast.textContent = text;
  document.body.appendChild(toast);

  // Fade in
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}
