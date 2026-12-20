// Ban nhạc trên Tây Hồ. Tọa độ tính từ giữa sàn diễn, khán giả ở phía +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFigure, FIGURE } from '/office-figure.js';
import { vocalLevel } from './office-lake-score.js';
import { canvasTexture, group, put, std } from '/office-parts.js';

const { PI, sin, cos } = Math;
const gold = 0xffc361, ivory = 0xffefcb, jade = 0x68e7c1, silk = 0xcf284b;
const rosewood = 0x712624, dark = 0x3c1922, amber = 0xc97739;
const up = new THREE.Vector3(0, 1, 0);

// Mỗi đạo cụ cứng chỉ dùng một lượt vẽ, kể cả các dây đàn, nan quạt và hoa khảm.
function craft() {
  const parts = [];
  function add(g, tint) {
    g.deleteAttribute('uv');
    const color = new THREE.Color(tint);
    const rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function box(c, x, y, z, w, h, d, angle = 0) {
    add(new THREE.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), c);
  }
  function bead(c, x, y, z, w, h = w, d = w, angle = 0) {
    add(new THREE.SphereGeometry(1, 8, 5).scale(w, h, d).rotateZ(angle).translate(x, y, z), c);
  }
  function rod(c, from, to, radius, tip = radius) {
    const mid = new THREE.Vector3(...from), delta = new THREE.Vector3(...to).sub(mid);
    mid.addScaledVector(delta, .5);
    const g = new THREE.CylinderGeometry(tip, radius, delta.length(), 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()));
    add(g.translate(mid.x, mid.y, mid.z), c);
  }
  function finish() {
    const prop = new THREE.Mesh(mergeGeometries(parts), std(0xffffff, .45, { vertexColors: true }));
    prop.receiveShadow = true;
    return prop;
  }
  return { add, box, bead, rod, finish };
}

function zither() {
  const { box, bead, rod, finish } = craft();
  // Chân án choãi, giằng chéo, bệ để hài dưới gối và hộp đàn sơn son.
  box(dark, 0, .335, .46, .75, .05, .34);
  box(amber, 0, .359, .46, .76, .012, .35);
  box(dark, 0, .82, .54, 1.61, .08, .4);
  box(rosewood, 0, .9, .54, 1.74, .13, .45);
  box(amber, 0, .968, .54, 1.47, .023, .44);
  for (const y of [.851, .95]) box(gold, 0, y, .768, 1.69, .009, .011);
  for (const s of [-1, 1]) {
    for (const z of [.4, .68]) {
      const foot = s * .71, top = s * .6;
      rod(rosewood, [foot, .036, z], [top, .82, z], .045, .064);
      rod(gold, [foot, .065, z], [foot, .09, z], .048);
      rod(rosewood, [s * .63, .58, z], [s * .37, .8, z], .027);
      rod(dark, [s * .31, 0, z - .08], [s * .31, .336, z - .08], .035);
    }
    box(dark, s * .71, .03, .54, .137, .06, .425);
    box(dark, s * .793, .979, .54, .154, .054, .45);
    box(gold, s * .729, .996, .54, .018, .034, .434);
    box(gold, s * .795, .9, .774, .065, .065, .015, PI / 4);
    bead(jade, s * .795, .9, .787, .025);
    for (let j = 0; j < 6; j++) {
      const x = s * (.125 + .106 * j);
      bead(j % 2 ? ivory : gold, x, .9, .768, .045, .012, .009, s * (j % 2 ? -.54 : .54));
    }
  }
  box(gold, 0, .9, .771, .081, .081, .012, PI / 4);
  bead(jade, 0, .9, .781, .035);
  // Mỗi dây bắc qua một nhạn đàn riêng, xếp chéo từ dây trầm đến dây cao.
  for (let i = 0; i < 13; i++) {
    const z = .374 + i * .028, x = (i - 6) * .021;
    for (const s of [-1, 1]) {
      bead(gold, s * .8, 1.014, z, .012);
      rod(dark, [x + s * .022, .976, z], [x, 1.04, z], .012, .008);
      rod(i % 3 ? ivory : gold, [s * .8, 1.022, z], [x, 1.047, z], .004);
    }
    bead(ivory, x, 1.043, z, .011);
  }
  return finish();
}

function flute() {
  const { rod, bead, finish } = craft();
  const tube = (color, x, length, r) => rod(color, [x - length / 2, 0, 0], [x + length / 2, 0, 0], r);
  tube(0xf5b149, .283, 1.13, .037);
  for (const x of [-.25, -.13, .218, .302, .57, .75, .82]) {
    tube(dark, x, .044, .04);
    tube(gold, x, .016, .042);
  }
  for (const x of [-.28, .85]) tube(ivory, x, .032, .044);
  tube(dark, .866, .003, .022);
  for (const x of [.037, .091, .145, .369, .423, .477, .64, .695]) {
    bead(dark, x, .024, .025, .014, .011, .011);
  }
  for (const x of [.053, .092, .131, .385, .424, .463]) {
    bead(0xffdabe, x, -.009, .046, .017, .042, .017, x < .2 ? -.16 : .16);
  }
  return finish();
}

function tassel() {
  const { rod, bead, finish } = craft();
  rod(silk, [0, 0, 0], [0, -.17, 0], .009);
  bead(gold, 0, -.103, 0, .037);
  bead(jade, 0, -.103, .021, .026);
  rod(silk, [0, -.15, 0], [0, -.316, 0], .015, .042);
  rod(gold, [0, -.17, 0], [0, -.19, 0], .023);
  return finish();
}

// Quạt gấp. Mỗi nếp có sống nổi, lòng ngà, dải hồng phấn và diềm kim tuyến.
function fan() {
  const { add, rod, bead, finish } = craft();
  const point = (i, r) => [r * sin((i - 10) * .102), r * cos((i - 10) * .102), i % 2 ? -.009 : .012];
  for (let i = 0; i <= 20; i++) {
    if (i % 2 === 0) rod(i && i < 20 ? amber : rosewood, [0, 0, 0], point(i, .47), .009, .006);
    if (!i) continue;
    for (const [r0, r1, color] of [[.16, .18, gold], [.18, .359, ivory], [.359, .448, 0xff8092], [.448, .47, gold]]) {
      const g = new THREE.BufferGeometry();
      const p = [...point(i - 1, r0), ...point(i, r0), ...point(i, r1), ...point(i - 1, r1)];
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      add(g, color);
    }
    if (i % 2) {
      const [x, y] = point(i, .399);
      bead(ivory, x, y, .008, .012, .025, .006, (10 - i) * .102);
    }
  }
  // Cành mai vắt qua nếp quạt.
  rod(rosewood, [-.226, .13, .016], [.014, .288, .016], .008, .004);
  rod(rosewood, [-.072, .234, .016], [.146, .227, .016], .005, .003);
  for (const [x, y, r] of [[-.159, .178, .021], [-.085, .227, .026], [.007, .282, .019], [.108, .23, .022]]) {
    for (let i = 0; i < 5; i++) {
      const a = i * PI * .4;
      bead(silk, x + r * cos(a), y + r * sin(a), .019, r * .8, r * .8, .006);
    }
    bead(gold, x, y, .026, r * .52);
  }
  rod(rosewood, [0, -.11, 0], [0, .07, 0], .021);
  bead(gold, 0, .067, .015, .035);
  bead(jade, 0, .067, .037, .021);
  const prop = finish();
  prop.material.side = THREE.DoubleSide;
  return prop;
}

// Dải lụa đổi hướng chậm dần từ cổ tay xuống đuôi. Tái dùng cùng một lưới trong suốt điệu múa.
function scarf() {
  const rows = 32, columns = [-1, -.85, 0, .85, 1], stride = columns.length;
  const g = new THREE.BufferGeometry(), indices = [], colors = [];
  const positions = new THREE.BufferAttribute(new Float32Array((rows + 1) * stride * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i <= rows; i++) {
    const tint = new THREE.Color(0xffefd5).lerp(new THREE.Color(0xed4279), i / rows);
    for (let j = 0; j < stride; j++) {
      const k = i * stride + j;
      colors.push(...(Math.abs(columns[j]) === 1 ? new THREE.Color(gold) : tint).toArray());
      if (i < rows && j < stride - 1) indices.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
    }
  }
  g.setAttribute('position', positions);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -.5, 0), 1);
  const cloth = new THREE.Mesh(g, std(0xffffff, .63, { vertexColors: true, side: THREE.DoubleSide }));
  function wave(phase) {
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, delay = phase - u * 4;
      const x = -.168 * sin(6.8 * u) + .119 * u * sin(delay);
      const y = -.94 * u + .076 * sin(PI * u) * cos(delay);
      const z = .09 * sin(PI * u) + .09 * u * cos(delay);
      const twist = .79 * sin(delay + 7 * u), width = .026 + .065 * sin(2.1 * u);
      for (let j = 0; j < stride; j++) {
        const w = columns[j] * width;
        positions.setXYZ(i * stride + j, x + w * cos(twist), y - .49 * w * cos(6.8 * u), z + w * sin(twist));
      }
    }
    positions.needsUpdate = true;
    g.computeVertexNormals();
  }
  return { cloth, wave };
}

function performer(id, look, x, z, size, yaw, phase, seated = false) {
  const r = buildFigure(look.robe, id, look);
  put(r.actor, x, 0, z, 0, yaw);
  r.actor.scale.setScalar(size);
  r.lightMat.emissive.set(look.girl ? gold : jade);
  if (seated) {
    r.actor.add(r.chair);
    for (const leg of r.legs) leg.hip.position.z -= .064;
  }
  const pose = { stand: seated ? 0 : 1, moving: false, walkT: 0, phase };
  const left = new THREE.Vector3(), right = new THREE.Vector3(), hands = { left, right };
  const sit = seated ? PI / 2 : 0;
  function poseAt(t, night, lean) {
    const blink = (t * .3 + phase) % 1;
    for (const eye of r.eyes) eye.scale.y = .09 + .91 * THREE.MathUtils.smoothstep(Math.abs(blink - .5), .006, .033);
    r.lightMat.emissiveIntensity = .6 + .63 * night;
    r.body.rotation.x = lean;
    for (const leg of r.legs) {
      leg.hip.rotation.x = -sit - lean;
      leg.knee.rotation.x = sit;
    }
    r.skirt.front.up.rotation.x = -sit - lean;
    r.skirt.front.low.rotation.x = sit;
    r.skirt.back.up.rotation.x = .94 * sit - lean;
    r.skirt.back.low.rotation.x = -sit;
    // updateCloth nhận vị trí tay trong hệ trục án thư. Đàn đặt trên sàn, quạt và sáo đi theo thân.
    for (const p of [left, right]) {
      if (!seated) p.applyQuaternion(r.body.quaternion).add(r.body.position);
      p.z += FIGURE.seatZ;
    }
    r.updateCloth(pose, t, 1, hands);
  }
  return { ...r, left, right, poseAt };
}

export function createTroupe() {
  const harp = performer('lake-zheng', { robe: 0x42c4a3, trim: 0x125860, hair: 'bun', girl: true }, -1.608, -.39, .92, .14, .18, true);
  const lead = performer('lake-song', { robe: 0xee5681, trim: 0x811d50, hair: 'loops', girl: true }, .04, .44, .96, 0, .8);
  const reed = performer('lake-dizi', { robe: 0x62b9e8, trim: 0x253e7d, hair: 'knot' }, 1.535, -.22, .93, -.155, .37);
  const troupe = group(harp.actor, lead.actor, reed.actor);
  const contact = canvasTexture(64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(.5, 'rgba(255,255,255,.53)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const shade = new THREE.MeshBasicMaterial({ color: 0x230e21, map: contact, transparent: true, opacity: .48, depthWrite: false });
  for (const p of [harp, lead, reed]) {
    const plane = p === harp ? new THREE.PlaneGeometry(2, 1.53) : new THREE.PlaneGeometry(1.35, .94);
    p.actor.add(put(new THREE.Mesh(plane, shade), 0, .009, p === harp ? .3 : .07, -PI / 2));
  }
  harp.actor.add(zither());
  const foldingFan = fan(), { cloth, wave } = scarf();
  lead.body.add(foldingFan, cloth);
  const dizi = flute(), pendant = put(tassel(), .75, 0, 0);
  dizi.add(pendant);
  reed.body.add(dizi);
  function update(t, night = 0, verse = t) {
    const beat = t * 2 * PI / .75, bar = beat / 4, phrase = bar / 2;
    harp.head.rotation.set(.115 + .042 * cos(beat / 2), .17 * sin(bar), -.046 * sin(bar));
    harp.left.set(-.31 + .07 * sin(bar), 1.105 - .026 * cos(2 * beat), .528 + .075 * sin(beat / 2));
    harp.right.set(.293 + .083 * sin(bar + .8), 1.104 - .019 * cos(beat + .5), .518 + .076 * sin(bar + .4));
    harp.poseAt(t, night, .148 + .038 * cos(bar));

    lead.actor.rotation.y = .143 * sin(phrase);
    lead.head.rotation.set(-.067 + .058 * sin(bar), .154 * sin(phrase + .6), -.084 * cos(bar));
    const voice=vocalLevel(verse);
    lead.mouth.scale.set(1.13-.25*voice,.79+voice*(2.22+.35*sin(beat)),1);
    lead.right.set(.553 + .048 * cos(phrase), .525 + .21 * cos(bar), .295 + .092 * sin(phrase));
    lead.left.set(-.548 + .032 * sin(phrase), .502 - .136 * sin(bar), .228 + .083 * sin(bar + .42));
    foldingFan.position.copy(lead.right);
    foldingFan.rotation.set(.22 + .16 * sin(bar), .26 * sin(phrase + .8), -.61 + .265 * sin(bar));
    cloth.position.copy(lead.left);
    wave(bar);
    lead.poseAt(t, night, .028 * sin(bar));

    reed.head.rotation.set(.03 + .027 * cos(beat / 2), -.077 + .067 * sin(phrase), -.032 * cos(bar));
    // Lỗ thổi đi theo môi, hai bàn tay bám theo các lỗ bấm trên thân sáo.
    dizi.position.copy(reed.mouth.position).multiply(reed.head.scale);
    dizi.position.z += .034;
    dizi.position.y -= .014;
    dizi.position.applyQuaternion(reed.head.quaternion).add(reed.head.position);
    dizi.rotation.set(0, -.06, -.127 + .044 * sin(bar));
    dizi.quaternion.premultiply(reed.head.quaternion);
    pendant.rotation.z = .127 + .11 * sin(bar + 1);
    reed.left.set(.09, -.043 + .008 * sin(beat), .034).applyQuaternion(dizi.quaternion).add(dizi.position);
    reed.right.set(.423, -.041 + .009 * sin(2 * beat), .027).applyQuaternion(dizi.quaternion).add(dizi.position);
    reed.poseAt(t, night, .039 + .022 * sin(bar + 1));
  }
  update(0);
  return { group: troupe, update };
}
