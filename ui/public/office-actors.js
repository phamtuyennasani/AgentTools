// Chuyển động của nhân vật: rời đôn, đi theo lưới đường, quay mặt, đứng chờ, về chỗ ngồi, và tư thế tay chân đầu.
// Việc nhân vật phải làm gì (mang hồ sơ nào, đi đâu) do office.js quyết định và đưa vào a.jobs dưới dạng generator:
// mỗi lần yield là một bước go / wait / face ở dưới.
import { FIGURE } from '/office-figure.js';

const PI = Math.PI;
const WALK = 3.9; // đơn vị mỗi giây
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const turn = (cur, goal, max) => {
  const d = wrap(goal - cur);
  return Math.abs(d) <= max ? goal : cur + Math.sign(d) * max;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SLIDE = 0.55; // nhân vật trượt ra khỏi mặt đôn chừng này khi đứng dậy, để chân không xuyên qua đôn
const offSeat = (a, yaw, k = 1) => a.seat.clone().add({ x: Math.sin(yaw) * SLIDE * k, y: 0, z: Math.cos(yaw) * SLIDE * k });

// Các bước của một việc. abort: hàm trả true thì bỏ dở ở điểm mốc kế tiếp (dùng cho việc không gấp).
export const go = (to, opts = {}) => ({ type: 'go', to, ...opts });
export const wait = (t, pose = null, abort = null) => ({ type: 'wait', t, pose, abort });
export const face = (at) => ({ type: 'face', at });

export function createActor({ id, label, figure, seat, seatYaw, nav }) {
  const seatKey = nav.addSeat(id, seat);
  const a = {
    id,
    label,
    r: figure,
    g: figure.actor,
    chair: figure.chair,
    nav,
    seat: seat.clone(),
    seatYaw,
    seatKey,
    node: seatKey,
    pos: seat.clone(),
    yaw: seatYaw,
    shoulderTurn: 0,
    swivel: 0, // góc xoay của ghế so với hướng ngồi làm việc
    stand: 0, // 0 = ngồi, 1 = đứng thẳng
    moving: false,
    walkT: 0,
    phase: Math.random() * 6,
    status: 'idle',
    running: 0,
    held: [], // hồ sơ đang cầm trên tay
    jobs: [],
    gen: null,
    step: null,
    pose: null,
    activity: null, // dòng chữ hiện trên thẻ tên khi đang đi làm việc gì đó
    reactUntil: 0,
    lookAt: null,
    reactWave: false,
    reactNod: false,
    bubbleUntil: 0,
    cupUntil: 0,
    restUntil: 0,
  };
  a.g.position.copy(a.pos);
  a.g.rotation.y = a.yaw;
  return a;
}

export const isSeated = (a) => a.stand <= 0 && a.node === a.seatKey;

// Nhân vật khác phản ứng khi có người tới: quay đầu nhìn, vẫy tay, gật đầu.
export function react(a, now, { look = null, wave = false, nod = false, dur = 1.6 } = {}) {
  a.reactUntil = now + dur;
  a.lookAt = look;
  a.reactWave = wave;
  a.reactNod = nod;
}

export function say(a, now, text, dur = 1.9) {
  a.bubbleEl.textContent = text;
  a.bubble.visible = true;
  a.bubbleUntil = now + dur;
}

// Đưa nhân vật về đôn ngay, bỏ hết việc đang làm (dùng khi đổi dữ liệu hoặc quay lại sau khi rời màn hình lâu).
export function resetActor(a) {
  a.gen?.return();
  a.trip?.release(); // Chỗ đã đặt khi chưa chạy generator hoặc đang dùng chế độ giảm chuyển động.
  Object.assign(a, { gen: null, step: null, jobs: [], held: [], node: a.seatKey, yaw: a.seatYaw, shoulderTurn: 0, swivel: 0, stand: 0, moving: false, pose: null, activity: null, reactUntil: 0, cupUntil: 0 });
  a.pos.copy(a.seat);
  a.bubble.visible = false;
}

function* goHome(a) {
  a.activity = a.status==='idle' ? 'về cung' : 'về cung nhận việc';
  yield go(a.seatKey, { abort: () => a.jobs.length > 0 && a.status==='idle' });
  if (a.node === a.seatKey) a.onSeated?.(a);
}

// Chạy một bước; trả true khi bước đã xong.
function runStep(a, s, dt) {
  if (s.type === 'ferry') return s.advance(dt);
  if (s.type === 'wait') {
    if (!s.on) {
      s.on = true;
      s.left = s.t;
    }
    a.pose = s.pose;
    s.left -= dt;
    if (s.left > 0 && !s.abort?.()) return false;
    a.pose = null;
    return true;
  }

  if (s.type === 'face') {
    if (a.stand < 1 || s.abort?.()) return true; // đang ngồi thì chỉ quay đầu
    const goal = yawTo(a.pos, s.at);
    a.yaw = turn(a.yaw, goal, dt * 9);
    return Math.abs(wrap(goal - a.yaw)) < 0.02;
  }

  // go
  if (!s.on) {
    s.on = true;
    const keys = a.nav.route(a.node, s.to);
    s.pts = keys.slice(1).map((k) => ({ k, p: a.nav.point(k) }));
    // đang đứng lệch khỏi điểm mốc (vừa đứng trước kệ chẳng hạn): quay lại điểm mốc trước
    if (a.stand >= 1 && a.pos.distanceToSquared(a.nav.point(a.node)) > 0.01) s.pts.unshift({ k: a.node, p: a.nav.point(a.node) });
    if (s.end) s.pts.push({ k: null, p: s.end });
    s.i = 0;
    s.home = s.to === a.seatKey;
    s.phase = a.stand < 1 ? 'swivel' : 'walk';
    if (!s.pts.length) return true;
    if (s.home) {
      // về ghế: dừng ngay trước mặt ghế, quay lưng lại rồi mới ngồi xuống
      const before = s.pts.length > 1 ? s.pts[s.pts.length - 2].p : a.pos;
      s.pts[s.pts.length - 1] = { k: a.seatKey, p: offSeat(a, yawTo(a.seat, before)) };
    }
  }

  if (s.phase === 'swivel') {
    // xoay ghế về phía lối ra rồi mới đứng dậy, để không đi xuyên qua lưng ghế
    const goal = wrap(yawTo(a.pos, s.pts[0].p) - a.seatYaw);
    a.swivel = turn(a.swivel, goal, dt * 6);
    a.yaw = a.seatYaw + a.swivel;
    if (a.swivel === goal) s.phase = 'rise';
    return false;
  }
  if (s.phase === 'rise') {
    a.stand = Math.min(1, a.stand + dt / 0.32);
    a.pos.copy(offSeat(a, a.seatYaw + a.swivel, a.stand));
    if (a.stand >= 1) s.phase = 'walk';
    return false;
  }
  if (s.phase === 'walk') {
    const tgt = s.pts[s.i];
    const dx = tgt.p.x - a.pos.x;
    const dy = tgt.p.y - a.pos.y;
    const dz = tgt.p.z - a.pos.z;
    const len = Math.hypot(dx, dz);
    const speed = WALK * (s.stroll ? .56 : a.jobs.length || s.fast || s.home && a.status!=='idle' ? 1.52 : 1.14);
    const move = speed * dt;
    a.moving = true;
    a.walkT += dt * speed * 2.05;
    if (len > 0.02) a.yaw = turn(a.yaw, Math.atan2(dx, dz), dt * 11);
    // chặng cuối về ghế: ghế xoay ra đón
    if (s.home && s.i === s.pts.length - 1 && len > 0.25) a.swivel = turn(a.swivel, wrap(yawTo(a.seat, a.pos) - a.seatYaw), dt * 6);
    if (len > move) {
      const k = move / len;
      a.pos.x += dx * k;
      a.pos.y += dy * k;
      a.pos.z += dz * k;
      return false;
    }
    a.pos.copy(tgt.p);
    if (tgt.k) a.node = tgt.k;
    s.i++;
    if (s.i < s.pts.length && !s.abort?.()) return false;
    a.moving = false;
    if (s.i < s.pts.length || !s.home) return true;
    s.phase = 'turn';
    return false;
  }
  if (s.phase === 'turn') {
    s.out ??= yawTo(a.seat, a.pos); // hướng ghế quay ra
    const sw = wrap(s.out - a.seatYaw);
    a.swivel = turn(a.swivel, sw, dt * 6);
    a.yaw = turn(a.yaw, s.out, dt * 11);
    if (a.swivel === sw && a.yaw === s.out) s.phase = 'lower';
    return false;
  }
  if (s.phase === 'lower') {
    a.stand = Math.max(0, a.stand - dt / 0.3);
    a.pos.copy(offSeat(a, s.out, a.stand));
    if (a.stand <= 0) s.phase = 'back';
    return false;
  }
  // back: xoay ghế trở lại bàn
  a.swivel = turn(a.swivel, 0, dt * 6);
  a.yaw = a.seatYaw + a.swivel;
  a.pos.copy(a.seat);
  return a.swivel === 0;
}

// Tiến một khung hình: lấy việc kế tiếp, chạy bước hiện tại, tự về chỗ khi hết việc.
export function driveActor(a, dt) {
  for (let guard = 0; guard < 6; guard++) {
    if (!a.step) {
      if (!a.gen) {
        const job = a.jobs.shift();
        if (job) a.gen = job(a);
        else if (a.node !== a.seatKey || a.stand > 0) a.gen = goHome(a);
        else {
          a.activity = null;
          return;
        }
      }
      let n;
      try {
        n = a.gen.next();
      } catch (e) {
        // một việc hỏng không được làm đứng cả văn phòng: bỏ việc đó, nhân vật tự về chỗ
        console.error(e);
        n = { done: true };
      }
      if (n.done) {
        a.gen = null;
        continue;
      }
      a.step = n.value;
    }
    if (!runStep(a, a.step, dt)) return;
    a.step = null;
  }
}

// Đặt tư thế theo trạng thái hiện tại. t tính bằng giây; wave = 0 khi người dùng tắt chuyển động.
export function poseActor(a, dt, t, wave, work) {
  const r = a.r;
  const st = a.stand;
  const ph = a.phase;
  const ease = (cur, goal, k = 0.16) => cur + (goal - cur) * (wave ? Math.min(1, k * dt * 60) : 1);
  const blink = wave && (t * 0.31 + ph) % 1 > 0.96 ? 0.12 : 1;
  const stride = a.moving ? Math.sin(a.walkT) : 0;
  let armL = -0.2;
  let armR = -0.2;
  let armLz = 0;
  let armRz = 0;
  let headX = 0.1;
  let headY = 0;
  let eye = blink;
  let lean = 0; // thân nghiêng về trước khi vái chào
  const breath = Math.sin(t * 1.86 + ph) * wave;
  const sway = Math.sin(t * 0.76 + ph * 2) * wave;
  const chatting = a.pose === 'talk' || a.pose === 'listen';
  const fan = r.fan && st === 1 && a.status === 'idle' && !a.held.length &&
    (!a.pose || chatting) && t >= a.reactUntil && !a.jobs.length;
  if (r.fan) r.fan.visible = !!fan;
  if (work) {
    headX = work.nod;
    headY = work.look;
    lean = work.tilt;
    // Bàn tay sẽ được đặt theo tọa độ của vật đang cầm sau khi thân đã cúi.
  } else if (st <= 0) {
    if (a.status === 'waiting') {
      // Giơ một tay gọi người đến nhận tấu chương.
      armL = -1.17;
      armR = 0.22;
      armRz = 2.12 + Math.sin(t * 6) * 0.24 * wave;
      headX = -0.18;
      headY = sway * 0.17;
    } else if (t < a.cupUntil) {
      const sip = Math.sin(t * 1.4 + ph) > 0.45;
      armR = sip ? -2.0 : -0.9;
      headX = sip ? -0.12 : 0.12;
    } else {
      armL = -1.15 + breath * .05;
      armR = -.43 + sway * .11;
      armRz = .18;
      headX = .09 + .045 * breath;
      headY = .31 * sway;
    }
  } else {
    headX = .035 + breath * .025;
    if (a.moving) {
      armL = -.12 + stride * .56;
      armR = -.12 - stride * .56;
      armLz = -.04;
      armRz = .04;
    } else {
      // Dáng đứng lệch vai, thả tay dọc tà áo hoặc đặt một tay bên thắt lưng.
      const left = ph < 2, right = ph > 4;
      armL = (left ? -.74 : -.09) + breath * .07;
      armR = (right ? -.78 : -.16) - breath * .08;
      armLz = left ? .28 : -.14 - sway * .05;
      armRz = right ? -.29 : .13 - sway * .05;
      headY = sway * .28;
    }
    if (t < a.cupUntil) armR = -1;
  }

  if (t < a.reactUntil) {
    headX = 0.02;
    if (a.lookAt) headY = clamp(wrap(yawTo(a.pos, a.lookAt) - a.yaw), -1.25, 1.25);
    if (a.reactWave) {
      armR = 0.25;
      armRz = 2.15 + Math.sin(t * 8) * 0.3 * wave;
    }
    if (a.reactNod) headX = 0.14 + Math.sin(t * 9) * 0.14 * wave;
  }
  if (a.held.length) {
    armL = armR = FIGURE.carryArm; // hai tay đỡ chồng hồ sơ trước ngực
    armLz = armRz = 0;
  }
  if (a.pose === 'reach') {
    armR = -1.5;
    armRz = 0;
  } else if (a.pose === 'talk') {
    if (!a.held.length) {
      const gesture = Math.sin(t * 4.3 + ph) * wave;
      armR = -1.28 + gesture * .34;
      armRz = .12 + gesture * .22;
      armL = -.28 + breath * .14;
      armLz = -.16;
    }
    headX = .015 + .068 * Math.sin(t * 6 + ph) * wave;
    headY = sway * .083;
  } else if (a.pose === 'listen') {
    armL = -.18;
    armR = -.28;
    headX = .03 + .23 * Math.max(0, Math.sin(t * 4.6 + ph)) * wave;
    headY = .036 * breath;
  } else if (a.pose === 'bow') {
    // vái chào: cúi người, hai tay chắp trước ngực (đang bưng hồ sơ thì chỉ cúi)
    lean = 0.42;
    headX = 0.24;
    if (!a.held.length) {
      armL = armR = -1.35;
      armLz = .58;
      armRz = -.58;
    }
  } else if (a.pose === 'lookup') headX = -0.5;
  else if (a.pose === 'stretch') {
    armL = armR = 0.2;
    armLz = -2.3;
    armRz = 2.3;
    headX = -0.22;
    eye = 0.12;
  }

  if (fan) {
    armL = a.moving ? -.74 + stride * .17 : (chatting ? -.97 : -1.19) + breath * .12;
    armLz = -.09;
  }

  r.arms[0].rotation.x = ease(r.arms[0].rotation.x, armL);
  r.arms[1].rotation.x = ease(r.arms[1].rotation.x, armR);
  r.arms[0].rotation.z = ease(r.arms[0].rotation.z, armLz, 0.3);
  r.arms[1].rotation.z = ease(r.arms[1].rotation.z, armRz, 0.4);
  r.head.rotation.x = ease(r.head.rotation.x, headX, 0.1);
  // Đứng hơi chếch vai khi trò chuyện, mắt vẫn hướng về người đối diện.
  a.shoulderTurn = ease(a.shoulderTurn, chatting ? -.46 * Math.sin(a.yaw) : 0, .12);
  r.head.rotation.y = ease(r.head.rotation.y, headY - a.shoulderTurn * .45, 0.1);
  r.head.rotation.z = ease(r.head.rotation.z, a.pose === 'listen' ? -.12 : sway * .025);
  r.mouth.scale.y = a.pose === 'talk' ? 1.65 + wave * Math.sin(15 * t + ph) * .73 : 1;
  for (const e of r.eyes) e.scale.y = ease(e.scale.y, eye, 0.35);

  // chân: gập 90 độ khi ngồi, duỗi khi đứng, bước so le khi đi
  const sit = 1 - st;
  const lift = a.moving ? Math.cos(a.walkT) : 0;
  const hipL = (-PI / 2) * sit - stride * 0.6 * st;
  const hipR = (-PI / 2) * sit + stride * 0.6 * st;
  const tilt = (r.body.rotation.x = ease(r.body.rotation.x, lean, 0.14));
  r.legs[0].hip.rotation.x = hipL - tilt; // thân cúi thì chân vẫn đứng thẳng
  r.legs[1].hip.rotation.x = hipR - tilt;
  r.legs[0].knee.rotation.x = (PI / 2) * sit + Math.max(0, lift) * 0.9 * st;
  r.legs[1].knee.rotation.x = (PI / 2) * sit + Math.max(0, -lift) * 0.9 * st;
  r.body.position.y = FIGURE.seatY + (FIGURE.standY - FIGURE.seatY) * st - (a.moving ? Math.abs(stride) * 0.035 : 0);

  // tà áo: ngồi thì tà trước phủ trên đùi rồi buông qua gối, tà sau trải trên mặt đôn rồi rủ xuống; đi thì đung đưa theo chân
  const sk = r.skirt;
  sk.front.up.rotation.x = Math.min(hipL, hipR) * (0.5 + 0.5 * sit) - tilt;
  sk.front.low.rotation.x = (PI / 2) * sit + Math.max(r.legs[0].knee.rotation.x, r.legs[1].knee.rotation.x) * 0.5 * st;
  sk.back.up.rotation.x = (PI / 2) * 0.94 * sit + Math.max(0, hipL, hipR) * 0.6 * st - tilt;
  sk.back.low.rotation.x = (-PI / 2) * sit; // hơi ôm vào chân đôn

  a.g.position.copy(a.pos);
  a.g.rotation.y = a.yaw + a.shoulderTurn;
  a.chair.rotation.y = a.swivel;
  r.cup.visible = t < a.cupUntil;
  if (a.bubble.visible && t > a.bubbleUntil) a.bubble.visible = false;
}
