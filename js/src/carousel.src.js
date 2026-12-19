/*
 * Carrusel cilíndrico 3D controlado por scroll.
 * Adaptado (React -> JavaScript puro) del demo "Cinematic 3D Scroll Experiences with GSAP"
 * de Codrops (MIT): https://github.com/JosephASG/codrops-cinematic-scroll-animations
 *
 * Las imágenes se leen del HTML (<section class="cyl"> ... <img>), así que solo
 * tienes que cambiar los archivos de img/carrusel/ o agregar/quitar <img> en index.html.
 */
import { Renderer, Camera, Transform, Texture, Program, Mesh, Geometry } from 'ogl';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, CustomEase);
CustomEase.create('cinematicSilk', '0.45, 0.05, 0.55, 0.95');
CustomEase.create('cinematicSmooth', '0.25, 0.1, 0.25, 1');
CustomEase.create('cinematicFlow', '0.33, 0, 0.2, 1');
CustomEase.create('cinematicLinear', '0.4, 0, 0.6, 1');

/* ---------- Shaders ---------- */
const cylinderVertex = `
  attribute vec2 uv;
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const cylinderFragment = `
  precision highp float;
  uniform sampler2D tMap;
  uniform float uDarkness;
  varying vec2 vUv;
  void main() {
    vec4 tex = texture2D(tMap, vUv);
    tex.rgb *= (1.0 - uDarkness);
    gl_FragColor = tex;
  }
`;
const particleVertex = `
  attribute vec3 position;
  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const particleFragment = `
  precision highp float;
  uniform vec3 uColor;
  uniform float uOpacity;
  void main() {
    gl_FragColor = vec4(uColor, uOpacity);
  }
`;

/* ---------- Configuración ---------- */
const cylinderConfig = { radius: 2.5, height: 2, radialSegments: 64, heightSegments: 1 };
const particleConfig = { numParticles: 12, particleRadius: 3.3, segments: 20, angleSpan: 0.3 };
const IMAGE_SIZE = 1024;

/* ---------- Utilidades ---------- */
function drawImageCover(ctx, img, x, y, w, h) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (imgRatio > canvasRatio) {
    sw = img.naturalHeight * canvasRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / canvasRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.save();
  ctx.translate(x, y + h);
  ctx.scale(1, -1);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  ctx.restore();
}

function createCylinderGeometry(gl, { radius, height, radialSegments, heightSegments }) {
  const positions = [], uvs = [], indices = [];
  for (let y = 0; y <= heightSegments; y++) {
    const v = y / heightSegments;
    const yPos = (v - 0.5) * height;
    for (let x = 0; x <= radialSegments; x++) {
      const u = x / radialSegments;
      const theta = u * Math.PI * 2;
      positions.push(Math.cos(theta) * radius, yPos, Math.sin(theta) * radius);
      uvs.push(1 - u, 1 - v); // 1-u: las imágenes se leen bien vistas desde afuera
    }
  }
  for (let y = 0; y < heightSegments; y++) {
    for (let x = 0; x < radialSegments; x++) {
      const a = y * (radialSegments + 1) + x;
      const b = a + radialSegments + 1;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(positions) },
    uv: { size: 2, data: new Float32Array(uvs) },
    index: { data: new Uint16Array(indices) },
  });
}

function createParticleGeometry(gl, cfg, index, height) {
  const { numParticles, particleRadius, segments, angleSpan } = cfg;
  const pts = [];
  const startAngle = (index / numParticles) * Math.PI * 2;
  const isTop = index < numParticles / 2;
  const yPos = isTop
    ? height * 0.7 + Math.random() * height * 0.3
    : -height * 1.0 + Math.random() * height * 0.3;
  for (let j = 0; j <= segments; j++) {
    const t = j / segments;
    const a = startAngle + angleSpan * t;
    pts.push(Math.cos(a) * particleRadius, yPos, Math.sin(a) * particleRadius);
  }
  return {
    geometry: new Geometry(gl, { position: { size: 3, data: new Float32Array(pts) } }),
    userData: {
      baseAngle: startAngle,
      angleSpan,
      baseY: yPos,
      speed: 0.5 + Math.random() * 1.0,
      radius: particleRadius,
    },
  };
}

const whenLoaded = (img) =>
  new Promise((res) => {
    if (img.complete) return res(img.naturalWidth > 0);
    img.addEventListener('load', () => res(true), { once: true });
    img.addEventListener('error', () => res(false), { once: true });
  });

function dims(w) {
  const isMobile = w < 768;
  const isTablet = w >= 768 && w < 1024;
  const maxRadius = isMobile ? 1.8 : isTablet ? 2.2 : 2.5;
  return {
    isMobile,
    cylinderScale: maxRadius / cylinderConfig.radius,
    cameraZ: isMobile ? 6 : isTablet ? 7 : 8,
    fov: isMobile ? 50 : 45,
  };
}

/* ---------- Textos que aparecen con el scroll ---------- */
function setupTexts(track, texts) {
  const n = texts.length;
  texts.forEach((el, i) => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: track,
        start: `${(i / n) * 100}% top`,
        end: `${((i + 1) / n) * 100}% top`,
        scrub: 0.8,
      },
    });
    tl.fromTo(el, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.2, ease: 'cinematicSmooth' })
      .to(el, { opacity: 1, duration: 0.6, ease: 'none' })
      .to(el, { opacity: 0, y: -24, duration: 0.2, ease: 'cinematicSmooth' });
  });
}

/* ---------- Plan B: anillo 3D con CSS (funciona sin WebGL y abriendo el archivo con doble clic) ---------- */
function buildFallback(root, stage, track, imgs) {
  root.classList.add('cyl--fallback');
  const ring = document.createElement('div');
  ring.className = 'cyl-ring';
  const holder = document.createElement('div');
  holder.className = 'cyl-ring-holder';
  const n = imgs.length;
  const panelW = Math.min(window.innerWidth * 0.55, 380);
  const radius = panelW / 2 / Math.tan(Math.PI / n) + 12;
  imgs.forEach((src, i) => {
    const p = document.createElement('div');
    p.className = 'cyl-panel';
    p.style.width = panelW + 'px';
    p.style.height = panelW * 1.25 + 'px';
    p.style.marginLeft = -panelW / 2 + 'px';
    p.style.marginTop = -(panelW * 1.25) / 2 + 'px';
    p.style.transform = `rotateY(${(360 / n) * i}deg) translateZ(${radius}px)`;
    p.style.backgroundImage = `url("${src}")`;
    ring.appendChild(p);
  });
  holder.appendChild(ring);
  stage.appendChild(holder);
  gsap.set(ring, { z: -radius });
  gsap.to(ring, {
    rotationY: -360 * 1.5,
    ease: 'none',
    scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: 1 },
  });
}

/* ---------- Inicio ---------- */
async function init(root) {
  const track = root.querySelector('.cyl-track');
  const stage = root.querySelector('.cyl-stage');
  const canvas = root.querySelector('canvas');
  const imgEls = [...root.querySelectorAll('.cyl-images img')];
  const texts = [...root.querySelectorAll('.cyl-text')];

  const ok = await Promise.all(imgEls.map(whenLoaded));
  const loaded = imgEls.filter((_, i) => ok[i]);
  const urls = loaded.map((i) => i.currentSrc || i.src);

  setupTexts(track, texts);

  if (loaded.length < 2) {
    root.classList.add('cyl--empty');
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    if (reduceMotion) throw new Error('reduced-motion');
    renderer = new Renderer({
      canvas,
      width: stage.clientWidth,
      height: stage.clientHeight,
      dpr: Math.min(window.devicePixelRatio, 2),
      alpha: true,
      antialias: true,
    });
  } catch (e) {
    canvas.remove();
    buildFallback(root, stage, track, urls);
    return;
  }

  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.CULL_FACE);

  // Atlas con todas las imágenes en una sola textura
  const isMobile = window.innerWidth < 768;
  const safeLimit = isMobile ? 2048 : Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 8192);
  const n = loaded.length;
  const scale = Math.min(1, safeLimit / (IMAGE_SIZE * n));
  const atlas = document.createElement('canvas');
  atlas.width = Math.floor(IMAGE_SIZE * n * scale);
  atlas.height = Math.floor(IMAGE_SIZE * scale);
  const ctx = atlas.getContext('2d', { alpha: false });
  loaded.forEach((img, i) => {
    const x0 = Math.floor((i / n) * atlas.width);
    const x1 = Math.floor(((i + 1) / n) * atlas.width);
    drawImageCover(ctx, img, x0, 0, x1 - x0, atlas.height);
  });

  // Si el navegador bloquea las imágenes locales (file://), pasamos al plan B
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch (e) {
    canvas.remove();
    buildFallback(root, stage, track, urls);
    return;
  }

  const camAnim = { x: 0, y: 0, z: 8 };
  let d = dims(stage.clientWidth);
  camAnim.z = d.cameraZ;
  const camera = new Camera(gl, { fov: d.fov, aspect: stage.clientWidth / stage.clientHeight });
  camera.position.set(0, 0, d.cameraZ);

  const scene = new Transform();
  const texture = new Texture(gl, {
    image: atlas,
    wrapS: gl.CLAMP_TO_EDGE,
    wrapT: gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
    generateMipmaps: false,
  });
  const program = new Program(gl, {
    vertex: cylinderVertex,
    fragment: cylinderFragment,
    uniforms: { tMap: { value: texture }, uDarkness: { value: 0.25 } },
    cullFace: null,
  });
  const cylinder = new Mesh(gl, { geometry: createCylinderGeometry(gl, cylinderConfig), program });
  cylinder.setParent(scene);
  cylinder.rotation.y = 0.5;

  const heightCorrection =
    (2 * Math.PI * cylinderConfig.radius * (IMAGE_SIZE / (IMAGE_SIZE * n))) / cylinderConfig.height;
  function applyScale() {
    d = dims(stage.clientWidth);
    const s = d.cylinderScale;
    if (d.isMobile) cylinder.scale.set(s, s * heightCorrection, s);
    else cylinder.scale.set(s, s, s);
  }
  applyScale();

  // Timeline de cámara + rotación ligada al scroll
  const tl = gsap.timeline({
    scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: 1 },
  });
  tl.to(camAnim, { x: 0, y: 0, z: d.cameraZ, duration: 1, ease: 'cinematicSilk' })
    .to(camAnim, { x: 0, y: 5, z: 5, duration: 1, ease: 'cinematicFlow' })
    .to(camAnim, { x: 1.5, y: 2, z: 2, duration: 2, ease: 'cinematicLinear' })
    .to(camAnim, { x: 0.5, y: 0, z: 0.8, duration: 3.5, ease: 'power1.inOut' })
    .to(camAnim, { x: -6, y: -1, z: d.cameraZ, duration: 1, ease: 'cinematicSmooth' });
  tl.to(cylinder.rotation, { y: '+=28.27', duration: 8.5, ease: 'none' }, 0);

  // Partículas (líneas que aparecen cuando el cilindro gira rápido)
  const particles = [];
  for (let i = 0; i < particleConfig.numParticles; i++) {
    const { geometry, userData } = createParticleGeometry(gl, particleConfig, i, cylinderConfig.height);
    const prog = new Program(gl, {
      vertex: particleVertex,
      fragment: particleFragment,
      uniforms: { uColor: { value: [1.0, 0.35, 0.3] }, uOpacity: { value: 0 } },
      transparent: true,
      depthTest: true,
    });
    const p = new Mesh(gl, { geometry, program: prog, mode: gl.LINE_STRIP });
    p.userData = userData;
    p.setParent(scene);
    particles.push(p);
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.perspective({ fov: dims(w).fov, aspect: w / h });
    applyScale();
  }
  new ResizeObserver(resize).observe(stage);

  // Render solo cuando la sección está visible
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '200px' }).observe(root);

  let lastRot = cylinder.rotation.y;
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;

    camera.position.set(camAnim.x, camAnim.y, camAnim.z);
    camera.lookAt([0, 0, 0]);

    const rot = cylinder.rotation.y;
    const vel = rot - lastRot;
    lastRot = rot;
    const speed = Math.abs(vel) * 100;
    const rotating = Math.abs(vel) > 0.0001;

    particles.forEach((p) => {
      const u = p.userData;
      const target = rotating ? Math.min(speed * 3, 0.95) : 0;
      const cur = p.program.uniforms.uOpacity.value;
      p.program.uniforms.uOpacity.value = cur + (target - cur) * 0.15;
      if (rotating) {
        u.baseAngle += vel * u.speed * 1.5;
        const pos = p.geometry.attributes.position.data;
        for (let j = 0; j <= particleConfig.segments; j++) {
          const a = u.baseAngle + u.angleSpan * (j / particleConfig.segments);
          pos[j * 3] = Math.cos(a) * u.radius;
          pos[j * 3 + 1] = u.baseY;
          pos[j * 3 + 2] = Math.sin(a) * u.radius;
        }
        p.geometry.attributes.position.needsUpdate = true;
      }
    });

    renderer.render({ scene, camera });
  }
  frame();
  root.classList.add('cyl--ready');
}

document.querySelectorAll('.cyl').forEach((el) => init(el));
