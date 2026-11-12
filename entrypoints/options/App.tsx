import React, { useEffect, useState } from 'react';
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
  getVaultData,
  saveVaultData,
  exportVault,
  importVault,
} from '../../src/core/vault/storage';
import {
  Shield,
  Users,
  MapPin,
  FileText,
  Lock,
  Plus,
  Trash2,
  Copy,
  Download,
  Upload,
  Check,
  AlertCircle,
} from 'lucide-react';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<'people' | 'addresses' | 'custom' | 'security'>('people');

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

  async function saveChanges(updatedVault: VaultData) {
    try {
      await saveVaultData(updatedVault);
      setVault({ ...updatedVault });
      setSuccessMsg('Changes saved.');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save changes.');
    }
  }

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
      alert('You must keep at least one profile.');
      return;
    }
    if (!confirm('Are you sure you want to delete this person profile?')) return;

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
    if (!confirm('Delete this address? Linked people will unlink from it.')) return;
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
      setErrorMsg('Please specify an export passphrase to encrypt the backup.');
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
      setSuccessMsg('Encrypted backup downloaded!');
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
      setErrorMsg('Please enter the passphrase that was used to encrypt this backup.');
      return;
    }
    try {
      const parsed = JSON.parse(importFileContent);
      await importVault(parsed, importPassword, 'merge');
      await loadData();
      setSuccessMsg('Backup imported and merged successfully!');
      setImportFileContent('');
      setImportPassword('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Import failed. Check your passphrase.');
    }
  }

  if (loading) {
    return <div style={styles.loading}>Loading KinFill settings...</div>;
  }

  if (!isUnlocked) {
    return (
      <div style={styles.lockContainer}>
        <div style={styles.lockCard}>
          <Lock style={{ color: '#2F6FED', width: 36, height: 36, marginBottom: 12 }} />
          <h2 style={{ margin: '0 0 8px 0', fontSize: 20 }}>Unlock Your Vault</h2>
          <p style={{ color: '#64748B', fontSize: 13, marginBottom: 20 }}>
            Enter your master passphrase to manage profiles, addresses, and sensitive data.
          </p>
          <form onSubmit={handleUnlock} style={{ width: '100%' }}>
            <input
              type="password"
              placeholder="Master Passphrase"
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              style={styles.fullInput}
              autoFocus
              required
            />
            {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}
            <button type="submit" style={styles.primaryBtnFull}>
              Unlock Vault
            </button>
          </form>
        </div>
      </div>
    );
  }

  const selectedPerson = vault?.people.find((p) => p.id === selectedPersonId) || vault?.people[0];

  return (
    <div style={styles.layout}>
      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.logoRow}>
          <img src="/logo.png" width="28" height="28" alt="KinFill" style={{ marginRight: 10, borderRadius: 6 }} />
          <span style={styles.logoText}>KinFill</span>
        </div>

        <nav style={styles.nav}>
          <button
            onClick={() => setActiveTab('people')}
            style={{ ...styles.navItem, ...(activeTab === 'people' ? styles.navItemActive : {}) }}
          >
            <Users style={{ width: 18, height: 18, marginRight: 10 }} />
            People & Profiles
          </button>
          <button
            onClick={() => setActiveTab('addresses')}
            style={{ ...styles.navItem, ...(activeTab === 'addresses' ? styles.navItemActive : {}) }}
          >
            <MapPin style={{ width: 18, height: 18, marginRight: 10 }} />
            Shared Addresses
          </button>
          <button
            onClick={() => setActiveTab('custom')}
            style={{ ...styles.navItem, ...(activeTab === 'custom' ? styles.navItemActive : {}) }}
          >
            <FileText style={{ width: 18, height: 18, marginRight: 10 }} />
            Custom Fields
          </button>
          <button
            onClick={() => setActiveTab('security')}
            style={{ ...styles.navItem, ...(activeTab === 'security' ? styles.navItemActive : {}) }}
          >
            <Lock style={{ width: 18, height: 18, marginRight: 10 }} />
            Data & Security
          </button>
        </nav>
      </div>

      {/* Main Content Area */}
      <div style={styles.main}>
        {successMsg && <div style={styles.successNotification}><Check style={{ width: 16, height: 16, marginRight: 6 }} />{successMsg}</div>}
        {errorMsg && <div style={styles.errorNotification}><AlertCircle style={{ width: 16, height: 16, marginRight: 6 }} />{errorMsg}</div>}

        {/* TAB 1: PEOPLE */}
        {activeTab === 'people' && selectedPerson && (
          <div style={styles.twoColumn}>
            {/* Left People List */}
            <div style={styles.leftList}>
              <div style={styles.listHeader}>
                <h3 style={{ margin: 0, fontSize: 16 }}>People</h3>
                <button onClick={handleAddPerson} style={styles.smallPrimaryBtn}>
                  <Plus style={{ width: 14, height: 14, marginRight: 4 }} /> Add
                </button>
              </div>
              <div style={styles.peopleItems}>
                {vault?.people.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPersonId(p.id)}
                    style={{
                      ...styles.personRow,
                      ...(p.id === selectedPerson.id ? styles.personRowSelected : {}),
                    }}
                  >
                    <div style={styles.circleAvatar}>
                      {p.displayName.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{p.displayName}</div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>
                        {p.relationship} {p.isSelf ? '• Self' : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Person Detail Editor */}
            <div style={styles.rightContent}>
              <div style={styles.contentHeader}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20 }}>{selectedPerson.displayName}</h2>
                  <span style={{ fontSize: 12, color: '#64748B' }}>
                    Profile details, contact information, and IDs
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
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
                      ...styles.secondaryBtnSm,
                      backgroundColor: selectedPerson.isSelf ? '#DCFCE7' : '#F1F5F9',
                    }}
                  >
                    {selectedPerson.isSelf ? '✓ Primary Self' : 'Set as Self'}
                  </button>
                  <button
                    onClick={() => handleDeletePerson(selectedPerson.id)}
                    style={styles.dangerBtnSm}
                  >
                    <Trash2 style={{ width: 14, height: 14 }} />
                  </button>
                </div>
              </div>

              {/* Form Grid */}
              <div style={styles.cardSection}>
                <h4 style={styles.sectionHeading}>Basic Profile</h4>
                <div style={styles.grid2}>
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
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Relationship</label>
                    <input
                      type="text"
                      placeholder="e.g. Sister, Father, Friend"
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
                      style={styles.inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <h4 style={styles.sectionHeading}>Identity & Names</h4>
                <div style={styles.grid3}>
                  <div>
                    <label style={styles.fieldLabel}>First Name</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'identity.first_name')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.first_name', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Middle Name</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'identity.middle_name')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.middle_name', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Last Name</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'identity.last_name')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.last_name', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                </div>

                <div style={{ ...styles.grid3, marginTop: 12 }}>
                  <div>
                    <label style={styles.fieldLabel}>Gender</label>
                    <select
                      value={getFieldValue(selectedPerson.id, 'identity.gender')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.gender', e.target.value)
                      }
                      style={styles.inputStyle}
                    >
                      <option value="">Select...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Date of Birth</label>
                    <input
                      type="date"
                      value={getFieldValue(selectedPerson.id, 'identity.dob')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.dob', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Father's / Guardian's Name</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'identity.father_name')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'identity.father_name', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <h4 style={styles.sectionHeading}>Contact Details</h4>
                <div style={styles.grid2}>
                  <div>
                    <label style={styles.fieldLabel}>Mobile Number</label>
                    <input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={getFieldValue(selectedPerson.id, 'contact.phone')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'contact.phone', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>Email Address</label>
                    <input
                      type="email"
                      placeholder="name@example.com"
                      value={getFieldValue(selectedPerson.id, 'contact.email')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'contact.email', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div style={styles.cardSection}>
                <h4 style={styles.sectionHeading}>Linked Address</h4>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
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
                    style={{ ...styles.inputStyle, maxWidth: 320 }}
                  >
                    <option value="">No linked address</option>
                    {vault?.addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.city}, {a.state}
                      </option>
                    ))}
                  </select>
                  <button onClick={() => setActiveTab('addresses')} style={styles.secondaryBtnSm}>
                    Manage Addresses
                  </button>
                </div>
              </div>

              <div style={styles.cardSection}>
                <h4 style={styles.sectionHeading}>Official IDs (Encrypted in Vault)</h4>
                <div style={styles.grid2}>
                  <div>
                    <label style={styles.fieldLabel}>Aadhaar Number</label>
                    <input
                      type="text"
                      placeholder="12-digit number"
                      value={getFieldValue(selectedPerson.id, 'id.aadhaar')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'id.aadhaar', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div>
                    <label style={styles.fieldLabel}>PAN Card Number</label>
                    <input
                      type="text"
                      placeholder="e.g. ABCDE1234F"
                      value={getFieldValue(selectedPerson.id, 'id.pan')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'id.pan', e.target.value.toUpperCase())
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <label style={styles.fieldLabel}>Passport Number</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'id.passport')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'id.passport', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                  <div style={{ marginTop: 12 }}>
                    <label style={styles.fieldLabel}>Voter ID Number</label>
                    <input
                      type="text"
                      value={getFieldValue(selectedPerson.id, 'id.voter_id')}
                      onChange={(e) =>
                        handleUpdatePersonField(selectedPerson.id, 'id.voter_id', e.target.value)
                      }
                      style={styles.inputStyle}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ADDRESSES */}
        {activeTab === 'addresses' && (
          <div>
            <div style={styles.contentHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Shared Addresses</h2>
                <span style={{ fontSize: 12, color: '#64748B' }}>
                  Addresses can be shared across multiple family members.
                </span>
              </div>
              <button onClick={handleAddAddress} style={styles.smallPrimaryBtn}>
                <Plus style={{ width: 14, height: 14, marginRight: 4 }} /> Add Address
              </button>
            </div>

            {/* Address Cards */}
            <div style={styles.addressGrid}>
              {vault?.addresses.map((a) => {
                const linkedPeople = vault.people.filter((p) => p.defaultAddressId === a.id);
                return (
                  <div key={a.id} style={styles.addressCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: 15 }}>{a.label}</span>
                      <button onClick={() => handleDeleteAddress(a.id)} style={styles.iconActionBtn}>
                        <Trash2 style={{ width: 15, height: 15, color: '#DC2626' }} />
                      </button>
                    </div>
                    <div style={{ fontSize: 13, color: '#334155', margin: '8px 0', lineHeight: 1.5 }}>
                      <div>{a.line1}</div>
                      {a.line2 && <div>{a.line2}</div>}
                      <div>
                        {a.city}, {a.state} - {a.pincode}
                      </div>
                      <div style={{ color: '#64748B' }}>{a.country}</div>
                    </div>
                    <div style={styles.linkedChipRow}>
                      <span style={{ fontSize: 11, color: '#64748B' }}>Linked:</span>
                      {linkedPeople.length === 0 && <span style={{ fontSize: 11, color: '#94A3B8' }}>None</span>}
                      {linkedPeople.map((lp) => (
                        <span key={lp.id} style={styles.miniChip}>
                          {lp.displayName}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal / Inline Add Address Drawer */}
            {editingAddress && (
              <div style={styles.modalOverlay}>
                <div style={styles.modalBox}>
                  <h3 style={{ margin: '0 0 16px 0' }}>Add / Edit Address</h3>
                  <form onSubmit={handleSaveAddress} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={styles.fieldLabel}>Label</label>
                      <input
                        type="text"
                        placeholder="Home, Office, Parents"
                        value={editingAddress.label}
                        onChange={(e) => setEditingAddress({ ...editingAddress, label: e.target.value })}
                        style={styles.inputStyle}
                        required
                      />
                    </div>
                    <div>
                      <label style={styles.fieldLabel}>Address Line 1</label>
                      <input
                        type="text"
                        placeholder="House / Flat / Street"
                        value={editingAddress.line1}
                        onChange={(e) => setEditingAddress({ ...editingAddress, line1: e.target.value })}
                        style={styles.inputStyle}
                        required
                      />
                    </div>
                    <div>
                      <label style={styles.fieldLabel}>Address Line 2</label>
                      <input
                        type="text"
                        placeholder="Area / Locality"
                        value={editingAddress.line2}
                        onChange={(e) => setEditingAddress({ ...editingAddress, line2: e.target.value })}
                        style={styles.inputStyle}
                      />
                    </div>
                    <div style={styles.grid3}>
                      <div>
                        <label style={styles.fieldLabel}>City</label>
                        <input
                          type="text"
                          value={editingAddress.city}
                          onChange={(e) => setEditingAddress({ ...editingAddress, city: e.target.value })}
                          style={styles.inputStyle}
                          required
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>State</label>
                        <input
                          type="text"
                          value={editingAddress.state}
                          onChange={(e) => setEditingAddress({ ...editingAddress, state: e.target.value })}
                          style={styles.inputStyle}
                          required
                        />
                      </div>
                      <div>
                        <label style={styles.fieldLabel}>Pincode</label>
                        <input
                          type="text"
                          value={editingAddress.pincode}
                          onChange={(e) => setEditingAddress({ ...editingAddress, pincode: e.target.value })}
                          style={styles.inputStyle}
                          required
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                      <button
                        type="button"
                        onClick={() => setEditingAddress(null)}
                        style={styles.secondaryBtnSm}
                      >
                        Cancel
                      </button>
                      <button type="submit" style={styles.smallPrimaryBtn}>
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
          <div>
            <div style={styles.contentHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Custom Fields</h2>
                <span style={{ fontSize: 12, color: '#64748B' }}>
                  Define custom fields (e.g. Roll Number, GSTIN, Father's Name) with matching keywords.
                </span>
              </div>
            </div>

            <div style={styles.cardSection}>
              <h4 style={styles.sectionHeading}>Add a Custom Field</h4>
              <form onSubmit={handleAddCustomField} style={styles.grid2}>
                <div>
                  <label style={styles.fieldLabel}>Field Label</label>
                  <input
                    type="text"
                    placeholder="e.g. University Roll Number"
                    value={newCustomLabel}
                    onChange={(e) => setNewCustomLabel(e.target.value)}
                    style={styles.inputStyle}
                    required
                  />
                </div>
                <div>
                  <label style={styles.fieldLabel}>Field Type</label>
                  <select
                    value={newCustomType}
                    onChange={(e) => setNewCustomType(e.target.value)}
                    style={styles.inputStyle}
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                    <option value="select">Select / Dropdown</option>
                  </select>
                </div>
                <div style={{ marginTop: 10 }}>
                  <label style={styles.fieldLabel}>Match Keywords (comma separated)</label>
                  <input
                    type="text"
                    placeholder="roll_no, enrollment_no, roll"
                    value={newCustomKeywords}
                    onChange={(e) => setNewCustomKeywords(e.target.value)}
                    style={styles.inputStyle}
                  />
                </div>
                <div style={{ marginTop: 28, display: 'flex', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={newCustomSensitive}
                      onChange={(e) => setNewCustomSensitive(e.target.checked)}
                      style={{ marginRight: 8 }}
                    />
                    Mark as Sensitive (Requires Master Unlock)
                  </label>
                  <button type="submit" style={{ ...styles.smallPrimaryBtn, marginLeft: 'auto' }}>
                    Save Field Definition
                  </button>
                </div>
              </form>
            </div>

            <div style={{ ...styles.cardSection, marginTop: 16 }}>
              <h4 style={styles.sectionHeading}>Existing Custom Fields</h4>
              {vault?.fieldDefs.filter((f) => f.id.startsWith('custom.')).length === 0 ? (
                <div style={{ color: '#94A3B8', fontSize: 13 }}>No custom fields added yet.</div>
              ) : (
                vault?.fieldDefs
                  .filter((f) => f.id.startsWith('custom.'))
                  .map((cf) => (
                    <div key={cf.id} style={styles.customFieldRow}>
                      <div>
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{cf.label}</span>
                        <span style={styles.typeBadge}>{cf.type}</span>
                        {cf.sensitive && <span style={styles.sensitiveBadge}>Sensitive</span>}
                        <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                          Keywords: {cf.keywords.join(', ') || 'none'}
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
                        style={styles.iconActionBtn}
                      >
                        <Trash2 style={{ width: 14, height: 14, color: '#DC2626' }} />
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: DATA & SECURITY */}
        {activeTab === 'security' && (
          <div>
            <div style={styles.contentHeader}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Data, Backups & Security</h2>
                <span style={{ fontSize: 12, color: '#64748B' }}>
                  Export encrypted local backups, restore, or adjust security timeout.
                </span>
              </div>
            </div>

            <div style={styles.cardSection}>
              <h4 style={styles.sectionHeading}>Auto-Lock Timeout</h4>
              <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 12px 0' }}>
                Minutes of inactivity before the vault session key is cleared automatically.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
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
                  style={{ ...styles.inputStyle, width: 120 }}
                />
                <span style={{ fontSize: 13, color: '#475569' }}>Minutes</span>
              </div>
            </div>

            <div style={{ ...styles.cardSection, marginTop: 16 }}>
              <h4 style={styles.sectionHeading}>Export Encrypted Backup</h4>
              <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 12px 0' }}>
                Download all profiles, addresses, and custom definitions into an AES-GCM encrypted JSON file.
              </p>
              <div style={{ display: 'flex', gap: 10, maxWidth: 440 }}>
                <input
                  type="password"
                  placeholder="Passphrase to encrypt backup"
                  value={exportPassword}
                  onChange={(e) => setExportPassword(e.target.value)}
                  style={styles.inputStyle}
                />
                <button onClick={handleExport} style={styles.smallPrimaryBtn}>
                  <Download style={{ width: 14, height: 14, marginRight: 6 }} /> Export
                </button>
              </div>
            </div>

            <div style={{ ...styles.cardSection, marginTop: 16 }}>
              <h4 style={styles.sectionHeading}>Import & Merge Backup</h4>
              <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 12px 0' }}>
                Select a KinFill backup file and provide its encryption passphrase to merge profiles.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 440 }}>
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
                  placeholder="Backup Passphrase"
                  value={importPassword}
                  onChange={(e) => setImportPassword(e.target.value)}
                  style={styles.inputStyle}
                />
                <button onClick={handleImport} style={{ ...styles.smallPrimaryBtn, width: 'fit-content' }}>
                  <Upload style={{ width: 14, height: 14, marginRight: 6 }} /> Import & Merge
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  loading: {
    padding: 32,
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
  },
  lockContainer: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  lockCard: {
    backgroundColor: '#FFFFFF',
    padding: '36px 32px',
    borderRadius: 12,
    border: '1px solid #E2E8F0',
    width: 360,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
  },
  fullInput: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 6,
    border: '1px solid #CBD5E1',
    boxSizing: 'border-box',
    marginBottom: 12,
    fontSize: 14,
  },
  primaryBtnFull: {
    width: '100%',
    padding: '10px 14px',
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 6,
    fontWeight: 600,
    fontSize: 14,
    cursor: 'pointer',
  },
  errorBox: {
    padding: '8px 12px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    borderRadius: 6,
    fontSize: 12,
    marginBottom: 12,
  },
  layout: {
    display: 'flex',
    minHeight: '100vh',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  sidebar: {
    width: 240,
    backgroundColor: '#FFFFFF',
    borderRight: '1px solid #E2E8F0',
    padding: '24px 16px',
    boxSizing: 'border-box',
  },
  logoRow: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: 28,
  },
  logoText: {
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: '-0.3px',
    color: '#0F172A',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  navItem: {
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
  },
  navItemActive: {
    backgroundColor: '#EFF6FF',
    color: '#2F6FED',
    fontWeight: 600,
  },
  main: {
    flex: 1,
    padding: '32px 40px',
    boxSizing: 'border-box',
    overflowY: 'auto',
  },
  twoColumn: {
    display: 'flex',
    gap: 24,
  },
  leftList: {
    width: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    padding: 16,
    boxSizing: 'border-box',
    height: 'fit-content',
  },
  listHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  peopleItems: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  personRow: {
    display: 'flex',
    alignItems: 'center',
    padding: '8px 10px',
    borderRadius: 6,
    cursor: 'pointer',
    border: '1px solid transparent',
  },
  personRowSelected: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  circleAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    fontWeight: 600,
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  rightContent: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  contentHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  smallPrimaryBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '6px 12px',
    backgroundColor: '#2F6FED',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  secondaryBtnSm: {
    padding: '6px 12px',
    backgroundColor: '#F1F5F9',
    color: '#334155',
    border: '1px solid #CBD5E1',
    borderRadius: 6,
    fontSize: 12,
    cursor: 'pointer',
  },
  dangerBtnSm: {
    padding: '6px 10px',
    backgroundColor: '#FEE2E2',
    color: '#DC2626',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
  },
  cardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    padding: 20,
  },
  sectionHeading: {
    margin: '0 0 14px 0',
    fontSize: 14,
    fontWeight: 600,
    color: '#0F172A',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 16,
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: 16,
  },
  fieldLabel: {
    display: 'block',
    fontSize: 12,
    fontWeight: 500,
    color: '#475569',
    marginBottom: 4,
  },
  inputStyle: {
    width: '100%',
    padding: '8px 10px',
    fontSize: 13,
    borderRadius: 6,
    border: '1px solid #CBD5E1',
    boxSizing: 'border-box',
    outline: 'none',
  },
  addressGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 16,
  },
  addressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    border: '1px solid #E2E8F0',
    padding: 16,
  },
  iconActionBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 4,
  },
  linkedChipRow: {
    display: 'flex',
    gap: 6,
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
  },
  miniChip: {
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    color: '#334155',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 24,
    width: 440,
    maxWidth: '90%',
  },
  customFieldRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 0',
    borderBottom: '1px solid #F1F5F9',
  },
  typeBadge: {
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    backgroundColor: '#E0E7FF',
    color: '#3730A3',
    marginLeft: 8,
  },
  sensitiveBadge: {
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    marginLeft: 6,
  },
  successNotification: {
    padding: '10px 16px',
    backgroundColor: '#DCFCE7',
    color: '#15803D',
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 16,
    display: 'flex',
    alignItems: 'center',
  },
  errorNotification: {
    padding: '10px 16px',
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 16,
    display: 'flex',
    alignItems: 'center',
  },
};
