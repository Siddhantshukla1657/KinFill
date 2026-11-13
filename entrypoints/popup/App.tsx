import React, { useEffect, useState } from 'react';
import {
  isVaultInitialized,
  isVaultUnlocked,
  unlockVault,
  lockVault,
  initializeVault,
  getPublicIndex,
  type PublicIndex,
  getVaultData,
  saveVaultData,
} from '../../src/core/vault/storage';
import { Shield, ShieldAlert, ShieldCheck, User, Users, Settings, Play, RotateCcw, Lock, Eye, EyeOff } from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [publicIndex, setPublicIndex] = useState<PublicIndex | null>(null);

  // Setup form states
  const [masterPassphrase, setMasterPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showSetupPasswords, setShowSetupPasswords] = useState(false);
  const [initialName, setInitialName] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    loadStatus();
  }, []);

  async function loadStatus() {
    setLoading(true);
    setErrorMsg('');
    try {
      const init = await isVaultInitialized();
      const unlocked = await isVaultUnlocked();
      const idx = await getPublicIndex();

      setIsInitialized(init);
      setIsUnlocked(unlocked);
      setPublicIndex(idx);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error checking vault status');
    } finally {
      setLoading(false);
    }
  }

  async function handleInitialize(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (masterPassphrase.length < 6) {
      setErrorMsg('Passphrase must be at least 6 characters.');
      return;
    }
    if (masterPassphrase !== confirmPassphrase) {
      setErrorMsg('Passphrases do not match.');
      return;
    }

    try {
      await initializeVault(masterPassphrase, initialName.trim() || 'Myself');
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to initialize vault.');
    }
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      const ok = await unlockVault(unlockPassword);
      if (!ok) {
        setErrorMsg('Incorrect master passphrase.');
        return;
      }
      setUnlockPassword('');
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to unlock vault.');
    }
  }

  async function handleLock() {
    await lockVault();
    await loadStatus();
  }

  async function handleSwitchActivePerson(personId: string) {
    try {
      const data = await getVaultData();
      data.settings.activePersonId = personId;
      await saveVaultData(data);
      await loadStatus();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleTriggerFill() {
    setStatusMsg('');
    setErrorMsg('');
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      setErrorMsg('No active tab found.');
      return;
    }

    // Check for browser internal pages where extensions cannot run
    if (tab.url?.startsWith('chrome://') || tab.url?.startsWith('edge://') || tab.url?.startsWith('chrome-extension://')) {
      setErrorMsg('Extensions cannot fill browser internal pages. Please switch to a web page with a form.');
      return;
    }

    try {
      let res: any;
      try {
        res = await chrome.tabs.sendMessage(tab.id, {
          action: 'EXECUTE_FILL',
          personId: publicIndex?.activePersonId,
        });
      } catch (err: any) {
        // Content script disconnected or tab loaded before extension reload.
        // Inject content script on-demand using chrome.scripting and retry once!
        if (chrome.scripting && tab.id) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content-scripts/content.js'],
          });
          await new Promise((resolve) => setTimeout(resolve, 150));
          res = await chrome.tabs.sendMessage(tab.id, {
            action: 'EXECUTE_FILL',
            personId: publicIndex?.activePersonId,
          });
        } else {
          throw err;
        }
      }

      if (res && res.success) {
        if (res.filledCount > 0) {
          setStatusMsg(`Filled ${res.filledCount} fields!`);
        } else {
          setStatusMsg(res.message || 'All matching fields are already filled.');
        }
      } else {
        setErrorMsg(res?.message || 'No fields filled');
      }
    } catch (err: any) {
      setErrorMsg('Could not connect to page. Try refreshing the page (F5) and click Fill again.');
    }
  }

  const [showResetConfirm, setShowResetConfirm] = useState(false);

  async function handleHardReset() {
    // Wipe ALL extension storage so the user can re-initialize from scratch.
    // This is the recovery path when the vault is corrupt (e.g. old salt-mismatch bug).
    await chrome.storage.local.clear();
    const session = (chrome.storage as any).session;
    if (session) await session.clear();
    setShowResetConfirm(false);
    await loadStatus();
  }

  async function handleTriggerUndo() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    try {
      let res: any;
      try {
        res = await chrome.tabs.sendMessage(tab.id, { action: 'UNDO_LAST_FILL' });
      } catch (err: any) {
        if (chrome.scripting && tab.id) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content-scripts/content.js'],
          });
          await new Promise((resolve) => setTimeout(resolve, 150));
          res = await chrome.tabs.sendMessage(tab.id, { action: 'UNDO_LAST_FILL' });
        } else {
          throw err;
        }
      }
      setStatusMsg(`Restored ${res?.restoredCount || 0} fields.`);
    } catch (err) {
      setErrorMsg('Failed to undo.');
    }
  }

  function openOptions() {
    if (chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
    } else if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL('options.html'));
    }
  }

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.centerBox}>
          <div style={styles.spinner} />
          <p style={styles.mutedText}>Opening vault...</p>
        </div>
      </div>
    );
  }

  // State 1: Setup Vault
  if (!isInitialized) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <img src="/logo.png" width="24" height="24" alt="KinFill" style={{ borderRadius: 5 }} />
          <h2 style={styles.title}>Welcome to KinFill</h2>
        </div>
        <p style={styles.desc}>
          Store people and fill forms locally. Set a master passphrase to encrypt your device vault.
        </p>
        <form onSubmit={handleInitialize} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Your Name</label>
            <input
              type="text"
              placeholder="e.g. Siddhant"
              value={initialName}
              onChange={(e) => setInitialName(e.target.value)}
              style={styles.input}
              required
            />
          </div>
          <div style={styles.inputGroup}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={styles.label}>Master Passphrase</label>
              <button
                type="button"
                onClick={() => setShowSetupPasswords(!showSetupPasswords)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex', alignItems: 'center', fontSize: 11, gap: 4 }}
              >
                {showSetupPasswords ? <EyeOff style={{ width: 13, height: 13 }} /> : <Eye style={{ width: 13, height: 13 }} />}
                {showSetupPasswords ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              type={showSetupPasswords ? 'text' : 'password'}
              placeholder="At least 6 characters"
              value={masterPassphrase}
              onChange={(e) => setMasterPassphrase(e.target.value)}
              style={styles.input}
              required
            />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>Confirm Passphrase</label>
            <input
              type={showSetupPasswords ? 'text' : 'password'}
              placeholder="Re-enter passphrase"
              value={confirmPassphrase}
              onChange={(e) => setConfirmPassphrase(e.target.value)}
              style={styles.input}
              required
            />
          </div>
          {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}
          <button type="submit" style={styles.primaryBtn}>
            Create Local Vault
          </button>
        </form>
        <p style={styles.microText}>
          No servers or telemetry. If you forget this passphrase, data cannot be recovered.
        </p>
      </div>
    );
  }

  // State 2: Locked Vault
  if (!isUnlocked) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <Lock style={{ color: '#D98B00', width: 22, height: 22 }} />
          <h2 style={styles.title}>Vault Locked</h2>
        </div>
        <p style={styles.desc}>Enter your master passphrase to unlock and fill forms.</p>
        <form onSubmit={handleUnlock} style={styles.form}>
          <div style={{ position: 'relative', width: '100%' }}>
            <input
              type={showUnlockPassword ? 'text' : 'password'}
              placeholder="Master Passphrase"
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              style={{ ...styles.input, width: '100%', paddingRight: 34 }}
              autoFocus
              required
            />
            <button
              type="button"
              onClick={() => setShowUnlockPassword(!showUnlockPassword)}
              style={{
                position: 'absolute',
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#64748B',
                display: 'flex',
                alignItems: 'center',
                padding: 2,
              }}
            >
              {showUnlockPassword ? <EyeOff style={{ width: 15, height: 15 }} /> : <Eye style={{ width: 15, height: 15 }} />}
            </button>
          </div>
          {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}
          <button type="submit" style={styles.primaryBtn}>
            Unlock Vault
          </button>
        </form>
        <div style={styles.footerLinkContainer}>
          <button onClick={openOptions} style={styles.linkBtn}>
            <Settings style={{ width: 14, height: 14, marginRight: 4 }} /> Options
          </button>
          {!showResetConfirm ? (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              style={{ ...styles.linkBtn, color: '#B91C1C', marginLeft: 12 }}
            >
              Reset Vault
            </button>
          ) : (
            <div style={{ marginTop: 10, padding: '8px 10px', backgroundColor: '#FEF2F2', borderRadius: 6, border: '1px solid #FECACA' }}>
              <p style={{ fontSize: 11, color: '#7F1D1D', margin: '0 0 8px 0', lineHeight: 1.4 }}>
                This permanently deletes all vault data. This cannot be undone.
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={handleHardReset}
                  style={{ flex: 1, padding: '5px 8px', fontSize: 11, backgroundColor: '#B91C1C', color: '#FFFFFF', border: 'none', borderRadius: 5, cursor: 'pointer', fontWeight: 600 }}
                >
                  Yes, Delete All Data
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                  style={{ flex: 1, padding: '5px 8px', fontSize: 11, backgroundColor: '#F1F5F9', color: '#334155', border: '1px solid #CBD5E1', borderRadius: 5, cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // State 3: Unlocked - Main Fill View
  const activePerson =
    publicIndex?.peopleHeaders.find((p) => p.id === publicIndex?.activePersonId) ||
    publicIndex?.peopleHeaders[0];

  return (
    <div style={styles.container}>
      {/* Top Bar */}
      <div style={styles.topBar}>
        <div style={styles.brandRow}>
          <img src="/logo.png" width="22" height="22" alt="KinFill" style={{ marginRight: 8, borderRadius: 5 }} />
          <span style={styles.brandName}>KinFill</span>
        </div>
        <div style={styles.topActions}>
          <button onClick={handleLock} title="Lock vault now" style={styles.iconBtn}>
            <Lock style={{ width: 16, height: 16 }} />
          </button>
          <button onClick={openOptions} title="Manage Profiles & Settings" style={styles.iconBtn}>
            <Settings style={{ width: 16, height: 16 }} />
          </button>
        </div>
      </div>

      {/* Active Person Card */}
      <div style={styles.personCard}>
        <div style={styles.avatar}>
          {activePerson?.displayName?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div style={styles.personInfo}>
          <div style={styles.personNameRow}>
            <span style={styles.personName}>{activePerson?.displayName || 'User'}</span>
            <span style={styles.badge}>{activePerson?.relationship || 'Self'}</span>
          </div>
          <span style={styles.personSubtext}>Active Profile</span>
        </div>
      </div>

      {/* Person Switcher Chips if multiple */}
      {publicIndex && publicIndex.peopleHeaders.length > 1 && (
        <div style={styles.chipsRow}>
          <span style={styles.chipsLabel}>Switch:</span>
          {publicIndex.peopleHeaders.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSwitchActivePerson(p.id)}
              style={{
                ...styles.chip,
                ...(p.id === activePerson?.id ? styles.chipActive : {}),
              }}
            >
              {(p.displayName || 'Unknown').split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      {/* Actions */}
      <div style={styles.actionBlock}>
        <button onClick={handleTriggerFill} style={styles.primaryBtnLarge}>
          <Play style={{ width: 18, height: 18, fill: '#FFFFFF', marginRight: 8 }} />
          Fill Active Form
        </button>
        <button onClick={handleTriggerUndo} style={styles.secondaryBtn}>
          <RotateCcw style={{ width: 15, height: 15, marginRight: 6 }} />
          Undo Last Fill
        </button>
      </div>

      {/* Notification status */}
      {statusMsg && <div style={styles.successBanner}>{statusMsg}</div>}
      {errorMsg && <div style={styles.errorBanner}>{errorMsg}</div>}

      {/* Footer */}
      <div style={styles.footer}>
        <span style={styles.shortcutHint}>Shortcut: Alt + Shift + F</span>
        <button onClick={openOptions} style={styles.linkBtn}>
          Manage People & Fields →
        </button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: 320,
    backgroundColor: '#FFFFFF',
    color: '#1B1F27',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '16px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
  centerBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '32px 0',
  },
  spinner: {
    width: 24,
    height: 24,
    border: '3px solid #E2E8F0',
    borderTop: '3px solid #2F6FED',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
    margin: 0,
  },
  desc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 1.4,
    margin: '0 0 14px 0',
  },
  topBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: '1px solid #F1F5F9',
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
  },
  brandName: {
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: '-0.3px',
    color: '#0F172A',
  },
  topActions: {
    display: 'flex',
    gap: 6,
  },
  iconBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#64748B',
    padding: 6,
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  personCard: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 12px',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    marginBottom: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    fontWeight: 600,
    fontSize: 16,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  personInfo: {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
  },
  personNameRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  personName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#0F172A',
  },
  badge: {
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    backgroundColor: '#E0E7FF',
    color: '#3730A3',
    fontWeight: 500,
  },
  personSubtext: {
    fontSize: 11,
    color: '#64748B',
  },
  chipsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    overflowX: 'auto',
    paddingBottom: 8,
    marginBottom: 8,
  },
  chipsLabel: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 0,
  },
  chip: {
    padding: '3px 8px',
    fontSize: 11,
    fontFamily: 'inherit',
    borderRadius: 12,
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    color: '#334155',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    lineHeight: 1.4,
  },
  chipActive: {
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    borderColor: '#2F6FED',
  },
  actionBlock: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    margin: '8px 0',
  },
  primaryBtnLarge: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '11px 16px',
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(47, 111, 237, 0.2)',
  },
  secondaryBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '8px 12px',
    backgroundColor: '#F1F5F9',
    color: '#334155',
    border: '1px solid #CBD5E1',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  primaryBtn: {
    padding: '9px 14px',
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: 500,
    color: '#475569',
  },
  input: {
    padding: '8px 10px',
    fontSize: 13,
    borderRadius: 6,
    border: '1px solid #CBD5E1',
    outline: 'none',
    boxSizing: 'border-box',
  },
  errorBanner: {
    padding: '6px 10px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    borderRadius: 6,
    fontSize: 11,
  },
  successBanner: {
    padding: '6px 10px',
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    borderRadius: 6,
    fontSize: 11,
    marginTop: 4,
  },
  footer: {
    marginTop: 12,
    paddingTop: 8,
    borderTop: '1px solid #F1F5F9',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shortcutHint: {
    fontSize: 10,
    color: '#94A3B8',
  },
  footerLinkContainer: {
    marginTop: 12,
    textAlign: 'center',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#2F6FED',
    fontSize: 11,
    cursor: 'pointer',
    fontWeight: 500,
    display: 'inline-flex',
    alignItems: 'center',
  },
  microText: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 8,
    textAlign: 'center',
  },
  mutedText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 8,
  },
};
