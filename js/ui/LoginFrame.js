import { Cashier } from "../models/Cashier.js";

const MAX_ATTEMPTS = 3;
const ATTEMPTS_KEY = "failedLoginAttempts";

// The login screen and the Create Account screen.
export class LoginFrame {
  constructor(container, cashiers, onLogin) {
    this.container = container;
    this.cashiers = cashiers;
    this.onLogin = onLogin; // function to run after a correct login
    this.busy = false; // true while a PIN is being checked or saved
  }

  // sessionStorage keeps the count after a page refresh, until the tab is closed.
  get failedAttempts() {
    return Number(sessionStorage.getItem(ATTEMPTS_KEY)) || 0;
  }

  set failedAttempts(count) {
    sessionStorage.setItem(ATTEMPTS_KEY, count);
  }

  $(selector) {
    return this.container.querySelector(selector);
  }

  // Draws the card shared by both screens, so they look the same.
  renderCard(activeTab, content) {
    const tab = (name, label) =>
      `<button type="button" class="tab ${activeTab === name ? "active" : ""}" data-view="${name}">${label}</button>`;

    this.container.innerHTML = `
      <main class="login-page">
        <div class="card login-card">
          <h1>Product Checkout System</h1>
          <nav class="tabs">${tab("login", "Login")}${tab("create", "Create Account")}</nav>
          <div class="view">${content}</div>
        </div>
      </main>`;

    // Every element with data-view switches screens when clicked.
    for (const element of this.container.querySelectorAll("[data-view]")) {
      element.addEventListener("click", () => {
        if (this.busy) return;
        if (element.dataset.view === "create") this.renderCreateAccount();
        else this.render();
      });
    }
  }

  // The Login screen.
  render() {
    this.renderCard("login", `
      <form id="loginForm" novalidate>
        <label for="cashierId">Cashier ID</label>
        <input id="cashierId" type="text" autocomplete="off">

        <label for="pin">PIN</label>
        <div class="pin-row">
          <input id="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off">
          <button type="button" class="btn secondary" id="togglePin">Show</button>
        </div>

        <p class="message" id="loginMessage" role="alert"></p>
        <button type="submit" class="btn primary" id="loginButton">Log In</button>
      </form>
      <p class="switch">Don't have an account?
        <button type="button" class="link" data-view="create">Create Account</button>
      </p>`);

    // A form's "submit" event happens on a button click AND when Enter is pressed.
    this.$("#loginForm").addEventListener("submit", (event) => {
      event.preventDefault(); // stop the page from reloading
      this.handleLogin();
    });
    this.$("#togglePin").addEventListener("click", (event) => {
      const input = this.$("#pin");
      const hidden = input.type === "password";
      input.type = hidden ? "text" : "password";
      event.target.textContent = hidden ? "Hide" : "Show";
    });

    if (this.failedAttempts >= MAX_ATTEMPTS) this.lock();
    else this.$("#cashierId").focus();
  }

  // The Create Account screen.
  renderCreateAccount() {
    this.renderCard("create", `
      <form id="createForm" novalidate>
        <label for="newName">Full Name</label>
        <input id="newName" type="text" maxlength="30" autocomplete="off">

        <label for="newId">Cashier ID</label>
        <input id="newId" type="text" maxlength="12" autocomplete="off">

        <label for="newPin">PIN (4 to 6 digits)</label>
        <input id="newPin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password">

        <label for="confirmPin">Confirm PIN</label>
        <input id="confirmPin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password">

        <p class="muted small">School demo only. Do not use a real PIN.</p>
        <p class="message" id="createMessage" role="alert"></p>
        <button type="submit" class="btn primary" id="createButton">Create Account</button>
      </form>
      <p class="switch"><button type="button" class="link" data-view="login">Back to Login</button></p>`);

    this.$("#createForm").addEventListener("submit", (event) => {
      event.preventDefault();
      this.handleCreateAccount();
    });
    this.$("#newName").focus();
  }

  async handleCreateAccount() {
    if (this.busy) return; // ignore a second click while saving

    const [name, id, pin, confirmPin] = ["#newName", "#newId", "#newPin", "#confirmPin"].map(
      (selector) => this.$(selector).value
    );
    const message = this.$("#createMessage");
    message.textContent = Cashier.validateNewAccount(name, id, pin, confirmPin, this.cashiers);
    if (message.textContent) return;

    this.busy = true;
    try {
      const cashier = await Cashier.create(id, name, pin);
      cashier.save();
      this.cashiers.push(cashier);
      this.render(); // back to the login screen
      this.$("#cashierId").value = cashier.id;
      this.$("#loginMessage").textContent = "Account created. You can now log in.";
      this.$("#loginMessage").classList.add("success");
      if (this.failedAttempts < MAX_ATTEMPTS) this.$("#pin").focus();
      else this.lock();
    } catch (error) {
      message.textContent = error.message;
    } finally {
      this.busy = false;
    }
  }

  async handleLogin() {
    if (this.busy) return;
    if (this.failedAttempts >= MAX_ATTEMPTS) return this.lock();

    const id = this.$("#cashierId").value;
    const pin = this.$("#pin").value;
    const message = this.$("#loginMessage");
    message.classList.remove("success");
    message.textContent = Cashier.validateLoginInput(id, pin); // does not count as an attempt
    if (message.textContent) return;

    this.busy = true;
    let found = null;
    for (const cashier of this.cashiers) {
      if (await cashier.authenticate(id, pin)) found = cashier;
    }
    this.busy = false;

    if (found) {
      this.failedAttempts = 0;
      this.onLogin(found);
      return;
    }

    this.failedAttempts += 1;
    this.$("#pin").value = "";
    if (this.failedAttempts >= MAX_ATTEMPTS) {
      this.lock();
    } else {
      message.textContent = `Wrong ID or PIN. Attempts left: ${MAX_ATTEMPTS - this.failedAttempts}.`;
    }
  }

  lock() {
    for (const element of this.container.querySelectorAll("input, button")) {
      element.disabled = true;
    }
    this.$("#loginMessage").classList.remove("success");
    this.$("#loginMessage").textContent =
      "Login locked after 3 failed attempts. Close this tab and open the app again.";
  }
}
