// Tranh lụa liền khổ. Cắt cánh bình phong bằng UV sau khi vẽ đủ cả cảnh.
import * as THREE from 'three';

const silk = '#ffefd0', ink = '#1f2829', gold = '#f1bc60', pearl = '#fff9e7';
// Trời, sương, núi xa, đá gần, mặt nước, ánh mặt trời/trăng.
const scenes = {
  'orchestrator':      ['#dc9a50', '#fff0c7', '#ab5036', '#4c2227', '#cb7740', '#c82319'],
  'design-analyst':    ['#e9bea7', '#fff0da', '#b4777d', '#6f4350', '#c4a089', '#da5e48'],
  'html-builder':      ['#a1c3b5', '#fff3d9', '#48837d', '#0d4449', '#64a396', '#e76850'],
  'html-reviewer':     ['#443868', '#f4dcc9', '#776595', '#2a294f', '#806885', pearl],
  'basecode-surveyor': ['#c7c9b9', '#fff3d6', '#598086', '#142f3a', '#559893', '#b63921'],
  'backend-config':    ['#071432', '#528ba5', '#194362', '#09152f', '#163f6a', '#ffdf8b'],
  'asset-data':        ['#cdcfa0', '#fff4d3', '#638252', '#173e35', '#91ad76', '#df5c33'],
  'block-coder':       ['#89adb0', '#ffebbb', '#2a7482', '#132f44', '#388a98', '#dc4f2b'],
  'block-fixer':       ['#b5c4ca', '#fff5e4', '#7891a4', '#31445a', '#b4c7ce', '#d84838'],
  'block-tester':      ['#bd613e', '#ffe9a5', '#9e5741', '#382537', '#d77e4c', '#ffd66d'],
};

export function inkPainting(id, aspect = 1) {
  const cv = document.createElement('canvas');
  const H = 720, W = H * aspect;
  cv.width = Math.round(Math.min(1536, W * 1.5));
  cv.height = Math.round(cv.width / aspect);
  const c = cv.getContext('2d', { alpha: false });
  c.scale(cv.width / W, cv.height / H);
  c.lineJoin = c.lineCap = 'round';
  const [sky, fog, far, near, lake, light] = scenes[id] || scenes.orchestrator;
  const red = id === 'orchestrator', night = id === 'backend-config', snow = id === 'block-fixer';
  const dusk = id === 'block-tester', vine = id === 'html-reviewer', lotus = id === 'html-builder';
  const cliff = id === 'basecode-surveyor', temple = id === 'block-coder';
  const garden = lotus || vine || snow || id === 'design-analyst' || id === 'asset-data';
  const size = Math.min(1, W / 770), horizon = 539;
  const tau = Math.PI * 2;
  let seed = Object.keys(scenes).indexOf(id) + 27;
  const rand = (a = 0, b = 1) => a + (b - a) * ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = colors => colors[Math.floor(rand(0, colors.length))];
  function local(x, y, scale, angle, paint) {
    c.save();
    c.translate(x, y); c.rotate(angle); c.scale(scale, scale);
    paint();
    c.restore();
  }
  function fade(x, y, u, v, ...colors) {
    const g = c.createLinearGradient(x, y, u, v);
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
    return g;
  }
  function path(d, color, width = 0) {
    const p = new Path2D(d);
    if (width) {
      c.strokeStyle = color; c.lineWidth = width; c.stroke(p);
    } else {
      c.fillStyle = color; c.fill(p);
    }
  }
  function dab(x, y, a, b, color, angle = 0) {
    c.fillStyle = color;
    c.beginPath(); c.ellipse(x, y, a, b, angle, 0, tau); c.fill();
  }
  function wash(x, y, w, h, color, alpha) {
    c.save(); c.translate(x, y); c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, color + '00');
    c.globalAlpha *= alpha; c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  // Nét từ gốc đậm đến đầu nhọn, dùng cho lá trúc, lông cánh và cành nhỏ.
  function brush(x, y, u, v, w, bend, color) {
    const dx = u - x, dy = v - y, len = Math.hypot(dx, dy) || 1;
    const mx = x + dx * .43 - dy * bend / len, my = y + dy * .43 + dx * bend / len;
    const wx = -dy * w / len, wy = dx * w / len;
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(mx + wx, my + wy, u, v);
    c.quadraticCurveTo(mx - wx, my - wy, x, y);
    c.fillStyle = color; c.fill();
  }

  // Nếp đá liên tiếp, sườn lệch, phía khuất có vệt mực chảy dần vào sương.
  function ridge(points, bottom, color, opacity, detail, gilded = false) {
    // Nền mờ hơn ở các tranh lấy hoa lá làm chủ thể.
    if (garden) opacity *= snow ? .66 : .48;
    const edge = [];
    function split(x, y, u, v, depth) {
      if (!depth) { edge.push([x, y]); return; }
      const a = (x + u) / 2, b = (y + v) / 2 + rand(-.18, .18) * (u - x + Math.abs(y - v) * .83);
      split(x, y, a, b, depth - 1); split(a, b, u, v, depth - 1);
    }
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [u, v] = points[i];
      split(x * W, y, u * W, v, 5);
    }
    edge.push([points.at(-1)[0] * W, points.at(-1)[1]]);
    const top = Math.min(...points.map(p => p[1]));
    c.save();
    c.beginPath();
    for (const [x, y] of edge) c.lineTo(x, y);
    c.lineTo(edge.at(-1)[0], bottom); c.lineTo(edge[0][0], bottom); c.closePath();
    c.globalAlpha = opacity;
    c.fillStyle = fade(0, top, 0, bottom, color, color + 'f7', color + 'cc', color + '03');
    c.fill(); c.clip();
    for (let i = 1; i < edge.length; i++) {
      const [x, y] = edge[i], [u, v] = edge[i - 1];
      const length = (bottom - y) * rand(.21, .86);
      const shade = y > v ? near : color;
      const flow = Math.sin(i * .09) * .13 - .11;
      c.globalAlpha = opacity * rand(.13, .48);
      brush(x, y - 4, x + length * flow, y + length, rand(2, detail * 7), rand(-15, 18), shade);
      if (i % 7 === 0) wash(x, y + 35, rand(15, 72), Math.abs(length) + 1, shade, .96);
      if (i % 3 === 0) brush(u, v, u + length * flow, v + length * .63, rand(1, 6), 9, silk + '56');
      if (detail > 1 && i % 4 === 0) {
        const a = rand(.08,.63);
        for (let j = 0; j < detail; j++) {
          const k = a + rand(-.1, .1), r = rand(.65, detail * .61);
          dab(x + k * length * flow + rand(-8,8), y + length * k, r * 1.6, r, near);
        }
      }
    }
    c.globalAlpha = opacity;
    c.fillStyle = fade(0, top, 0, bottom, fog + '00', fog + '00', fog + '18', fog + 'b9');
    c.fillRect(0, top, W, bottom - top);
    c.restore();
    c.save();
    for (let i = 1; i < edge.length; i++) {
      const [x, y] = edge[i], [u, v] = edge[i - 1];
      c.globalAlpha = opacity * rand(.24, .96);
      if (gilded || snow) {
        const line = rand(1, snow ? 6 : 4);
        if (y < bottom - 44) brush(u - 3, v, x + 4, y, line, 0, snow ? pearl : gold);
      }
      if (detail > 1 && y < bottom - 15 && rand() < .52) {
        const r = rand(.4, detail);
        for (let j = 0; j < 4; j++) dab(x + rand(-r, r), y - rand(0, r * 1.6), r * rand(.22, .9), r * .55, near);
      }
    }
    c.restore();
  }
  function skyAndLake() {
    c.fillStyle = fade(0, 0, 0, H, sky, fog, fog, lake); c.fillRect(0, 0, W, H);
    const [u, v, r] = red ? [.70, 198, 122] : night ? [.34, 169, 66] : dusk ? [.25, 246, 109] :
      vine ? [.69, 220, 104] : cliff ? [.65, 155, 56] : temple ? [.32, 230, 77] :
      snow ? [.27, 247, 66] : [.72, 198, 57];
    const x = u * W, radius = r * size;
    if (night) {
      for (let i = 0; i < 95; i++) {
        const t = rand(), px = W * t, py = 253 - t * 281 + rand(-32, 32);
        wash(px, py, 39, 52, pick(['#7c89fc', '#76f6ed', pearl]), rand(.03, .11));
        dab(px + rand(-28, 28), py, 1, 1, pearl);
      }
      for (let i = 0; i < 650; i++) {
        const px = rand(0, W), py = rand(0, 390);
        dab(px, py, 1.1, 1.1, pick([silk, pearl + '80', gold]));
        if (i % 28 === 0) {
          wash(px, py, 21, 21, gold, .38);
          brush(px - 7, py, px + 7, py, 1.7, 0, silk);
          brush(px, py - 10, px, py + 10, 2.1, 0, pearl);
        }
      }
    }
    wash(x, v, radius * 2.4, radius * 2.4, night ? '#9de9fa' : pearl, .88);
    const glow = dusk || night ? '#fff9ce' : vine ? '#ffe5bb' : fog;
    dab(x, v, radius, radius, fade(x, v - radius, x, v + radius, light, light, glow));
    for (let i = 0; i < 65; i++) {
      const y = rand(v + radius * (night || vine ? .86 : .17), 440);
      wash(rand(0, W), y, rand(55, 290), rand(2, 14), night ? '#81c6d9' : pearl, rand(.12, .5));
    }
    for (let i = 0; i < 2; i++) {
      const mountains = Array.from({length: 18}, (_, k) => [k / 17, rand(236, 358) + i * 69 + (lotus ? 52 : 0)]);
      ridge(mountains, horizon - 40 + i * 22, far, .28 + i * .19, 1);
    }
    for (let i = 0; i < 340; i++) {
      const y = rand(horizon - 18, H), len = rand(3, 145);
      const px = i < 90 ? x + rand(-radius, radius) : rand(-55, W);
      brush(px, y, px + len, y, rand(.4, 3), 1, i < 90 ? gold + 'ad' : pick([pearl + 'ab', far + '4d']));
    }
    if (cliff) {
      ridge([[.46,516],[.69,349],[.77,365],[.83,159],[.92,131],[1,208]], 566, near, .83, 5);
      ridge([[0,212],[.09,126],[.14,147],[.22,44],[.3,70],[.32,143],[.41,168],[.52,483],[.66,522]], 565, near, .9, 6);
      const bx = W * .347;
      for (let i = 0; i < 115; i++) {
        const xx = bx + rand(-.034, .033) * W, y = rand(190, 212);
        const end = xx + rand(-28, 8);
        path(`M${xx},${y} q-16,25 -10,97 T${end},${rand(468, 558)}`, pick([pearl + 'aa', '#a2cecf65']), rand(.6, 4));
        wash(end, rand(499, 547), rand(36, 130), rand(9, 50), pearl, .13);
      }
    } else {
      const shift = garden ? 106 : dusk ? 72 : 0;
      ridge([[0,260+shift],[.12,188+shift],[.2,278+shift],[.24,266+shift],[.34,405],[.48,456],[.65,552]], 558, far, .86, 4, red || night);
      ridge([[.28,547],[.52,443],[.6,368+shift],[.68,389+shift],[.81,262+shift],[.86,292+shift],[.96,177+shift],[1,215+shift]], 558, far, .89, 4, red || night);
    }
    for (let i = 0; i < 32; i++) wash(rand(0, W), rand(428, 526), rand(80, 380), rand(7, 34), fog, rand(.21, .72));
    if (garden) return;
    ridge([[0,354],[.08,397],[.14,492],[.22,512],[.32,542],[.46,565]], 568, near, .96, 6, red);
    ridge([[.53,570],[.68,540],[.78,492],[.89,469],[1,367]], 577, near, .98, 5, red);
  }

  function pine(x, y, scale) {
    local(x, y, scale, rand(-.18, .18), () => {
      path('M-10 3Q17 -58 -4 -93L12 -128L8 -162L17 -128L6 -95Q25 -61 8 3Z', ink);
      for (let i = 0; i < 15; i++) {
        const u = rand(-28, 31), v = rand(-5, 4);
        dab(u, v, rand(8, 18), rand(4, 9), pick([ink, near]));
        brush(u - 6, v - 7, u + 12, v - 9, 2.3, 1, red ? gold : '#87916c');
      }
      for (let j = 0; j < 7; j++) {
        const s = j % 2 ? -1 : 1, a = j * -17 - 58, b = s * (82 - j * 9);
        path(`M6 ${a} q${b * .6} 5 ${b} -31`, ink, 5 - j * .55);
        for (let k = 0; k < 7; k++) {
          const u = b + rand(-21, 21), v = a - 35 + rand(-9, 5);
          dab(u, v, rand(12, 23), rand(5, 10), pick([near, ink, '#304338']));
          for (let m = 0; m < 11; m++) brush(u, v, u + rand(-23, 23), v - rand(4, 17), 3, 1, near);
          dab(u, v - 10, 8, 2, snow ? pearl : (red ? gold : '#90966780'));
        }
      }
    });
  }
  function stoneBridge() {
    // Phản chiếu vòm cầu, ngắt nét theo gợn nước.
    local(.64 * W, 571, 1, 0, () => {
      c.scale(W / 1250, size);
      const arch = 'M-152 0Q0 -150 152 0H97Q0 -122 -97 0Z';
      c.save();
      c.scale(1,-.72); c.globalAlpha = .28;
      path(arch, near); c.restore();
      path(arch, '#20454c');
      for (let i = -11; i <= 11; i++) {
        const t = i / 11, x = t * 150, y = -75 * (1 - t * t);
        path(`M${x} ${y}v-12`, '#54241e', 3.5);
        dab(x, y - 14, 2.6, 2.6, gold);
      }
      path('M-152 -13Q0 -163 152 -13', '#b53024', 4);
      path('M-152 0Q0 -150 152 0M-97 0Q0 -122 97 0', gold, 2);
      for (let j = 0; j < 48; j++) {
        const u = rand(-180, 94), v = rand(1, 58);
        brush(u, v, u + rand(10,100), v, 2, 0, silk + 'ae');
      }
      for (const side of [-1, 1]) for (let j = 0; j < 39; j++) {
        const u = rand(121, 216) * side, v = rand(-23, 5);
        dab(u, v, rand(9, 29), rand(4, 13), pick([near, '#285849', ink]));
        dab(u, v - 8, rand(6, 14), 1.2, '#a5a065');
      }
    });
  }
  function pagoda(x, y, scale) {
    local(x, y, scale, 0, () => {
      path('M-72 -9L79 -9L142 44L33 42L-94 58Z', near);
      for (let i = 0; i < 32; i++) {
        const px = rand(-90, 117), py = rand(10, 56);
        dab(px, py, rand(9, 30), rand(4, 12), pick([near, ink, '#395454']));
        brush(px - 14, py - 4, px + 10, py - 8, 2, -2, '#b3a667');
      }
      path('M0 -225L0 -305', ink, 4);
      for (let j = 0; j < 7; j++) dab(0, -290 + j * 8, j + 2, 3, gold);
      for (let floor = 0; floor < 4; floor++) {
        local(0, -floor * 59, 1 - floor * .094, 0, () => {
          c.fillStyle = '#7a3020'; c.fillRect(-56, -70, 112, 70);
          for (let j = -5; j <= 5; j++) {
            c.fillStyle = fade(0, -47, 0, -8, '#cb5321', '#fff5a5');
            c.fillRect(j * 10 - 3, -47, 6, 38);
          }
          for (const v of [-50, -35, -10, -3]) path(`M-65 ${v}h130`, ink, 4);
          const roof = 'M-112 -75Q-87 -49 -30 -91L0 -114L30 -91Q87 -49 112 -75Q98 -35 0 -51Q-98 -35 -112 -75Z';
          path(roof, fade(0, -110, 0, -46, '#206368', ink)); path(roof, gold, 2);
          for (let j = -9; j <= 9; j++) {
            const q = Math.abs(j);
            path(`M${j * 4} ${-107 + q * 4} Q${j * 7} -60 ${j * 10} -52`, '#81a48e99', 1.8);
          }
          for (const side of [1, -1]) {
            dab(side * 85, -43, 7, 11, '#e24924'); dab(side * 85, -41, 3, 7, gold);
            path(`M${side * 85} -33v11`, gold, 1.8);
          }
        });
      }
    });
  }

  function crane(x, y, scale, angle) {
    local(x, y, scale, angle, () => {
      const feather = fade(0, -22, 0, 15, pearl, '#dac9a6');
      path('M-51 -2Q-103 -13 -173 -3 M-48 3Q-113 4 -162 11', ink, 3.2);
      for (const s of [-1, 1]) {
        c.save(); c.scale(1, s);
        if (s < 0) c.rotate(.23);
        for (let j = 0; j < 11; j++) {
          const t = j / 10;
          const u = -132 + t * 130, v = -112 + Math.sin(t * Math.PI) * -25 + t ** 3 * 45;
          brush(-23 + 52 * t, -3 - 50 * t, u, v, 23, 23, ink);
          brush(-23 + 52 * t, -3 - 50 * t, u, v, 1.3, 23, '#ad9362');
        }
        const wing = 'M-45 -5Q-23 -36 -66 -69Q-1 -119 23 -85Q43 -60 21 -4L12 9Z';
        path(wing, fade(-55, -63, 19, -35, '#af9c7f', pearl)); path(wing, ink, 1.4);
        for (let j = 0; j < 10; j++) brush(21, -11, -54 + j * 7, -68 - 17 * Math.sin(j * .28), 9, 12, pearl);
        c.restore();
      }
      const body = 'M-94 -3Q-27 -22 27 -14C67 -9 92 -36 132 -22L127 -15C86 -25 57 10 12 15Q-38 19 -94 -3Z';
      path(body, feather); path(body, '#6d533075', 1.1);
      path('M21 -4C67 8 93 -33 130 -16L133 -24C100 -31 64 -3 21 -4Z', ink);
      dab(130, -20, 14, 9, ink); dab(132, -26, 10, 4, '#b7201d');
      dab(136, -20, 1.8, 1.8, pearl);
      path('M141 -23L196 -19L141 -16Z', '#98521e');
    });
  }
  function birds(x, y, scale, count) {
    for (let i = 0; i < count; i++) {
      local(x + i * 43 * scale, y + Math.abs(i - count / 3) * 14 * scale + rand(-12, 12),
        scale * rand(.36, .93), rand(-.25, .25), () => {
          path('M0 4Q-7 -12 -35 -18Q-11 -17 0 -4Q10 -21 33 -21Q12 -14 0 4Z', ink);
          dab(0, .5, 6.8, 3, ink);
        });
    }
  }

  function blossom(x, y, scale) {
    local(x, y, scale, rand(0, tau), () => {
      const pink = snow ? pick(['#990e22', '#e72b20', '#bf1918']) : pick(['#f995a0', '#e85279', '#fff0df']);
      for (let i = 0; i < 5; i++) {
        c.rotate(tau / 5);
        const petal = 'M0 3Q-21 -8 -11 -22Q-6 -29 0 -23Q7 -29 12 -21Q20 -11 0 3Z';
        path(petal, fade(0, -25, 0, 1, pink, pink, snow ? '#6a151d' : '#b21846'));
        path(petal, snow ? '#6d111b' : '#a63353', .8);
        for (let j = -1; j <= 1; j++) brush(0, 0, j * 7, -21, .9, 1, silk + '75');
      }
      dab(0, 0, 5, 5, '#702031');
      for (let i = 0; i < 13; i++) {
        c.rotate(tau / 13);
        const a = rand(5, 12);
        path(`M0 0L0 ${-a}`, gold, .9);
        dab(0, -a, 1.5, 1.5, pearl);
      }
    });
  }

  // Trục cành theo toạ độ khổ tranh, cánh hoa luôn giữ tỉ lệ tự nhiên.
  function branches() {
    c.save();
    if (snow) { c.translate(W, 0); c.scale(-1, 1); }
    const buds = [];
    function bough(x, y, u, v, width, forks, high = false) {
      const dx = u - x, dy = v - y, len = Math.hypot(dx, dy);
      let a = x, b = y;
      const n = forks > 0 ? 8 : 4;
      for (let i = 1; i <= n; i++) {
        const t = i / n, r = width * size * (1.3 - t), offset = rand(-.047, .047);
        const m = x + dx * t - dy * offset, k = y + dy * t + dx * offset;
        const bend = rand(-.16,.16);
        const stroke = `M${a} ${b}Q${(m+a)/2 - (k-b)*bend} ${(b+k)/2 + (m-a)*bend} ${m} ${k}`;
        path(stroke, '#382320', r);
        if (r > 4) {
          brush(a, b, m, k, .64 * r, 3, '#96613aab');
          if (snow) {
            c.save(); c.translate(0, -r * .4);
            path(stroke, pearl, r * .28);
            c.restore();
          }
          for (let j = 0; j < 5; j++) dab(m + rand(-r, r) * .4, k + rand(-r, r) * .4, rand(.5, 3), rand(1, 4), ink);
        }
        if (high && i === 2) bough(m, k, .15 * W, 29, 14, 1);
        if (forks && i % 2 === 0) {
          const angle = Math.atan2(dy, dx) + (i % 4 ? -1 : 1) * rand(.49, 1.4);
          const length = len * rand(.2, .41);
          bough(m, k, m + Math.cos(angle) * length, k + Math.sin(angle) * length, width * .33, forks - 1);
        }
        if (forks < 2 && rand() < (snow ? .65 : .91)) {
          if (!snow) brush(m, k, m + rand(-67, 67) * size, k + rand(26, 73) * size, 16 * size, 18, pick(['#486143', '#828349', '#495439']));
          buds.push([m, k, rand(.26, .94) * size]);
        }
        a = m; b = k;
      }
    }
    bough(-.06 * W, 422, .49 * W, 93, 39, 2, true);
    bough(1.09 * W, 693, .70 * W, 404, 25, 2);
    for (const [x, y, s] of buds) blossom(x, y, s);
    for (let j = 0; j < 50; j++) dab(rand(0, W), rand(105, H), rand(3, 10) * size, 3 * size, snow ? '#b3141b' : '#df6c79', rand(0, tau));
    c.restore();
  }

  function wisteria() {
    for (const side of [-1, 1]) {
      c.save();
      if (side === -1) { c.translate(W, 0); c.scale(-1, 1); }
      const span = W * (side > 0 ? .57 : .22);
      path(`M-18 119Q${span * .34} 10 ${span} -13`, ink, 18 * size);
      const count = side > 0 ? 14 : 6;
      for (let j = 0; j < count; j++) {
        const t = (j + rand(.05, .93)) / count, x = span * t, y = 91 * (1 - t) - 18;
        const len = (1 - t * .39) * rand(157, 355);
        const dx = 26 * size;
        path(`M${x} ${y - 10}q${dx * 2} ${len * .5} 0 ${len}`, '#434433', 2);
        for (let i = 0; i < 6; i++) {
          const a = x + rand(-84, 84) * size, b = y + rand(-68, 88) * size;
          brush(x, y, a, b, 21 * size, 16, pick(['#263d43', '#426857', '#778547']));
          brush(x, y, a, b, 1, 16, gold);
        }
        for (let i = 0; i < 40; i++) {
          const k = i / 40, s = (1 - .75 * k) * size, u = x + dx * 4 * k * (1 - k), v = y + len * k;
          const a = u + (i % 2 ? -1 : 1) * rand(8, 29) * s;
          const purple = pick(['#674299', '#a77ad6', '#472985', '#c498e1']);
          dab(a, v, 13 * s, 22 * s, fade(a, v - 20 * s, a, v + 14 * s, '#f6dbff', purple, '#613399'), (i % 2 ? .7 : -.7) + rand(-.5,.5));
          dab(a, v + 8 * s, 8 * s, 9 * s, '#e0c7ffbb');
        }
      }
      c.restore();
    }
  }

  function bamboo() {
    for (const [start, lean, width] of [[.21, -.2, 16], [.82,.22,17], [.07,.36,26], [.83,-.23,21], [-.1,.23,29], [1.02,-.16,33]]) {
      c.save();
      c.globalAlpha = width < 20 ? .43 : .97;
      const w = width * size;
      for (let i = 0; i < 7; i++) {
        const t = i / 7, x = W * (start + lean * t), y = H * (1 - t), dx = W * lean / 7;
        local(x, y, 1, Math.atan2(dx, H / 7), () => {
          const h = Math.hypot(dx, H / 7);
          c.fillStyle = fade(0, 0, w, 0, near, '#608948', '#2d6340', near);
          c.fillRect(0, -h, w * (1 - .4 * t), h - 2);
          dab(w * .4, 0, w * .61, 4, near); dab(w * .4, 2, w * .41, 1, silk);
        });
        if (i < 2 || rand() > .71) continue;
        const side = i % 2 ? 1 : -1, u = x + side * rand(103, 220) * size, v = y - rand(35, 133);
        path(`M${x} ${y}Q${x + (u-x)*.4} ${v - 25} ${u} ${v}`, near, 3);
        for (let j = 0; j < 11; j++) {
          const k = j / 10, a = x + (u - x) * k, b = v + (y - v) * (1 - k) ** 2 - 50 * k * (1-k);
          const end = a + side * rand(37, 159) * size, f = b + rand(-88, 158) * size;
          const bend = rand(-45, 19);
          brush(a, b, end, f, rand(13, 29) * size, bend, pick([near, '#234432', '#49712b', '#1c4c36']));
          brush(a, b, end, f, 1.4, bend, gold + '80');
        }
      }
      c.restore();
    }
  }

  function lotuses() {
    const flowers = [[.09,296,.91,-.3,0],[.23,428,1.16,.15,1],[.82,387,.8,-.24,1],[.96,230,.68,.26,0]];
    for (const [px, y,, angle] of flowers) path(`M${W*px} ${y}q${-220 * angle} 187 0 497`, '#2a5742', 8 * size);
    for (const [px, y, s] of [[.06,544,1.2],[.32,621,1.1],[.85,490,1.5],[.65,715,1.9],[.11,743,1.6],[1,660,1]]) {
      local(px * W, y, size * s, rand(-.34,.34), () => {
        c.scale(1, .55);
        const a = rand(0, tau);
        const leaf = new Path2D();
        leaf.moveTo(0, 0);
        const veins = [];
        for (let i = 0; i <= 94; i++) {
          const u = a + i * .063, r = rand(129, 136) + Math.sin(u * 7) * 7 + Math.sin(u * 4) * 12;
          const x = Math.cos(u) * r, v = Math.sin(u) * r;
          leaf.lineTo(x, v);
          if (i % 4 === 0) veins.push([x, v]);
        }
        const base = c.createRadialGradient(0, 0, 2, 0, 0, 138);
        base.addColorStop(0, '#a4af5a'); base.addColorStop(.52, '#316954'); base.addColorStop(1, '#0f4743');
        c.fillStyle = base; c.fill(leaf);
        for (const [x, v] of veins) {
          brush(0, 0, x, v, 26, 2, pick(['#3a866666', '#16474680', '#2b77705a']));
          brush(0, 0, x, v, 1.85, 2, '#c1c774bc');
        }
        for (let j = 0; j < 5; j++) {
          const x = rand(-92, 92), v = rand(-70, 70);
          dab(x, v, 6, 6, '#14353564'); dab(x, v - 3, 4, 5, pearl + 'ca');
        }
      });
    }
    for (const [px, y, scale, angle, open] of flowers) {
      const x = W * px;
      local(x, y, size * scale, angle, () => {
        for (let i = 0; i < (open ? 17 : 6); i++) {
          const t = i / 16;
          local(0, 0, 1 - .25 * t + rand(-.09, .09), (i % 2 ? -1 : 1) * (open ? t * 1.62 : t * .55), () => {
            const p = 'M0 3C-65 -34 -42 -111 0 -150C14 -110 89 -47 0 3Z';
            path(p, fade(0, -150, 0, 0, '#ad174a', '#ed7095', '#ffc5c8', pearl));
            path(p, '#a52f4b', 1.3);
            for (let j = -3; j <= 3; j++) brush(0, -143, 0, -7, 1.5, j * 18, '#b723416b');
          });
          if (i === 10) for (let j = 0; j < 48; j++) dab(rand(-37,37), rand(-62,-42), 3, 6, pick([silk, gold, '#ce7e19']));
        }
      });
    }
  }

  function finish() {
    if (snow) for (let j = 0; j < 550; j++) dab(rand(0, W), rand(0, H), rand(1, 4), 2, pearl);
    // Triện hoa văn nhỏ, không dùng ký tự hay font hệ thống.
    // Đặt triện lọt cả trong các khung tròn và bát giác.
    const [x, y] = vine ? [.677, 74] : snow ? [.275, 110] : night ? [.803, 125] :
      dusk ? [.867, 171] : id === 'design-analyst' ? [.777, 91] : [.911, 79];
    local(W * x, y, size, -.05, () => {
      c.fillStyle = '#ac2415'; c.fillRect(-19, -26, 38, 52);
      path('M-16 -23H16V23H-16ZM-4 -23V-12H11V-18H3V-23M-16 -6H6V6H-6V0H0M16 0H11V17H5V12H-10V-15H-16M-4 23V17', silk, 2.5);
    });
    // Vân dệt, sợi tơ ngắn và bụi vàng. Tạo một mảnh nhỏ rồi lặp để tránh đọc ngược toàn bộ canvas.
    const tile = document.createElement('canvas');
    tile.width = tile.height = 192;
    const g = tile.getContext('2d'), grain = g.createImageData(192, 192);
    for (let i = 0; i < grain.data.length; i += 4) {
      const bright = rand() > .48;
      grain.data[i] = bright ? 255 : 69;
      grain.data[i + 1] = bright ? 239 : 40;
      grain.data[i + 2] = bright ? 196 : 23;
      grain.data[i + 3] = rand(0, 29) + (i % 16 === 0 ? 7 : 0);
    }
    g.putImageData(grain, 0, 0);
    c.fillStyle = c.createPattern(tile, 'repeat'); c.fillRect(0, 0, W, H);
    for (let i = 0; i < W; i++) {
      const x = rand(0, W), y = rand(0, H);
      if (i % 7) brush(x, y, x + rand(-6, 6), y + rand(-11, 11), 1, 1, '#6733112d');
      else dab(x, y, rand(.4, 3), rand(.5, 2), gold + 'bc', rand(0, tau));
    }
  }

  skyAndLake();
  if (red || temple || night || cliff || dusk) {
    for (let i = 0; i < 10; i++) {
      const k = rand(.01, .22);
      pine((i % 2 ? k : 1 - k) * W, 452 + k * 347, rand(.21, .52) * size);
    }
    ridge([[0,525],[.12,572],[.24,671],[.4,743]], 825, near, 1, 6, red || night);
    ridge([[.64,751],[.78,662],[.9,600],[1,561]], 825, near, 1, 6, red || night);
    pine(.034 * W, 608, size * 1.83);
    pine(.955 * W, 657, size * 1.23);
  }
  if (red) {
    crane(.274 * W, 207, size * .95, -.27);
    crane(.42 * W, 303, size * .5, -.16);
    birds(.60 * W, 282, size * .58, 6);
  } else if (temple) {
    stoneBridge();
    pagoda(.792 * W, 512, 1.12 * size);
    birds(.21 * W, 189, size, 5);
  } else if (night || cliff) {
    pagoda(.795 * W, 507, .53 * size);
    if (cliff) birds(.49 * W, 180, .65 * size, 5);
  } else if (dusk) {
    birds(.13 * W, 154, size * 1.29, 7);
    birds(.64 * W, 110, size, 6);
    crane(.726 * W, 264, size * .86, -.12);
    crane(.56 * W, 340, size * .48, -.29);
  } else if (lotus) lotuses();
  else if (vine) wisteria();
  else if (id === 'asset-data') bamboo();
  else branches();
  finish();
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
