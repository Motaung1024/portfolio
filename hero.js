"use strict";

{
  const avatar = document.querySelector("#hero-avatar");
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const eyeLine = Number(avatar.dataset.eyeLine);
  const gaze = { x: 0, y: 0 };
  const target = { x: 0, y: 0 };
  let frame = 0;
  let lastTime = 0;

  function paintGaze() {
    const headMotion = motionPreference.matches ? 0 : 1;
    avatar.style.setProperty("--iris-x", `${gaze.x * 42}%`);
    avatar.style.setProperty("--iris-y", `${gaze.y * 25}%`);
    avatar.style.setProperty("--avatar-yaw", `${gaze.x * 9 * headMotion}deg`);
    avatar.style.setProperty("--avatar-pitch", `${gaze.y * -6 * headMotion}deg`);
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

    if (motionPreference.matches) {
      gaze.x = target.x;
      gaze.y = target.y;
      paintGaze();
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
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

  function isVisible(bounds) {
    return bounds.width > 0 && bounds.height > 0
      && bounds.right > 0 && bounds.left < window.innerWidth
      && bounds.bottom > 0 && bounds.top < window.innerHeight;
  }

  function axisPosition(pointer, center, viewportSize) {
    // Scale each side to the viewport edge so gaze keeps responding across a wide screen.
    const travel = pointer < center ? center : viewportSize - center;
    return (pointer - center) / Math.max(travel, viewportSize * 0.12);
  }

  const pointerEvent = window.PointerEvent ? "pointer" : "mouse";
  window.addEventListener(`${pointerEvent}move`, (event) => {
    if (document.hidden || event.pointerType === "touch") return;
    const bounds = avatar.getBoundingClientRect();
    if (!isVisible(bounds)) return;

    avatar.setAttribute("data-tracking", "");
    lookAt(
      axisPosition(event.clientX, bounds.left + bounds.width / 2, window.innerWidth),
      axisPosition(event.clientY, bounds.top + bounds.height * eyeLine, window.innerHeight),
    );
  }, { passive: true });

  document.documentElement.addEventListener(`${pointerEvent}leave`, () => {
    if (avatar.hasAttribute("data-tracking")) lookAt(0, 0);
  });
  window.addEventListener("scroll", () => {
    if (avatar.hasAttribute("data-tracking") && !isVisible(avatar.getBoundingClientRect())) reset();
  }, { passive: true });
  window.addEventListener("blur", reset);
  window.addEventListener("resize", reset);
  if (motionPreference.addEventListener) {
    motionPreference.addEventListener("change", reset);
  } else {
    motionPreference.addListener(reset);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
}
