// Bộ chi tiết của văn phòng 3D dựng theo kiểu thư phòng cổ: vật liệu, hoạ tiết vẽ bằng canvas, án thư, đồ vật, gian phòng.
// Nhân vật nằm ở office-figure.js. Mọi thứ dựng bằng hình khối của three.js, không dùng file mô hình ngoài.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = { ink: 0x1c352f, idle: 0x92a39a, work: 0x3cc79b, wait: 0xffb536, stop: 0xd44531, ok: 0x2e8b57 };
export const T = 1.0; // mặt án cao 1 đơn vị
const PI = Math.PI;

// ---------- hình khối cơ bản ----------

const geos = new Map();
export const geo = (key, make) => geos.get(key) ?? (geos.set(key, make()), geos.get(key));
export const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
export const lit = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

export function mesh(geometry, material, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
export function rbox(w, h, d, r, material, shadow = true) {
  const rr = Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return mesh(geo(`rb|${w}|${h}|${d}|${rr}`, () => new RoundedBoxGeometry(w, h, d, 2, rr)), material, shadow);
}
export const box = (w, h, d, material, shadow = true) => mesh(geo(`b|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material, shadow);
export const cyl = (rt, rb, h, material, seg = 24) => mesh(geo(`c|${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), material);
export const ball = (r, material, seg = 20) => mesh(geo(`s|${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7))), material);
export const capsule = (r, len, material) => mesh(geo(`cap|${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14)), material);
export const torus = (r, tube, material, arc = PI * 2) => mesh(geo(`t|${r}|${tube}|${arc}`, () => new THREE.TorusGeometry(r, tube, 10, 32, arc)), material);
// Hình tròn xoay quanh trục Y (bình, chậu, trống). pts: [bán kính, độ cao] đi từ đáy lên.
const lathe = (pts, material, seg = 32) => mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), material);

export function put(obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  return obj;
}
export const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};

// Nhiều bản sao của một hình (hạt bàn tính, núm ngăn kéo, đầu ngói...) gộp thành một lần vẽ.
// items: [x, y, z, rx, ry, rz, sx, sy, sz]; bỏ trống thì không xoay, không co giãn.
const DUMMY = new THREE.Object3D();
function many(geometry, material, items, shadow = false) {
  const m = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach(([x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx], i) => {
    DUMMY.position.set(x, y, z);
    DUMMY.rotation.set(rx, ry, rz);
    DUMMY.scale.set(sx, sy, sz);
    DUMMY.updateMatrix();
    m.setMatrixAt(i, DUMMY.matrix);
  });
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

// Tấm phẳng bo góc (thảm, mặt bàn...). Nằm trong mặt XY, dày theo +Z.
function roundedShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const q = Math.min(r, w / 2, h / 2);
  s.moveTo(x + q, y);
  s.lineTo(x + w - q, y);
  s.quadraticCurveTo(x + w, y, x + w, y + q);
  s.lineTo(x + w, y + h - q);
  s.quadraticCurveTo(x + w, y + h, x + w - q, y + h);
  s.lineTo(x + q, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - q);
  s.lineTo(x, y + q);
  s.quadraticCurveTo(x, y, x + q, y);
  return s;
}
export function plate(w, h, r, depth, material, uvTile = 0) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w, h, r), { depth, bevelEnabled: false, curveSegments: 10 });
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    if (uvTile) uv.setXY(i, pos.getX(i) / uvTile, pos.getY(i) / uvTile);
    else uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  }
  return mesh(g, material);
}
// Tấm nằm trên sàn: rộng theo X, sâu theo Z, mặt trên ở độ cao y + depth.
const floorPlate = (w, d, r, depth, material, x, y, z, uvTile = 0) => put(plate(w, d, r, depth, material, uvTile), x, y, z, -PI / 2, 0, 0);

// ---------- vật liệu dùng chung ----------

export const M = {
  rose: std(0x5e2c1e, 0.42), // gỗ trắc: khung bàn ghế, xà, khung cửa
  roseDark: std(0x3f1d14, 0.5),
  roseLight: std(0x95532f, 0.48), // lòng ván mặt bàn, mặt ngăn kéo
  lacquer: std(0xa8281f, 0.35), // sơn son
  lacquerDark: std(0x24130f, 0.3), // sơn then
  wood: std(0xc99f6b, 0.55),
  woodDark: std(0x9a7446, 0.6),
  bamboo: std(0xd8b56a, 0.6),
  plaster: std(0xf3ecdc, 0.92), // tường vôi
  stone: std(0xcfc7b6, 0.85),
  stoneDark: std(0x39332f, 0.8),
  tile: std(0x3a4144, 0.7), // ngói
  slate: std(0x29282b, 0.55),
  ink: std(0x1d1714, 0.6),
  inkWet: std(0x0b0908, 0.08),
  paper: std(0xfbf5e6, 0.85),
  felt: std(0x2c3e55, 0.98),
  silkRed: std(0xb3262d, 0.8),
  silkTeal: std(0x1f5f6b, 0.95),
  cushion: std(0xe9b44c, 0.95),
  mat: std(0xd9c79a, 0.95), // chiếu cói
  porcelain: std(0xf8fbfd, 0.25),
  glaze: std(0x2f5fa8, 0.3), // men lam
  clay: std(0x8a4b32, 0.5),
  jade: std(0x3f9d78, 0.3),
  bronze: std(0x8c6a3a, 0.4, { metalness: 0.7 }),
  gold: std(0xe2b33a, 0.28, { metalness: 0.85 }),
  leaf: std(0x3f9d66, 0.8),
  leafDark: std(0x2c7a4f, 0.85),
  soil: std(0x5a4636, 1),
  red: std(0xd9483b, 0.5),
  yellow: std(0xf2c230, 0.5),
};

// ---------- hoạ tiết vẽ bằng canvas ----------

const FONT = '"Be Vietnam Pro", system-ui, sans-serif';
const PAPER = '#f4ead2';
const INK = '#2a1d16';
function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// Trộn hai màu trong không gian sRGB (trộn tuyến tính làm màu đậm bị bạc đi nhiều).
const mix = (a, b, k) => `rgb(${[16, 8, 0].map((sh) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k)).join(', ')})`;
const line = (g, x0, y0, x1, y1) => {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
};

// Một dãy hồi văn (các vòng xoắn vuông) chạy theo trục X, cao h, dài len.
function fretRun(g, len, h) {
  const p = h * 1.3;
  const n = Math.max(1, Math.floor(len / p));
  const gap = (len - n * p) / 2;
  for (let i = 0; i < n; i++) {
    const x = gap + i * p;
    g.beginPath();
    g.moveTo(x + p * 0.12, h * 0.9);
    g.lineTo(x + p * 0.12, h * 0.1);
    g.lineTo(x + p * 0.88, h * 0.1);
    g.lineTo(x + p * 0.88, h * 0.9);
    g.lineTo(x + p * 0.38, h * 0.9);
    g.lineTo(x + p * 0.38, h * 0.4);
    g.lineTo(x + p * 0.63, h * 0.4);
    g.lineTo(x + p * 0.63, h * 0.65);
    g.stroke();
  }
}
// Con dấu son vuông.
function seal(g, x, y, s) {
  g.fillStyle = '#c4281c';
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.12);
  g.fill();
  g.strokeStyle = 'rgba(250, 236, 210, 0.9)';
  g.lineWidth = Math.max(1, s * 0.09);
  line(g, x + s * 0.3, y + s * 0.2, x + s * 0.3, y + s * 0.8);
  line(g, x + s * 0.52, y + s * 0.25, x + s * 0.78, y + s * 0.25);
  line(g, x + s * 0.65, y + s * 0.25, x + s * 0.65, y + s * 0.8);
  line(g, x + s * 0.52, y + s * 0.55, x + s * 0.78, y + s * 0.55);
}
// Vài lớp núi mực loãng, lớp xa nhạt hơn; chân núi chìm trong sương.
function inkMountains(g, x0, w, base, hgt, r) {
  for (let L = 0; L < 3; L++) {
    g.fillStyle = `rgba(40, 46, 52, ${0.18 + L * 0.16})`;
    g.beginPath();
    g.moveTo(x0, base + hgt);
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const peak = Math.sin(i * (0.9 + L * 0.55) + L * 2.1) * 0.5 + 0.5 + r() * 0.35;
      g.lineTo(x0 + (i / n) * w, base - (2 - L) * hgt * 0.2 - peak * hgt * (0.34 - L * 0.07));
    }
    g.lineTo(x0 + w, base + hgt);
    g.closePath();
    g.fill();
  }
}
// Một cây trúc vẽ bằng mực: thân chia đốt, lá chẽ ra ở các đốt trên.
function inkBamboo(g, x, yBottom, len, lean, r, alpha) {
  g.strokeStyle = `rgba(38, 54, 44, ${alpha})`;
  g.lineCap = 'round';
  const seg = len / 6;
  let px = x;
  let py = yBottom;
  for (let i = 0; i < 6; i++) {
    const nx = px + lean * seg;
    const ny = py - seg + 3;
    g.lineWidth = Math.max(1.5, len * 0.024 * (1 - i * 0.11));
    line(g, px, py, nx, ny);
    if (i > 1) {
      for (const s of [-1, 1]) {
        if (r() > 0.7) continue;
        for (let k = 0; k < 3; k++) {
          const a = s * (0.55 + k * 0.4) + (r() - 0.5) * 0.3;
          const L = len * (0.11 + r() * 0.07);
          g.lineWidth = Math.max(1.5, L * 0.17);
          g.beginPath();
          g.moveTo(nx, ny);
          g.quadraticCurveTo(nx + Math.sin(a) * L * 0.6, ny + Math.cos(a) * L * 0.25, nx + Math.sin(a) * L, ny + Math.cos(a) * L * 0.7);
          g.stroke();
        }
      }
    }
    px = nx;
    py = ny - 3;
  }
  g.lineCap = 'butt';
}

// Sàn lát gạch vuông màu đá xám ấm.
function floorTexture() {
  const t = canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(11);
    const n = 6;
    const cell = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        g.fillStyle = `hsl(${28 + r() * 8}, 10%, ${35 + r() * 3.4}%)`;
        g.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    for (let i = 0; i < 3200; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(255, 250, 240, ${0.015 + r() * 0.04})` : `rgba(20, 14, 10, ${0.02 + r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
    for (let i = 0; i < n; i++) {
      g.fillStyle = 'rgba(28, 22, 18, 0.6)';
      g.fillRect(i * cell, 0, 3, h);
      g.fillRect(0, i * cell, w, 3);
      g.fillStyle = 'rgba(255, 250, 240, 0.06)';
      g.fillRect(i * cell + 3, 0, 1.5, h);
      g.fillRect(0, i * cell + 3, w, 1.5);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Thảm đánh dấu khu vực: diềm hồi văn, nền ô trám, tên khu ở mép gần người xem (lx: cách mép trái bao nhiêu đơn vị).
function rugTexture(color, label, w, d, lx = 0.48) {
  const W = 512;
  const H = Math.round((W * d) / w);
  const unit = W / w; // số điểm ảnh cho một đơn vị ngoài đời
  return canvasTexture(W, H, (g) => {
    const b = unit * 0.4; // bề rộng diềm
    g.fillStyle = mix(color, 0x1a0f0a, 0.3);
    g.fillRect(0, 0, W, H);
    g.fillStyle = mix(color, 0xffffff, 0.3);
    g.fillRect(b, b, W - 2 * b, H - 2 * b);
    g.save();
    g.beginPath();
    g.rect(b, b, W - 2 * b, H - 2 * b);
    g.clip();
    g.strokeStyle = 'rgba(255, 255, 255, 0.13)';
    g.lineWidth = Math.max(1, unit * 0.025);
    for (let k = -H; k < W + H; k += unit * 0.5) {
      line(g, k, 0, k + H, H);
      line(g, k, 0, k - H, H);
    }
    g.restore();
    g.strokeStyle = mix(0xf6e3ad, color, 0.12);
    g.lineWidth = Math.max(1.5, unit * 0.035);
    const runs = [[b, b * 0.25, 0, W - 2 * b], [b, H - b * 0.75, 0, W - 2 * b], [b * 0.75, b, PI / 2, H - 2 * b], [W - b * 0.25, b, PI / 2, H - 2 * b]];
    for (const [x, y, a, len] of runs) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      fretRun(g, len, b * 0.5);
      g.restore();
    }
    g.strokeStyle = 'rgba(255, 244, 214, 0.85)';
    g.lineWidth = unit * 0.035;
    g.strokeRect(b, b, W - 2 * b, H - 2 * b);
    g.strokeRect(unit * 0.05, unit * 0.05, W - unit * 0.1, H - unit * 0.1);
    g.fillStyle = 'rgba(255, 255, 255, 0.95)';
    g.font = `700 ${Math.round(unit * 0.56)}px ${FONT}`;
    g.fillText(label, unit * lx + b * 0.5, H - b - unit * 0.26);
  });
}

// Thảm tròn giữa phòng: nền kem, diềm chàm chạy hồi văn vàng.
function roundRugTexture(accent = 0x22384c) {
  return canvasTexture(768, 768, (g, w) => {
    const c = w / 2;
    const disc = (r, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(c, c, r, 0, PI * 2);
      g.fill();
    };
    disc(c, mix(accent,0x2e110b,.18));
    disc(c * 0.86, mix(accent,0xffedc9,.76));
    g.strokeStyle = '#d9b45a';
    g.lineWidth = 5;
    for (const r of [c * 0.975, c * 0.875]) {
      g.beginPath();
      g.arc(c, c, r, 0, PI * 2);
      g.stroke();
    }
    g.lineWidth = 3.5;
    const n = 44;
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(c, c);
      g.rotate((i / n) * PI * 2);
      g.translate(-c * 0.033, -c * 0.955);
      fretRun(g, c * 0.066, c * 0.055);
      g.restore();
    }
    g.strokeStyle = 'rgba(34, 56, 76, 0.3)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(c, c, c * 0.42, 0, PI * 2);
    g.stroke();
  });
}

// Nội dung bức bình để bàn theo việc của agent: vẽ như giấy dó viết mực, sáng lên khi agent làm việc.
function screenTexture(kind) {
  return canvasTexture(320, 184, (g, w, h) => {
    const r = rng(kind.length * 17 + 3);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(150, 120, 80, ${0.03 + r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 6 + r() * 18, 1);
    }
    if (kind === 'design') {
      // ba bức phác bố cục: khung mực, mảng màu, vài dòng chữ
      for (const [x, y, fw, fh, c] of [[14, 20, 128, 148, '#d9643c'], [154, 20, 86, 148, '#7d5bd6'], [252, 20, 54, 100, '#14988c']]) {
        g.strokeStyle = INK;
        g.lineWidth = 2;
        g.strokeRect(x, y, fw, fh);
        g.globalAlpha = 0.78;
        g.fillStyle = c;
        g.fillRect(x + 5, y + 5, fw - 10, fh * 0.3);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(42, 29, 22, 0.55)';
        for (let i = 0; i < 4; i++) g.fillRect(x + 8, y + fh * 0.42 + i * 15, fw - 16 - r() * fw * 0.3, 5);
      }
      seal(g, 266, 134, 28);
    } else if (kind === 'compare') {
      // hai bản đặt cạnh nhau, chỗ lệch được khoanh son
      for (const x of [12, 166]) {
        g.strokeStyle = INK;
        g.lineWidth = 2;
        g.strokeRect(x, 16, 142, 152);
        g.fillStyle = 'rgba(31, 95, 160, 0.72)';
        g.fillRect(x + 6, 22, 130, 34);
        g.fillStyle = 'rgba(42, 29, 22, 0.55)';
        for (let i = 0; i < 5; i++) g.fillRect(x + 10, 70 + i * 18, 122 - (i % 3) * 26, 7);
      }
      g.strokeStyle = '#c4281c';
      g.lineWidth = 3;
      for (const [x, y, rx, ry] of [[224, 77, 54, 12], [206, 130, 38, 11]]) {
        g.beginPath();
        g.ellipse(x, y, rx, ry, -0.06, 0, PI * 2);
        g.stroke();
      }
    } else {
      // văn bản viết dọc, đọc từ phải sang trái; vài chữ chấm son, chấm lam
      for (let c = 0; c < 11; c++) {
        const x = w - 24 - c * 27;
        g.strokeStyle = 'rgba(150, 60, 40, 0.22)';
        g.lineWidth = 1;
        line(g, x + 13, 8, x + 13, h - 8);
        const end = h - 14 - (c > 7 ? r() * 90 : r() * 24);
        for (let y = 12; y < end; y += 13) {
          const k = r();
          g.fillStyle = k < 0.07 ? '#c4281c' : k < 0.12 ? '#1f5fa0' : INK;
          g.fillRect(x - 5, y, 10, 10);
          g.fillStyle = PAPER;
          g.fillRect(x - 5 + Math.floor(r() * 3) * 3, y + 2 + Math.floor(r() * 2) * 4, 5, 1.6);
          g.fillRect(x - 1 + Math.floor(r() * 2) * 3, y + 1, 1.6, 4 + r() * 4);
        }
      }
    }
  });
}

// Giấy dán cửa sổ: bóng trúc ngoài sân hắt vào, phía trước là song cửa ô vuông lồng ô.
function windowTexture(round) {
  return canvasTexture(round ? 512 : 640, round ? 512 : 400, (g, w, h) => {
    const r = rng(round ? 41 : 29);
    const wood = '#4b2216';
    g.fillStyle = '#f6edd8';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) inkBamboo(g, w * (0.1 + i * 0.26 + r() * 0.08), h + 12, h * (0.95 + r() * 0.3), (r() - 0.5) * 0.4, r, 0.2);
    const cols = round ? 7 : 9;
    const rows = round ? 7 : 5;
    const cw = w / cols;
    const ch = h / rows;
    g.strokeStyle = wood;
    g.lineWidth = round ? 9 : 8;
    for (let i = 1; i < cols; i++) line(g, i * cw, 0, i * cw, h);
    for (let j = 1; j < rows; j++) line(g, 0, j * ch, w, j * ch);
    g.lineWidth = round ? 6 : 5;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2 === 0) g.strokeRect(i * cw + cw * 0.27, j * ch + ch * 0.27, cw * 0.46, ch * 0.46);
    if (round) {
      // vòng tròn giữa để trống, thấy một nhành trúc
      g.save();
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.21, 0, PI * 2);
      g.clip();
      g.fillStyle = '#f6edd8';
      g.fillRect(0, 0, w, h);
      inkBamboo(g, w * 0.46, h * 0.74, h * 0.46, 0.14, r, 0.34);
      g.restore();
      g.strokeStyle = wood;
      g.lineWidth = 12;
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.21, 0, PI * 2);
      g.stroke();
      g.lineWidth = 20;
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2 - 10, 0, PI * 2);
      g.stroke();
    } else {
      g.lineWidth = 18;
      g.strokeRect(0, 0, w, h);
    }
  });
}

// Tranh cuộn treo tường: lụa bồi xanh xám, lòng tranh giấy dó.
function scrollTexture(kind) {
  return canvasTexture(256, 576, (g, w, h) => {
    const r = rng(kind === 'bamboo' ? 7 : 19);
    const m = 22;
    const top = 66;
    const bot = 60;
    g.fillStyle = '#8fa3a6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = PAPER;
    g.fillRect(m, top, w - 2 * m, h - top - bot);
    g.save();
    g.beginPath();
    g.rect(m, top, w - 2 * m, h - top - bot);
    g.clip();
    if (kind === 'bamboo') {
      inkBamboo(g, w * 0.34, h - bot + 6, h * 0.62, 0.1, r, 0.82);
      inkBamboo(g, w * 0.56, h - bot + 6, h * 0.76, -0.06, r, 0.6);
      inkBamboo(g, w * 0.74, h - bot + 6, h * 0.4, 0.2, r, 0.42);
    } else {
      g.fillStyle = '#c4281c';
      g.beginPath();
      g.arc(w * 0.66, top + 74, 19, 0, PI * 2);
      g.fill();
      inkMountains(g, m, w - 2 * m, h * 0.52, h * 0.3, r);
      const mist = g.createLinearGradient(0, h * 0.56, 0, h * 0.82);
      mist.addColorStop(0, 'rgba(244, 234, 210, 0)');
      mist.addColorStop(1, 'rgba(244, 234, 210, 1)');
      g.fillStyle = mist;
      g.fillRect(m, h * 0.56, w - 2 * m, h * 0.3);
      g.strokeStyle = 'rgba(42, 29, 22, 0.5)';
      g.lineWidth = 2;
      for (let i = 0; i < 5; i++) line(g, m + 26 + i * 8, h * 0.86 + i * 5, w - m - 30 - i * 14, h * 0.86 + i * 5);
    }
    g.restore();
    seal(g, w - m - 34, h - bot - 38, 22);
    g.strokeStyle = 'rgba(60, 40, 30, 0.5)';
    g.lineWidth = 2;
    g.strokeRect(m, top, w - 2 * m, h - top - bot);
  });
}

// Tranh trên bình phong: nền thếp vàng, núi mực, mặt trời đỏ, cành tùng. Vẽ liền một dải, mỗi cánh lấy một phần tư.
function screenPaintingTexture() {
  return canvasTexture(1024, 448, (g, w, h) => {
    const r = rng(53);
    g.fillStyle = '#d7ba74';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255, 244, 205, 0.16)';
    g.lineWidth = 2;
    for (let x = 0; x < w; x += 64) line(g, x, 0, x, h);
    for (let y = 0; y < h; y += 64) line(g, 0, y, w, y);
    g.fillStyle = '#c4281c';
    g.beginPath();
    g.arc(w * 0.8, h * 0.24, 40, 0, PI * 2);
    g.fill();
    inkMountains(g, 0, w, h * 0.74, h * 0.4, r);
    g.fillStyle = 'rgba(250, 240, 214, 0.75)';
    for (const [x, y, s] of [[0.2, 0.42, 1], [0.52, 0.3, 0.8], [0.9, 0.5, 0.9]]) {
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(w * x + (k - 1.5) * 34 * s, h * y + (k % 2) * 9, 36 * s, 13 * s, 0, 0, PI * 2);
        g.fill();
      }
    }
    // cành tùng vươn vào từ mép trái
    g.strokeStyle = '#3a2a20';
    g.lineCap = 'round';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(-10, h * 0.22);
    g.quadraticCurveTo(w * 0.1, h * 0.3, w * 0.2, h * 0.2);
    g.stroke();
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(w * 0.08, h * 0.27);
    g.quadraticCurveTo(w * 0.13, h * 0.4, w * 0.21, h * 0.42);
    g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = 'rgba(30, 72, 52, 0.88)';
    for (const [x, y] of [[0.07, 0.16], [0.15, 0.14], [0.21, 0.19], [0.13, 0.36], [0.21, 0.42], [0.02, 0.24]]) {
      g.beginPath();
      g.ellipse(w * x, h * y, 50, 17, 0, 0, PI * 2);
      g.fill();
    }
    seal(g, w - 58, h - 62, 30);
  });
}

// Mái ngói: các múi ngói ống xếp cạnh nhau.
function tileTexture(repeat) {
  const t = canvasTexture(64, 64, (g, w, h) => {
    g.fillStyle = '#3a4144';
    g.fillRect(0, 0, w, h);
    const rib = g.createLinearGradient(0, 0, w, 0);
    rib.addColorStop(0, 'rgba(0, 0, 0, 0.4)');
    rib.addColorStop(0.5, 'rgba(255, 255, 255, 0.17)');
    rib.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    g.fillStyle = rib;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = 0; y < h; y += 21) g.fillRect(0, y, w, 2);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, 1);
  return t;
}

// Bàn cờ vây 13 đường.
function goTexture() {
  return canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#dcb86a';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(40, 26, 18, 0.85)';
    g.lineWidth = 1.6;
    for (let i = 0; i < 13; i++) {
      const p = w * (0.08 + i * 0.07);
      line(g, p, w * 0.08, p, w * 0.92);
      line(g, w * 0.08, p, w * 0.92, p);
    }
    g.fillStyle = 'rgba(40, 26, 18, 0.9)';
    for (const i of [3, 6, 9]) for (const j of [3, 6, 9]) {
      g.beginPath();
      g.arc(w * (0.08 + i * 0.07), w * (0.08 + j * 0.07), 3, 0, PI * 2);
      g.fill();
    }
  });
}

// Bảng tiến độ trên tường (bức hoành sơn then thếp vàng): vẽ lại mỗi khi dữ liệu đổi.
export function makeDashboard() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 384;
  const g = cv.getContext('2d');
  const texture = new THREE.CanvasTexture(cv);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const SHORT = { 'design-analyst': 'Phân tích', 'html-builder': 'Vẽ HTML', 'html-reviewer': 'Duyệt', 'basecode-surveyor': 'Khảo sát', 'backend-config': 'Backend', 'asset-data': 'Dữ liệu', 'block-coder': 'Code', 'block-tester': 'Test', 'block-fixer': 'Fix' };
  function draw(model) {
    const blocks = model.tickets.filter((t) => t.kind === 'block');
    const counts = [
      ['Đang làm', model.tickets.filter((t) => t.status === 'working').length, '#6db8ff'],
      ['Chờ bạn', model.waiting.length, '#ffc933'],
      ['Đã xong', blocks.filter((t) => t.status === 'done').length, '#6fd49a'],
      ['Tổng block', blocks.length, '#f3e7cc'],
    ];
    g.fillStyle = '#1b120e';
    g.fillRect(0, 0, 1024, 384);
    g.fillStyle = '#d9b45a';
    g.font = `600 30px ${FONT}`;
    g.fillText(model.demo ? 'Bảng tiến độ (mô phỏng)' : 'Bảng tiến độ', 40, 58);
    counts.forEach(([label, n, color], i) => {
      const x = 40 + i * 240;
      g.fillStyle = color;
      g.font = `700 112px ${FONT}`;
      g.fillText(String(n), x, 190);
      g.fillStyle = '#d2c2a0';
      g.font = `500 28px ${FONT}`;
      g.fillText(label, x + 2, 232);
    });
    const list = model.agents.filter((a) => SHORT[a.id]);
    const pw = (1024 - 80 - (list.length - 1) * 10) / list.length;
    list.forEach((a, i) => {
      const x = 40 + i * (pw + 10);
      g.fillStyle = a.status === 'working' ? '#1f7ae0' : '#33231b';
      g.beginPath();
      g.roundRect(x, 282, pw, 62, 12);
      g.fill();
      g.fillStyle = a.status === 'working' ? '#ffffff' : '#b09c7c';
      g.font = `600 19px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(SHORT[a.id], x + pw / 2, 320);
      g.textAlign = 'left';
    });
    texture.needsUpdate = true;
  }
  return { texture, draw };
}

// ---------- đồ vật nhỏ ----------

const cup = () => group(put(cyl(0.056, 0.04, 0.075, M.porcelain, 16), 0, 0.038, 0), put(cyl(0.057, 0.054, 0.014, M.glaze, 16), 0, 0.056, 0));

// Ấm đất nung: thân tròn dẹt, nắp có núm, vòi và quai.
function teapot() {
  const body = ball(0.19, M.clay, 24);
  body.scale.set(1, 0.78, 1);
  return group(put(body, 0, 0.15, 0), put(cyl(0.1, 0.12, 0.035, M.clay, 20), 0, 0.3, 0), put(ball(0.032, M.clay, 10), 0, 0.335, 0), put(cyl(0.022, 0.036, 0.2, M.clay, 10), 0.21, 0.19, 0, 0, 0, -0.95), put(torus(0.085, 0.02, M.clay), -0.2, 0.16, 0));
}

// Bút lông nằm dọc theo trục X, ngòi về phía +X.
const brush = (len = 0.26) => group(put(cyl(0.011, 0.011, len, M.bamboo, 8), 0, 0, 0, 0, 0, PI / 2), put(cyl(0.003, 0.015, 0.06, M.ink, 8), len / 2 + 0.03, 0, 0, 0, 0, -PI / 2));

// Ống bút sứ cắm ba cây bút.
function brushPot() {
  const g = group(put(cyl(0.075, 0.065, 0.17, M.porcelain, 18), 0, 0.085, 0), put(cyl(0.077, 0.074, 0.035, M.glaze, 18), 0, 0.125, 0));
  for (const [x, z, tx, tz] of [[0.02, 0.01, 0.1, -0.12], [-0.03, 0.02, -0.14, 0.08], [0.0, -0.03, 0.06, 0.16]]) {
    const b = group(put(cyl(0.009, 0.009, 0.26, M.bamboo, 8), 0, 0.13, 0), put(cyl(0.003, 0.014, 0.05, M.ink, 8), 0, 0.285, 0));
    g.add(put(b, x, 0.08, z, tx, 0, tz));
  }
  return g;
}

// Ống thẻ lệnh: các thẻ tre đầu sơn son.
function tokenTube() {
  const g = group(put(cyl(0.075, 0.062, 0.2, M.rose, 8), 0, 0.1, 0), put(cyl(0.078, 0.078, 0.02, M.gold, 8), 0, 0.19, 0));
  for (const [x, z, tx, tz] of [[0.02, 0.01, 0.14, -0.1], [-0.03, 0.02, -0.1, 0.16], [0.0, -0.03, 0.05, 0.2], [0.03, -0.02, -0.16, -0.14]]) {
    const s = group(put(rbox(0.022, 0.24, 0.012, 0.004, M.bamboo), 0, 0.12, 0), put(rbox(0.024, 0.05, 0.014, 0.004, M.lacquer), 0, 0.225, 0));
    g.add(put(s, x, 0.1, z, tx, 0, tz));
  }
  return g;
}

// Bàn tính: khung gỗ, chín cột, mỗi cột hai hạt trên năm hạt dưới.
function abacus() {
  const g = group(put(rbox(0.66, 0.04, 0.26, 0.012, M.roseDark), 0, 0.02, 0), put(rbox(0.6, 0.012, 0.2, 0.004, M.roseLight), 0, 0.037, 0), put(rbox(0.6, 0.032, 0.014, 0.004, M.roseDark), 0, 0.052, 0.036));
  const rods = [];
  const beads = [];
  for (let i = 0; i < 9; i++) {
    const x = -0.264 + i * 0.066;
    rods.push([x, 0.054, 0, PI / 2, 0, 0]);
    const up = (i * 7 + 1) % 3; // số hạt trên đã gạt xuống xà
    for (let k = 0; k < 2; k++) beads.push([x, 0.056, k < up ? 0.056 + k * 0.021 : 0.068 + k * 0.021, 0, 0, 0, 1, 1, 0.62]);
    const n = (i * 5 + 2) % 6; // số hạt dưới đã gạt lên xà
    for (let k = 0; k < 5; k++) beads.push([x, 0.056, k < n ? 0.016 - k * 0.021 : -0.094 + (4 - k) * 0.021, 0, 0, 0, 1, 1, 0.62]);
  }
  g.add(many(geo('abacusRod', () => new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 6)), M.bamboo, rods));
  const counters = many(geo('abacusBead', () => new THREE.SphereGeometry(0.0165, 10, 8)), M.lacquerDark, beads);
  g.add(counters);
  // Gạt dãy hạt dưới trên một cột, giữ nguyên vị trí những dãy khác.
  const matrix = new THREE.Matrix4();
  function slide(column, amount) {
    for (let k = 0; k < 5; k++) {
      const index = column * 7 + 2 + k;
      counters.getMatrixAt(index, matrix);
      matrix.elements[14] = -.004 - k * .021 + amount * .02;
      counters.setMatrixAt(index, matrix);
    }
    counters.instanceMatrix.needsUpdate = true;
  }
  return { group:g, slide };
}

// Tấm giấy đang viết dở trên thảm lót, có thanh chặn giấy.
function paperPad() {
  const g = group(put(rbox(0.7, 0.008, 0.4, 0.004, M.felt), 0, 0.004, 0), put(rbox(0.6, 0.006, 0.32, 0.003, M.paper), 0, 0.011, 0), put(rbox(0.32, 0.03, 0.035, 0.008, M.roseDark), 0, 0.029, 0.15));
  [[-.24, .2], [-.2, .24], [-.16, .13]].forEach(([x, len]) => g.add(put(box(0.022, 0.002, len, M.ink, false), x, 0.0152, 0.11 - len / 2)));
  return g;
}

// Nghiên mực và cây bút gác trên giá sứ.
function inkstone() {
  const restingBrush = put(brush(), .17, .042, 0, 0, -PI / 2, 0);
  const g = group(put(rbox(.17,.04,.24,.012,M.slate),0,.02,0),
    put(cyl(.055,.055,.006,M.inkWet,20),0,.042,.03),
    put(rbox(.1,.03,.03,.01,M.porcelain),.17,.015,.02),restingBrush);
  return { group:g, restingBrush };
}

// Lư đồng nhỏ, tàn hương còn đỏ.
function censer(seed) {
  const ember = put(ball(0.022, std(0x301008, 0.6, { emissive: 0xff6a2a, emissiveIntensity: 1.4 }), 8), 0, 0.105, 0);
  ember.castShadow = false;
  ember.userData.flame = seed;
  ember.userData.glow = 1.4;
  const g = group(put(cyl(0.075, 0.05, 0.07, M.bronze, 16), 0, 0.065, 0), put(cyl(0.082, 0.082, 0.014, M.bronze, 16), 0, 0.1, 0), ember);
  for (let i = 0; i < 3; i++) g.add(put(cyl(0.012, 0.008, 0.04, M.bronze, 6), Math.cos((i * PI * 2) / 3) * 0.045, 0.02, Math.sin((i * PI * 2) / 3) * 0.045));
  return g;
}

// Chậu lan nhỏ men lam.
function orchid() {
  const g = group(put(cyl(0.085, 0.06, 0.1, M.glaze, 16), 0, 0.05, 0), put(cyl(0.075, 0.075, 0.01, M.soil, 12), 0, 0.097, 0));
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    leaves.push([Math.cos(a) * 0.07, 0.19, Math.sin(a) * 0.07, 0, -a, 0.95, 0.11, 0.012, 0.022]);
  }
  g.add(many(geo('unitBall', () => new THREE.SphereGeometry(1, 10, 8)), M.leaf, leaves));
  g.add(put(cyl(0.005, 0.005, 0.22, M.leafDark, 6), 0.01, 0.21, 0, 0, 0, -0.12));
  for (const [x, y] of [[0.02, 0.27], [0.04, 0.31], [0.015, 0.34]]) g.add(put(ball(0.022, std(0xc9a0e8, 0.6), 8), x, y, 0.01));
  return g;
}

// Bình sứ men trắng vẽ lam.
function vase() {
  return group(lathe([[0.07, 0], [0.12, 0.06], [0.145, 0.17], [0.11, 0.29], [0.055, 0.37], [0.075, 0.43]], M.porcelain, 24), put(cyl(0.147, 0.14, 0.05, M.glaze, 24), 0, 0.165, 0), put(cyl(0.062, 0.058, 0.03, M.glaze, 16), 0, 0.37, 0));
}

// Sách đóng chỉ: bìa màu, ruột giấy, nhãn đề.
function book(color, w = 0.34, d = 0.26, h = 0.06) {
  return group(rbox(w, h, d, 0.008, std(color, 0.75)), put(rbox(w - 0.03, h - 0.02, d + 0.008, 0.004, M.paper), 0.012, 0, 0), put(rbox(0.05, 0.005, d * 0.55, 0.002, M.paper), -w / 2 + 0.08, h / 2 + 0.002, -d * 0.12));
}

// Mỗi agent có vài món đồ riêng nói lên việc của nó. Toạ độ tính trên mặt án (y = 0 là mặt án).
function roleProps(id) {
  const g = group();
  const add = (o, x, z, y = 0, ry = 0) => g.add(put(o, x, y, z, o.rotation.x, ry, o.rotation.z));
  switch (id) {
    case 'design-analyst':
      // các đĩa màu vẽ, ống bút, một cuộn tranh
      [0xe8643c, 0xf2c230, 0x14988c, 0x7d5bd6].forEach((c, i) => {
        add(cyl(0.055, 0.04, 0.02, M.porcelain, 14), -1.02 + i * 0.1, -0.38 + (i % 2) * 0.1, 0.01);
        add(cyl(0.042, 0.042, 0.006, std(c, 0.5), 14), -1.02 + i * 0.1, -0.38 + (i % 2) * 0.1, 0.022);
      });
      add(brushPot(), -0.98, 0.36);
      add(put(cyl(0.035, 0.035, 0.42, M.paper, 10), 0, 0, 0, 0, 0, PI / 2), -0.86, 0.1, 0.035, 0.5);
      add(put(cyl(0.04, 0.04, 0.03, M.silkRed, 10), 0, 0, 0, 0, 0, PI / 2), -0.86, 0.1, 0.035, 0.5);
      break;
    case 'html-builder':
      // các hộp sơn mài xếp chồng: việc của nó là dựng block
      [[0, 0, 0xe8643c, 0.34], [0.01, 1, 0x1f7ae0, 0.26], [-0.03, 2, 0xf2c230, 0.3], [0.02, 3, 0x14988c, 0.18]].forEach(([dx, lvl, c, w]) => add(rbox(w, 0.1, 0.16, 0.02, std(c, 0.35)), -0.95 + dx, 0.25, 0.05 + lvl * 0.1));
      add(cup(), -0.95, -0.3);
      break;
    case 'html-reviewer':
      // kính soi gọng đồng và thước tre
      add(put(torus(0.1, 0.016, M.gold), 0, 0, 0, PI / 2), -0.95, 0.28, 0.02);
      add(put(cyl(0.016, 0.016, 0.2, M.rose), 0, 0, 0, 0, 0, PI / 2), -0.8, 0.4, 0.02, 0.8);
      add(rbox(0.62, 0.012, 0.07, 0.004, M.bamboo), -0.82, -0.32, 0.006, 0.12);
      for (let i = 0; i < 6; i++) add(box(0.004, 0.002, 0.03, M.ink, false), -1.07 + i * 0.1, -0.31 - i * 0.012, 0.013, 0.12);
      break;
    case 'basecode-surveyor':
      // chồng sách đóng chỉ và một cuộn thẻ tre đang mở
      [[0x2c4a6e, 0.36], [0x8c3a2a, 0.32], [0xe9dcc0, 0.34]].forEach(([c, w], i) => add(book(c, w, 0.26, 0.07), -0.95, 0.28, 0.035 + i * 0.07, i * 0.2 - 0.1));
      add(rbox(0.4, 0.014, 0.28, 0.004, M.bamboo), -0.9, -0.3, 0.007, 0.15);
      for (const dz of [-0.08, 0.08]) add(box(0.4, 0.003, 0.008, M.ink, false), -0.9, -0.3 + dz, 0.0155, 0.15);
      add(put(cyl(0.04, 0.04, 0.28, M.bamboo, 12), 0, 0, 0, PI / 2), -1.12, -0.27, 0.04, 0.15);
      break;
    case 'backend-config': {
      // tủ con nhiều ngăn kéo (mỗi ngăn một loại cấu hình), trên nóc đặt lư hương
      add(rbox(0.36, 0.42, 0.44, 0.02, M.rose), -0.95, 0.12, 0.21);
      const fronts = [];
      const knobs = [];
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        fronts.push([-0.95 + s * 0.085, 0.09 + i * 0.125, 0.342]);
        knobs.push([-0.95 + s * 0.085, 0.09 + i * 0.125, 0.354]);
      }
      g.add(many(geo('miniFront', () => new RoundedBoxGeometry(0.15, 0.105, 0.012, 2, 0.005)), M.roseLight, fronts));
      g.add(many(geo('miniKnob', () => new THREE.SphereGeometry(0.014, 8, 6)), M.gold, knobs));
      add(censer(3), -0.95, 0.12, 0.42);
      break;
    }
    case 'asset-data':
      // các bức tranh nhỏ, con dấu ngọc và hộp son
      [[0x6fb1e0, -0.2], [0xf2a65a, 0.1], [0x7bd389, 0.4]].forEach(([c, ry], i) => {
        add(rbox(0.26, 0.01, 0.2, 0.004, M.paper), -1.0 + i * 0.06, 0.32, 0.005 + i * 0.011, ry);
        add(rbox(0.21, 0.004, 0.13, 0.002, std(c, 0.6)), -1.0 + i * 0.06, 0.31, 0.013 + i * 0.011, ry);
      });
      add(rbox(0.08, 0.11, 0.08, 0.012, M.jade), -1.0, -0.3, 0.055);
      add(ball(0.035, M.jade, 10), -1.0, -0.3, 0.125);
      add(cyl(0.075, 0.07, 0.04, M.porcelain, 18), -0.82, -0.26, 0.02);
      add(cyl(0.06, 0.06, 0.008, M.lacquer, 18), -0.82, -0.26, 0.042);
      break;
    case 'block-coder': {
      // quả hồ lô lấy may và chén trà
      const gourd = group(put(ball(0.08, M.yellow, 14), 0, 0.075, 0), put(ball(0.052, M.yellow, 12), 0, 0.185, 0), put(cyl(0.008, 0.012, 0.05, M.woodDark, 6), 0, 0.25, 0), put(torus(0.045, 0.012, M.silkRed), 0, 0.135, 0, PI / 2, 0, 0));
      add(gourd, -0.95, 0.3);
      add(cup(), -0.95, -0.28);
      break;
    }
    case 'block-tester': {
      // bảng kiểm và gương đồng để soi lỗi
      add(rbox(0.3, 0.014, 0.42, 0.01, M.woodDark), -0.95, 0.12, 0.007, 0.15);
      add(rbox(0.25, 0.004, 0.34, 0.004, M.paper), -0.95, 0.13, 0.016, 0.15);
      for (let i = 0; i < 4; i++) add(rbox(0.04, 0.004, 0.03, 0.002, std(i === 2 ? C.stop : C.ok, 0.5)), -1.03, 0.0 + i * 0.075, 0.02, 0.15);
      add(rbox(0.16, 0.05, 0.1, 0.015, M.rose), -0.7, -0.3, 0.025);
      add(put(cyl(0.13, 0.13, 0.02, M.bronze, 28), 0, 0, 0, PI / 2 - 0.3), -0.7, -0.29, 0.19);
      add(put(cyl(0.105, 0.105, 0.022, std(0xe9e2cf, 0.12, { metalness: 0.9 }), 28), 0, 0, 0, PI / 2 - 0.3), -0.7, -0.292, 0.19);
      break;
    }
    case 'block-fixer':
      // hộp đồ nghề sơn son khoá vàng và cây búa gỗ
      add(rbox(0.46, 0.22, 0.26, 0.03, M.lacquer), -0.92, 0.26, 0.11);
      add(put(torus(0.1, 0.014, M.gold, PI), 0, 0, 0), -0.92, 0.26, 0.22);
      add(rbox(0.07, 0.08, 0.02, 0.006, M.gold), -0.92, 0.125, 0.12);
      add(put(cyl(0.013, 0.013, 0.3, M.woodDark, 8), 0, 0, 0, 0, 0, PI / 2), -0.9, -0.3, 0.02, 0.5);
      add(put(cyl(0.045, 0.045, 0.15, M.wood, 12), 0, 0, 0, PI / 2), -1.03, -0.37, 0.045, 0.5);
      break;
    default:
      break;
  }
  return g;
}

// ---------- chỗ làm việc: án thư + bình để bàn ----------

// Bức bình để bàn (sáp bình): khung gỗ trắc trên chân đế, mặt giấy quay về phía người ngồi,
// sau lưng gắn một miếng ngọc đổi màu theo trạng thái.
function tableScreen(screenMat, backMat, w = 1.0, h = 0.62) {
  const m = group();
  const cy = 0.3 + h / 2;
  m.add(put(rbox(w + 0.1, h + 0.1, 0.05, 0.015, M.rose), 0, cy, 0.01));
  const scr = new THREE.Mesh(geo(`scr|${w}|${h}`, () => new THREE.PlaneGeometry(w, h)), screenMat);
  m.add(put(scr, 0, cy, -0.0165, 0, PI, 0));
  m.add(put(rbox(w, h, 0.012, 0.004, M.roseLight), 0, cy, 0.034));
  m.add(put(cyl(0.085, 0.085, 0.02, backMat, 24), 0, cy, 0.046, PI / 2, 0, 0));
  m.add(put(torus(0.098, 0.012, M.gold), 0, cy, 0.05));
  m.add(put(rbox(w * 0.44, 0.045, 0.06, 0.015, M.rose), 0, cy + h / 2 + 0.07, 0.01)); // mũ bình
  for (const s of [-1, 1]) {
    m.add(put(rbox(0.06, 0.3, 0.06, 0.015, M.rose), s * (w / 2 - 0.02), 0.15, 0.01));
    m.add(put(rbox(0.08, 0.055, 0.36, 0.02, M.rose), s * (w / 2 - 0.02), 0.028, 0.01)); // chân đế
  }
  m.add(put(rbox(w - 0.1, 0.11, 0.02, 0.008, M.roseLight), 0, 0.17, 0.01));
  m.add(put(rbox(w - 0.04, 0.04, 0.04, 0.012, M.rose), 0, 0.08, 0.01));
  return m;
}

// Chum sứ cắm tranh cuộn, đặt dưới gầm án.
function scrollJar() {
  const g = group(lathe([[0.11, 0], [0.16, 0.08], [0.175, 0.24], [0.15, 0.36], [0.16, 0.4]], M.porcelain, 20), put(cyl(0.177, 0.172, 0.07, M.glaze, 20), 0, 0.23, 0));
  [[0.05, 0.02, 0.12, 0xb3262d], [-0.05, 0.05, -0.14, 0x2f5fa8], [0, -0.06, 0.07, 0x2f7d5b]].forEach(([x, z, tilt, c]) => {
    g.add(put(group(put(cyl(0.032, 0.032, 0.5, M.paper, 10), 0, 0.25, 0), put(cyl(0.035, 0.035, 0.05, std(c, 0.6), 10), 0, 0.42, 0)), x, 0.16, z, tilt, 0, tilt * 0.7));
  });
  return g;
}

// Gấm thêu trên diềm án. Bộ thiên văn dùng sao, các thư phòng dùng hoa và mây.
function deskBrocade(id, color, width, height) {
  const dusk = ['backend-config','block-coder','block-tester'].includes(id);
  const tex = canvasTexture(512, Math.round(512*height/width), (c,w,h)=>{
    const shade = c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,mix(color,0x1f0a00,.46));
    shade.addColorStop(.31,mix(color,0x281412,.09));
    shade.addColorStop(1,mix(color,0x381616,.38));
    c.fillStyle=shade;
    c.fillRect(0,0,w,h);
    c.strokeStyle='#f7c773';
    c.lineWidth=4;
    c.strokeRect(9,8,w-18,h-16);
    c.translate(w/2,h/2);
    const r=h*.34;
    for(const s of [-1,1]) {
      c.save();
      c.scale(s,1);
      c.beginPath();
      c.moveTo(r+12,0);
      c.bezierCurveTo(129,-h*.34,181,h*.36,211,0);
      c.bezierCurveTo(243,-h*.31,163,-h*.29,183,-2);
      c.bezierCurveTo(192,11,207,-3,198,-8);
      c.stroke();
      c.restore();
    }
    c.beginPath();
    c.arc(0,0,r,0,PI*2);
    c.stroke();
    c.fillStyle='#ffe391';
    const count=dusk?8:6;
    for(let i=0;i<count;i++) {
      c.rotate(2*PI/count);
      c.beginPath();
      c.ellipse(0,r*.46,r*.12,r*(dusk&&i%2?.22:.36),0,0,PI*2);
      c.fill();
    }
  });
  return mesh(new THREE.PlaneGeometry(width,height),std(0xffffff,.7,{map:tex}),false);
}

// flip: đổi bên chỗ đặt hồ sơ và đồ vật, để chồng hồ sơ nằm ở đầu án sát lối đi.
export function buildWorkstation(id, accent, { wide = false, screen = 'code', flip = false } = {}) {
  const g = group();
  const W = wide ? 3.4 : 2.5;
  const D = 1.25;
  const k = flip ? -1 : 1;
  const band = wide ? M.gold : std(accent, 0.5);
  const scholar = ['basecode-surveyor','backend-config','block-coder','html-reviewer'].includes(id);
  const artisan = ['block-fixer','block-tester'].includes(id);
  const wood = scholar ? std(0x382130,.44) : artisan ? std(0x63341e,.52) : M.rose;
  const grain = scholar ? std(0x634043,.56) : artisan ? std(0xaf6631,.68) : M.roseLight;
  // mặt án: khung gỗ trắc, lòng ván sáng hơn, hai đầu cuốn nhẹ lên
  g.add(put(rbox(W, 0.08, D, 0.02, wood), 0, T - 0.04, 0));
  g.add(put(rbox(W - 0.3, 0.01, D - 0.2, 0.004, grain), 0, T - 0.002, 0));
  for (const s of [-1, 1]) g.add(put(rbox(0.08, 0.07, D, 0.03, wood), s * (W / 2 - 0.04), T + 0.015, 0));
  // yếm trước có dải màu của khu
  g.add(put(rbox(W - 0.44, 0.3, 0.035, 0.01, M.roseDark), 0, T - 0.23, D / 2 - 0.16));
  g.add(put(rbox(W - 0.44, 0.05, 0.04, 0.01, band), 0, T - 0.13, D / 2 - 0.16));
  g.add(put(rbox(W - 0.7, 0.012, 0.04, 0.004, M.gold), 0, T - 0.33, D / 2 - 0.16));
  // bốn chân vuông đế móng ngựa, xà giằng hai bên
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.2);
    for (const z of [-D / 2 + 0.14, D / 2 - 0.14]) {
      g.add(put(rbox(0.1, T - 0.08, 0.1, 0.02, wood), x, (T - 0.08) / 2, z));
      g.add(put(rbox(0.14, 0.07, 0.14, 0.03, wood), x, 0.035, z));
      g.add(put(box(.115,.039,.115,M.gold),x,.088,z));
    }
    g.add(put(rbox(0.06, 0.06, D - 0.3, 0.02, M.rose), x, 0.26, 0));
  }
  // tủ con ba ngăn kéo núm đồng dưới gầm, và chum sứ cắm tranh cuộn
  const dx = -(W / 2 - 0.63) * k;
  g.add(put(rbox(0.52, 0.6, 0.8, 0.02, wood), dx, 0.39, 0));
  const fronts = [];
  const knobs = [];
  for (const z of [-0.403, 0.403]) {
    for (let i = 0; i < 3; i++) {
      fronts.push([dx, 0.2 + i * 0.19, z]);
      knobs.push([dx, 0.2 + i * 0.19, z + Math.sign(z) * 0.018]);
    }
  }
  g.add(many(geo('drawerFront', () => new RoundedBoxGeometry(0.44, 0.15, 0.014, 2, 0.006)), grain, fronts));
  g.add(many(geo('drawerKnob', () => new THREE.SphereGeometry(0.022, 10, 8)), M.gold, knobs));
  for (const [x, z] of [[-0.21, -0.35], [0.21, -0.35], [-0.21, 0.35], [0.21, 0.35]]) g.add(put(rbox(0.07, 0.09, 0.07, 0.02, M.roseDark), dx + x, 0.045, z));
  const other = (W / 2 - .56)*k;
  if (scholar) {
    g.add(put(rbox(.55,.052,.53,.012,wood),other,.17,0));
    for (const s of [-1,1])g.add(put(rbox(.047,.155,.47,.008,wood),other+s*.211,.077,0));
    for(let i=0;i<4;i++)g.add(put(book(i%2?accent:0x963b20,.46,.39,.073),other,.239+i*.074,0,0,Math.sin(i)*.12));
  } else if(artisan) {
    g.add(put(rbox(.57,.35,.43,.025,wood),other,.22,0),put(rbox(.61,.09,.47,.025,grain),other,.41,0));
    for(const s of [-1,1])g.add(put(box(.038,.38,.462,M.bronze),other+s*.165,.237,0));
    g.add(put(box(.1,.114,.034,M.gold),other,.34,.224));
  } else g.add(put(scrollJar(),other,0,.12));

  // Bình phong thấp nghiêng về phía án để lộ mặt nhân vật khi nhìn từ chính diện.
  const tex = screenTexture(screen);
  const screenMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1, roughness: 0.85 });
  const backMat = lit(C.idle, 0.2);
  const stand = tableScreen(screenMat, backMat, wide ? 1.15 : 0.94, 0.47);
  stand.scale.set(.65,.46,.68);
  g.add(put(stand, wide ? -.81 : -.61*k, T, .407, .21, wide ? .28 : .15*k, 0));
  const stamps = ['orchestrator','html-reviewer','block-tester'].includes(id);
  const writes = ['design-analyst','html-builder','basecode-surveyor','asset-data'].includes(id);
  const board = stamps || writes ? {group:paperPad()} : abacus();
  const ink = inkstone();
  const worktop = { board, ink, stamps, writes };
  g.add(put(board.group, 0, T + .004, -.4), put(ink.group, .5, T + .004, -.4));

  let bell = null;
  if (wide) {
    // chuông đồng gọi người dùng
    const dome = mesh(geo('dome', () => new THREE.SphereGeometry(0.13, 24, 12, 0, PI * 2, 0, PI / 2)), M.gold);
    bell = group(put(cyl(0.15, 0.15, 0.02, M.roseDark), 0, 0.01, 0), put(dome, 0, 0.02, 0), put(ball(0.03, M.roseDark, 10), 0, 0.16, 0));
    g.add(put(bell, 1.3, T, -0.38));
    g.add(put(brushPot(), -1.38, T, -0.38));
    g.add(put(tokenTube(), -1.1, T, -0.4));
    g.add(put(rbox(0.2, 0.07, 0.08, 0.02, M.roseDark), -0.72, T + 0.035, -0.44)); // khối gỗ đập bàn
    [0xf2c230, 0xd9483b, 0x2f5fa8].forEach((c, i) => g.add(put(rbox(0.14, 0.014, 0.3, 0.004, std(c, 0.7)), 0.92 + i * 0.015, T + 0.012 + i * 0.015, -0.38, 0, i * 0.12, 0)));
    // khăn đỏ thêu vàng rủ trước án
    g.add(put(rbox(1.5, 0.008, 0.26, 0.003, M.silkRed), 0, T + 0.006, D / 2 - 0.13));
    g.add(put(rbox(1.5, 0.58, 0.02, 0.008, M.silkRed), 0, T - 0.28, D / 2 + 0.012));
    g.add(put(rbox(1.5, 0.035, 0.026, 0.006, M.gold), 0, T - 0.545, D / 2 + 0.012));
    g.add(put(deskBrocade(id,accent,1.48,.54),0,T-.26,D/2+.025));
  } else {
    g.add(put(roleProps(id), 0, T, 0, 0, flip ? PI : 0, 0));
    if (scholar || artisan) {
      g.add(put(deskBrocade(id,accent,1.46,.212),0,T-.233,D/2-.136));
    } else {
      g.add(put(rbox(.68,.008,.53,.003,band),0,T+.006,.361));
      g.add(put(deskBrocade(id,accent,.68,.406),0,T-.193,D/2+.007));
      for (const s of [-1,1]) g.add(put(cyl(.013,.023,.126,M.gold,7),s*.267,T-.447,D/2));
    }
  }

  // Chỗ đặt hồ sơ trên án: một chồng ở một đầu.
  const slot = (i) => new THREE.Vector3(wide ? 0 : 0.74 * k, T + F.h / 2 + 0.006 + i * (F.h + 0.006), wide ? -0.03 : 0.08);
  return { group: g, screenMat, backMat, bell, slot, worktop };
}

// ---------- hồ sơ ----------

const F = { w: 0.84, h: 0.1, d: 0.62 }; // kích thước một tập hồ sơ

// Chiếu lụa có trục cuốn hai đầu. Các hồ sơ dùng chung mặt giấy, chỉ đổi sắc gấm viền.
let edict;
function edictPaper(){
  if(edict)return edict;
  const map=canvasTexture(384,256,(c,w,h)=>{
    const r=rng(94);
    c.fillStyle='#f5dfab';c.fillRect(0,0,w,h);
    c.strokeStyle='#b58847'; c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
    c.lineWidth=1.7;c.strokeRect(15,15,w-30,h-30);
    c.fillStyle='#352827';
    // Các hàng mực dọc, nhìn từ phải qua trái, bên trái là ấn son.
    for(let j=0;j<8;j++){
      const x=w-46-34*j, end=3+Math.floor(r()*4);
      for(let k=0;k<end;k++){
        const y=39+31*k;
        c.save();c.translate(x,y);c.rotate(.21*r()-.16);
        c.fillRect(-11,-8,20,4);c.fillRect(-6,0,18,4);
        c.fillRect(-3,-12,4,24);c.rotate(.53);
        c.fillRect(-5,2,3,13);c.restore();
      }
    }
    c.fillStyle='#b33624';c.fillRect(31,171,54,52);
    c.strokeStyle='#ffe2a5';c.lineWidth=3;c.strokeRect(36,176,44,42);
    for(let j=0;j<3;j++)c.strokeRect(42+j*12,182+j%2*6,7,23);
  });
  edict=std(0xffffff,.85,{map});
  return edict;
}

export function buildFolder() {
  const material=std(0xffffff,.86);
  const roll=geo('edictRoll',()=>new THREE.CylinderGeometry(.048,.048,F.d+.014,12).rotateX(PI/2));
  const end=geo('edictKnob',()=>new THREE.CylinderGeometry(.036,.036,.052,10).rotateX(PI/2));
  const g=group(
    box(F.w-.06,.053,F.d,material),
    put(mesh(geo('edict',()=>new THREE.PlaneGeometry(F.w-.215,F.d-.122)),edictPaper(),false),0,.028,0,-PI/2),
    many(roll,material,[[-.388,0,0],[.388,0,0]],true),
    many(end,M.gold,[[-.388,0,-.343],[.388,0,-.343],[-.388,0,.343],[.388,0,.343]]),
  );
  return {group:g,material};
}

// ---------- các điểm đặt hồ sơ ngoài bàn ----------

// Kỷ thấp đặt khay sơn mài: lòng khay sơn son, thành sơn then, bốn góc bịt đồng.
export function buildSideTable() {
  const g = group(floorPlate(2.3, 1.3, 0.05, 0.07, M.rose, 0, 0.65, 0));
  for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) {
    g.add(put(rbox(0.09, 0.66, 0.09, 0.02, M.rose), x, 0.33, z));
    g.add(put(rbox(0.13, 0.06, 0.13, 0.025, M.rose), x, 0.03, z));
  }
  for (const z of [-0.5, 0.5]) {
    g.add(put(rbox(1.92, 0.11, 0.03, 0.01, M.roseDark), 0, 0.59, z));
    g.add(put(rbox(1.92, 0.045, 0.045, 0.015, M.rose), 0, 0.2, z));
  }
  for (const x of [-1, 1]) g.add(put(rbox(0.03, 0.11, 0.92, 0.01, M.roseDark), x, 0.59, 0));
  g.add(put(rbox(2.04, 0.03, 1.04, 0.012, M.lacquerDark), 0, 0.735, 0));
  g.add(put(rbox(1.96, 0.008, 0.96, 0.003, M.lacquer), 0, 0.751, 0));
  for (const [w, d, x, z] of [[2.04, 0.03, 0, -0.505], [2.04, 0.03, 0, 0.505], [0.03, 1.04, -1.005, 0], [0.03, 1.04, 1.005, 0]]) g.add(put(rbox(w, 0.12, d, 0.01, M.lacquerDark), x, 0.79, z));
  for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) g.add(put(rbox(0.09, 0.135, 0.09, 0.012, M.gold), x, 0.79, z));
  const slot = (i) => new THREE.Vector3(-0.65 + (i % 3) * 0.65, 0.757 + F.h / 2 + Math.floor(i / 3) * (F.h + 0.006), 0);
  return { group: g, slot, yaw: PI / 2 };
}

// Chỗ để việc chờ người dùng: chiếc trống lớn đặt nằm trên bệ đá (trống kêu quan), hồ sơ đặt trên mặt trống.
// Vòng sáng quanh bệ nhấp nháy khi có việc chờ.
export function buildPedestal() {
  const ringMat = lit(C.wait, 0.25);
  const ring = put(mesh(new THREE.TorusGeometry(1.56, 0.055, 10, 72), ringMat, false), 0, 0.12, 0, PI / 2, 0, 0);
  const g = group(
    put(cyl(1.7, 1.76, 0.1, M.stone, 56), 0, 0.05, 0),
    ring,
    put(cyl(1.02, 1.08, 0.07, M.rose, 48), 0, 0.135, 0),
    put(lathe([[0.84, 0], [0.94, 0.07], [0.99, 0.19], [0.94, 0.31], [0.84, 0.38]], M.lacquer, 48), 0, 0.17, 0),
    put(cyl(0.84, 0.84, 0.03, std(0xf1e4c4, 0.8), 48), 0, 0.557, 0),
    put(mesh(new THREE.TorusGeometry(0.76, 0.014, 8, 56), std(C.wait, 0.5), false), 0, 0.573, 0, PI / 2, 0, 0),
  );
  for (const y of [0.2, 0.52]) g.add(put(mesh(new THREE.TorusGeometry(0.875, 0.024, 8, 56), M.gold), 0, y, 0, PI / 2, 0, 0));
  const studs = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * PI * 2;
    for (const [y, r] of [[0.25, 0.945], [0.47, 0.945]]) studs.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  g.add(many(geo('stud', () => new THREE.SphereGeometry(0.028, 8, 6)), M.gold, studs));
  const slot = (i) => new THREE.Vector3(i % 2 ? 0.34 : -0.34, 0.576 + F.h / 2 + Math.floor(i / 2) * (F.h + 0.006), 0);
  return { group: g, slot, ringMat, yaw: PI / 2 };
}

// Kỷ lưu quyển ở bến phía nam. Đặt hồ sơ từ cả hai phía, chừa tầm nhìn qua vườn.
export function buildShelf() {
  const g=group();
  for(const s of [-1,1]){
    const x=s*1.83;
    g.add(put(rbox(.34,.14,1.05,.04,M.stone),x,.08,0));
    g.add(put(rbox(.23,.61,.84,.034,M.lacquerDark),x,.38,0));
    g.add(put(rbox(.29,.064,.93,.018,M.gold),x,.55,0));
    g.add(put(rbox(.165,.35,1.15,.041,M.rose),s*2.12,.89,0));
    g.add(put(cyl(.078,.078,1.23,M.gold,12),s*2.12,1.081,0,PI/2));
    for(const z of [-.54,.54]){
      g.add(put(rbox(.16,.48,.115,.018,M.rose),s*1.66,.59,z,0,0,s*.73));
    }
  }
  g.add(put(rbox(4.31,.15,1.23,.041,M.rose),0,.687,0));
  g.add(put(rbox(4.12,.047,1.14,.016,M.gold),0,.781,0));
  g.add(put(rbox(4.03,.042,1.07,.016,M.silkTeal),0,.81,0));
  const slot=i=>new THREE.Vector3((i%3-1)*1.27,.831+(.5+Math.floor(i/3))*F.h*1.32,0);
  return {group:g,slot};
}

// ---------- trang trí ----------

// Chậu sứ men lam lớn.
const bigPot = () => group(lathe([[0.2, 0], [0.3, 0.1], [0.35, 0.34], [0.31, 0.54], [0.33, 0.6]], M.porcelain, 28), put(cyl(0.352, 0.345, 0.1, M.glaze, 28), 0, 0.33, 0), put(cyl(0.3, 0.3, 0.03, M.soil, 24), 0, 0.57, 0));

// Khóm trúc trồng chậu.
function bamboo(scale = 1) {
  const g = bigPot();
  const r = rng(5);
  const stalk = std(0x7fae5c, 0.55);
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + r();
    const h = 1.6 + r() * 0.9;
    const lean = 0.05 + r() * 0.08;
    const at = (y) => [Math.cos(a) * (0.13 + lean * y), 0.58 + y, Math.sin(a) * (0.13 + lean * y)];
    const [mx, my, mz] = at(h / 2);
    g.add(put(cyl(0.026, 0.036, h, stalk, 8), mx, my, mz, Math.sin(a) * lean, 0, -Math.cos(a) * lean));
    for (let j = 0; j < 5; j++) {
      const [x, y, z] = at(h * (0.5 + j * 0.125));
      for (const turn of [0.4, -2.3]) {
        const la = a + j * 2.1 + turn + r() * 0.6;
        leaves.push([x + Math.cos(la) * 0.2, y - 0.07, z + Math.sin(la) * 0.2, 0, -la, -0.42, 0.24, 0.016, 0.05]);
      }
    }
  }
  g.add(many(geo('unitBall', () => new THREE.SphereGeometry(1, 10, 8)), M.leaf, leaves, true));
  g.scale.setScalar(scale);
  return g;
}

// Cây tùng bonsai đặt trên đôn hoa cao.
function bonsai() {
  const g = group(put(rbox(0.56, 0.05, 0.56, 0.02, M.rose), 0, 0.92, 0), put(rbox(0.46, 0.03, 0.46, 0.01, M.roseLight), 0, 0.3, 0), put(rbox(0.48, 0.07, 0.48, 0.015, M.roseDark), 0, 0.865, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(put(rbox(0.05, 0.9, 0.05, 0.015, M.rose), x * 0.22, 0.45, z * 0.22));
  g.add(put(rbox(0.5, 0.12, 0.32, 0.03, M.glaze), 0, 1.005, 0));
  g.add(put(rbox(0.44, 0.02, 0.26, 0.008, M.soil), 0, 1.062, 0));
  const bark = std(0x5a4030, 0.9);
  g.add(put(capsule(0.036, 0.26, bark), -0.03, 1.2, 0, 0, 0, 0.35));
  g.add(put(capsule(0.028, 0.24, bark), 0.02, 1.4, 0, 0, 0, -0.6));
  g.add(put(capsule(0.02, 0.2, bark), -0.13, 1.36, 0.02, 0, 0, 1.0));
  for (const [x, y, z, s] of [[0.15, 1.52, 0, 0.2], [-0.25, 1.43, 0.03, 0.16], [0.02, 1.67, -0.02, 0.15]]) {
    const pad = put(ball(s, M.leafDark, 12), x, y, z);
    pad.scale.set(1.25, 0.5, 1);
    g.add(pad);
  }
  g.add(put(ball(0.06, M.stone, 8), 0.17, 1.09, 0.06));
  return g;
}

// Đèn lồng đỏ treo ở đầu tay đòn gắn vào cột. Gốc toạ độ ở chân cột, tay đòn vươn theo +Z.
function hangLantern(seed) {
  const body = ball(0.26, std(0xd23a2c, 0.55, { emissive: 0xff5a2e, emissiveIntensity: 0.7 }), 20);
  body.scale.set(1, 0.86, 1);
  body.castShadow = false;
  body.userData.flame = seed;
  body.userData.glow = 0.7;
  return group(
    put(rbox(0.07, 0.07, 0.66, 0.02, M.rose), 0, 3.24, 0.36),
    put(rbox(0.05, 0.05, 0.36, 0.015, M.rose), 0, 3.1, 0.24, -0.75, 0, 0),
    put(cyl(0.008, 0.008, 0.22, M.ink, 6), 0, 3.1, 0.6),
    put(cyl(0.1, 0.135, 0.05, M.gold, 16), 0, 2.975, 0.6),
    put(body, 0, 2.74, 0.6),
    put(cyl(0.135, 0.1, 0.05, M.gold, 16), 0, 2.505, 0.6),
    put(cyl(0.014, 0.014, 0.28, M.lacquer, 6), 0, 2.34, 0.6),
    put(ball(0.032, M.gold, 8), 0, 2.47, 0.6),
  );
}

// Đèn lồng cung đình sáu mặt treo trên trụ gỗ đứng.
function standLantern(seed) {
  const lamp = cyl(0.2, 0.2, 0.44, std(0xfff0cf, 0.7, { emissive: 0xffc878, emissiveIntensity: 0.85 }), 6);
  lamp.castShadow = false;
  lamp.userData.flame = seed;
  lamp.userData.glow = 0.85;
  const g = group(
    put(rbox(0.62, 0.07, 0.12, 0.02, M.rose), 0, 0.035, 0),
    put(rbox(0.12, 0.07, 0.62, 0.02, M.rose), 0, 0.035, 0),
    put(rbox(0.07, 2.52, 0.07, 0.02, M.rose), 0, 1.3, 0),
    put(rbox(0.52, 0.06, 0.06, 0.02, M.rose), 0.2, 2.52, 0),
    put(rbox(0.05, 0.05, 0.34, 0.015, M.rose), 0.14, 2.38, 0, 0, 0, -0.8),
    put(cyl(0.006, 0.006, 0.12, M.ink, 6), 0.4, 2.43, 0),
    put(cyl(0.12, 0.215, 0.07, M.rose, 6), 0.4, 2.335, 0),
    put(lamp, 0.4, 2.08, 0),
    put(cyl(0.215, 0.12, 0.07, M.rose, 6), 0.4, 1.825, 0),
    put(cyl(0.014, 0.014, 0.3, M.lacquer, 6), 0.4, 1.64, 0),
  );
  const ribs = [];
  for (let i = 0; i < 6; i++) ribs.push([0.4 + Math.sin((i * PI) / 3) * 0.2, 2.08, Math.cos((i * PI) / 3) * 0.2]);
  g.add(many(geo('lampRib', () => new THREE.BoxGeometry(0.022, 0.44, 0.022)), M.rose, ribs));
  return g;
}

// Sập la hán: ba mặt có vách, trải nệm, giữa đặt kỷ trà. Lưng tựa về phía -X.
function luohanBed() {
  const g = group(
    put(rbox(1.15, 0.2, 2.9, 0.03, M.rose), 0, 0.38, 0),
    put(rbox(1.05, 0.1, 2.8, 0.02, M.roseDark), 0, 0.25, 0),
    put(rbox(0.98, 0.07, 2.74, 0.03, M.silkTeal), 0.04, 0.515, 0),
    put(rbox(0.07, 0.62, 2.9, 0.02, M.rose), -0.54, 0.79, 0),
    put(rbox(0.02, 0.44, 2.6, 0.008, M.roseLight), -0.5, 0.82, 0),
    put(torus(0.16, 0.015, M.gold), -0.485, 0.84, 0, 0, PI / 2, 0),
  );
  for (const s of [-1, 1]) {
    g.add(put(rbox(1.0, 0.4, 0.07, 0.02, M.rose), -0.04, 0.68, s * 1.415));
    g.add(put(rbox(0.86, 0.26, 0.02, 0.008, M.roseLight), -0.04, 0.69, s * 1.375));
    g.add(put(cyl(0.11, 0.11, 0.62, M.cushion, 16), -0.1, 0.66, s * 1.2, 0, 0, PI / 2));
    for (const x of [-0.48, 0.48]) g.add(put(rbox(0.12, 0.28, 0.12, 0.03, M.rose), x, 0.14, s * 1.34));
  }
  g.add(put(rbox(0.5, 0.035, 0.66, 0.012, M.rose), 0.05, 0.72, 0));
  for (const [x, z] of [[-0.2, -0.28], [0.2, -0.28], [-0.2, 0.28], [0.2, 0.28]]) g.add(put(rbox(0.04, 0.17, 0.04, 0.012, M.rose), 0.05 + x, 0.635, z));
  const pot = teapot();
  pot.scale.setScalar(0.72);
  g.add(put(pot, 0.05, 0.738, -0.13, 0, 0.8, 0));
  g.add(put(cup(), 0.14, 0.738, 0.15), put(cup(), -0.06, 0.738, 0.2));
  return g;
}

// Kỷ thấp trước sập: chậu lan, lư hương, một cuốn sách.
function lowTable() {
  const g = group(put(rbox(0.95, 0.05, 0.95, 0.02, M.rose), 0, 0.44, 0), put(rbox(0.8, 0.01, 0.8, 0.004, M.roseLight), 0, 0.467, 0), put(rbox(0.85, 0.08, 0.85, 0.02, M.roseDark), 0, 0.38, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(put(rbox(0.08, 0.42, 0.08, 0.02, M.rose), x * 0.4, 0.21, z * 0.4));
  g.add(put(orchid(), 0.2, 0.472, -0.2));
  g.add(put(censer(5), -0.2, 0.472, 0.18));
  g.add(put(book(0x2c4a6e, 0.3, 0.22, 0.04), -0.14, 0.492, -0.2, 0, 0.3, 0));
  return g;
}

// Bàn cờ vây đang đánh dở.
function goTable() {
  const g = group(put(rbox(0.9, 0.3, 0.9, 0.03, M.rose), 0, 0.27, 0), put(rbox(0.8, 0.03, 0.8, 0.008, M.bamboo), 0, 0.435, 0));
  g.add(put(new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), std(0xffffff, 0.6, { map: goTexture() })), 0, 0.4515, 0, -PI / 2, 0, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(put(rbox(0.13, 0.12, 0.13, 0.03, M.rose), x * 0.36, 0.06, z * 0.36));
  const at = ([i, j]) => [(0.08 + i * 0.07 - 0.5) * 0.78, 0.457, (0.08 + j * 0.07 - 0.5) * 0.78, 0, 0, 0, 1, 0.45, 1];
  const stone = geo('goStone', () => new THREE.SphereGeometry(0.024, 10, 8));
  g.add(many(stone, M.inkWet, [[3, 3], [4, 3], [3, 5], [9, 9], [9, 8], [10, 10], [6, 7], [5, 6]].map(at)));
  g.add(many(stone, M.porcelain, [[4, 4], [5, 4], [8, 9], [9, 10], [3, 6], [7, 7], [6, 6]].map(at)));
  return g;
}

// Bồ đoàn ngồi đánh cờ.
function seatCushion(color) {
  const c = ball(0.48, std(color, 0.95), 24);
  c.scale.set(1, 0.3, 1);
  return group(put(c, 0, 0.14, 0), put(cyl(0.44, 0.46, 0.05, M.mat, 28), 0, 0.03, 0), put(ball(0.05, M.gold, 10), 0, 0.275, 0));
}

// Bình phong bốn cánh gấp chữ chi, tranh vẽ liền qua các cánh. Mặt tranh quay về +Z.
function foldingScreen() {
  const tex = screenPaintingTexture();
  const g = group();
  const pw = 0.82;
  const ph = 1.78;
  const fold = 0.36;
  const half = (pw / 2) * Math.cos(fold);
  for (let i = 0; i < 4; i++) {
    const t = tex.clone();
    t.repeat.set(0.25, 1);
    t.offset.set(i * 0.25, 0);
    t.needsUpdate = true;
    const panel = group(
      put(rbox(pw, ph, 0.05, 0.015, M.rose), 0, ph / 2 + 0.08, 0),
      put(new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.1, ph - 0.4), std(0xffffff, 0.55, { map: t })), 0, ph / 2 + 0.22, 0.0265),
      put(rbox(pw - 0.1, 0.2, 0.012, 0.004, M.roseLight), 0, 0.27, 0.025),
      put(rbox(pw - 0.1, ph - 0.1, 0.012, 0.004, M.roseLight), 0, ph / 2 + 0.08, -0.025),
    );
    for (const s of [-1, 1]) panel.add(put(rbox(0.07, 0.08, 0.06, 0.02, M.roseDark), s * (pw / 2 - 0.07), 0.04, 0));
    g.add(put(panel, (i * 2 - 3) * half, 0, 0, 0, i % 2 ? fold : -fold, 0));
  }
  return g;
}

// Tủ trăm ngăn (tủ thuốc bắc): mỗi ngăn một núm đồng.
function apothecary() {
  const g = group(put(rbox(1.0, 2.3, 0.7, 0.02, M.rose), 0, 1.2, 0), put(rbox(1.08, 0.06, 0.76, 0.02, M.roseDark), 0, 2.37, 0), put(rbox(1.04, 0.1, 0.72, 0.02, M.roseDark), 0, 0.05, 0));
  const fronts = [];
  const knobs = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 4; c++) {
      fronts.push([-0.345 + c * 0.23, 0.3 + r * 0.235, 0.352]);
      knobs.push([-0.345 + c * 0.23, 0.3 + r * 0.235, 0.368]);
    }
  }
  g.add(many(geo('apoFront', () => new RoundedBoxGeometry(0.2, 0.2, 0.014, 2, 0.006)), M.roseLight, fronts));
  g.add(many(geo('apoKnob', () => new THREE.SphereGeometry(0.02, 8, 6)), M.gold, knobs));
  g.add(put(vase(), -0.26, 2.4, 0));
  g.add(put(rbox(0.42, 0.13, 0.22, 0.02, M.lacquer), 0.2, 2.465, 0.04));
  g.add(put(rbox(0.1, 0.05, 0.012, 0.004, M.gold), 0.2, 2.465, 0.152));
  return g;
}

// Bảng yết thị bằng gỗ dán các tờ giấy có đóng dấu son, treo trên tường trái (mặt quay về +X).
function noticeBoard() {
  const g = group(put(rbox(0.07, 1.7, 3.0, 0.02, M.rose), 0, 0, 0), put(rbox(0.02, 1.52, 2.82, 0.008, std(0xe3cfa2, 0.9)), 0.035, 0, 0), put(rbox(0.18, 0.07, 3.12, 0.02, M.roseDark), 0.05, 0.9, 0), put(rbox(0.1, 0.05, 2.9, 0.01, M.rose), 0.05, -0.86, 0));
  const r = rng(23);
  const tints = [0xfbf3df, 0xf6dcc7, 0xdfe8cf, 0xf3e4a8, 0xdbe3ea];
  const seals = [];
  for (let c = 0; c < 4; c++) {
    for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) {
      const y = 0.5 - i * 0.3;
      const z = 1.24 - c * 0.7 - r() * 0.2;
      g.add(put(rbox(0.012, 0.26, 0.22, 0.004, std(tints[Math.floor(r() * tints.length)], 0.85)), 0.05, y, z, r() * 0.16 - 0.08, 0, 0));
      seals.push([0.058, y - 0.075, z - 0.055]);
    }
  }
  g.add(many(geo('noteSeal', () => new THREE.BoxGeometry(0.004, 0.05, 0.05)), M.lacquer, seals));
  return g;
}

function wallClock() {
  const hour = group(put(rbox(0.02, 0.2, 0.035, 0.008, M.ink), 0, 0.09, 0));
  const minute = group(put(rbox(0.02, 0.3, 0.024, 0.008, M.ink), 0, 0.14, 0));
  const g = group(
    put(cyl(0.47, 0.47, 0.06, M.rose, 8), 0, 0, 0, PI / 8, 0, PI / 2),
    put(cyl(0.39, 0.39, 0.064, M.paper, 40), 0.004, 0, 0, 0, 0, PI / 2),
    put(mesh(new THREE.TorusGeometry(0.395, 0.016, 8, 48), M.gold), 0.034, 0, 0, 0, PI / 2, 0),
    put(hour, 0.04, 0, 0),
    put(minute, 0.05, 0, 0),
    put(ball(0.03, M.lacquer, 10), 0.05, 0, 0),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    g.add(put(rbox(0.01, i % 3 ? 0.03 : 0.06, 0.012, 0.003, M.ink), 0.038, Math.cos(a) * 0.33, Math.sin(a) * 0.33, a, 0, 0));
  }
  return { group: g, hour, minute };
}

// Tủ trà: tủ gỗ bốn cánh, trên mặt bày ấm đất, chén sứ, hũ trà.
function teaCounter() {
  const g = group(put(rbox(2.5, 0.84, 0.66, 0.02, M.rose), 0, 0.48, 0), put(rbox(2.6, 0.06, 0.74, 0.02, M.roseDark), 0, 0.93, 0), put(rbox(2.4, 0.06, 0.6, 0.02, M.roseDark), 0, 0.03, 0));
  for (let i = 0; i < 4; i++) {
    const x = -0.9 + i * 0.6;
    g.add(put(rbox(0.54, 0.62, 0.014, 0.008, M.roseLight), x, 0.48, 0.335));
    g.add(put(torus(0.035, 0.008, M.gold), x + (i % 2 ? -0.2 : 0.2), 0.5, 0.35));
  }
  g.add(put(rbox(0.86, 0.045, 0.5, 0.018, M.woodDark), -0.7, 0.98, 0));
  g.add(put(teapot(), -0.86, 1.0, -0.04, 0, 0.5, 0));
  for (const [x, z] of [[-0.52, 0.11], [-0.42, -0.07], [-0.58, -0.12]]) g.add(put(cup(), x, 1.0, z));
  g.add(put(cyl(0.085, 0.085, 0.19, std(0x2f7d5b, 0.5), 20), -0.08, 1.055, -0.12), put(cyl(0.09, 0.09, 0.035, M.gold, 20), -0.08, 1.165, -0.12));
  [0.2, 0.36, 0.52].forEach((x) => g.add(put(cup(), x, 0.96, 0.05)));
  g.add(put(orchid(), 0.95, 0.96, -0.04));
  return g;
}

// Tranh cuộn treo tường (mặt quay về +X): hai trục gỗ, dây treo vào đinh.
function hangingScroll(kind, w, h) {
  const g = group(put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, 0.85, { map: scrollTexture(kind) })), 0.03, 0, 0, 0, PI / 2, 0));
  g.add(put(cyl(0.022, 0.022, w + 0.06, M.rose, 10), 0.03, h / 2, 0, PI / 2, 0, 0));
  g.add(put(cyl(0.038, 0.038, w + 0.16, M.rose, 12), 0.035, -h / 2, 0, PI / 2, 0, 0));
  const rise = 0.2;
  const run = w * 0.3;
  for (const s of [-1, 1]) g.add(put(cyl(0.005, 0.005, Math.hypot(rise, run), M.ink, 5), 0.025, h / 2 + rise / 2, (s * run) / 2, s * -Math.atan2(run, rise), 0, 0));
  g.add(put(ball(0.022, M.gold, 8), 0.025, h / 2 + rise, 0));
  return g;
}

// Hoa lụa đỏ kết trên bức hoành (mặt quay về +X).
function silkKnot() {
  const bloom = ball(0.2, M.silkRed, 16);
  bloom.scale.set(0.5, 1, 1);
  const g = group(bloom, put(ball(0.07, M.gold, 10), 0.08, 0, 0));
  for (const s of [-1, 1]) {
    g.add(put(rbox(0.03, 0.2, 0.62, 0.01, M.silkRed), 0, -0.06, s * 0.44, s * 0.2, 0, 0));
    g.add(put(rbox(0.03, 0.5, 0.15, 0.01, M.silkRed), 0, -0.36, s * 0.78, s * -0.1, 0, 0));
  }
  return g;
}

// Đồ dùng chung cho các gian trong phủ.
export { rng, canvasTexture, floorTexture, rugTexture, roundRugTexture, windowTexture, hangingScroll, hangLantern, standLantern,
  wallClock, teaCounter, bonsai, bamboo, apothecary, noticeBoard, silkKnot, book, vase, brushPot, goTable, seatCushion };
