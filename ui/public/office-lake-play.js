// Ban ngày đá cầu, ban đêm thả đèn trên nhịp giữa cầu đá. Tọa độ tính trong cụm cảnh Tây Hồ.
import * as THREE from 'three';
import { group, put, cyl, mesh, std, canvasTexture } from './office-parts.js';
import { buildFigure, FIGURE } from './office-figure.js';
import { ROOMS } from './office-layout.js';
import { createSkyLanterns } from './office-lake-lanterns.js';

const { smoothstep, clamp, lerp } = THREE.MathUtils;
const PI = Math.PI;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const deck = x => .28 + 1.58 * Math.sin(PI * (x + 4.7) / 12);
const slope = x => Math.atan(1.58 * PI / 12 * Math.cos(PI * (x + 4.7) / 12));

// Năm chiếc lông cong tỏa quanh ống buộc. Mỗi phiến có sống sáng và hai mép khía.
function shuttlecock() {
  const positions = [], colors = [], triangles = [];
  for (const [k, tint] of [0xff3527, 0x13c8c0, 0xffbb15, 0xff5088, 0xfff6cc].entries()) {
    const a = k * 2 * PI / 5;
    const dye = new THREE.Color(tint);
    const shaft = dye.clone().lerp(new THREE.Color(0xfff2b4), .55);
    for (let j = 0; j <= 16; j++) {
      const u = j / 16;
      const radius = .011 + (.106 + .018 * (k % 3)) * u ** 1.6;
      const width = .004 + (.048 + .027 * u) * Math.sin(PI * u ** 1.35) ** .64 * (j % 4 ? 1 : .78);
      for (const side of [-1, -.07, .07, 1]) {
        const edge = Math.abs(side) === 1;
        const r = radius - (edge ? width * .32 : 0);
        const y = .054 + u * (.315 + .026 * (k % 3)) + (edge ? width * .36 : 0);
        const i = positions.length / 3;
        positions.push(r * Math.cos(a) - side * width * Math.sin(a), y, r * Math.sin(a) + side * width * Math.cos(a));
        (edge ? dye : shaft).toArray(colors, i * 3);
        if (j && side !== -1) triangles.push(i-5, i-4, i, i-5, i, i-1);
      }
    }
  }
  const plumes = new THREE.BufferGeometry();
  plumes.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  plumes.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  plumes.setIndex(triangles);
  plumes.computeVertexNormals();
  const brass = std(0xffc344, .32, { metalness: .38, emissive: 0xf68118 });
  const tuft = group(
    mesh(plumes, std(0xffffff, .65, { vertexColors: true, side: THREE.DoubleSide })),
    put(cyl(.048, .035, .064, std(0xdd251c), 12), 0, .067, 0),
    put(cyl(.081, .068, .026, brass, 16), 0, .013, 0),
    put(cyl(.074, .081, .018, std(0x3b2542), 16), 0, .035, 0),
    put(cyl(.054, .053, .013, brass, 12), 0, .09, 0),
  );
  return { tuft, brass };
}

// Vạt áo ngắn đến gối, chỉ hất phần phủ lên đùi đang đá. Giữ nguyên lưới dùng chung của thư phòng.
function fitHem(source) {
  const cloth = source.clone();
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, .157 + (pos.getY(i) - .157) * .66);
  }
  // Hai dáng tâng cầu dùng chung một lưới để nhân vật có thể đổi bên.
  for (const [index, side] of [-1, 1].entries()) {
    const lifted = cloth.morphAttributes.position[index];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), v = 1 - cloth.attributes.uv.getY(i);
      const front = smoothstep(z + side * x * .38, -.03, .25);
      lifted.setXYZ(i, x, lerp(pos.getY(i), .157 - v * .042, front), z + .26 * v * front);
    }
    cloth.setAttribute('position', lifted);
    cloth.computeVertexNormals();
    cloth.morphAttributes.normal[index].copy(cloth.attributes.normal);
  }
  cloth.setAttribute('position', pos);
  cloth.computeVertexNormals();
  return cloth;
}

function player(side, scale, local, shadowMap) {
  const x = 1.3 - side * 1.86;
  let figure;
  function place(next = local) {
    figure = next;
    put(figure.actor, x, deck(x), -41.22, 0, side * .96);
    figure.actor.scale.setScalar(scale);
  }
  place();
  const shadow = put(new THREE.Mesh(new THREE.PlaneGeometry(.95, .56),
    new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false })),
    x, deck(x) + .008, local.actor.position.z);
  shadow.rotation.set(-PI / 2, 0, slope(x), 'ZXY');

  // Cố định từng bàn chân theo độ dốc tại điểm đặt hài. Hai đoạn từ hông đến cổ chân dài bằng nhau.
  const strike = side > 0 ? 1 : 0;
  const makeStance = advance => local.legs.map((leg, index) => {
    const z = index === strike ? advance : -.02;
    const groundX = x + scale * (leg.hip.position.x * Math.cos(.96) + side * z * Math.sin(.96));
    const sole = new THREE.Quaternion().setFromAxisAngle(Z, slope(groundX));
    sole.premultiply(local.actor.quaternion.clone().invert()).multiply(local.actor.quaternion);
    return { index, z, y: (deck(groundX) - deck(x)) / scale + .082, sole };
  });
  // Thả đèn thì đứng ngang hai chân để đầu gối không đẩy qua vạt áo khi nhún.
  const stance = makeStance(.13), resting = makeStance(-.02);
  const hipLocal = new THREE.Vector3();
  const toe = new THREE.Quaternion().setFromAxisAngle(X, -.23);
  const ankle = new THREE.Quaternion();
  const clothState = { stand: 1, moving: false, phase: side, walkT: 0 };

  function plantFeet(kick = 0, extend = 0, hop = 0, spring = 0, feet = stance) {
    const { body, legs } = figure;
    shadow.material.opacity = .51 - 1.28 * spring;
    for (const { index, y, z, sole } of feet) {
      const { hip, knee, foot } = legs[index];
      const lift = index === strike ? kick : 0;
      hipLocal.copy(hip.position).applyQuaternion(body.quaternion).add(body.position);
      const dy = hipLocal.y - y - spring - .1 * hop;
      const dz = z - hipLocal.z - .19 * hop;
      const bend = Math.acos(Math.min(1, Math.hypot(dy, dz) / .72));
      const thigh = lerp(-Math.atan2(dz, dy) - bend, -1.67, lift);
      hip.rotation.x = thigh - body.rotation.x;
      knee.rotation.x = lerp(2 * bend, 1.47 - .98 * extend, lift);
      foot.rotation.set(-thigh - knee.rotation.x + .32 * hop * (1 - lift), 0, 0);
      foot.quaternion.multiply(ankle.slerpQuaternions(sole, toe, lift));
    }
  }

  function expression(t, night, smile) {
    const blink = Math.abs((t + side + 2) % 3.41 - 1.7);
    for (const eye of figure.eyes) eye.scale.y = .09 + .91 * smoothstep(blink, .012, .095);
    figure.mouth.scale.set(1.48, 1.25 + smile, 1);
    figure.lightMat.emissiveIntensity = .58 + .48 * night;
  }

  function pose(t, dt, cheer, point, night) {
    const { actor, body, arms, head, skirt } = figure;
    // dt bằng 0 khi mu giày chạm đế cầu. Nhún lấy đà, co gối rồi mới duỗi cẳng chân.
    const dip = 1 - smoothstep(Math.abs(dt + .24), 0, .19);
    const kick = smoothstep(dt, -.3, -.025) * (1 - smoothstep(dt, .085, .42));
    const extend = smoothstep(dt, -.14, .045) * (1 - smoothstep(dt, .125, .37));
    const hop = Math.max(0, 1 - ((dt - .025) / .195) ** 2);
    const spring = .19 * hop + .095 * cheer;
    const sway = Math.sin(t * 4.2 + side) * (1 - kick);
    body.position.set(0, .684 - .093 * dip + spring + .013 * sway, .035 + .044 * kick);
    body.rotation.x = .065 + .17 * dip - .235 * kick + .038 * sway;
    plantFeet(kick, extend, hop, spring);
    for (let i = 0; i < arms.length; i++) {
      const s = i ? 1 : -1;
      const open = .34 + .06 * sway + .77 * kick + cheer * (1.72 + .15 * Math.sin(t * 18));
      arms[i].rotation.set(-.29 - .43 * dip + s * side * .83 * kick, 0, s * open);
    }
    const pitch = Math.atan2(point.y - actor.position.y - (body.position.y + 1) * scale, Math.abs(point.x - x));
    head.rotation.set(-body.rotation.x - .1 - clamp(pitch * .72, -.48, .44), side * .18, side * (.06 + .11 * kick));
    expression(t, night, .91 * kick + 1.65 * cheer);
    figure.updateCloth(clothState, t, 1);
    skirt.panel.rotation.x = -.28 * body.rotation.x;
    skirt.panel.morphTargetInfluences[strike] = kick;
    skirt.front.up.rotation.x = -.29 - 1.13 * kick;
    skirt.back.up.rotation.x = .15 + .31 * hop;
  }

  const facing = local.actor.quaternion.clone().invert();
  const lamp = new THREE.Vector3();
  const hands = { left: new THREE.Vector3(), right: new THREE.Vector3() };
  function raiseLantern(t, night, { center, lift, release, watch, hold }) {
    const { actor, body, head, skirt } = figure;
    const breath = Math.sin(t * 2.15 + side);
    const grip = hold * (1 - release);
    const raised = lift * grip;
    // Khi đèn vừa rời tay, mở hai tay ra hai phía rồi mới hạ xuống.
    const spread = Math.sin(PI * release);
    const gather = Math.sin(PI * hold);
    body.position.set(0, .668 + .04 * raised - .02 * gather + .007 * breath, .04);
    body.rotation.x = .052 - .15 * raised - .086 * watch + .094 * gather + .01 * breath;
    plantFeet(0, 0, 0, 0, resting);
    lamp.copy(center).sub(actor.position).applyQuaternion(facing);
    const tilt = .29 - .55 * raised;
    head.rotation.set(-body.rotation.x + lerp(tilt, -.62, watch),
      side * (-.11 + .19 * watch), side * (.045 + .024 * breath));
    expression(t, night, .28 * raised + .46 * watch);

    // Đổi tâm đèn từ hệ cầu sang hệ bàn tay của updateCloth. Chặn tầm với sau lúc buông.
    for (const s of [-1, 1]) {
      const palm = s < 0 ? hands.left : hands.right;
      const x = clamp(lamp.x, -.11, .11) + s * .208;
      const y = Math.min(lamp.y, 1.57) - .225 - .045 * lift;
      const z = Math.min(lamp.z, .59) - .123;
      palm.set(
        lerp(s * .355, x / scale, grip) + s * .16 * spread,
        lerp(.81 + .012 * breath, y / scale, grip) + .17 * spread,
        FIGURE.seatZ + lerp(.18 + .026 * breath, z / scale, grip) + .09 * spread,
      );
    }
    figure.updateCloth(clothState, t, .74, hands);
    skirt.front.up.rotation.x = -.12 - .07 * raised;
    skirt.back.up.rotation.x = .09 + .025 * breath;
  }
  // Đo một lần trước khi cụm cảnh nhận phép dịch của hồ.
  pose(0, 0, 0, local.actor.position, 0);
  const contact = local.legs[strike].foot.localToWorld(new THREE.Vector3(0, .03, .104));
  return { get actor() { return figure.actor; }, id: null, shadow, pose, raiseLantern, contact, place };
}

export function createShuttleGame() {
  const guests = new Map(), hems = new Map(), owned = new Set();
  function reflect(o) {
    o.layers.enable(1);
    o.castShadow = false;
  }
  function prepare(figure) {
    const { actor, skirt, lightMat } = figure;
    const source = skirt.panel.geometry;
    if (!hems.has(source)) hems.set(source, fitHem(source));
    skirt.panel.geometry = hems.get(source);
    lightMat.emissive.setHex(0xffc44b);
    owned.add(lightMat);
    actor.traverse(o => {
      reflect(o);
      if (!o.isMesh) return;
      // Gấm và lưới ghép theo khớp thuộc riêng từng người. Giữ lại vật liệu và hình khối chung của cung.
      if (o.geometry.hasAttribute('color')) owned.add(o.geometry);
      if (o.material.map) owned.add(o.material).add(o.material.map);
    });
    return figure;
  }
  const shade = canvasTexture(64, 64, c => {
    const ink = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    ink.addColorStop(0, '#281d21');
    ink.addColorStop(1, '#281d2100');
    c.fillStyle = ink;
    c.fillRect(0, 0, 64, 64);
  });
  const local = (robe, outfit) => prepare(buildFigure(robe, 'lake-player', { ...outfit, sport: true }));
  const left = player(1, .71, local(0xf26a62, { trim: 0x9c2345, hair: 'twin', girl: true }), shade);
  const right = player(-1, .74, local(0x29acb5, { trim: 0x193c66, hair: 'knot', band: true }), shade);
  const { tuft, brass } = shuttlecock();
  const root = group(left.actor, right.actor, left.shadow, right.shadow, tuft);
  root.traverse(reflect);
  const lanterns = createSkyLanterns();
  root.add(lanterns.group);
  owned.add(shade);
  for (const { shadow } of [left, right]) owned.add(shadow.geometry).add(shadow.material);
  tuft.traverse(o => {
    if (o.isMesh) owned.add(o.material);
    if (o.geometry?.hasAttribute('color')) owned.add(o.geometry);
  });
  const flights = [1.14, 1.22, 1.11, 1.35, 1.16, 1.19];
  const period = flights.reduce((a, b) => a + b);
  let time = 0, dusk = 0;
  function update(t, night = 0, lanternMode = night >= .5) {
    time = t;
    dusk = night;
    tuft.visible = !lanternMode;
    lanterns.group.visible = lanternMode;
    if (lanternMode) {
      lanterns.update(t);
      left.raiseLantern(t, night, lanterns.pose(0));
      right.raiseLantern(t, night, lanterns.pose(1));
      return;
    }
    // Đặt khung hình tĩnh ngay sau cú đá. Cùng gia tốc rơi cho cả đường chuyền thấp lẫn bổng.
    let elapsed = (t + .165) % period, i = 0;
    while (elapsed >= flights[i]) elapsed -= flights[i++];
    const from = i % 2 ? right : left, to = i % 2 ? left : right;
    const duration = flights[i], u = elapsed / duration;
    tuft.position.lerpVectors(from.contact, to.contact, u);
    tuft.position.y += .5 * 9.81 * elapsed * (duration - elapsed);
    const tilt = .23 * (1 - 2 * u) + .88 * Math.sin(PI * u) * (1.31 - .95 * u);
    tuft.rotation.set(-.13 + .15 * Math.sin(2 * PI * u), 7 * t, (i % 2 ? -1 : 1) * tilt, 'ZXY');
    brass.emissiveIntensity = .26 + .67 * night;
    const cheer = i === 3 ? 1 - smoothstep(Math.abs(u - .5), .065, .27) : 0;
    from.pose(t, elapsed, cheer, tuft.position, night);
    to.pose(t, elapsed - duration, cheer, tuft.position, night);
  }
  function replace(slot, id) {
    if (id && !guests.has(id)) guests.set(id, prepare(buildFigure(ROOMS[id].tint, id, { sport: true })));
    slot.place(guests.get(id));
    slot.id = id;
    root.add(slot.actor);
  }
  function setVisitors(leftId, rightId) {
    if (!Object.hasOwn(ROOMS, leftId)) leftId = null;
    if (!Object.hasOwn(ROOMS, rightId) || rightId === leftId) rightId = null;
    if (left.id === leftId && right.id === rightId) return;
    // Gỡ cả hai trước khi đổi chỗ. Mỗi agent chỉ có một mô hình, kể cả khi chơi cả hai bên.
    if (left.id !== leftId) root.remove(left.actor);
    if (right.id !== rightId) root.remove(right.actor);
    if (left.id !== leftId) replace(left, leftId);
    if (right.id !== rightId) replace(right, rightId);
    update(time, dusk, lanterns.group.visible);
  }
  function visitor(id) {
    const actor = guests.get(id)?.actor;
    return actor?.parent === root ? actor : null;
  }
  function dispose() {
    lanterns.dispose();
    root.clear();
    for (const item of owned) item.dispose();
    for (const geometry of hems.values()) geometry.dispose();
    owned.clear();
    hems.clear();
    guests.clear();
  }
  update(0);
  return { group: root, update, setVisitors, visitor, dispose };
}
