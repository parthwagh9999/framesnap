const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");
const errBanner = document.getElementById("errBanner");
const colorPick = document.getElementById("colorPick");
const backdropPick = document.getElementById("backdropPick");
const textPop = document.getElementById("textPop");
const textInput = document.getElementById("textInput");

let origImg = new Image();
let tool = "blur";
let beautify = false;
let stepNum = 1;
let annotations = [];
let cropRect = null;
const undoStack = [];

let dragging = false;
let sx = 0;
let sy = 0;
let pendingTextPos = null;

function getSrcRect() {
  if (!origImg.width) return { x: 0, y: 0, w: 0, h: 0 };
  return cropRect || { x: 0, y: 0, w: origImg.width, h: origImg.height };
}

function getPad() {
  return beautify ? 48 : 0;
}

function pushUndo() {
  undoStack.push({
    annotations: annotations.map((a) => ({ ...a })),
    cropRect: cropRect ? { ...cropRect } : null,
    stepNum
  });
  if (undoStack.length > 30) undoStack.shift();
}

function drawBackdrop(w, h) {
  const preset = backdropPick.value;
  const g = ctx.createLinearGradient(0, 0, w, h);
  if (preset === "sunset") {
    g.addColorStop(0, "#F97316");
    g.addColorStop(0.5, "#EC4899");
    g.addColorStop(1, "#8B5CF6");
  } else if (preset === "slate") {
    g.addColorStop(0, "#1E293B");
    g.addColorStop(0.5, "#334155");
    g.addColorStop(1, "#0F172A");
  } else {
    g.addColorStop(0, "#4F46E5");
    g.addColorStop(0.5, "#0EA5E9");
    g.addColorStop(1, "#10B981");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function roundRectPath(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function pixelateRect(x, y, w, h, minX, minY, maxW, maxH) {
  const bx1 = Math.max(0, minX);
  const by1 = Math.max(0, minY);
  const bx2 = Math.min(cv.width, minX + maxW);
  const by2 = Math.min(cv.height, minY + maxH);

  const x1 = Math.max(bx1, Math.min(bx2, Math.round(Math.min(x, x + w))));
  const y1 = Math.max(by1, Math.min(by2, Math.round(Math.min(y, y + h))));
  const x2 = Math.max(bx1, Math.min(bx2, Math.round(Math.max(x, x + w))));
  const y2 = Math.max(by1, Math.min(by2, Math.round(Math.max(y, y + h))));

  const rw = x2 - x1;
  const rh = y2 - y1;
  if (rw < 1 || rh < 1) return;

  const block = 14;
  const imgData = ctx.getImageData(x1, y1, rw, rh);
  const d = imgData.data;

  for (let by = 0; by < rh; by += block) {
    const bh = Math.min(block, rh - by);
    for (let bx = 0; bx < rw; bx += block) {
      const bw = Math.min(block, rw - bx);
      let sr = 0, sg = 0, sb = 0, sa = 0, count = 0;
      for (let py = by; py < by + bh; py++) {
        for (let px = bx; px < bx + bw; px++) {
          const i = (py * rw + px) * 4;
          sr += d[i];
          sg += d[i + 1];
          sb += d[i + 2];
          sa += d[i + 3];
          count++;
        }
      }
      const r = Math.round(sr / count);
      const g = Math.round(sg / count);
      const b = Math.round(sb / count);
      const a = Math.round(sa / count);
      for (let py = by; py < by + bh; py++) {
        for (let px = bx; px < bx + bw; px++) {
          const i = (py * rw + px) * 4;
          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
          d[i + 3] = a;
        }
      }
    }
  }
  ctx.putImageData(imgData, x1, y1);
}

function drawArrow(x1, y1, x2, y2, color) {
  const headLen = 18;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAnnotation(ann, ox, oy, pad, src) {
  if (ann.type === "blur") {
    pixelateRect(ann.x + ox, ann.y + oy, ann.w, ann.h, pad, pad, src.w, src.h);
  } else if (ann.type === "box") {
    ctx.save();
    ctx.strokeStyle = ann.color || "#EF4444";
    ctx.lineWidth = 4;
    ctx.strokeRect(ann.x + ox, ann.y + oy, ann.w, ann.h);
    ctx.restore();
  } else if (ann.type === "arrow") {
    drawArrow(ann.x1 + ox, ann.y1 + oy, ann.x2 + ox, ann.y2 + oy, ann.color || "#EF4444");
  } else if (ann.type === "step") {
    const cx = ann.x + ox;
    const cy = ann.y + oy;
    ctx.save();
    ctx.fillStyle = ann.color || "#EF4444";
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 18px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(ann.num), cx, cy + 1);
    ctx.restore();
  } else if (ann.type === "text") {
    const tx = ann.x + ox;
    const ty = ann.y + oy;
    ctx.save();
    ctx.font = "700 18px -apple-system, sans-serif";
    const metrics = ctx.measureText(ann.text);
    const padX = 8;
    const boxW = metrics.width + padX * 2;
    const boxH = 28;
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    roundRectPath(tx - padX, ty - 19, boxW, boxH, 6);
    ctx.fill();
    ctx.strokeStyle = ann.color || "#EF4444";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(ann.text, tx, ty - 5);
    ctx.restore();
  }
}

function renderCanvas() {
  if (!origImg.width) {
    cv.width = 720;
    cv.height = 420;
    ctx.fillStyle = "#181822";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Click the FrameSnap icon on any regular webpage to capture a screenshot.", cv.width / 2, cv.height / 2);
    return;
  }

  const src = getSrcRect();
  const pad = getPad();
  cv.width = src.w + pad * 2;
  cv.height = src.h + pad * 2;

  if (beautify) {
    drawBackdrop(cv.width, cv.height);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.42)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#000";
    roundRectPath(pad, pad, src.w, src.h, 12);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRectPath(pad, pad, src.w, src.h, 12);
    ctx.clip();
    ctx.drawImage(origImg, src.x, src.y, src.w, src.h, pad, pad, src.w, src.h);
    ctx.restore();
  } else {
    ctx.drawImage(origImg, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h);
  }

  const ox = pad - src.x;
  const oy = pad - src.y;
  for (const ann of annotations) {
    drawAnnotation(ann, ox, oy, pad, src);
  }
}

function toCanvasCoords(e) {
  const r = cv.getBoundingClientRect();
  return [
    (e.clientX - r.left) * (cv.width / r.width),
    (e.clientY - r.top) * (cv.height / r.height)
  ];
}

function canvasToImageCoords(cx, cy) {
  const src = getSrcRect();
  const pad = getPad();
  return [cx - pad + src.x, cy - pad + src.y];
}

function hideTextPopover() {
  textPop.classList.remove("show");
  textInput.value = "";
  pendingTextPos = null;
}

function commitTextPopover() {
  const txt = textInput.value.trim();
  if (txt && pendingTextPos) {
    pushUndo();
    annotations.push({
      type: "text",
      x: pendingTextPos.x,
      y: pendingTextPos.y,
      text: txt,
      color: colorPick.value
    });
    renderCanvas();
  }
  hideTextPopover();
}

cv.addEventListener("mousedown", (e) => {
  if (!origImg.width) return;
  hideTextPopover();
  const [cx, cy] = toCanvasCoords(e);
  const [ix, iy] = canvasToImageCoords(cx, cy);

  if (tool === "step") {
    pushUndo();
    annotations.push({ type: "step", x: ix, y: iy, num: stepNum++, color: colorPick.value });
    renderCanvas();
    return;
  }

  if (tool === "text") {
    pendingTextPos = { x: ix, y: iy };
    textPop.style.left = `${Math.max(12, Math.min(e.clientX, window.innerWidth - 290))}px`;
    textPop.style.top = `${Math.max(60, Math.min(e.clientY, window.innerHeight - 60))}px`;
    textPop.classList.add("show");
    textInput.focus();
    return;
  }

  dragging = true;
  sx = cx;
  sy = cy;
});

cv.addEventListener("mousemove", (e) => {
  if (!dragging || !origImg.width) return;
  renderCanvas();
  const [ex, ey] = toCanvasCoords(e);
  ctx.save();
  if (tool === "arrow") {
    drawArrow(sx, sy, ex, ey, colorPick.value);
  } else {
    ctx.strokeStyle = tool === "blur" ? "#38BDF8" : tool === "crop" ? "#FFFFFF" : colorPick.value;
    ctx.lineWidth = 3;
    if (tool === "blur" || tool === "crop") ctx.setLineDash([6, 4]);
    ctx.strokeRect(Math.min(sx, ex), Math.min(sy, ey), Math.abs(ex - sx), Math.abs(ey - sy));
  }
  ctx.restore();
});

window.addEventListener("mouseup", (e) => {
  if (!dragging) return;
  dragging = false;
  const [ex, ey] = toCanvasCoords(e);
  if (Math.hypot(ex - sx, ey - sy) < 5) {
    renderCanvas();
    return;
  }

  const [ix1, iy1] = canvasToImageCoords(sx, sy);
  const [ix2, iy2] = canvasToImageCoords(ex, ey);

  if (tool === "arrow") {
    pushUndo();
    annotations.push({ type: "arrow", x1: ix1, y1: iy1, x2: ix2, y2: iy2, color: colorPick.value });
  } else if (tool === "crop") {
    const src = getSrcRect();
    const x1 = Math.max(src.x, Math.min(src.x + src.w, Math.round(Math.min(ix1, ix2))));
    const y1 = Math.max(src.y, Math.min(src.y + src.h, Math.round(Math.min(iy1, iy2))));
    const x2 = Math.max(src.x, Math.min(src.x + src.w, Math.round(Math.max(ix1, ix2))));
    const y2 = Math.max(src.y, Math.min(src.y + src.h, Math.round(Math.max(iy1, iy2))));
    if (x2 - x1 >= 16 && y2 - y1 >= 16) {
      pushUndo();
      cropRect = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
  } else {
    const rx = Math.min(ix1, ix2);
    const ry = Math.min(iy1, iy2);
    const rw = Math.abs(ix2 - ix1);
    const rh = Math.abs(iy2 - iy1);
    if (rw >= 3 && rh >= 3) {
      pushUndo();
      annotations.push({
        type: tool === "blur" ? "blur" : "box",
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        color: colorPick.value
      });
    }
  }
  renderCanvas();
});

function setTool(t, btnId) {
  tool = t;
  hideTextPopover();
  ["tBlur", "tBox", "tArrow", "tStep", "tText", "tCrop"].forEach((id) => {
    document.getElementById(id).classList.toggle("active", id === btnId);
  });
}

document.getElementById("tBlur").addEventListener("click", () => setTool("blur", "tBlur"));
document.getElementById("tBox").addEventListener("click", () => setTool("box", "tBox"));
document.getElementById("tArrow").addEventListener("click", () => setTool("arrow", "tArrow"));
document.getElementById("tStep").addEventListener("click", () => setTool("step", "tStep"));
document.getElementById("tText").addEventListener("click", () => setTool("text", "tText"));
document.getElementById("tCrop").addEventListener("click", () => setTool("crop", "tCrop"));

document.getElementById("tBeau").addEventListener("click", (e) => {
  beautify = !beautify;
  e.target.classList.toggle("active", beautify);
  renderCanvas();
});

backdropPick.addEventListener("change", () => {
  if (!beautify) {
    beautify = true;
    document.getElementById("tBeau").classList.add("active");
  }
  renderCanvas();
});

document.getElementById("tUndo").addEventListener("click", () => {
  hideTextPopover();
  const prev = undoStack.pop();
  if (!prev) return;
  annotations = prev.annotations;
  cropRect = prev.cropRect;
  stepNum = prev.stepNum;
  renderCanvas();
});

document.getElementById("tReset").addEventListener("click", () => {
  hideTextPopover();
  beautify = false;
  document.getElementById("tBeau").classList.remove("active");
  annotations = [];
  cropRect = null;
  undoStack.length = 0;
  stepNum = 1;
  renderCanvas();
});

document.getElementById("textOkBtn").addEventListener("click", commitTextPopover);
document.getElementById("textCancelBtn").addEventListener("click", hideTextPopover);
textInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") commitTextPopover();
  if (e.key === "Escape") hideTextPopover();
});

document.getElementById("copyBtn").addEventListener("click", (e) => {
  const btn = e.target;
  cv.toBlob(async (blob) => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      btn.textContent = "Copied ✓";
    } catch {
      btn.textContent = "Use Save PNG";
    }
    setTimeout(() => { btn.textContent = "Copy PNG"; }, 1600);
  });
});

document.getElementById("dlBtn").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = cv.toDataURL("image/png");
  a.download = `framesnap-${Date.now()}.png`;
  a.click();
});

chrome.storage.session.get(["fsCapture", "fsError"], ({ fsCapture, fsError }) => {
  if (fsError) {
    errBanner.textContent = fsError;
    errBanner.classList.add("show");
  }
  if (!fsCapture) {
    renderCanvas();
    return;
  }
  origImg.onload = renderCanvas;
  origImg.src = fsCapture;
});
