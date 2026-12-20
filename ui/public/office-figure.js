// Nhân vật của thư phòng. Áo giao lĩnh, thường xếp nếp, đai ngọc và mũ theo từng vai.
// Khung xương (thân, đầu, hai tay, hai chân có khớp hông và gối) do office-actors.js điều khiển.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, M, std, lit, rbox, cyl, ball, capsule, torus, put, group, mesh, geo } from '/office-parts.js';

const PI = Math.PI;
const X_AXIS = new THREE.Vector3(1,0,0);

// seatY / standY: độ cao gốc thân (chỗ chạm mặt đôn) khi ngồi và khi đứng. Chân dài 0.80 tính từ khớp hông nên hai số bằng nhau:
// đứng dậy là trượt khỏi đôn và duỗi chân. carry là tâm chồng hồ sơ so với gốc thân.
export const FIGURE = { seatY: 0.74, standY: 0.74, seatZ: -0.92, carryArm: -1.25, carry: { y: 0.4, z: 0.5 }, bubbleY: 2.02 };

const SKIN = std(0xffdabe, 0.68);
const HAIR = std(0x241d2b, 0.45);
const HAIR_WHITE = std(0xebe7df, 0.7);
const CAP = std(0x16181d, 0.5);
const CAP_BLUE = std(0x1d2a44, 0.6);
const LINEN = std(0xf6f1e6, 0.85);
const BOOT = std(0x1b1a1c, 0.6);
const EYE = std(0x211622, 0.18);
const IRIS = std(0x84432d, 0.35);
const THREAD = std(0xffce79, 0.38, { metalness: 0.25 });
const JADE = std(0x59d3bb, 0.24);
const SHINE = lit(0xffffff, 1.2);
const BLUSH = std(0xf6a096, 0.9);
const LIPS = std(0xb9463c, 0.6);
const LACQUER = std(0x6d2c1d, 0.38);
const LACQUER_DARK = std(0x4a1d14, 0.45);
const PORCELAIN = std(0xf8fbfd, 0.25);
const GLAZE = std(0x2f5fa8, 0.3);
const RIBBON = std(0xd9483b, 0.6);
const PETAL = std(0xf7a8c0, 0.7);

// k > 0: pha trắng cho sáng lên; k < 0: pha đen cho đậm lại.
function shade(hex, k) {
  const to = k > 0 ? 255 : 0;
  const a = Math.abs(k);
  return [16, 8, 0].reduce((out, sh) => out | (Math.round(((hex >> sh) & 255) * (1 - a) + to * a) << sh), 0);
}
const quiet = (o) => ((o.castShadow = false), o);
const squash = (o, x, y, z) => (o.scale.set(x, y, z), o);

// Kiểu của từng agent. hat: mũ quan (official), khăn nho sinh (scholar), phốc đầu (futou). hair: búi tóc cài trâm (knot),
// hai búi (twin), búi cao cài hoa (bun). tone: độ đậm nhạt của áo so với màu khu.
const LOOKS = {
  orchestrator: { robe: 0xc33138, trim: 0x471f37, hat: 'official' },
  'design-analyst': { hat: 'scholar', trim: 0x542237, tone: 0.1 },
  'html-builder': { hair: 'twin', girl: true, trim: 0xb24043, tone: 0.36 },
  'html-reviewer': { hat: 'futou', glasses: true, trim: 0x362242, tone: 0.12 },
  'basecode-surveyor': { hair: 'knot', elder: true, trim: 0x24475b, tone: 0.44 },
  'backend-config': { hat: 'scholar', trim: 0x232e54, tone: 0.22, crown: true },
  'asset-data': { hair: 'bun', girl: true, trim: 0x204f4c, tone: 0.15 },
  'block-coder': { hair: 'knot', band: true, trim: 0x142948 },
  'block-tester': { hat: 'futou', trim: 0x682f21, robe: 0xe5a43d },
  'block-fixer': { hair: 'loops', girl: true, trim: 0x1d5664, tone: 0.33 },
};

// Gộp các chi tiết cố định theo khớp. Mắt, trang sức phát sáng và khớp động luôn tách riêng.
const SILK = std(0xffffff, 0.58, { vertexColors: true });
function combine(parent) {
  const parts = parent.children.filter(o => o.isMesh && !o.material.map && !o.material.vertexColors
    && o.material.emissive.getHex() === 0 && o.visible);
  if (parts.length < 2) return;
  const buffers = parts.map(o => {
    o.updateMatrix();
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrix);
    g.deleteAttribute('uv');
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) o.material.color.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  parent.remove(...parts);
  parent.add(mesh(mergeGeometries(buffers), SILK));
}

// Quạt lụa tròn viền chỉ vàng, cành mai thêu và tua ngọc bên dưới cán.
function silkFan(trim) {
  const fan = group(
    put(cyl(.015,.016,.37,LACQUER,10),0,.069,0),
    put(cyl(.188,.188,.012,LINEN,40),0,.335,0,PI/2),
    put(torus(.188,.009,trim),0,.335,0),
    put(torus(.173,.004,THREAD),0,.335,.007),
    put(cyl(.023,.022,.05,THREAD,12),0,.122,0),
    put(ball(.026,JADE,10),0,-.112,0),
    put(cyl(.01,.03,.104,RIBBON,12),0,-.18,0)
  );
  for (const [x,y,angle,length] of [[-.045,.296,-.89,.238],[-.023,.362,.125,.092],[.089,.379,-1.38,.114]]) {
    fan.add(put(cyl(.003,.006,length,LACQUER,6),x,y,.009,0,0,angle));
  }
  for (const [x,y,r] of [[-.013,.348,.023],[-.036,.419,.014],[.052,.375,.017],[.101,.392,.012],[-.082,.289,.013]]) {
    for(let i=0;i<5;i++) {
      const angle = i*2*PI/5;
      fan.add(put(squash(ball(r, i%2 ? PETAL : BLUSH,8),1,1,.34),x+r*Math.cos(angle),y+r*Math.sin(angle),.014));
    }
    fan.add(put(ball(.009,THREAD,8),x,y,.02));
  }
  combine(fan);
  return fan;
}

// Mặt áo may theo các vòng ngang từ trên xuống. Vòng đầu và cuối của đường ráp dùng chung pháp tuyến.
function surface(rows, cols, point) {
  const positions = [], uv = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, k = j * (cols + 1) + i;
      positions.push(...point((u * 2 - 1) * PI, v));
      uv.push(u, 1 - v);
      if (i < cols && j < rows) indices.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const normals = g.attributes.normal, n = new THREE.Vector3(), end = new THREE.Vector3();
  for (let j = 0; j <= rows; j++) {
    const k = j * (cols + 1);
    n.fromBufferAttribute(normals, k).add(end.fromBufferAttribute(normals, k + cols)).normalize();
    normals.setXYZ(k, n.x, n.y, n.z);
    normals.setXYZ(k + cols, n.x, n.y, n.z);
  }
  return g;
}

// Gấm thêu vẽ một lần trên canvas. Diềm sóng nước và cành mai chạy theo chính nếp vải khi cử động.
function brocade(base, border, sleeve, flower) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const c = cv.getContext('2d');
  const css = hex => '#' + hex.toString(16).padStart(6, '0');
  const dye = c.createLinearGradient(0, 0, 0, 240);
  dye.addColorStop(0, css(shade(base, 0.17)));
  dye.addColorStop(0.45, css(base));
  dye.addColorStop(1, css(shade(base, -0.22)));
  c.fillStyle = dye;
  c.fillRect(0, 0, 512, 256);
  const gold = '#ffd788', ivory = '#fff2d0';
  const band = (y, h, color) => { c.fillStyle = color; c.fillRect(0, y, 512, h); };
  band(214, 42, css(border));
  band(210, 5, gold);
  band(219, 2, gold);
  band(243, 4, gold);
  band(248, 8, ivory);
  c.strokeStyle = gold;
  c.lineWidth = 2;
  for (let x = 0; x <= 512; x += 32) {
    c.beginPath();
    c.moveTo(x - 14, 232);
    c.lineTo(x, 224);
    c.lineTo(x + 14, 232);
    c.lineTo(x, 240);
    c.closePath();
    c.stroke();
    for (let r = 10; r <= 32; r += 7) {
      c.beginPath();
      c.arc(x, 210, r, PI, 2 * PI);
      c.stroke();
    }
  }
  for (let x = 0; x < 512; x += 128) {
    c.save();
    c.translate(x + 28, 183);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(32, -45, 72, -21, 80, -92);
    c.bezierCurveTo(55, -45, 34, -78, 24, -56);
    c.stroke();
    for (const [px, py, size] of [[24, -52, 8], [70, -59, 12], [80, -90, 6], [34, -28, 6]]) {
      c.save();
      c.translate(px, py);
      c.fillStyle = flower ? ivory : gold;
      for (let p = 0; p < 5; p++) {
        c.rotate(2 * PI / 5);
        c.beginPath();
        c.ellipse(0, -size, size * 0.54, size * 0.93, 0, 0, 2 * PI);
        c.fill();
      }
      c.fillStyle = css(border);
      c.fillRect(-3, -3, 6, 6);
      c.restore();
    }
    c.restore();
  }
  if (!sleeve) {
    // Lớp xiêm sáng, nẹp cổ kéo tiếp xuống phía phải của người mặc.
    for (const [half, color] of [[56, gold], [51, css(border)], [40, gold], [36, ivory]]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(238 - half * 0.55, 0);
      c.lineTo(238 + half * 0.55, 0);
      c.lineTo(256 + half, 256);
      c.lineTo(256 - half, 256);
      c.fill();
    }
    c.fillStyle = css(border);
    c.globalAlpha = 0.28;
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(238 + i * 6, 0);
      c.lineTo(256 + i * 13, 256);
      c.lineTo(260 + i * 13, 256);
      c.fill();
    }
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return std(0xffffff, 0.61, { map, side: THREE.DoubleSide });
}

// Dáng đứng, ngồi và hai bước chân dùng cùng lưới. Khi ngồi, mặt trước trải qua đùi
// ở dưới mặt án (y = 0.18 so với gốc thân), phía sau buông ngoài thành đôn.
function skirtGeometry(wide) {
  const panel = (sit, step) => surface(12, 48, (a, v) => {
    const x = Math.sin(a), z = Math.cos(a);
    const pleat = (0.004 + v * 0.018) * Math.cos(a * 12);
    if (sit) {
      const knee = Math.min(1, v * 4);
      const fall = Math.max(0, (v - 0.25) / 0.75);
      return [x * (0.223 + 0.091 * knee + pleat), 0.157 - 0.06 * knee - 0.535 * fall,
        0.02 + knee * 0.065 + z * (0.178 + 0.213 * knee + 0.032 * fall + pleat)];
    }
    const flare = Math.pow(v, 1.4);
    const pull = step * x * 0.34 * v;
    return [x * (0.225 + (wide ? 0.167 : 0.112) * flare + pleat),
      0.157 - v * (wide ? 0.811 : 0.783) + flare * (0.021 * z + 0.068 * Math.abs(step)),
      0.02 + z * (0.176 + 0.134 * flare + pleat) - pull];
  });
  const g = panel(false, 0);
  const poses = [panel(true, 0), panel(false, -1), panel(false, 1)];
  for (const name of ['position', 'normal']) g.morphAttributes[name] = poses.map(p => p.attributes[name]);
  return g;
}

// Đôn gỗ sơn son: mặt tròn có nệm, bốn chân choãi, vòng giằng.
function buildStool(cushionColor) {
  const g = group(put(cyl(0.3, 0.3, 0.07, LACQUER, 36), 0, 0.665, 0), put(cyl(0.265, 0.28, 0.07, LACQUER_DARK, 32), 0, 0.6, 0), put(cyl(0.27, 0.285, 0.04, std(cushionColor, 0.95), 32), 0, 0.72, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(put(cyl(0.03, 0.036, 0.62, LACQUER, 10), sx * 0.2, 0.31, sz * 0.2, -sz * 0.07, 0, sx * 0.07));
  g.add(put(torus(0.285, 0.02, LACQUER_DARK), 0, 0.26, 0, PI / 2, 0, 0));
  return g;
}

// Mũ và tóc. light: vật liệu của món trang sức đổi màu theo trạng thái (ngọc trên mũ, đầu trâm, hoa cài tóc).
function buildHeadwear(look, hairMat, light, accent) {
  const g = group();
  if (look.hat === 'official') {
    // mũ ô sa: thân trước thấp, thân sau cao, hai cánh chuồn ngang
    g.add(put(rbox(0.58, 0.22, 0.52, 0.1, CAP), 0, 0.33, 0));
    g.add(put(rbox(0.46, 0.34, 0.28, 0.1, CAP), 0, 0.5, -0.13));
    for (const s of [-1, 1]) g.add(put(rbox(0.44, 0.11, 0.026, 0.012, CAP), s * 0.5, 0.43, -0.2));
    g.add(put(rbox(0.1, 0.1, 0.03, 0.02, light), 0, 0.34, 0.262));
  } else if (look.hat === 'scholar') {
    // khăn vuông của nho sinh, hai dải thả sau gáy
    g.add(put(rbox(0.56, 0.34, 0.5, 0.12, CAP_BLUE), 0, 0.4, -0.04));
    for (const s of [-1, 1]) g.add(put(rbox(0.08, 0.36, 0.018, 0.006, CAP_BLUE), s * 0.11, 0.09, -0.46, 0.12, 0, s * 0.1));
    g.add(put(rbox(0.09, 0.09, 0.03, 0.02, light), 0, 0.36, 0.212));
  } else if (look.hat === 'futou') {
    // phốc đầu: mũ ôm sát đầu, chỏm nhô phía sau, hai dải buông
    g.add(put(mesh(geo('futou', () => new THREE.SphereGeometry(0.456, 28, 10, 0, PI * 2, 0, PI * 0.36)), CAP), 0, 0, 0, -0.22, 0, 0));
    g.add(put(rbox(0.28, 0.17, 0.22, 0.075, CAP), 0, 0.44, -0.15));
    for (const s of [-1, 1]) g.add(put(rbox(0.09, 0.32, 0.018, 0.008, CAP), s * 0.13, 0.1, -0.455, 0.15, 0, s * 0.22));
    g.add(put(ball(0.036, light, 12), 0, 0.3, 0.345));
  } else if (look.hair === 'knot') {
    // búi tóc trên đỉnh đầu, cài trâm ngang
    g.add(put(ball(0.14, hairMat, 16), 0, 0.47, -0.08));
    g.add(put(cyl(0.1, 0.11, 0.05, std(look.elder ? 0x8a6a3c : shade(accent, -0.25), 0.6), 16), 0, 0.39, -0.07));
    g.add(put(cyl(0.013, 0.013, 0.46, M.woodDark, 8), 0, 0.47, -0.08, 0, 0, PI / 2));
    g.add(put(ball(0.034, light, 10), 0.24, 0.47, -0.08));
    if (look.band) {
      // khăn buộc trán của thợ
      g.add(put(torus(0.408, 0.03, LINEN), 0, 0.2, -0.01, PI / 2 - 0.1, 0, 0));
      g.add(put(ball(0.05, LINEN, 10), 0, 0.15, -0.43));
      for (const s of [-1, 1]) g.add(put(rbox(0.06, 0.22, 0.016, 0.006, LINEN), s * 0.06, 0.02, -0.46, 0.2, 0, s * 0.25));
    }
  } else if (look.hair === 'twin') {
    // hai búi tóc buộc nơ đỏ
    for (const s of [-1, 1]) {
      g.add(put(ball(0.14, hairMat, 16), s * 0.27, 0.37, -0.04));
      g.add(put(squash(ball(0.05, RIBBON, 10), 1.2, 0.8, 0.8), s * 0.31, 0.27, 0.09));
      g.add(put(squash(ball(0.04, RIBBON, 10), 0.8, 1.3, 0.6), s * 0.36, 0.2, 0.1));
    }
    g.add(put(ball(0.034, light, 10), 0, 0.3, 0.33));
  } else {
    // búi cao cài hoa, tóc dài thả sau lưng
    g.add(put(ball(0.17, hairMat, 18), 0, 0.45, -0.12));
    g.add(put(cyl(0.11, 0.12, 0.05, RIBBON, 16), 0, 0.36, -0.1));
    for (const [x, y, z] of [[0.21, 0.37, 0.08], [0.27, 0.31, 0.02], [0.19, 0.3, 0.14]]) g.add(put(ball(0.05, PETAL, 10), x, y, z));
    g.add(put(ball(0.032, light, 10), 0.23, 0.33, 0.085));
    g.add(put(squash(capsule(0.13, 0.26, hairMat), 1.5, 1, 0.5), 0, -0.3, -0.34));
  }
  return g;
}

export function buildFigure(accent, id, outfit) {
  const look = outfit ? { ...LOOKS[id], ...outfit } : LOOKS[id] ?? {};
  const robeColor = look.robe ?? shade(accent, look.tone ?? 0);
  const robe = std(robeColor, 0.8);
  const border = look.trim ?? shade(robeColor, -0.42);
  const sash = std(border, 0.58);
  const hairMat = look.elder ? HAIR_WHITE : HAIR;
  const light = lit(C.idle, 0.2); // trang sức đổi màu theo trạng thái của agent

  const chair = buildStool(look.trim ?? shade(robeColor, -0.3));
  const actor = group(); // gốc nằm trên mặt sàn, ngay dưới nhân vật
  const body = group();
  body.position.y = FIGURE.seatY;
  actor.add(body);

  // Vai xuôi, eo gọn và cổ áo giao lĩnh, hai dải nẹp đè lên nhau.
  body.add(put(squash(cyl(0.213, 0.2, 0.406, robe, 24), 1, 1, 0.8), 0, 0.352, 0.02));
  body.add(put(squash(ball(0.19, robe, 18), 1.25, 0.48, 0.9), 0, 0.537, 0.02));
  body.add(put(squash(cyl(0.094, 0.138, 0.108, LINEN, 18), 1, 1, 0.85), 0, 0.587, 0.02));
  body.add(put(cyl(0.078, 0.08, 0.1, SKIN, 12), 0, 0.645, 0.02));
  for (const s of [-1, 1]) {
    const lapel = s > 0;
    const x = lapel ? -0.025 : -0.078, y = lapel ? 0.413 : 0.516, z = lapel ? 0.2 : 0.183;
    const len = lapel ? 0.477 : 0.247;
    for (const [width, dz, mat] of [[0.11, 0, sash], [0.082, 0.008, THREAD], [0.06, 0.015, LINEN]]) {
      body.add(put(rbox(width, len, 0.015, 0.006, mat), x, y, z + dz, -0.14, 0, -s * 0.61));
    }
  }
  body.add(put(squash(cyl(0.218, 0.239, 0.111, sash, 28), 1, 1, 0.851), 0, 0.188, 0.02));
  for (const [y, radius] of [[0.137, 0.241], [0.238, 0.222]]) {
    body.add(put(squash(torus(radius, 0.009, THREAD), 1, 0.85, 1), 0, y, 0.02, PI / 2));
  }
  body.add(put(rbox(0.083, 0.083, 0.035, 0.015, THREAD), 0, 0.19, 0.236, 0, 0, PI / 4));
  body.add(put(squash(ball(0.035, JADE, 10), 1, 1, 0.4), 0, 0.19, 0.263));

  const wide = !!look.girl || look.hat === 'official';
  const skirt = mesh(geo('hanfu-' + wide, () => skirtGeometry(wide)), brocade(robeColor, border, false, look.girl));
  skirt.morphTargetInfluences[0] = 1;
  body.add(skirt);
  // Giữ các khớp mà poseActor điều khiển để treo dây ngọc và hai dải lụa sau eo.
  const flap = (z, y, length) => {
    const up = put(group(), 0, y, z);
    const low = put(group(), 0, -length, 0);
    up.add(low);
    body.add(up);
    return { up, low };
  };
  const front = flap(0.212, 0.107, 0.265);
  const back = flap(-0.157, 0.09, 0.185);
  front.up.add(put(cyl(0.008, 0.008, 0.134, THREAD, 6), 0.107, -0.066, 0.018));
  front.up.add(put(torus(0.04, 0.012, THREAD), 0.107, -0.17, 0.026));
  front.up.add(put(cyl(0.031, 0.031, 0.019, light, 14), 0.107, -0.17, 0.028, PI / 2));
  front.up.add(put(cyl(0.01, 0.024, 0.083, RIBBON, 9), 0.107, -0.25, 0.043));
  for (const s of [-1, 1]) {
    back.low.add(put(rbox(0.073, 0.434, 0.021, 0.009, sash), 0.097 * s, -0.173, -0.068, 0.213, 0, s * 0.16));
    back.low.add(put(rbox(0.075, 0.024, 0.023, 0.009, THREAD), 0.132 * s, -0.359, -0.109, 0.213, 0, s * 0.16));
  }

  // hai chân: quần trắng, hài đen đế trắng
  const legs = [-1, 1].map((s) => {
    const hip = group();
    hip.position.set(s * 0.11, 0.06, 0.04);
    hip.add(put(capsule(0.085, 0.2, LINEN), 0, -0.17, 0));
    const knee = group();
    knee.position.y = -0.36;
    knee.add(put(capsule(0.075, 0.2, LINEN), 0, -0.17, 0));
    // Tách cổ chân cho động tác tâng cầu. Các nhân vật khác vẫn gộp hài vào cẳng chân.
    const foot = look.sport ? put(group(), 0, -0.36, 0) : null;
    if (foot) knee.add(foot);
    const joint = foot || knee;
    const offset = foot ? 0.36 : 0;
    joint.add(put(rbox(0.14, 0.1, 0.24, 0.045, BOOT), 0, offset - 0.38, 0.05));
    joint.add(put(rbox(0.146, 0.024, 0.246, 0.01, LINEN), 0, offset - 0.428, 0.05));
    if (foot) combine(foot);
    hip.add(knee);
    hip.rotation.x = -PI / 2;
    knee.rotation.x = PI / 2;
    body.add(hip);
    return { hip, knee, foot };
  });

  // Tay áo chuông, miệng tay lót màu sẫm, có lớp tay áo trong màu ngà.
  const damask = brocade(robeColor, border, true, look.girl);
  const cuffGeo = geo('hanfu-sleeve', () => surface(8, 24, (angle, v) => {
    const r = 0.093 + 0.063 * v + 0.008 * Math.cos(6 * angle) * v;
    return [r * Math.sin(angle), 0.034 - 0.425 * v, r * Math.cos(angle) * 1.16 - 0.041 * v];
  }));
  const sleeves = [];
  const arms = [-1, 1].map(s => {
    const a = put(group(), s * 0.226, 0.535, 0.02);
    const sleeve = group(
      mesh(cuffGeo, damask),
      put(ball(0.098, robe, 14), 0, 0.005, 0),
      put(squash(cyl(0.156, 0.154, 0.012, sash, 24), 1, 1, 1.16), 0, -0.384, -0.041),
      put(cyl(0.093, 0.08, 0.044, LINEN, 16), 0, -0.405, 0),
      put(squash(ball(0.057, SKIN, 12), 0.9, 1.12, 1), 0, -0.457, 0),
    );
    combine(sleeve);
    sleeve.rotation.z = s * 0.16;
    a.add(sleeve);
    a.rotation.x = -0.2;
    body.add(a);
    sleeves.push(sleeve);
    return a;
  });
  const fan = ['design-analyst','html-builder','asset-data'].includes(id) ? silkFan(sash) : null;
  if (fan) {
    fan.visible = false;
    body.add(fan);
  }
  // chén trà cầm ở tay phải, chỉ hiện sau khi ghé quầy nước
  const cup = group(put(cyl(0.056, 0.04, 0.075, PORCELAIN, 16), 0, 0, 0), put(cyl(0.057, 0.054, 0.014, GLAZE, 16), 0, 0.018, 0));
  put(cup, 0, -0.42, 0.09, 1.15, 0, 0);
  cup.visible = false;
  sleeves[1].add(cup);

  // Gương mặt trái xoan. Đầu nhỏ hơn vai và tay áo, giữ mắt đủ rõ từ góc nhìn toàn cảnh.
  const head = group();
  head.position.set(0, 1.01, 0.02);
  head.scale.set(0.805, 0.898, 0.824);
  body.add(head);
  const skull = group();
  skull.scale.set(1, 0.95, 0.97);
  head.add(skull);
  skull.add(ball(0.42, SKIN, 32));
  // tóc: chỏm phủ đỉnh đầu ngả ra sau cho lộ trán, và mảng tóc sau gáy
  skull.add(put(mesh(geo('hairTop', () => new THREE.SphereGeometry(0.447, 32, 12, 0, PI * 2, 0, PI * 0.42)), hairMat), 0, 0, 0, -0.3, 0, 0));
  skull.add(mesh(geo('hairBack', () => new THREE.SphereGeometry(0.441, 24, 10, PI, PI, PI * 0.28, PI * 0.44)), hairMat));
  for (const s of [-1, 1]) skull.add(put(squash(ball(0.07, SKIN, 12), 0.5, 1, 0.8), s * 0.41, -0.04, 0.02));
  // Tóc rẽ ngôi, lọn tóc mai ôm mặt và tóc dài thả lưng.
  for (const s of [-1, 1]) {
    head.add(put(squash(ball(0.17, hairMat, 16), 1.46, 0.58, 0.63), s * 0.195, 0.218, 0.274, 0, 0.48 * s, -s * 0.43));
    head.add(put(squash(ball(0.098, hairMat, 12), 0.65, look.girl ? 2.54 : 1.69, 0.95),
      s * 0.365, look.girl ? -0.033 : 0.061, 0.17, -0.17, 0, -s * 0.06));
    if (look.girl || look.band || look.elder) {
      head.add(put(squash(ball(0.16, hairMat, 14), 0.92, 2.62, 0.64), s * 0.114, -0.225, -0.317, 0.08, 0, s * 0.086));
    }
    if (look.girl) {
      head.add(put(ball(0.027, THREAD, 8), s * 0.433, -0.108, 0.053));
      head.add(put(squash(ball(0.024, JADE, 8), 1, 1.8, 1), s * 0.433, -0.158, 0.053));
    }
  }
  if (look.girl) head.add(put(squash(ball(0.02, RIBBON, 8), 0.8, 1.6, 0.5), 0, 0.114, 0.393));
  const eyes = [-1, 1].map(s => {
    const e = group(
      squash(ball(0.069, EYE, 14), 0.94, 1.06, 0.37),
      put(squash(ball(0.042, IRIS, 12), 1.04, 0.65, 0.2), 0, -0.03, 0.018),
      put(squash(ball(0.045, EYE, 10), 1.82, 0.32, 0.48), s * 0.01, 0.049, 0.005, 0, 0, s * 0.19),
      put(quiet(ball(0.021, SHINE, 8)), -0.018, 0.025, 0.029),
      put(quiet(ball(0.009, SHINE, 6)), 0.021, -0.032, 0.027),
    );
    combine(e);
    return put(e, s * 0.158, -0.042, 0.375, 0, s * 0.39, 0);
  });
  head.add(...eyes);
  for (const s of [-1, 1]) {
    head.add(put(squash(ball(0.061, BLUSH, 10), 1.1, 0.48, 0.21), s * 0.249, -0.143, 0.297, 0.37, s * 0.68, 0));
    const slope = look.hat === 'official' || look.band ? 0.23 : -0.11;
    head.add(put(squash(ball(0.054, hairMat, 12), 1.33, look.elder ? 0.39 : 0.23, 0.25),
      s * 0.166, 0.078, 0.37, 0, s * 0.43, s * slope));
  }

  const mouth = group(quiet(squash(ball(.03,LIPS,10),1.3,.5,.3)));
  head.add(put(mouth, 0, -.21, .352));
  if (look.elder) {
    // râu dài và ria bạc
    head.add(put(squash(cyl(0.09, 0.015, 0.3, HAIR_WHITE, 14), 1, 1, 0.55), 0, -0.44, 0.3, 0.12, 0, 0));
    for (const s of [-1, 1]) head.add(put(capsule(0.022, 0.1, HAIR_WHITE), s * 0.075, -0.2, 0.36, 0, 0, s * 1.1));
  }
  if (look.glasses) {
    for (const s of [-1, 1]) head.add(put(torus(0.092, 0.011, M.gold), s * 0.15, -0.03, 0.4, 0, s * 0.37, 0));
    head.add(put(rbox(0.09, 0.012, 0.012, 0.004, M.gold), 0, -0.02, 0.416));
  }
  const hat = buildHeadwear(look, hairMat, light, robeColor);
  head.add(hat);
  if (look.hair === 'loops') {
    for (const s of [-1, 1]) {
      head.add(put(squash(torus(0.112, 0.052, hairMat), 0.84, 1.56, 1), s * 0.19, 0.434, 0, 0, 0, -s * 0.49));
      head.add(put(ball(0.045, THREAD, 10), s * 0.355, 0.415, 0));
    }
  }
  if (look.crown) {
    for (const s of [-1, 1]) head.add(put(rbox(0.029, 0.28, 0.032, 0.011, THREAD), s * 0.117, 0.427, 0.215, 0, 0, s * 0.37));
  }
  if (look.hat === 'futou' && !look.glasses) {
    for (const s of [-1, 1]) head.add(put(squash(ball(0.097, CAP, 12), 2.27, 0.5, 0.48), s * 0.4, 0.31, -0.148, 0, 0, s * 0.43));
    head.add(put(squash(torus(0.402, 0.02, THREAD), 1, 1, 1), 0, 0.212, 0, PI / 2 - 0.15));
  }
  const ribbons = [];
  if (look.girl || look.band || look.hat === 'scholar') {
    for (const s of [-1, 1]) {
      const length = look.girl ? 0.91 : 0.727;
      const ribbon = put(group(), s * 0.172, 0.218, -0.372);
      const silk = look.band ? LINEN : look.girl ? RIBBON : sash;
      ribbon.add(put(rbox(0.092, length, 0.024, 0.011, silk), 0, -length / 2, 0));
      ribbon.add(put(rbox(0.094, 0.023, 0.026, 0.009, THREAD), 0, -length + 0.044, 0));
      combine(ribbon);
      head.add(ribbon);
      ribbons.push(ribbon);
    }
  }
  // Trâm phượng, tua ngọc và hoa lụa. Chi tiết riêng giúp nhận ra từng người khi đi khỏi phòng.
  if (look.girl) {
    const petals = std(id === 'block-fixer' ? 0xffead3 : id === 'asset-data' ? 0xf18c9c : 0xffc875);
    for (const side of [-1,1]) {
      const x = side * 0.365;
      if (side === 1 || look.hair === 'twin') {
        for (let j=0; j<5; j++) {
          const a=j*PI*0.4;
          head.add(put(squash(ball(0.052, petals,10),0.68,1,0.52),x+Math.sin(a)*0.052,0.235+Math.cos(a)*0.052,0.186,0,0,-a));
        }
        head.add(put(ball(0.035,M.gold,10),x,0.235,0.207));
        head.add(put(cyl(0.006,0.006,0.26,M.gold,6),side*0.418,0.075,0.145));
        head.add(put(squash(ball(0.025,M.jade,10),1,1.9,1),side*0.418,-0.075,0.145));
      }
    }
  }
  if (look.hat === 'official' || look.hat === 'scholar') {
    head.add(put(rbox(0.45,0.022,0.033,0.008,M.gold),0,0.433,look.hat === 'official'?0.218:0.198));
    if (id === 'backend-config') head.add(put(ball(0.064,M.jade,12),0,0.58,-0.04));
    if (look.hat === 'official') {
      head.add(put(ball(0.078,M.gold,14),0,0.68,-0.13));
      for (const s of [-1,1]) head.add(put(rbox(0.28,0.02,0.03,0.008,M.gold),s*0.53,0.427,-0.193));
    }
  }

  // vòng sáng quay trên đầu: chỉ hiện khi agent con đang thật sự chạy
  const spinner = put(torus(0.17, 0.018, lit(0xf5c542, 1.5)), 0, 0.98, 0, PI / 2, 0, 0);
  spinner.visible = false;
  spinner.castShadow = false;
  head.add(spinner);

  for (const joint of [chair, body, skull, head, hat, front.up, back.low, ...legs.map(leg => leg.knee)]) combine(joint);

  const reach = new THREE.Vector3();
  function updateCloth(a, t, wave, work) {
    const stand = a.stand, walk = a.moving ? stand : 0;
    const step = Math.sin(a.walkT) * walk;
    const sway = (Math.sin(t * 2.4 + a.phase) * 0.045 + step * 0.14) * wave;
    const morph = skirt.morphTargetInfluences;
    morph[0] = 1 - stand;
    morph[1] = Math.max(0, -step);
    morph[2] = Math.max(0, step);
    skirt.rotation.x = -body.rotation.x;
    back.low.rotation.z = sway;
    // Dải lụa vẫn buông sau vai khi nhân vật nghiêng đầu.
    for (let i = 0; i < ribbons.length; i++) {
      ribbons[i].rotation.x = 0.19 + walk * 0.23 - head.rotation.x + sway * 0.53;
      ribbons[i].rotation.z = (i ? 1 : -1) * 0.21 + sway;
    }
    for (let i = 0; i < sleeves.length; i++) {
      const side = i ? 1 : -1;
      const arm = arms[i], sleeve = sleeves[i];
      if (work) {
        // Từ hệ trục của bàn về vai. Xoay ống tay theo đường nối vai với
        // điểm nắm, bù cả độ cúi người để đầu bút luôn tiếp xúc mặt giấy.
        reach.copy(i ? work.right : work.left);
        reach.z -= FIGURE.seatZ;
        reach.sub(body.position).applyAxisAngle(X_AXIS, -body.rotation.x).sub(arm.position);
        const length = reach.length();
        arm.rotation.set(Math.atan2(-reach.z,-reach.y),0,Math.asin(reach.x/length));
        sleeve.rotation.set(0,0,0);
        sleeve.scale.set(1,length/.457,.61);
      } else {
        sleeve.rotation.set(0,0,side * (.16 + walk * .12));
        sleeve.scale.set(1,1,.62 + .38 * stand);
      }
    }
    if (fan?.visible) {
      fan.position.set(0,-.457,0).applyQuaternion(sleeves[0].quaternion)
        .applyQuaternion(arms[0].quaternion).add(arms[0].position);
      fan.rotation.set(.24 + Math.sin(t * 4.5 + a.phase) * .32 * wave, .27, .27 + sway);
    }
  }

  return { chair, actor, body, head, eyes, mouth, fan, lightMat: light, spinner, arms, legs, cup, skirt: { front, back, panel: skirt }, updateCloth };
}
