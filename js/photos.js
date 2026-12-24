import * as THREE from "three";

// ============================================================================
// TẢI ẢNH THÀNH TEXTURE 3D CHUẨN TỈ LỆ (HỖ TRỢ CẢ SVG MẶC ĐỊNH & JPG/PNG THẬT)
// ============================================================================

function drawCover(ctx, img, width, height) {
  const iw = img.naturalWidth || img.width || width;
  const ih = img.naturalHeight || img.height || height;
  const scale = Math.max(width / iw, height / ih);
  const sw = width / scale;
  const sh = height / scale;
  const sx = (iw - sw) * 0.5;
  const sy = (ih - sh) * 0.5;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
}

function drawFallbackArt(ctx, width, height, label = "Bé Ỉn ❄️") {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#162952");
  grad.addColorStop(1, "#2a4c82");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 36px 'Baloo 2', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("❄ Merry Christmas ❄", width / 2, height * 0.44);

  ctx.fillStyle = "#ffffff";
  ctx.font = "600 28px 'Nunito', sans-serif";
  ctx.fillText(label, width / 2, height * 0.56);
}

export function loadPhotoTexture(src, fallbackLabel = "Kỷ niệm Giáng Sinh") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");

  drawFallbackArt(ctx, canvas.width, canvas.height, fallbackLabel);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCover(ctx, img, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  img.src = src;

  return texture;
}

export function createPolaroidTexture(src, title = "", caption = "") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");

  const padX = 28;
  const padTop = 28;
  const photoW = 512 - padX * 2;
  const photoH = 446;

  function renderCard(photoImg) {
    ctx.clearRect(0, 0, 512, 640);

    // Nền giấy Polaroid kem ấm (giữ dưới ngưỡng bloom để chữ cực kỳ sắc nét)
    ctx.fillStyle = "#ded8ce";
    ctx.fillRect(0, 0, 512, 640);

    // Viền mảnh sang trọng
    ctx.strokeStyle = "rgba(214, 198, 178, 0.7)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 636);

    // Khung ảnh phía trên
    ctx.save();
    ctx.beginPath();
    ctx.rect(padX, padTop, photoW, photoH);
    ctx.clip();
    if (photoImg) {
      const iw = photoImg.naturalWidth || photoImg.width || photoW;
      const ih = photoImg.naturalHeight || photoImg.height || photoH;
      const scale = Math.max(photoW / iw, photoH / ih);
      const sw = photoW / scale;
      const sh = photoH / scale;
      const sx = (iw - sw) * 0.5;
      const sy = (ih - sh) * 0.5;
      ctx.drawImage(photoImg, sx, sy, sw, sh, padX, padTop, photoW, photoH);
    } else {
      ctx.translate(padX, padTop);
      drawFallbackArt(ctx, photoW, photoH, title || "Bé Ỉn ❄️");
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.1)";
    ctx.lineWidth = 2;
    ctx.strokeRect(padX, padTop, photoW, photoH);

    // Chú thích viết đẹp & sắc nét trên lề trắng dưới cùng
    ctx.textAlign = "center";
    ctx.fillStyle = "#881337";
    ctx.font = "700 34px 'Baloo 2', 'Segoe UI', sans-serif";
    ctx.fillText(title || "Giáng Sinh Ấm Áp", 256, 536, 452);

    if (caption) {
      ctx.fillStyle = "#334155";
      ctx.font = "700 20px 'Nunito', 'Segoe UI', sans-serif";
      ctx.fillText(caption, 256, 582, 448);
    }
  }

  renderCard(null);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    renderCard(img);
    texture.needsUpdate = true;
  };
  img.src = src;

  return texture;
}
