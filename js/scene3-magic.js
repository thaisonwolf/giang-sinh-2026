import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { HandTracker } from "./hand-tracker.js?v=20261224j";
import { createPolaroidTexture } from "./photos.js";

// ============================================================================
// TRANG 3 (BẢN HDR 40.000 HẠT GPU SHADER — CHUẨN SÁT 3 VIDEO MẪU):
// 1. Mở đầu: Cây thông xoắn 4 dải hạt hồng-trắng rực rỡ + Trái tim hạt 3D + Viết chữ tay
// 2. Nổ tung -> Quả cầu tuyết vàng champagne-hồng + Vòng Polaroid điều khiển tay
// 3. Nắm tay -> Trái tim hạt bụi hồng san hô rỗng giữa đập nhịp lub-dub chuẩn @lvtofficail
// ============================================================================

function createSoftParticleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.88)");
  g.addColorStop(0.7, "rgba(255,255,255,0.28)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Bảng lấy mẫu đều theo độ dài cung (Arc-Length CDF) cho đường cong trái tim
function buildHeartArcSampler(samples = 2000) {
  const xs = new Float32Array(samples + 1);
  const ys = new Float32Array(samples + 1);
  const cdf = new Float32Array(samples + 1);

  let totalLen = 0;
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    xs[i] = x;
    ys[i] = y;
    if (i > 0) {
      totalLen += Math.hypot(x - xs[i - 1], y - ys[i - 1]);
    }
    cdf[i] = totalLen;
  }

  for (let i = 0; i <= samples; i++) {
    cdf[i] /= totalLen || 1;
  }

  return function sampleHeartPoint(u) {
    let lo = 0;
    let hi = samples;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    const idx = Math.max(1, lo);
    const prev = cdf[idx - 1];
    const span = Math.max(1e-6, cdf[idx] - prev);
    const alpha = (u - prev) / span;
    return {
      x: xs[idx - 1] + (xs[idx] - xs[idx - 1]) * alpha,
      y: ys[idx - 1] + (ys[idx] - ys[idx - 1]) * alpha,
    };
  };
}

const VERTEX_SHADER = `
  attribute vec3 aIntro;
  attribute vec3 aColIntro;
  attribute vec3 aGlobe;
  attribute vec3 aColGlobe;
  attribute vec3 aHeart;
  attribute vec3 aHeartNormal;
  attribute vec3 aColHeart;
  attribute vec3 aExplodeDir;
  attribute vec4 aMeta; // x: heightNorm, y: randPhase, z: sizeScale, w: heartBand
  attribute float aIsTopHeart; // 1.0: hạt trái tim đỏ trên đỉnh cây thông

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRiseProgress;
  uniform float uExplode;
  uniform float uMixGlobe;
  uniform float uMixHeart;
  uniform float uBeat;
  uniform float uDimFactor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float phase = aMeta.y;
    float hNorm = aMeta.x;

    // 1. Lốc xoáy dựng cây thông hồng-trắng từ dưới lên trên
    float localRise = clamp((uRiseProgress * 1.3 - hNorm * 0.7) / 0.55, 0.0, 1.0);
    float easeRise = 1.0 - pow(1.0 - localRise, 3.0);
    float swirlAngle = (1.0 - easeRise) * 6.0 + (1.0 - easeRise) * uTime * 2.0;
    float rBase = length(aIntro.xz) + (1.0 - easeRise) * 2.0;
    float angBase = atan(aIntro.z, aIntro.x) + swirlAngle;

    vec3 introPos = vec3(
      mix(cos(angBase) * rBase, aIntro.x, easeRise),
      mix(-5.2 - phase * 1.5, aIntro.y, easeRise),
      mix(sin(angBase) * rBase, aIntro.z, easeRise)
    );
    if (hNorm < 0.08) {
      float ringRot = uTime * 0.42;
      float rx = introPos.x * cos(ringRot) - introPos.z * sin(ringRot);
      float rz = introPos.x * sin(ringRot) + introPos.z * cos(ringRot);
      introPos.x = rx;
      introPos.z = rz;
      introPos.y += sin(length(introPos.xz) * 2.6 - uTime * 3.2) * 0.12 * easeRise;
    }
    // Trái tim đỏ trên đỉnh cây thông mở đầu đập nhẹ sau khi dựng xong
    if (aIsTopHeart > 0.5 && easeRise > 0.85) {
      float topPulse = 1.0 + sin(uTime * 4.2) * 0.06 * smoothstep(0.85, 1.0, easeRise);
      vec3 topOrigin = vec3(0.0, 5.65, 0.0);
      introPos = topOrigin + (introPos - topOrigin) * topPulse;
    }

    // 2. Nổ tung hướng tâm 3D kèm xoáy curl
    float compress = smoothstep(0.0, 0.14, uExplode) * (1.0 - smoothstep(0.14, 0.32, uExplode));
    float blast = smoothstep(0.14, 1.0, uExplode);
    vec3 explodedPos = introPos * (1.0 - compress * 0.25) + aExplodeDir * (blast * 12.5);
    float curl = blast * 1.6;
    explodedPos.xz = vec2(
      explodedPos.x * cos(curl) - explodedPos.z * sin(curl),
      explodedPos.x * sin(curl) + explodedPos.z * cos(curl)
    );

    // 3. Nội suy mượt sang Quả cầu tuyết vàng champagne-hồng
    float staggeredGlobe = clamp((uMixGlobe - phase * 0.22) / 0.78, 0.0, 1.0);
    float easeGlobe = 1.0 - pow(1.0 - staggeredGlobe, 3.0);
    vec3 globePos = aGlobe;
    // Tuyết & vòm cầu xoáy nhẹ sống động bên trong quả cầu tuyết
    if (aIsTopHeart < 0.5 && length(globePos.xz) > 2.75 && globePos.y > -3.2) {
      float gRot = uTime * 0.18;
      globePos.xz = vec2(
        globePos.x * cos(gRot) - globePos.z * sin(gRot),
        globePos.x * sin(gRot) + globePos.z * cos(gRot)
      );
    }
    // Trái tim đỏ trên đỉnh cây thông trong quả cầu tuyết đập nhẹ ấm áp
    if (aIsTopHeart > 0.5) {
      float globeHeartPulse = 1.0 + sin(uTime * 4.0) * 0.07;
      vec3 gTop = vec3(0.0, 3.92, 0.0);
      globePos = gTop + (globePos - gTop) * globeHeartPulse;
    } else {
      globePos.y += sin(uTime * 1.8 + phase * 6.2831) * 0.055;
    }

    vec3 pos = mix(explodedPos, globePos, easeGlobe);
    vec3 col = mix(aColIntro, aColGlobe, easeGlobe);

    // 4. Hiệu ứng NỞ RỘ: Trái tim đỏ trên đỉnh hạ về tâm & nở bung thành Trái tim lớn trước,
    //    sau đó 36.000 hạt của cây thông & quả cầu cuộn xoáy hòa nhập thành quầng bụi rực rỡ!
    float heartDelay = aIsTopHeart > 0.5 ? 0.0 : (0.14 + phase * 0.26);
    float heartDur = aIsTopHeart > 0.5 ? 0.62 : 0.6;
    float staggeredHeart = clamp((uMixHeart - heartDelay) / heartDur, 0.0, 1.0);
    float easeHeart = 1.0 - pow(1.0 - staggeredHeart, 3.0);

    float cycle = fract(uTime * 0.65 + phase);
    float drift = 0.0;
    if (aMeta.w > 1.5) {
      drift = cycle * 0.68 + uBeat * 0.28;
    } else if (aMeta.w > 0.5) {
      drift = -cycle * 0.35 + uBeat * 0.1;
    } else {
      drift = uBeat * 0.16;
    }

    vec3 heartCenter = vec3(0.0, 1.45, 0.0);
    vec3 relHeart = aHeart - heartCenter;
    vec3 animatedHeart = heartCenter + relHeart * (1.0 + uBeat * 0.16) + aHeartNormal * drift;

    // Xoáy nhẹ quỹ đạo cho các hạt thân cây khi bay tụ về trái tim
    vec3 mixStart = pos;
    if (aIsTopHeart < 0.5 && easeHeart > 0.01 && easeHeart < 0.99) {
      float sw = (1.0 - easeHeart) * sin(easeHeart * 3.14159) * 1.15;
      mixStart.xz = vec2(
        mixStart.x * cos(sw) - mixStart.z * sin(sw),
        mixStart.x * sin(sw) + mixStart.z * cos(sw)
      );
    }

    pos = mix(mixStart, animatedHeart, easeHeart);
    col = mix(col, aColHeart * (1.1 + uBeat * 0.42 * easeHeart), easeHeart);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float twinkle = 0.74 + 0.26 * sin(uTime * 3.8 + phase * 6.2831);
    float sizeMul = mix(1.0, 0.95, easeGlobe);
    sizeMul = mix(sizeMul, 0.9 + uBeat * 0.3, easeHeart);

    gl_PointSize = clamp((aMeta.z * sizeMul * twinkle * uPixelRatio * 72.0) / max(1.0, -mvPos.z), 2.8, 34.0);

    float heartFade = 1.0;
    if (easeHeart > 0.5 && aMeta.w > 0.5) {
      heartFade = sin(cycle * 3.14159) * 0.8 + 0.2;
    }

    float baseAlpha = mix(0.76, 0.68, easeGlobe);
    baseAlpha = mix(baseAlpha, 0.72 * heartFade, easeHeart);
    vColor = col;
    vAlpha = baseAlpha * twinkle * uDimFactor * (0.28 + 0.72 * easeRise);
  }
`;

const FRAGMENT_SHADER = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    float core = smoothstep(0.65, 0.0, d);
    float halo = exp(-d * d * 3.2);
    float shape = core * 0.78 + halo * 0.85;

    gl_FragColor = vec4(vColor * (1.35 + core * 1.15), shape * vAlpha);
  }
`;

function buildParticleGeometry(COUNT) {
  const sampleHeart = buildHeartArcSampler(2000);

  const introArr = new Float32Array(COUNT * 3);
  const colIntroArr = new Float32Array(COUNT * 3);

  const globeArr = new Float32Array(COUNT * 3);
  const colGlobeArr = new Float32Array(COUNT * 3);

  const heartArr = new Float32Array(COUNT * 3);
  const heartNormArr = new Float32Array(COUNT * 3);
  const colHeartArr = new Float32Array(COUNT * 3);

  const explodeArr = new Float32Array(COUNT * 3);
  const metaArr = new Float32Array(COUNT * 4);
  const topHeartArr = new Float32Array(COUNT);

  // Bảng màu HDR rực rỡ chuẩn 3 video + trái tim đỏ ruby đỉnh cây thông
  const cPink = new THREE.Color("#ff6eb4");
  const cSoftPink = new THREE.Color("#ffa6d5");
  const cRubyRed = new THREE.Color("#ff1744");
  const cRubyHighlight = new THREE.Color("#ff8fab");
  const cWhite = new THREE.Color("#ffffff");

  const cGold = new THREE.Color("#ffcb47");
  const cChampagne = new THREE.Color("#fff2bf");
  const cPastelPink = new THREE.Color("#ff7ab8");
  const cCrimson = new THREE.Color("#ff2e55");

  const cHeartLight = new THREE.Color("#ffc6e2");
  const cHeartMain = new THREE.Color("#ff64a0");
  const cHeartHot = new THREE.Color("#ff2b68");
  const cHeartDeep = new THREE.Color("#d91656");

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3;
    const i4 = i * 4;
    const randPhase = Math.random();

    // Phân tầng kích thước hạt tự nhiên: 60% bụi mịn, 30% vừa, 10% sao nhấn
    const sizeRoll = Math.random();
    let sizeScale =
      sizeRoll < 0.6
        ? 0.65 + Math.random() * 0.35
        : sizeRoll < 0.9
        ? 1.05 + Math.random() * 0.45
        : 1.65 + Math.random() * 0.55;

    // ------------------------------------------------------------------------
    // 1. CÂY THÔNG HỒNG-TRẮNG 4 DẢI XOẮN + TRÁI TIM ĐỎ HẠT ĐỈNH (@quynh.anh.ngx)
    // ------------------------------------------------------------------------
    let hNorm = 0;
    const isTopHeart = i >= COUNT * 0.9;
    topHeartArr[i] = isTopHeart ? 1.0 : 0.0;

    if (i < COUNT * 0.18) {
      const a = Math.random() * Math.PI * 2;
      const ringChoice = Math.floor(Math.random() * 5);
      const r = 1.05 + ringChoice * 1.02 + (Math.random() - 0.5) * 0.38;
      introArr[i3] = Math.cos(a) * r;
      introArr[i3 + 1] = -4.65 + (Math.random() - 0.5) * 0.22;
      introArr[i3 + 2] = Math.sin(a) * r;

      const col = Math.random() < 0.5 ? cWhite : cPink;
      colIntroArr[i3] = col.r;
      colIntroArr[i3 + 1] = col.g;
      colIntroArr[i3 + 2] = col.b;
      hNorm = 0.03;
    } else if (!isTopHeart) {
      const frac = Math.pow(Math.random(), 0.84);
      const y = -4.55 + frac * 9.55;
      const coneR = (1.0 - frac) * 4.05;
      const isRibbon = Math.random() < 0.62;

      let angle;
      let r;
      let col;
      if (isRibbon) {
        const strand = Math.floor(Math.random() * 4) * ((Math.PI * 2) / 4);
        angle = frac * Math.PI * 16.0 + strand + (Math.random() - 0.5) * 0.24;
        r = coneR * (0.95 + Math.random() * 0.1);
        col = Math.random() < 0.52 ? cWhite : cSoftPink;
        sizeScale *= 1.15;
      } else {
        angle = Math.random() * Math.PI * 2;
        r = coneR * (0.38 + Math.random() * 0.58);
        col = Math.random() < 0.25 ? cWhite : cPink;
      }

      introArr[i3] = Math.cos(angle) * r;
      introArr[i3 + 1] = y;
      introArr[i3 + 2] = Math.sin(angle) * r;
      colIntroArr[i3] = col.r;
      colIntroArr[i3 + 1] = col.g;
      colIntroArr[i3 + 2] = col.b;
      hNorm = 0.08 + frac * 0.82;
    } else {
      // Trái tim ĐỎ RUBY 3D phồng tròn hoàn toàn bằng hạt sáng ở đỉnh cây thông
      const pt = sampleHeart(Math.random());
      const fill = Math.pow(Math.random(), 0.42);
      const sc = 0.056 * fill;
      const bulge = Math.sqrt(Math.max(0.06, 1.0 - fill * fill * 0.72));
      const zSign = Math.random() < 0.5 ? 1 : -1;
      const pz = zSign * bulge * 0.46 * (0.35 + Math.random() * 0.65);

      introArr[i3] = pt.x * sc;
      introArr[i3 + 1] = 5.65 + pt.y * sc;
      introArr[i3 + 2] = pz;

      const col = fill > 0.9 ? cRubyHighlight : cRubyRed;
      colIntroArr[i3] = col.r;
      colIntroArr[i3 + 1] = col.g;
      colIntroArr[i3 + 2] = col.b;
      hNorm = 0.96;
      sizeScale = Math.max(sizeScale, 1.18);
    }

    // ------------------------------------------------------------------------
    // 2. QUẢ CẦU TUYẾT & CÂY THÔNG VÀNG CHAMPAGNE + TRÁI TIM ĐỎ TRÊN ĐỈNH
    // ------------------------------------------------------------------------
    if (isTopHeart) {
      // Chính nhóm hạt 4.000 hạt này tạo Trái Tim Đỏ rực trên đỉnh cây thông trong quả cầu tuyết!
      const pt = sampleHeart(Math.random());
      const fill = Math.pow(Math.random(), 0.42);
      const sc = 0.044 * fill;
      const bulge = Math.sqrt(Math.max(0.06, 1.0 - fill * fill * 0.72));
      const zSign = Math.random() < 0.5 ? 1 : -1;
      globeArr[i3] = pt.x * sc;
      globeArr[i3 + 1] = 3.92 + pt.y * sc;
      globeArr[i3 + 2] = zSign * bulge * 0.36 * (0.35 + Math.random() * 0.65);

      const col = fill > 0.9 ? cRubyHighlight : cRubyRed;
      colGlobeArr[i3] = col.r;
      colGlobeArr[i3 + 1] = col.g;
      colGlobeArr[i3 + 2] = col.b;
    } else if (i < COUNT * 0.21) {
      // Vòm cầu hạt sáng lấp lánh
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2 * Math.PI;
      const phi = Math.acos(2 * v - 1);
      const r = 4.65 + (Math.random() - 0.5) * 0.14;
      globeArr[i3] = r * Math.sin(phi) * Math.cos(theta);
      globeArr[i3 + 1] = r * Math.cos(phi) + 0.15;
      globeArr[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const col = Math.random() < 0.62 ? cChampagne : cPastelPink;
      colGlobeArr[i3] = col.r;
      colGlobeArr[i3 + 1] = col.g;
      colGlobeArr[i3 + 2] = col.b;
    } else if (i < COUNT * 0.36) {
      // Đế bệ vàng champagne đa tầng & nắp đỉnh cầu
      if (Math.random() < 0.82) {
        const tier = Math.random();
        const r = THREE.MathUtils.lerp(2.65, 3.95, tier) + (Math.random() - 0.5) * 0.24;
        const a = Math.random() * Math.PI * 2;
        globeArr[i3] = Math.cos(a) * r;
        globeArr[i3 + 1] = -3.72 - tier * 0.82 + (Math.random() - 0.5) * 0.12;
        globeArr[i3 + 2] = Math.sin(a) * r;
        const col = Math.random() < 0.7 ? cGold : cChampagne;
        colGlobeArr[i3] = col.r;
        colGlobeArr[i3 + 1] = col.g;
        colGlobeArr[i3 + 2] = col.b;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = 0.5 + Math.random() * 0.52;
        globeArr[i3] = Math.cos(a) * r;
        globeArr[i3 + 1] = 4.78 + (Math.random() - 0.5) * 0.18;
        globeArr[i3 + 2] = Math.sin(a) * r;
        colGlobeArr[i3] = cGold.r;
        colGlobeArr[i3 + 1] = cGold.g;
        colGlobeArr[i3 + 2] = cGold.b;
      }
    } else if (i < COUNT * 0.79) {
      // Cây thông chi tiết bên trong quả cầu + quả châu đỏ
      const frac = Math.pow(Math.random(), 0.86);
      const y = -3.0 + frac * 6.2;
      const coneR = (1.0 - frac) * 2.65;
      const isGarland = Math.random() < 0.55;
      const ang = isGarland
        ? frac * Math.PI * 14.0 + (Math.random() - 0.5) * 0.22
        : Math.random() * Math.PI * 2;
      const r = isGarland ? coneR * (0.95 + Math.random() * 0.1) : coneR * (0.38 + Math.random() * 0.58);

      globeArr[i3] = Math.cos(ang) * r;
      globeArr[i3 + 1] = y;
      globeArr[i3 + 2] = Math.sin(ang) * r;

      let col;
      if (Math.random() < 0.13) col = cCrimson;
      else if (isGarland) col = Math.random() < 0.65 ? cGold : cWhite;
      else col = Math.random() < 0.52 ? cPastelPink : cChampagne;

      colGlobeArr[i3] = col.r;
      colGlobeArr[i3 + 1] = col.g;
      colGlobeArr[i3 + 2] = col.b;
    } else {
      // 3 hộp quà phát sáng dưới gốc cây + bụi tuyết vàng bay trong cầu
      if (Math.random() < 0.55) {
        const boxIdx = Math.floor(Math.random() * 3);
        const cx = (boxIdx - 1) * 1.4;
        const cz = boxIdx === 1 ? 1.45 : 0.95;
        globeArr[i3] = cx + (Math.random() - 0.5) * 0.78;
        globeArr[i3 + 1] = -3.32 + (Math.random() - 0.5) * 0.68;
        globeArr[i3 + 2] = cz + (Math.random() - 0.5) * 0.78;
        const col = boxIdx === 1 ? cCrimson : cGold;
        colGlobeArr[i3] = col.r;
        colGlobeArr[i3 + 1] = col.g;
        colGlobeArr[i3 + 2] = col.b;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = 1.5 + Math.random() * 2.85;
        globeArr[i3] = Math.cos(a) * r;
        globeArr[i3 + 1] = -2.8 + Math.random() * 6.3;
        globeArr[i3 + 2] = Math.sin(a) * r;
        const col = Math.random() < 0.5 ? cChampagne : cPastelPink;
        colGlobeArr[i3] = col.r;
        colGlobeArr[i3 + 1] = col.g;
        colGlobeArr[i3 + 2] = col.b;
      }
    }

    // ------------------------------------------------------------------------
    // 3. TRÁI TIM HẠT BỤI HỒNG SAN HÔ RỖNG GIỮA LIỀN MẠCH (@lvtofficail)
    // ------------------------------------------------------------------------
    const ptHeart = sampleHeart(Math.random());
    const uRoll = Math.random();
    let radialScale;
    let hCol;
    let heartBand;

    // Nhóm hạt trái tim đỉnh cây thông nở rộ thẳng thành lõi viền chính sáng rực!
    if (isTopHeart || uRoll < 0.48) {
      const g = (Math.random() + Math.random() - 1.0) * 0.042;
      radialScale = 0.99 + g;
      hCol = isTopHeart ? (Math.random() < 0.3 ? cHeartLight : cHeartHot) : (Math.random() < 0.35 ? cHeartLight : cHeartMain);
      heartBand = 0.0;
    } else if (uRoll < 0.8) {
      const inward = Math.pow(Math.random(), 1.85) * 0.28;
      radialScale = 0.96 - inward;
      hCol = inward < 0.1 ? cHeartMain : cHeartHot;
      heartBand = 1.0;
    } else {
      const outward = Math.pow(Math.random(), 1.65) * 0.32;
      radialScale = 1.02 + outward;
      hCol = outward < 0.12 ? cHeartHot : cHeartDeep;
      heartBand = 2.0;
    }

    const hScale = 0.218 * radialScale;
    const px = ptHeart.x * hScale;
    const py = ptHeart.y * hScale + 1.45;
    const pz = (Math.random() - 0.5) * (heartBand < 0.5 ? 0.38 : 0.72);

    heartArr[i3] = px;
    heartArr[i3 + 1] = py;
    heartArr[i3 + 2] = pz;

    const normVec = new THREE.Vector3(px, py - 1.45, pz * 0.5);
    if (normVec.lengthSq() > 0.0001) normVec.normalize();
    heartNormArr[i3] = normVec.x;
    heartNormArr[i3 + 1] = normVec.y;
    heartNormArr[i3 + 2] = normVec.z;

    colHeartArr[i3] = hCol.r;
    colHeartArr[i3 + 1] = hCol.g;
    colHeartArr[i3 + 2] = hCol.b;

    // ------------------------------------------------------------------------
    // 4. HƯỚNG NỔ TUNG 3D & METADATA
    // ------------------------------------------------------------------------
    const dir = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.35,
      Math.random() - 0.5
    ).normalize();
    const speed = 0.65 + Math.random() * 1.5;
    explodeArr[i3] = dir.x * speed;
    explodeArr[i3 + 1] = dir.y * speed;
    explodeArr[i3 + 2] = dir.z * speed;

    metaArr[i4] = hNorm;
    metaArr[i4 + 1] = randPhase;
    metaArr[i4 + 2] = sizeScale;
    metaArr[i4 + 3] = heartBand;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(introArr, 3));
  geo.setAttribute("aIntro", new THREE.BufferAttribute(introArr, 3));
  geo.setAttribute("aColIntro", new THREE.BufferAttribute(colIntroArr, 3));
  geo.setAttribute("aGlobe", new THREE.BufferAttribute(globeArr, 3));
  geo.setAttribute("aColGlobe", new THREE.BufferAttribute(colGlobeArr, 3));
  geo.setAttribute("aHeart", new THREE.BufferAttribute(heartArr, 3));
  geo.setAttribute("aHeartNormal", new THREE.BufferAttribute(heartNormArr, 3));
  geo.setAttribute("aColHeart", new THREE.BufferAttribute(colHeartArr, 3));
  geo.setAttribute("aExplodeDir", new THREE.BufferAttribute(explodeArr, 3));
  geo.setAttribute("aMeta", new THREE.BufferAttribute(metaArr, 4));
  geo.setAttribute("aIsTopHeart", new THREE.BufferAttribute(topHeartArr, 1));
  return geo;
}

export function mountScene3({
  mountEl,
  config,
  audio,
  getCameraStream,
  getCameraError,
  onBackToScene2,
}) {
  const hudEl = document.getElementById("scene3-hud");
  const introTextEl = document.getElementById("s3-intro-text");
  const introTitleEl = document.getElementById("s3-intro-title");
  const introToEl = document.getElementById("s3-intro-to");

  const interactiveHudEl = document.getElementById("s3-interactive-hud");
  const backBtn = document.getElementById("back-to-scene2-btn");
  const headerTitleEl = document.getElementById("s3-header-title");
  const bottomSubEl = document.getElementById("s3-bottom-subtitle");
  const heartCaptionEl = document.getElementById("s3-heart-caption");
  const heartTitleEl = document.getElementById("s3-heart-title");
  const heartSubEl = document.getElementById("s3-heart-sub");
  const pinchCaptionEl = document.getElementById("s3-pinch-caption");
  const pinchTitleEl = document.getElementById("s3-pinch-title");
  const pinchTextEl = document.getElementById("s3-pinch-text");

  const webcamBoxEl = document.getElementById("s3-webcam-box");
  const webcamVideoEl = document.getElementById("s3-webcam-video");
  const webcamCanvasEl = document.getElementById("s3-webcam-overlay");
  const gestureBadgeEl = document.getElementById("s3-gesture-badge");
  const cameraRetryBtn = document.getElementById("s3-camera-retry-btn");
  const modeButtons = Array.from(document.querySelectorAll("[data-s3-mode]"));

  const s3Cfg = config.scene3;
  introTitleEl.textContent = s3Cfg.introTitle;
  introToEl.textContent = s3Cfg.introTo;
  headerTitleEl.textContent = s3Cfg.headerTitle;
  bottomSubEl.textContent = s3Cfg.bottomSubtitle;
  heartTitleEl.textContent = s3Cfg.heartTitle;
  heartSubEl.textContent = s3Cfg.heartSubtitle;

  hudEl.classList.remove("hidden");
  introTextEl.classList.add("hidden");
  introTitleEl.classList.remove("writing");
  introToEl.classList.remove("writing");
  interactiveHudEl.classList.add("hidden");
  heartCaptionEl.classList.add("hidden");
  pinchCaptionEl.classList.add("hidden");
  webcamBoxEl.classList.add("hidden");
  if (cameraRetryBtn) cameraRetryBtn.classList.add("hidden");

  const width = mountEl.clientWidth || window.innerWidth;
  const height = mountEl.clientHeight || window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  mountEl.innerHTML = "";
  mountEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);
  camera.position.set(0, 0.3, 15.8);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.72, 0.45, 0.84);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const cardLight = new THREE.PointLight(0xffe8c2, 4, 28);
  cardLight.position.set(0, 3, 11);
  scene.add(cardLight);

  // 2.200 hạt sao/tuyết nền 2 lớp chiều sâu
  const bgTex = createSoftParticleTexture();
  const BG_COUNT = 2200;
  const bgPos = new Float32Array(BG_COUNT * 3);
  const bgCol = new Float32Array(BG_COUNT * 3);
  for (let i = 0; i < BG_COUNT; i++) {
    bgPos[i * 3] = (Math.random() - 0.5) * 50;
    bgPos[i * 3 + 1] = (Math.random() - 0.5) * 34;
    bgPos[i * 3 + 2] = -5 - Math.random() * 28;
    const tint = Math.random() < 0.35 ? new THREE.Color("#ffc2e2") : new THREE.Color("#ffffff");
    bgCol[i * 3] = tint.r;
    bgCol[i * 3 + 1] = tint.g;
    bgCol[i * 3 + 2] = tint.b;
  }
  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute("color", new THREE.BufferAttribute(bgCol, 3));
  const bgPoints = new THREE.Points(
    bgGeo,
    new THREE.PointsMaterial({
      size: 0.2,
      map: bgTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  scene.add(bgPoints);

  // 40.000 hạt GPU HDR chính
  const COUNT = 40000;
  const mainGeo = buildParticleGeometry(COUNT);
  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: dpr },
    uRiseProgress: { value: 0 },
    uExplode: { value: 0 },
    uMixGlobe: { value: 0 },
    uMixHeart: { value: 0 },
    uBeat: { value: 0 },
    uDimFactor: { value: 1.0 },
  };

  const mainMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mainGroup = new THREE.Group();
  const mainPoints = new THREE.Points(mainGeo, mainMat);
  mainPoints.frustumCulled = false;
  mainGroup.add(mainPoints);
  scene.add(mainGroup);

  // Vòng 8 thẻ ảnh Polaroid (giữ màu dưới ngưỡng bloom 0.84 để chữ viết trên giấy luôn sắc nét)
  const polaroidGroup = new THREE.Group();
  polaroidGroup.visible = false;
  scene.add(polaroidGroup);

  const polaroids = [];
  const polaroidTextures = [];
  const polaroidItems = s3Cfg.polaroids || [];
  polaroidItems.forEach((item, idx) => {
    const cardGroup = new THREE.Group();
    const tex = createPolaroidTexture(item.src, item.title, item.caption);
    polaroidTextures.push(tex);

    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 2.38),
      new THREE.MeshBasicMaterial({ map: tex, color: 0xd4cec4, side: THREE.DoubleSide })
    );
    card.userData.polaroidIndex = idx;
    cardGroup.add(card);

    const backGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 2.46),
      new THREE.MeshBasicMaterial({
        color: 0xffdf99,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
      })
    );
    backGlow.position.z = -0.015;
    backGlow.userData.polaroidIndex = idx;
    cardGroup.add(backGlow);

    cardGroup.userData.polaroidIndex = idx;
    cardGroup.userData.item = item;
    polaroidGroup.add(cardGroup);
    polaroids.push({ group: cardGroup, item, idx });
  });

  let phase = "intro"; // "intro" | "explode" | "interactive"
  let mode = "open"; // "open" | "peace" | "pinch" | "fist"
  let selectedPolaroidIdx = 0;
  let phaseTime = 0;
  let introExploded = false;
  let introTextShown = false;
  let disposed = false;

  let mixGlobeVal = 0;
  let mixHeartVal = 0;
  let dimVal = 1.0;

  let targetRotY = 0;
  let targetRotX = 0;
  let targetCamZ = 15.8;
  let ringOrbitAngle = 0;
  let handOffsetX = 0.5;
  let tracker = null;

  const GESTURE_LABELS = {
    open: "🖐️ Xòe tay",
    peace: "✌️ Bung ảnh",
    pinch: "👌 Phóng ảnh",
    fist: "✊ Trái tim",
  };

  function setInteractiveMode(nextMode, explicitIdx = null) {
    if (phase !== "interactive") return;
    mode = nextMode;

    modeButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.s3Mode === mode);
    });
    gestureBadgeEl.textContent = GESTURE_LABELS[mode] || "🖐️ Xòe tay";

    if (mode === "fist") {
      headerTitleEl.classList.add("hidden");
      heartCaptionEl.classList.remove("hidden");
      pinchCaptionEl.classList.add("hidden");
      polaroidGroup.visible = false;
    } else if (mode === "pinch") {
      headerTitleEl.classList.remove("hidden");
      heartCaptionEl.classList.add("hidden");
      polaroidGroup.visible = true;

      if (typeof explicitIdx === "number") {
        selectedPolaroidIdx = explicitIdx;
      } else if (polaroids.length > 0) {
        let bestIdx = 0;
        let bestZ = -Infinity;
        polaroids.forEach((_, i) => {
          const ang = (i / polaroids.length) * Math.PI * 2 + ringOrbitAngle;
          const zVal = Math.cos(ang);
          if (zVal > bestZ) {
            bestZ = zVal;
            bestIdx = i;
          }
        });
        selectedPolaroidIdx = bestIdx;
      }

      const sel = polaroids[selectedPolaroidIdx];
      if (sel) {
        pinchTitleEl.textContent = sel.item.title || "";
        pinchTextEl.textContent = sel.item.caption || "";
        pinchCaptionEl.classList.remove("hidden");
      }
    } else if (mode === "peace") {
      headerTitleEl.classList.remove("hidden");
      heartCaptionEl.classList.add("hidden");
      pinchCaptionEl.classList.add("hidden");
      polaroidGroup.visible = true;
    } else {
      headerTitleEl.classList.remove("hidden");
      heartCaptionEl.classList.add("hidden");
      pinchCaptionEl.classList.add("hidden");
      polaroidGroup.visible = false;
    }

    if (tracker) {
      tracker.syncMode(mode);
    }
  }

  function triggerExplosion() {
    if (introExploded || phase !== "intro") return;
    introExploded = true;
    phase = "explode";
    phaseTime = 0;
    introTextEl.classList.add("hidden");
    audio.playGiftOpen();
  }

  async function startHandTracking(forceRetry = false) {
    if (tracker) {
      tracker.stop();
      tracker = null;
    }
    if (cameraRetryBtn) cameraRetryBtn.classList.add("hidden");

    try {
      const stream = getCameraStream ? await getCameraStream(forceRetry) : null;
      if (stream && !disposed) {
        webcamBoxEl.classList.remove("hidden");
        tracker = new HandTracker({
          videoEl: webcamVideoEl,
          canvasEl: webcamCanvasEl,
          onGesture: (g) => {
            if (!disposed) {
              audio.playSparkle();
              setInteractiveMode(g);
            }
          },
          onMove: (nx, ny) => {
            handOffsetX = nx;
            targetRotY = (nx - 0.5) * 3.4;
            targetRotX = (ny - 0.5) * 0.95;
          },
        });
        const ok = await tracker.start(stream);
        if (ok && !disposed) {
          tracker.syncMode(mode);
          return;
        }
      }
    } catch {
      // handled below via retry button
    }

    if (disposed) return;
    webcamBoxEl.classList.add("hidden");
    if (cameraRetryBtn) {
      const err = getCameraError ? getCameraError() : "";
      if (err === "busy") {
        cameraRetryBtn.textContent = "📷 Camera đang bận ở tab khác — Bấm thử lại";
      } else if (err === "denied") {
        cameraRetryBtn.textContent = "📷 Mở quyền Camera để theo dõi tay";
      } else {
        cameraRetryBtn.textContent = "📷 Bật nhận diện tay";
      }
      cameraRetryBtn.classList.remove("hidden");
    }
  }

  function enterInteractivePhase() {
    phase = "interactive";
    phaseTime = 0;
    mainGroup.position.x = 0;
    // Chuẩn hóa góc xoay về [-π, π] để không bị giật mạnh khi chuyển sang theo tay
    const twoPi = Math.PI * 2;
    mainGroup.rotation.y = (((mainGroup.rotation.y + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
    interactiveHudEl.classList.remove("hidden");
    setInteractiveMode("open");
    startHandTracking(false);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let dragMoved = false;

  const onPointerDown = (e) => {
    if (e.target !== renderer.domElement) return;
    isDragging = true;
    dragMoved = false;
    dragStart = { x: e.clientX, y: e.clientY };
  };

  const onPointerMove = (e) => {
    if (!isDragging || phase !== "interactive") return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > 4) dragMoved = true;
    targetRotY += dx * 0.008;
    targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.005, -0.6, 0.6);
    if (mode === "peace") {
      ringOrbitAngle += dx * 0.006;
    }
    dragStart = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    if (dragMoved || e.target !== renderer.domElement) return;

    if (phase === "intro" && phaseTime > 1.8) {
      triggerExplosion();
      return;
    }

    if (phase === "interactive" && (mode === "peace" || mode === "pinch")) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(polaroidGroup.children, true);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.polaroidIndex;
        if (typeof idx === "number") {
          audio.playSparkle();
          setInteractiveMode("pinch", idx);
        }
      } else if (mode === "pinch") {
        setInteractiveMode("peace");
      }
    }
  };

  const onWheel = (e) => {
    targetCamZ = THREE.MathUtils.clamp(targetCamZ + e.deltaY * 0.008, 10.5, 22.0);
  };

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("wheel", onWheel, { passive: true });

  const onModeBtnClick = (e) => {
    audio.playSparkle();
    setInteractiveMode(e.currentTarget.dataset.s3Mode);
  };
  modeButtons.forEach((btn) => btn.addEventListener("click", onModeBtnClick));

  const onBackClick = () => onBackToScene2();
  backBtn.addEventListener("click", onBackClick);

  const onCameraRetryClick = () => {
    audio.playSparkle();
    startHandTracking(true);
  };
  if (cameraRetryBtn) {
    cameraRetryBtn.addEventListener("click", onCameraRetryClick);
  }

  const onResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(w, h);
    composer.setSize(w, h);
    uniforms.uPixelRatio.value = nextDpr;
  };
  window.addEventListener("resize", onResize);

  let rafId = 0;
  let prev = performance.now();
  let elapsed = 0;

  function animate(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    elapsed += dt;
    phaseTime += dt;

    uniforms.uTime.value = elapsed;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, Math.min(1, dt * 6));

    const bgAttr = bgGeo.getAttribute("position");
    for (let i = 0; i < BG_COUNT; i++) {
      let y = bgAttr.getY(i) - dt * 0.55;
      if (y < -17) y = 17;
      bgAttr.setY(i, y);
    }
    bgAttr.needsUpdate = true;

    if (phase === "intro") {
      const targetShiftX = window.innerWidth > 680 ? -2.35 : 0;
      mainGroup.position.x = THREE.MathUtils.lerp(mainGroup.position.x, targetShiftX, Math.min(1, dt * 4));
      mainGroup.rotation.y += dt * 0.42;

      uniforms.uRiseProgress.value = Math.min(1, phaseTime / 2.9);
      uniforms.uExplode.value = 0;
      uniforms.uMixGlobe.value = 0;
      uniforms.uMixHeart.value = 0;
      uniforms.uDimFactor.value = 1.0;

      if (phaseTime > 2.1 && !introTextShown) {
        introTextShown = true;
        introTextEl.classList.remove("hidden");
        introTitleEl.classList.add("writing");
        introToEl.classList.add("writing");
      }

      if (phaseTime > 7.2) {
        triggerExplosion();
      }
    } else if (phase === "explode") {
      mainGroup.position.x = THREE.MathUtils.lerp(mainGroup.position.x, 0, Math.min(1, dt * 3));
      mainGroup.rotation.y += dt * 0.65;

      uniforms.uRiseProgress.value = 1.0;
      uniforms.uExplode.value = Math.min(1, phaseTime / 1.45);
      uniforms.uMixGlobe.value = 0;
      uniforms.uMixHeart.value = 0;
      uniforms.uDimFactor.value = 1.0;
      bloomPass.strength = 0.72 + Math.sin(Math.min(1, phaseTime / 1.45) * Math.PI) * 0.56;

      if (phaseTime > 1.45) {
        bloomPass.strength = 0.72;
        enterInteractivePhase();
      }
    } else if (phase === "interactive") {
      const isHeart = mode === "fist";
      const targetMixGlobe = 1.0;
      const targetMixHeart = isHeart ? 1.0 : 0.0;
      const targetDim = mode === "peace" || mode === "pinch" ? 0.54 : 1.0;

      mixGlobeVal = THREE.MathUtils.lerp(mixGlobeVal, targetMixGlobe, Math.min(1, dt * 2.8));
      mixHeartVal = THREE.MathUtils.lerp(mixHeartVal, targetMixHeart, Math.min(1, dt * 3.0));
      dimVal = THREE.MathUtils.lerp(dimVal, targetDim, Math.min(1, dt * 4.0));

      uniforms.uMixGlobe.value = mixGlobeVal;
      uniforms.uMixHeart.value = mixHeartVal;
      uniforms.uDimFactor.value = dimVal;

      if (isHeart) {
        const beatPhase = (elapsed * 1.18) % 1.0;
        const p1 = Math.exp(-Math.pow((beatPhase - 0.14) / 0.055, 2));
        const p2 = 0.68 * Math.exp(-Math.pow((beatPhase - 0.3) / 0.068, 2));
        uniforms.uBeat.value = p1 + p2;
        mainGroup.rotation.y = THREE.MathUtils.lerp(
          mainGroup.rotation.y,
          Math.sin(elapsed * 0.55) * 0.14 + targetRotY * 0.35,
          dt * 3.5
        );
        mainGroup.rotation.x = THREE.MathUtils.lerp(mainGroup.rotation.x, targetRotX * 0.25, dt * 4);
      } else {
        uniforms.uBeat.value = 0;
        mainGroup.rotation.y += dt * 0.22 + (targetRotY - mainGroup.rotation.y) * dt * 2.2;
        mainGroup.rotation.x = THREE.MathUtils.lerp(mainGroup.rotation.x, targetRotX, dt * 3);
      }

      if (polaroidGroup.visible) {
        ringOrbitAngle += dt * (0.26 + (handOffsetX - 0.5) * 0.9);
        polaroids.forEach((p, i) => {
          const ang = (i / polaroids.length) * Math.PI * 2 + ringOrbitAngle;
          const isFocused = mode === "pinch" && i === selectedPolaroidIdx;

          if (isFocused) {
            p.group.position.lerp(new THREE.Vector3(0, 0.25, 8.8), Math.min(1, dt * 7));
            p.group.scale.lerp(new THREE.Vector3(1.52, 1.52, 1.52), Math.min(1, dt * 7));
            p.group.rotation.x = THREE.MathUtils.lerp(p.group.rotation.x, targetRotX * 0.22, Math.min(1, dt * 6));
            p.group.rotation.y = THREE.MathUtils.lerp(
              p.group.rotation.y,
              (handOffsetX - 0.5) * 0.28 + Math.sin(elapsed * 1.4) * 0.04,
              Math.min(1, dt * 6)
            );
            p.group.rotation.z = THREE.MathUtils.lerp(p.group.rotation.z, 0, Math.min(1, dt * 6));
          } else {
            const rad = 6.5;
            const targetP = new THREE.Vector3(
              Math.sin(ang) * rad,
              Math.sin(elapsed * 1.4 + i) * 0.28,
              Math.cos(ang) * rad
            );
            p.group.position.lerp(targetP, Math.min(1, dt * 6));
            const s = mode === "pinch" ? 0.72 : 1.0;
            p.group.scale.lerp(new THREE.Vector3(s, s, s), Math.min(1, dt * 6));
            p.group.lookAt(camera.position);
            p.group.rotateZ((i % 2 === 0 ? 1 : -1) * 0.06);
          }
        });
      }
    }

    composer.render();
  }

  rafId = requestAnimationFrame(animate);

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (tracker) {
        tracker.stop();
        tracker = null;
      }
      hudEl.classList.add("hidden");
      introTextEl.classList.add("hidden");
      introTitleEl.classList.remove("writing");
      introToEl.classList.remove("writing");
      interactiveHudEl.classList.add("hidden");
      webcamBoxEl.classList.add("hidden");
      if (cameraRetryBtn) cameraRetryBtn.classList.add("hidden");
      heartCaptionEl.classList.add("hidden");
      pinchCaptionEl.classList.add("hidden");

      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      modeButtons.forEach((btn) => btn.removeEventListener("click", onModeBtnClick));
      backBtn.removeEventListener("click", onBackClick);
      if (cameraRetryBtn) cameraRetryBtn.removeEventListener("click", onCameraRetryClick);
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
      polaroidTextures.forEach((t) => t.dispose());
      bgTex.dispose();
      composer.dispose();
      renderer.dispose();
      mountEl.innerHTML = "";
    },
  };
}
