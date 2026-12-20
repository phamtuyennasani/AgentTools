// Bảo vật của mười cung. Tọa độ của từng món tính từ mặt kỷ, mặt chính quay về +Z.
import * as THREE from 'three';
import { group, mesh, std } from './office-parts.js';

const PI = Math.PI, TAU = PI * 2, sides = [-1, 1];
const EBONY = 0x39191b, ROSE = 0x743021, WOOD = 0xad5732, RED = 0xc32a21;
const GOLD = 0xffc153, LIGHT = 0xffe392, BRASS = 0xc47d30, BRONZE = 0x865024;
const JADE = 0x139783, DEEP = 0x104c4a, BLUE = 0x225895, PAPER = 0xffedc0;
const STEEL = 0x91a9b6, IRON = 0x304151;
const painted = std(0xffffff, 0.47, { vertexColors: true });
const metal = std(0xffffff, 0.32, { vertexColors: true, metalness: 0.52 });
const metals = new Set([GOLD, LIGHT, BRASS, BRONZE, STEEL, IRON]);
const cube = new THREE.BoxGeometry();
const bead = new THREE.SphereGeometry(1, 12, 8);
const pole = new THREE.CylinderGeometry(1, 1, 1, 12);
const up = new THREE.Vector3(0, 1, 0);

// Những món này đứng yên. Ghép cả kỷ và đồ bày thành hai lưới có màu đỉnh,
// để một chốt đồng hay một chiếc răng của bánh xe không thêm lượt vẽ.
function workshop() {
  const batches = new Map();
  const model = new THREE.Object3D(), normal = new THREE.Matrix3();
  const p = new THREE.Vector3(), rgb = new THREE.Color();
  let frame = new THREE.Matrix4();
  function local(x, y, z, rx, ry, rz, draw) {
    const parent = frame;
    frame = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    frame.setPosition(x, y, z).premultiply(parent);
    draw();
    frame = parent;
  }
  function place(geo, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const mat = metals.has(color) ? metal : painted;
    if (!batches.has(mat)) batches.set(mat, { pos: [], norm: [], colors: [], index: [] });
    const { pos, norm, colors, index } = batches.get(mat);
    model.position.set(x, y, z);
    model.scale.set(w, h, d);
    model.rotation.set(rx, ry, rz);
    model.updateMatrix();
    model.matrix.premultiply(frame);
    normal.getNormalMatrix(model.matrix);
    rgb.set(color);
    const start = pos.length / 3;
    const attr = geo.attributes;
    for (let i = 0; i < attr.position.count; i++) {
      p.fromBufferAttribute(attr.position, i).applyMatrix4(model.matrix);
      pos.push(p.x, p.y, p.z);
      p.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normal);
      norm.push(p.x, p.y, p.z);
      colors.push(rgb.r, rgb.g, rgb.b);
    }
    const count = geo.index ? geo.index.count : attr.position.count;
    for (let i = 0; i < count; i++) index.push(start + (geo.index ? geo.index.getX(i) : i));
  }
  function finish() {
    const root = group();
    for (const [mat, { pos, norm, colors, index }] of batches) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(index);
      root.add(mesh(geo, mat));
    }
    return root;
  }
  const bar = (...args) => place(cube, ...args);
  const ball = (c, x, y, z, r, h = r, d = r, rz = 0) => place(bead, c, x, y, z, r, h, d, 0, 0, rz);
  const post = (c, x, y, z, r, h, rx = 0, rz = 0) => place(pole, c, x, y, z, r, h, r, rx, 0, rz);
  function rod(c, a, b, r) {
    const v = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a));
    const length = v.length();
    const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize()));
    place(pole, c, (a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2, r, length, r, rot.x, rot.y, rot.z);
  }
  function ring(c, x, y, z, r, wire, rx = 0, ry = 0, rz = 0, arc = TAU) {
    place(new THREE.TorusGeometry(r, wire, 6, r > 0.15 ? 32 : 16, arc), c, x, y, z, 1, 1, 1, rx, ry, rz);
  }
  function turned(c, x, y, z, profile, seg = 24) {
    place(new THREE.LatheGeometry(profile.map(([r, v]) => new THREE.Vector2(r, v)), seg), c, x, y, z);
  }
  function relief(c, x, y, z, depth, points) {
    const path = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
    place(new THREE.ExtrudeGeometry(path, { depth, bevelEnabled: false }), c, x, y, z);
  }
  return { bar, ball, post, rod, ring, turned, relief, local, place, finish };
}

// Kỷ gỗ trắc, chân quỳ bọc đồng, yếm khoét và hai tay nắm hình khuyên.
function cabinet({ bar, ball, ring, relief }, tint) {
  bar(EBONY, 0, 0.597, 0, 1.44, 0.086, 0.78);
  bar(BRASS, 0, 0.57, 0, 1.451, 0.018, 0.79);
  bar(WOOD, 0, 0.633, 0, 1.455, 0.024, 0.8);
  bar(tint, 0, 0.645, 0, 1.34, 0.01, 0.7);
  bar(ROSE, 0, 0.438, 0, 1.28, 0.238, 0.64);
  for (const s of sides) {
    bar(EBONY, s*0.294, 0.438, 0.32, 0.56, 0.177, 0.023);
    bar(WOOD, s*0.294, 0.438, 0.333, 0.516, 0.142, 0.015);
    ball(BRASS, s*0.294, 0.467, 0.351, 0.036, 0.036, 0.018);
    ring(GOLD, s*0.294, 0.427, 0.364, 0.042, 0.011);
    for (const z of [-0.283, 0.283]) {
      bar(ROSE, s*0.576, 0.191, z, 0.107, 0.32, 0.112, 0, 0, -s*0.14);
      bar(BRASS, s*0.56, 0.085, z, 0.126, 0.032, 0.126);
      bar(EBONY, s*0.568, 0.035, z, 0.166, 0.07, 0.147);
    }
    relief(ROSE, 0, 0, 0.26, 0.071, [[0,0.326],[s*0.61,0.326],[s*0.57,0.149],
      [s*0.48,0.18],[s*0.45,0.247],[s*0.21,0.247],[s*0.168,0.213],[0,0.213]]);
    bar(GOLD, s*0.345, 0.283, 0.336, 0.32, 0.016, 0.012);
  }
  bar(BRASS, 0, 0.275, 0.339, 0.113, 0.113, 0.016, 0, 0, PI/4);
  bar(tint, 0, 0.275, 0.349, 0.071, 0.071, 0.013, 0, 0, PI/4);
  ball(LIGHT, 0, 0.275, 0.364, 0.021);
}

// Kim Loan Điện. Đỉnh ba chân, hai quai rồng chầu ngọc, nắp cánh sen.
function censer({ ball, post, ring, rod, turned, relief }) {
  for (let i = 0; i < 3; i++) {
    const a = (i+0.5)*TAU/3, x = Math.sin(a), z = Math.cos(a);
    rod(BRONZE, [0.3*x,0.04,0.3*z], [0.225*x,0.285,0.225*z], 0.057);
    post(BRASS, 0.3*x, 0.036, 0.3*z, 0.078, 0.072);
  }
  turned(BRASS, 0, 0, 0, [[0,0.2],[0.22,0.2],[0.34,0.29],[0.39,0.425],[0.38,0.56],
    [0.319,0.657],[0.335,0.721],[0.388,0.741],[0.388,0.79],[0,0.79]]);
  turned(DEEP, 0, 0, 0, [[0.382,0.375],[0.398,0.434],[0.387,0.553],[0.362,0.606]]);
  for (const [y, r] of [[0.287,0.335],[0.372,0.382],[0.606,0.361],[0.745,0.389],[0.8,0.353]]) {
    ring(GOLD, 0, y, 0, r, 0.018, PI/2);
  }
  for (let i = 0; i < 14; i++) {
    const a = i*TAU/14;
    ball(GOLD, 0.39*Math.cos(a), 0.49, 0.39*Math.sin(a), 0.03, 0.072, 0.03);
  }
  ring(GOLD, 0, 0.495, 0.388, 0.126, 0.02);
  ball(RED, 0, 0.495, 0.38, 0.118, 0.118, 0.035);
  ball(LIGHT, 0, 0.495, 0.394, 0.07, 0.073, 0.03);
  for (const s of sides) {
    ring(BRASS, s*0.44, 0.676, 0, 0.211, 0.046);
    relief(GOLD, 0, 0, -0.048, 0.096, [[0.49,0.83],[0.44,0.91],[0.38,0.911],[0.35,0.985],
      [0.423,0.987],[0.47,1.048],[0.518,1.04],[0.58,1.133],[0.588,1.017],
      [0.68,1.073],[0.614,0.97],[0.69,0.961],[0.589,0.8]].map(([x,y]) => [s*x,y]));
    ball(RED, 0.488*s, 0.982, 0.05, 0.027);
    ball(GOLD, 0.529*s, 0.489, 0, 0.069);
  }
  turned(BRONZE, 0, 0, 0, [[0.354,0.788],[0.338,0.851],[0.248,0.947],[0,1.008]]);
  for (let i = 0; i < 12; i++) {
    const a = i*TAU/12;
    const elbow = [0.248*Math.cos(a),0.947,0.248*Math.sin(a)];
    rod(GOLD, [0.338*Math.cos(a),0.851,0.338*Math.sin(a)], elbow, 0.015);
    rod(GOLD, elbow, [0,1.008,0], 0.015);
  }
  post(GOLD, 0, 1.022, 0, 0.121, 0.07);
  ball(JADE, 0, 1.15, 0, 0.126);
  ring(LIGHT, 0, 1.15, 0, 0.132, 0.013, PI/2);
}

// Quan Tinh Các. Các đường đồng mức thu dần quanh đỉnh, cờ đánh dấu hai trạm.
function terrain({ bar, post, ball, turned, relief, rod, local }) {
  bar(BRASS, 0, 0.044, 0, 1.355, 0.088, 0.715);
  bar(0x4aafb8, 0, 0.095, 0, 1.293, 0.025, 0.66);
  for (const [x,z,r,h] of [[-0.399,-0.056,0.235,0.47],[-0.149,-0.072,0.26,0.734],
    [0.16,-0.143,0.176,0.435],[0.382,0.045,0.25,0.523],[-0.33,0.158,0.162,0.301],[0.53,0.166,0.106,0.213]]) {
    local(x, 0.102, z, 0, x*2, 0, () => {
      const colors = [DEEP, 0x25735c, JADE, 0x75b772, 0xc8d68e, PAPER];
      const contours = [1,0.85,0.735,0.62,0.422,0.243,0];
      colors.forEach((c,i) => {
        const lo = i*h/6, hi = (i+1)*h/6;
        turned(c, 0, 0, 0, [[contours[i]*r,lo],[contours[i]*r,(lo+hi)/2],[contours[i+1]*r,hi]], 7);
      });
    });
  }
  for (const [x,y,z,s,c] of [[-0.149,1.23,-0.072,-1,RED],[0.382,0.95,0.045,1,GOLD]]) {
    post(BRONZE, x, (y+0.515)/2, z, 0.015, y-0.515);
    ball(GOLD, x, y, z, 0.036);
    relief(c, x, y-0.035, z-0.01, 0.02, [[0,0],[s*0.309,-0.066],[s*0.203,-0.123],[s*0.264,-0.19],[0,-0.168]]);
  }
  for (const z of [0.14, 0.265]) {
    for (const s of sides) {
      rod(RED, [0.052,0.26,z], [0.052+s*0.185,0.186,z], 0.02);
      post(GOLD, 0.052+s*0.145, 0.179, z, 0.018, 0.144);
    }
  }
  bar(ROSE, 0.052, 0.152, 0.2, 0.375, 0.044, 0.145);
}

// Đan Thanh Các. Tranh hoa mẫu đơn có lớp cánh lồng nhau, khay pha màu và bút lông.
function painting({ bar, ball, rod, post, local }) {
  for (const s of sides) {
    rod(ROSE, [s*0.415,0.02,0.103], [s*0.33,1.206,-0.165], 0.032);
    rod(ROSE, [s*0.334,0.017,-0.312], [s*0.34,1.13,-0.148], 0.031);
  }
  local(-0.06, 0.672, -0.022, -0.21, 0, 0, () => {
    bar(GOLD, 0, 0, 0, 1.036, 0.992, 0.05);
    bar(PAPER, 0, 0, 0.028, 0.987, 0.951, 0.015);
    for (const s of sides) {
      post(ROSE, 0, s*0.501, 0, 0.036, 1.205, 0, PI/2);
      for (const t of sides) post(GOLD, t*0.586, s*0.501, 0, 0.041, 0.066, 0, PI/2);
    }
    for (const [x,y] of [[-0.115,0.103],[0.229,-0.079]]) {
      rod(DEEP, [-0.325,-0.475,0.039], [x,y,0.039], 0.013);
    }
    for (const [x,y,a] of [[-0.29,-0.112,0.76],[0.081,-0.28,1.23],[0.234,0.172,-0.8],
      [-0.343,0.246,0.71],[-0.134,-0.185,-0.51],[0.058,-0.035,0.28]]) {
      ball(y>0 ? DEEP : JADE, x, y, 0.054, 0.067, 0.139, 0.013, a);
    }
    for (const [x,y,r] of [[-0.105,0.133,0.244],[0.226,-0.078,0.159]]) {
      for (const [n,c,k,z] of [[9,0xe54647,1,0.069],[7,0xff9170,0.71,0.079],[5,RED,0.47,0.09]]) {
        for (let i = 0; i < n; i++) {
          const a = i*TAU/n, p = k*r;
          ball(c, x+Math.cos(a)*p*0.62, y+Math.sin(a)*p*0.62, z, p*0.42, p*0.297, 0.016, a);
        }
      }
      ball(GOLD, x, y, 0.11, 0.047, 0.042, 0.017);
    }
    bar(RED, -0.403, -0.38, 0.041, 0.076, 0.099, 0.01);
  });
  local(0.342, 0.129, 0.236, -0.64, 0, -0.2, () => {
    ball(WOOD, 0, 0, 0, 0.293, 0.173, 0.04);
    for (const [i,c] of [RED,GOLD,JADE,BLUE,PAPER].entries()) {
      const a = i*1.04-0.32;
      ball(c, Math.cos(a)*0.206, Math.sin(a)*0.104, 0.032, 0.046, 0.038, 0.016);
    }
    rod(EBONY, [-0.12,-0.049,0.066], [0.135,0.41,0.063], 0.017);
    ball(BRASS, 0.127, 0.399, 0.063, 0.024, 0.036, 0.023, -0.49);
    ball(PAPER, 0.163, 0.471, 0.063, 0.025, 0.06, 0.024, -0.49);
  });
}

// Cẩm Tú Cung. Mái lầu uốn cong ở bốn đầu đao, sống ngói ép theo độ dốc mái.
function pavilion({ bar, post, rod, ball, place }) {
  function roof(y, w, d, h) {
    const point = (u,v) => [u*w*(1-0.34*(1-Math.abs(v))),
      y+h*(1-Math.abs(v))**2+Math.abs(u)**4*(0.045+0.088*Math.abs(v)), d*v];
    const geo = new THREE.PlaneGeometry(1,1,16,8);
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 16; i++) {
      geo.attributes.position.setXYZ(j*17+i, ...point(i/8-1,j/4-1));
    }
    geo.computeVertexNormals();
    place(geo, DEEP, 0, 0, 0);
    for (const v of [-1,0,1]) for (let i = -8; i < 8; i++) {
      rod(v ? BRASS : GOLD, point(i/8,v), point((i+1)/8,v), v ? 0.016 : 0.023);
    }
    for (let i = -4; i <= 4; i++) for (let j = -4; j < 4; j++) {
      rod(Math.abs(i)===4 ? GOLD : JADE, point(i/4,j/4), point(i/4,(j+1)/4), 0.012);
    }
    for (const s of sides) {
      const hip = new THREE.BufferGeometry();
      const edge = (u,v) => [s*w*(0.66+0.34*u), y+h*(1-u)**2+0.045+0.088*u*v**4, s*d*u*v];
      const positions = edge(0,0), indices = [];
      for (let i = 1; i <= 4; i++) for (let j = 0; j <= 8; j++) {
        const v = j/4-1;
        const k = positions.length/3;
        positions.push(...edge(i/4,v));
        if (j === 0) continue;
        if (i === 1) indices.push(0,k,k-1);
        else indices.push(k-10,k-9,k-1, k-9,k,k-1);
        if (i === 4) rod(BRASS, edge(1,v-0.25), edge(1,v), 0.016);
      }
      hip.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
      hip.setIndex(indices);
      hip.computeVertexNormals();
      place(hip, DEEP, 0, 0, 0);
      for (const t of sides) ball(LIGHT, ...point(s,t), 0.033);
      const [x,b] = point(s,0);
      rod(GOLD, [x,b,0], [x+s*0.046,b+0.09,0], 0.02);
    }
  }
  bar(PAPER, 0, 0.064, 0, 1.125, 0.128, 0.556);
  bar(BRASS, 0, 0.129, 0, 1.16, 0.048, 0.58);
  for (let i = 0; i < 3; i++) bar(PAPER, 0, 0.024+i*0.044, 0.371-i*0.039, 0.352, 0.046, 0.068);
  bar(BRASS, 0, 0.677, 0, 0.766, 0.043, 0.424);
  for (const [y,w,d,h] of [[0.549,0.663,0.35,0.222],[0.949,0.48,0.273,0.202]]) {
    const base = y > 0.7 ? 0.698 : 0.153;
    bar(BRASS, 0, y-0.019, 0, w*1.58, 0.049, d*1.53);
    bar(PAPER, 0, y-0.21, 0, w*1.18, 0.354, d);
    for (const t of sides) for (const i of [-3,-1,1,3]) {
      post(RED, i*w*0.22, (y+base)/2, t*d*0.646, 0.035, y-base);
      post(GOLD, i*w*0.22, base+0.028, t*d*0.646, 0.047, 0.034);
    }
    for (const i of [-1,0,1]) {
      bar(ROSE, i*w*0.446, (y+base)/2, d/2, w*0.189, y-base-0.054, 0.043);
      bar(WOOD, i*w*0.446, y-0.113, d/2+0.023, w*0.129, 0.077, 0.011);
    }
    roof(y, w, d, h);
  }
  post(BRASS, 0, 1.219, 0, 0.026, 0.174);
  ball(GOLD, 0, 1.265, 0, 0.052);
}

// Minh Nguyệt Cung. Hai bản tranh đối chiếu, gọng kính đồng chụp lên mặt trời thứ hai.
function comparison({ bar, ball, ring, relief, post, rod }) {
  for (const s of sides) {
    const x = s*0.313;
    bar(ROSE, x, 0.581, -0.141, 0.592, 1.162, 0.093);
    bar(BRASS, x, 0.622, -0.087, 0.542, 0.991, 0.032);
    bar(PAPER, x, 0.622, -0.065, 0.503, 0.947, 0.028);
    ball(RED, x+0.044, 0.837, -0.043, s>0 ? 0.143 : 0.104, s>0 ? 0.143 : 0.104, 0.01);
    for (const [i,c] of [0x8eb4a7, JADE, DEEP].entries()) {
      const h = 0.57-i*0.153;
      relief(c, x, 0.151, -0.049+i*0.009, 0.009, [[-0.25,0],[-0.25,h*0.57],[-0.158,h],
        [0.013,h*0.48],[0.165,h*0.86],[0.25,h*0.58],[0.25,0]]);
    }
    bar(RED, x+0.166, 0.243, -0.017, 0.055, 0.065, 0.02);
    post(BRASS, x, 1.162, -0.149, 0.03, 0.653, 0, PI/2);
  }
  const x = 0.24, y = 0.81;
  ring(BRONZE, x, y, 0.177, 0.365, 0.049);
  ring(GOLD, x, y, 0.218, 0.365, 0.026);
  ring(LIGHT, x, y, 0.223, 0.26, 0.014, 0, 0, 1.86, 0.734);
  post(BRASS, 0.234, 0.421, 0.043, 0.03, 0.271, PI/2);
  rod(GOLD, [0.021,0.515,0.175], [-0.095,0.361,0.175], 0.055);
  rod(DEEP, [-0.065,0.395,0.175], [-0.323,0.056,0.175], 0.067);
  ball(BRASS, -0.323, 0.058, 0.175, 0.071, 0.058, 0.071);
}

// Huyền Cơ Điện. Hỗn thiên nghi quay quanh trục nghiêng, có vạch chia và sao dẫn đường.
function armillary({ post, ring, ball, turned, local }) {
  turned(BRONZE, 0, 0, 0, [[0.328,0],[0.321,0.071],[0.19,0.108],[0.097,0.224],[0.15,0.243],[0,0.245]]);
  ring(GOLD, 0, 0.054, 0, 0.318, 0.024, PI/2);
  post(GOLD, 0, 0.243, 0, 0.144, 0.047);
  local(0, 0.755, 0, 0, 0, -0.353, () => {
    ring(BRASS, 0, 0, 0, 0.492, 0.036);
    ring(LIGHT, 0, 0, 0.03, 0.493, 0.012);
    ring(GOLD, 0, 0, 0, 0.427, 0.022, 0, 1.067);
    ring(GOLD, 0, 0, 0, 0.421, 0.02, 1.099);
    ring(BRASS, 0, 0, 0, 0.368, 0.022, -1.112);
    ball(BLUE, 0, 0, 0, 0.206);
    ring(LIGHT, 0, 0, 0, 0.214, 0.011, PI/2);
    ring(LIGHT, 0, 0, 0, 0.214, 0.011, 0, PI/2);
    post(BRASS, 0, 0, 0, 0.02, 1.132);
    for (let i = 0; i < 24; i++) {
      const a = TAU*i/24;
      ball(i%3 ? LIGHT : JADE, 0.49*Math.cos(a), 0.49*Math.sin(a), 0.035, i%3 ? 0.016 : 0.033);
    }
    ball(GOLD, 0, 0.555, 0, 0.065);
    ball(RED, 0.366, -0.097, -0.19, 0.055);
  });
}

// Văn Uyên Các. Tủ thư họa chia ô và bảo bình men lam đựng những cuộn tranh dài.
function archive({ bar, post, turned, ring, ball, local }) {
  bar(EBONY, -0.242, 0.539, -0.301, 0.801, 1.078, 0.05);
  for (let i = 0; i <= 3; i++) {
    bar(ROSE, -0.242, 0.028+i*0.354, -0.05, 0.835, 0.061, 0.568);
    bar(BRASS, -0.242, 0.024+i*0.354, 0.243, 0.838, 0.016, 0.023);
  }
  for (const x of [-0.62,-0.24,0.14]) bar(ROSE, x, 0.554, -0.06, 0.053, 1.074, 0.562);
  for (const [i,c] of [BLUE,RED,JADE,0x865a95,0xec9235,DEEP].entries()) {
    const x = i%2 ? -0.051 : -0.429, y = 0.201+Math.floor(i/2)*0.354;
    post(c, x, y, -0.014, 0.142, 0.539, PI/2);
    post(PAPER, x, y, 0.26, 0.116, 0.019, PI/2);
    ring(BRASS, x, y, 0.267, 0.077, 0.01);
    post(ROSE, x, y, 0.289, 0.04, 0.052, PI/2);
    ball(GOLD, x, y, 0.321, 0.033, 0.033, 0.012);
  }
  for (const [i,c] of [JADE,RED].entries()) {
    bar(c, -0.305+i*0.056, 1.158+i*0.073, -0.039, 0.487, 0.072, 0.334, 0, i*0.118);
    bar(PAPER, -0.305+i*0.056, 1.158+i*0.073, -0.036, 0.475, 0.044, 0.337, 0, i*0.118);
    bar(GOLD, -0.383+i*0.056, 1.159+i*0.073, -0.039, 0.036, 0.079, 0.344, 0, i*0.118);
  }
  turned(BLUE, 0.412, 0, 0.015, [[0.153,0],[0.151,0.068],[0.218,0.235],
    [0.232,0.399],[0.203,0.494],[0.145,0.576],[0.162,0.644],[0.132,0.644],[0.132,0.521]]);
  ring(GOLD, 0.412, 0.64, 0.015, 0.152, 0.025, PI/2);
  for (const y of [0.222, 0.455]) ring(PAPER, 0.412, y, 0.015, 0.216, 0.018, PI/2);
  for (let i = 0; i < 12; i++) {
    const a = TAU*i/12;
    ball(PAPER, 0.412+0.222*Math.sin(a), 0.343, 0.015+0.222*Math.cos(a), 0.032, 0.081, 0.031);
  }
  for (const [x,z,h,a,c] of [[0.351,-0.045,0.586,0.174,RED],[0.48,-0.048,0.683,-0.185,JADE],[0.425,0.087,0.437,-0.06,BRASS]]) {
    local(x, 0.579, z, 0, 0, a, () => {
      post(c, 0, h/2, 0, 0.065, h);
      post(PAPER, 0, h, 0, 0.054, 0.019);
      post(EBONY, 0, h+0.018, 0, 0.021, 0.048);
      for (const y of [h-0.053,0.208]) post(GOLD, 0, y, 0, 0.071, 0.042);
    });
  }
}

// Văn Hoa Điện. Máy truyền động với ba bánh răng lồng nhau trên khung gỗ.
function clockwork({ bar, ball, post, rod, ring, local }) {
  for (const s of sides) {
    bar(ROSE, s*0.412, 0.055, 0, 0.227, 0.11, 0.455);
    rod(ROSE, [s*0.42,0.089,-0.14], [s*0.15,1.117,-0.14], 0.06);
    rod(BRASS, [s*0.42,0.089,0.145], [s*0.327,0.449,-0.14], 0.03);
  }
  bar(ROSE, 0, 0.46, -0.142, 1.144, 0.121, 0.127);
  bar(ROSE, 0, 0.939, -0.142, 0.716, 0.135, 0.127);
  bar(BRASS, 0, 1.116, -0.142, 0.47, 0.068, 0.162);
  for (const [x,y,r,n,phase,c] of [[-0.252,0.462,0.352,18,0,BRASS],[0.35,0.462,0.233,12,PI/12,GOLD],
    [0.032,0.939,0.188,10,0.156,LIGHT]]) {
    local(x, y, 0.076, 0, 0, phase, () => {
      post(IRON, 0, 0, -0.118, 0.056, 0.448, PI/2);
      ring(c, 0, 0, 0, r-0.039, 0.042);
      for (let i = 0; i < n; i++) {
        const a = TAU*i/n;
        bar(c, Math.cos(a)*r, Math.sin(a)*r, 0, 0.079, 0.052, 0.072, 0, 0, a);
      }
      for (let i = 0; i < 3; i++) bar(c, 0, 0, 0, 2*r-0.056, 0.043, 0.044, 0, 0, i*PI/3);
      post(DEEP, 0, 0, 0.041, 0.083, 0.098, PI/2);
      ring(LIGHT, 0, 0, 0.094, 0.078, 0.014);
      ball(GOLD, 0, 0, 0.119, 0.043);
    });
  }
}

// Thần Vũ Lâu. Cân đĩa với quả cân bằng đồng đối trọng với ngọc bích.
function balance({ turned, post, relief, ball, rod, ring }) {
  turned(DEEP, 0, 0, 0, [[0.287,0],[0.287,0.059],[0.227,0.086],[0.119,0.164],[0,0.164]]);
  ring(GOLD, 0, 0.063, 0, 0.287, 0.017, PI/2);
  post(BRASS, 0, 0.635, 0, 0.049, 1.013);
  post(GOLD, 0, 0.182, 0, 0.108, 0.074);
  ball(GOLD, 0, 1.206, 0, 0.071, 0.113, 0.071);
  for (const s of sides) {
    const x = s*0.473;
    relief(BRASS, 0, 0, -0.039, 0.078, [[0,1.132],[s*0.35,1.012],[s*0.49,1.057],
      [s*0.516,0.986],[s*0.369,0.945],[0,1.015]]);
    ball(GOLD, x, 1.006, 0, 0.051);
    ring(BRASS, x, 0.934, 0, 0.05, 0.013);
    for (let j = 0; j < 3; j++) {
      const a = TAU*j/3+PI/2;
      rod(GOLD, [x,0.909,0], [x+0.21*Math.cos(a),0.365,0.21*Math.sin(a)], 0.01);
    }
    turned(BRASS, x, 0.232, 0, [[0,0],[0.096,0.011],[0.19,0.083],[0.229,0.137],[0.204,0.137],[0.111,0.073],[0,0.068]]);
    ring(GOLD, x, 0.369, 0, 0.226, 0.018, PI/2);
  }
  turned(BRONZE, -0.473, 0.303, 0, [[0.09,0],[0.055,0.136],[0.037,0.15],[0.057,0.183],[0,0.184]]);
  ball(JADE, 0.473, 0.407, 0, 0.121);
  ball(JADE, 0, 1.07, 0.072, 0.075, 0.075, 0.058);
  ring(GOLD, 0, 1.07, 0.082, 0.083, 0.015);
}

// Trường Xuân Cung. Búa và kìm rèn bắt chéo trên giá, đe thép ở phía trước.
function forge({ bar, rod, post, relief, ball, local }) {
  for (const s of sides) {
    bar(ROSE, s*0.42, 0.469, -0.208, 0.096, 0.938, 0.105);
    bar(BRASS, s*0.42, 0.934, -0.208, 0.135, 0.049, 0.145);
    bar(EBONY, s*0.42, 0.053, -0.068, 0.197, 0.106, 0.494);
    post(BRASS, s*0.35, 0.79, -0.034, 0.04, 0.413, PI/2);
  }
  for (const y of [0.178,0.79]) bar(ROSE, 0, y, -0.207, 1.111, 0.104, 0.122);
  local(-0.294, 0.998, -0.036, 0, 0, 0.65, () => {
    post(WOOD, 0, -0.516, 0, 0.06, 1.223);
    post(RED, 0, -0.906, 0, 0.073, 0.412);
    for (const y of [-1.11,-0.699,-0.168]) post(GOLD, 0, y, 0, 0.078, 0.047);
    bar(IRON, 0, 0, 0, 0.511, 0.186, 0.184);
    for (const s of sides) bar(STEEL, s*0.254, 0, 0, 0.089, 0.238, 0.222);
    bar(BRASS, 0, 0, 0, 0.097, 0.212, 0.202);
  });
  local(0.244, 0.87, 0.113, 0, 0, -0.655, () => {
    for (const s of sides) {
      rod(STEEL, [0,0,0], [s*0.132,-0.711,0], 0.035);
      rod(DEEP, [s*0.073,-0.407,0], [s*0.148,-0.759,0], 0.051);
      relief(STEEL, 0, 0, -0.04, 0.08, [[0,-0.04],[0,0.067],[0.096,0.176],[0.035,0.328],
        [0.109,0.284],[0.172,0.173],[0.125,0.063]].map(([x,y])=>[x*s,y]));
      ball(GOLD, s*0.141, -0.751, 0, 0.055);
    }
    post(GOLD, 0, 0, 0.01, 0.076, 0.128, PI/2);
    ball(IRON, 0, 0, 0.076, 0.032);
  });
  relief(IRON, 0.016, 0, 0.209, 0.171, [[-0.23,0],[-0.224,0.063],[-0.143,0.135],
    [-0.19,0.205],[-0.369,0.283],[0.28,0.283],[0.28,0.191],[0.139,0.167],[0.113,0.102],[0.22,0]]);
  bar(STEEL, 0.036, 0.289, 0.294, 0.57, 0.032, 0.197);
}

const exhibits = {
  orchestrator: censer,
  'basecode-surveyor': terrain,
  'design-analyst': painting,
  'html-builder': pavilion,
  'html-reviewer': comparison,
  'backend-config': armillary,
  'asset-data': archive,
  'block-coder': clockwork,
  'block-tester': balance,
  'block-fixer': forge,
};

export function specialty(id, room) {
  const kit = workshop();
  cabinet(kit, room.tint);
  kit.local(0, 0.65, 0, 0, 0, 0, () => exhibits[id]?.(kit));
  return kit.finish();
}
