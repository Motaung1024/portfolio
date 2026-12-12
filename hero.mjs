const art = document.querySelector("#hero-render");
const canvas = art.querySelector("canvas");
const playback = art.querySelector("button");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const saveData = navigator.connection?.saveData === true;

let sculpture;
let inView = false;
let started = false;
let unavailable = false;
let paused = false;

function sync() {
  const showSculpture = Boolean(sculpture) && !unavailable && !reducedMotion.matches;
  const onScreen = inView && !document.hidden;

  art.toggleAttribute("data-rendered", showSculpture);
  playback.hidden = !showSculpture;
  sculpture?.play(showSculpture && onScreen && !paused);

  if (started || unavailable || saveData || reducedMotion.matches || !onScreen) return;
  started = true;
  loadSculpture().catch(showPoster);
}

function showPoster() {
  unavailable = true;
  sync();
}

async function loadSculpture() {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) {
    showPoster();
    return;
  }
  const three = await import("./assets/three/hero-engine.mjs");
  sculpture = createSculpture(three, context);
  sync();
}

function studioLighting(three, renderer) {
  const studio = new three.Scene();
  studio.background = new three.Color("#160b24");
  // Large emissive panels leave soft bands of colour across the polished ridges.
  const panels = [
    { size: [4.4, 1.2], position: [-2.9, 3.7, 4.5], color: "#efddff", brightness: 5.5 },
    { size: [1.0, 4.8], position: [4.2, 1.3, 2.8], color: "#8ea5ff", brightness: 4.6 },
    { size: [1.3, 4.5], position: [-3.4, 0.5, -2.6], color: "#d851ff", brightness: 5.7 },
    { size: [4.5, 2.5], position: [0.7, -3.5, 1.9], color: "#5b2de8", brightness: 2.8 },
  ];
  for (const { size, position, color, brightness } of panels) {
    const geometry = new three.PlaneGeometry(...size);
    const material = new three.MeshBasicMaterial({
      color: new three.Color(color).multiplyScalar(brightness),
    });
    const panel = new three.Mesh(geometry, material);
    panel.position.set(...position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }

  const generator = new three.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0.035);
  for (const panel of studio.children) {
    panel.geometry.dispose();
    panel.material.dispose();
  }
  generator.dispose();
  return environment;
}

function knotGeometry(three) {
  const geometry = new three.TorusKnotGeometry(1.04, 0.28, 384, 102, 2, 3);
  const { position, normal, uv } = geometry.attributes;
  // Move the tube surface along its normals to give it uninterrupted helical ribs.
  for (let index = 0; index < position.count; index++) {
    const phase = (17 * uv.getY(index) + 3 * uv.getX(index)) * 2 * Math.PI;
    const height = 0.018 * Math.cos(phase) + 0.004 * Math.cos(2 * phase);
    position.setXYZ(
      index,
      position.getX(index) + height * normal.getX(index),
      position.getY(index) + height * normal.getY(index),
      position.getZ(index) + height * normal.getZ(index),
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createSculpture(three, context) {
  const renderer = new three.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
  renderer.toneMapping = three.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new three.Scene();
  const environment = studioLighting(three, renderer);
  scene.environment = environment.texture;
  const camera = new three.PerspectiveCamera(34, 1, 0.1, 25);
  camera.position.set(0, 0, 6.8);
  const material = new three.MeshPhysicalMaterial({
    color: "#9462da",
    metalness: 0.68,
    roughness: 0.24,
    clearcoat: 0.7,
    clearcoatRoughness: 0.17,
  });
  const knot = new three.Mesh(knotGeometry(three), material);
  scene.add(knot);

  const fill = new three.DirectionalLight("#d4b8ff", 1.3);
  fill.position.set(-1.5, 2.5, 4);
  scene.add(fill);

  let animationFrame = 0;
  let previousTime = 0;
  let elapsed = 0;
  let targetX = 0;
  let targetY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function paint() {
    knot.rotation.set(
      0.38 + 0.12 * Math.sin(elapsed * 0.55) + tiltY,
      -0.37 + 0.37 * Math.sin(elapsed * 0.42) + tiltX,
      -0.25 + 0.09 * Math.sin(elapsed * 0.62),
    );
    knot.position.y = 0.06 * Math.sin(elapsed * 0.8);
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth, clientHeight } = art;
    if (!clientWidth || !clientHeight || unavailable) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
    paint();
  }

  function frame(time) {
    const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
    previousTime = time;
    elapsed += delta;
    const easing = 1 - Math.exp(-5 * delta);
    tiltX += (targetX - tiltX) * easing;
    tiltY += (targetY - tiltY) * easing;
    paint();
    animationFrame = requestAnimationFrame(frame);
  }

  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(art);
  resize();

  art.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || !animationFrame) return;
    const bounds = art.getBoundingClientRect();
    targetX = (event.clientX - bounds.left) / bounds.width * 0.38 - 0.19;
    targetY = 0.15 - (event.clientY - bounds.top) / bounds.height * 0.30;
  });
  art.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
  });
  canvas.addEventListener("webglcontextlost", () => {
    sizeObserver.disconnect();
    showPoster();
  });

  return {
    play(playing) {
      if (playing && !animationFrame) {
        previousTime = 0;
        animationFrame = requestAnimationFrame(frame);
      } else if (!playing && animationFrame) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
    },
  };
}

playback.addEventListener("click", () => {
  paused = !paused;
  playback.toggleAttribute("data-paused", paused);
  playback.setAttribute("aria-label", paused ? "Play sculpture animation" : "Pause sculpture animation");
  sync();
});
reducedMotion.addEventListener("change", sync);
document.addEventListener("visibilitychange", sync);

const visibility = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  sync();
});
visibility.observe(art);
