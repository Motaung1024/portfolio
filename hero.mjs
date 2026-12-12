const avatar = document.querySelector("#hero-avatar");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const gaze = { x: 0, y: 0 };
const target = { x: 0, y: 0 };
let inView = false;
let frame = 0;
let lastTime = 0;

function paintGaze() {
  avatar.style.setProperty("--iris-x", `${gaze.x * 35}%`);
  avatar.style.setProperty("--iris-y", `${gaze.y * 23}%`);
  avatar.style.setProperty("--avatar-yaw", `${gaze.x * 9}deg`);
  avatar.style.setProperty("--avatar-pitch", `${gaze.y * -6}deg`);
  avatar.style.setProperty("--eye-opacity", Math.min(1, Math.hypot(gaze.x, gaze.y) * 5));
}

function animate(time) {
  const delta = lastTime ? Math.min(time - lastTime, 50) : 16;
  const easing = 1 - Math.exp(-delta / 85);
  lastTime = time;
  gaze.x += (target.x - gaze.x) * easing;
  gaze.y += (target.y - gaze.y) * easing;

  if (Math.hypot(target.x - gaze.x, target.y - gaze.y) < 0.003) {
    gaze.x = target.x;
    gaze.y = target.y;
    paintGaze();
    frame = 0;
    lastTime = 0;
    return;
  }
  paintGaze();
  frame = requestAnimationFrame(animate);
}

function lookAt(x, y) {
  const distance = Math.max(1, Math.hypot(x, y));
  target.x = x / distance;
  target.y = y / distance;
  if (!frame) frame = requestAnimationFrame(animate);
}

function reset() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTime = 0;
  gaze.x = target.x = 0;
  gaze.y = target.y = 0;
  avatar.removeAttribute("data-tracking");
  paintGaze();
}

window.addEventListener("pointermove", (event) => {
  if (!inView || document.hidden || reducedMotion.matches || event.pointerType === "touch") return;
  const { left, top, width, height } = avatar.getBoundingClientRect();
  if (!width || !height) return;
  const eyeLine = Number(avatar.dataset.eyeLine);
  avatar.setAttribute("data-tracking", "");
  lookAt(
    (event.clientX - left - width / 2) / (width * 0.65),
    (event.clientY - top - height * eyeLine) / (height * 0.72),
  );
}, { passive: true });

document.documentElement.addEventListener("pointerleave", () => {
  if (avatar.hasAttribute("data-tracking")) lookAt(0, 0);
});
window.addEventListener("blur", reset);
reducedMotion.addEventListener("change", reset);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) reset();
});

const visibility = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (!inView) reset();
});
visibility.observe(avatar);
