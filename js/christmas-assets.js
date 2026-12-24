import * as THREE from "three";

// ============================================================================
// THƯ VIỆN ĐỒ HỌA 3D GIÁNG SINH CAO CẤP (CỰC QUANG, CHIBI GIỐNG ẢNH, ĐÈN LỒNG)
// ============================================================================

let cachedSoftCircleTex = null;
function createSoftCircleTexture(size = 64) {
  if (cachedSoftCircleTex && size === 64) return cachedSoftCircleTex;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.42, "rgba(255,255,255,0.75)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (size === 64) cachedSoftCircleTex = tex;
  return tex;
}

export function createStarGeometry(outerR = 1, innerR = 0.44, depth = 0.24) {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = -Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: outerR * 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createSkyAndMoon(scene, options = {}) {
  const { radius = 170, moonPos = new THREE.Vector3(50, 56, -78) } = options;
  const group = new THREE.Group();

  // Vòm trời chuyển sắc từ đêm sâu sang chân trời huyền ảo
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color("#04091a") },
      uMid: { value: new THREE.Color("#0d1e42") },
      uHorizon: { value: new THREE.Color("#1d3a6b") },
      uMagic: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform float uMagic;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.05, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.88, h));
        col *= mix(0.55, 1.12, uMagic);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), skyMat));

  // Trường sao lấp lánh
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.12 + Math.random() * 0.88);
    const r = radius * 0.92;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff8dc,
    size: 0.95,
    map: createSoftCircleTexture(64),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 3 dải Cực Quang (Aurora Borealis) đa màu sắc uốn lượn rực rỡ (thấp vừa tầm nhìn từ mặt đất)
  const auroraSpecs = [
    {
      pos: new THREE.Vector3(-6, 32, -72),
      rotY: 0.14,
      rotX: 0.24,
      scale: [175, 28],
      c1: new THREE.Color("#2ef2b8"),
      c2: new THREE.Color("#38e8ff"),
      speed: 0.55,
      phase: 0.0,
    },
    {
      pos: new THREE.Vector3(16, 38, -58),
      rotY: -0.22,
      rotX: 0.3,
      scale: [155, 24],
      c1: new THREE.Color("#38e8ff"),
      c2: new THREE.Color("#a855f7"),
      speed: 0.45,
      phase: 2.1,
    },
    {
      pos: new THREE.Vector3(-24, 30, -52),
      rotY: 0.42,
      rotX: 0.26,
      scale: [145, 22],
      c1: new THREE.Color("#34d399"),
      c2: new THREE.Color("#f472b6"),
      speed: 0.62,
      phase: 4.3,
    },
  ];

  const auroraMats = [];
  auroraSpecs.forEach((spec) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1.0 },
        uColorA: { value: spec.c1 },
        uColorB: { value: spec.c2 },
        uPhase: { value: spec.phase },
        uSpeed: { value: spec.speed },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uPhase;
        uniform float uSpeed;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float t = uTime * uSpeed + uPhase;
          p.y += sin(p.x * 0.065 + t) * 5.2 + cos(p.x * 0.13 - t * 0.7) * 2.4;
          p.z += cos(p.x * 0.05 + t * 0.8) * 7.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uPhase;
        varying vec2 vUv;
        void main() {
          float curtain = 0.55 + 0.45 * sin(vUv.x * 24.0 + uTime * 0.7 + uPhase);
          float shimmer = 0.65 + 0.35 * cos(vUv.x * 42.0 - uTime * 1.15);
          float edgeX = sin(vUv.x * 3.14159);
          float edgeY = pow(sin(vUv.y * 3.14159), 1.35) * (1.0 - vUv.y * 0.35);
          float alpha = edgeX * edgeY * curtain * shimmer * 0.58 * uIntensity;
          vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(vUv.x * 6.0 + uTime * 0.4 + uPhase));
          col *= (1.15 + 0.5 * uIntensity);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.scale[0], spec.scale[1], 48, 8), mat);
    mesh.position.copy(spec.pos);
    mesh.rotation.set(spec.rotX, spec.rotY, 0);
    group.add(mesh);
    auroraMats.push(mat);
  });

  // Mặt trăng tròn tỏa sáng dịu
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(6.0, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff6d6 })
  );
  moonMesh.position.copy(moonPos);
  group.add(moonMesh);

  const haloMat = new THREE.SpriteMaterial({
    map: createSoftCircleTexture(128),
    color: 0xffeeb3,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(28, 28, 1);
  halo.position.copy(moonPos);
  group.add(halo);

  scene.add(group);

  return {
    group,
    update(time, magicFactor = 1.0) {
      const m = THREE.MathUtils.clamp(magicFactor, 0, 1);
      skyMat.uniforms.uMagic.value = m;
      const auroraLevel = THREE.MathUtils.lerp(0.18, 0.85, m);
      for (const mat of auroraMats) {
        mat.uniforms.uTime.value = time;
        mat.uniforms.uIntensity.value = auroraLevel;
      }
      starMat.opacity = THREE.MathUtils.lerp(0.55, 0.96, m);
      stars.rotation.y = time * 0.008;
    },
  };
}

export function createSnowfall(count = 4200, bounds = { x: 80, y: 40, z: 80 }) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * bounds.x * 2;
    positions[i * 3 + 1] = Math.random() * bounds.y;
    positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.z * 2;
    speeds[i] = 2.1 + Math.random() * 3.4;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.46,
    map: createSoftCircleTexture(64),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);

  return {
    points,
    update(dt, time, centerPos = null, densityRatio = 0.35) {
      const ratio = THREE.MathUtils.clamp(densityRatio, 0.18, 1.0);
      const activeCount = Math.max(200, Math.floor(count * ratio));
      geo.setDrawRange(0, activeCount);

      const speedMul = THREE.MathUtils.lerp(0.9, 1.45, ratio);
      const windMul = THREE.MathUtils.lerp(0.65, 1.5, ratio);
      mat.size = THREE.MathUtils.lerp(0.42, 0.54, ratio);

      const posAttr = geo.getAttribute("position");
      const arr = posAttr.array;
      const cx = centerPos ? centerPos.x : 0;
      const cz = centerPos ? centerPos.z : 0;

      for (let i = 0; i < activeCount; i++) {
        const idx = i * 3;
        arr[idx + 1] -= speeds[i] * speedMul * dt;
        arr[idx] += Math.sin(time * 0.9 + phases[i]) * 0.7 * windMul * dt;
        arr[idx + 2] += Math.cos(time * 0.7 + phases[i]) * 0.5 * windMul * dt;

        if (arr[idx + 1] < 0.08) {
          arr[idx + 1] = bounds.y * (0.82 + Math.random() * 0.18);
          arr[idx] = cx + (Math.random() - 0.5) * bounds.x * 2;
          arr[idx + 2] = cz + (Math.random() - 0.5) * bounds.z * 2;
        }
      }
      posAttr.needsUpdate = true;
    },
  };
}

export function createPineTree(scale = 1, hasSnow = true) {
  const group = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.5, 7), trunkMat);
  trunk.position.y = 0.75;
  trunk.castShadow = true;
  group.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x164e32,
    roughness: 0.84,
    flatShading: true,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.8,
    flatShading: true,
  });

  const tiers = [
    { r: 2.0, h: 2.5, y: 2.2 },
    { r: 1.55, h: 2.2, y: 3.5 },
    { r: 1.05, h: 1.8, y: 4.65 },
  ];

  tiers.forEach((tier) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8), leafMat);
    cone.position.y = tier.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);

    if (hasSnow) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(tier.r * 0.62, tier.h * 0.46, 8),
        snowCapMat
      );
      cap.position.y = tier.y + tier.h * 0.29;
      group.add(cap);
    }
  });

  group.scale.setScalar(scale);
  return group;
}

export function createGiantChristmasTree({
  scale = 1,
  treePhotos = [],
  photoLoader = null,
} = {}) {
  const group = new THREE.Group();
  const clickablePhotos = [];
  const twinkleLights = [];

  // Thân cây vững chãi
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.15, 3.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.9 })
  );
  trunk.position.y = 1.5;
  trunk.castShadow = true;
  group.add(trunk);

  // 8 tầng tán thông xanh đậm phủ tuyết trắng dày dặn
  const tierColors = [0x11472c, 0x135233, 0x165f3b, 0x196c43, 0x1c784b, 0x1f8553, 0x22915b, 0x269d63];
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf6faff, roughness: 0.76 });

  const tierCount = 8;
  const maxY = 13.6;

  for (let i = 0; i < tierCount; i++) {
    const t = i / (tierCount - 1);
    const radius = THREE.MathUtils.lerp(4.7, 1.05, t);
    const height = THREE.MathUtils.lerp(3.1, 1.85, t);
    const y = THREE.MathUtils.lerp(3.0, 12.1, t);

    const coneMat = new THREE.MeshStandardMaterial({
      color: tierColors[i],
      roughness: 0.74,
      flatShading: true,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 14), coneMat);
    cone.position.y = y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    group.add(cone);

    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.56, height * 0.34, 14),
      snowMat
    );
    snowCap.position.y = y + height * 0.34;
    group.add(snowCap);
  }

  // Dải dây kim tuyến vàng phát sáng xoắn quanh cây
  const garlandPts = [];
  for (let i = 0; i <= 80; i++) {
    const frac = i / 80;
    const ang = frac * Math.PI * 10;
    const y = THREE.MathUtils.lerp(2.0, 12.5, frac);
    const r = THREE.MathUtils.lerp(4.5, 0.72, frac);
    garlandPts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
  }
  const garlandGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPts), 96, 0.036, 6, false);
  const garlandMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.25,
    metalness: 0.4,
    roughness: 0.25,
  });
  group.add(new THREE.Mesh(garlandGeo, garlandMat));

  // ~260 bóng đèn rực ấm lung linh khi lại gần
  const bulbColors = [0xffe496, 0xffb85c, 0xff8fb8, 0x7dd3fc, 0xfff6cc];
  const bulbCount = 260;
  const bulbGeo = new THREE.SphereGeometry(0.08, 8, 8);

  for (let i = 0; i < bulbCount; i++) {
    const frac = i / bulbCount;
    const strandOffset = (i % 2) * Math.PI;
    const angle = frac * Math.PI * 16 + strandOffset;
    const y = THREE.MathUtils.lerp(1.9, 12.6, frac);
    const r = THREE.MathUtils.lerp(4.55, 0.65, frac);
    const col = bulbColors[i % bulbColors.length];

    const bulbMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 2.0,
      roughness: 0.18,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    bulb.userData.phase = i * 0.37;
    group.add(bulb);
    twinkleLights.push(bulb);
  }

  // 52 quả châu ánh kim nhiều màu có độ phản sáng nhẹ
  const baubleColors = [0xef4444, 0xfbbf24, 0x38bdf8, 0xf472b6, 0xf1f5f9];
  const baubleGeo = new THREE.SphereGeometry(0.22, 12, 12);
  const baubleMats = [];
  for (let i = 0; i < 52; i++) {
    const frac = 0.06 + (i / 52) * 0.84;
    const angle = i * 2.39996;
    const y = THREE.MathUtils.lerp(2.1, 12.1, frac);
    const r = THREE.MathUtils.lerp(4.35, 0.85, frac);
    const col = baubleColors[i % baubleColors.length];
    const baubleMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.08,
      metalness: 0.65,
      roughness: 0.18,
    });
    const bauble = new THREE.Mesh(baubleGeo, baubleMat);
    bauble.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    group.add(bauble);
    baubleMats.push(baubleMat);
  }

  // Gắn ảnh kỷ niệm treo trên cây (dành cho Trang 2)
  if (treePhotos.length > 0 && photoLoader) {
    treePhotos.forEach((item, idx) => {
      const frac = 0.16 + (idx / treePhotos.length) * 0.56;
      const angle = (idx / treePhotos.length) * Math.PI * 2 + 0.35;
      const y = THREE.MathUtils.lerp(2.9, 10.2, frac);
      const r = THREE.MathUtils.lerp(4.45, 1.9, frac);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      // Xoay thuần quanh trục Y + tách nhóm đung đưa riêng để ảnh nửa sau cây không bao giờ bị lật ngược
      frameGroup.rotation.order = "YXZ";
      frameGroup.rotation.set(0, Math.atan2(Math.cos(angle), Math.sin(angle)), 0);

      const swingGroup = new THREE.Group();
      frameGroup.add(swingGroup);

      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 1.22, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.45 })
      );
      swingGroup.add(card);

      const tex = photoLoader(item.src, item.title);
      const photoPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 1.0),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      photoPlane.position.z = 0.036;
      photoPlane.userData.photoData = item;
      card.userData.photoData = item;
      swingGroup.userData.photoData = item;
      frameGroup.userData.photoData = item;
      frameGroup.userData.swingGroup = swingGroup;
      frameGroup.userData.baseRotZ = (idx % 2 === 0 ? 1 : -1) * 0.06;
      frameGroup.userData.phase = idx * 1.1;

      swingGroup.add(photoPlane);
      group.add(frameGroup);
      clickablePhotos.push(frameGroup);
    });
  }

  // Ngôi sao 5 cánh đỉnh cây + hào quang vàng + đèn đỉnh rực rỡ
  const starGeo = createStarGeometry(1.25, 0.55, 0.3);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffe680,
    emissive: 0xfacc15,
    emissiveIntensity: 3.1,
    metalness: 0.35,
    roughness: 0.18,
  });
  const topStar = new THREE.Mesh(starGeo, starMat);
  topStar.position.y = maxY + 0.4;
  group.add(topStar);

  const topStarHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftCircleTexture(64),
      color: 0xffe27a,
      transparent: true,
      opacity: 0.76,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  topStarHalo.scale.set(5.6, 5.6, 1);
  topStarHalo.position.copy(topStar.position);
  group.add(topStarHalo);

  const starLight = new THREE.PointLight(0xffe066, 6, 20, 1.5);
  starLight.position.copy(topStar.position);
  group.add(starLight);

  // Hạt bụi sao vàng bay lơ lửng quanh cây thông
  const dustCount = 140;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = 1.8 + Math.random() * 4.4;
    dustPos[i * 3] = Math.cos(a) * rad;
    dustPos[i * 3 + 1] = 1.0 + Math.random() * 12.6;
    dustPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe896,
    size: 0.21,
    map: createSoftCircleTexture(64),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const stardust = new THREE.Points(dustGeo, dustMat);
  group.add(stardust);

  // Chiếu sáng tán cây từ tầng giữa & đỉnh (không làm chói mặt tuyết dưới chân)
  const upperLight = new THREE.PointLight(0xffe094, 5, 24, 1.55);
  upperLight.position.set(0, 11.4, 0);
  group.add(upperLight);

  const midLight = new THREE.PointLight(0xffcf70, 8, 34, 1.5);
  midLight.position.set(0, 7.4, 0);
  group.add(midLight);

  const baseLight = new THREE.PointLight(0xffdf9e, 1.8, 16, 1.9);
  baseLight.position.set(0, 1.8, 2.2);
  group.add(baseLight);

  group.scale.setScalar(scale);

  return {
    group,
    topStar,
    clickablePhotos,
    update(time, magicFactor = 1.0) {
      const m = THREE.MathUtils.clamp(magicFactor, 0, 1);
      topStar.rotation.y = time * 0.95;
      starMat.emissiveIntensity = THREE.MathUtils.lerp(0.75, 3.1, m);
      topStarHalo.material.opacity = THREE.MathUtils.lerp(0.18, 0.76, m);
      starLight.intensity = THREE.MathUtils.lerp(1.0, 9.0, m);
      garlandMat.emissiveIntensity = THREE.MathUtils.lerp(0.08, 0.88, m);
      upperLight.intensity = THREE.MathUtils.lerp(1.2, 9.5, m);
      midLight.intensity = THREE.MathUtils.lerp(2.5, 15.5, m);
      baseLight.intensity = THREE.MathUtils.lerp(0.8, 2.8, m);
      dustMat.opacity = THREE.MathUtils.lerp(0.15, 0.9, m);

      const baubleGlow = THREE.MathUtils.lerp(0.04, 0.36, m);
      for (const bm of baubleMats) {
        bm.emissiveIntensity = baubleGlow;
      }

      const glowScale = THREE.MathUtils.lerp(0.34, 2.05, m);
      for (const b of twinkleLights) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.6 + b.userData.phase);
        b.material.emissiveIntensity = (0.8 + pulse * 0.72) * glowScale;
      }
      for (const pf of clickablePhotos) {
        const target = pf.userData.swingGroup || pf;
        target.rotation.z = pf.userData.baseRotZ + Math.sin(time * 1.8 + pf.userData.phase) * 0.05;
      }

      const dAttr = dustGeo.getAttribute("position");
      for (let i = 0; i < dustCount; i++) {
        let y = dAttr.getY(i) + 0.018;
        if (y > 13.5) y = 1.0;
        dAttr.setY(i, y);
      }
      dAttr.needsUpdate = true;
    },
  };
}

export function createHeroGoldStar() {
  const group = new THREE.Group();
  const star = new THREE.Mesh(
    createStarGeometry(2.1, 0.92, 0.5),
    new THREE.MeshStandardMaterial({
      color: 0xffe57f,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.0,
      metalness: 0.45,
      roughness: 0.18,
    })
  );
  group.add(star);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftCircleTexture(64),
      color: 0xfde047,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.scale.set(8.5, 8.5, 1);
  group.add(glow);

  return {
    group,
    update(time) {
      star.rotation.y = time * 1.1;
      star.position.y = Math.sin(time * 2.1) * 0.18;
    },
  };
}

export function createSnowman(scale = 1) {
  const group = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    roughness: 0.72,
  });

  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 16), snowMat);
  bottom.position.y = 0.85;
  bottom.castShadow = true;
  group.add(bottom);

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 16), snowMat);
  mid.position.y = 2.05;
  mid.castShadow = true;
  group.add(mid);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 16), snowMat);
  head.position.y = 3.0;
  head.castShadow = true;
  group.add(head);

  const coalMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  [-0.17, 0.17].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coalMat);
    eye.position.set(x, 3.1, 0.44);
    group.add(eye);
  });

  [2.32, 2.02, 1.72].forEach((y, idx) => {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), coalMat);
    btn.position.set(0, y, 0.65 - idx * 0.02);
    group.add(btn);
  });

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.42, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.98, 0.62);
  group.add(nose);

  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.65 });
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.11, 10, 20), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 2.55;
  group.add(scarfRing);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.08), scarfMat);
  scarfTail.position.set(0.28, 2.28, 0.42);
  scarfTail.rotation.z = -0.22;
  group.add(scarfTail);

  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 16), hatMat);
  brim.position.y = 3.44;
  group.add(brim);

  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.1, 16), scarfMat);
  ribbon.position.y = 3.53;
  group.add(ribbon);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.55, 16), hatMat);
  crown.position.y = 3.82;
  group.add(crown);

  const twigMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.95, 6), twigMat);
  leftArm.position.set(-0.88, 2.25, 0.08);
  leftArm.rotation.z = 1.05;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.95, 6), twigMat);
  rightArm.position.set(0.88, 2.35, 0.08);
  rightArm.rotation.z = -0.95;
  group.add(rightArm);

  group.scale.setScalar(scale);

  return {
    group,
    head,
    rightArm,
    update(time) {
      group.rotation.z = Math.sin(time * 1.5) * 0.03;
      rightArm.rotation.z = -0.95 + Math.sin(time * 3.0) * 0.18;
    },
  };
}

export function createGiftBox({
  width = 1.1,
  height = 0.95,
  depth = 1.1,
  boxColor = "#e11d48",
  ribbonColor = "#fde047",
  hero = false,
} = {}) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.45,
    metalness: 0.1,
    emissive: hero ? boxColor : "#000000",
    emissiveIntensity: hero ? 0.1 : 0,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.28,
    metalness: 0.35,
    emissive: hero ? ribbonColor : "#000000",
    emissiveIntensity: hero ? 0.42 : 0,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const rib1 = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.02, height * 0.99, width * 0.18),
    ribbonMat
  );
  rib1.position.y = height * 0.5;
  group.add(rib1);

  const rib2 = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.18, height * 0.99, depth * 1.02),
    ribbonMat
  );
  rib2.position.y = height * 0.5;
  group.add(rib2);

  const lidGroup = new THREE.Group();
  lidGroup.position.y = height;

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.08, height * 0.24, depth * 1.08),
    bodyMat
  );
  lid.position.y = height * 0.1;
  lid.castShadow = true;
  lidGroup.add(lid);

  const lidRib1 = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.1, height * 0.26, depth * 0.18),
    ribbonMat
  );
  lidRib1.position.y = height * 0.1;
  lidGroup.add(lidRib1);

  const lidRib2 = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.18, height * 0.26, depth * 1.1),
    ribbonMat
  );
  lidRib2.position.y = height * 0.1;
  lidGroup.add(lidRib2);

  [-1, 1].forEach((dir) => {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(width * 0.17, width * 0.05, 8, 16),
      ribbonMat
    );
    loop.position.set(dir * width * 0.16, height * 0.28, 0);
    loop.rotation.y = Math.PI / 2;
    loop.rotation.x = dir * 0.45;
    lidGroup.add(loop);
  });

  group.add(lidGroup);
  group.userData.lid = lidGroup;

  let sparkleSystem = null;
  if (hero) {
    const light = new THREE.PointLight(0xffd466, 1.5, 8, 2.0);
    light.position.set(0, height * 1.5, 0);
    group.add(light);

    const pCount = 48;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * width * 1.6;
      pPos[i * 3 + 1] = Math.random() * 4.2;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * depth * 1.6;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfff3b0,
      size: 0.17,
      map: createSoftCircleTexture(64),
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    sparkleSystem = new THREE.Points(pGeo, pMat);
    sparkleSystem.raycast = () => {};
    group.add(sparkleSystem);
  }

  return {
    group,
    lid: lidGroup,
    update(dt, time, hover = false) {
      if (hover) {
        group.position.y = Math.abs(Math.sin(time * 4.5)) * 0.18;
      } else {
        group.position.y = 0;
      }
      if (sparkleSystem) {
        const attr = sparkleSystem.geometry.getAttribute("position");
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + dt * 1.35;
          if (y > 4.4) y = 0.2;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    },
  };
}

// Tạo đèn lồng cầm tay Giáng Sinh phát sáng ấm
function createHandLantern() {
  const lantern = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9a6b2f,
    metalness: 0.6,
    roughness: 0.35,
  });

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 16, Math.PI), brassMat);
  handle.position.y = 0.04;
  lantern.add(handle);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 6), brassMat);
  roof.position.y = -0.05;
  lantern.add(roof);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: 0xffae34,
    emissiveIntensity: 1.45,
    roughness: 0.15,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 6), glassMat);
  core.position.y = -0.21;
  lantern.add(core);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 6), brassMat);
  base.position.y = -0.34;
  lantern.add(base);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftCircleTexture(64),
      color: 0xffcf70,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.set(0.65, 0.65, 1);
  halo.position.y = -0.21;
  lantern.add(halo);

  const light = new THREE.PointLight(0xffc970, 3.0, 9, 2.0);
  light.position.set(0, -0.2, 0.05);
  lantern.add(light);

  return { lantern, light, glassMat, halo };
}

export function createChibiCharacter({ gender = "girl" } = {}) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const isGirl = gender === "girl";
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffe3cb, roughness: 0.62 });
  const coatMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0xfff3e6 : 0x1e222e,
    roughness: 0.65,
  });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0xf43f5e : 0xdc2626,
    roughness: 0.72,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0x261a18 : 0x141720,
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0xf8fafc : 0x151821,
    roughness: 0.75,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: isGirl ? 0x8b5a3c : 0x241d18,
    roughness: 0.8,
  });

  const makeLeg = (x) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, 0.44, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.34, 10), pantsMat);
    leg.position.y = -0.17;
    legPivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.14, 0.25), bootMat);
    boot.position.set(0, -0.37, 0.03);
    boot.castShadow = true;
    legPivot.add(boot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyRoot.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, isGirl ? 0.39 : 0.31, 0.68, 14),
    coatMat
  );
  torso.position.y = 0.76;
  torso.castShadow = true;
  bodyRoot.add(torso);

  if (isGirl) {
    const hemFur = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 20), furMat);
    hemFur.rotation.x = Math.PI / 2;
    hemFur.position.y = 0.45;
    bodyRoot.add(hemFur);

    const pendant = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.2 })
    );
    pendant.position.set(0, 0.98, 0.27);
    bodyRoot.add(pendant);
  } else {
    const btnMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.6, roughness: 0.3 });
    [0.86, 0.7, 0.54].forEach((y) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), btnMat);
      btn.position.set(0, y, 0.29);
      bodyRoot.add(btn);
    });
  }

  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 10, 20), scarfMat);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 1.08;
  bodyRoot.add(scarfCollar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.06), scarfMat);
  scarfTail.position.set(isGirl ? -0.15 : 0.16, 0.88, 0.25);
  scarfTail.rotation.z = isGirl ? 0.22 : -0.22;
  bodyRoot.add(scarfTail);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.32, 1.0, 0);
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.44, 10), coatMat);
  leftArm.position.y = -0.18;
  leftArmPivot.add(leftArm);
  const leftMitten = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), isGirl ? furMat : scarfMat);
  leftMitten.position.y = -0.42;
  leftArmPivot.add(leftMitten);
  bodyRoot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.32, 1.0, 0);
  rightArmPivot.rotation.x = -0.68;
  rightArmPivot.rotation.z = -0.08;
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.44, 10), coatMat);
  rightArm.position.y = -0.18;
  rightArmPivot.add(rightArm);
  const rightMitten = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), isGirl ? furMat : scarfMat);
  rightMitten.position.y = -0.42;
  rightArmPivot.add(rightMitten);

  const lanternCtrl = createHandLantern();
  lanternCtrl.lantern.position.set(0, -0.45, 0.06);
  lanternCtrl.lantern.rotation.x = 0.68;
  rightArmPivot.add(lanternCtrl.lantern);
  bodyRoot.add(rightArmPivot);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.46;
  bodyRoot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const eyeGroups = [];
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x16141c });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [-0.135, 0.135].forEach((x) => {
    const eg = new THREE.Group();
    eg.position.set(x, -0.01, 0.34);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 12), eyeMat);
    pupil.scale.set(0.95, 1.15, 0.6);
    eg.add(pupil);

    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), glintMat);
    glint1.position.set(-0.018, 0.022, 0.032);
    eg.add(glint1);

    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), glintMat);
    glint2.position.set(0.016, -0.015, 0.032);
    eg.add(glint2);

    headGroup.add(eg);
    eyeGroups.push(eg);
  });

  const blushMat = new THREE.MeshBasicMaterial({ color: 0xff8fab });
  [-0.21, 0.21].forEach((x) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), blushMat);
    blush.scale.set(1.3, 0.7, 0.45);
    blush.position.set(x, -0.09, 0.32);
    headGroup.add(blush);
  });

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.042, 0.01, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xc95b6c })
  );
  smile.position.set(0, -0.11, 0.355);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  if (isGirl) {
    // TÓC BÉ ỈN: dài thẳng màu nâu đen, mái thưa mảnh, lọn tóc mai ôm má & chụp tai bông
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.405, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat
    );
    crown.rotation.x = -0.22;
    headGroup.add(crown);

    const backLong = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.28), hairMat);
    backLong.position.set(0, -0.34, -0.24);
    headGroup.add(backLong);

    [-0.31, 0.31].forEach((x) => {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.16), hairMat);
      sideLock.position.set(x, -0.2, 0.14);
      headGroup.add(sideLock);
    });

    [-0.14, -0.05, 0.05, 0.14].forEach((x, idx) => {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.19, 6), hairMat);
      bang.position.set(x, 0.16, 0.34 - Math.abs(x) * 0.25);
      bang.rotation.z = Math.PI + (idx - 1.5) * 0.08;
      bang.rotation.x = 0.22;
      headGroup.add(bang);
    });

    const earBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.41, 0.032, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.7 })
    );
    earBand.position.y = 0.04;
    headGroup.add(earBand);

    [-0.41, 0.41].forEach((x) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), furMat);
      puff.position.set(x, 0.02, 0);
      headGroup.add(puff);
    });
  } else {
    // TÓC & KÍNH SION: tóc đen mái layer dày rủ nhẹ + kính gọng mảnh ánh bạc
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.415, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    crown.rotation.x = -0.2;
    headGroup.add(crown);

    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.26), hairMat);
    backHair.position.set(0, -0.1, -0.24);
    headGroup.add(backHair);

    for (let i = -3; i <= 3; i++) {
      const x = i * 0.072;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.23, 6), hairMat);
      tuft.position.set(x, 0.14, 0.35 - Math.abs(x) * 0.35);
      tuft.rotation.z = Math.PI + i * 0.07;
      tuft.rotation.x = 0.24;
      headGroup.add(tuft);
    }

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.2,
    });
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.22,
    });

    [-0.135, 0.135].forEach((x) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 8, 20), rimMat);
      rim.position.set(x, -0.008, 0.375);
      headGroup.add(rim);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.082, 16), lensMat);
      lens.position.set(x, -0.008, 0.373);
      headGroup.add(lens);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.014), rimMat);
    bridge.position.set(0, 0.002, 0.38);
    headGroup.add(bridge);
  }

  return {
    group: root,
    lanternLight: lanternCtrl.light,
    animate(time, speed = 0, cheer = false, lanternBaseIntensity = 14) {
      const flicker = 0.92 + Math.sin(time * 9.5) * 0.06 + Math.cos(time * 15.0) * 0.04;
      lanternCtrl.light.intensity = lanternBaseIntensity * flicker;
      lanternCtrl.glassMat.emissiveIntensity = 1.45 * flicker;

      const blinkCycle = time % 3.8;
      const eyeScaleY = blinkCycle > 3.66 && blinkCycle < 3.78 ? 0.12 : 1.0;
      for (const eg of eyeGroups) {
        eg.scale.y = eyeScaleY;
      }

      scarfTail.rotation.x = Math.sin(time * 3.4) * 0.12;

      if (cheer) {
        leftArmPivot.rotation.x = -2.45 + Math.sin(time * 8.0) * 0.25;
        rightArmPivot.rotation.x = -0.82 + Math.sin(time * 3.0) * 0.08;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        bodyRoot.position.y = Math.abs(Math.sin(time * 5.0)) * 0.1;
        headGroup.rotation.z = Math.sin(time * 4.0) * 0.06;
        return;
      }

      headGroup.rotation.z = Math.sin(time * 1.8) * 0.025;
      if (speed > 0.08) {
        const swing = Math.sin(time * 10.5) * 0.52;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArmPivot.rotation.x = -swing * 0.75;
        rightArmPivot.rotation.x = -0.68 + Math.sin(time * 10.5) * 0.12;
        bodyRoot.position.y = Math.abs(Math.sin(time * 10.5)) * 0.06;
      } else {
        leftLeg.rotation.x *= 0.84;
        rightLeg.rotation.x *= 0.84;
        leftArmPivot.rotation.x *= 0.84;
        rightArmPivot.rotation.x = -0.68 + Math.sin(time * 2.2) * 0.04;
        bodyRoot.position.y *= 0.84;
      }
    },
  };
}

export function createLamppost({ withLight = false } = {}) {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.45 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.45, 8), ironMat);
  plinth.position.y = 0.225;
  group.add(plinth);

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 3.55, 8), ironMat);
  post.position.y = 2.0;
  post.castShadow = true;
  group.add(post);

  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffc857,
      emissiveIntensity: 1.75,
    })
  );
  lantern.position.y = 3.85;
  group.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.26, 8), ironMat);
  cap.position.y = 4.14;
  group.add(cap);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSoftCircleTexture(64),
      color: 0xffd275,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.set(1.5, 1.5, 1);
  halo.position.y = 3.85;
  group.add(halo);

  const snowGlow = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 20),
    new THREE.MeshBasicMaterial({
      map: createSoftCircleTexture(64),
      color: 0xffdf9a,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    })
  );
  snowGlow.rotation.x = -Math.PI / 2;
  snowGlow.position.y = 0.04;
  group.add(snowGlow);

  if (withLight) {
    const pt = new THREE.PointLight(0xffcb6b, 5.0, 15, 1.8);
    pt.position.y = 3.7;
    group.add(pt);
  }

  return group;
}

export function createChristmasArch() {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.85 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x165b3a, roughness: 0.8 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.8 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });

  [-4.1, 4.1].forEach((x) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 10), woodMat);
    pillar.position.set(x, 2.4, 0);
    pillar.castShadow = true;
    group.add(pillar);

    const pillarCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), snowMat);
    pillarCap.position.set(x, 4.85, 0);
    group.add(pillarCap);
  });

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.1, 4.5, 0),
    new THREE.Vector3(-2.3, 6.0, 0),
    new THREE.Vector3(0, 6.45, 0),
    new THREE.Vector3(2.3, 6.0, 0),
    new THREE.Vector3(4.1, 4.5, 0),
  ]);
  const archBeam = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.24, 8, false), pineMat);
  group.add(archBeam);

  const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffcf56,
    emissiveIntensity: 1.25,
  });
  for (let i = 1; i <= 14; i++) {
    const pt = archCurve.getPoint(i / 15);
    const b = new THREE.Mesh(bulbGeo, bulbMat);
    b.position.set(pt.x, pt.y - 0.16, 0.2);
    group.add(b);
  }

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.16, 10, 22), pineMat);
  wreath.position.set(0, 6.35, 0.22);
  group.add(wreath);

  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.14), redMat);
  bow.position.set(0, 5.75, 0.34);
  group.add(bow);

  const archLight = new THREE.PointLight(0xffd275, 4.5, 14, 1.8);
  archLight.position.set(0, 5.4, 0.5);
  group.add(archLight);

  return group;
}

export function createSnowFence(length = 5.2) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.88 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.8 });

  const posts = 3;
  for (let i = 0; i < posts; i++) {
    const z = -length / 2 + (i / (posts - 1)) * length;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), woodMat);
    post.position.set(0, 0.425, z);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), snowMat);
    cap.scale.set(1.2, 0.6, 1.2);
    cap.position.set(0, 0.87, z);
    group.add(cap);
  }

  [0.34, 0.66].forEach((y) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, length), woodMat);
    rail.position.set(0, y, 0);
    group.add(rail);
  });

  const snowTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, length), snowMat);
  snowTop.position.set(0, 0.72, 0);
  group.add(snowTop);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffd166,
    emissiveIntensity: 1.25,
  });
  for (let i = 0; i < 6; i++) {
    const z = -length / 2 + ((i + 0.5) / 6) * length;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), bulbMat);
    b.position.set(0.07, 0.58 - Math.sin((i / 5) * Math.PI) * 0.12, z);
    group.add(b);
  }

  return group;
}

export function createWinterBench() {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.5 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.82 });

  [-0.95, 0.95].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.7), ironMat);
    leg.position.set(x, 0.275, 0);
    group.add(leg);
  });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.72), woodMat);
  seat.position.set(0, 0.56, 0.04);
  seat.castShadow = true;
  group.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.58, 0.1), woodMat);
  back.position.set(0, 0.95, -0.28);
  back.rotation.x = -0.15;
  back.castShadow = true;
  group.add(back);

  const snow = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.07, 0.14), snowMat);
  snow.position.set(0, 1.25, -0.32);
  group.add(snow);

  const sideLantern = createHandLantern();
  sideLantern.lantern.scale.setScalar(1.2);
  sideLantern.lantern.position.set(1.42, 0.44, 0.15);
  sideLantern.light.intensity = 2.8;
  sideLantern.light.distance = 8;
  group.add(sideLantern.lantern);

  return group;
}

export function createMagicFireflies(count = 110, radius = 16) {
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const basePos = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 3.5 + Math.random() * radius;
    const x = Math.cos(a) * r;
    const y = 0.7 + Math.random() * 5.8;
    const z = Math.sin(a) * r;
    pos[i * 3] = basePos[i * 3] = x;
    pos[i * 3 + 1] = basePos[i * 3 + 1] = y;
    pos[i * 3 + 2] = basePos[i * 3 + 2] = z;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe484,
    size: 0.22,
    map: createSoftCircleTexture(64),
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);

  return {
    points,
    update(time, magicFactor = 1.0) {
      mat.opacity = THREE.MathUtils.lerp(0.15, 0.72, THREE.MathUtils.clamp(magicFactor, 0, 1));
      const attr = geo.getAttribute("position");
      for (let i = 0; i < count; i++) {
        const p = phases[i];
        attr.setX(i, basePos[i * 3] + Math.sin(time * 0.8 + p) * 0.65);
        attr.setY(i, basePos[i * 3 + 1] + Math.sin(time * 1.4 + p * 1.3) * 0.45);
        attr.setZ(i, basePos[i * 3 + 2] + Math.cos(time * 0.75 + p) * 0.65);
      }
      attr.needsUpdate = true;
    },
  };
}

export function createCandyCane(scale = 1) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1.35, 0),
    new THREE.Vector3(0.18, 1.65, 0),
    new THREE.Vector3(0.42, 1.55, 0),
    new THREE.Vector3(0.48, 1.32, 0),
  ]);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 18, 0.09, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
  );
  mesh.castShadow = true;
  group.add(mesh);
  group.scale.setScalar(scale);
  return group;
}

export function createPhotoBillboard(photoItem, texture) {
  const group = new THREE.Group();

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.85 })
  );
  post.position.y = 0.65;
  group.add(post);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.2, 0.1),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.32,
      roughness: 0.4,
    })
  );
  frame.position.y = 2.25;
  frame.castShadow = true;
  frame.userData.photoData = photoItem;
  group.add(frame);

  const photoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.52, 1.84),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  photoPlane.position.set(0, 2.3, 0.056);
  photoPlane.userData.photoData = photoItem;
  group.add(photoPlane);

  group.userData.photoData = photoItem;
  return group;
}

export function createPadlock3D() {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffdf7a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    metalness: 0.72,
    roughness: 0.22,
  });

  // Thân ổ khóa bo tròn
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.16), goldMat);
  body.position.y = 0;
  group.add(body);

  // Móc khóa chữ U
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.042, 10, 20, Math.PI), goldMat);
  shackle.position.y = 0.21;
  group.add(shackle);

  // Điểm nhấn trái tim hồng phát sáng ở giữa ổ khóa
  const heartGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.085, 0),
    new THREE.MeshStandardMaterial({
      color: 0xff7597,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  heartGem.position.set(0, 0.01, 0.095);
  group.add(heartGem);

  return {
    group,
    update(time) {
      group.rotation.y = Math.sin(time * 2.0) * 0.22;
      group.position.y += Math.sin(time * 3.0) * 0.002;
    },
  };
}
