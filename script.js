const menuToggle = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Buka menu" : "Tutup menu");
  mainNav.classList.toggle("is-open", !isExpanded);
});

mainNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Buka menu");
    mainNav.classList.remove("is-open");
  });
});

const profileImage = document.querySelector(".portrait img");
profileImage.addEventListener("error", () => {
  profileImage.hidden = true;
});
if (profileImage.complete && profileImage.naturalWidth === 0) {
  profileImage.hidden = true;
}

const revealTargets = document.querySelectorAll(
  ".site-header .wordmark, .main-nav a, .availability, .hero > *, " +
    ".section-wrap .eyebrow, .section-wrap h2, .section-description, " +
    ".project-card, .project-note, .about-stamp, .about-description, " +
    ".about-meta > div, .skill-group, .piano-shell, .contact-section > *, " +
    ".contact-links, .social-links a, .site-footer > *",
);

document.body.classList.add("has-reveal");
revealTargets.forEach((element, index) => {
  element.setAttribute("data-reveal", "");
  element.style.setProperty("--reveal-delay", `${(index % 5) * 55}ms`);
});

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -28px 0px" },
  );
  revealTargets.forEach((element) => revealObserver.observe(element));
} else {
  revealTargets.forEach((element) => element.classList.add("is-visible"));
}

const ambientCanvas = document.querySelector(".ambient-canvas");
const ambientContext = ambientCanvas.getContext("2d");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let canvasWidth = 0;
let canvasHeight = 0;
let animationFrame = 0;
let particles = [];

function resizeAmbientCanvas() {
  if (!ambientContext) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  canvasWidth = window.innerWidth;
  canvasHeight = window.innerHeight;
  ambientCanvas.width = Math.round(canvasWidth * pixelRatio);
  ambientCanvas.height = Math.round(canvasHeight * pixelRatio);
  ambientContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  particles = Array.from({ length: Math.min(78, Math.round(canvasWidth / 17)) }, () => ({
    x: Math.random() * canvasWidth,
    y: Math.random() * canvasHeight,
    vx: (Math.random() - 0.5) * 0.16,
    vy: (Math.random() - 0.5) * 0.13,
    radius: Math.random() * 1.2 + 0.35,
    phase: Math.random() * Math.PI * 2,
  }));
  drawAmbient(0, false);
}

function drawAmbient(time, animate) {
  if (!ambientContext) return;
  ambientContext.clearRect(0, 0, canvasWidth, canvasHeight);
  const elapsed = time / 1000;

  particles.forEach((particle, index) => {
    if (animate) {
      particle.x = (particle.x + particle.vx + canvasWidth) % canvasWidth;
      particle.y = (particle.y + particle.vy + canvasHeight) % canvasHeight;
    }

    const shimmer = animate ? 0.25 + (Math.sin(elapsed * 1.2 + particle.phase) + 1) * 0.24 : 0.35;
    ambientContext.beginPath();
    ambientContext.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ambientContext.fillStyle = index % 5 === 0
      ? `rgba(215, 251, 115, ${shimmer})`
      : `rgba(174, 158, 255, ${shimmer})`;
    ambientContext.fill();

    for (let nextIndex = index + 1; nextIndex < particles.length; nextIndex += 1) {
      const next = particles[nextIndex];
      const distance = Math.hypot(particle.x - next.x, particle.y - next.y);
      if (distance < 105) {
        ambientContext.beginPath();
        ambientContext.moveTo(particle.x, particle.y);
        ambientContext.lineTo(next.x, next.y);
        ambientContext.strokeStyle = `rgba(161, 138, 255, ${(1 - distance / 105) * 0.075})`;
        ambientContext.stroke();
      }
    }
  });
}

function animateAmbient(time) {
  drawAmbient(time, true);
  if (!motionPreference.matches) {
    animationFrame = window.requestAnimationFrame(animateAmbient);
  }
}

function startAmbientAnimation() {
  window.cancelAnimationFrame(animationFrame);
  if (!ambientContext || motionPreference.matches) {
    drawAmbient(0, false);
    return;
  }
  animationFrame = window.requestAnimationFrame(animateAmbient);
}

window.addEventListener("resize", resizeAmbientCanvas);
if ("ResizeObserver" in window) {
  new ResizeObserver(resizeAmbientCanvas).observe(document.documentElement);
}
resizeAmbientCanvas();
motionPreference.addEventListener("change", startAmbientAnimation);
startAmbientAnimation();

const pianoKeys = Array.from(document.querySelectorAll(".piano-key"));
const pianoStatus = document.querySelector(".piano-status");
const keyByComputerKey = new Map(
  pianoKeys.map((button) => [button.dataset.computerKey, button]),
);
const activeNotes = new Map();
const pendingNotes = new Set();
const pointerNotes = new Set();
const pressedComputerKeys = new Set();
let audioContext;

async function startNote(button) {
  if (activeNotes.has(button) || pendingNotes.has(button)) return;
  pendingNotes.add(button);

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    pendingNotes.delete(button);
    pianoStatus.textContent = "Browser ini belum mendukung audio.";
    return;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === "suspended") {
    try {
      await audioContext.resume();
    } catch (error) {
      pendingNotes.delete(button);
      pianoStatus.textContent = "Audio gagal diaktifkan; cek izin browser.";
      console.error("Unable to activate the piano audio context.", error);
      return;
    }
  }
  if (!pendingNotes.has(button)) return;

  const frequency = Number(button.dataset.note);
  if (!Number.isFinite(frequency) || frequency <= 0) {
    pendingNotes.delete(button);
    pianoStatus.textContent = "Frekuensi nada tidak valid.";
    return;
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.095, now + 0.2);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);

  pendingNotes.delete(button);
  activeNotes.set(button, { oscillator, gain });
  button.classList.add("is-playing");
  pianoStatus.textContent = `♪ ${button.querySelector(".key-note").textContent} dimainkan`;
}

function stopNote(button) {
  pendingNotes.delete(button);
  const note = activeNotes.get(button);
  if (!note) return;

  const now = audioContext.currentTime;
  note.gain.gain.cancelScheduledValues(now);
  note.gain.gain.setValueAtTime(Math.max(note.gain.gain.value, 0.0001), now);
  note.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  note.oscillator.stop(now + 0.13);
  activeNotes.delete(button);
  button.classList.remove("is-playing");
  if (activeNotes.size === 0) {
    pianoStatus.textContent = "Piano siap dimainkan";
  }
}

pianoKeys.forEach((button) => {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    pointerNotes.add(button);
    void startNote(button);
  });
  button.addEventListener("pointerleave", () => {
    if (pointerNotes.delete(button)) stopNote(button);
  });
  button.addEventListener("click", (event) => {
    if (event.detail === 0) {
      void startNote(button);
      window.setTimeout(() => stopNote(button), 240);
    }
  });
});

window.addEventListener("pointerup", () => {
  pointerNotes.forEach((button) => stopNote(button));
  pointerNotes.clear();
});
window.addEventListener("pointercancel", () => {
  pointerNotes.forEach((button) => stopNote(button));
  pointerNotes.clear();
});
window.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (event.target instanceof HTMLElement && event.target.isContentEditable) return;

  const button = keyByComputerKey.get(event.key.toLowerCase());
  if (!button) return;
  event.preventDefault();
  pressedComputerKeys.add(event.key.toLowerCase());
  void startNote(button);
});
window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  const button = keyByComputerKey.get(key);
  if (!button || !pressedComputerKeys.delete(key)) return;
  stopNote(button);
});
window.addEventListener("blur", () => {
  activeNotes.forEach((_, button) => stopNote(button));
  pointerNotes.clear();
  pressedComputerKeys.clear();
});