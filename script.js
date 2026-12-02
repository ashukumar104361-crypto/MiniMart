const products = [
  {id:'glass-bottle',searchTerm:'reusable water bottle glass',name:'Sunday Glass Bottle',category:'Accessories',price:449,oldPrice:599,badge:'A little favorite',badgeStyle:'favorite',rating:'4.9',reviews:128,image:'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=680&q=80',fallback:'images/product1.svg',alt:'Reusable colorful water bottle'},
  {id:'clay-candle',searchTerm:'scented jar candle',name:'Soft Morning Candle',category:'Home',price:549,oldPrice:null,badge:'Slow Sunday energy',badgeStyle:'',rating:'4.8',reviews:94,image:'https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=680&q=80',fallback:'images/product2.svg',alt:'Warmly glowing handmade candle'},
  {id:'canvas-tote',searchTerm:'canvas tote bag',name:'The Everyday Tote',category:'Accessories',price:699,oldPrice:null,badge:'Your new plus one',badgeStyle:'',rating:'4.9',reviews:167,image:'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=680&q=80',fallback:'images/product3.svg',alt:'Stylish everyday tote bag'},
  {id:'ceramic-mug',searchTerm:'ceramic coffee mug',name:'Little Ritual Mug',category:'Home',price:399,oldPrice:499,badge:'Morning made nicer',badgeStyle:'',rating:'4.7',reviews:82,image:'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=680&q=80',fallback:'images/product4.svg',alt:'Simple handcrafted ceramic mug'},
  {id:'face-oil',searchTerm:'face oil skincare',name:'A Good Day Face Oil',category:'Wellness',price:799,oldPrice:null,badge:'A moment for you',badgeStyle:'favorite',rating:'4.9',reviews:113,image:'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&w=680&q=80',fallback:'images/product5.svg',alt:'Natural skincare bottle on a shelf'},
  {id:'notebook',searchTerm:'notebook journal',name:'Small Thoughts Notebook',category:'Accessories',price:299,oldPrice:null,badge:'For the big ideas',badgeStyle:'',rating:'4.8',reviews:76,image:'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=680&q=80',fallback:'images/product6.svg',alt:'Colorful notebooks for everyday notes'},
  {id:'soap-set',searchTerm:'handmade soap set',name:'Nice Day Soap Duo',category:'Wellness',price:349,oldPrice:429,badge:'A tiny pick-me-up',badgeStyle:'',rating:'4.8',reviews:91,image:'https://images.unsplash.com/photo-1600857544200-b2f666a9a2ec?auto=format&fit=crop&w=680&q=80',fallback:'images/product7.svg',alt:'Handmade soap for a little self care'},
  {id:'desk-planter',searchTerm:'indoor plant ceramic pot',name:'Desktop Daydream Planter',category:'Home',price:499,oldPrice:null,badge:'Green looks good on you',badgeStyle:'favorite',rating:'4.9',reviews:103,image:'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=680&q=80',fallback:'images/product8.svg',alt:'Leafy green houseplant in a ceramic pot'}
];

// Hydrate the storefront from the product API when available, keeping the local
// catalog as an offline fallback. The API owns current names, categories and prices.
async function loadLiveProducts() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/products`, { cache: 'no-store' });
    if (!response.ok) return;
    const payload = await response.json();
    if (!Array.isArray(payload.products) || !payload.products.length) return;
    const liveById = new Map(payload.products.map(product => [product.id, product]));
    for (let index = 0; index < products.length; index += 1) {
      const live = liveById.get(products[index].id);
      if (!live || !Number.isFinite(Number(live.price))) continue;
      products[index] = { ...products[index], ...live, price: Number(live.price) };
    }
    renderProducts();
    renderCart();
  } catch { /* Keep the storefront usable with its bundled catalog. */ }
}

const money = amount => `â‚¹${amount.toLocaleString('en-IN')}`;
const API_BASE_URL = window.MINIMART_API_BASE_URL || '';
const authStorageKey = 'minimart-session';
const grid = document.querySelector('#productGrid');
const cartCount = document.querySelector('#cartCount');
const drawerCount = document.querySelector('#drawerItemCount');
const cartItemsEl = document.querySelector('#cartItems');
const cartTotal = document.querySelector('#cartTotal');
const cartEmpty = document.querySelector('#cartEmpty');
const cartFooter = document.querySelector('#cartFooter');
const cartDrawer = document.querySelector('#cartDrawer');
const cartOverlay = document.querySelector('#cartOverlay');
const toast = document.querySelector('#toast');
const searchInput = document.querySelector('#searchInput');
const searchSuggestions = document.querySelector('#searchSuggestions');
let activeCategory = 'All';
let searchQuery = '';
let activeWishlist = false;
const wishlistStorageKey = 'minimart-wishlist';
let wishlist = readWishlist();
let cart = readCart();
let toastTimer;

function readWishlist() {
  try {
    const saved = JSON.parse(localStorage.getItem(wishlistStorageKey) || '[]');
    return new Set(saved.filter(id => products.some(product => product.id === id)));
  } catch { return new Set(); }
}

function saveWishlist() {
  try { localStorage.setItem(wishlistStorageKey, JSON.stringify([...wishlist])); } catch { /* Saved items still work until this page closes. */ }
}

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('minimart-cart') || '{}');
    return Object.fromEntries(Object.entries(saved).filter(([id, qty]) => products.some(p => p.id === id) && Number.isInteger(qty) && qty > 0));
  } catch { return {}; }
}

function saveCart() {
  try { localStorage.setItem('minimart-cart', JSON.stringify(cart)); } catch { /* Shopping still works when browser storage is unavailable. */ }
}

function renderProducts() {
  const matching = products.filter(product => {
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    const matchesSearch = (product.name + ' ' + product.category + ' ' + product.badge + ' ' + product.searchTerm).toLowerCase().includes(searchQuery.toLowerCase());
    const matchesWishlist = !activeWishlist || wishlist.has(product.id);
    return matchesCategory && matchesSearch && matchesWishlist;
  });
  const sortMode = document.querySelector('#sortProducts')?.value || 'recommended';
  if (sortMode === 'price-low') matching.sort((a, b) => a.price - b.price);
  if (sortMode === 'price-high') matching.sort((a, b) => b.price - a.price);
  if (sortMode === 'name') matching.sort((a, b) => a.name.localeCompare(b.name));
  const resultLabel = searchQuery ? matching.length + (matching.length === 1 ? ' product found.' : ' products found.') : activeWishlist ? matching.length + ' saved ' + (matching.length === 1 ? 'find.' : 'finds.') : activeCategory === 'All' ? 'Pick something good for your everyday.' : 'Browsing ' + activeCategory.toLowerCase() + ' finds.';
  document.querySelector('#resultsLabel').textContent = resultLabel;
  document.querySelector('#savedCount').textContent = wishlist.size;
  document.querySelector('#savedButton').classList.toggle('is-active', activeWishlist);
  grid.innerHTML = matching.length ? matching.map(product => {
    const saved = wishlist.has(product.id);
    const oldPrice = product.oldPrice ? '<span class="product-old-price">' + money(product.oldPrice) + '</span>' : '';
    return '<article class="product-card"><div class="product-image-wrap"><img class="product-image" src="' + product.image + '" data-fallback="' + product.fallback + '" alt="' + product.alt + '" loading="lazy"><span class="product-badge ' + (product.badgeStyle === 'favorite' ? 'badge-favorite' : '') + '">' + product.badge + '</span><button class="wishlist-toggle ' + (saved ? 'is-saved' : '') + '" data-wishlist="' + product.id + '" aria-label="' + (saved ? 'Remove ' : 'Save ') + product.name + '" aria-pressed="' + saved + '">&#9825;</button></div><div class="product-info"><div class="product-category">' + product.category + '</div><h3 class="product-name">' + product.name + '</h3><div class="product-rating"><span aria-hidden="true">&#9733;</span> ' + product.rating + ' <span class="rating-count">(' + product.reviews + ')</span></div><div class="product-price">' + money(product.price) + oldPrice + '</div><button class="product-compare" data-compare="' + product.id + '">Compare prices <span aria-hidden="true">&rarr;</span></button><button class="card-add" data-add="' + product.id + '">Add to cart <span aria-hidden="true">+</span></button></div></article>';
  }).join('') : '<div class="no-results"><span>&#10022;</span><h3>Nothing here just yet.</h3><p>Try another search or browse all our finds.</p><button class="primary-button" id="resetFilters">Show all products <span>&rarr;</span></button></div>';
}

function renderSearchSuggestions(query) {
  const cleanQuery = query.trim().toLowerCase();
  if (cleanQuery.length < 2) {
    searchSuggestions.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    return;
  }
  const matches = products.filter(product => `${product.name} ${product.category} ${product.searchTerm}`.toLowerCase().includes(cleanQuery)).slice(0, 5);
  searchSuggestions.innerHTML = matches.length
    ? matches.map(product => `<button class="search-suggestion" type="button" role="option" data-suggest-product="${product.id}"><img src="${product.fallback}" alt=""><span><strong>${product.name}</strong><small>${product.category}</small></span><b>${money(product.price)}</b></button>`).join('')
    : `<div class="suggestion-empty">No matches yet. Press Enter to search.</div>`;
  searchSuggestions.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');
}
function renderCart() {
  const count = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  const total = Object.entries(cart).reduce((sum, [id, qty]) => sum + products.find(p => p.id === id).price * qty, 0);
  cartCount.textContent = count;
  drawerCount.textContent = `(${count})`;
  cartEmpty.hidden = count > 0;
  cartFooter.hidden = count === 0;
  cartItemsEl.innerHTML = Object.entries(cart).filter(([, qty]) => qty > 0).map(([id, qty]) => {
    const product = products.find(p => p.id === id);
    return `<article class="cart-item"><img src="${product.image}" data-fallback="${product.fallback}" alt="${product.alt}"><div class="cart-item-info"><div class="cart-item-category">${product.category}</div><div class="cart-item-name">${product.name}</div><div class="cart-item-price">${money(product.price)} each</div><div class="quantity-control"><button data-quantity="${id}" data-change="-1" aria-label="Remove one ${product.name}">âˆ’</button><span>${qty}</span><button data-quantity="${id}" data-change="1" aria-label="Add one ${product.name}">+</button></div></div><div class="cart-line-total">${money(product.price * qty)}<button class="remove-item" data-remove="${id}">Remove</button></div></article>`;
  }).join('');
  cartTotal.textContent = money(total);
  const remaining = Math.max(0, 999 - total);
  document.querySelector('#shippingNote').textContent = remaining ? `Just ${money(remaining)} more and delivery is on us âœ³` : 'Your delivery is on us. Nice choice âœ³';
  document.querySelector('#checkoutButton').setAttribute('aria-label', `Checkout, total ${money(total)}`);
}

document.addEventListener('error', event => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.dataset.fallback) {
    const fallback = image.dataset.fallback;
    image.dataset.fallback = '';
    image.src = fallback;
  }
}, true);

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function addToCart(id) {
  const product = products.find(item => item.id === id);
  if (!product) return;
  cart[id] = (cart[id] || 0) + 1;
  saveCart(); renderCart(); showToast(`${product.name} is in your bag â™¡`);
}

function setDrawer(open) {
  cartDrawer.classList.toggle('open', open);
  cartOverlay.classList.toggle('open', open);
  cartDrawer.setAttribute('aria-hidden', String(!open));
  cartOverlay.setAttribute('aria-hidden', String(!open));
  document.body.classList.toggle('no-scroll', open);
  if (open) document.querySelector('#closeCart').focus();
}

document.addEventListener('click', event => {
  const suggestion = event.target.closest('[data-suggest-product]');
  if (suggestion) {
    const product = products.find(item => item.id === suggestion.dataset.suggestProduct);
    if (product) {
      searchInput.value = product.name;
      searchQuery = product.name;
      activeCategory = 'All'; activeWishlist = false;
      document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === 'All'));
      renderProducts(); searchSuggestions.hidden = true; searchInput.setAttribute('aria-expanded', 'false');
      document.querySelector('#products').scrollIntoView({ behavior: 'smooth' });
    }
    return;
  }
  if (!event.target.closest('.search-field')) {
    searchSuggestions.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
  }
  const wishlistButton = event.target.closest('[data-wishlist]');
  if (wishlistButton) {
    const id = wishlistButton.dataset.wishlist;
    if (wishlist.has(id)) wishlist.delete(id); else wishlist.add(id);
    saveWishlist(); renderProducts();
  }
  const compareButton = event.target.closest('[data-compare]');
  if (compareButton) openPriceCompare(compareButton.dataset.compare);
  const addButton = event.target.closest('[data-add]');
  if (addButton) addToCart(addButton.dataset.add);
  const quantityButton = event.target.closest('[data-quantity]');
  if (quantityButton) {
    const id = quantityButton.dataset.quantity;
    cart[id] = (cart[id] || 0) + Number(quantityButton.dataset.change);
    if (cart[id] <= 0) delete cart[id];
    saveCart(); renderCart();
  }
  const removeButton = event.target.closest('[data-remove]');
  if (removeButton) { delete cart[removeButton.dataset.remove]; saveCart(); renderCart(); }
  const filter = event.target.closest('[data-category]');
  if (filter) {
    activeCategory = filter.dataset.category;
    activeWishlist = false;
    document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === activeCategory));
    renderProducts();
    if (filter.classList.contains('category-button') || filter.classList.contains('side-shop')) document.querySelector('#products').scrollIntoView({ behavior: 'smooth' });
  }
  const slideCategory = event.target.closest('[data-slide-category]');
  if (slideCategory) {
    activeCategory = slideCategory.dataset.slideCategory;
    activeWishlist = false;
    document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === activeCategory));
    renderProducts();
    document.querySelector('#products').scrollIntoView({ behavior: 'smooth' });
  }
  if (event.target.closest('#resetFilters')) {
    activeCategory = 'All'; searchQuery = '';
    activeWishlist = false;
    document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === 'All'));
    document.querySelector('#searchInput').value = '';
    renderProducts();
  }
});

document.querySelector('#openCart').addEventListener('click', () => setDrawer(true));
document.querySelector('#closeCart').addEventListener('click', () => setDrawer(false));
cartOverlay.addEventListener('click', () => setDrawer(false));
document.querySelector('#continueShopping').addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape') setDrawer(false); });

const searchRow = document.querySelector('#searchRow');
searchRow.addEventListener('submit', event => { event.preventDefault(); document.querySelector('#products').scrollIntoView({ behavior: 'smooth' }); });
searchInput.addEventListener('input', event => { searchQuery = event.target.value.trim(); activeWishlist = false; renderProducts(); renderSearchSuggestions(event.target.value); });
searchInput.addEventListener('focus', () => renderSearchSuggestions(searchInput.value));
searchInput.addEventListener('keydown', event => {
  if (event.key === 'Escape') { searchSuggestions.hidden = true; searchInput.setAttribute('aria-expanded', 'false'); }
  if (event.key === 'ArrowDown' && !searchSuggestions.hidden) { event.preventDefault(); searchSuggestions.querySelector('.search-suggestion')?.focus(); }
});
document.querySelector('#clearSearch').addEventListener('click', () => {
  searchInput.value = ''; searchQuery = ''; renderProducts(); searchSuggestions.hidden = true; searchInput.setAttribute('aria-expanded', 'false'); searchInput.focus();
});
document.querySelector('#viewAll').addEventListener('click', () => {
  activeCategory = 'All'; searchQuery = ''; activeWishlist = false;
  document.querySelector('#searchInput').value = '';
  document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === 'All'));
  renderProducts();
});

document.querySelector('#sortProducts').addEventListener('change', renderProducts);
document.querySelector('#savedButton').addEventListener('click', () => {
  activeWishlist = !activeWishlist;
  if (activeWishlist) activeCategory = 'All';
  document.querySelectorAll('.filter-chip, .category-button').forEach(button => button.classList.toggle('active', button.dataset.category === activeCategory));
  renderProducts();
  document.querySelector('#products').scrollIntoView({ behavior: 'smooth' });
});

const mobileMenu = document.querySelector('#mobileMenu');
const mainNav = document.querySelector('#mainNav');
mobileMenu.addEventListener('click', () => {
  const open = mainNav.classList.toggle('mobile-open');
  mobileMenu.setAttribute('aria-expanded', String(open));
  mobileMenu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
mainNav.addEventListener('click', event => {
  if (event.target.closest('a')) { mainNav.classList.remove('mobile-open'); mobileMenu.setAttribute('aria-expanded', 'false'); }
});

let currentSlide = 0;
let promoTimer;
function showPromoSlide(index) {
  const slides = [...document.querySelectorAll('[data-slide-panel]')];
  const dots = [...document.querySelectorAll('.slide-dot')];
  currentSlide = (index + slides.length) % slides.length;
  slides.forEach((slide, i) => {
    slide.classList.toggle('is-current', i === currentSlide);
    slide.setAttribute('aria-hidden', String(i !== currentSlide));
  });
  dots.forEach((dot, i) => dot.classList.toggle('active', i === currentSlide));
}
function restartPromoRotation() {
  clearInterval(promoTimer);
  promoTimer = setInterval(() => showPromoSlide(currentSlide + 1), 5200);
}
document.querySelector('#prevSlide').addEventListener('click', () => { showPromoSlide(currentSlide - 1); restartPromoRotation(); });
document.querySelector('#nextSlide').addEventListener('click', () => { showPromoSlide(currentSlide + 1); restartPromoRotation(); });
document.querySelectorAll('.slide-dot').forEach(dot => dot.addEventListener('click', () => { showPromoSlide(Number(dot.dataset.slide)); restartPromoRotation(); }));
restartPromoRotation();
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(promoTimer); else restartPromoRotation(); });

document.querySelector('#newsletterForm').addEventListener('submit', async event => {
  event.preventDefault();
  const email = document.querySelector('#emailInput');
  if (!email.reportValidity()) return;
  const message = document.querySelector('#newsletterMessage');
  message.textContent = 'Saving your signup...';
  try {
    const response = await fetch(`${API_BASE_URL}/api/newsletter`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not save your signup.');
    message.textContent = 'You are on the list. Good things coming your way!';
    email.value = '';
  } catch (error) {
    message.textContent = error.message || 'Could not connect. Please try again.';
  }
});

document.querySelector('#checkoutButton').addEventListener('click', openCheckout);

renderProducts();
renderCart();
loadLiveProducts();

const checkoutOverlay = document.querySelector('#checkoutOverlay');
const orderForm = document.querySelector('#orderForm');
const orderMessage = document.querySelector('#orderMessage');
let currentUser = null;
let checkoutPendingAuth = false;
let sessionRestorePromise = Promise.resolve();
const myOrdersOverlay = document.querySelector('#myOrdersOverlay');
const myOrdersList = document.querySelector('#myOrdersList');
const ordersMessage = document.querySelector('#ordersMessage');
let userOrders = [];

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function renderMyOrders() {
  if (!userOrders.length) {
    myOrdersList.innerHTML = '<div class="orders-empty">No orders yet. Find a little something you love, and it will show up here.</div>';
    return;
  }
  myOrdersList.innerHTML = userOrders.map(order => {
    const status = escapeHtml(order.status || 'received');
    const date = new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
    const items = order.items.map(item => '<div>' + escapeHtml(item.name) + ' x ' + Number(item.quantity) + ' <span>— ' + money(Number(item.unitPrice) * Number(item.quantity)) + '</span></div>').join('');
    const address = order.customer ? [order.customer.address, order.customer.city, order.customer.postalCode].filter(Boolean).map(escapeHtml).join(', ') : '';
    const actions = '<button data-order-reorder="' + escapeHtml(order.id) + '">Order again</button>' + (order.status === 'received' ? '<button data-order-cancel="' + escapeHtml(order.id) + '">Cancel order</button>' : '');
    return '<article class="order-card"><div class="order-card-top"><div><div class="order-card-id">Order ' + escapeHtml(order.id) + '</div><div class="order-card-date">' + escapeHtml(date) + '</div></div><span class="order-status status-' + status + '">' + status + '</span></div><div class="order-lines">' + items + '</div><div class="order-card-meta"><span>Cash on delivery</span><span class="order-card-total">' + money(Number(order.total)) + '</span></div><div class="order-delivery">Delivery to: ' + address + '</div><div class="order-card-actions">' + actions + '</div></article>';
  }).join('');
}

async function openMyOrders() {
  const token = localStorage.getItem(authStorageKey);
  if (!token) { openAuth('login'); return; }
  myOrdersOverlay.hidden = false;
  document.body.classList.add('no-scroll');
  ordersMessage.textContent = 'Finding your orders...';
  myOrdersList.innerHTML = '';
  try {
    const response = await fetch(API_BASE_URL + '/api/orders/mine', { headers: { Authorization: 'Bearer ' + token } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load your orders.');
    userOrders = result.orders;
    renderMyOrders();
    ordersMessage.textContent = '';
  } catch (error) {
    ordersMessage.textContent = error.message || 'Could not connect. Please try again.';
  }
}

function closeMyOrders() {
  myOrdersOverlay.hidden = true;
  document.body.classList.remove('no-scroll');
}

function renderCheckoutSummary() {
  const entries = Object.entries(cart).filter(([, quantity]) => quantity > 0);
  const total = entries.reduce((sum, [id, quantity]) => sum + products.find(product => product.id === id).price * quantity, 0);
  document.querySelector('#checkoutSummary').innerHTML = entries.map(([id, quantity]) => {
    const product = products.find(entry => entry.id === id);
    return '<div class="checkout-summary-line"><span>' + product.name + ' x ' + quantity + '</span><strong>' + money(product.price * quantity) + '</strong></div>';
  }).join('') + '<div class="checkout-summary-total"><span>Order total</span><strong>' + money(total) + '</strong></div>';
}

async function openCheckout() {
  if (!Object.keys(cart).length) return;
  await sessionRestorePromise;
  if (!currentUser) {
    checkoutPendingAuth = true;
    setDrawer(false);
    openAuth('login');
    showToast('Log in or create an account to place and track your order.');
    return;
  }
  renderCheckoutSummary();
  if (currentUser) {
    if (!document.querySelector('#orderName').value) document.querySelector('#orderName').value = currentUser.name;
    if (!document.querySelector('#orderEmail').value) document.querySelector('#orderEmail').value = currentUser.email;
  }
  orderMessage.textContent = '';
  setDrawer(false);
  checkoutOverlay.hidden = false;
  document.body.classList.add('no-scroll');
  document.querySelector('#orderName').focus();
}

function closeCheckout() {
  checkoutOverlay.hidden = true;
  document.body.classList.remove('no-scroll');
}

document.querySelector('#checkoutClose').addEventListener('click', closeCheckout);
checkoutOverlay.addEventListener('click', event => { if (event.target === checkoutOverlay) closeCheckout(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !checkoutOverlay.hidden) closeCheckout(); });

orderForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!orderForm.reportValidity()) return;
  const button = document.querySelector('#placeOrderButton');
  button.disabled = true;
  orderMessage.textContent = 'Saving your order...';
  try {
    const customer = {
      name: document.querySelector('#orderName').value.trim(),
      email: document.querySelector('#orderEmail').value.trim(),
      phone: document.querySelector('#orderPhone').value.trim(),
      address: document.querySelector('#orderAddress').value.trim(),
      city: document.querySelector('#orderCity').value.trim(),
      postalCode: document.querySelector('#orderPostal').value.trim()
    };
    const response = await fetch(API_BASE_URL + '/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem(authStorageKey) },
      body: JSON.stringify({ customer, items: Object.entries(cart).map(([id, quantity]) => ({ id, quantity })) })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not place your order.');
    cart = {};
    saveCart(); renderCart();
    orderForm.reset();
    closeCheckout();
    showToast('Order ' + result.order.id + ' received! Total ' + money(result.order.total) + '.');
  } catch (error) {
    orderMessage.textContent = error.message || 'Could not connect. Please try again.';
  } finally {
    button.disabled = false;
  }
});

const authOverlay = document.querySelector('#authOverlay');
const authForm = document.querySelector('#authForm');
const authMessage = document.querySelector('#authMessage');
const authNameInput = document.querySelector('#authName');
const authNameLabel = document.querySelector('#nameLabel');
const authPassword = document.querySelector('#authPassword');
let authMode = 'login';

function updateAccountControls(user) {
  currentUser = user || null;
  const signedIn = Boolean(user);
  document.querySelector('#accountActions').hidden = signedIn;
  document.querySelector('#signedInActions').hidden = !signedIn;
  if (signedIn) document.querySelector('#accountName').textContent = user.name.split(' ')[0];
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === 'signup';
  document.querySelector('#authTitle').textContent = signup ? 'Come on in, good things await.' : 'A little good starts here.';
  document.querySelector('#authIntro').textContent = signup ? 'Create an account for your MiniMart finds.' : 'Log in to pick up where you left off.';
  document.querySelector('#authSubmit').innerHTML = signup ? 'Create my account <span>↗</span>' : 'Log in <span>↗</span>';
  authNameInput.hidden = !signup;
  authNameLabel.hidden = !signup;
  authNameInput.required = signup;
  authPassword.autocomplete = signup ? 'new-password' : 'current-password';
  authPassword.placeholder = signup ? 'Choose at least 8 characters' : 'Your password';
  document.querySelectorAll('.auth-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.authMode === mode));
  authMessage.textContent = '';
}

function openAuth(mode) {
  setAuthMode(mode);
  authOverlay.hidden = false;
  document.body.classList.add('no-scroll');
  setTimeout(() => (mode === 'signup' ? authNameInput : document.querySelector('#authEmail')).focus(), 0);
}

function closeAuth() {
  authOverlay.hidden = true;
  document.body.classList.remove('no-scroll');
  authForm.reset();
}

document.querySelector('#loginOpen').addEventListener('click', () => openAuth('login'));
document.querySelector('#signupOpen').addEventListener('click', () => openAuth('signup'));
document.querySelector('#authClose').addEventListener('click', closeAuth);
authOverlay.addEventListener('click', event => { if (event.target === authOverlay) closeAuth(); });
document.querySelectorAll('.auth-tab').forEach(tab => tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode)));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !authOverlay.hidden) closeAuth(); });

authForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitButton = document.querySelector('#authSubmit');
  submitButton.disabled = true;
  authMessage.textContent = authMode === 'signup' ? 'Creating your account...' : 'Logging you in...';
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/${authMode}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: authNameInput.value.trim(), email: document.querySelector('#authEmail').value, password: authPassword.value })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not sign in. Please try again.');
    localStorage.setItem(authStorageKey, result.token);
    updateAccountControls(result.user);
    const continueToCheckout = checkoutPendingAuth;
    checkoutPendingAuth = false;
    closeAuth();
    showToast(`Welcome${authMode === 'signup' ? ' to MiniMart' : ' back'}, ${result.user.name.split(' ')[0]}!`);
    if (continueToCheckout && Object.keys(cart).length) openCheckout();
  } catch (error) {
    authMessage.textContent = error.message || 'Could not connect to the account service.';
  } finally {
    submitButton.disabled = false;
  }
});

document.querySelector('#logoutButton').addEventListener('click', () => {
  localStorage.removeItem(authStorageKey);
  updateAccountControls(null);
  showToast('You have logged out. See you again soon!');
});

document.querySelector('#authClose').addEventListener('click', () => { checkoutPendingAuth = false; });
authOverlay.addEventListener('click', event => { if (event.target === authOverlay) checkoutPendingAuth = false; });

document.querySelector('#myOrdersButton').addEventListener('click', openMyOrders);
document.querySelector('#myOrdersClose').addEventListener('click', closeMyOrders);
document.querySelector('#myOrdersDone').addEventListener('click', closeMyOrders);
myOrdersOverlay.addEventListener('click', event => { if (event.target === myOrdersOverlay) closeMyOrders(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !myOrdersOverlay.hidden) closeMyOrders(); });

myOrdersList.addEventListener('click', async event => {
  const reorderButton = event.target.closest('[data-order-reorder]');
  if (reorderButton) {
    const order = userOrders.find(entry => entry.id === reorderButton.dataset.orderReorder);
    if (!order) return;
    for (const item of order.items) {
      if (products.some(product => product.id === item.id)) cart[item.id] = (cart[item.id] || 0) + item.quantity;
    }
    saveCart(); renderCart(); closeMyOrders(); setDrawer(true);
    showToast('Those good finds are back in your bag.');
    return;
  }
  const cancelButton = event.target.closest('[data-order-cancel]');
  if (!cancelButton) return;
  const orderId = cancelButton.dataset.orderCancel;
  if (!window.confirm('Cancel order ' + orderId + '?')) return;
  cancelButton.disabled = true;
  ordersMessage.textContent = 'Cancelling your order...';
  try {
    const response = await fetch(API_BASE_URL + '/api/orders/' + encodeURIComponent(orderId) + '/cancel', {
      method: 'POST', headers: { Authorization: 'Bearer ' + localStorage.getItem(authStorageKey) }
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not cancel this order.');
    userOrders = userOrders.map(order => order.id === orderId ? result.order : order);
    renderMyOrders();
    ordersMessage.textContent = 'Order cancelled.';
  } catch (error) {
    ordersMessage.textContent = error.message || 'Could not connect. Please try again.';
    cancelButton.disabled = false;
  }
});

async function restoreAccountSession() {
  const token = localStorage.getItem(authStorageKey);
  if (!token) return;
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('Session expired');
    const result = await response.json();
    updateAccountControls(result.user);
  } catch {
    localStorage.removeItem(authStorageKey);
    updateAccountControls(null);
  }
}

sessionRestorePromise = restoreAccountSession();

const priceCompareOverlay = document.querySelector('#priceCompareOverlay');

function openPriceCompare(productId) {
  const product = products.find(entry => entry.id === productId);
  if (!product) return;
  const searchTerm = product.searchTerm || product.name;
  const query = encodeURIComponent(searchTerm);
  document.querySelector('#priceCompareTitle').textContent = product.name;
  document.querySelector('#priceCompareIntro').textContent = 'Search current listings for ' + searchTerm + '.';
  document.querySelector('#ourProductPrice').textContent = money(product.price);
  const retailers = [
    { name: 'Amazon India', detail: 'Search Amazon listings', url: 'https://www.amazon.in/s?k=' + query, mark: 'a', tone: 'amazon' },
    { name: 'Flipkart', detail: 'Search Flipkart listings', url: 'https://www.flipkart.com/search?q=' + query, mark: 'f', tone: 'flipkart' },
    { name: 'Meesho', detail: 'Search Meesho listings', url: 'https://www.meesho.com/search?q=' + query, mark: 'm', tone: 'meesho' }
  ];
  document.querySelector('#marketplaceList').innerHTML = retailers.map(retailer =>
    '<a class="marketplace-row" href="' + retailer.url + '" target="_blank" rel="noopener noreferrer"><span class="marketplace-mark mark-' + retailer.tone + '">' + retailer.mark + '</span><span class="marketplace-copy"><strong>' + retailer.name + '</strong><small>' + retailer.detail + '</small></span><span class="marketplace-action">View prices <span aria-hidden="true">&rarr;</span></span></a>'
  ).join('');
  priceCompareOverlay.hidden = false;
  document.body.classList.add('no-scroll');
  document.querySelector('#priceCompareClose').focus();
}

function closePriceCompare() {
  priceCompareOverlay.hidden = true;
  document.body.classList.remove('no-scroll');
}

document.querySelector('#priceCompareClose').addEventListener('click', closePriceCompare);
priceCompareOverlay.addEventListener('click', event => { if (event.target === priceCompareOverlay) closePriceCompare(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !priceCompareOverlay.hidden) closePriceCompare(); });
