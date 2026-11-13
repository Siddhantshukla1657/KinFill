import React, { useEffect, useState, useMemo } from 'react';
import type {
  VaultData,
  Person,
  Address,
  FieldDef,
  FieldValue,
} from '../../src/common/types';
import {
  isVaultInitialized,
  isVaultUnlocked,
  unlockVault,
  lockVault,
  getVaultData,
  saveVaultData,
  exportVault,
  importVault,
} from '../../src/core/vault/storage';
import { calculateAge, composeSingleLineAddress } from '../../src/core/transform';
import {
  Shield,
  ShieldCheck,
  Users,
  MapPin,
  FileText,
  Lock,
  Plus,
  Trash2,
  Download,
  Upload,
  Check,
  AlertCircle,
  Search,
  ExternalLink,
  CreditCard,
  IdCard,
  UserCheck,
  Key,
  Eye,
  EyeOff,
} from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUnlockPassword, setShowUnlockPassword] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  async function handleHardReset() {
    await chrome.storage.local.clear();
    const session = (chrome.storage as any).session;
    if (session) await session.clear();
    setShowResetConfirm(false);
    window.location.reload();
  }

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'people' | 'addresses' | 'custom' | 'security'>('people');

  // Search filter for people
  const [searchQuery, setSearchQuery] = useState('');

  // Vault data state
  const [vault, setVault] = useState<VaultData | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  // Address modal / edit state
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  // Custom Field edit state
  const [newCustomLabel, setNewCustomLabel] = useState('');
  const [newCustomType, setNewCustomType] = useState<any>('text');
  const [newCustomKeywords, setNewCustomKeywords] = useState('');
  const [newCustomSensitive, setNewCustomSensitive] = useState(false);

  // Export / Import states
  const [exportPassword, setExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [importFileContent, setImportFileContent] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setErrorMsg('');
    try {
      const init = await isVaultInitialized();
      if (!init) {
        setErrorMsg('Vault has not been created yet. Please open the KinFill extension popup to initialize.');
        setLoading(false);
        return;
      }
      const unlocked = await isVaultUnlocked();
      setIsUnlocked(unlocked);

      if (unlocked) {
        const data = await getVaultData();
        setVault(data);
        if (data.people.length > 0 && !selectedPersonId) {
          setSelectedPersonId(data.settings.activePersonId || data.people[0].id);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error loading vault');
    } finally {
      setLoading(false);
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
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleLock() {
    await lockVault();
    setIsUnlocked(false);
  }

  async function saveChanges(updatedVault: VaultData) {
    try {
      await saveVaultData(updatedVault);
      setVault({ ...updatedVault });
      setSuccessMsg('Changes saved to encrypted vault.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save changes.');
    }
  }

  // Filtered people
  const filteredPeople = useMemo(() => {
    if (!vault) return [];
    if (!searchQuery.trim()) return vault.people;
    const q = searchQuery.toLowerCase();
    return vault.people.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.relationship.toLowerCase().includes(q)
    );
  }, [vault, searchQuery]);

  // Person CRUD
  function handleAddPerson() {
    if (!vault) return;
    const newId = 'person_' + Date.now().toString(36);
    const newPerson: Person = {
      id: newId,
      displayName: 'New Person',
      relationship: 'Family',
      isSelf: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated = {
      ...vault,
      people: [...vault.people, newPerson],
    };
    setSelectedPersonId(newId);
    saveChanges(updated);
  }

  function handleDeletePerson(id: string) {
    if (!vault) return;
    if (vault.people.length <= 1) {
      alert('You must keep at least one profile in your vault.');
      return;
    }
    const target = vault.people.find((p) => p.id === id);
    if (!confirm(`Are you sure you want to delete profile for "${target?.displayName}"?`)) return;

    const remaining = vault.people.filter((p) => p.id !== id);
    const updated = {
      ...vault,
      people: remaining,
      fieldValues: vault.fieldValues.filter((v) => v.personId !== id),
      nameVariants: vault.nameVariants.filter((n) => n.personId !== id),
      settings: {
        ...vault.settings,
        activePersonId: vault.settings.activePersonId === id ? remaining[0].id : vault.settings.activePersonId,
      },
    };
    setSelectedPersonId(updated.settings.activePersonId);
    saveChanges(updated);
  }

  function handleUpdatePersonField(personId: string, fieldId: string, value: string) {
    if (!vault) return;
    const existingIdx = vault.fieldValues.findIndex(
      (v) => v.personId === personId && v.fieldId === fieldId
    );
    const updatedValues = [...vault.fieldValues];
    if (existingIdx >= 0) {
      updatedValues[existingIdx] = { personId, fieldId, value };
    } else {
      updatedValues.push({ personId, fieldId, value });
    }
    saveChanges({ ...vault, fieldValues: updatedValues });
  }

  function getFieldValue(personId: string, fieldId: string): string {
    if (!vault) return '';
    return vault.fieldValues.find((v) => v.personId === personId && v.fieldId === fieldId)?.value || '';
  }

  // Address CRUD
  function handleAddAddress() {
    setEditingAddress({
      id: 'addr_' + Date.now().toString(36),
      label: 'Home Address',
      line1: '',
      line2: '',
      city: '',
      state: '',
      pincode: '',
      country: 'India',
    });
  }

  function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!vault || !editingAddress) return;
    const existingIdx = vault.addresses.findIndex((a) => a.id === editingAddress.id);
    let updatedAddresses = [...vault.addresses];
    if (existingIdx >= 0) {
      updatedAddresses[existingIdx] = editingAddress;
    } else {
      updatedAddresses.push(editingAddress);
    }
    saveChanges({ ...vault, addresses: updatedAddresses });
    setEditingAddress(null);
  }

  function handleDeleteAddress(id: string) {
    if (!vault) return;
    if (!confirm('Delete this address? Linked profiles will be unlinked.')) return;
    const updated = {
      ...vault,
      addresses: vault.addresses.filter((a) => a.id !== id),
      people: vault.people.map((p) => (p.defaultAddressId === id ? { ...p, defaultAddressId: undefined } : p)),
    };
    saveChanges(updated);
  }

  // Custom Fields
  function handleAddCustomField(e: React.FormEvent) {
    e.preventDefault();
    if (!vault || !newCustomLabel.trim()) return;

    const fieldId = 'custom.' + newCustomLabel.toLowerCase().replace(/[^a-z0-9]/g, '_');
    const newDef: FieldDef = {
      id: fieldId,
      label: newCustomLabel.trim(),
      type: newCustomType,
      scope: 'person',
      sensitive: newCustomSensitive,
      keywords: newCustomKeywords.split(',').map((k) => k.trim()).filter(Boolean),
      group: 'Custom Fields',
    };

    saveChanges({
      ...vault,
      fieldDefs: [...vault.fieldDefs, newDef],
    });

    setNewCustomLabel('');
    setNewCustomKeywords('');
    setNewCustomSensitive(false);
  }

  // Export / Import
  async function handleExport() {
    setErrorMsg('');
    if (!exportPassword) {
      setErrorMsg('Please enter a passphrase to encrypt your backup file.');
      return;
    }
    try {
      const data = await exportVault(exportPassword);
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `kinfill-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessMsg('Encrypted vault backup downloaded successfully.');
      setExportPassword('');
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleImport() {
    setErrorMsg('');
    if (!importFileContent) {
      setErrorMsg('Please select a valid KinFill JSON export file.');
      return;
    }
    if (!importPassword) {
      setErrorMsg('Please enter the passphrase used to encrypt this backup.');
      return;
    }
    try {
      const parsed = JSON.parse(importFileContent);
      await importVault(parsed, importPassword, 'merge');
      await loadData();
      setSuccessMsg('Backup imported and merged successfully.');
      setImportFileContent('');
      setImportPassword('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Import failed. Check your passphrase.');
    }
  }

  if (loading) {
    return (
      <div style={styles.loadingScreen}>
        <div style={styles.spinner} />
        <p style={{ marginTop: 14, color: '#64748B', fontSize: 14 }}>Opening KinFill Local Vault...</p>
      </div>
    );
  }

  // Locked State
  if (!isUnlocked) {
    return (
      <div style={styles.lockedPage}>
        <div style={styles.lockBox}>
          <img src="/logo.png" width="64" height="64" alt="KinFill" style={{ marginBottom: 16 }} />
          <h2 style={{ margin: '0 0 6px 0', fontSize: 22, color: '#0F172A', fontWeight: 700 }}>
            Unlock KinFill Vault
          </h2>
          <p style={{ color: '#64748B', fontSize: 13, marginBottom: 24, lineHeight: 1.5 }}>
            All profiles, IDs, and shared addresses are encrypted locally on this device. Enter your master passphrase to continue.
          </p>
          <form onSubmit={handleUnlock} style={{ width: '100%' }}>
            <div style={{ position: 'relative', width: '100%', marginBottom: 14 }}>
              <input
                type={showUnlockPassword ? 'text' : 'password'}
                placeholder="Master Passphrase"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                style={{ ...styles.fullWidthInput, paddingRight: 40 }}
                autoFocus
                required
              />
              <button
                type="button"
                onClick={() => setShowUnlockPassword(!showUnlockPassword)}
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {showUnlockPassword ? <EyeOff style={{ width: 18, height: 18 }} /> : <Eye style={{ width: 18, height: 18 }} />}
              </button>
            </div>
            {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}
            <button type="submit" style={styles.primaryBtnLarge}>
              Unlock Management Dashboard
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: 'center', width: '100%' }}>
            {!showResetConfirm ? (
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#DC2626',
                  fontSize: 12,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Forgot passphrase or corrupted vault? Reset Vault
              </button>
            ) : (
              <div style={{ marginTop: 12, padding: 14, backgroundColor: '#FEF2F2', borderRadius: 8, border: '1px solid #FECACA', textAlign: 'left' }}>
                <p style={{ fontSize: 13, color: '#991B1B', margin: '0 0 10px 0', lineHeight: 1.4, fontWeight: 500 }}>
                  This permanently wipes all local vault data and restores KinFill to initial setup. This cannot be undone.
                </p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={handleHardReset}
                    style={{
                      padding: '8px 14px',
                      fontSize: 12,
                      backgroundColor: '#DC2626',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: 6,
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    Yes, Delete Everything & Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    style={{
                      padding: '8px 14px',
                      fontSize: 12,
                      backgroundColor: '#F1F5F9',
                      color: '#334155',
                      border: '1px solid #CBD5E1',
                      borderRadius: 6,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const selectedPerson = vault?.people.find((p) => p.id === selectedPersonId) || vault?.people[0];
  const linkedAddress = selectedPerson?.defaultAddressId
    ? vault?.addresses.find((a) => a.id === selectedPerson.defaultAddressId)
    : null;

  const currentDob = selectedPerson ? getFieldValue(selectedPerson.id, 'identity.dob') : '';
  const calculatedAge = currentDob ? calculateAge(currentDob) : null;

  return (
    <div style={styles.dashboardContainer}>
      {/* Top Global Bar */}
      <header style={styles.topHeader}>
        <div style={styles.brandContainer}>
          <img src="/logo.png" width="32" height="32" alt="KinFill" style={{ marginRight: 10, borderRadius: 6 }} />
          <div>
            <div style={styles.brandTitle}>KinFill</div>
            <div style={styles.brandSubtitle}>Local Vault & Form Automation</div>
          </div>
          <span style={styles.vaultBadge}>
            <ShieldCheck style={{ width: 14, height: 14, marginRight: 5, color: '#10B981' }} />
            AES-GCM-256 Encrypted
          </span>
        </div>

        <div style={styles.headerRight}>
          <button onClick={handleLock} style={styles.headerLockBtn} title="Lock vault immediately">
            <Lock style={{ width: 15, height: 15, marginRight: 6 }} />
            Lock Vault
          </button>
        </div>
      </header>

      {/* Main Workspace (Sidebar + Canvas) */}
      <div style={styles.workspace}>
        {/* Left Navigation Sidebar */}
        <aside style={styles.leftNavSidebar}>
          <div style={styles.navSectionLabel}>DATA ENTITIES</div>
          <button
            onClick={() => setActiveTab('people')}
            style={{ ...styles.navTabBtn, ...(activeTab === 'people' ? styles.navTabBtnActive : {}) }}
          >
            <Users style={{ width: 18, height: 18, marginRight: 10 }} />
            <span>People & Profiles</span>
            <span style={styles.navCountBadge}>{vault?.people.length || 0}</span>
          </button>
          <button
            onClick={() => setActiveTab('addresses')}
            style={{ ...styles.navTabBtn, ...(activeTab === 'addresses' ? styles.navTabBtnActive : {}) }}
          >
            <MapPin style={{ width: 18, height: 18, marginRight: 10 }} />
            <span>Shared Addresses</span>
            <span style={styles.navCountBadge}>{vault?.addresses.length || 0}</span>
          </button>

          <div style={{ ...styles.navSectionLabel, marginTop: 24 }}>CONFIGURATION</div>
          <button
            onClick={() => setActiveTab('custom')}
            style={{ ...styles.navTabBtn, ...(activeTab === 'custom' ? styles.navTabBtnActive : {}) }}
          >
            <FileText style={{ width: 18, height: 18, marginRight: 10 }} />
            <span>Custom Fields</span>
            <span style={styles.navCountBadge}>
              {vault?.fieldDefs.filter((f) => f.id.startsWith('custom.')).length || 0}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('security')}
            style={{ ...styles.navTabBtn, ...(activeTab === 'security' ? styles.navTabBtnActive : {}) }}
          >
            <Key style={{ width: 18, height: 18, marginRight: 10 }} />
            <span>Data, Backups & Lock</span>
          </button>

          {/* Quick Stats Panel at bottom of sidebar */}
          <div style={styles.sidebarFooter}>
            <div style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600 }}>STORAGE STATUS</div>
            <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
              Active Profile: <strong style={{ color: '#0F172A' }}>{vault?.people.find(p => p.id === vault?.settings.activePersonId)?.displayName || 'None'}</strong>
            </div>
            <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>
              Auto-lock: {vault?.settings.lockTimeoutMinutes || 15} mins
            </div>
          </div>
        </aside>

        {/* Content Canvas */}
        <main style={styles.contentCanvas}>
          {successMsg && (
            <div style={styles.successToast}>
              <Check style={{ width: 16, height: 16, marginRight: 8, color: '#16A34A' }} />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div style={styles.errorToast}>
              <AlertCircle style={{ width: 16, height: 16, marginRight: 8, color: '#DC2626' }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* TAB 1: PEOPLE & PROFILES */}
          {activeTab === 'people' && selectedPerson && (
            <div style={styles.peopleLayout}>
              {/* People Selector Column */}
              <div style={styles.peopleListColumn}>
                <div style={styles.columnTop}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Profiles</h3>
                    <button onClick={handleAddPerson} style={styles.primaryAddBtn}>
                      <Plus style={{ width: 14, height: 14, marginRight: 4 }} /> Add Person
                    </button>
                  </div>
                  {/* Search filter input */}
                  <div style={styles.searchContainer}>
                    <Search style={{ width: 15, height: 15, color: '#94A3B8', marginRight: 8 }} />
                    <input
                      type="text"
                      placeholder="Search people..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={styles.searchInput}
                    />
                  </div>
                </div>

                {/* People List */}
                <div style={styles.peopleScrollList}>
                  {filteredPeople.map((p) => {
                    const isSelected = p.id === selectedPerson.id;
                    const initials = p.displayName.trim().charAt(0).toUpperCase() || 'P';
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPersonId(p.id)}
                        style={{
                          ...styles.personCardItem,
                          ...(isSelected ? styles.personCardItemSelected : {}),
                        }}
                      >
                        <div style={{
                          ...styles.avatarCircle,
                          backgroundColor: isSelected ? '#2563EB' : '#E2E8F0',
                          color: isSelected ? '#FFFFFF' : '#475569',
                        }}>
                          {initials}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {p.displayName}
                          </div>
                          <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
                            <span style={styles.relationTag}>{p.relationship}</span>
                            {p.isSelf && <span style={styles.selfTag}>Self</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Main Profile Editor Column */}
              <div style={styles.profileEditorColumn}>
                {/* Header Banner */}
                <div style={styles.editorHeaderCard}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={styles.largeAvatar}>
                      {selectedPerson.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#0F172A' }}>
                        {selectedPerson.displayName}
                      </h2>
                      <div style={{ fontSize: 13, color: '#64748B', marginTop: 4 }}>
                        {selectedPerson.relationship} {selectedPerson.isSelf ? '• Primary Profile' : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      onClick={() => {
                        if (!vault) return;
                        saveChanges({
                          ...vault,
                          settings: { ...vault.settings, activePersonId: selectedPerson.id },
                        });
                      }}
                      style={{
                        ...styles.actionBtnSecondary,
                        borderColor: vault.settings.activePersonId === selectedPerson.id ? '#2563EB' : '#CBD5E1',
                        color: vault.settings.activePersonId === selectedPerson.id ? '#2563EB' : '#334155',
                      }}
                    >
                      {vault.settings.activePersonId === selectedPerson.id ? '✓ Currently Active' : 'Set as Active'}
                    </button>
                    <button
                      onClick={() => {
                        if (!vault) return;
                        saveChanges({
                          ...vault,
                          people: vault.people.map((p) => ({
                            ...p,
                            isSelf: p.id === selectedPerson.id,
                          })),
                        });
                      }}
                      style={{
                        ...styles.actionBtnSecondary,
                        backgroundColor: selectedPerson.isSelf ? '#DCFCE7' : '#FFFFFF',
                        color: selectedPerson.isSelf ? '#15803D' : '#334155',
                      }}
                    >
                      {selectedPerson.isSelf ? '✓ Primary Self' : 'Set as Self'}
                    </button>
                    <button
                      onClick={() => handleDeletePerson(selectedPerson.id)}
                      style={styles.actionBtnDanger}
                      title="Delete profile"
                    >
                      <Trash2 style={{ width: 16, height: 16 }} />
                    </button>
                  </div>
                </div>

                {/* Form Sections */}
                <div style={styles.editorSections}>
                  {/* Section: Basic Identity */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <UserCheck style={{ width: 18, height: 18, color: '#2563EB', marginRight: 8 }} />
                      <h4 style={styles.cardHeading}>Basic Profile</h4>
                    </div>
                    <div style={styles.formGrid2}>
                      <div>
                        <label style={styles.fieldLabel}>Display Name</label>
                        <input
                          type="text"
                          value={selectedPerson.displayName}
                          onChange={(e) => {
                            if (!vault) return;
                            saveChanges({
                              ...vault,
                              people: vault.people.map((p) =>
                                p.id === selectedPerson.id ? { ...p, displayName: e.target.value } : p
                              ),
                            });
                          }}
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Relationship to You</label>
                        <input
                          type="text"
                          placeholder="e.g. Self, Sister, Father, Mother, Colleague"
                          value={selectedPerson.relationship}
                          onChange={(e) => {
                            if (!vault) return;
                            saveChanges({
                              ...vault,
                              people: vault.people.map((p) =>
                                p.id === selectedPerson.id ? { ...p, relationship: e.target.value } : p
                              ),
                            });
                          }}
                          style={styles.textInput}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section: Identity & Names */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <IdCard style={{ width: 18, height: 18, color: '#2563EB', marginRight: 8 }} />
                      <h4 style={styles.cardHeading}>Names & Identity</h4>
                    </div>
                    <div style={styles.formGrid3}>
                      <div>
                        <label style={styles.fieldLabel}>First Name</label>
                        <input
                          type="text"
                          placeholder="First Name"
                          value={getFieldValue(selectedPerson.id, 'identity.first_name')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.first_name', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Middle Name</label>
                        <input
                          type="text"
                          placeholder="Middle Name (Optional)"
                          value={getFieldValue(selectedPerson.id, 'identity.middle_name')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.middle_name', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Last Name / Surname</label>
                        <input
                          type="text"
                          placeholder="Last Name"
                          value={getFieldValue(selectedPerson.id, 'identity.last_name')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.last_name', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                    </div>

                    <div style={{ ...styles.formGrid3, marginTop: 14 }}>
                      <div>
                        <label style={styles.fieldLabel}>Gender</label>
                        <select
                          value={getFieldValue(selectedPerson.id, 'identity.gender')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.gender', e.target.value)
                          }
                          style={styles.selectInput}
                        >
                          <option value="">Select Gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>
                          Date of Birth {calculatedAge !== null && <span style={{ color: '#2563EB' }}>({calculatedAge} yrs)</span>}
                        </label>
                        <input
                          type="date"
                          value={getFieldValue(selectedPerson.id, 'identity.dob')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.dob', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Father's / Guardian's Name</label>
                        <input
                          type="text"
                          placeholder="Full Father's Name"
                          value={getFieldValue(selectedPerson.id, 'identity.father_name')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'identity.father_name', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section: Contact */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <h4 style={styles.cardHeading}>Contact Information</h4>
                    </div>
                    <div style={styles.formGrid2}>
                      <div>
                        <label style={styles.fieldLabel}>Primary Mobile Number</label>
                        <input
                          type="tel"
                          placeholder="10-digit mobile number"
                          value={getFieldValue(selectedPerson.id, 'contact.phone')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'contact.phone', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Alternate Mobile Number</label>
                        <input
                          type="tel"
                          placeholder="Alternate phone (Optional)"
                          value={getFieldValue(selectedPerson.id, 'contact.alt_phone')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'contact.alt_phone', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div style={{ gridColumn: 'span 2', marginTop: 8 }}>
                        <label style={styles.fieldLabel}>Email Address</label>
                        <input
                          type="email"
                          placeholder="name@example.com"
                          value={getFieldValue(selectedPerson.id, 'contact.email')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'contact.email', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section: Linked Address */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <MapPin style={{ width: 18, height: 18, color: '#2563EB', marginRight: 8 }} />
                      <h4 style={styles.cardHeading}>Linked Address</h4>
                    </div>
                    <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 12px 0' }}>
                      Select which shared home or office address to use when auto-filling forms for {selectedPerson.displayName}.
                    </p>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                      <select
                        value={selectedPerson.defaultAddressId || ''}
                        onChange={(e) => {
                          if (!vault) return;
                          saveChanges({
                            ...vault,
                            people: vault.people.map((p) =>
                              p.id === selectedPerson.id ? { ...p, defaultAddressId: e.target.value || undefined } : p
                            ),
                          });
                        }}
                        style={{ ...styles.selectInput, maxWidth: 360 }}
                      >
                        <option value="">No address linked</option>
                        {vault?.addresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label} — {a.city}, {a.state} ({a.pincode})
                          </option>
                        ))}
                      </select>
                      <button onClick={() => setActiveTab('addresses')} style={styles.actionBtnSecondary}>
                        Manage Shared Addresses →
                      </button>
                    </div>

                    {linkedAddress && (
                      <div style={styles.addressPreviewBox}>
                        <div style={{ fontWeight: 600, fontSize: 13, color: '#0F172A' }}>{linkedAddress.label}</div>
                        <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                          {composeSingleLineAddress(linkedAddress)}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section: Official IDs (Encrypted) */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <Lock style={{ width: 18, height: 18, color: '#D97706', marginRight: 8 }} />
                      <h4 style={styles.cardHeading}>Official IDs (AES-GCM-256 Encrypted)</h4>
                    </div>
                    <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 14px 0' }}>
                      Encrypted in your local vault. Never transmitted over network.
                    </p>
                    <div style={styles.formGrid2}>
                      <div>
                        <label style={styles.fieldLabel}>Aadhaar Number</label>
                        <input
                          type="text"
                          placeholder="12-digit number"
                          value={getFieldValue(selectedPerson.id, 'id.aadhaar')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'id.aadhaar', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>PAN Card Number</label>
                        <input
                          type="text"
                          placeholder="10-digit PAN (e.g. ABCDE1234F)"
                          value={getFieldValue(selectedPerson.id, 'id.pan')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'id.pan', e.target.value.toUpperCase())
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <label style={styles.fieldLabel}>Passport Number</label>
                        <input
                          type="text"
                          placeholder="Passport Number"
                          value={getFieldValue(selectedPerson.id, 'id.passport')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'id.passport', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <label style={styles.fieldLabel}>Voter ID Number</label>
                        <input
                          type="text"
                          placeholder="EPIC / Voter ID"
                          value={getFieldValue(selectedPerson.id, 'id.voter_id')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'id.voter_id', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section: Payment Card (Strictly No CVV) */}
                  <div style={styles.formCard}>
                    <div style={styles.formCardHeader}>
                      <CreditCard style={{ width: 18, height: 18, color: '#2563EB', marginRight: 8 }} />
                      <h4 style={styles.cardHeading}>Payment Card (Strictly No CVV)</h4>
                    </div>
                    <div style={styles.formGrid2}>
                      <div>
                        <label style={styles.fieldLabel}>Card Number</label>
                        <input
                          type="text"
                          placeholder="16-digit Card Number"
                          value={getFieldValue(selectedPerson.id, 'card.number')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'card.number', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Name on Card</label>
                        <input
                          type="text"
                          placeholder="Cardholder Name"
                          value={getFieldValue(selectedPerson.id, 'card.name_on_card')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'card.name_on_card', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <label style={styles.fieldLabel}>Expiry Month (MM)</label>
                        <input
                          type="text"
                          placeholder="MM (e.g. 08)"
                          maxLength={2}
                          value={getFieldValue(selectedPerson.id, 'card.exp_month')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'card.exp_month', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <label style={styles.fieldLabel}>Expiry Year (YY/YYYY)</label>
                        <input
                          type="text"
                          placeholder="YYYY (e.g. 2028)"
                          maxLength={4}
                          value={getFieldValue(selectedPerson.id, 'card.exp_year')}
                          onChange={(e) =>
                            handleUpdatePersonField(selectedPerson.id, 'card.exp_year', e.target.value)
                          }
                          style={styles.textInput}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SHARED ADDRESSES */}
          {activeTab === 'addresses' && (
            <div style={styles.tabContainer}>
              <div style={styles.tabHeaderRow}>
                <div>
                  <h2 style={styles.tabTitle}>Shared Family Addresses</h2>
                  <p style={styles.tabSubtitle}>
                    Manage reusable physical addresses. Multiple family members can link to the same address and update together.
                  </p>
                </div>
                <button onClick={handleAddAddress} style={styles.primaryAddBtn}>
                  <Plus style={{ width: 15, height: 15, marginRight: 6 }} /> Add New Address
                </button>
              </div>

              <div style={styles.addressCardsGrid}>
                {vault?.addresses.map((a) => {
                  const linkedPeople = vault.people.filter((p) => p.defaultAddressId === a.id);
                  return (
                    <div key={a.id} style={styles.addressCardLarge}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <MapPin style={{ width: 18, height: 18, color: '#2563EB' }} />
                          <span style={{ fontWeight: 700, fontSize: 16, color: '#0F172A' }}>{a.label}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => setEditingAddress(a)} style={styles.actionBtnSecondary}>
                            Edit
                          </button>
                          <button onClick={() => handleDeleteAddress(a.id)} style={styles.actionBtnDanger}>
                            <Trash2 style={{ width: 15, height: 15 }} />
                          </button>
                        </div>
                      </div>

                      <div style={{ margin: '14px 0', fontSize: 14, color: '#334155', lineHeight: 1.6 }}>
                        <div>{a.line1}</div>
                        {a.line2 && <div>{a.line2}</div>}
                        <div>
                          {a.city}, {a.state} — <strong>{a.pincode}</strong>
                        </div>
                        <div style={{ color: '#64748B' }}>{a.country}</div>
                      </div>

                      <div style={styles.linkedChipContainer}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: '#64748B' }}>Linked Profiles:</span>
                        {linkedPeople.length === 0 ? (
                          <span style={{ fontSize: 12, color: '#94A3B8' }}>None linked</span>
                        ) : (
                          linkedPeople.map((lp) => (
                            <span key={lp.id} style={styles.linkedPersonPill}>
                              {lp.displayName}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Edit / Add Address Drawer / Modal */}
              {editingAddress && (
                <div style={styles.modalBackdrop}>
                  <div style={styles.modalContainer}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                        {editingAddress.id.startsWith('addr_') ? 'Add Address' : 'Edit Address'}
                      </h3>
                      <button onClick={() => setEditingAddress(null)} style={styles.iconCloseBtn}>✕</button>
                    </div>

                    <form onSubmit={handleSaveAddress} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div>
                        <label style={styles.fieldLabel}>Address Label</label>
                        <input
                          type="text"
                          placeholder="e.g. Home, Office, Hometown"
                          value={editingAddress.label}
                          onChange={(e) => setEditingAddress({ ...editingAddress, label: e.target.value })}
                          style={styles.textInput}
                          required
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Address Line 1</label>
                        <input
                          type="text"
                          placeholder="Flat, House No., Building, Street"
                          value={editingAddress.line1}
                          onChange={(e) => setEditingAddress({ ...editingAddress, line1: e.target.value })}
                          style={styles.textInput}
                          required
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Address Line 2 (Optional)</label>
                        <input
                          type="text"
                          placeholder="Area, Sector, Landmark"
                          value={editingAddress.line2}
                          onChange={(e) => setEditingAddress({ ...editingAddress, line2: e.target.value })}
                          style={styles.textInput}
                        />
                      </div>
                      <div style={styles.formGrid3}>
                        <div>
                          <label style={styles.fieldLabel}>City</label>
                          <input
                            type="text"
                            placeholder="City / District"
                            value={editingAddress.city}
                            onChange={(e) => setEditingAddress({ ...editingAddress, city: e.target.value })}
                            style={styles.textInput}
                            required
                          />
                        </div>
                        <div>
                          <label style={styles.fieldLabel}>State</label>
                          <input
                            type="text"
                            placeholder="State"
                            value={editingAddress.state}
                            onChange={(e) => setEditingAddress({ ...editingAddress, state: e.target.value })}
                            style={styles.textInput}
                            required
                          />
                        </div>
                        <div>
                          <label style={styles.fieldLabel}>Pincode</label>
                          <input
                            type="text"
                            placeholder="6-digit pincode"
                            value={editingAddress.pincode}
                            onChange={(e) => setEditingAddress({ ...editingAddress, pincode: e.target.value })}
                            style={styles.textInput}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                        <button type="button" onClick={() => setEditingAddress(null)} style={styles.actionBtnSecondary}>
                          Cancel
                        </button>
                        <button type="submit" style={styles.primaryAddBtn}>
                          Save Address
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CUSTOM FIELDS */}
          {activeTab === 'custom' && (
            <div style={styles.tabContainer}>
              <div style={styles.tabHeaderRow}>
                <div>
                  <h2 style={styles.tabTitle}>Custom Field Definitions</h2>
                  <p style={styles.tabSubtitle}>
                    Add your own specialized fields (such as Roll Number, GSTIN, Employee ID) and define matching keywords.
                  </p>
                </div>
              </div>

              <div style={styles.formCard}>
                <h4 style={styles.cardHeading}>Create New Custom Field</h4>
                <form onSubmit={handleAddCustomField} style={{ ...styles.formGrid2, marginTop: 12 }}>
                  <div>
                    <label style={styles.fieldLabel}>Field Label</label>
                    <input
                      type="text"
                      placeholder="e.g. University Enrollment No."
                      value={newCustomLabel}
                      onChange={(e) => setNewCustomLabel(e.target.value)}
                      style={styles.textInput}
                      required
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Data Type</label>
                    <select
                      value={newCustomType}
                      onChange={(e) => setNewCustomType(e.target.value)}
                      style={styles.selectInput}
                    >
                      <option value="text">Text</option>
                      <option value="number">Number</option>
                      <option value="date">Date</option>
                      <option value="select">Select / Dropdown</option>
                    </select>
                  </div>
                  <div style={{ gridColumn: 'span 2', marginTop: 6 }}>
                    <label style={styles.fieldLabel}>Synonym Keywords (comma separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. roll_no, enrollment, roll, student_id"
                      value={newCustomKeywords}
                      onChange={(e) => setNewCustomKeywords(e.target.value)}
                      style={styles.textInput}
                    />
                  </div>
                  <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13, color: '#334155' }}>
                      <input
                        type="checkbox"
                        checked={newCustomSensitive}
                        onChange={(e) => setNewCustomSensitive(e.target.checked)}
                        style={{ marginRight: 8 }}
                      />
                      Mark as Sensitive (Requires Master Passphrase to Unlock)
                    </label>
                    <button type="submit" style={styles.primaryAddBtn}>
                      Save Custom Field
                    </button>
                  </div>
                </form>
              </div>

              {/* Existing Custom Fields */}
              <div style={{ ...styles.formCard, marginTop: 24 }}>
                <h4 style={styles.cardHeading}>Active Custom Fields</h4>
                {vault?.fieldDefs.filter((f) => f.id.startsWith('custom.')).length === 0 ? (
                  <div style={{ color: '#94A3B8', fontSize: 13, padding: '16px 0' }}>
                    No custom fields added yet. Add one above to handle specialized forms.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
                    {vault?.fieldDefs
                      .filter((f) => f.id.startsWith('custom.'))
                      .map((cf) => (
                        <div key={cf.id} style={styles.customFieldRowItem}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontWeight: 600, fontSize: 15, color: '#0F172A' }}>{cf.label}</span>
                              <span style={styles.typeBadge}>{cf.type}</span>
                              {cf.sensitive && <span style={styles.sensitiveBadge}>Sensitive</span>}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                              ID: <code>{cf.id}</code> • Keywords: {cf.keywords.join(', ') || 'none'}
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              if (!vault) return;
                              saveChanges({
                                ...vault,
                                fieldDefs: vault.fieldDefs.filter((f) => f.id !== cf.id),
                              });
                            }}
                            style={styles.actionBtnDanger}
                          >
                            <Trash2 style={{ width: 15, height: 15 }} />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: DATA, BACKUPS & SECURITY */}
          {activeTab === 'security' && (
            <div style={styles.tabContainer}>
              <div style={styles.tabHeaderRow}>
                <div>
                  <h2 style={styles.tabTitle}>Data Management & Security</h2>
                  <p style={styles.tabSubtitle}>
                    Configure auto-lock timeout, generate encrypted backups, or restore profiles from another browser.
                  </p>
                </div>
              </div>

              {/* Auto-Lock Settings */}
              <div style={styles.formCard}>
                <h4 style={styles.cardHeading}>Vault Inactivity Auto-Lock</h4>
                <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 14px 0' }}>
                  The extension clears its cached AES encryption key from browser memory after this timeout.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={vault?.settings.lockTimeoutMinutes || 15}
                    onChange={(e) => {
                      if (!vault) return;
                      saveChanges({
                        ...vault,
                        settings: {
                          ...vault.settings,
                          lockTimeoutMinutes: parseInt(e.target.value, 10) || 15,
                        },
                      });
                    }}
                    style={{ ...styles.textInput, width: 140 }}
                  />
                  <span style={{ fontSize: 14, color: '#334155' }}>Minutes of inactivity</span>
                </div>
              </div>

              {/* Export Backup */}
              <div style={{ ...styles.formCard, marginTop: 20 }}>
                <h4 style={styles.cardHeading}>Export Encrypted Vault Backup</h4>
                <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 14px 0' }}>
                  Downloads all profiles, shared addresses, and field definitions as an AES-GCM encrypted JSON file.
                </p>
                <div style={{ display: 'flex', gap: 12, maxWidth: 500 }}>
                  <input
                    type="password"
                    placeholder="Enter backup passphrase"
                    value={exportPassword}
                    onChange={(e) => setExportPassword(e.target.value)}
                    style={styles.textInput}
                  />
                  <button onClick={handleExport} style={styles.primaryAddBtn}>
                    <Download style={{ width: 16, height: 16, marginRight: 6 }} /> Download Backup
                  </button>
                </div>
              </div>

              {/* Import Backup */}
              <div style={{ ...styles.formCard, marginTop: 20 }}>
                <h4 style={styles.cardHeading}>Import Encrypted Vault Backup</h4>
                <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 14px 0' }}>
                  Select an exported KinFill backup file and provide its encryption passphrase to merge data.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 500 }}>
                  <input
                    type="file"
                    accept=".json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          setImportFileContent(event.target?.result as string);
                        };
                        reader.readAsText(file);
                      }
                    }}
                    style={{ fontSize: 13 }}
                  />
                  <input
                    type="password"
                    placeholder="Backup decryption passphrase"
                    value={importPassword}
                    onChange={(e) => setImportPassword(e.target.value)}
                    style={styles.textInput}
                  />
                  <button onClick={handleImport} style={{ ...styles.primaryAddBtn, width: 'fit-content' }}>
                    <Upload style={{ width: 16, height: 16, marginRight: 6 }} /> Import & Merge Vault
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  loadingScreen: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    fontFamily: 'system-ui, -apple-system, sans-serif',
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid #E2E8F0',
    borderTop: '3px solid #2563EB',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  lockedPage: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    padding: 20,
  },
  lockBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: '40px 36px',
    maxWidth: 420,
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
  },
  fullWidthInput: {
    width: '100%',
    padding: '12px 14px',
    fontSize: 15,
    borderRadius: 8,
    border: '1px solid #CBD5E1',
    boxSizing: 'border-box',
    marginBottom: 14,
    outline: 'none',
  },
  primaryBtnLarge: {
    width: '100%',
    padding: '12px 16px',
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 8,
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
  },
  errorBox: {
    padding: '8px 12px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    borderRadius: 6,
    fontSize: 13,
    marginBottom: 14,
    width: '100%',
    boxSizing: 'border-box',
  },
  dashboardContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#F8FAFC',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#0F172A',
  },
  topHeader: {
    height: 64,
    backgroundColor: '#FFFFFF',
    borderBottom: '1px solid #E2E8F0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 32px',
    boxSizing: 'border-box',
  },
  brandContainer: {
    display: 'flex',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: 700,
    letterSpacing: '-0.3px',
    color: '#0F172A',
  },
  brandSubtitle: {
    fontSize: 11,
    color: '#64748B',
  },
  vaultBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: 11,
    fontWeight: 600,
    backgroundColor: '#ECFDF5',
    color: '#065F46',
    padding: '4px 10px',
    borderRadius: 20,
    marginLeft: 16,
    border: '1px solid #A7F3D0',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  headerLockBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '7px 12px',
    backgroundColor: '#F1F5F9',
    color: '#475569',
    border: '1px solid #CBD5E1',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  workspace: {
    flex: 1,
    display: 'flex',
  },
  leftNavSidebar: {
    width: 250,
    backgroundColor: '#FFFFFF',
    borderRight: '1px solid #E2E8F0',
    padding: '24px 14px',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
  },
  navSectionLabel: {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: '0.05em',
    color: '#94A3B8',
    padding: '0 10px',
    marginBottom: 8,
  },
  navTabBtn: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 12px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: 'transparent',
    color: '#475569',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    textAlign: 'left',
    marginBottom: 4,
    transition: 'all 0.15s ease',
  },
  navTabBtnActive: {
    backgroundColor: '#EFF6FF',
    color: '#2563EB',
    fontWeight: 600,
  },
  navCountBadge: {
    marginLeft: 'auto',
    fontSize: 11,
    backgroundColor: '#F1F5F9',
    color: '#64748B',
    padding: '2px 7px',
    borderRadius: 10,
    fontWeight: 600,
  },
  sidebarFooter: {
    marginTop: 'auto',
    padding: '16px 10px 0 10px',
    borderTop: '1px solid #F1F5F9',
  },
  contentCanvas: {
    flex: 1,
    padding: '32px 40px',
    boxSizing: 'border-box',
    overflowY: 'auto',
  },
  successToast: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 18px',
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    borderRadius: 8,
    marginBottom: 20,
    fontSize: 13,
    fontWeight: 500,
    boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
  },
  errorToast: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 18px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    borderRadius: 8,
    marginBottom: 20,
    fontSize: 13,
    fontWeight: 500,
  },
  peopleLayout: {
    display: 'grid',
    gridTemplateColumns: '300px 1fr',
    gap: 28,
    alignItems: 'start',
  },
  peopleListColumn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    overflow: 'hidden',
  },
  columnTop: {
    padding: '16px 16px 12px 16px',
    borderBottom: '1px solid #F1F5F9',
  },
  primaryAddBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '7px 12px',
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    border: '1px solid #E2E8F0',
    borderRadius: 6,
    padding: '6px 10px',
    marginTop: 12,
  },
  searchInput: {
    border: 'none',
    backgroundColor: 'transparent',
    outline: 'none',
    fontSize: 13,
    width: '100%',
  },
  peopleScrollList: {
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
    padding: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  personCardItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '10px 12px',
    borderRadius: 8,
    cursor: 'pointer',
    border: '1px solid transparent',
    transition: 'all 0.15s ease',
  },
  personCardItemSelected: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    fontWeight: 700,
    fontSize: 14,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  relationTag: {
    fontSize: 11,
    padding: '1px 6px',
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    color: '#475569',
  },
  selfTag: {
    fontSize: 11,
    padding: '1px 6px',
    borderRadius: 4,
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    fontWeight: 600,
  },
  profileEditorColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  editorHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    padding: '20px 24px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  largeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2563EB',
    color: '#FFFFFF',
    fontWeight: 700,
    fontSize: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnSecondary: {
    padding: '7px 12px',
    backgroundColor: '#F8FAFC',
    color: '#334155',
    border: '1px solid #CBD5E1',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  actionBtnDanger: {
    padding: '7px 10px',
    backgroundColor: '#FEE2E2',
    color: '#DC2626',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
  },
  editorSections: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    padding: '20px 24px',
  },
  formCardHeader: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardHeading: {
    margin: 0,
    fontSize: 15,
    fontWeight: 700,
    color: '#0F172A',
  },
  formGrid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 16,
  },
  formGrid3: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: 16,
  },
  fieldLabel: {
    display: 'block',
    fontSize: 12,
    fontWeight: 600,
    color: '#475569',
    marginBottom: 6,
  },
  textInput: {
    width: '100%',
    padding: '9px 12px',
    fontSize: 14,
    borderRadius: 6,
    border: '1px solid #CBD5E1',
    boxSizing: 'border-box',
    outline: 'none',
    backgroundColor: '#FFFFFF',
  },
  selectInput: {
    width: '100%',
    padding: '9px 12px',
    fontSize: 14,
    borderRadius: 6,
    border: '1px solid #CBD5E1',
    boxSizing: 'border-box',
    outline: 'none',
    backgroundColor: '#FFFFFF',
  },
  addressPreviewBox: {
    marginTop: 14,
    padding: '12px 16px',
    backgroundColor: '#F8FAFC',
    borderRadius: 6,
    border: '1px solid #E2E8F0',
  },
  tabContainer: {
    display: 'flex',
    flexDirection: 'column',
    maxWidth: 960,
  },
  tabHeaderRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  tabTitle: {
    margin: 0,
    fontSize: 22,
    fontWeight: 700,
    color: '#0F172A',
  },
  tabSubtitle: {
    margin: '6px 0 0 0',
    fontSize: 13,
    color: '#64748B',
  },
  addressCardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: 20,
  },
  addressCardLarge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    border: '1px solid #E2E8F0',
    padding: 20,
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
  },
  linkedChipContainer: {
    marginTop: 'auto',
    paddingTop: 12,
    borderTop: '1px solid #F1F5F9',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  linkedPersonPill: {
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    color: '#2563EB',
    fontWeight: 500,
  },
  modalBackdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 28,
    width: 480,
    maxWidth: '90%',
    boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
  },
  iconCloseBtn: {
    background: 'none',
    border: 'none',
    fontSize: 16,
    cursor: 'pointer',
    color: '#94A3B8',
  },
  customFieldRowItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 14px',
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
  },
  typeBadge: {
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 4,
    backgroundColor: '#E0E7FF',
    color: '#3730A3',
    fontWeight: 600,
  },
  sensitiveBadge: {
    fontSize: 11,
    padding: '2px 8px',
    borderRadius: 4,
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    fontWeight: 600,
  },
};
