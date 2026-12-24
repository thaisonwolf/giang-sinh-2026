import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import {
  createSkyAndMoon,
  createSnowfall,
  createPineTree,
  createGiantChristmasTree,
  createSnowman,
  createGiftBox,
  createChibiCharacter,
  createLamppost,
  createChristmasArch,
  createSnowFence,
  createWinterBench,
  createMagicFireflies,
  createCandyCane,
  createPhotoBillboard,
} from "./christmas-assets.js?v=20261224";
import { loadPhotoTexture } from "./photos.js";

// ============================================================================
// TRANG 1: MAP TUYẾT TRẮNG 3D ĐI DẠO (ĐÊM TUYẾT DÀY -> CÂY THÔNG CỰC QUANG RỰC RỠ)
// ============================================================================

export function mountScene1({ mountEl, config, audio, onOpenPhoto, onTriggerTransition }) {
  const hudEl = document.getElementById("scene1-hud");
  const panelTitleEl = document.getElementById("s1-panel-title");
  const controlsPanelEl = document.getElementById("controls-panel");
  const toggleControlsBtn = document.getElementById("toggle-controls-btn");
  const giftInteractBtn = document.getElementById("gift-interact-btn");
  const companionAnchorEl = document.getElementById("companion-anchor");
  const companionNametagEl = document.getElementById("companion-nametag");
  const companionBubbleTextEl = document.getElementById("companion-bubble-text");
  const playerNametagEl = document.getElementById("player-nametag");
  const snowmanBubbleEl = document.getElementById("s1-snowman-bubble");
  const snowmanBubbleTextEl = document.getElementById("s1-snowman-bubble-text");
  const joystickEl = document.getElementById("touch-joystick");
  const joystickKnobEl = document.getElementById("joystick-knob");

  hudEl.classList.remove("hidden");
  panelTitleEl.textContent = config.scene1.panelTitle;
  giftInteractBtn.textContent = config.scene1.giftPromptText;
  companionNametagEl.textContent = config.scene1.companionName || "Sion";
  playerNametagEl.textContent = config.scene1.playerName || "Bé Ỉn 🐽";

  const isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  if (isTouchDevice || window.innerWidth <= 860) {
    joystickEl.classList.add("visible");
  }

  const width = mountEl.clientWidth || window.innerWidth;
  const height = mountEl.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  mountEl.innerHTML = "";
  mountEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const darkFogColor = new THREE.Color(0x040918);
  const brightFogColor = new THREE.Color(0x132854);
  scene.fog = new THREE.FogExp2(darkFogColor.getHex(), 0.017);

  const camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 260);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.3, 0.96);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Ánh sáng động: tối huyền bí ở đầu đường, bừng sáng rực rỡ khi lại gần cây thông
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x7da2cf, 0.28);
  scene.add(hemiLight);

  const moonDirLight = new THREE.DirectionalLight(0xfff5dc, 0.24);
  moonDirLight.position.set(36, 48, 28);
  moonDirLight.castShadow = true;
  moonDirLight.shadow.mapSize.set(2048, 2048);
  moonDirLight.shadow.camera.near = 5;
  moonDirLight.shadow.camera.far = 140;
  const sBound = 48;
  moonDirLight.shadow.camera.left = -sBound;
  moonDirLight.shadow.camera.right = sBound;
  moonDirLight.shadow.camera.top = sBound;
  moonDirLight.shadow.camera.bottom = -sBound;
  scene.add(moonDirLight);

  // Bầu trời cực quang đa lớp + trăng sao
  const skyCtrl = createSkyAndMoon(scene, {
    radius: 170,
    moonPos: new THREE.Vector3(50, 56, -78),
  });

  // Tuyết rơi động (đầu đường 4200 bông dày, gần cây thông dịu lại)
  const snowfall = createSnowfall(4200, { x: 75, y: 38, z: 75 });
  scene.add(snowfall.points);

  // Mặt đất tuyết trắng
  function getSnowHeight(x, z) {
    const distCenter = Math.hypot(x, z);
    const distPath = Math.abs(x - Math.sin(z * 0.09) * 3.5);
    const flatMask = THREE.MathUtils.smoothstep(Math.min(distCenter, distPath + 6), 10, 24);
    const hill =
      (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 1.4 +
        Math.sin(x * 0.17 + z * 0.12) * 0.55) *
      flatMask;
    return Math.max(0, hill);
  }

  const groundGeo = new THREE.PlaneGeometry(180, 180, 96, 96);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getSnowHeight(x, z));
  }
  groundGeo.computeVertexNormals();

  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      color: 0xb8cae2,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Lối đi tuyết uốn lượn từ đầu đường (z=40) vào quảng trường (z=0)
  function getPathX(z) {
    return Math.sin(z * 0.09) * 3.5 * THREE.MathUtils.smoothstep(z, 8, 22);
  }

  const trailMat = new THREE.MeshStandardMaterial({
    color: 0xb2c6e0,
    roughness: 0.92,
  });
  for (let z = 40; z >= 7; z -= 1.4) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.06, 12), trailMat);
    stone.position.set(getPathX(z), 0.04, z);
    stone.receiveShadow = true;
    scene.add(stone);
  }

  // Quảng trường tuyết tròn lớn quanh cây thông khổng lồ
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(13.2, 13.8, 0.08, 42),
    new THREE.MeshStandardMaterial({
      color: 0xc2d3e9,
      roughness: 0.94,
    })
  );
  plaza.position.set(0, 0.03, 0);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // ==========================================================================
  // TRUNG TÂM MAP: CÂY THÔNG KHỔNG LỒ GẤP RƯỠI + ĐOM ĐÓM + QUÀ + NGƯỜI TUYẾT + GHẾ
  // ==========================================================================
  const giantTree = createGiantChristmasTree({ scale: 1.78 });
  giantTree.group.position.set(0, 0, 0);
  scene.add(giantTree.group);

  const fireflies = createMagicFireflies(120, 16);
  scene.add(fireflies.points);

  // Người tuyết đứng bên phải cây thông lớn
  const centerSnowman = createSnowman(1.26);
  centerSnowman.group.position.set(7.0, 0, 4.6);
  centerSnowman.group.lookAt(1.2, 0, 14);
  scene.add(centerSnowman.group);

  // Ghế gỗ đôi mùa đông bên trái quảng trường
  const winterBench = createWinterBench();
  winterBench.position.set(-8.2, 0, 3.2);
  winterBench.rotation.y = 0.72;
  scene.add(winterBench);

  // 5 hộp quà trang trí quanh gốc cây thông lớn
  const decorGifts = [
    { x: -4.4, z: 4.5, rot: 0.4, w: 1.25, h: 1.05, d: 1.25, box: "#2563eb", rib: "#f8fafc" },
    { x: -5.6, z: -1.8, rot: -0.3, w: 1.4, h: 1.15, d: 1.2, box: "#16a34a", rib: "#fde047" },
    { x: 4.8, z: -3.2, rot: 0.55, w: 1.3, h: 1.05, d: 1.3, box: "#f59e0b", rib: "#be123c" },
    { x: 2.5, z: 6.2, rot: -0.25, w: 1.05, h: 0.88, d: 1.05, box: "#ec4899", rib: "#ffffff" },
    { x: -2.0, z: -5.8, rot: 0.2, w: 1.45, h: 1.2, d: 1.25, box: "#7c3aed", rib: "#fde047" },
  ];
  decorGifts.forEach((g) => {
    const box = createGiftBox({
      width: g.w,
      height: g.h,
      depth: g.d,
      boxColor: g.box,
      ribbonColor: g.rib,
    });
    box.group.position.set(g.x, 0, g.z);
    box.group.rotation.y = g.rot;
    scene.add(box.group);
  });

  // HỘP QUÀ CHÍNH ĐỂ MỞ CHUYỂN CẢNH SANG TRANG 2
  const heroGift = createGiftBox({
    width: 1.75,
    height: 1.48,
    depth: 1.75,
    boxColor: "#e11d48",
    ribbonColor: "#fde047",
    hero: true,
  });
  heroGift.group.position.set(0, 0, 7.6);
  heroGift.group.userData.isHeroGift = true;
  heroGift.group.traverse((child) => {
    child.userData.isHeroGift = true;
  });
  scene.add(heroGift.group);

  // ==========================================================================
  // TRANG TRÍ LỐI MÒN: CỔNG VÒM, 2 HÀNG ĐÈN ĐƯỜNG, HÀNG RÀO TUYẾT, KẸO GẬY & ẢNH
  // ==========================================================================
  // Cổng vòm Giáng Sinh chào đón ở đầu đường
  const arch = createChristmasArch();
  arch.position.set(getPathX(34.5), 0, 34.5);
  scene.add(arch);

  // 2 hàng đèn đường tỏa sáng đối xứng 2 bên lối mòn + hàng rào gỗ phủ tuyết
  const lampZs = [33, 26, 19, 12];
  lampZs.forEach((z, idx) => {
    const px = getPathX(z);
    // Đặt 1 PointLight cho mỗi cặp đèn (xen kẽ trái/phải) để đường sáng rực mà vẫn nhẹ GPU
    const leftLamp = createLamppost({ withLight: idx % 2 === 0 });
    leftLamp.position.set(px - 3.65, 0, z);
    scene.add(leftLamp);

    const rightLamp = createLamppost({ withLight: idx % 2 === 1 });
    rightLamp.position.set(px + 3.65, 0, z);
    scene.add(rightLamp);

    if (idx < lampZs.length - 1) {
      const midZ = z - 3.5;
      const midPx = getPathX(midZ);
      [-1, 1].forEach((side) => {
        const fence = createSnowFence(5.2);
        fence.position.set(midPx + side * 3.8, 0, midZ);
        scene.add(fence);
      });
    }

    const candySide = idx % 2 === 0 ? -1 : 1;
    const candy = createCandyCane(1.1);
    candy.position.set(px + candySide * 2.75, 0, z + 1.6);
    candy.rotation.y = candySide * 0.55;
    scene.add(candy);
  });

  // Rừng 72 cây thông phủ tuyết bao quanh khu rừng
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const dist = 18 + Math.random() * 52;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;

    const pathX = getPathX(z);
    if (z > -2 && z < 45 && Math.abs(x - pathX) < 6.8) continue;
    if (Math.hypot(x, z) < 16.0) continue;

    const scale = 0.9 + Math.random() * 1.15;
    const tree = createPineTree(scale, true);
    tree.position.set(x, getSnowHeight(x, z) - 0.1, z);
    tree.rotation.y = Math.random() * Math.PI * 2;
    scene.add(tree);
  }

  // 5 khung ảnh kỷ niệm dọc lối đi
  const clickableObjects = [heroGift.group];
  config.scene1.pathPhotos.forEach((item, idx) => {
    const z = 32 - idx * 4.8;
    const side = idx % 2 === 0 ? 1 : -1;
    const px = getPathX(z);
    const tex = loadPhotoTexture(item.src, item.title);
    const billboard = createPhotoBillboard(item, tex);
    billboard.position.set(px + side * 4.35, 0, z);
    billboard.lookAt(px, 1.5, z + 3.8);
    scene.add(billboard);
    clickableObjects.push(billboard);
  });

  // ==========================================================================
  // 2 NHÂN VẬT CHIBI GIỐNG ẢNH THẬT CẦM ĐÈN LỒNG PHÁT SÁNG
  // ==========================================================================
  const player = createChibiCharacter({ gender: "girl" });
  player.group.position.set(0, 0, 39.5);
  scene.add(player.group);

  const companion = createChibiCharacter({ gender: "boy" });
  companion.group.position.set(1.25, 0, 36.8);
  scene.add(companion.group);

  const companionWaypoints = [
    new THREE.Vector3(1.2, 0, 31.5),
    new THREE.Vector3(-1.3, 0, 23.5),
    new THREE.Vector3(1.3, 0, 15.5),
    new THREE.Vector3(-2.8, 0, 8.2),
  ];
  let waypointIdx = 0;
  let companionArrived = false;
  let companionLineIdx = 0;
  let lastLineSwitch = 0;

  // ==========================================================================
  // ĐIỀU KHIỂN CAMERA, BÀN PHÍM & JOYSTICK
  // ==========================================================================
  const keys = new Set();
  const joyVec = { x: 0, y: 0 };
  let camYaw = 0;
  let camPitch = 0.22;
  let camDist = 11.4;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let dragMoved = false;
  let giftTriggering = false;
  let giftOpenAnim = 0;
  let magicFactor = 0;

  function updateCamera(dt) {
    if (giftTriggering) {
      const targetPos = new THREE.Vector3(0, 2.5, 12.6);
      camera.position.lerp(targetPos, Math.min(1, dt * 4));
      camera.lookAt(0, 1.4, 7.6);
      return;
    }

    const p = player.group.position;
    const lookLift = camPitch < 0 ? Math.sin(-camPitch) * camDist * 1.45 : 0;
    const offsetX = Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const offsetZ = Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    const rawOffsetY = camPitch >= 0
      ? Math.sin(camPitch) * camDist + 1.9
      : 1.9 + Math.sin(camPitch) * camDist * 0.35;
    const groundAtCam = getSnowHeight(p.x + offsetX, p.z + offsetZ);
    const camY = Math.max(groundAtCam + 0.85, p.y + rawOffsetY);

    const desired = new THREE.Vector3(p.x + offsetX, camY, p.z + offsetZ);
    camera.position.lerp(desired, Math.min(1, dt * 8));
    camera.lookAt(p.x, p.y + 1.85 + lookLift, p.z);
  }
  updateCamera(1);

  const onCollapseClick = () => {
    controlsPanelEl.classList.toggle("collapsed");
    toggleControlsBtn.textContent = controlsPanelEl.classList.contains("collapsed") ? "+" : "−";
  };
  toggleControlsBtn.addEventListener("click", onCollapseClick);

  const onKeyDown = (e) => {
    keys.add(e.code);
    if (e.code === "KeyE" && !giftTriggering) {
      const dist = player.group.position.distanceTo(heroGift.group.position);
      if (dist < 7.6) {
        triggerOpenHeroGift();
      }
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const onPointerDown = (e) => {
    if (e.target !== renderer.domElement) return;
    isDragging = true;
    dragMoved = false;
    dragStart = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > 4) dragMoved = true;
    camYaw -= dx * 0.0055;
    camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, -0.58, 0.92);
    dragStart = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (dragMoved || giftTriggering || e.target !== renderer.domElement) return;

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(clickableObjects, true);
    if (hits.length > 0) {
      const hitObj = hits[0].object;
      if (hitObj.userData.isHeroGift) {
        triggerOpenHeroGift();
      } else if (hitObj.userData.photoData) {
        audio.playSparkle();
        onOpenPhoto(hitObj.userData.photoData);
      }
    }
  };

  const onWheel = (e) => {
    camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.006, 4.8, 26);
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: true });

  // Joystick cảm ứng
  let joyActiveId = null;
  const maxJoyRadius = 36;

  const updateJoystick = (clientX, clientY) => {
    const rect = joystickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) {
      dx = (dx / dist) * maxJoyRadius;
      dy = (dy / dist) * maxJoyRadius;
    }
    joystickKnobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    joyVec.x = dx / maxJoyRadius;
    joyVec.y = dy / maxJoyRadius;
  };

  const onJoyStart = (e) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    joyActiveId = touch.identifier;
    updateJoystick(touch.clientX, touch.clientY);
  };
  const onJoyMove = (e) => {
    if (joyActiveId === null) return;
    for (const touch of e.changedTouches) {
      if (touch.identifier === joyActiveId) {
        updateJoystick(touch.clientX, touch.clientY);
      }
    }
  };
  const onJoyEnd = (e) => {
    for (const touch of e.changedTouches) {
      if (touch.identifier === joyActiveId) {
        joyActiveId = null;
        joyVec.x = 0;
        joyVec.y = 0;
        joystickKnobEl.style.transform = "translate(-50%, -50%)";
      }
    }
  };

  joystickEl.addEventListener("touchstart", onJoyStart, { passive: false });
  window.addEventListener("touchmove", onJoyMove, { passive: true });
  window.addEventListener("touchend", onJoyEnd);

  const onGiftButtonClick = () => {
    if (!giftTriggering) triggerOpenHeroGift();
  };
  giftInteractBtn.addEventListener("click", onGiftButtonClick);

  function triggerOpenHeroGift() {
    if (giftTriggering) return;
    giftTriggering = true;
    giftInteractBtn.classList.add("hidden");
    audio.playGiftOpen();
    setTimeout(() => {
      onTriggerTransition();
    }, 1150);
  }

  const projVec = new THREE.Vector3();
  function projectBubble(worldPos, el, offsetY = 2.4) {
    projVec.copy(worldPos);
    projVec.y += offsetY;
    projVec.project(camera);
    if (projVec.z > 1) {
      el.classList.add("hidden");
      return;
    }
    const sx = THREE.MathUtils.clamp(
      (projVec.x * 0.5 + 0.5) * window.innerWidth,
      174,
      Math.max(174, window.innerWidth - 174)
    );
    const sy = THREE.MathUtils.clamp(
      (-projVec.y * 0.5 + 0.5) * window.innerHeight,
      78,
      Math.max(78, window.innerHeight - 30)
    );
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.classList.remove("hidden");
  }

  const onResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  };
  window.addEventListener("resize", onResize);

  let rafId = 0;
  let prevTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    elapsed += dt;

    // 1. Di chuyển nhân vật Bé Ỉn
    let moveForward = 0;
    let moveRight = 0;
    if (!giftTriggering) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) moveForward += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) moveForward -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) moveRight -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) moveRight += 1;
      moveRight += joyVec.x;
      moveForward -= joyVec.y;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    const isRunning = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const walkSpeed = isRunning ? 9.5 : 5.8;

    let playerSpeed = 0;
    if (inputLen > 0.08) {
      const nf = moveForward / Math.max(1, inputLen);
      const nr = moveRight / Math.max(1, inputLen);
      const forwardX = -Math.sin(camYaw);
      const forwardZ = -Math.cos(camYaw);
      const rightX = Math.cos(camYaw);
      const rightZ = -Math.sin(camYaw);

      const dirX = forwardX * nf + rightX * nr;
      const dirZ = forwardZ * nf + rightZ * nr;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      const vx = (dirX / dirLen) * walkSpeed;
      const vz = (dirZ / dirLen) * walkSpeed;

      player.group.position.x = THREE.MathUtils.clamp(player.group.position.x + vx * dt, -58, 58);
      player.group.position.z = THREE.MathUtils.clamp(player.group.position.z + vz * dt, -58, 58);

      // Không đi xuyên thân cây thông khổng lồ
      const distTree = Math.hypot(player.group.position.x, player.group.position.z);
      if (distTree < 4.5) {
        const pushAngle = Math.atan2(player.group.position.z, player.group.position.x);
        player.group.position.x = Math.cos(pushAngle) * 4.5;
        player.group.position.z = Math.sin(pushAngle) * 4.5;
      }

      player.group.rotation.y = Math.atan2(vx, vz);
      playerSpeed = walkSpeed;
    }
    player.group.position.y = getSnowHeight(player.group.position.x, player.group.position.z);

    // 2. Hệ thống ánh sáng & tuyết rơi chuyển biến theo khoảng cách tới cây thông
    const distToCenter = Math.hypot(player.group.position.x, player.group.position.z);
    const targetMagic = THREE.MathUtils.smoothstep(40 - distToCenter, 0, 27);
    magicFactor += (targetMagic - magicFactor) * Math.min(1, dt * 2.8);

    hemiLight.intensity = THREE.MathUtils.lerp(0.18, 0.42, magicFactor);
    moonDirLight.intensity = THREE.MathUtils.lerp(0.15, 0.36, magicFactor);
    scene.fog.color.copy(darkFogColor).lerp(brightFogColor, magicFactor);
    scene.fog.density = THREE.MathUtils.lerp(0.0175, 0.0072, magicFactor);
    bloomPass.strength = THREE.MathUtils.lerp(0.18, 0.42, magicFactor);

    const lanternBase = THREE.MathUtils.lerp(3.2, 1.6, magicFactor);
    const snowDensity = THREE.MathUtils.lerp(1.0, 0.32, magicFactor);

    player.animate(elapsed, playerSpeed, giftTriggering, lanternBase);
    projectBubble(player.group.position, playerNametagEl, 2.38);

    // 3. Bạn nam dẫn đường (Sion) + tag tên + bong bóng thoại
    let compSpeed = 0;
    if (!companionArrived) {
      const wp = companionWaypoints[waypointIdx];
      const distToPlayer = companion.group.position.distanceTo(player.group.position);
      const distToWp = companion.group.position.distanceTo(wp);

      if (distToPlayer < 12.0) {
        const dx = wp.x - companion.group.position.x;
        const dz = wp.z - companion.group.position.z;
        const step = Math.min(distToWp, 4.9 * dt);
        companion.group.position.x += (dx / (distToWp || 1)) * step;
        companion.group.position.z += (dz / (distToWp || 1)) * step;
        companion.group.rotation.y = Math.atan2(dx, dz);
        compSpeed = 4.9;

        if (distToWp < 0.45) {
          if (waypointIdx < companionWaypoints.length - 1) {
            waypointIdx += 1;
          } else {
            companionArrived = true;
          }
        }
      } else {
        const dx = player.group.position.x - companion.group.position.x;
        const dz = player.group.position.z - companion.group.position.z;
        companion.group.rotation.y = Math.atan2(dx, dz);
      }
    } else {
      const dx = player.group.position.x - companion.group.position.x;
      const dz = player.group.position.z - companion.group.position.z;
      companion.group.rotation.y = Math.atan2(dx, dz);
    }
    companion.group.position.y = getSnowHeight(
      companion.group.position.x,
      companion.group.position.z
    );
    companion.animate(elapsed, compSpeed, companionArrived, lanternBase);

    const distGift = player.group.position.distanceTo(heroGift.group.position);

    const lines = config.scene1.companionLines;
    if (companionArrived || distGift < 9.5) {
      companionLineIdx = lines.length - 1;
    } else if (lines.length > 2 && elapsed - lastLineSwitch > 4.6) {
      companionLineIdx = Math.min(lines.length - 2, companionLineIdx + 1);
      lastLineSwitch = elapsed;
    } else {
      companionLineIdx = 0;
    }
    companionBubbleTextEl.textContent = lines[companionLineIdx] || "";
    projectBubble(companion.group.position, companionAnchorEl, 2.38);

    // Bong bóng người tuyết khi tới gần quảng trường
    const distSnowman = player.group.position.distanceTo(centerSnowman.group.position);
    if (distSnowman < 16 && !giftTriggering) {
      snowmanBubbleTextEl.textContent = config.scene1.snowmanHint;
      projectBubble(centerSnowman.group.position, snowmanBubbleEl, 4.9);
    } else {
      snowmanBubbleEl.classList.add("hidden");
    }

    // 4. Hộp quà chính
    if (distGift < 7.6 && !giftTriggering) {
      giftInteractBtn.classList.remove("hidden");
    } else {
      giftInteractBtn.classList.add("hidden");
    }

    if (giftTriggering) {
      giftOpenAnim = Math.min(1, giftOpenAnim + dt * 2.2);
      heroGift.lid.position.y = 1.48 + giftOpenAnim * 0.85;
      heroGift.lid.rotation.x = -giftOpenAnim * 0.75;
    }

    // 5. Cập nhật bầu trời cực quang, tuyết, cây thông khổng lồ & đom đóm
    skyCtrl.update(elapsed, magicFactor);
    snowfall.update(dt, elapsed, player.group.position, snowDensity);
    giantTree.update(elapsed, magicFactor);
    fireflies.update(elapsed, magicFactor);
    centerSnowman.update(elapsed);
    heroGift.update(dt, elapsed, distGift < 7.6);
    updateCamera(dt);

    composer.render();
  }

  rafId = requestAnimationFrame(animate);

  return {
    dispose() {
      cancelAnimationFrame(rafId);
      hudEl.classList.add("hidden");
      giftInteractBtn.classList.add("hidden");
      companionAnchorEl.classList.add("hidden");
      playerNametagEl.classList.add("hidden");
      snowmanBubbleEl.classList.add("hidden");
      joystickEl.classList.remove("visible");

      toggleControlsBtn.removeEventListener("click", onCollapseClick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      joystickEl.removeEventListener("touchstart", onJoyStart);
      window.removeEventListener("touchmove", onJoyMove);
      window.removeEventListener("touchend", onJoyEnd);
      giftInteractBtn.removeEventListener("click", onGiftButtonClick);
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
      composer.dispose();
      renderer.dispose();
      mountEl.innerHTML = "";
    },
  };
}
