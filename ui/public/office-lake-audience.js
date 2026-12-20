// Thuyền khán giả. Mũi hướng về sân diễn bên phải, gốc thuyền nằm ở mặt nước.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOMS } from './office-layout.js';
import { buildFigure, FIGURE } from './office-figure.js';
import { M, group, mesh, put, std, ball, box, cyl, torus, canvasTexture } from './office-parts.js';

const { PI, sin, cos } = Math;
const FLOOR = .16, SCALE = .74;
const SEATS = [
  { x: -.81, z: -.14, yaw: .93, phase: 2.17 },
  { x: .542, z: .05, yaw: 1.04, phase: 4.24 },
];
const brass = std(0xffc463), jade = std(0x176762), celadon = std(0xa1e5c8);

// Lườn thu nhọn, be nẹp đồng. Mặt ván ở giữa phẳng tới tận hai chân ghế.
function hull() {
  const positions = [], colors = [], indices = [];
  const rows = [
    [-.08, .5, M.roseDark], [.062, .675, M.rose], [.096, .705, brass],
    [.114, .718, M.roseLight], [.246, .774, M.roseDark], [.267, .781, jade],
    [.321, .795, brass], [.345, .802, M.rose], [.377, .806, M.wood],
    [.377, .737, M.rose], [FLOOR, .68, M.wood], [FLOOR, 0],
  ];
  for (const side of [-1, 1]) {
    for (let j = 0; j < rows.length - 1; j++) {
      const tint = rows[j][2].color;
      for (let i = 0; i <= 40; i++) {
        const u = i / 20 - 1, k = positions.length / 3;
        const rise = Math.max(0, (Math.abs(u) - .57) / .43) ** 2;
        for (const [y, width] of [rows[j], rows[j + 1]]) {
          const length = 1.85 - .46 * (.377 - y) * rise;
          positions.push(u * length, y + rise * (.42 + .054 * u), side * width * (1 - u ** 4));
          colors.push(tint.r, tint.g, tint.b);
        }
        if (i) indices.push(k - 2, k, k - 1, k - 1, k, k + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return mesh(g, std(0xffffff, .66, { side: THREE.DoubleSide, vertexColors: true }), false);
}

function chair({ x, z, yaw }) {
  const seat = FLOOR + SCALE * FIGURE.seatY;
  const step = FLOOR + SCALE * (FIGURE.seatY - .38);
  const g = group(
    put(cyl(.224, .24, .069, M.rose, 24), 0, seat - .117, 0),
    put(cyl(.24, .24, .019, brass, 24), 0, seat - .081, 0),
    put(cyl(.204, .234, .075, jade, 24), 0, seat - .037, 0),
    put(torus(.221, .007, brass), 0, seat - .028, 0, PI / 2),
    put(box(.406, .044, .219, M.roseLight), 0, step - .022, .318),
  );
  for (const side of [-1, 1]) {
    const rise = step - FLOOR - .043;
    g.add(put(box(.039, rise, .177, M.rose), side * .146, FLOOR + rise / 2, .318));
    for (const dir of [-1, 1]) {
      const h = seat - FLOOR - .133;
      g.add(put(cyl(.025, .032, h, M.rose, 8), side * .128, FLOOR + h / 2, dir * .128));
      g.add(put(cyl(.033, .033, .033, brass, 8), side * .128, FLOOR + .034, dir * .128));
    }
  }
  return put(g, x, 0, z, 0, yaw);
}

function teaTable() {
  const g = group(
    put(cyl(.266, .254, .041, M.rose, 28), 0, .56, 0),
    put(cyl(.267, .266, .012, brass, 28), 0, .586, 0),
    put(cyl(.245, .245, .013, jade, 28), 0, .596, 0),
    put(cyl(.076, .122, .396, M.rose, 12), 0, .354, 0),
    put(cyl(.147, .167, .044, M.roseDark, 16), 0, .182, 0),
    put(torus(.073, .013, celadon), -.131, .681, -.061),
    put(cyl(.026, .043, .139, celadon, 12), .129, .711, -.061, 0, 0, -.902),
    put(cyl(.061, .083, .026, celadon, 16), 0, .786, -.061),
    put(ball(.023, brass, 10), 0, .813, -.061),
  );
  const pot = put(ball(.125, celadon, 18), 0, .696, -.061);
  pot.scale.y = .77;
  g.add(pot);
  for (const x of [-.107, .107]) {
    g.add(put(cyl(.058, .04, .078, M.porcelain, 12), x, .64, .121),
      put(cyl(.058, .056, .016, M.glaze, 12), x, .665, .121),
      put(cyl(.051, .051, .005, M.woodDark, 12), x, .679, .121));
  }
  return put(g, -.051, 0, .267);
}

// Gộp bàn trà, bệ kê chân, đôn nệm và các chi tiết gỗ. Chỉ đổi màu trên bản sao.
function fittings() {
  const g = group(...SEATS.map(chair), teaTable(),
    put(cyl(.023, .031, 1.172, M.rose, 10), -1.316, .764, -.07),
    put(cyl(.046, .064, .081, brass, 12), -1.316, .23, -.07),
    put(box(.414, .044, .042, M.rose), -1.454, 1.334, -.07, 0, 0, -.166),
    put(cyl(.007, .007, .151, brass, 6), -1.573, 1.28, -.07),
    put(cyl(.015, .032, .162, M.lacquer, 10), -1.573, .75, -.07),
  );
  for (const y of [.839, 1.208]) g.add(put(cyl(.092, .092, .04, brass, 16), -1.573, y, -.07));
  for (let j = -5; j <= 5; j++) {
    const x = j * .205;
    g.add(put(box(.011, .006, 1.36 * (1 - (x / 1.85) ** 4), M.woodDark), x, FLOOR, 0));
    for (const s of [-1, 1]) {
      const z = s * .789 * (1 - (x / 1.85) ** 4);
      g.add(put(box(.031, .031, .013, brass), x, .294, z, 0, 0, PI / 4));
    }
  }
  // Cọc buộc thuyền, dây mây cuộn ở mũi.
  g.add(put(cyl(.053, .069, .365, M.rose, 12), 1.342, .399, 0),
    put(cyl(.073, .073, .041, brass, 12), 1.342, .584, 0));
  for (let i = 0; i < 4; i++) g.add(put(torus(.093 + i * .016, .016, M.mat), 1.342, .337 - i * .018, 0, PI / 2, -.31));
  g.updateMatrixWorld();
  const parts = [];
  g.traverse(o => {
    if (!o.isMesh) return;
    const buf = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    buf.applyMatrix4(o.matrixWorld);
    buf.deleteAttribute('uv');
    const colors = new Float32Array(buf.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) o.material.color.toArray(colors, i);
    buf.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(buf);
  });
  return mesh(mergeGeometries(parts), std(0xffffff, .59, { vertexColors: true }), false);
}

function lanternPaper() {
  const map = canvasTexture(256, 128, c => {
    for (let x = 0; x < 256; x += 16) {
      const tint = c.createLinearGradient(x, 0, x + 16, 0);
      tint.addColorStop(0, '#b52718');
      tint.addColorStop(.5, '#ff6632');
      tint.addColorStop(1, '#bd241b');
      c.fillStyle = tint;
      c.fillRect(x, 0, 16, 128);
    }
    c.fillStyle = '#ffcb73';
    for (const y of [30, 35, 92, 97]) c.fillRect(0, y, 256, 2);
    for (let x = 32; x < 256; x += 64) {
      c.save();
      c.translate(x, 64);
      for (let i = 0; i < 5; i++) {
        c.rotate(2 * PI / 5);
        c.beginPath();
        c.ellipse(0, 10, 4.7, 7.7, 0, 0, 2 * PI);
        c.fill();
      }
      c.restore();
    }
  });
  return std(0xffffff, .68, { map, emissiveMap: map, emissive: 0xffb576 });
}

function reflect(o) {
  o.layers.enable(1);
  o.castShadow = false;
}

function spectator(id) {
  const r = buildFigure(ROOMS[id].tint, id);
  r.actor.scale.setScalar(SCALE);
  r.actor.traverse(reflect);
  r.skirt.panel.scale.set(1.08, .735, 1.16);
  r.skirt.panel.position.y = .026;
  r.skirt.front.low.rotation.x = PI / 2;
  r.skirt.back.low.rotation.x = -PI / 2;
  for (const leg of r.legs) {
    leg.hip.position.z = .014;
    leg.knee.rotation.x = PI / 2;
  }
  return r;
}

export function createAudience(glow) {
  const paper = lanternPaper();
  const lantern = put(ball(.151, paper, 20), -1.573, 1.024, -.07);
  lantern.scale.y = 1.26;
  const boat = group(hull(), fittings(), lantern, glow(1.29, -1.573, 1.024, .08));
  boat.traverse(reflect);
  const cache = new Map();
  const seats = SEATS.map(seat => ({ ...seat, stand: 0, walkT: 0, person: null }));
  const hands = { left: new THREE.Vector3(), right: new THREE.Vector3() };
  function visitor(id) {
    const actor = cache.get(id)?.actor;
    return actor?.visible ? actor : null;
  }
  // Mỗi phòng có tối đa một hình nhân. Giữ trong cây cảnh để thu hồi cùng cảnh hồ.
  function select(id) {
    if (typeof id !== 'string' || !Object.hasOwn(ROOMS, id)) return null;
    if (!cache.has(id)) {
      const person = spectator(id);
      cache.set(id, person);
      boat.add(person.actor);
    }
    return cache.get(id);
  }
  function setVisitors(leftId, rightId) {
    const left = select(leftId), right = leftId === rightId ? null : select(rightId);
    if (seats[0].person === left && seats[1].person === right) return;
    for (const seat of seats) if (seat.person) seat.person.actor.visible = false;
    seats[0].person = left;
    seats[1].person = right;
    for (const { person, x, z, yaw } of seats) {
      if (person) put(person.actor, x, FLOOR, z, 0, yaw).visible = true;
    }
  }
  function update(t, night = 0) {
    paper.emissiveIntensity = .27 + night * (1.48 + .057 * sin(t * 4.1));
    const beat = t * 2 * PI / .75, bar = beat / 4;
    for (const seat of seats) {
      const r = seat.person;
      if (!r) continue;
      const blink = 1 - .93 * Math.max(0, cos(1.84 * t + seat.phase)) ** 170;
      for (const eye of r.eyes) eye.scale.y = blink;
      r.lightMat.emissiveIntensity = .37 + .56 * night;
      const lift = .5 - .5 * cos(beat);
      let tilt;
      if (seat === seats[0]) {
        // Nghe đàn, gõ nhịp trên đầu gối và cúi đầu nhẹ theo phách.
        tilt = .063 - .044 * lift;
        r.head.rotation.set(-.116 + .098 * cos(beat - .28), .411 + .142 * sin(bar / 2), -.058 * sin(bar));
        hands.left.set(-.159, .921 + .183 * lift, .352 + .051 * lift);
        hands.right.set(.161, .933, .367);
        r.mouth.scale.y = 1;
      } else {
        // Vỗ tay trước ngực, giơ hai tay cổ vũ ở cuối câu múa.
        const cheer = Math.max(0, cos(bar / 2 + .75)) ** 12;
        const spread = .053 + .224 * lift + .262 * cheer;
        const y = 1.197 + .05 * sin(bar) + .36 * cheer;
        const z = .493 - .115 * lift - .107 * cheer;
        tilt = .043 + .024 * cos(beat) - .092 * cheer;
        r.head.rotation.set(-.168 + .048 * sin(beat), .329 + .137 * cos(bar / 2), .061 * sin(bar));
        r.mouth.scale.y = 1 + 1.24 * cheer;
        hands.left.set(-spread, y + .04 * lift, z);
        hands.right.set(spread, y - .04 * lift, z);
      }
      r.body.rotation.x = tilt;
      for (const leg of r.legs) leg.hip.rotation.x = -PI / 2 - tilt;
      r.skirt.front.up.rotation.x = -PI / 2 - tilt;
      r.skirt.back.up.rotation.x = .47 * PI - tilt;
      hands.left.z += FIGURE.seatZ;
      hands.right.z += FIGURE.seatZ;
      r.updateCloth(seat, t, 1, hands);
    }
  }
  return { group: boat, setVisitors, visitor, update };
}
