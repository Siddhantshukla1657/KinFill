import {
  VaultDataSchema,
  type VaultData,
  type VaultEnvelope,
  type ExportData,
  type Person,
  type Settings,
} from '../../common/types';
import { BUILTIN_FIELD_DEFS, BUILTIN_TEMPLATES } from '../templates/defaults';
import {
  generateSalt,
  deriveKeyFromPassphrase,
  encryptData,
  decryptData,
  exportRawKey,
  importRawKey,
  base64ToUint8Array,
} from './crypto';

const STORAGE_KEY_ENVELOPE = 'kinfill_vault_envelope';
const STORAGE_KEY_PUBLIC_INDEX = 'kinfill_public_index';
const STORAGE_KEY_SETTINGS = 'kinfill_settings';
const SESSION_KEY_RAW = 'kinfill_session_key';

export interface PublicIndex {
  isInitialized: boolean;
  activePersonId: string | null;
  peopleHeaders: Array<{
    id: string;
    displayName: string;
    relationship: string;
    isSelf: boolean;
  }>;
  schemaVersion: number;
}

// Cross-browser storage helpers
function getLocalStorage(): chrome.storage.LocalStorageArea {
  return chrome.storage.local;
}

function getSessionStorage(): chrome.storage.StorageArea | null {
  return (chrome.storage as any).session || null;
}

/**
 * Checks if a master vault has been initialized.
 */
export async function isVaultInitialized(): Promise<boolean> {
  const result = await getLocalStorage().get(STORAGE_KEY_ENVELOPE);
  return Boolean(result && result[STORAGE_KEY_ENVELOPE]);
}

/**
 * Checks if the vault is currently unlocked in the active browser session.
 */
export async function isVaultUnlocked(): Promise<boolean> {
  const session = getSessionStorage();
  if (!session) return false;
  const result = await session.get(SESSION_KEY_RAW);
  return Boolean(result && result[SESSION_KEY_RAW]);
}

/**
 * Retrieves the cached AES CryptoKey from session storage.
 */
async function getCachedSessionKey(): Promise<CryptoKey> {
  const session = getSessionStorage();
  if (!session) {
    throw new Error('Session storage is not available in this browser environment.');
  }
  const result = await session.get(SESSION_KEY_RAW);
  const rawKeyBase64 = result ? result[SESSION_KEY_RAW] : null;
  if (!rawKeyBase64) {
    throw new Error('Vault is locked. Please unlock the vault with your passphrase.');
  }
  return importRawKey(rawKeyBase64);
}

/**
 * Unlocks the vault using the provided passphrase and caches the derived key in session storage.
 *
 * Returns true on success.
 * Returns false if the passphrase is wrong.
 * Throws a descriptive error if the vault envelope is missing or structurally corrupt
 * (e.g. was written by the old buggy saveVaultData that regenerated a random salt on
 * every write, so envelope.salt no longer matches the key the data was encrypted with).
 */
export async function unlockVault(passphrase: string): Promise<boolean> {
  const result = await getLocalStorage().get(STORAGE_KEY_ENVELOPE);
  const envelope = result ? (result[STORAGE_KEY_ENVELOPE] as VaultEnvelope) : null;
  if (!envelope) {
    throw new Error('Vault has not been initialized yet.');
  }

  const saltBytes = base64ToUint8Array(envelope.salt);
  const key = await deriveKeyFromPassphrase(passphrase, saltBytes);

  // Validate passphrase by attempting decrypt
  let decryptOk = false;
  try {
    await decryptData<VaultData>(envelope, key);
    decryptOk = true;
  } catch (err: any) {
    // Distinguish integrity failure (salt mismatch / corrupted vault) from wrong passphrase.
    // A corrupted envelope throws "Integrity check failed" or "Decryption failed".
    // We surface it as a clear recovery message instead of a silent false.
    if (err?.message?.includes('Integrity check failed')) {
      throw new Error(
        'Vault data is corrupt (salt mismatch from a previous bug). ' +
        'Please go to chrome://extensions → KinFill → Remove, ' +
        'then reload the extension and create a new vault.'
      );
    }
    // Wrong passphrase — return false so the UI can show "Incorrect passphrase"
    return false;
  }

  if (!decryptOk) return false;

  // Cache key in session storage
  const session = getSessionStorage();
  if (session) {
    const rawKey = await exportRawKey(key);
    await session.set({ [SESSION_KEY_RAW]: rawKey });
  }

  return true;
}

/**
 * Locks the vault by wiping the session key.
 */
export async function lockVault(): Promise<void> {
  const session = getSessionStorage();
  if (session) {
    await session.remove(SESSION_KEY_RAW);
  }
}

/**
 * Initializes a new vault with master passphrase and optional initial "Self" person profile.
 */
export async function initializeVault(
  passphrase: string,
  initialSelfName: string = 'Myself'
): Promise<void> {
  const now = new Date().toISOString();
  const selfPersonId = 'person_' + Date.now().toString(36);

  const selfPerson: Person = {
    id: selfPersonId,
    displayName: initialSelfName,
    relationship: 'Self',
    isSelf: true,
    createdAt: now,
    updatedAt: now,
  };

  const initialVaultData: VaultData = {
    schemaVersion: 1,
    people: [selfPerson],
    addresses: [],
    nameVariants: [
      {
        id: 'nv_' + Date.now().toString(36),
        personId: selfPersonId,
        label: 'Default',
        first: initialSelfName,
        middle: '',
        last: '',
      },
    ],
    fieldDefs: BUILTIN_FIELD_DEFS,
    fieldValues: [],
    settings: {
      activePersonId: selfPersonId,
      lockTimeoutMinutes: 15,
      previewDefault: true,
      theme: 'system',
      allowedSensitiveDomains: [],
    },
    rules: [],
    aliases: [],
  };

  const salt = generateSalt();
  const key = await deriveKeyFromPassphrase(passphrase, salt);
  const envelope = await encryptData(initialVaultData, key, salt);

  const publicIndex: PublicIndex = {
    isInitialized: true,
    activePersonId: selfPersonId,
    peopleHeaders: [
      {
        id: selfPerson.id,
        displayName: selfPerson.displayName,
        relationship: selfPerson.relationship,
        isSelf: selfPerson.isSelf,
      },
    ],
    schemaVersion: 1,
  };

  // Commit to storage
  await getLocalStorage().set({
    [STORAGE_KEY_ENVELOPE]: envelope,
    [STORAGE_KEY_PUBLIC_INDEX]: publicIndex,
    [STORAGE_KEY_SETTINGS]: initialVaultData.settings,
  });

  // Automatically unlock in current session
  const session = getSessionStorage();
  if (session) {
    const rawKey = await exportRawKey(key);
    await session.set({ [SESSION_KEY_RAW]: rawKey });
  }
}

/**
 * Reads public unencrypted metadata for fast popup loading.
 */
export async function getPublicIndex(): Promise<PublicIndex> {
  const result = await getLocalStorage().get(STORAGE_KEY_PUBLIC_INDEX);
  const index = result ? result[STORAGE_KEY_PUBLIC_INDEX] : null;
  if (!index) {
    return {
      isInitialized: false,
      activePersonId: null,
      peopleHeaders: [],
      schemaVersion: 1,
    };
  }
  return index as PublicIndex;
}

/**
 * Reads and decrypts full vault data using active session key.
 */
export async function getVaultData(): Promise<VaultData> {
  const key = await getCachedSessionKey();
  const result = await getLocalStorage().get(STORAGE_KEY_ENVELOPE);
  const envelope = result ? (result[STORAGE_KEY_ENVELOPE] as VaultEnvelope) : null;
  if (!envelope) {
    throw new Error('Vault envelope missing from storage.');
  }

  const rawData = await decryptData<VaultData>(envelope, key);
  return VaultDataSchema.parse(rawData);
}

/**
 * Saves and encrypts full vault data atomically.
 * Re-uses the original salt from the stored envelope so that the passphrase-derived
 * session key (which was derived from that salt at unlock / init time) continues to
 * decrypt future saves correctly.  A fresh random IV is still generated inside
 * encryptData() on every call, so semantic security is preserved.
 */
export async function saveVaultData(data: VaultData): Promise<void> {
  const key = await getCachedSessionKey();

  // Read the existing envelope to retrieve its salt.  The session key was derived
  // from that salt, so we must keep them in sync.  generateSalt() here would
  // produce a salt that no longer matches the key → unlock would always fail.
  const existingResult = await getLocalStorage().get(STORAGE_KEY_ENVELOPE);
  const existingEnvelope = existingResult
    ? (existingResult[STORAGE_KEY_ENVELOPE] as VaultEnvelope | undefined)
    : undefined;

  const salt = existingEnvelope
    ? base64ToUint8Array(existingEnvelope.salt)
    : generateSalt(); // only hit on a brand-new vault before any envelope exists

  const envelope = await encryptData(data, key, salt);

  const publicIndex: PublicIndex = {
    isInitialized: true,
    activePersonId: data.settings.activePersonId,
    peopleHeaders: data.people.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      relationship: p.relationship,
      isSelf: p.isSelf,
    })),
    schemaVersion: data.schemaVersion,
  };

  await getLocalStorage().set({
    [STORAGE_KEY_ENVELOPE]: envelope,
    [STORAGE_KEY_PUBLIC_INDEX]: publicIndex,
    [STORAGE_KEY_SETTINGS]: data.settings,
  });
}

/**
 * Exports vault as an encrypted JSON envelope.
 */
export async function exportVault(passphrase: string): Promise<ExportData> {
  const currentData = await getVaultData();
  const salt = generateSalt();
  const exportKey = await deriveKeyFromPassphrase(passphrase, salt);
  const envelope = await encryptData(currentData, exportKey, salt);

  return {
    format: 'kinfill-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    envelope,
  };
}

/**
 * Imports an encrypted vault backup.
 */
export async function importVault(
  exportData: ExportData,
  passphrase: string,
  strategy: 'overwrite' | 'merge' = 'merge'
): Promise<void> {
  const salt = base64ToUint8Array(exportData.envelope.salt);
  const importKey = await deriveKeyFromPassphrase(passphrase, salt);
  const importedData = await decryptData<VaultData>(exportData.envelope, importKey);

  const validatedImport = VaultDataSchema.parse(importedData);

  if (strategy === 'overwrite') {
    await saveVaultData(validatedImport);
    return;
  }

  // Merge strategy
  const current = await getVaultData();
  const existingPersonIds = new Set(current.people.map((p) => p.id));
  const existingAddressIds = new Set(current.addresses.map((a) => a.id));

  // Merge people
  for (const person of validatedImport.people) {
    if (!existingPersonIds.has(person.id)) {
      current.people.push(person);
    }
  }

  // Merge addresses
  for (const addr of validatedImport.addresses) {
    if (!existingAddressIds.has(addr.id)) {
      current.addresses.push(addr);
    }
  }

  // Merge field values
  for (const val of validatedImport.fieldValues) {
    const exists = current.fieldValues.some(
      (v) => v.personId === val.personId && v.fieldId === val.fieldId
    );
    if (!exists) {
      current.fieldValues.push(val);
    }
  }

  // Merge custom field defs
  const existingFieldIds = new Set(current.fieldDefs.map((f) => f.id));
  for (const def of validatedImport.fieldDefs) {
    if (!existingFieldIds.has(def.id)) {
      current.fieldDefs.push(def);
    }
  }

  await saveVaultData(current);
}
