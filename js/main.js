// main.js creates the objects and switches between the two screens.
import { Product } from "./models/Product.js";
import { Cashier } from "./models/Cashier.js";
import { LoginFrame } from "./ui/LoginFrame.js";
import { CheckoutFrame } from "./ui/CheckoutFrame.js";
import { ReceiptBuilder } from "./utils/ReceiptBuilder.js";
import { SalesTracker } from "./utils/SalesTracker.js";

// ===== SETTINGS =====
// Change discount percentages HERE. These are sample rates:
// confirm the correct ones with your instructor.
const DISCOUNTS = [
  { label: "No Discount", percent: 0 },
  { label: "Student Discount", percent: 10 },
  { label: "Senior Citizen/PWD Discount", percent: 20 },
];

// Product(id, name, price in pesos, starting stock)
const products = [
  new Product("P001", "Bottled Water", 20, 50),
  new Product("P002", "Soft Drink", 35, 40),
  new Product("P003", "Instant Noodles", 18.5, 60),
  new Product("P004", "Bread Loaf", 75, 20),
  new Product("P005", "Canned Tuna", 42.75, 30),
  new Product("P006", "Chocolate Bar", 55, 25),
  new Product("P007", "Notebook", 45, 35),
  new Product("P008", "Ballpen", 12, 100),
];

// Built-in demo account, plus the accounts made with "Create Account".
// Never use a real PIN here.
const cashiers = [
  await Cashier.create("CASH001", "Demo Cashier", "1234"),
  ...(await Cashier.loadSaved()),
];

// ===== APP =====
const app = document.getElementById("app");
const tracker = new SalesTracker();
const receiptBuilder = new ReceiptBuilder("CAMPUS MART");

// Also load the products that were added with the "Add Product" button.
for (const p of tracker.getAddedProducts()) {
  products.push(new Product(p.id, p.name, p.price, p.stock));
}

function showLogin() {
  new LoginFrame(app, cashiers, showCheckout).render();
}

function showCheckout(cashier) {
  new CheckoutFrame({
    container: app,
    cashier,
    products,
    discounts: DISCOUNTS,
    tracker,
    receiptBuilder,
    onLogout: showLogin,
  }).render();
}

showLogin();
