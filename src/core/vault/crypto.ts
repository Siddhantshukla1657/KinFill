import type { VaultEnvelope } from '../../common/types';

const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH_BITS = 256;
const SALT_LENGTH_BYTES = 16;
const IV_LENGTH_BYTES = 12;

// Utility functions for Uint8Array <-> Base64
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function computeSha256(data: Uint8Array): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return uint8ArrayToBase64(new Uint8Array(hashBuffer));
}

/**
 * Derives an AES-GCM-256 CryptoKey from a passphrase and salt using PBKDF2.
 */
export async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passphraseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    passphraseKey,
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    true, // extractable for session caching
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts an object into a VaultEnvelope using an AES-GCM CryptoKey.
 */
export async function encryptData<T>(
  data: T,
  key: CryptoKey,
  salt: Uint8Array
): Promise<VaultEnvelope> {
  const encoder = new TextEncoder();
  const plaintext = encoder.encode(JSON.stringify(data));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES));

  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    plaintext
  );

  const ciphertextBytes = new Uint8Array(ciphertextBuffer);
  const checksum = await computeSha256(ciphertextBytes);

  return {
    version: 1,
    salt: uint8ArrayToBase64(salt),
    iv: uint8ArrayToBase64(iv),
    ciphertext: uint8ArrayToBase64(ciphertextBytes),
    checksum,
  };
}

/**
 * Decrypts a VaultEnvelope using an AES-GCM CryptoKey.
 */
export async function decryptData<T>(
  envelope: VaultEnvelope,
  key: CryptoKey
): Promise<T> {
  const ciphertextBytes = base64ToUint8Array(envelope.ciphertext);
  const calculatedChecksum = await computeSha256(ciphertextBytes);

  if (calculatedChecksum !== envelope.checksum) {
    throw new Error('Integrity check failed: Vault ciphertext has been tampered with or corrupted.');
  }

  const iv = base64ToUint8Array(envelope.iv);

  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      ciphertextBytes
    );

    const decoder = new TextDecoder();
    const jsonString = decoder.decode(decryptedBuffer);
    return JSON.parse(jsonString) as T;
  } catch (err) {
    throw new Error('Decryption failed: Incorrect passphrase or damaged ciphertext.');
  }
}

/**
 * Generates a fresh cryptographically secure 16-byte salt.
 */
export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH_BYTES));
}

/**
 * Exports a CryptoKey to raw base64 string for session storage.
 */
export async function exportRawKey(key: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', key);
  return uint8ArrayToBase64(new Uint8Array(raw));
}

/**
 * Imports a CryptoKey from raw base64 string cached in session storage.
 */
export async function importRawKey(rawKeyBase64: string): Promise<CryptoKey> {
  const bytes = base64ToUint8Array(rawKeyBase64);
  return crypto.subtle.importKey(
    'raw',
    bytes,
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    false,
    ['encrypt', 'decrypt']
  );
}
