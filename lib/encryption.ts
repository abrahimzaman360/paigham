// Encryption utilities using Web Crypto API for end-to-end encryption

export class EncryptionService {
  // Generate RSA key pair for asymmetric encryption
  static async generateKeyPair(): Promise<CryptoKeyPair> {
    return await crypto.subtle.generateKey(
      {
        name: 'RSA-OAEP',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // Export public key to base64 string
  static async exportPublicKey(publicKey: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('spki', publicKey);
    return btoa(String.fromCharCode(...new Uint8Array(exported)));
  }

  // Export private key to base64 string
  static async exportPrivateKey(privateKey: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('pkcs8', privateKey);
    return btoa(String.fromCharCode(...new Uint8Array(exported)));
  }

  // Import public key from base64 string
  static async importPublicKey(publicKeyStr: string): Promise<CryptoKey> {
    const binaryDer = Uint8Array.from(atob(publicKeyStr), (c) => c.charCodeAt(0));
    return await crypto.subtle.importKey(
      'spki',
      binaryDer,
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256',
      },
      true,
      ['encrypt']
    );
  }

  // Import private key from base64 string
  static async importPrivateKey(privateKeyStr: string): Promise<CryptoKey> {
    const binaryDer = Uint8Array.from(atob(privateKeyStr), (c) => c.charCodeAt(0));
    return await crypto.subtle.importKey(
      'pkcs8',
      binaryDer,
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256',
      },
      true,
      ['decrypt']
    );
  }

  // Generate AES key for symmetric encryption
  static async generateAESKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // Encrypt message with AES-GCM
  static async encryptMessage(
    message: string,
    key: CryptoKey
  ): Promise<{ encrypted: string; iv: string }> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(message);
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encoded
    );

    return {
      encrypted: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
      iv: btoa(String.fromCharCode(...new Uint8Array(iv))),
    };
  }

  // Decrypt message with AES-GCM
  static async decryptMessage(
    encryptedData: string,
    ivStr: string,
    key: CryptoKey
  ): Promise<string> {
    const encrypted = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));
    const iv = Uint8Array.from(atob(ivStr), (c) => c.charCodeAt(0));

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encrypted
    );

    return new TextDecoder().decode(decrypted);
  }

  // Encrypt AES key with RSA public key
  static async encryptKey(aesKey: CryptoKey, publicKey: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('raw', aesKey);
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'RSA-OAEP',
      },
      publicKey,
      exported
    );

    return btoa(String.fromCharCode(...new Uint8Array(encrypted)));
  }

  // Decrypt AES key with RSA private key
  static async decryptKey(encryptedKey: string, privateKey: CryptoKey): Promise<CryptoKey> {
    const encrypted = Uint8Array.from(atob(encryptedKey), (c) => c.charCodeAt(0));
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'RSA-OAEP',
      },
      privateKey,
      encrypted
    );

    return await crypto.subtle.importKey(
      'raw',
      decrypted,
      {
        name: 'AES-GCM',
        length: 256,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  // Store device key in local storage (encrypted with password in production)
  static storePrivateKey(privateKey: string): void {
    localStorage.setItem('device_key', privateKey);
  }

  // Retrieve device key from local storage
  static getPrivateKey(): string | null {
    return localStorage.getItem('device_key');
  }

  // Store user ID in local storage
  static storeUserId(userId: string): void {
    localStorage.setItem('userId', userId);
  }

  // Retrieve user ID from local storage
  static getUserId(): string | null {
    return localStorage.getItem('userId');
  }
}
