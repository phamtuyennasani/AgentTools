// Hai bến đò ở bờ bắc Ngự Hoa Viên và đò đưa khách đi Tây Hồ.
import * as THREE from 'three';
import { group, mesh, std, M } from './office-parts.js';
import { joinery } from './office-estate.js';

const brass = std(0xf1b65c, .43);
const jade = std(0x17504c);
const paper = std(0xee4328, .68, { emissive: 0xff5117, emissiveIntensity: .83 });
const timber = std(0xa46137);
// Ván đầu bến nằm đúng cao độ đường lát đá, kể cả đoạn chồng lên kè.
const boards = [0xb37549, 0xc98b58, 0xb87b4d].map(color =>
  std(color, .81, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));

function reflect(root) {
  root.traverse(o => {
    o.layers.enable(1);
    o.castShadow = false;
  });
  return root;
}

function lamp(frame, x, y, z) {
  const { post, sphere } = frame;
  sphere(paper, x, y, z, .167, .194, .167);
  for (const s of [-1, 1]) {
    post(brass, x, y + s * .178, z, .087, .039);
    post(M.roseDark, x, y + s * .204, z, .061, .022);
  }
  post(brass, x, y + .264, z, .012, .107);
  post(M.lacquer, x, y - .294, z, .023, .162);
  sphere(brass, x, y - .241, z, .034);
}

export function addLandings(estate, glow) {
  const piers = group();
  const frame = joinery();
  const { bar, post, sphere } = frame;
  for (const bank of [-1, 1]) {
    const center = bank * 8.9;
    const step = 4.9 / 21;
    for (let i = 0; i < 21; i++) {
      const z = -10.1 - (i + .5) * step;
      const width = i < 14 ? 1.63 : 1.89;
      bar(boards[(i + i % 2) % 3], center, -.064, z, width, .128, step - .012);
    }
    for (const z of [-13.31, -14.81]) {
      bar(M.roseDark, center, -.24, z, 1.96, .214, .176);
    }
    for (const s of [-1, 1]) {
      const x = center + s * .742;
      bar(M.rose, x, -.176, -12.55, .135, .168, 4.9);
      // Gờ và tay vịn kết thúc trước chỗ đợi khách ở z = -14.15.
      bar(M.rose, x, .096, -11.86, .078, .094, 2.93);
      bar(timber, x, .455, -11.86, .105, .087, 2.93);
      for (let j = 0; j < 8; j++) {
        bar(M.rose, x, .276, -10.55 - j * .372, .05, .31, .05);
      }
      for (const z of [-10.4, -11.86, -13.32, -14.81]) {
        const end = z === -14.81, X = end ? center + .842 * s : x;
        const h = end ? .285 : .54;
        post(M.roseDark, X, (h - 1.28) * .5, z, .092, 1.28 + h);
        post(brass, X, h - .075, z, .097, .043);
        post(jade, X, h, z, .115, .063);
        sphere(brass, X, h + .061, z, .072, .053);
      }
    }
    // Đèn treo phía ngoài bến để lối xuống đò luôn thông.
    const pole = center + bank * .742, x = pole + bank * .356;
    post(M.rose, pole, 1.073, -13.32, .052, 1.205);
    bar(M.rose, pole + bank * .177, 1.61, -13.32, .617, .064, .064);
    bar(timber, pole + bank * .123, 1.468, -13.32, .374, .051, .052, 0, bank * .79);
    sphere(brass, pole, 1.697, -13.32, .067);
    lamp(frame, x, 1.28, -13.32);
    piers.add(glow(1.62, x, 1.28, -13.16));
  }
  frame.finish(piers);
  estate.add(reflect(piers));
  return piers;
}

const beam = u => .8 * (1 - Math.abs(u) ** (2.9 - .28 * u));
const rail = u => .735 + .065 * u * u + (.324 + .104 * u) * u ** 6;

// Từng dải ván chạy suốt từ đuôi đến mũi. Lòng thuyền phẳng, mạn sơn son nẹp đồng.
function hull() {
  const positions = [], colors = [], indices = [];
  const materials = [M.roseDark, M.rose, timber, M.roseLight, brass, jade, M.lacquer, brass, brass, M.rose, M.wood];
  for (const s of [-1, 1]) {
    const sections = [];
    for (let i = 0; i <= 40; i++) {
      const u = i / 20 - 1;
      const w = s * beam(u), h = rail(u);
      const keel = -.15 + .63 * u ** 6;
      const floor = .57 + .205 * Math.max(0, (Math.abs(u) - .7) / .3) ** 2;
      sections.push([
        [0, keel, 1.64 * u], [.62 * w, keel, 1.64 * u],
        [.82 * w, keel + .21, 1.82 * u], [.89 * w, h - .315, 1.94 * u],
        [.942 * w, h - .207, 2 * u], [.95 * w, h - .176, 2 * u],
        [.985 * w, h - .083, 2.035 * u], [w, h - .028, 2.05 * u],
        [w, h, 2.05 * u], [.857 * w, h, 2.05 * u], [.813 * w, floor, 1.96 * u],
        [0, floor, 1.96 * u],
      ]);
    }
    for (const [j, { color }] of materials.entries()) {
      sections.forEach((row, i) => {
        const n = positions.length / 3;
        positions.push(...row[j], ...row[j + 1]);
        color.toArray(colors, 3 * n);
        color.toArray(colors, 3 * n + 3);
        if (i) indices.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
      });
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  return mesh(shell, std(0xffffff, .64, { vertexColors: true, side: THREE.DoubleSide }));
}

// Dải gợn mỏng dần ở hai đầu và xòe ra sau lái.
function ripples() {
  const points = [], triangles = [];
  for (const s of [-1, 1]) for (const [offset, z0, length] of [[0, 1.58, 3.5], [.174, 1.18, .88], [.151, -.14, 1.74]]) {
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, z = z0 - length * u;
      const x = .84 + offset - .16 * Math.max(z, 0) ** 2 + .059 * Math.max(-z, 0) ** 2;
      const d = (offset ? .011 : .027) * Math.sin(Math.PI * u);
      const n = points.length / 3;
      points.push(s * (x - d), .042, z, s * (x + d), .042, z);
      if (i) triangles.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
    }
  }
  const wake = new THREE.BufferGeometry();
  wake.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  wake.setIndex(triangles);
  return new THREE.Mesh(wake, new THREE.MeshBasicMaterial({
    color: 0xc3fff0, transparent: true, opacity: .56, depthWrite: false, side: THREE.DoubleSide,
  }));
}

// Gốc nằm trên mặt nước, mũi về +Z. Chừa khoảng giữa sàn ở y = .57 cho khách.
let model;
export function createFerry(glow) {
  if (!model) {
    model = group(hull(), ripples());
    const frame = joinery();
    const { post, bar, sphere } = frame;
    for (let j = -6; j < 6; j++) {
      const z = (j + .5) * .217;
      bar(M.roseLight, 0, .569, z, 1.626 * beam(z / 1.96), .007, .012);
    }
    for (const s of [-1, 1]) {
      for (let j = -5; j <= 5; j++) {
        const u = j / 6.45;
        sphere(brass, .967 * beam(u) * s, rail(u) - .128, 2.018 * u, .023);
      }
    }
    post(M.roseDark, .367, 1.195, 1.378, .036, 1.234);
    bar(M.rose, .367, 1.746, 1.548, .057, .061, .546, 0, 0, -.09);
    sphere(brass, .367, 1.831, 1.378, .051);
    lamp(frame, .367, 1.433, 1.717);
    frame.finish(model);
  }
  const boat = model.clone();
  boat.add(glow(1.56, .367, 1.433, 1.854));
  return reflect(boat);
}
