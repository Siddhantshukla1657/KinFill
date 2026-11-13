import { describe, it, expect, beforeEach } from 'vitest';
import {
  initializeVault,
  unlockVault,
  lockVault,
  getVaultData,
  saveVaultData,
  isVaultInitialized,
  isVaultUnlocked,
} from '../../src/core/vault/storage';

function createMockStorageArea() {
  const store: Record<string, any> = {};
  return {
    get: async (keyOrKeys?: string | string[]) => {
      if (!keyOrKeys) return { ...store };
      if (typeof keyOrKeys === 'string') {
        return keyOrKeys in store ? { [keyOrKeys]: store[keyOrKeys] } : {};
      }
      const res: Record<string, any> = {};
      for (const k of keyOrKeys) {
        if (k in store) res[k] = store[k];
      }
      return res;
    },
    set: async (items: Record<string, any>) => {
      Object.assign(store, items);
    },
    remove: async (keyOrKeys: string | string[]) => {
      const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
      for (const k of keys) delete store[k];
    },
    clear: async () => {
      for (const k of Object.keys(store)) delete store[k];
    },
    _dump: () => store,
  };
}

describe('Storage Module End-to-End Test', () => {
  let localStorageMock: ReturnType<typeof createMockStorageArea>;
  let sessionStorageMock: ReturnType<typeof createMockStorageArea>;

  beforeEach(() => {
    localStorageMock = createMockStorageArea();
    sessionStorageMock = createMockStorageArea();
    (globalThis as any).chrome = {
      storage: {
        local: localStorageMock,
        session: sessionStorageMock,
      },
    };
  });

  it('runs complete lifecycle: init -> get -> save -> lock -> unlock -> get', async () => {
    const passphrase = 'MyMasterPassphrase123!';

    // 1. Init
    expect(await isVaultInitialized()).toBe(false);
    await initializeVault(passphrase, 'Siddhant');
    expect(await isVaultInitialized()).toBe(true);
    expect(await isVaultUnlocked()).toBe(true);

    // 2. Read initial data
    const initialData = await getVaultData();
    expect(initialData.people[0].displayName).toBe('Siddhant');

    // 3. Save modified data (like Options page does)
    initialData.people[0].displayName = 'Siddhant Shukla';
    initialData.fieldValues.push({
      personId: initialData.people[0].id,
      fieldId: 'identity.gender',
      value: 'Male',
    });
    await saveVaultData(initialData);

    // 4. Lock vault
    await lockVault();
    expect(await isVaultUnlocked()).toBe(false);

    // 5. Try to unlock with wrong passphrase
    const wrongAttempt = await unlockVault('WrongPassword!');
    expect(wrongAttempt).toBe(false);

    // 6. Unlock with correct passphrase
    const ok = await unlockVault(passphrase);
    expect(ok).toBe(true);
    expect(await isVaultUnlocked()).toBe(true);

    // 7. Verify decrypted data matches what was saved
    const decryptedData = await getVaultData();
    expect(decryptedData.people[0].displayName).toBe('Siddhant Shukla');
    expect(decryptedData.fieldValues.find((v) => v.fieldId === 'identity.gender')?.value).toBe('Male');
  });

  it('handles multiple rapid saves without corrupting vault salt or data', async () => {
    const passphrase = 'RapidSavePassphrase123!';
    await initializeVault(passphrase, 'Test');

    const data = await getVaultData();

    // Simulate rapid typing in inputs (10 saves in a row)
    for (let i = 0; i < 10; i++) {
      data.people[0].displayName = `Typing ${i}`;
      await saveVaultData(data);
    }

    await lockVault();
    const ok = await unlockVault(passphrase);
    expect(ok).toBe(true);

    const after = await getVaultData();
    expect(after.people[0].displayName).toBe('Typing 9');
  });

  it('handles concurrent overlapping saves without corrupting vault salt', async () => {
    const passphrase = 'ConcurrentSavePassphrase123!';
    await initializeVault(passphrase, 'Test');

    const data = await getVaultData();

    // 5 concurrent saves fired at the exact same moment
    await Promise.all([
      saveVaultData({ ...data, people: [{ ...data.people[0], displayName: 'Concurrent 1' }] }),
      saveVaultData({ ...data, people: [{ ...data.people[0], displayName: 'Concurrent 2' }] }),
      saveVaultData({ ...data, people: [{ ...data.people[0], displayName: 'Concurrent 3' }] }),
      saveVaultData({ ...data, people: [{ ...data.people[0], displayName: 'Concurrent 4' }] }),
      saveVaultData({ ...data, people: [{ ...data.people[0], displayName: 'Concurrent 5' }] }),
    ]);

    await lockVault();
    const ok = await unlockVault(passphrase);
    expect(ok).toBe(true);

    const after = await getVaultData();
    expect(after.people[0].displayName).toMatch(/Concurrent/);
  });
});
