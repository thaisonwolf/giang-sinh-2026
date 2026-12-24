import { CONFIG } from "../config.js?v=20261224k";
import { AudioManager } from "./audio.js";
import { preRequestCamera, getSharedCameraStream, getLastCameraError } from "./hand-tracker.js?v=20261224j";
import { mountScene1 } from "./scene1-world.js?v=20261224";
import { mountScene2 } from "./scene2-gift.js?v=20261224";
import { mountScene3 } from "./scene3-magic.js?v=20261224j";
import { mountTulipBouquet } from "./tulip-bouquet.js?v=20261224f";

// ============================================================================
// ĐIỀU PHỐI CHUNG: INTRO -> MAP 1 (TUYẾT) -> MAP 2 (QUÀ) -> MAP 3 (KỲ DIỆU)
// ============================================================================

const mountEl = document.getElementById("scene-mount");
const introOverlay = document.getElementById("intro-overlay");
const introBadgeEl = document.getElementById("intro-badge");
const introTitleEl = document.getElementById("intro-title");
const introSubtitleEl = document.getElementById("intro-subtitle");
const startJourneyBtn = document.getElementById("start-journey-btn");
const audioToggleBtn = document.getElementById("audio-toggle-btn");
const audioIconEl = document.getElementById("audio-icon");
const transitionOverlay = document.getElementById("transition-overlay");
const portalOverlay = document.getElementById("portal-transition-overlay");

// Modals
const letterModal = document.getElementById("letter-modal");
const letterTitleEl = document.getElementById("letter-modal-title");
const letterBodyEl = document.getElementById("letter-modal-body");
const letterSignatureEl = document.getElementById("letter-signature");
const letterRevealAllBtn = document.getElementById("letter-reveal-all-btn");

const memoryModal = document.getElementById("memory-modal");
const memoryImgEl = document.getElementById("memory-modal-img");
const memoryTitleEl = document.getElementById("memory-modal-title");
const memoryTextEl = document.getElementById("memory-modal-text");

const photoLightbox = document.getElementById("photo-lightbox");
const lightboxImgEl = document.getElementById("lightbox-img");
const lightboxTitleEl = document.getElementById("lightbox-title");
const lightboxCaptionEl = document.getElementById("lightbox-caption");

const bouquetModal = document.getElementById("bouquet-modal");
const bouquetCanvasEl = document.getElementById("bouquet-canvas");
const bouquetFinaleEl = document.getElementById("bouquet-finale-msg");
const bouquetReplayBtn = document.getElementById("bouquet-replay-btn");

// Áp dụng nội dung intro từ config.js
introBadgeEl.textContent = CONFIG.intro.badge;
introTitleEl.textContent = CONFIG.intro.title;
introSubtitleEl.textContent = CONFIG.intro.subtitle;
startJourneyBtn.textContent = CONFIG.intro.startButton;

const audio = new AudioManager(CONFIG.audio.customMusicUrl, CONFIG.audio.volume);

let currentScene = null;
let typewriterTimer = null;
let cameraStreamPromise = null;
let activeBouquet = null;

function disposeBouquet() {
  if (activeBouquet) {
    activeBouquet.dispose();
    activeBouquet = null;
  }
}

function clearLetterTimer() {
  if (typewriterTimer) {
    clearInterval(typewriterTimer);
    typewriterTimer = null;
  }
}

function closeAllModals() {
  clearLetterTimer();
  disposeBouquet();
  letterModal.classList.add("hidden");
  memoryModal.classList.add("hidden");
  photoLightbox.classList.add("hidden");
  bouquetModal.classList.add("hidden");
}

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-close-modal");
    const target = document.getElementById(id);
    if (target) target.classList.add("hidden");
    if (id === "letter-modal") clearLetterTimer();
    if (id === "bouquet-modal") disposeBouquet();
  });
});

[letterModal, memoryModal, photoLightbox, bouquetModal].forEach((backdrop) => {
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) {
      backdrop.classList.add("hidden");
      if (backdrop === letterModal) clearLetterTimer();
      if (backdrop === bouquetModal) disposeBouquet();
    }
  });
});

function openLetterModal(giftCfg) {
  closeAllModals();
  letterTitleEl.textContent = giftCfg.title;
  letterBodyEl.textContent = "";
  letterSignatureEl.textContent = giftCfg.signature || "";
  letterSignatureEl.classList.add("hidden");
  letterRevealAllBtn.classList.remove("hidden");
  letterModal.classList.remove("hidden");

  const fullText = giftCfg.letterText || "";
  let idx = 0;

  const finishTyping = () => {
    clearLetterTimer();
    letterBodyEl.textContent = fullText;
    if (giftCfg.signature) letterSignatureEl.classList.remove("hidden");
    letterRevealAllBtn.classList.add("hidden");
  };

  letterRevealAllBtn.onclick = finishTyping;

  typewriterTimer = setInterval(() => {
    idx += 2;
    if (idx >= fullText.length) {
      finishTyping();
    } else {
      letterBodyEl.textContent = fullText.slice(0, idx);
    }
  }, 26);
}

function openMemoryModal(giftCfg) {
  closeAllModals();
  memoryImgEl.src = giftCfg.photo;
  memoryTitleEl.textContent = giftCfg.title;
  memoryTextEl.textContent = giftCfg.message;
  memoryModal.classList.remove("hidden");
}

function openPhotoLightbox(photoItem) {
  closeAllModals();
  lightboxImgEl.src = photoItem.src;
  lightboxTitleEl.textContent = photoItem.title || "";
  lightboxCaptionEl.textContent = photoItem.caption || "";
  photoLightbox.classList.remove("hidden");
}

function openBouquetModal(giftCfg) {
  closeAllModals();
  bouquetModal.classList.remove("hidden");
  activeBouquet = mountTulipBouquet({
    canvas: bouquetCanvasEl,
    finaleEl: bouquetFinaleEl,
    dragHintEl: document.querySelector(".bouquet-drag-hint"),
    brandText: giftCfg.brandText || "For Bé Ỉn",
    finaleMessage: giftCfg.finaleMessage || "I love you",
  });
  bouquetReplayBtn.onclick = () => {
    if (activeBouquet) activeBouquet.restart();
  };
}

function mountWorldScene() {
  closeAllModals();
  if (currentScene) {
    currentScene.dispose();
    currentScene = null;
  }
  if (window.location.hash !== "#world") {
    history.replaceState(null, "", "#world");
  }
  currentScene = mountScene1({
    mountEl,
    config: CONFIG,
    audio,
    onOpenPhoto: openPhotoLightbox,
    onTriggerTransition: transitionToGiftScene,
  });
}

function mountGiftScene(skipPasscode = false) {
  closeAllModals();
  if (currentScene) {
    currentScene.dispose();
    currentScene = null;
  }
  if (window.location.hash !== "#gift") {
    history.replaceState(null, "", "#gift");
  }
  currentScene = mountScene2({
    mountEl,
    config: CONFIG,
    audio,
    skipPasscode,
    onBackToWorld: mountWorldScene,
    onOpenLetter: openLetterModal,
    onOpenMemory: openMemoryModal,
    onOpenBouquet: openBouquetModal,
    onOpenPhoto: openPhotoLightbox,
    onEnterMap3: transitionToMagicScene,
  });
}

function mountMagicScene() {
  closeAllModals();
  if (currentScene) {
    currentScene.dispose();
    currentScene = null;
  }
  if (window.location.hash !== "#magic") {
    history.replaceState(null, "", "#magic");
  }
  currentScene = mountScene3({
    mountEl,
    config: CONFIG,
    audio,
    getCameraStream: async (forceRetry = false) => {
      if (!forceRetry && cameraStreamPromise) {
        await cameraStreamPromise;
      }
      const live = getSharedCameraStream();
      if (live) return live;
      cameraStreamPromise = preRequestCamera(true);
      return cameraStreamPromise;
    },
    getCameraError: getLastCameraError,
    onBackToScene2: () => mountGiftScene(true),
  });
}

function transitionToGiftScene() {
  transitionOverlay.classList.remove("hidden");
  setTimeout(() => {
    mountGiftScene(false);
    setTimeout(() => {
      transitionOverlay.classList.add("hidden");
    }, 350);
  }, 850);
}

function transitionToMagicScene() {
  portalOverlay.classList.remove("hidden");
  setTimeout(() => {
    mountMagicScene();
    setTimeout(() => {
      portalOverlay.classList.add("hidden");
    }, 450);
  }, 750);
}

// Bật/tắt âm thanh
audioToggleBtn.addEventListener("click", () => {
  audio.startMusic();
  const isMuted = audio.toggleMute();
  audioIconEl.textContent = isMuted ? "🔇" : "🔊";
});

// Nút bắt đầu trên màn hình Intro (xin quyền camera ngay từ đầu để vào Map 3 liền mạch)
startJourneyBtn.addEventListener("click", () => {
  audio.startMusic();
  if (!cameraStreamPromise) {
    cameraStreamPromise = preRequestCamera();
  }
  introOverlay.classList.add("hidden");
  if (window.location.hash === "#magic") {
    mountMagicScene();
  } else if (window.location.hash === "#gift") {
    mountGiftScene(false);
  } else {
    mountWorldScene();
  }
});

// Cho phép bấm phím Space/Enter ở màn hình Intro
window.addEventListener("keydown", (e) => {
  if (!introOverlay.classList.contains("hidden") && (e.key === "Enter" || e.key === " ")) {
    startJourneyBtn.click();
  }
});
