// A Product is one item that the store sells.
export class Product {
  // The constructor runs when we write: new Product(...)
  constructor(id, name, price, stock) {
    this.id = id;
    this.name = name;
    this.price = price; // in pesos, for example 25.5
    this.stock = stock;
    this.validate();
  }

  // Money is calculated in centavos (whole numbers) to avoid decimal errors.
  get priceCents() {
    return Math.round(this.price * 100);
  }

  // Stops the program early if the product details are wrong.
  validate() {
    if (typeof this.id !== "string" || this.id.trim() === "") {
      throw new Error("Product ID is required.");
    }
    if (typeof this.name !== "string" || this.name.trim() === "") {
      throw new Error("Product name is required.");
    }
    if (!Number.isFinite(this.price) || this.price <= 0) {
      throw new Error(`${this.name}: price must be greater than zero.`);
    }
    if (!Number.isInteger(this.stock) || this.stock < 0) {
      throw new Error(`${this.name}: stock must be a whole number, 0 or more.`);
    }
  }

  // Returns a simple copy of the product's information.
  getInfo() {
    return { id: this.id, name: this.name, price: this.price, stock: this.stock };
  }

  // A negative change removes stock. A positive change adds stock.
  updateStock(change) {
    const newStock = this.stock + change;
    if (!Number.isInteger(newStock) || newStock < 0) {
      throw new Error(`Not enough stock for ${this.name}.`);
    }
    this.stock = newStock;
  }
}
