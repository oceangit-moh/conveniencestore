const LOW_STOCK_THRESHOLD = 10;
const TAX_RATE = 0.0825;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const state = {
    products: [],
    lowStock: [],
    sales: [],
    cart: new Map(),
    editingId: null
};

const elements = {
    apiStatus: document.querySelector("#api-status"),
    todayLabel: document.querySelector("#today-label"),
    totalProducts: document.querySelector("#total-products"),
    lowStockCount: document.querySelector("#low-stock-count"),
    dailyRevenue: document.querySelector("#daily-revenue"),
    productsBody: document.querySelector("#products-table-body"),
    productsEmpty: document.querySelector("#products-empty"),
    productSearch: document.querySelector("#product-search"),
    productResultCount: document.querySelector("#product-result-count"),
    lowStockList: document.querySelector("#low-stock-list"),
    alertsEmpty: document.querySelector("#alerts-empty"),
    alertBadge: document.querySelector("#alert-badge"),
    cartItems: document.querySelector("#cart-items"),
    cartEmpty: document.querySelector("#cart-empty"),
    cartCount: document.querySelector("#cart-count"),
    cartSubtotal: document.querySelector("#cart-subtotal"),
    cartTax: document.querySelector("#cart-tax"),
    cartTotal: document.querySelector("#cart-total"),
    checkoutButton: document.querySelector("#checkout-button"),
    salesBody: document.querySelector("#sales-table-body"),
    salesEmpty: document.querySelector("#sales-empty"),
    dialog: document.querySelector("#product-dialog"),
    form: document.querySelector("#product-form"),
    dialogTitle: document.querySelector("#dialog-title"),
    dialogEyebrow: document.querySelector("#dialog-eyebrow"),
    productName: document.querySelector("#product-name"),
    productPrice: document.querySelector("#product-price"),
    productQuantity: document.querySelector("#product-quantity"),
    formError: document.querySelector("#form-error"),
    saveProductButton: document.querySelector("#save-product-button"),
    toastRegion: document.querySelector("#toast-region"),
    runtimeWarning: document.querySelector("#runtime-warning")
};

function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function money(value) {
    return currency.format(Number(value) || 0);
}

async function api(path, options = {}) {
    const response = await fetch(path, {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });
    const text = await response.text();
    let body = null;
    if (text) {
        try {
            body = JSON.parse(text);
        } catch {
            body = text;
        }
    }
    if (!response.ok) {
        const message = body && typeof body === "object"
            ? body.message || body.error || body.detail
            : body;
        throw new Error(message || `Request failed (${response.status}).`);
    }
    return body;
}

function setApiStatus(status) {
    elements.apiStatus.classList.remove("connected", "disconnected");
    if (status === "connected") {
        elements.apiStatus.classList.add("connected");
        elements.apiStatus.lastChild.textContent = " Connected";
    } else if (status === "disconnected") {
        elements.apiStatus.classList.add("disconnected");
        elements.apiStatus.lastChild.textContent = " API unavailable";
    } else {
        elements.apiStatus.lastChild.textContent = " Connecting";
    }
}

function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elements.toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 4200);
}

async function refreshAll() {
    const paths = [
        "/api/products",
        "/api/inventory/low-stock",
        "/api/sales",
        `/api/sales/daily-revenue?date=${encodeURIComponent(localDateString())}`
    ];
    const results = await Promise.allSettled(paths.map(path => api(path)));
    const labels = ["products", "low-stock alerts", "sales history", "today's revenue"];
    const failures = [];

    results.forEach((result, index) => {
        if (result.status === "rejected") {
            failures.push(`${labels[index]}: ${result.reason.message}`);
            return;
        }
        if (index === 0) state.products = result.value;
        if (index === 1) state.lowStock = result.value;
        if (index === 2) state.sales = result.value;
        if (index === 3) elements.dailyRevenue.textContent = money(result.value);
    });

    syncCartWithProducts();
    renderAll();
    setApiStatus(failures.length ? "disconnected" : "connected");
    if (failures.length) throw new Error(failures.join(" "));
}

function renderAll() {
    elements.todayLabel.textContent = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    }).format(new Date());
    elements.totalProducts.textContent = state.products.length.toLocaleString("en-US");
    elements.lowStockCount.textContent = state.lowStock.length.toLocaleString("en-US");
    elements.alertBadge.textContent = state.lowStock.length.toLocaleString("en-US");
    renderProducts();
    renderLowStock();
    renderCart();
    renderSales();
}

function renderProducts() {
    const query = elements.productSearch.value.trim().toLocaleLowerCase();
    const products = state.products.filter(product => product.name.toLocaleLowerCase().includes(query));
    elements.productResultCount.textContent = `${products.length} ${products.length === 1 ? "product" : "products"}`;
    elements.productsEmpty.classList.toggle("hidden", products.length !== 0);
    elements.productsBody.innerHTML = products.map(product => {
        const low = product.quantity < LOW_STOCK_THRESHOLD;
        const initial = escapeHtml(product.name.trim().charAt(0).toUpperCase() || "?");
        return `<tr>
            <td><div class="product-cell"><span class="product-avatar">${initial}</span><span class="product-name" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</span></div></td>
            <td>${money(product.price)}</td>
            <td><span class="stock-number ${low ? "low" : ""}">${product.quantity}</span></td>
            <td><span class="status-pill ${low ? "low" : ""}">${low ? "Low stock" : "In stock"}</span></td>
            <td><div class="row-actions">
                <button class="mini-button add-to-cart" type="button" data-action="add" data-id="${product.id}" ${product.quantity < 1 ? "disabled" : ""}>Add to cart</button>
                <button class="mini-button" type="button" data-action="edit" data-id="${product.id}">Edit</button>
                <button class="mini-button delete-button" type="button" data-action="delete" data-id="${product.id}">Delete</button>
            </div></td>
        </tr>`;
    }).join("");
}

function renderLowStock() {
    elements.alertsEmpty.classList.toggle("hidden", state.lowStock.length !== 0);
    elements.lowStockList.innerHTML = state.lowStock.map(product => `
        <li class="alert-item">
            <span class="product-avatar">${escapeHtml(product.name.trim().charAt(0).toUpperCase() || "?")}</span>
            <span class="alert-item-info">
                <span class="alert-item-name" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</span>
                <span class="alert-item-meta">${money(product.price)} per unit</span>
            </span>
            <span class="alert-quantity">${product.quantity} left</span>
        </li>`).join("");
}

function syncCartWithProducts() {
    for (const [id, quantity] of state.cart) {
        const product = state.products.find(item => item.id === id);
        if (!product || product.quantity < 1) {
            state.cart.delete(id);
        } else if (quantity > product.quantity) {
            state.cart.set(id, product.quantity);
        }
    }
}

function renderCart() {
    let itemCount = 0;
    let subtotal = 0;
    const cartProducts = [];
    for (const [id, quantity] of state.cart) {
        const product = state.products.find(item => item.id === id);
        if (!product) continue;
        itemCount += quantity;
        subtotal += Number(product.price) * quantity;
        cartProducts.push({ product, quantity });
    }
    const tax = Math.round((subtotal * TAX_RATE + Number.EPSILON) * 100) / 100;
    elements.cartCount.textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
    elements.cartEmpty.classList.toggle("hidden", cartProducts.length !== 0);
    elements.cartItems.innerHTML = cartProducts.map(({ product, quantity }) => `
        <div class="cart-line">
            <div>
                <span class="cart-line-name" title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</span>
                <span class="cart-line-price">${money(product.price)} each</span>
            </div>
            <div class="quantity-controls">
                <button class="quantity-button" type="button" data-action="decrease" data-id="${product.id}" aria-label="Remove one ${escapeHtml(product.name)}">−</button>
                <span class="quantity-value">${quantity}</span>
                <button class="quantity-button" type="button" data-action="increase" data-id="${product.id}" aria-label="Add one ${escapeHtml(product.name)}" ${quantity >= product.quantity ? "disabled" : ""}>＋</button>
            </div>
        </div>`).join("");
    elements.cartSubtotal.textContent = money(subtotal);
    elements.cartTax.textContent = money(tax);
    elements.cartTotal.textContent = money(subtotal + tax);
    elements.checkoutButton.disabled = cartProducts.length === 0;
}

function renderSales() {
    elements.salesEmpty.classList.toggle("hidden", state.sales.length !== 0);
    const sortedSales = [...state.sales].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    elements.salesBody.innerHTML = sortedSales.map(sale => {
        const items = sale.items.map(item => `${escapeHtml(item.productName)} × ${item.quantity}`).join(", ");
        const createdAt = new Date(sale.createdAt);
        return `<tr>
            <td><span class="sale-id">#${sale.id}</span></td>
            <td>${Number.isNaN(createdAt.getTime()) ? "—" : escapeHtml(createdAt.toLocaleString())}</td>
            <td><span class="sale-items-text" title="${items}">${items}</span></td>
            <td>${money(sale.subtotal)}</td>
            <td>${money(sale.tax)}</td>
            <td><strong>${money(sale.total)}</strong></td>
        </tr>`;
    }).join("");
}

function addToCart(id) {
    const product = state.products.find(item => item.id === id);
    if (!product || product.quantity < 1) {
        showToast("This product is currently out of stock.", "error");
        return;
    }
    const current = state.cart.get(id) || 0;
    if (current >= product.quantity) {
        showToast(`Only ${product.quantity} unit(s) of ${product.name} are in stock.`, "error");
        return;
    }
    state.cart.set(id, current + 1);
    renderCart();
}

function openProductDialog(product = null) {
    state.editingId = product ? product.id : null;
    elements.dialogTitle.textContent = product ? "Edit product" : "Add product";
    elements.dialogEyebrow.textContent = product ? "UPDATE INVENTORY" : "INVENTORY";
    elements.saveProductButton.textContent = product ? "Save changes" : "Save product";
    elements.productName.value = product ? product.name : "";
    elements.productPrice.value = product ? product.price : "";
    elements.productQuantity.value = product ? product.quantity : "";
    elements.formError.classList.add("hidden");
    elements.formError.textContent = "";
    elements.dialog.showModal();
    elements.productName.focus();
}

async function handleProductAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = Number(button.dataset.id);
    const product = state.products.find(item => item.id === id);
    if (!product) return;

    if (button.dataset.action === "add") {
        addToCart(id);
    } else if (button.dataset.action === "edit") {
        openProductDialog(product);
    } else if (button.dataset.action === "delete") {
        if (!window.confirm(`Delete "${product.name}" from inventory?`)) return;
        try {
            await api(`/api/products/${id}`, { method: "DELETE" });
            state.cart.delete(id);
            showToast(`${product.name} was deleted.`);
        } catch (error) {
            showToast(error.message, "error");
            return;
        }
        try {
            await refreshAll();
        } catch (error) {
            showToast(`Product deleted, but some dashboard data could not refresh: ${error.message}`, "error");
        }
    }
}

async function saveProduct(event) {
    event.preventDefault();
    if (!elements.form.reportValidity()) return;
    const payload = {
        name: elements.productName.value.trim(),
        price: Number(elements.productPrice.value),
        quantity: Number(elements.productQuantity.value)
    };
    const editingId = state.editingId;
    elements.saveProductButton.disabled = true;
    elements.formError.classList.add("hidden");
    try {
        await api(editingId ? `/api/products/${editingId}` : "/api/products", {
            method: editingId ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });
        elements.dialog.close();
        showToast(editingId ? "Product updated." : "Product added.");
    } catch (error) {
        elements.formError.textContent = error.message;
        elements.formError.classList.remove("hidden");
        return;
    } finally {
        elements.saveProductButton.disabled = false;
    }
    try {
        await refreshAll();
    } catch (error) {
        showToast(`Product saved, but some dashboard data could not refresh: ${error.message}`, "error");
    }
}

function changeCartQuantity(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const id = Number(button.dataset.id);
    const action = button.dataset.action;
    const quantity = state.cart.get(id) || 0;
    if (action === "increase") addToCart(id);
    if (action === "decrease") {
        if (quantity <= 1) state.cart.delete(id);
        else state.cart.set(id, quantity - 1);
        renderCart();
    }
}

async function checkout() {
    const items = [...state.cart.entries()].map(([productId, quantity]) => ({ productId, quantity }));
    if (!items.length) return;
    elements.checkoutButton.disabled = true;
    try {
        await api("/api/bills", {
            method: "POST",
            body: JSON.stringify({ items })
        });
        state.cart.clear();
        renderCart();
        showToast("Checkout complete. The sale has been recorded.");
    } catch (error) {
        showToast(error.message, "error");
        renderCart();
        return;
    } finally {
        elements.checkoutButton.disabled = state.cart.size === 0;
    }
    try {
        await refreshAll();
    } catch (error) {
        showToast(`Checkout completed, but some dashboard data could not refresh: ${error.message}`, "error");
    }
}

function initialize() {
    elements.todayLabel.textContent = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    }).format(new Date());
    if (window.location.protocol === "file:") {
        setApiStatus("disconnected");
        elements.runtimeWarning.classList.remove("hidden");
        return;
    }
    elements.productSearch.addEventListener("input", renderProducts);
    elements.productsBody.addEventListener("click", handleProductAction);
    elements.cartItems.addEventListener("click", changeCartQuantity);
    elements.checkoutButton.addEventListener("click", checkout);
    document.querySelector("#add-product-button").addEventListener("click", () => openProductDialog());
    document.querySelector("#close-dialog-button").addEventListener("click", () => elements.dialog.close());
    document.querySelector("#cancel-dialog-button").addEventListener("click", () => elements.dialog.close());
    elements.form.addEventListener("submit", saveProduct);
    elements.dialog.addEventListener("click", event => {
        if (event.target === elements.dialog) elements.dialog.close();
    });
    refreshAll().catch(error => showToast(error.message, "error"));
}

initialize();
