import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  createSkyAndMoon,
  createSnowfall,
  createPineTree,
  createGiantChristmasTree,
  createHeroGoldStar,
  createSnowman,
  createGiftBox,
  createPadlock3D,
} from "./christmas-assets.js?v=20261224";
import { loadPhotoTexture } from "./photos.js";

// ============================================================================
// TRANG 2: MẬT MÃ -> SAO VÀNG MERRY CHRISTMAS -> CÂY THÔNG, NGƯỜI TUYẾT & QUÀ
// (Lấy cảm hứng từ @dr.gifter306)
// ============================================================================

export function mountScene2({
  mountEl,
  config,
  audio,
  skipPasscode = false,
  onBackToWorld,
  onOpenLetter,
  onOpenMemory,
  onOpenBouquet,
  onOpenPhoto,
  onEnterMap3,
}) {
  const passScreen = document.getElementById("passcode-screen");
  const passSnowCanvas = document.getElementById("passcode-snow-canvas");
  const passHeading = document.getElementById("passcode-heading");
  const passSub = document.getElementById("passcode-sub");
  const passPhotoImg = document.getElementById("passcode-photo-img");
  const passPhotoCaption = document.getElementById("passcode-photo-caption");
  const passCard = document.getElementById("passcode-card");
  const pinDots = Array.from(document.querySelectorAll("#pin-dots .pin-dot"));
  const passFeedback = document.getElementById("passcode-feedback");
  const keypadGrid = document.getElementById("keypad-grid");
  const backFromLockBtn = document.getElementById("back-to-world-from-lock");

  const starOverlay = document.getElementById("star-intro-overlay");
  const starTextBox = document.getElementById("star-intro-text-box");
  const starTitleEl = document.getElementById("star-intro-title");
  const starSubtitleEl = document.getElementById("star-intro-subtitle");
  const skipStarBtn = document.getElementById("skip-star-intro-btn");

  const s2Hud = document.getElementById("scene2-hud");
  const backToWorldBtn = document.getElementById("back-to-world-btn");
  const progressBadgeEl = document.getElementById("gift-progress-badge");
  const toastEl = document.getElementById("s2-toast");
  const snowmanBubble = document.getElementById("s2-snowman-bubble");
  const snowmanTextEl = document.getElementById("s2-snowman-text");
  const snowmanCloseBtn = document.getElementById("s2-snowman-close");

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
    }, 2600);
  }

  progressBadgeEl.innerHTML = `🎁 Đã mở <span id="gift-opened-count">0</span>/<span id="gift-total-count">${config.scene2.gifts.length}</span> hộp quà`;
  const openedCountEl = document.getElementById("gift-opened-count");
  const totalCountEl = document.getElementById("gift-total-count");

  let disposed = false;
  let stage = "passcode"; // "passcode" | "star-intro" | "main"
  let pinBuffer = "";
  let lockBusy = false;
  let snow2DRaf = 0;
  let webglState = null;

  // ==========================================================================
  // GIAI ĐOẠN A: MÀN HÌNH NHẬP MẬT MÃ
  // ==========================================================================
  const passCfg = config.scene2.passcode;
  passHeading.textContent = `❄ ${passCfg.title} ❄`;
  passSub.textContent = passCfg.subtitle;
  passPhotoImg.src = passCfg.photo;
  passPhotoCaption.textContent = passCfg.photoCaption;
  passFeedback.innerHTML = "&nbsp;";
  passScreen.classList.remove("hidden");

  function renderPinDots() {
    pinDots.forEach((dot, idx) => {
      dot.classList.toggle("filled", idx < pinBuffer.length);
    });
  }
  renderPinDots();

  // Tuyết rơi 2D nhẹ trên nền xanh băng
  const snowCtx = passSnowCanvas.getContext("2d");
  let flakes2D = [];
  function resizeSnow2D() {
    passSnowCanvas.width = window.innerWidth;
    passSnowCanvas.height = window.innerHeight;
    flakes2D = Array.from({ length: 65 }, () => ({
      x: Math.random() * passSnowCanvas.width,
      y: Math.random() * passSnowCanvas.height,
      r: 2 + Math.random() * 3.8,
      vy: 0.7 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.5,
      alpha: 0.45 + Math.random() * 0.45,
    }));
  }
  resizeSnow2D();

  function drawSnow2D() {
    if (disposed || stage !== "passcode") return;
    snow2DRaf = requestAnimationFrame(drawSnow2D);
    snowCtx.clearRect(0, 0, passSnowCanvas.width, passSnowCanvas.height);
    for (const f of flakes2D) {
      f.y += f.vy;
      f.x += f.vx;
      if (f.y > passSnowCanvas.height + 6) {
        f.y = -6;
        f.x = Math.random() * passSnowCanvas.width;
      }
      snowCtx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
    }
  }
  snow2DRaf = requestAnimationFrame(drawSnow2D);

  function handlePassInput(key) {
    if (stage !== "passcode" || lockBusy) return;
    if (key === "clear") {
      pinBuffer = "";
      passFeedback.innerHTML = "&nbsp;";
      renderPinDots();
      return;
    }
    if (key === "back") {
      pinBuffer = pinBuffer.slice(0, -1);
      renderPinDots();
      return;
    }
    if (/^\d$/.test(key) && pinBuffer.length < 4) {
      pinBuffer += key;
      audio.playKeyBeep(key);
      renderPinDots();

      if (pinBuffer.length === 4) {
        if (pinBuffer === passCfg.code) {
          lockBusy = true;
          passFeedback.style.color = "#15803d";
          passFeedback.textContent = "Đúng rồi! Đang mở bất ngờ cho bé ỉn... ✨";
          audio.playUnlock();
          setTimeout(() => {
            if (!disposed) enterStarIntroAndMain();
          }, 550);
        } else {
          lockBusy = true;
          audio.playError();
          passFeedback.style.color = "#dc2626";
          passFeedback.textContent = passCfg.wrongHint;
          passCard.classList.remove("shake");
          void passCard.offsetWidth;
          passCard.classList.add("shake");
          setTimeout(() => {
            pinBuffer = "";
            renderPinDots();
            lockBusy = false;
          }, 620);
        }
      }
    }
  }

  const onKeypadClick = (e) => {
    const btn = e.target.closest("[data-key]");
    if (!btn) return;
    audio.startMusic();
    handlePassInput(btn.dataset.key);
  };
  keypadGrid.addEventListener("click", onKeypadClick);

  const onPassKeyDown = (e) => {
    if (stage !== "passcode") return;
    if (/^\d$/.test(e.key)) handlePassInput(e.key);
    else if (e.key === "Backspace") handlePassInput("back");
    else if (e.key === "Escape" || e.key.toLowerCase() === "c") handlePassInput("clear");
  };
  window.addEventListener("keydown", onPassKeyDown);

  const onBackClick = () => onBackToWorld();
  backFromLockBtn.addEventListener("click", onBackClick);
  backToWorldBtn.addEventListener("click", onBackClick);

  // ==========================================================================
  // GIAI ĐOẠN B & C: SAO VÀNG MERRY CHRISTMAS -> CÂY THÔNG, NGƯỜI TUYẾT & QUÀ
  // ==========================================================================
  let starTimers = [];

  function enterStarIntroAndMain() {
    cancelAnimationFrame(snow2DRaf);
    passScreen.classList.add("hidden");

    stage = "star-intro";
    starTitleEl.textContent = config.scene2.starIntro.title;
    starSubtitleEl.textContent = config.scene2.starIntro.subtitle;
    starTextBox.classList.add("hidden");
    starOverlay.classList.remove("hidden");

    initWebGLScene2();

    // Hiện chữ vàng Merry Christmas sau khi ngắm ngôi sao vàng 1.3s
    starTimers.push(
      setTimeout(() => {
        if (!disposed && stage === "star-intro") {
          starTextBox.classList.remove("hidden");
        }
      }, 1300)
    );

    // Chuyển vào cảnh chính cây thông + người tuyết + mở quà
    starTimers.push(
      setTimeout(() => {
        if (!disposed && stage === "star-intro") {
          switchToMainStage();
        }
      }, 3900)
    );
  }

  function switchToMainStage() {
    starTimers.forEach((t) => clearTimeout(t));
    starTimers = [];
    stage = "main";
    starOverlay.classList.add("hidden");
    s2Hud.classList.remove("hidden");
    if (webglState) {
      webglState.enterMainView();
    }
  }

  const onSkipStar = () => {
    if (stage === "star-intro") switchToMainStage();
  };
  skipStarBtn.addEventListener("click", onSkipStar);

  function initWebGLScene2() {
    const width = mountEl.clientWidth || window.innerWidth;
    const height = mountEl.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    mountEl.innerHTML = "";
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x102247, 0.014);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 220);
    camera.position.set(0, 4.2, 13);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 8.5;
    controls.maxDistance = 26;
    controls.minPolarAngle = 0.34;
    controls.maxPolarAngle = Math.PI / 2 + 0.12;
    controls.target.set(0.6, 4.2, 0);
    controls.enabled = false;

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.28, 0.96);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // Ánh sáng đêm tuyết dịu mắt
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x7a9cc4, 0.62);
    scene.add(hemi);

    const moonLight = new THREE.DirectionalLight(0xfff4d6, 0.55);
    moonLight.position.set(22, 34, 24);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1536, 1536);
    scene.add(moonLight);

    const skyCtrl = createSkyAndMoon(scene, {
      radius: 130,
      moonPos: new THREE.Vector3(28, 34, -55),
    });

    const snowfall = createSnowfall(3400, { x: 45, y: 28, z: 45 });
    scene.add(snowfall.points);

    // Ngôi sao vàng 3D cho giai đoạn B
    const heroStar = createHeroGoldStar();
    heroStar.group.position.set(0, 4.2, 0);
    scene.add(heroStar.group);

    // Nhóm cảnh chính (ẩn tạm trong giai đoạn ngôi sao vàng, hiện mượt khi vào giai đoạn C)
    const mainGroup = new THREE.Group();
    mainGroup.visible = false;
    scene.add(mainGroup);

    // Đồi tuyết trắng
    const hillGeo = new THREE.CircleGeometry(55, 64);
    hillGeo.rotateX(-Math.PI / 2);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xc6d6ea, roughness: 0.92 });
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.receiveShadow = true;
    mainGroup.add(hill);

    // Rừng thông low-poly phía sau làm nền chiều sâu giống vid 2
    for (let i = 0; i < 24; i++) {
      const ang = Math.PI + (i / 23) * Math.PI + (Math.random() - 0.5) * 0.14;
      const dist = 16 + Math.random() * 18;
      const tree = createPineTree(0.85 + Math.random() * 0.9, true);
      tree.position.set(Math.cos(ang) * dist, -0.1, Math.sin(ang) * dist - 4);
      mainGroup.add(tree);
    }

    // Cây thông Giáng Sinh lớn có treo 6 ảnh bấm phóng to được
    const treeCtrl = createGiantChristmasTree({
      scale: 0.95,
      treePhotos: config.scene2.treePhotos,
      photoLoader: loadPhotoTexture,
    });
    treeCtrl.group.position.set(-1.3, 0, -0.4);
    mainGroup.add(treeCtrl.group);

    // Người tuyết bên phải cây thông
    const snowman = createSnowman(1.05);
    snowman.group.position.set(3.9, 0, 1.8);
    snowman.group.lookAt(1.8, 0, 12);
    snowman.group.traverse((c) => {
      c.userData.isSnowman = true;
    });
    mainGroup.add(snowman.group);

    // 4 hộp quà nhỏ đối xứng 2 bên + 1 HỘP QUÀ TO bị khóa ở chính giữa
    const giftSlots = [
      { x: -3.55, z: 3.15, rot: 0.35 },
      { x: -1.95, z: 4.15, rot: -0.18 },
      { x: 1.75, z: 4.05, rot: 0.25 },
      { x: 3.05, z: 2.75, rot: -0.42 },
    ];

    const openedGiftIds = new Set();
    totalCountEl.textContent = String(config.scene2.gifts.length);
    openedCountEl.textContent = "0";

    const giftControllers = [];
    const interactiveTargets = [...treeCtrl.clickablePhotos, snowman.group];

    config.scene2.gifts.forEach((giftCfg, idx) => {
      const slot = giftSlots[idx % giftSlots.length];
      const box = createGiftBox({
        width: idx === 0 ? 1.15 : 0.98,
        height: idx === 0 ? 0.95 : 0.82,
        depth: idx === 0 ? 1.15 : 0.98,
        boxColor: giftCfg.color,
        ribbonColor: giftCfg.ribbonColor,
        hero: false,
      });
      box.group.position.set(slot.x, 0, slot.z);
      box.group.rotation.y = slot.rot;
      box.group.traverse((child) => {
        child.userData.giftIndex = idx;
      });
      mainGroup.add(box.group);
      interactiveTargets.push(box.group);

      giftControllers.push({
        cfg: giftCfg,
        ctrl: box,
        hovered: false,
        opened: false,
        lidAnim: 0,
      });
    });

    // HỘP QUÀ TO đặc biệt ở chính giữa (chỉ mở được sau khi mở hết 4 hộp nhỏ)
    const bigGiftPos = new THREE.Vector3(-0.1, 0, 4.45);
    const bigGift = createGiftBox({
      width: 1.65,
      height: 1.4,
      depth: 1.65,
      boxColor: "#be123c",
      ribbonColor: "#fde68a",
      hero: true,
    });
    bigGift.group.position.copy(bigGiftPos);
    bigGift.group.traverse((child) => {
      if (!child.isPoints) child.userData.isBigGift = true;
    });
    mainGroup.add(bigGift.group);
    interactiveTargets.push(bigGift.group);

    const padlock = createPadlock3D();
    padlock.group.position.set(bigGiftPos.x, 0.95, bigGiftPos.z + 0.98);
    padlock.group.traverse((child) => {
      child.userData.isBigGift = true;
    });
    mainGroup.add(padlock.group);
    interactiveTargets.push(padlock.group);

    let bigGiftUnlocked = false;
    let bigGiftHovered = false;
    let bigGiftShakeTime = 0;
    let padlockDissolve = 0;
    let bigGiftEntering = false;
    let bigGiftEnterProgress = 0;

    function unlockBigGift() {
      if (bigGiftUnlocked) return;
      bigGiftUnlocked = true;
      audio.playUnlock();
      progressBadgeEl.textContent = config.scene2.bigGift.unlockedBadgeText;
      snowmanTextEl.textContent = config.scene2.bigGift.unlockedSnowmanMsg;
      snowmanDismissed = false;
      snowmanBubble.classList.remove("hidden");
      showToast("Đã mở khóa hộp quà lớn ở giữa! Chạm vào để khám phá nhé ✨");
    }

    // Bong bóng thoại người tuyết với nút ×
    let snowmanMsgIdx = 0;
    let snowmanDismissed = false;
    let snowmanTimer = 0;

    function showSnowmanMessage(idx) {
      const msgs = config.scene2.snowmanMessages;
      snowmanMsgIdx = idx % msgs.length;
      snowmanTextEl.textContent = msgs[snowmanMsgIdx];
      snowmanDismissed = false;
      snowmanBubble.classList.remove("hidden");
    }

    const onSnowmanClose = () => {
      snowmanDismissed = true;
      snowmanBubble.classList.add("hidden");
    };
    snowmanCloseBtn.addEventListener("click", onSnowmanClose);

    // Raycast hover & click cho hộp quà, ảnh trên cây thông & người tuyết
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let hoveredGiftIdx = -1;

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e) => {
      if (stage !== "main") return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactiveTargets, true);
      hoveredGiftIdx = -1;
      bigGiftHovered = false;
      if (hits.length > 0 && !bigGiftEntering) {
        const ud = hits[0].object.userData;
        if (ud.isBigGift) {
          bigGiftHovered = true;
          renderer.domElement.style.cursor = "pointer";
        } else if (typeof ud.giftIndex === "number") {
          hoveredGiftIdx = ud.giftIndex;
          renderer.domElement.style.cursor = "pointer";
        } else if (ud.photoData || ud.isSnowman) {
          renderer.domElement.style.cursor = "pointer";
        } else {
          renderer.domElement.style.cursor = "grab";
        }
      } else {
        renderer.domElement.style.cursor = "grab";
      }
    };

    const onPointerUp = (e) => {
      if (stage !== "main" || bigGiftEntering || e.target !== renderer.domElement) return;
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactiveTargets, true);
      if (hits.length === 0) return;
      const ud = hits[0].object.userData;

      if (ud.isBigGift) {
        if (!bigGiftUnlocked) {
          audio.playError();
          bigGiftShakeTime = 0.45;
          const msg = config.scene2.bigGift.lockedToast
            .replace("{opened}", String(openedGiftIds.size))
            .replace("{total}", String(config.scene2.gifts.length));
          showToast(msg);
          return;
        }
        // Đã mở hết 4 hộp nhỏ -> bay vút vào trong hộp quà to sang Map 3
        bigGiftEntering = true;
        controls.enabled = false;
        s2Hud.classList.add("hidden");
        snowmanBubble.classList.add("hidden");
        audio.playGiftOpen();
        setTimeout(() => {
          if (!disposed && onEnterMap3) onEnterMap3();
        }, 1250);
        return;
      }

      if (typeof ud.giftIndex === "number") {
        const item = giftControllers[ud.giftIndex];
        item.opened = true;
        openedGiftIds.add(item.cfg.id);
        if (!bigGiftUnlocked) {
          openedCountEl.textContent = String(openedGiftIds.size);
        }
        audio.playGiftOpen();

        if (item.cfg.type === "letter") {
          onOpenLetter(item.cfg);
        } else if (item.cfg.type === "bouquet") {
          if (onOpenBouquet) onOpenBouquet(item.cfg);
        } else {
          onOpenMemory(item.cfg);
        }

        if (openedGiftIds.size >= config.scene2.gifts.length && !bigGiftUnlocked) {
          setTimeout(() => {
            if (!disposed) unlockBigGift();
          }, 420);
        }
      } else if (ud.photoData) {
        audio.playSparkle();
        onOpenPhoto(ud.photoData);
      } else if (ud.isSnowman) {
        audio.playSparkle();
        showSnowmanMessage(snowmanMsgIdx + 1);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      const w = mountEl.clientWidth || window.innerWidth;
      const h = mountEl.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      if (stage === "passcode") resizeSnow2D();
    };
    window.addEventListener("resize", onResize);

    const projVec = new THREE.Vector3();
    let rafId = 0;
    let prev = performance.now();
    let elapsed = 0;

    function animate(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      elapsed += dt;

      skyCtrl.update(elapsed, 1.0);
      snowfall.update(dt, elapsed, null, 0.35);

      if (stage === "star-intro") {
        heroStar.update(elapsed);
        camera.position.lerp(new THREE.Vector3(0, 4.2, 9.2), Math.min(1, dt * 1.8));
        camera.lookAt(0, 4.2, 0);
      } else if (stage === "main") {
        treeCtrl.update(elapsed, 1.0);
        snowman.update(elapsed);

        giftControllers.forEach((g, idx) => {
          g.ctrl.update(dt, elapsed, idx === hoveredGiftIdx);
          if (g.opened && g.lidAnim < 1) {
            g.lidAnim = Math.min(1, g.lidAnim + dt * 3.0);
            const baseH = idx === 0 ? 0.95 : 0.82;
            g.ctrl.lid.position.y = baseH + g.lidAnim * 0.45;
            g.ctrl.lid.rotation.x = -g.lidAnim * 0.55;
          }
        });

        // Cập nhật hộp quà to ở giữa & ổ khóa
        bigGift.update(dt, elapsed, bigGiftHovered && bigGiftUnlocked && !bigGiftEntering);
        if (bigGiftShakeTime > 0) {
          bigGiftShakeTime = Math.max(0, bigGiftShakeTime - dt);
          bigGift.group.position.x = bigGiftPos.x + Math.sin(bigGiftShakeTime * 55) * 0.1;
          padlock.group.position.x = bigGiftPos.x + Math.sin(bigGiftShakeTime * 55) * 0.1;
        } else {
          bigGift.group.position.x = bigGiftPos.x;
        }

        if (!bigGiftUnlocked) {
          padlock.update(elapsed);
        } else if (padlockDissolve < 1) {
          padlockDissolve = Math.min(1, padlockDissolve + dt * 2.2);
          const s = Math.max(0.001, 1 - padlockDissolve);
          padlock.group.scale.setScalar(s);
          padlock.group.rotation.y += dt * 10;
          padlock.group.position.y += dt * 1.4;
          if (padlockDissolve >= 1) padlock.group.visible = false;
        }

        if (bigGiftEntering) {
          bigGiftEnterProgress = Math.min(1, bigGiftEnterProgress + dt * 0.9);
          bigGift.lid.position.y = 1.4 + Math.min(1, bigGiftEnterProgress * 2.4) * 1.1;
          bigGift.lid.rotation.x = -Math.min(1, bigGiftEnterProgress * 2.4) * 1.45;
          const insideTarget = new THREE.Vector3(bigGiftPos.x, 1.15, bigGiftPos.z);
          camera.position.lerp(insideTarget, Math.min(1, dt * 4.2));
          camera.lookAt(bigGiftPos.x, 0.55, bigGiftPos.z);
          camera.fov = THREE.MathUtils.lerp(48, 82, bigGiftEnterProgress);
          camera.updateProjectionMatrix();
        } else {
          // Tự chuyển lời thoại người tuyết sau mỗi 4.5s nếu chưa bị tắt
          if (!snowmanDismissed) {
            snowmanTimer += dt;
            if (snowmanTimer > 4.5) {
              snowmanTimer = 0;
              showSnowmanMessage(snowmanMsgIdx + 1);
            }
            projVec.copy(snowman.group.position);
            projVec.y += 4.65;
            projVec.project(camera);
            if (projVec.z <= 1) {
              const sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
              const sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
              snowmanBubble.style.left = `${sx}px`;
              snowmanBubble.style.top = `${sy}px`;
              snowmanBubble.classList.remove("hidden");
            } else {
              snowmanBubble.classList.add("hidden");
            }
          }

          controls.update();
          camera.position.y = Math.max(1.0, camera.position.y);
        }
      }

      composer.render();
    }

    rafId = requestAnimationFrame(animate);

    webglState = {
      enterMainView() {
        heroStar.group.visible = false;
        mainGroup.visible = true;
        camera.position.set(0.5, 6.2, 16.5);
        controls.target.set(0.6, 4.4, 0);
        controls.enabled = true;
        controls.update();
        showSnowmanMessage(0);
      },
      dispose() {
        cancelAnimationFrame(rafId);
        snowmanCloseBtn.removeEventListener("click", onSnowmanClose);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("resize", onResize);

        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m.map) m.map.dispose();
              m.dispose();
            });
          }
        });
        controls.dispose();
        composer.dispose();
        renderer.dispose();
        mountEl.innerHTML = "";
      },
    };
  }

  if (skipPasscode) {
    passScreen.classList.add("hidden");
    cancelAnimationFrame(snow2DRaf);
    initWebGLScene2();
    switchToMainStage();
  }

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(snow2DRaf);
      if (toastTimer) clearTimeout(toastTimer);
      toastEl.classList.add("hidden");
      starTimers.forEach((t) => clearTimeout(t));
      keypadGrid.removeEventListener("click", onKeypadClick);
      window.removeEventListener("keydown", onPassKeyDown);
      backFromLockBtn.removeEventListener("click", onBackClick);
      backToWorldBtn.removeEventListener("click", onBackClick);
      skipStarBtn.removeEventListener("click", onSkipStar);

      passScreen.classList.add("hidden");
      starOverlay.classList.add("hidden");
      s2Hud.classList.add("hidden");
      snowmanBubble.classList.add("hidden");

      if (webglState) {
        webglState.dispose();
        webglState = null;
      }
    },
  };
}
