const WIDTH = 38; // characters per receipt line

// Turns centavos into readable pesos: 12550 -> "₱125.50"
export function formatMoney(cents) {
  return "₱" + (cents / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export class ReceiptBuilder {
  constructor(storeName) {
    this.storeName = storeName;
  }

  // Builds the receipt as plain text from a saved transaction.
  build(sale) {
    const line = "-".repeat(WIDTH);
    const items = sale.items.flatMap((item) => [
      item.name,
      this.row(`  ${item.quantity} x ${formatMoney(item.unitPriceCents)}`, formatMoney(item.totalCents)),
    ]);

    return [
      this.center(this.storeName),
      this.center("SALES RECEIPT (DEMO)"),
      line,
      `Receipt: ${sale.receiptNumber}`,
      `Date:    ${new Date(sale.date).toLocaleString("en-PH")}`,
      `Cashier: ${sale.cashierName}`,
      `ID:      ${sale.cashierId}`,
      line,
      ...items,
      line,
      this.row("Subtotal", formatMoney(sale.subtotalCents)),
      this.row(`Discount (${sale.discountPercent}%)`, "-" + formatMoney(sale.discountCents)),
      `  ${sale.discountLabel}`,
      this.row("NET TOTAL", formatMoney(sale.netCents)),
      this.row("Cash tendered", formatMoney(sale.cashCents)),
      this.row("Change", formatMoney(sale.changeCents)),
      line,
      this.center("Thank you!"),
    ].join("\n");
  }

  // Puts one text on the left and another on the right of the same line.
  row(left, right) {
    const spaces = Math.max(1, WIDTH - left.length - right.length);
    return left + " ".repeat(spaces) + right;
  }

  center(text) {
    return " ".repeat(Math.max(0, Math.floor((WIDTH - text.length) / 2))) + text;
  }
}
