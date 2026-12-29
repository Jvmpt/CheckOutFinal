const ACCOUNTS_KEY = "cashierAccounts";

// DEMO ONLY: we save a salted hash (a scrambled form) of the PIN, not the PIN.
// A short PIN can still be guessed, and anyone using this browser can edit the data.
// A real POS system must check logins on a secure server.
export class Cashier {
  // The # makes these private: other files cannot read them directly.
  #salt;
  #pinHash;

  constructor(id, name, salt, pinHash) {
    this.id = id;
    this.name = name;
    this.#salt = salt;
    this.#pinHash = pinHash;
  }

  // Makes a new Cashier from a PIN. It is "async" because hashing takes a moment.
  static async create(id, name, pin) {
    const salt = crypto.randomUUID(); // random text, so equal PINs get different hashes
    const pinHash = await Cashier.hashPin(pin, salt);
    return new Cashier(id.trim().toUpperCase(), name.trim(), salt, pinHash);
  }

  // Turns PIN + salt into a long code that cannot simply be read back.
  static async hashPin(pin, salt) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(pin), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 100000 },
      key,
      256
    );
    return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  // Returns the list saved in Local Storage.
  static readRecords() {
    try {
      const records = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
      return Array.isArray(records) ? records : [];
    } catch (error) {
      console.error("Saved accounts are damaged:", error);
      return [];
    }
  }

  // Returns the saved accounts as Cashier objects.
  static async loadSaved() {
    const records = Cashier.readRecords();
    // Accounts from the older version stored the PIN itself. Replace it with a hash.
    for (const record of records) {
      if (record.pin !== undefined) {
        record.salt = crypto.randomUUID();
        record.pinHash = await Cashier.hashPin(record.pin, record.salt);
        delete record.pin;
      }
    }
    if (records.length > 0) localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(records));
    return records.map((r) => new Cashier(r.id, r.name, r.salt, r.pinHash));
  }

  // Adds this account to Local Storage. Refuses an ID that is already saved.
  save() {
    const records = Cashier.readRecords();
    if (records.some((r) => r.id === this.id)) {
      throw new Error("That Cashier ID is already taken.");
    }
    records.push({ id: this.id, name: this.name, salt: this.#salt, pinHash: this.#pinHash });
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(records));
  }

  // Checks the login form. Returns an error message, or "" if fine.
  static validateLoginInput(id, pin) {
    if (id.trim() === "") return "Enter your Cashier ID.";
    if (pin === "") return "Enter your PIN.";
    if (!/^\d{4,6}$/.test(pin)) return "PIN must be 4 to 6 digits.";
    return "";
  }

  // Checks the Create Account form. Returns an error message, or "" if fine.
  static validateNewAccount(name, id, pin, confirmPin, cashiers) {
    if ([name, id, pin, confirmPin].some((value) => value.trim() === "")) {
      return "Please complete all fields.";
    }
    // \p{L} means any letter, including ñ.
    if (!/^[\p{L} .'-]{2,30}$/u.test(name.trim())) return "Full name must be 2 to 30 letters.";
    const newId = id.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(newId)) return "Cashier ID must be 4 to 12 letters or numbers.";
    if (cashiers.some((c) => c.id === newId)) return "That Cashier ID is already taken.";
    if (!/^\d{4,6}$/.test(pin)) return "PIN must be 4 to 6 digits.";
    if (pin !== confirmPin) return "The two PINs do not match.";
    return "";
  }

  // True only if both the ID and the PIN match.
  async authenticate(id, pin) {
    if (id.trim().toUpperCase() !== this.id) return false;
    return (await Cashier.hashPin(pin, this.#salt)) === this.#pinHash;
  }
}
