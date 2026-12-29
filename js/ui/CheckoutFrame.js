import { Product } from "../models/Product.js";
import { SaleItem } from "../models/SaleItem.js";
import { formatMoney } from "../utils/ReceiptBuilder.js";

// The checkout dashboard.
export class CheckoutFrame {
  // We receive one object, so each value has a clear name.
  constructor({ container, cashier, products, discounts, tracker, receiptBuilder, onLogout }) {
    this.container = container;
    this.cashier = cashier;
    this.products = products;
    this.discounts = discounts;
    this.tracker = tracker;
    this.receiptBuilder = receiptBuilder;
    this.onLogout = onLogout;
    this.quote = null; // the computed total; null means "not computed"
    this.shiftStart = Date.now();
  }

  // Short way to find an element on this screen.
  $(selector) {
    return this.container.querySelector(selector);
  }

  render() {
    this.tracker.restoreStock(this.products);

    const discountOptions = this.discounts
      .map((d, index) => `<option value="${index}">${d.label} (${d.percent}%)</option>`)
      .join("");

    this.container.innerHTML = `
      <header class="topbar">
        <div>
          <strong>Product Checkout System</strong>
          <span id="cashierInfo"></span>
        </div>
        <div class="actions">
          <button class="btn secondary" id="addProductButton">Add Product</button>
          <button class="btn secondary" id="stockButton">Edit Stock</button>
          <button class="btn secondary" id="summaryButton">Shift Summary</button>
          <button class="btn secondary" id="exportButton">Export CSV</button>
          <button class="btn danger" id="logoutButton">Logout</button>
        </div>
      </header>

      <p class="notice" id="notice" role="status"></p>

      <main class="dashboard">
        <section class="card products-area">
          <h2>Products</h2>
          <div id="productList"></div>
        </section>

        <section class="card">
          <h2>Order Summary</h2>
          <ul id="orderList" class="order-list"></ul>

          <label for="discount">Discount</label>
          <select id="discount">${discountOptions}</select>

          <dl class="totals">
            <div><dt>Subtotal</dt><dd id="subtotal"></dd></div>
            <div><dt>Discount</dt><dd id="discountAmount"></dd></div>
            <div class="net"><dt>Net Total</dt><dd id="netTotal"></dd></div>
          </dl>

          <h2>Payment</h2>
          <label for="cash">Cash tendered (₱)</label>
          <input id="cash" type="text" inputmode="decimal" autocomplete="off" placeholder="0.00">
          <dl class="totals">
            <div><dt>Change</dt><dd id="change"></dd></div>
          </dl>

          <div class="controls">
            <button class="btn secondary" id="computeButton">Compute Total</button>
            <button class="btn primary" id="completeButton">Complete Sale</button>
            <button class="btn secondary" id="clearButton">Clear</button>
          </div>
        </section>

        <section class="card receipt-area">
          <h2>Receipt Preview</h2>
          <pre id="receipt">No receipt yet.</pre>
          <button class="btn secondary" id="printButton" disabled>Print Receipt</button>
        </section>
      </main>

      <dialog id="productDialog">
        <form id="productForm" novalidate>
          <h2>Add Product</h2>
          <label for="productName">Product name</label>
          <input type="text" id="productName" maxlength="30" autocomplete="off">
          <label for="productPrice">Price (₱)</label>
          <input type="text" id="productPrice" inputmode="decimal" autocomplete="off">
          <label for="productStock">Stock</label>
          <input type="text" id="productStock" inputmode="numeric" autocomplete="off">
          <p class="message" id="productMessage" role="alert"></p>
          <div class="controls">
            <button type="submit" class="btn primary">Save Product</button>
            <button type="button" class="btn secondary" id="cancelProduct">Cancel</button>
          </div>
        </form>
      </dialog>

      <dialog id="stockDialog">
        <form id="stockForm" novalidate>
          <h2>Edit Stock</h2>
          <div id="stockFields"></div>
          <p class="message" id="stockMessage" role="alert"></p>
          <div class="controls">
            <button type="submit" class="btn primary">Save Stock</button>
            <button type="button" class="btn secondary" id="cancelStock">Cancel</button>
          </div>
        </form>
      </dialog>

      <dialog id="saleDialog" class="popup" aria-labelledby="popupTitle">
        <div class="popup-icon" id="popupIcon" aria-hidden="true"></div>
        <h2 id="popupTitle"></h2>
        <p id="popupText"></p>
        <div class="controls">
          <button class="btn secondary" id="popupPrint">Print Receipt</button>
          <button class="btn primary" id="popupOk">OK</button>
        </div>
      </dialog>

      <dialog id="summaryDialog">
        <h2>Shift Summary</h2>
        <div id="summaryContent"></div>
        <button class="btn primary" id="closeSummary">Close</button>
      </dialog>`;

    this.$("#cashierInfo").textContent = `${this.cashier.name} (${this.cashier.id})`;
    this.renderProducts();
    this.addEvents();
    this.resetQuote();
    this.notify(`Welcome, ${this.cashier.name} (${this.cashier.id}).`, "success");
  }

  renderProducts() {
    this.$("#productList").innerHTML = this.products
      .map((p) => `
        <div class="product" data-id="${p.id}">
          <input type="checkbox" id="check-${p.id}" ${p.stock === 0 ? "disabled" : ""}>
          <label for="check-${p.id}">
            <strong>${p.name}</strong>
            <span class="muted small">${p.stock === 0 ? "Out of stock" : `Stock: ${p.stock}`}</span>
          </label>
          <span class="price">${formatMoney(p.priceCents)}</span>
          <input type="text" class="quantity" inputmode="numeric" autocomplete="off"
                 placeholder="Qty" aria-label="Quantity of ${p.name}" ${p.stock === 0 ? "disabled" : ""}>
        </div>`)
      .join("");
  }

  addEvents() {
    // One listener on the list handles every checkbox and quantity box.
    this.$("#productList").addEventListener("input", (event) => {
      const row = event.target.closest(".product");
      const checkbox = row.querySelector("input[type=checkbox]");
      const quantity = row.querySelector(".quantity");

      if (event.target === quantity) {
        // Tick the box automatically when the quantity is valid.
        const product = this.products.find((p) => p.id === row.dataset.id);
        try {
          SaleItem.validateQuantity(quantity.value, product);
          checkbox.checked = true;
          this.notify("");
        } catch (error) {
          checkbox.checked = false;
          this.notify(quantity.value === "" ? "" : error.message, "error");
        }
      } else if (!checkbox.checked) {
        quantity.value = "";
      }
      this.resetQuote(); // the order changed, so the old total is no longer valid
    });

    this.$("#discount").addEventListener("change", () => this.resetQuote());
    this.$("#cash").addEventListener("input", () => this.showChange());
    this.$("#computeButton").addEventListener("click", () => this.computeTotal());
    this.$("#completeButton").addEventListener("click", () => this.completeSale());
    this.$("#clearButton").addEventListener("click", () => {
      this.clearOrder();
      this.notify("Order cleared.", "success");
    });
    this.$("#addProductButton").addEventListener("click", () => {
      this.$("#productForm").reset();
      this.$("#productMessage").textContent = "";
      this.$("#productDialog").showModal();
    });
    this.$("#cancelProduct").addEventListener("click", () => this.$("#productDialog").close());
    this.$("#productForm").addEventListener("submit", (event) => {
      event.preventDefault();
      this.addProduct();
    });
    this.$("#stockButton").addEventListener("click", () => this.showStockEditor());
    this.$("#cancelStock").addEventListener("click", () => this.$("#stockDialog").close());
    this.$("#stockForm").addEventListener("submit", (event) => {
      event.preventDefault();
      this.saveStock();
    });
    this.$("#summaryButton").addEventListener("click", () => this.showSummary());
    this.$("#closeSummary").addEventListener("click", () => this.$("#summaryDialog").close());
    this.$("#exportButton").addEventListener("click", () => {
      const exported = this.tracker.exportCSV();
      this.notify(exported ? "CSV report downloaded." : "There are no sales to export yet.",
        exported ? "success" : "error");
    });
    this.$("#printButton").addEventListener("click", () => window.print());
    this.$("#popupOk").addEventListener("click", () => this.$("#saleDialog").close());
    this.$("#popupPrint").addEventListener("click", () => {
      this.$("#saleDialog").close(); // close first, so only the receipt is printed
      window.print();
    });
    this.$("#logoutButton").addEventListener("click", () => this.onLogout());
  }

  // Creates SaleItem objects from the product rows. Throws an error if a row is invalid.
  getSaleItems() {
    const items = [];
    for (const row of this.container.querySelectorAll(".product")) {
      const checked = row.querySelector("input[type=checkbox]").checked;
      const value = row.querySelector(".quantity").value;
      // A typed but invalid quantity must not be silently ignored.
      if (!checked && value.trim() === "") continue;

      const product = this.products.find((p) => p.id === row.dataset.id);
      items.push(new SaleItem(product, value));
    }
    if (items.length === 0) throw new Error("Select at least one product.");
    return items;
  }

  computeTotal() {
    try {
      this.tracker.restoreStock(this.products); // use the latest stock
      const items = this.getSaleItems();
      const discount = this.discounts[Number(this.$("#discount").value)];
      if (!(discount.percent >= 0 && discount.percent <= 100)) {
        throw new Error("Discount percentage must be from 0 to 100.");
      }
      const subtotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
      const discountCents = Math.round((subtotalCents * discount.percent) / 100);

      this.quote = { items, discount, subtotalCents, discountCents, netCents: subtotalCents - discountCents };
      this.showTotals();
      this.showChange();
      this.notify("Total computed.", "success");
    } catch (error) {
      this.resetQuote();
      this.notify(error.message, "error");
    }
  }

  showTotals() {
    const q = this.quote;
    this.$("#subtotal").textContent = formatMoney(q ? q.subtotalCents : 0);
    this.$("#discountAmount").textContent = formatMoney(q ? q.discountCents : 0);
    this.$("#netTotal").textContent = formatMoney(q ? q.netCents : 0);

    const lines = q
      ? q.items.map((i) => `${i.product.name} × ${i.quantity} = ${formatMoney(i.totalCents)}`)
      : ["Click Compute Total to see the order."];
    this.$("#orderList").replaceChildren(...lines.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    }));
  }

  resetQuote() {
    this.quote = null;
    this.showTotals();
    this.showChange();
  }

  // Returns the typed cash in centavos, or throws an error.
  readCash() {
    const text = this.$("#cash").value.trim();
    if (text === "") throw new Error("Enter the cash tendered.");
    if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) <= 0) {
      throw new Error("Cash must be a positive number, such as 500 or 500.50 (no commas).");
    }
    return Math.round(Number(text) * 100);
  }

  showChange() {
    let text = formatMoney(0);
    if (this.quote) {
      try {
        const difference = this.readCash() - this.quote.netCents;
        text = difference >= 0 ? formatMoney(difference) : `Short by ${formatMoney(-difference)}`;
      } catch {
        // The cash box is empty or unfinished. Complete Sale shows the error.
      }
    }
    this.$("#change").textContent = text;
  }

  completeSale() {
    try {
      // After a sale, quote is null again, so the same sale cannot be saved twice.
      if (!this.quote) throw new Error("Click Compute Total before completing the sale.");

      const cashCents = this.readCash();
      const { items, discount, subtotalCents, discountCents, netCents } = this.quote;
      if (cashCents < netCents) {
        throw new Error(`Insufficient payment. Short by ${formatMoney(netCents - cashCents)}.`);
      }

      // Check the stock again, in case another tab sold some of it.
      this.tracker.restoreStock(this.products);
      const newStock = {};
      for (const item of items) {
        SaleItem.validateQuantity(item.quantity, item.product);
        newStock[item.product.id] = item.product.stock - item.quantity;
      }

      const sale = {
        receiptNumber: this.createReceiptNumber(),
        date: new Date().toISOString(),
        cashierId: this.cashier.id,
        cashierName: this.cashier.name,
        items: items.map((i) => ({
          name: i.product.name,
          quantity: i.quantity,
          unitPriceCents: i.unitPriceCents,
          totalCents: i.totalCents,
        })),
        subtotalCents,
        discountLabel: discount.label,
        discountPercent: discount.percent,
        discountCents,
        netCents,
        cashCents,
        changeCents: cashCents - netCents,
      };

      // Save first. If saving fails, the stock on screen is not changed.
      this.tracker.saveTransaction(sale, newStock);
      for (const item of items) item.product.updateStock(-item.quantity);

      this.$("#receipt").textContent = this.receiptBuilder.build(sale);
      this.$("#printButton").disabled = false;
      this.clearOrder();
      this.notify(""); // the popup replaces the top message
      this.showPopup("success", "Transaction Complete!",
        `Net Total: ${formatMoney(sale.netCents)}\n` +
        `Cash: ${formatMoney(sale.cashCents)}\n` +
        `Change: ${formatMoney(sale.changeCents)}`);
    } catch (error) {
      this.notify("");
      this.showPopup("error", "Transaction Not Completed", error.message);
    }
  }

  // Shows an alert-style popup in the middle of the screen.
  showPopup(type, title, text) {
    this.$("#saleDialog").className = `popup ${type}`;
    this.$("#popupIcon").textContent = type === "success" ? "✓" : "!";
    this.$("#popupTitle").textContent = title;
    this.$("#popupText").textContent = text;
    this.$("#popupPrint").hidden = type !== "success";
    this.$("#saleDialog").showModal();
    this.$("#popupOk").focus(); // pressing Enter closes the popup
  }

  createReceiptNumber() {
    const used = new Set(this.tracker.getHistory().map((sale) => sale.receiptNumber));
    let number;
    do {
      const random = Math.floor(1000 + Math.random() * 9000);
      number = `RCP-${Date.now()}-${random}`;
    } while (used.has(number));
    return number;
  }

  // Empties the order. The last receipt stays on screen.
  clearOrder() {
    this.renderProducts();
    this.$("#discount").selectedIndex = 0;
    this.$("#cash").value = "";
    this.resetQuote();
  }

  // Checks the form, then creates and saves a new Product.
  addProduct() {
    const name = this.$("#productName").value.trim();
    const price = this.$("#productPrice").value.trim();
    const stock = this.$("#productStock").value.trim();

    let error = "";
    // Only safe characters, because the name is shown on the screen.
    if (!/^[\p{L}\p{N}][\p{L}\p{N} .'()-]{1,29}$/u.test(name)) {
      error = "Enter a product name (2 to 30 letters or numbers).";
    } else if (this.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      error = "That product already exists.";
    } else if (!/^\d{1,5}(\.\d{1,2})?$/.test(price) || Number(price) <= 0) {
      error = "Price must be above 0, such as 25 or 25.50.";
    } else if (!/^\d{1,4}$/.test(stock)) {
      error = "Stock must be a whole number from 0 to 9999.";
    }
    this.$("#productMessage").textContent = error;
    if (error) return;

    // Makes the next ID: P009, P010, and so on.
    const id = "P" + String(this.products.length + 1).padStart(3, "0");
    const product = new Product(id, name, Number(price), Number(stock));
    this.tracker.saveProduct(product.getInfo());
    this.products.push(product);
    this.clearOrder(); // redraw the product list
    this.$("#productDialog").close();
    this.notify(`${name} added.`, "success");
  }

  // Shows one box per product, filled with its current stock.
  showStockEditor() {
    this.tracker.restoreStock(this.products);
    this.$("#stockFields").innerHTML = this.products
      .map((p) => `
        <div class="stock-row">
          <label for="stock-${p.id}">${p.name}</label>
          <input type="text" id="stock-${p.id}" inputmode="numeric" autocomplete="off" value="${p.stock}">
        </div>`)
      .join("");
    this.$("#stockMessage").textContent = "";
    this.$("#stockDialog").showModal();
  }

  // Checks every box first, so nothing is saved if one of them is wrong.
  saveStock() {
    const newStock = {};
    for (const product of this.products) {
      const text = this.$(`#stock-${product.id}`).value.trim();
      if (!/^\d{1,4}$/.test(text)) {
        this.$("#stockMessage").textContent = `${product.name}: enter a whole number from 0 to 9999.`;
        return;
      }
      newStock[product.id] = Number(text);
    }

    this.tracker.saveStock(newStock);
    this.tracker.restoreStock(this.products);
    this.clearOrder(); // redraw the product list with the new stock
    this.$("#stockDialog").close();
    this.notify("Stock updated.", "success");
  }

  showSummary() {
    const history = this.tracker.getHistory();
    const shiftSales = history.filter(
      (sale) => sale.cashierId === this.cashier.id && Date.parse(sale.date) >= this.shiftStart
    );

    const block = (title, summary) => `
      <h3>${title}</h3>
      <dl class="totals">
        <div><dt>Total transactions</dt><dd>${summary.transactions}</dd></div>
        <div><dt>Total products sold</dt><dd>${summary.productsSold}</dd></div>
        <div><dt>Total sales</dt><dd>${formatMoney(summary.salesCents)}</dd></div>
        <div><dt>Total discounts</dt><dd>${formatMoney(summary.discountCents)}</dd></div>
      </dl>`;

    const content = this.$("#summaryContent");
    content.innerHTML =
      block("This shift", this.tracker.getSummary(shiftSales)) +
      block("All saved records", this.tracker.getSummary(history)) +
      `<h3>Transaction history</h3><ul class="order-list" id="historyList"></ul>`;

    const lines = history.length
      ? [...history].reverse().map((sale) =>
          `${sale.receiptNumber} | ${new Date(sale.date).toLocaleString("en-PH")} | ` +
          `${sale.cashierName} | ${formatMoney(sale.netCents)}`)
      : ["No transactions yet."];
    for (const text of lines) {
      const li = document.createElement("li");
      li.textContent = text;
      content.querySelector("#historyList").append(li);
    }
    this.$("#summaryDialog").showModal();
  }

  // Shows a success or error message at the top of the screen.
  notify(text, type = "") {
    const notice = this.$("#notice");
    notice.textContent = text;
    notice.className = `notice ${type}`;
  }
}
