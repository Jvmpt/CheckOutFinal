// A SaleItem is one line of an order: a product and how many are bought.
export class SaleItem {
  constructor(product, quantity) {
    this.product = product; // a Product object
    this.unitPriceCents = product.priceCents;
    this.updateQuantity(quantity);
  }

  // Returns the quantity as a number, or throws an error that explains the problem.
  static validateQuantity(value, product) {
    const text = String(value).trim();
    if (text === "") {
      throw new Error(`Enter a quantity for ${product.name}.`);
    }
    // /^\d+$/ means "digits only", so -1, 1.5 and abc are rejected.
    if (!/^\d+$/.test(text) || Number(text) <= 0) {
      throw new Error(`${product.name}: quantity must be a whole number above 0.`);
    }
    if (Number(text) > product.stock) {
      throw new Error(`${product.name}: only ${product.stock} in stock.`);
    }
    return Number(text);
  }

  updateQuantity(value) {
    this.quantity = SaleItem.validateQuantity(value, this.product);
    this.totalCents = this.calculateSubtotal();
  }

  calculateSubtotal() {
    return this.unitPriceCents * this.quantity;
  }
}
