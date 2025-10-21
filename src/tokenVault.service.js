class TokenVault {
  constructor(vaultServiceUrl) {
    this.vaultServiceUrl = vaultServiceUrl;
    this.deviceId = null;
    this.privateKey = null;
    this.tokensCache = null;
  }

  async init() {
    const stored = await this._loadDevice();

    if (stored && stored.deviceId && stored.privateKey) {
      this.deviceId = stored.deviceId;
      this.privateKey = stored.privateKey;
      console.log("✅ Device loaded from storage");
    } else {
      console.log("⚠️ No device found, need to register");
    }

    return {
      isRegistered: !!this.deviceId,
      deviceId: this.deviceId,
    };
  }

  async register(tokens, userId = null) {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: "ECDSA",
        namedCurve: "P-256",
      },
      true,
      ["sign", "verify"]
    );

    const publicKeyJWK = await crypto.subtle.exportKey(
      "jwk",
      keyPair.publicKey
    );

    const fingerprint = await this._getFingerprint();

    const response = await fetch(`${this.vaultServiceUrl}/vault/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        publicKey: publicKeyJWK,
        fingerprint,
        userId,
        tokens,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to register device");
    }

    const { deviceId } = await response.json();

    this.deviceId = deviceId;
    this.privateKey = keyPair.privateKey;
    this.tokensCache = tokens;

    await this._saveDevice(deviceId, keyPair.privateKey);

    console.log("✅ Device registered:", deviceId);

    return { deviceId };
  }

  async retrieveTokens() {
    if (!this.deviceId || !this.privateKey) {
      throw new Error("Device not registered. Call register() first.");
    }

    if (this.tokensCache) {
      return this.tokensCache;
    }

    const timestamp = Date.now();
    const message = `${this.deviceId}:${timestamp}`;

    const signature = await this._sign(message);

    const fingerprint = await this._getFingerprint();

    const response = await fetch(`${this.vaultServiceUrl}/vault/retrieve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: this.deviceId,
        timestamp,
        signature,
        fingerprint,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to retrieve tokens");
    }

    const { tokens } = await response.json();

    this.tokensCache = tokens;

    return tokens;
  }

  async updateTokens(tokens) {
    if (!this.deviceId || !this.privateKey) {
      throw new Error("Device not registered");
    }

    const timestamp = Date.now();

    const tokensStr = JSON.stringify(tokens);
    const tokensHash = await this._hash(tokensStr);

    const message = `${this.deviceId}:${timestamp}:${tokensHash}`;

    const signature = await this._sign(message);

    const response = await fetch(`${this.vaultServiceUrl}/vault/update`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: this.deviceId,
        timestamp,
        signature,
        tokens,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to update tokens");
    }

    this.tokensCache = tokens;

    console.log("✅ Tokens updated");

    return await response.json();
  }

  async deleteDevice() {
    if (!this.deviceId || !this.privateKey) {
      throw new Error("Device not registered");
    }

    const timestamp = Date.now();
    const message = `${this.deviceId}:${timestamp}:delete`;

    const signature = await this._sign(message);

    const response = await fetch(`${this.vaultServiceUrl}/vault/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: this.deviceId,
        timestamp,
        signature,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to delete device");
    }

    await this._deleteDevice();

    this.deviceId = null;
    this.privateKey = null;
    this.tokensCache = null;

    console.log("✅ Device deleted");

    return await response.json();
  }

  async _sign(message) {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);

    const signature = await crypto.subtle.sign(
      {
        name: "ECDSA",
        hash: { name: "SHA-256" },
      },
      this.privateKey,
      data
    );

    return this._arrayBufferToBase64(signature);
  }

  async _hash(text) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    return this._arrayBufferToHex(hashBuffer);
  }

  async _getFingerprint() {
    const components = [
      navigator.userAgent,
      navigator.language,
      window.screen.colorDepth,
      window.screen.width + "x" + window.screen.height,
      new Date().getTimezoneOffset(),
      !!window.sessionStorage,
      !!window.localStorage,
    ];

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    ctx.textBaseline = "top";
    ctx.font = "14px Arial";
    ctx.fillStyle = "#f00";
    ctx.fillRect(0, 0, 100, 20);
    ctx.fillStyle = "#00f";
    ctx.fillText("Fingerprint 🔐", 2, 2);
    components.push(canvas.toDataURL());

    const fingerprintStr = components.join("|||");
    return await this._hash(fingerprintStr);
  }

  async _saveDevice(deviceId, privateKey) {
    const db = await this._openDB();

    const privateKeyJWK = await crypto.subtle.exportKey("jwk", privateKey);

    return new Promise((resolve, reject) => {
      const tx = db.transaction("vault", "readwrite");
      const store = tx.objectStore("vault");

      const request = store.put(
        {
          deviceId,
          privateKey: privateKeyJWK,
        },
        "device"
      );

      request.onsuccess = () => {
        console.log("✅ Device saved to IndexedDB");
      };

      request.onerror = () => {
        console.error("❌ Failed to save device:", request.error);
        reject(request.error);
      };

      tx.oncomplete = () => {
        resolve();
      };

      tx.onerror = () => {
        reject(tx.error);
      };
    });
  }

  async _loadDevice() {
    try {
      const db = await this._openDB();

      return new Promise((resolve, reject) => {
        const tx = db.transaction("vault", "readonly");
        const store = tx.objectStore("vault");
        const request = store.get("device");

        request.onsuccess = async () => {
          const stored = request.result;

          if (!stored) {
            resolve(null);
            return;
          }

          try {
            const privateKey = await crypto.subtle.importKey(
              "jwk",
              stored.privateKey,
              {
                name: "ECDSA",
                namedCurve: "P-256",
              },
              true,
              ["sign"]
            );

            resolve({
              deviceId: stored.deviceId,
              privateKey,
            });
          } catch (error) {
            console.error("Failed to import key:", error);
            resolve(null);
          }
        };

        request.onerror = () => {
          console.error("Failed to load device:", request.error);
          resolve(null);
        };
      });
    } catch (e) {
      console.error("Failed to load device:", e);
      return null;
    }
  }

  async _deleteDevice() {
    const db = await this._openDB();

    return new Promise((resolve, reject) => {
      const tx = db.transaction("vault", "readwrite");
      const request = tx.objectStore("vault").delete("device");

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  _openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("TokenVaultDB", 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = event => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains("vault")) {
          db.createObjectStore("vault");
        }
      };
    });
  }

  _arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  _arrayBufferToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
  }
}

export default TokenVault;
