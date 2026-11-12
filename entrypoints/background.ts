import {
  isVaultInitialized,
  isVaultUnlocked,
  unlockVault,
  lockVault,
  getVaultData,
  getPublicIndex,
} from '../src/core/vault/storage';
import { resolveFillPlan } from '../src/core/resolver';

const ALARM_AUTOLOCK = 'kinfill-autolock';

export default defineBackground(() => {
  // Context Menu setup
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: 'kinfill-fill-page',
      title: 'KinFill: Fill active form',
      contexts: ['page', 'editable'],
    });
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId === 'kinfill-fill-page' && tab?.id) {
      triggerFillInTab(tab.id);
    }
  });

  // Keyboard shortcut listener
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'fill-active-form') {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (activeTab?.id) {
        triggerFillInTab(activeTab.id);
      }
    }
  });

  // Auto-lock alarm listener
  chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === ALARM_AUTOLOCK) {
      await lockVault();
    }
  });

  // Message router
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === 'GET_STATUS') {
      handleGetStatus().then(sendResponse);
      return true;
    }

    if (message.action === 'UNLOCK_VAULT') {
      handleUnlock(message.passphrase).then(sendResponse);
      return true;
    }

    if (message.action === 'LOCK_VAULT') {
      lockVault().then(() => sendResponse({ success: true }));
      return true;
    }

    if (message.action === 'RESOLVE_FILL_PLAN') {
      handleResolveFillPlan(message.descriptors, message.personId).then(sendResponse);
      return true;
    }
  });
});

async function triggerFillInTab(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { action: 'EXECUTE_FILL' });
  } catch (err) {
    console.warn('[KinFill] Could not message content script in tab:', err);
  }
}

async function handleGetStatus(): Promise<any> {
  const initialized = await isVaultInitialized();
  const unlocked = await isVaultUnlocked();
  const index = await getPublicIndex();

  return {
    isInitialized: initialized,
    isUnlocked: unlocked,
    activePersonId: index.activePersonId,
    peopleHeaders: index.peopleHeaders,
  };
}

async function handleUnlock(passphrase: string): Promise<{ success: boolean }> {
  const ok = await unlockVault(passphrase);
  if (ok) {
    resetAutoLockAlarm(15);
  }
  return { success: ok };
}

async function handleResolveFillPlan(descriptors: any[], personId?: string): Promise<any> {
  const unlocked = await isVaultUnlocked();
  if (!unlocked) {
    return { plan: [], error: 'LOCKED' };
  }

  try {
    const vault = await getVaultData();
    resetAutoLockAlarm(vault.settings.lockTimeoutMinutes || 15);
    const plan = resolveFillPlan(descriptors, vault, personId);
    return { plan };
  } catch (err: any) {
    return { plan: [], error: err.message };
  }
}

function resetAutoLockAlarm(delayMinutes: number): void {
  chrome.alarms.create(ALARM_AUTOLOCK, { delayInMinutes: delayMinutes });
}
