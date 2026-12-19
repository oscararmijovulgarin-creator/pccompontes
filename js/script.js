/* =========================================================
   PC COMPONENTS — JavaScript
   ========================================================= */

/* ---------- PRODUCTOS ----------
   Para cada producto, guarda tu foto en  img/productos/  con el nombre indicado en "image"
   (sin la extensión: acepta .jpg, .png, .webp o .jpeg).
   Ejemplo: image: "productos/ryzen-5-5600"  ->  img/productos/ryzen-5-5600.jpg
*/
const products = [
  { id: 1,  name: "AMD Ryzen 5 5600",        brand: "AMD",       category: "Procesador",      spec: "6 núcleos / 12 hilos · Socket AM4",       price: 129, image: "productos/ryzen-5-5600" },
  { id: 2,  name: "Intel Core i5-12400F",    brand: "Intel",     category: "Procesador",      spec: "6 núcleos / 12 hilos · Socket LGA1700",   price: 149, image: "productos/core-i5-12400f" },
  { id: 3,  name: "Mainboard B550M",         brand: "MSI",       category: "Mainboard",       spec: "AM4 · DDR4 · Micro-ATX",                  price: 109, image: "productos/mainboard-b550m" },
  { id: 4,  name: "Mainboard B760",          brand: "ASUS",      category: "Mainboard",       spec: "LGA1700 · DDR5 · ATX",                    price: 159, image: "productos/mainboard-b760" },
  { id: 5,  name: "Fuente 650W 80+ Bronze",  brand: "Corsair",   category: "Fuente de poder", spec: "650 W · Certificación 80+ Bronze",        price: 79,  image: "productos/fuente-650w" },
  { id: 6,  name: "Fuente 750W 80+ Gold",    brand: "EVGA",      category: "Fuente de poder", spec: "750 W · Certificación 80+ Gold",          price: 119, image: "productos/fuente-750w" },
  { id: 7,  name: "RAM Kingston 16GB DDR4",  brand: "Kingston",  category: "Memoria RAM",     spec: "16 GB · 3200 MHz · DDR4",                 price: 42,  image: "productos/ram-16gb-ddr4" },
  { id: 8,  name: "RAM Corsair 32GB DDR4",   brand: "Corsair",   category: "Memoria RAM",     spec: "32 GB (2×16) · 3600 MHz",                 price: 79,  image: "productos/ram-32gb-ddr4" },
  { id: 9,  name: "RAM Kingston 16GB DDR5",  brand: "Kingston",  category: "Memoria RAM",     spec: "16 GB · 5600 MHz · DDR5",                 price: 65,  image: "productos/ram-16gb-ddr5" },
  { id: 10, name: "RAM TeamGroup 32GB DDR5", brand: "TeamGroup", category: "Memoria RAM",     spec: "32 GB (2×16) · 6000 MHz",                 price: 119, image: "productos/ram-32gb-ddr5" }
];

const money = (n) => "$" + n.toFixed(2);

/* ---------- Imágenes con espacio reservado ----------
   La función imgFallback() está en el <head> de cada página (intenta .jpg, .png, .webp y .jpeg;
   si no encuentra ninguna, muestra el recuadro con el nombre del archivo que debes guardar). */

const CAMERA_ICON = '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.6"/><path d="m21 16-5-5L6 19"/></svg>';

function media(base, label, cls = "") {
  return `
    <div class="ph ${cls}">
      <img src="img/${base}.jpg" alt="${label}" data-base="${base}" data-i="0" loading="lazy" onerror="imgFallback(this)">
      <div class="ph-msg">${CAMERA_ICON}<b>Tu imagen aquí</b><code>img/${base}.jpg</code></div>
    </div>`;
}

/* ---------- Tarjetas de producto ---------- */
function productCard(p) {
  return `
    <article class="card reveal">
      ${media(p.image, p.name, "product-img")}
      <div class="card-body">
        <span class="tag">${p.category}</span>
        <h3>${p.name}</h3>
        <p class="spec">${p.brand} · ${p.spec}</p>
        <div class="price">${money(p.price)}</div>
        <div class="card-actions">
          <button class="btn small" onclick="requestProduct('${p.name.replace(/'/g, "\\'")}')">Cotizar</button>
          <button class="btn small outline" onclick="showProductInfo(${p.id})">Detalles</button>
        </div>
      </div>
    </article>`;
}

function renderProducts(filter = "Todos") {
  const root = document.getElementById("product-list");
  if (!root) return;
  root.innerHTML = products
    .filter((p) => filter === "Todos" || p.category === filter)
    .map(productCard)
    .join("");
  observeReveal();
}

/* Destacados del inicio: un producto de cada categoría */
function renderFeatured() {
  const root = document.getElementById("featured-list");
  if (!root) return;
  const seen = new Set();
  const picks = products.filter((p) => !seen.has(p.category) && seen.add(p.category));
  root.innerHTML = picks.map(productCard).join("");
  observeReveal();
}

function setFilter(category, button) {
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  button.classList.add("active");

  // animación: las tarjetas actuales salen y luego entran las nuevas (motion.css / motion.js)
  const root = document.getElementById("product-list");
  const cards = root ? [...root.children] : [];
  if (!cards.length || matchMedia("(prefers-reduced-motion: reduce)").matches) { renderProducts(category); return; }
  root.style.minHeight = root.offsetHeight + "px";      // evita que la página "salte" mientras se cambia
  cards.forEach((c, i) => {
    c.style.setProperty("transition-delay", i * 25 + "ms", "important");
    c.classList.add("leaving");
  });
  setTimeout(() => {
    renderProducts(category);
    setTimeout(() => (root.style.minHeight = ""), 900);
  }, 280 + cards.length * 25);
}

function showProductInfo(id) {
  const p = products.find((x) => x.id === id);
  alert(
    `${p.name}\nMarca: ${p.brand}\nCategoría: ${p.category}\nCaracterísticas: ${p.spec}\nPrecio referencial: ${money(p.price)}\n\nConsulta compatibilidad antes de comprar.`
  );
}

function requestProduct(name) {
  const field = document.getElementById("message");
  if (field) {
    field.value = `Deseo cotizar: ${name}.`;
    document.getElementById("contact-form")?.scrollIntoView({ behavior: "smooth" });
  } else {
    sessionStorage.setItem("pc_product", name);
    location.href = "contacto.html";
  }
}

/* ---------- Formulario de contacto ---------- */
function initContact() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const saved = sessionStorage.getItem("pc_product");
  if (saved) {
    const msg = document.getElementById("message");
    if (msg) msg.value = `Deseo cotizar: ${saved}.`;
    sessionStorage.removeItem("pc_product");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;

    const data = new FormData(form);
    const text = `Solicitud de PC COMPONENTS\nNombre: ${data.get("name")}\nCorreo: ${data.get("email")}\nTema: ${data.get("topic")}\nMensaje: ${data.get("message")}`;
    const notice = document.getElementById("form-notice");

    notice.textContent = "¡Solicitud registrada de manera demostrativa! En un sitio real, estos datos se enviarían al correo de la empresa.";
    notice.classList.add("show");
    form.reset();
    console.log(text);
  });
}

/* ---------- Animaciones al hacer scroll ----------
   (motion.js reemplaza esta función por una versión escalonada; esta queda como respaldo) */
let revealObserver;
function observeReveal() {
  const items = document.querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  revealObserver ||= new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); revealObserver.unobserve(e.target); }
    }),
    { threshold: 0.12 }
  );
  items.forEach((el) => revealObserver.observe(el));
}

/* ---------- Inicio ---------- */
document.addEventListener("DOMContentLoaded", () => {
  renderProducts();
  renderFeatured();
  initContact();
  observeReveal();

  const menu = document.querySelector(".menu-btn");
  const links = document.querySelector(".navlinks");
  menu?.addEventListener("click", () => links.classList.toggle("open"));

  // barra de progreso del menú
  const nav = document.querySelector(".navbar");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    nav?.style.setProperty("--progress", max > 0 ? scrollY / max : 0);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
});
