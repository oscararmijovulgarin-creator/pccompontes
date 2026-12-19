/* =========================================================
   PC COMPONENTS — MOTOR DE ANIMACIONES (JavaScript puro, sin librerías)
   Qué hace:
     1. Transición entre páginas (cortinas que salen y entran)
     2. Entrada de cada página (títulos por líneas / letras, foto por franjas, contadores)
     3. Revelado al hacer scroll (escalonado) + títulos palabra por palabra
     4. Scroll suave con la rueda del mouse
     5. Parallax, marquesina ligada al scroll, inclinación de la foto, botones magnéticos
   Todo es opcional: si algo falla la página sigue visible (ver css/motion.css).
   ========================================================= */
(() => {
  const root = document.documentElement;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mod = (n, m) => ((n % m) + m) % m;

  /* ---------- curva cubic-bezier para las franjas ---------- */
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = (t) => ((ax * t + bx) * t + cx) * t;
    const Y = (t) => ((ay * t + by) * t + cy) * t;
    const dX = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      let t = x;
      for (let i = 0; i < 6; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-4) break; const d = dX(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
      return Y(clamp(t, 0, 1));
    };
  }
  const EASE_STRIP = bezier(0.3, 0, 0.2, 1);

  /* ---------- revelado por franjas (la imagen aparece en bandas horizontales) ---------- */
  function maskOf(el, a, P) {
    const g = `repeating-linear-gradient(180deg,#000 0 ${a}px,transparent ${a}px ${P}px)`;
    el.style.webkitMaskImage = el.style.maskImage = g;
  }
  function clearMask(el) {
    el.style.webkitMaskImage = el.style.maskImage = "";
    el.style.webkitMaskPosition = el.style.maskPosition = "";
    el.style.maskSize = el.style.webkitMaskSize = "";
  }
  function stripPrepare(el) {
    if (RM) return;
    const P = Math.max(26, Math.round((el.offsetHeight || 400) / 9));
    el.__P = P;
    maskOf(el, 0, P);
  }
  function stripRun(el, dur = 700, delay = 0) {
    if (RM || el.__P == null) { clearMask(el); return; }
    const P = el.__P, t0 = performance.now() + delay;
    (function f(now) {
      const k = clamp((now - t0) / dur, 0, 1);
      if (now < t0) return requestAnimationFrame(f);
      const a = Math.max(0.6, EASE_STRIP(k) * P);
      maskOf(el, a, P);
      if (k < 1) requestAnimationFrame(f); else clearMask(el);
    })(performance.now());
  }

  /* ---------- 1) Preparar textos ---------- */
  // Título del inicio: cada línea sube desde una máscara
  const h1 = $(".hero h1");
  if (h1 && !RM) {
    let line = 0;
    [...h1.childNodes].forEach((n) => {
      if (n.nodeType === 3 && !n.textContent.trim()) return;
      const wrap = document.createElement("span");
      wrap.className = "ln";
      n.replaceWith(wrap);
      if (n.nodeType === 3) {
        const inner = document.createElement("span");
        inner.className = "ln-i"; inner.textContent = n.textContent;
        inner.style.setProperty("--l", line);
        wrap.appendChild(inner);
      } else {            // línea con degradado (se anima el propio elemento para no romper el degradado)
        n.classList.add("ln-i", "g"); n.style.setProperty("--l", line);
        wrap.appendChild(n);
      }
      line++;
    });
  }
  // Títulos de páginas internas: letra por letra
  $$(".page-title").forEach((el) => {
    if (RM) return;
    const text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.textContent = "";
    let i = 0;
    text.split(/(\s+)/).forEach((tok) => {
      if (/^\s+$/.test(tok)) { el.appendChild(document.createTextNode(" ")); return; }
      const w = document.createElement("span"); w.className = "wd"; w.setAttribute("aria-hidden", "true");
      [...tok].forEach((c) => { const s = document.createElement("span"); s.className = "ch"; s.style.setProperty("--i", i++); s.textContent = c; w.appendChild(s); });
      el.appendChild(w);
    });
  });
  // Títulos de sección: palabra por palabra al entrar en pantalla
  const splitTargets = $$(".section-head h2, .sum-block h2, .promo-band h3, .quote-bar h2, .section .container > .reveal > h2, .container > h2");
  splitTargets.forEach((el) => {
    if (RM || el.children.length || el.classList.contains("page-title")) return;
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", words.join(" "));
    el.textContent = "";
    words.forEach((w, i) => {
      const s = document.createElement("span"); s.className = "w"; s.style.setProperty("--i", i); s.setAttribute("aria-hidden", "true"); s.textContent = w;
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
  });
  // Elementos sueltos que también aparecen con el scroll
  $$(".form > *:not(.notice), .info-list > div, .mini-services > a, .filters .filter-btn, .logo-slot, .footer-grid > div, .copyright, .small-note").forEach((el) => el.classList.add("reveal"));

  // Contadores de la portada
  const counters = $$(".hero-stats b").filter((b) => /^\d+$/.test(b.textContent.trim()));
  counters.forEach((b) => { b.dataset.to = b.textContent.trim(); if (!RM) b.textContent = "0"; });

  // Franjas: foto del autor y imágenes grandes
  const heroPhoto = $(".hero .me-frame");
  const stripTargets = $$(".about-grid .me-frame, .sum-media");
  if (heroPhoto) stripPrepare(heroPhoto);
  stripTargets.forEach(stripPrepare);

  /* ---------- 2) Revelado con scroll (reemplaza a observeReveal de script.js) ---------- */
  let revealIO, headIO;
  window.observeReveal = function () {
    const items = $$(".reveal:not(.in):not([data-obs])");
    if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("in")); return; }
    revealIO ||= new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
      vis.forEach((e, i) => {
        const el = e.target;
        el.style.setProperty("--d", Math.min(i * 0.09, 0.45) + "s");
        el.classList.add("in");
        revealIO.unobserve(el);
        setTimeout(() => { el.classList.add("done"); el.style.removeProperty("--d"); }, 1500 + i * 90);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach((el) => { el.setAttribute("data-obs", ""); revealIO.observe(el); });
  };
  headIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); headIO.unobserve(e.target); }
  }), { threshold: 0.4 });
  splitTargets.forEach((el) => el.querySelector(".w") && headIO.observe(el));
  const stripIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { stripRun(e.target, 750, 120); stripIO.unobserve(e.target); }
  }), { threshold: 0.3 });
  stripTargets.forEach((el) => stripIO.observe(el));
  observeReveal();

  /* ---------- 3) Transición entre páginas ---------- */
  const pt = $(".pt");
  const N = innerWidth < 760 ? 5 : 9;
  const STAGGER = 55, DUR = 620;
  function buildStrips(up) {
    pt.innerHTML = "";
    const arr = [];
    for (let i = 0; i < N; i++) { const s = document.createElement("div"); s.className = "pt-s" + (up ? " up" : ""); pt.appendChild(s); arr.push(s); }
    return arr;
  }
  const NAMES = { "index.html": "Inicio", "nosotros.html": "Nosotros", "productos.html": "Productos", "servicios.html": "Servicios", "promociones.html": "Promociones", "contacto.html": "Contacto" };
  let leaving = false;
  function leave(url, label) {
    if (leaving) return; leaving = true;
    try { sessionStorage.setItem("pc_pt", "1"); } catch (e) {}
    const strips = buildStrips(false);
    let mark = $(".pt-mark");
    if (!mark) { mark = document.createElement("div"); mark.className = "pt-mark"; document.body.appendChild(mark); }
    mark.innerHTML = `PC <i>${label || "COMPONENTS"}</i>`;
    strips.forEach((s, i) => s.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: DUR, delay: i * STAGGER, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" }));
    mark.animate([{ opacity: 0, transform: "translate(-50%,-30%)" }, { opacity: 1, transform: "translate(-50%,-50%)" }], { duration: 450, delay: 380, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" });
    setTimeout(() => { location.href = url; }, DUR + N * STAGGER + 120);
    setTimeout(() => { leaving = false; }, 3500);   // por si el navegador cancela la navegación
  }
  function reveal(cb) {
    const strips = buildStrips(true);
    strips.forEach((s) => (s.style.transform = "scaleY(1)"));
    root.classList.remove("pt-cover");
    pt.style.background = "";
    requestAnimationFrame(() => {
      cb && setTimeout(cb, 220);
      strips.forEach((s, i) => s.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(0)" }], { duration: DUR, delay: i * STAGGER * 0.8, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" }));
      setTimeout(() => { pt.innerHTML = ""; }, DUR + N * STAGGER + 200);
    });
  }
  if (!RM) {
    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      if (a.protocol !== location.protocol || a.host !== location.host) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const same = a.pathname === location.pathname;
      if (same && !a.hash) { e.preventDefault(); scrollToY(0); return; }
      if (same) return;                                  // ancla en la misma página: scroll nativo
      e.preventDefault();
      leave(a.href, NAMES[a.pathname.split("/").pop()]);
    });
    addEventListener("pageshow", (e) => { if (e.persisted) { leaving = false; pt.innerHTML = ""; root.classList.remove("pt-cover"); } });
  }

  /* ---------- 4) Inicio de la página ---------- */
  function intro() {
    root.classList.add("go");
    if (heroPhoto) stripRun(heroPhoto, 800, 500);
    counters.forEach((b, i) => {
      const to = +b.dataset.to, t0 = performance.now() + 1300 + i * 120, D = 1100;
      (function f(now) {
        if (now < t0) return requestAnimationFrame(f);
        const k = clamp((now - t0) / D, 0, 1);
        b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(f);
      })(performance.now());
    });
  }
  const covered = root.classList.contains("pt-cover");
  const fontsReady = (document.fonts && document.fonts.ready) || Promise.resolve();
  const imgReady = heroPhoto ? new Promise((res) => { const im = $("img", heroPhoto); if (!im || im.complete) return res(); im.addEventListener("load", res, { once: true }); im.addEventListener("error", res, { once: true }); setTimeout(res, 1500); }) : Promise.resolve();
  Promise.race([Promise.all([fontsReady, imgReady]), new Promise((r) => setTimeout(r, 1800))]).then(() => {
    if (RM) { root.classList.add("go"); root.classList.remove("pt-cover"); return; }
    if (covered) reveal(intro); else intro();
  });
  if (RM) root.classList.add("go");

  /* ---------- 5) Scroll suave con la rueda ---------- */
  let target = scrollY, current = scrollY, raf = 0, lastT = 0;
  const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
  function scrollToY(y) { target = clamp(y, 0, maxScroll()); if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(64, now - lastT); lastT = now;
    current += (target - current) * (1 - Math.pow(0.9, dt / 16.67));
    if (Math.abs(target - current) < 0.5) { current = target; raf = 0; scrollTo({ top: current, behavior: "instant" }); return; }
    scrollTo({ top: current, behavior: "instant" });
    raf = requestAnimationFrame(tick);
  }
  if (!RM && FINE) {
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest && e.target.closest("textarea, select, [data-native-scroll]")) return;
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 40; else if (e.deltaMode === 2) dy *= innerHeight;
      if (!raf) current = target = scrollY;
      target = clamp(target + dy, 0, maxScroll());
      if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
    }, { passive: false });
    addEventListener("scroll", () => { if (!raf) current = target = scrollY; }, { passive: true });
  }

  /* ---------- 6) Efectos ligados al scroll y al puntero (un solo bucle) ---------- */
  const nav = $(".navbar");
  const hero = $(".hero");
  const heroGrid = $(".hero-grid");
  const heroSlash = $(".hero .slashes");
  const pageHero = $(".page-hero");
  const pageHeroSlash = $(".page-hero .slashes");
  const pageHeroBox = $(".page-hero .container");
  const marquee = $(".marquee-track");
  const cyl = $(".cyl"), cylTrack = $(".cyl-track");
  const parallaxImgs = $$(".sum-media");
  let off = 0, lastY = scrollY, lastNow = performance.now(), mw = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(64, now - lastNow); lastNow = now;
    const y = scrollY, dy = y - lastY; lastY = y;

    if (nav) nav.classList.toggle("scrolled", y > 30);

    if (!RM) {
      if (hero && heroGrid && y < hero.offsetHeight + 100) {
        const p = clamp(y / hero.offsetHeight, 0, 1);
        heroGrid.style.transform = `translate3d(0,${p * 70}px,0)`;
        heroGrid.style.opacity = String(1 - p * 0.9);
        if (heroSlash) heroSlash.style.transform = `translate3d(0,${p * 140}px,0)`;
      }
      if (pageHero && y < pageHero.offsetHeight + 100) {
        const p = clamp(y / pageHero.offsetHeight, 0, 1);
        if (pageHeroSlash) pageHeroSlash.style.transform = `translate3d(0,${p * 110}px,0)`;
        if (pageHeroBox) { pageHeroBox.style.transform = `translate3d(0,${p * 36}px,0)`; pageHeroBox.style.opacity = String(1 - p * 0.85); }
      }
      if (marquee) {
        mw = marquee.scrollWidth / 2;
        off += dt * 0.045 + dy * 0.55;                // se mueve solo y acelera / invierte con el scroll
        marquee.style.transform = `translate3d(${-mod(off, mw)}px,0,0)`;
      }
      parallaxImgs.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        el.style.setProperty("--py", ((r.top + r.height / 2 - innerHeight / 2) / innerHeight * -26).toFixed(1) + "px");
      });
    }
    if (cyl && cylTrack) {
      const r = cylTrack.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
      cyl.style.setProperty("--cyl-p", p.toFixed(4));
    }
  }
  requestAnimationFrame(loop);

  /* brillo de las tarjetas que sigue al cursor */
  if (FINE) {
    document.addEventListener("pointermove", (e) => {
      const c = e.target.closest && e.target.closest(".card, .feature");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--gx", e.clientX - r.left + "px");
      c.style.setProperty("--gy", e.clientY - r.top + "px");
    }, { passive: true });

    /* foto del autor: inclinación 3D suave */
    $$(".hero .me, .about-grid .me").forEach((me) => {
      const zone = me.closest("section") || me;
      zone.addEventListener("pointermove", (e) => {
        const r = me.getBoundingClientRect();
        const nx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1);
        const ny = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1);
        me.style.setProperty("--ry", (nx * 5).toFixed(2) + "deg");
        me.style.setProperty("--rx", (-ny * 4).toFixed(2) + "deg");
      }, { passive: true });
      zone.addEventListener("pointerleave", () => { me.style.setProperty("--ry", "0deg"); me.style.setProperty("--rx", "0deg"); });
    });

    /* botones grandes con efecto magnético */
    $$(".hero .actions .btn, .promo-band .btn, .quote-bar .btn").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty("--mx", ((e.clientX - (r.left + r.width / 2)) * 0.22).toFixed(1) + "px");
        b.style.setProperty("--my", ((e.clientY - (r.top + r.height / 2)) * 0.3).toFixed(1) + "px");
      });
      b.addEventListener("pointerleave", () => { b.style.setProperty("--mx", "0px"); b.style.setProperty("--my", "0px"); });
    });
  }

  /* menú móvil: icono y accesibilidad */
  const menu = $(".menu-btn"), links = $(".navlinks");
  if (menu && links) {
    menu.setAttribute("aria-expanded", "false");
    const sync = () => {
      const open = links.classList.contains("open");
      menu.setAttribute("aria-expanded", String(open));
      menu.textContent = open ? "✕ Cerrar" : "☰ Menú";
    };
    menu.addEventListener("click", () => setTimeout(sync, 0));   // script.js alterna la clase "open"; leemos el resultado después
    links.addEventListener("click", (e) => { if (e.target.closest("a")) { links.classList.remove("open"); sync(); } });
  }
})();
