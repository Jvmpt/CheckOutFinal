// Saves sales records and stock levels in the browser's Local Storage.
export class SalesTracker {
  constructor(storageKey = "productCheckoutData") {
    this.storageKey = storageKey;
  }

  // Reads the saved data. Damaged data is backed up, then we start fresh.
  load() {
    const text = localStorage.getItem(this.storageKey);
    if (text === null) return { transactions: [], stock: {} };

    try {
      const data = JSON.parse(text);
      if (Array.isArray(data.transactions) && data.stock) return data;
    } catch (error) {
      console.error("Saved data is damaged:", error);
    }
    localStorage.setItem(this.storageKey + "_backup", text);
    localStorage.removeItem(this.storageKey);
    return { transactions: [], stock: {} };
  }

  // Sets each product's stock to the last saved amount.
  restoreStock(products) {
    const { stock } = this.load();
    for (const product of products) {
      const saved = stock[product.id];
      if (Number.isInteger(saved) && saved >= 0) product.stock = saved;
    }
  }

  // Saves the sale and the new stock together, so one cannot be saved without the other.
  saveTransaction(sale, newStock) {
    const data = this.load();
    data.transactions.push(sale);
    Object.assign(data.stock, newStock);
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  // Saves new stock amounts, for example { P001: 80 }. Sales records are not changed.
  saveStock(newStock) {
    const data = this.load();
    Object.assign(data.stock, newStock);
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  // Returns the products that were added inside the app.
  getAddedProducts() {
    return this.load().products || [];
  }

  // Saves a new product so it is still there after a refresh.
  saveProduct(info) {
    const data = this.load();
    data.products = data.products || [];
    data.products.push(info);
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }

  getHistory() {
    return this.load().transactions;
  }

  // Adds up totals. By default it uses every saved sale.
  getSummary(sales = this.getHistory()) {
    const summary = { transactions: sales.length, productsSold: 0, salesCents: 0, discountCents: 0 };
    for (const sale of sales) {
      summary.productsSold += sale.items.reduce((sum, item) => sum + item.quantity, 0);
      summary.salesCents += sale.netCents;
      summary.discountCents += sale.discountCents;
    }
    return summary;
  }

  buildCSV() {
    const header = [
      "Receipt Number", "Date", "Cashier ID", "Cashier Name", "Products", "Items Sold",
      "Subtotal (PHP)", "Discount Type", "Discount (PHP)", "Net Total (PHP)",
      "Cash (PHP)", "Change (PHP)",
    ];
    const pesos = (cents) => (cents / 100).toFixed(2);
    const rows = this.getHistory().map((sale) => [
      sale.receiptNumber,
      new Date(sale.date).toLocaleString("en-PH"),
      sale.cashierId,
      sale.cashierName,
      sale.items.map((item) => `${item.name} x${item.quantity}`).join("; "),
      sale.items.reduce((sum, item) => sum + item.quantity, 0),
      pesos(sale.subtotalCents),
      sale.discountLabel,
      pesos(sale.discountCents),
      pesos(sale.netCents),
      pesos(sale.cashCents),
      pesos(sale.changeCents),
    ]);
    // Quotes keep commas inside a value from creating extra columns.
    const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
    return [header, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
  }

  // Creates the CSV file and downloads it. Returns false if there is nothing to export.
  exportCSV() {
    if (this.getHistory().length === 0) return false;

    // "\uFEFF" helps Excel read the file as UTF-8.
    const file = new Blob(["\uFEFF" + this.buildCSV()], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `sales-report-${new Date().toLocaleDateString("en-CA")}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return true;
  }
}
