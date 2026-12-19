/*
 * Botones con shader — usa la librería Paper Shaders (Apache-2.0): https://github.com/paper-design/shaders
 * Se usa el shader "Mesh Gradient" con los colores originales del sitio (rojo y naranja).
 *  - En reposo: imagen estática del shader (no gasta GPU).
 *  - Al pasar el mouse / enfocar / tocar un botón: el shader se anima en vivo.
 */
import { ShaderMount, meshGradientFragmentShader, getShaderColorFromString, ShaderFitOptions, defaultObjectSizing } from '@paper-design/shaders';

const COLORS = ['#ed2b3a', '#ff6a2b', '#c41524', '#ff8a3d'];   // <- colores de los botones (rojo / naranja originales)
const SELECTOR = '.btn, .filter-btn';

function uniforms() {
  return {
    u_colors: COLORS.map(getShaderColorFromString),
    u_colorsCount: COLORS.length,
    u_distortion: 0.85,
    u_swirl: 0.35,
    u_grainMixer: 0,
    u_grainOverlay: 0,
    u_fit: ShaderFitOptions.cover,
    u_rotation: 0,
    u_scale: 1.1,
    u_offsetX: 0,
    u_offsetY: 0,
    u_originX: 0.5,
    u_originY: 0.5,
    u_worldWidth: 0,
    u_worldHeight: 0,
  };
}

/* ---- Imagen estática (se genera una sola vez y la usan todos los botones) ---- */
function makeStill() {
  return new Promise((resolve) => {
    try {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-9999px;top:0;width:420px;height:140px;pointer-events:none';
      document.body.appendChild(host);
      const m = new ShaderMount(host, meshGradientFragmentShader, uniforms(), { preserveDrawingBuffer: true }, 0, 4200, 1, 420 * 140);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        let url = null;
        try { url = m.canvasElement.toDataURL('image/jpeg', 0.92); } catch (e) {}
        m.dispose(); host.remove();
        resolve(url);
      }));
    } catch (e) { resolve(null); }
  });
}

/* ---- Botones ---- */
function decorate(btn) {
  if (btn.__fx) return;
  const fx = document.createElement('span');
  fx.className = 'btn-fx';
  fx.setAttribute('aria-hidden', 'true');
  btn.prepend(fx);
  btn.__fx = fx;
}

let live = null;   // un solo shader animado a la vez
function start(btn) {
  const fx = btn.__fx;
  if (!fx || btn.classList.contains('shader-off')) return;
  if (btn.classList.contains('filter-btn') && !btn.classList.contains('active')) return;
  if (live && live.btn === btn) return;
  stop();
  try {
    const mount = new ShaderMount(fx, meshGradientFragmentShader, uniforms(), {}, 1.4, Math.random() * 8000, 1.5, 600 * 200);
    live = { btn, mount };
    fx.classList.add('live');
  } catch (e) { btn.classList.add('shader-off'); }
}
function stop() {
  if (!live) return;
  live.btn.__fx.classList.remove('live');
  const { mount, btn } = live;
  live = null;
  setTimeout(() => { if (!live || live.btn !== btn) mount.dispose(); }, 250);
}

function init() {
  const scan = (root) => root.querySelectorAll && root.querySelectorAll(SELECTOR).forEach(decorate);
  scan(document);
  new MutationObserver((list) => list.forEach((r) => r.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches && n.matches(SELECTOR)) decorate(n);
    scan(n);
  }))).observe(document.body, { childList: true, subtree: true });

  const target = (e) => e.target.closest && e.target.closest(SELECTOR);
  document.addEventListener('pointerover', (e) => { const b = target(e); if (b) start(b); });
  document.addEventListener('pointerout', (e) => { const b = target(e); if (b && !b.contains(e.relatedTarget)) stop(); });
  document.addEventListener('focusin', (e) => { const b = target(e); if (b) start(b); });
  document.addEventListener('focusout', stop);
  document.addEventListener('pointerdown', (e) => { const b = target(e); if (b) start(b); });

  makeStill().then((url) => {
    if (url) document.documentElement.style.setProperty('--btn-fx', 'url(' + url + ')');
    else document.documentElement.classList.add('no-shader');
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
