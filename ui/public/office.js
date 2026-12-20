// Hoàng cung Tây Hồ. Dữ liệu nghiệp vụ quyết định trạng thái nhân vật và hồ sơ.
// Mỗi cung có mặt ngoài, nội thất và cửa riêng nối với lưới đường hoa viên.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as P from '/office-parts.js';
import { buildFigure, FIGURE } from '/office-figure.js';
import { createNav, STATION_NAV, TRAY_NAV, REPORT_SPOTS, STROLLS } from '/office-nav.js';
import { SCALE as S, ROOMS as DESKS, TRAY_POS, toHall, fromHall } from '/office-layout.js';
import { buildEstate } from '/office-estate.js';
import { createRelief } from '/office-relief.js';
import { portraits } from '/office-portraits.js';
import { createDeskWork } from '/office-work.js';
import { createConversations } from '/office-conversations.js';
import { createGuards } from '/office-guards.js';
import { createBreeze } from '/office-breeze.js';
import { buildLake } from '/office-lake.js';
import { lakeView } from '/office-lake-festival.js';
import { createOutings, occupied, onBridge } from '/office-outings.js';
import { addLandings, createFerry } from '/office-ferry.js';
import { createActor, driveActor, poseActor, resetActor, isSeated, react, say, go, wait, face } from '/office-actors.js';

const { C } = P;
const PI = Math.PI;
const FOLDERS = [0xb53421,0x285990,0x19795c,0xad375b,0x5a4089,0x18776e,0xbd8224,0x713723]; // Màu gấm từng cuộn chiếu.

const TRAYS = {
  inbox: { pos: TRAY_POS.inbox, label: 'Việc mới', build: P.buildSideTable, labelY: 1.35 },
  queue: { pos: TRAY_POS.queue, label: 'Chờ code', build: P.buildSideTable, labelY: 1.35 },
  user: { pos: TRAY_POS.user, label: 'Chờ bạn', build: P.buildPedestal, labelY: 1.35 },
  done: { pos: TRAY_POS.done, label: 'Đã xong', build: P.buildShelf, labelY: 1.67 },
};
const TRAY_TEXT = {
  inbox: (w) => `trả ${w} về khay việc mới`,
  queue: (w) => `xếp ${w} vào hàng chờ code`,
  user: (w) => `mang ${w} ra chờ bạn`,
  done: (w) => `cất ${w} lên kệ`,
};

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const what = (list) => (list.length > 1 ? `${list.length} hồ sơ` : (list[0]?.label ?? 'hồ sơ'));

function label(text, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  return new CSS2DObject(el);
}

export async function createOffice(container, { onSelect, onActivity } = {}) {
  // Chữ vẽ lên thảm và bảng tiến độ cần font đã nạp xong.
  await Promise.all(['500', '600', '700'].map((w) => document.fonts.load(`${w} 32px "Be Vietnam Pro"`, 'Đã ờ ệ ữ'))).catch(() => {});

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let needsFrame = true;
  const invalidate = () => { needsFrame = true; };
  const crewOn = !reduce; // Khi giảm chuyển động, cập nhật vị trí đứng hoặc ngồi ngay.
  const scene = new THREE.Scene();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = THREE.NeutralToneMapping; // giữ màu thật của thảm và ghế, không bạc màu ở vùng sáng
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  container.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  labels.domElement.className = 'office-labels';
  container.appendChild(labels.domElement);

  // Ánh sáng: môi trường mềm + nắng ấm từ phía trước bên trái + một đèn phụ lạnh.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  const ambient = new THREE.HemisphereLight(0xfff8e4, 0xd6ae9a, 0.84);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.34);
  sun.position.set(-37.8, 45, 30.6);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 49, bottom: -49, near: 1, far: 130 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xd9e8ff, 0.55);
  fill.position.set(18, 12, -6);
  scene.add(fill);
  for(const light of [ambient,sun,fill])light.layers.enable(1);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 680);
  const target = new THREE.Vector3(0,3.38,0);
  const direction = (az, el) => new THREE.Vector3(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(120);
  camera.position.copy(target).add(direction(0.115,0.663));
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enableDamping = !reduce;
  controls.dampingFactor = 0.115;
  controls.minPolarAngle = 0.48;
  controls.maxPolarAngle = 1.43;
  controls.minAzimuthAngle = -0.99;
  controls.maxAzimuthAngle = 0.99;
  controls.minZoom = 0.7;
  controls.maxZoom = 32;
  controls.screenSpacePanning = false;
  controls.addEventListener('change',invalidate);
  controls.update();

  const estate = new THREE.Group();
  scene.add(estate);
  const room = buildEstate(estate,glow);
  const breeze = createBreeze(estate,room.flowerSpots);
  const guards = createGuards(estate, DESKS);
  const halo = new THREE.SpriteMaterial({
    map: P.canvasTexture(128,128,(g)=>{
      const gradient=g.createRadialGradient(64,64,0,64,64,64);
      for(const [at,alpha] of [[0,0.96],[0.22,0.5],[0.48,0.14],[1,0]]) gradient.addColorStop(at,`rgba(255,166,62,${alpha})`);
      g.fillStyle=gradient;
      g.fillRect(0,0,128,128);
    }),
    opacity:0.09, blending:THREE.AdditiveBlending, depthWrite:false,
  });
  function glow(size, x, y, z) {
    const light = new THREE.Sprite(halo);
    light.scale.set(size,size,1);
    light.position.set(x,y,z);
    return light;
  }
  for (const flame of room.flames) {
    if(!flame.isInstancedMesh) {
      flame.add(glow(2.1,0,0,.18));
      continue;
    }
    const matrix=new THREE.Matrix4(), center=new THREE.Vector3();
    for(let i=0;i<flame.count;i++){
      flame.getMatrixAt(i,matrix);
      center.setFromMatrixPosition(matrix);
      flame.add(glow(2.69,center.x,center.y,center.z+.29));
    }
  }
  const drawLake = buildLake(scene,glow);
  addLandings(estate,glow);
  const ferries=[];
  const nav = createNav();

  const pickables = [];
  let album;
  const stations = new Map(); // id -> bàn làm việc + nhân vật
  const trays = {};
  for (const [key, t] of Object.entries(TRAYS)) {
    const tray = t.build();
    tray.group.position.set(t.pos[0], 0.02, t.pos[1]);
    tray.group.scale.setScalar(key==='user'?.78:key==='done'?1.1:S);
    estate.add(tray.group);
    const l = label(t.label, `office-tray is-${key}`);
    l.position.set(0, t.labelY, 0);
    l.element.innerHTML = `<svg aria-hidden="true"><use href="#i-${key}"/></svg><span>${t.label} · </span><b></b>`;
    tray.badge = l;
    l.visible = false;
    tray.group.add(l);
    trays[key] = tray;
  }

  const selRing = new THREE.Mesh(new THREE.RingGeometry(2.21, 2.24, 72), new THREE.MeshBasicMaterial({ color: 0xffd97e, transparent: true, opacity: 0.74, side: THREE.DoubleSide }));
  selRing.rotation.x = -PI / 2;
  selRing.visible = false;
  estate.add(selRing);

  let tNow = performance.now() / 1000; // giờ của khung hình hiện tại, tính bằng giây
  const outings=createOutings(()=>tNow,reduce);
  const timers = []; // việc hẹn giờ ngắn trong cảnh (câu đáp lại, hồ sơ biến mất...)
  const later = (sec, fn) => timers.push({ at: tNow + sec, fn });
  const speak = (a, text, dur) => say(a, tNow, text, dur);
  const contact=new THREE.MeshBasicMaterial({
    color:0x412617,transparent:true,depthWrite:false,opacity:.52,
    map:P.canvasTexture(64,64,c=>{
      const g=c.createRadialGradient(32,32,2,32,32,31);
      g.addColorStop(0,'#fff');g.addColorStop(.48,'#ffffffad');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,64,64);
    })
  });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const relief = createRelief();
  relief.group.position.set(4.88,.045,-6.72);
  estate.add(relief.group);
  const carving = new THREE.Mesh(new THREE.BoxGeometry(3.68,3.8,1.4),hitMat);
  carving.position.y = 1.84;
  carving.userData = {type:'register'};
  relief.group.add(carving);
  pickables.push(carving);
  const seal = document.createElement('button');
  seal.className = 'relief-tag';
  seal.type = 'button';
  seal.setAttribute('aria-controls','register');
  seal.setAttribute('aria-haspopup','dialog');
  seal.setAttribute('aria-label','Phù điêu rồng ngọc · Mở sổ trực hoàng cung');
  seal.innerHTML = '<svg aria-hidden="true"><use href="#i-register"/></svg>Sổ trực';
  seal.onclick = () => onSelect?.(carving.userData);
  const plaque = new CSS2DObject(seal);
  plaque.position.set(0,4.01,-.46);
  plaque.center.y = 1;
  relief.group.add(plaque);
  function illuminate(on) {
    if(on===seal.classList.contains('is-lit')) return;
    seal.classList.toggle('is-lit',on);
    invalidate();
  }
  seal.onpointerenter = seal.onfocus = () => illuminate(true);
  seal.onpointerleave = seal.onblur = () => illuminate(false);

  const speechPoint = new THREE.Vector3();
  // Dịch hộp thoại vào trong mép màn hình, giữ đuôi hộp hướng về người nói.
  function placeSpeech() {
    const x = speechPoint.setFromMatrixPosition(this.matrixWorld).project(camera).x;
    this.element.style.setProperty('--speaker-x', ((x+1)*50).toFixed(2)+'vw');
    this.element.style.visibility = Math.abs(x)>1 ? 'hidden' : '';
  }

  function addStation(m) {
    const cfg = DESKS[m.id];
    const ws = P.buildWorkstation(m.id, cfg.tint, { wide: cfg.wide, screen: cfg.screen, flip: cfg.flip });
    ws.group.position.set(cfg.pos[0], cfg.base+0.05, cfg.pos[1]);
    ws.group.rotation.y = cfg.rot;
    ws.group.scale.setScalar(S);
    estate.add(ws.group);
    ws.group.updateMatrixWorld(true);

    // Đôn gắn với bàn; nhân vật đứng riêng trong cảnh (không gắn vào bàn) để đi lại được.
    const figure = buildFigure(cfg.tint, m.id);
    const seat = new THREE.Vector3(0, 0, FIGURE.seatZ);
    figure.chair.position.copy(seat);
    ws.group.add(figure.chair);
    figure.actor.scale.setScalar(S);
    // Tách nhân vật khỏi cụm cung để khách chờ ở thủy tạ vẫn hiện khi ẩn các đảo.
    scene.add(figure.actor);
    const actor = createActor({ id: m.id, label: m.label, figure, seat: ws.group.localToWorld(seat.clone()), seatYaw: cfg.rot, nav });
    actor.restUntil = tNow + 3 + Math.random() * 18;
    actor.onSeated = settle;
    actor.shadow=P.put(new THREE.Mesh(new THREE.PlaneGeometry(1.94,1.21),contact),0,0,0,-PI/2);
    actor.slide=new THREE.Vector3();
    estate.add(actor.shadow);

    // Thẻ tên và bong bóng lời thoại đi theo nhân vật.
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'office-tag';
    el.innerHTML = '<b></b><span></span>';
    el.querySelector('b').textContent = cfg.title;
    el.dataset.agent=m.id;
    el.setAttribute('aria-description',m.role);
    el.setAttribute('aria-label', cfg.title+' · '+m.label);
    el.addEventListener('click', () => onSelect?.({ type: 'agent', id: m.id, follow:false }));
    const tag = new CSS2DObject(el);
    // Biển tên gắn với cung, lời thoại đi theo nhân vật.
    const palace=room.palaces.get(m.id);
    // Biển tên nửa trước đặt ở bến, để lộ cả nhịp cầu và mái cung phía sau.
    if(cfg.pos[1]>0) {
      const offset=m.id==='block-tester'?1.7:cfg.pos[1]>20?Math.sign(cfg.pos[0])*1.75:0;
      const [u,v]=toHall(cfg,cfg.pos[0]+offset,cfg.pos[1]+7.65);
      tag.position.set(u,-cfg.base,v);
      tag.center.y=.3;
    } else {
      tag.position.set(0,palace.userData.crestHeight+.54,0);
      tag.center.y=1;
    }
    palace.add(tag);
    actor.bubble = label('', 'office-bubble');
    actor.bubbleEl = actor.bubble.element;
    actor.bubbleEl.dataset.speaker = m.id;
    actor.bubble.center.y = 1;
    actor.bubble.onBeforeRender = placeSpeech;
    actor.bubble.position.set(0, FIGURE.seatY + FIGURE.bubbleY, 0);
    actor.bubble.visible = false;
    figure.actor.add(actor.bubble);

    // Vùng bấm: một hộp quanh bàn và một hộp quanh nhân vật.
    const deskHit = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.5, 1.5), hitMat);
    deskHit.position.set(0, 0.75, 0);
    const bodyHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.95), hitMat);
    bodyHit.position.set(0, 0.35, 0.05);
    deskHit.userData = { type: 'agent', id: m.id, follow:false };
    bodyHit.userData = { type: 'agent', id: m.id, follow:true };
    ws.group.add(deskHit);
    figure.body.add(bodyHit);
    const roomHit = new THREE.Mesh(new THREE.BoxGeometry(cfg.wide?11.5:8.2,palace.userData.crestHeight-.55,6.5),hitMat);
    roomHit.position.set(0,palace.userData.crestHeight/2,-0.24);
    roomHit.userData = deskHit.userData;
    room.palaces.get(m.id).add(roomHit);
    pickables.push(deskHit, bodyHit, roomHit);

    ws.group.traverse((o) => o.userData.flame !== undefined && room.flames.push(o));
    const guest=document.createElement('button');
    guest.type='button';
    guest.className='lake-guest';
    guest.hidden=true;
    guest.dataset.guest=m.id;
    guest.textContent=cfg.name;
    guest.onclick=()=>onSelect?.({type:'agent',id:m.id,follow:true});
    container.appendChild(guest);
    stations.set(m.id, { ...ws, deskWork:createDeskWork(ws.worktop), figure, el, guest, actor, yaw: cfg.rot, tagText: null, tasks: 0 });
  }

  function applyAgent(v, m) {
    const a = v.actor;
    a.status = m.status;
    a.running = m.running || 0;
    v.tasks = a.taskCount = m.tasks.length;
    const on = m.status !== 'idle';
    const col = m.status === 'waiting' ? C.wait : m.status === 'working' ? C.work : C.idle;
    // trạng thái hiện ở món trang sức của nhân vật (ngọc trên mũ, đầu trâm, ngọc bội) và miếng ngọc sau bức bình để bàn
    const r = v.figure;
    r.lightMat.emissive.setHex(col);
    r.lightMat.emissiveIntensity = on ? 1.7 : 0.12;
    v.backMat.emissive.setHex(col);
    v.backMat.emissiveIntensity = on ? 1.7 : 0.12;
    // mặt giấy của bức bình: đang làm thì sáng lên như đèn lồng, rảnh thì tối lại
    v.screenMat.emissiveIntensity = on ? 0.6 : 0.02;
    v.screenMat.color.setHex(on ? 0xffffff : 0x7a7064);
    r.spinner.visible = a.running > 0;
    v.el.dataset.status = m.status;
    v.el.dataset.running = m.running ? 'true' : 'false';
  }

  // Dòng chữ trên thẻ tên: đang đi làm gì thì ghi việc đó, còn không thì ghi trạng thái thật.
  function tagText(v) {
    const a = v.actor;
    if (a.activity) return a.activity;
    const n = v.tasks;
    return a.status === 'waiting' ? `${n} việc chờ bạn` : a.status === 'working' ? (n > 1 ? `${n} việc` : 'đang làm') : 'rảnh';
  }

  // ---------- hồ sơ ----------

  const tickets = new Map(); // id -> hồ sơ có trong dữ liệu
  const ghosts = new Set(); // hồ sơ đã rời dữ liệu nhưng còn trong cảnh: đang được mang đi báo cáo, hoặc đang mờ dần
  const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
  let model = null;
  let sceneKey = null;
  let waitingCount = 0;
  let inited = false;


  function slotFor(desk, i) {
    const st = stations.get(desk) ?? trays[desk] ?? trays.inbox;
    const p = st.group.localToWorld(st.slot(i));
    const wobble = (((i * 37) % 7) - 3) * 0.03;
    const q = st.upright ? quat(0, 0, PI / 2) : quat(0, (st.yaw ?? 0) + wobble, 0);
    return { p, q };
  }

  function folderColor(t, index) {
    if (t.status === 'blocked') return C.stop;
    if (t.status === 'waiting') return C.wait;
    if (t.kind === 'page') return 0xbd8427;
    return FOLDERS[index % FOLDERS.length];
  }

  // f.at: hồ sơ đang thật sự nằm ở đâu trong cảnh. f.desk: nơi dữ liệu nói nó phải ở. Lệch nhau thì phải có người mang đi.
  function makeFolder(t, at) {
    const f = P.buildFolder();
    Object.assign(f, { id: t.id, label: t.label, at, desk: t.desk, job: null, heldBy: null, gone: false, placed: false, born: performance.now(), dying: 0, vanishing: false, t0: 0, since: 0 });
    f.group.scale.setScalar(0.001);
    f.group.userData = { type: 'ticket', id: t.id };
    estate.add(f.group);
    pickables.push(f.group);
    return f;
  }

  function fly(f, quick = false) {
    f.fromP = f.group.position.clone();
    f.fromQ = f.group.quaternion.clone();
    const d = f.fromP.distanceTo(f.toP);
    f.dur = quick ? 420 : Math.min(1100, 300 + d * 85);
    f.arc = quick ? 0.3 : d < 0.4 ? 0 : Math.min(2.6, 0.2 + d * 0.11);
    f.t0 = performance.now();
  }

  // Xếp lại chỗ nằm của mọi hồ sơ. Hồ sơ đang được mang thì giữ chỗ sẵn ở nơi đến; hồ sơ chờ người tới lấy thì nằm yên chỗ cũ.
  function relayout() {
    const count = {};
    const place = (f, where) => {
      const i = (count[where] = (count[where] ?? -1) + 1);
      const { p, q } = slotFor(where, i);
      if (!f.placed) {
        f.group.position.copy(p);
        f.group.quaternion.copy(q);
        Object.assign(f, { toP: p, toQ: q, placed: true, t0: 0 });
        return;
      }
      if (f.toP.distanceToSquared(p) < 1e-6 && f.toQ.angleTo(q) < 1e-3) return;
      f.toP = p;
      f.toQ = q;
      if (!f.heldBy) fly(f);
    };
    for (const g of ghosts) if (!g.heldBy && !g.dying && !g.vanishing) place(g, g.at);
    for (const t of model?.tickets ?? []) {
      const f = tickets.get(t.id);
      if (f) place(f, f.heldBy ? f.desk : f.at);
    }
  }

  function hold(a, f) {
    f.heldBy = a;
    a.held.push(f);
    f.fromP = f.group.position.clone();
    f.fromQ = f.group.quaternion.clone();
    f.grab = performance.now();
    f.t0 = 0;
  }
  function letGo(a, f) {
    a.held.splice(a.held.indexOf(f), 1);
    f.heldBy = null;
    f.job = null;
  }
  // Đặt các hồ sơ đang cầm xuống nơi đến.
  function putDown(a, list, where) {
    for (const f of list) {
      letGo(a, f);
      f.at = where;
    }
    relayout();
    for (const f of list) fly(f, true);
    for (const f of list) plan(f); // dữ liệu đã đổi tiếp trong lúc mang: xếp luôn chuyến kế
  }
  // Hồ sơ của việc đã kết thúc: đặt lên bàn điều phối rồi biến mất.
  function vanish(a, f) {
    letGo(a, f);
    f.vanishing = true;
    f.toP = stations.get('orchestrator').group.localToWorld(new THREE.Vector3(0, P.T + 0.12, 0.3));
    f.toQ = quat(0, 0, 0);
    fly(f, true);
    later(0.42, () => (f.dying = performance.now()));
  }
  // Nhân vật vừa ngồi xuống: hồ sơ còn trên tay là của chính họ, đặt lên bàn.
  function settle(a) {
    for (const f of a.held.filter((x) => x.gone)) {
      letGo(a, f);
      f.dying = performance.now();
    }
    const mine = [...a.held];
    if (mine.length) putDown(a, mine, a.id);
  }

  // ---------- ai mang hồ sơ nào ----------

  const boss = () => stations.get('orchestrator').actor;
  const spotOf = (desk) => (stations.has(desk) ? STATION_NAV[desk].visit : TRAY_NAV[desk]);
  const nearest = (a, keys) => keys.reduce((best, k) => (nav.distance(a.node, k) < nav.distance(a.node, best) ? k : best));

  // Hồ sơ nằm trên bàn agent nào thì agent đó mang đi. Hồ sơ nằm ở khay mà giao cho một agent thì điều phối đi lấy và giao.
  function carrierFor(f) {
    if (stations.has(f.at)) return stations.get(f.at).actor;
    if (!f.gone && stations.has(f.desk)) return boss();
    return null;
  }
  function plan(f) {
    if (f.heldBy || f.job || f.dying || f.vanishing) return;
    if (!f.gone && f.at === f.desk) return;
    const a = crewOn ? carrierFor(f) : null;
    if (!a) {
      // khay sang khay, hoặc người dùng tắt chuyển động: hồ sơ tự bay sang
      if (f.gone) f.dying = performance.now();
      else f.at = f.desk;
      return;
    }
    f.job = a;
    f.since = tNow;
    queueCarry(a);
  }
  function queueCarry(a) {
    if (a.carryQueued) return;
    a.carryQueued = true;
    a.jobs.push(carry);
  }

  function reportText(list) {
    const f = list[0];
    const w = what(list);
    if (f.gone) return `Báo cáo: ${w} xong`;
    if (f.desk === 'user') return f.ticket?.status === 'blocked' ? `Báo cáo: ${w} bị kẹt` : `Báo cáo: ${w} cần bạn duyệt`;
    if (f.desk === 'done') return `Báo cáo: ${w} đã đạt`;
    return `Báo cáo: ${w} xong`;
  }

  // Một chuyến mang hồ sơ: lấy hồ sơ → (ghé bàn điều phối báo cáo nếu việc rời khỏi tay các agent) → đặt xuống nơi đến.
  // Nơi đến đọc lại ở từng chặng, nên dữ liệu đổi giữa đường thì người mang đi tiếp tới chỗ mới.
  function* carry(a) {
    a.carryQueued = false;
    const pending = () => [...ghosts, ...tickets.values()].filter((f) => f.job === a && !f.heldBy && !f.dying);
    const first = pending()[0];
    if (!first) return;
    const from = first.at;
    const own = from === a.id;
    const wanted = () => pending().filter((f) => f.at === from && (f.gone || f.desk !== f.at));

    if (!own || !isSeated(a)) {
      // hồ sơ nằm ở khay, hoặc ở bàn mình nhưng mình đang đi vắng: tới tận nơi lấy
      a.activity = `đi lấy ${what(wanted())}`;
      yield go(own ? STATION_NAV[a.id].visit : TRAY_NAV[from]);
      yield face(slotFor(from, 0).p);
    }
    for (const f of pending()) if (f.at === from && !f.gone && f.desk === f.at) f.job = null; // đã được trả về chỗ cũ trong lúc đi
    const take = wanted();
    if (take.length) {
      for (const f of take) hold(a, f);
      relayout();
      yield wait(0.4, isSeated(a) ? null : 'reach');

      const reportable = () => a.held.filter((f) => f.gone || TRAY_NAV[f.desk]);
      if (a.id !== 'orchestrator' && reportable().length) {
        a.activity = 'đi báo cáo';
        const b = boss();
        yield go(nearest(a, REPORT_SPOTS));
        yield face(b.seat);
        const list = reportable();
        if (list.length) {
          speak(a, reportText(list), 2.3);
          if (isSeated(b)) {
            react(b, tNow, { look: a.pos, nod: true, dur: 2 });
            later(1, () => isSeated(b) && speak(b, 'Đã rõ', 1.3));
          }
          yield wait(0.9, 'bow'); // cúi chào khi trình hồ sơ
          yield wait(0.9, 'talk');
          for (const f of a.held.filter((x) => x.gone)) vanish(a, f);
        }
      }

      for (let guard = 0; a.held.length && guard < 8; guard++) {
        for (const f of a.held.filter((x) => x.gone)) {
          // việc bị xoá khỏi dữ liệu trong lúc đang mang
          letGo(a, f);
          f.dying = performance.now();
        }
        const dests = [...new Set(a.held.map((f) => f.desk))].filter((d) => d !== a.id);
        if (!dests.length) break; // chỉ còn hồ sơ của chính mình: mang về bàn
        const dest = dests.reduce((best, d) => (nav.distance(a.node, spotOf(d)) < nav.distance(a.node, spotOf(best)) ? d : best));
        const list = () => a.held.filter((f) => !f.gone && f.desk === dest);
        const w = what(list());
        const other = stations.get(dest)?.actor;
        a.activity = other ? `${a.id === 'orchestrator' ? 'giao' : 'chuyển'} ${w} cho ${other.label}` : TRAY_TEXT[dest](w);
        // trước kệ thì đứng thẳng hàng với ô sẽ đặt hồ sơ
        const shelf = nav.point(TRAY_NAV.done);
        const end = dest === 'done' ? new THREE.Vector3(THREE.MathUtils.clamp(list()[0].toP.x, shelf.x-2.6, shelf.x+2.6), shelf.y, shelf.z) : null;
        yield go(spotOf(dest), { end });
        const here = list();
        if (!here.length) continue;
        yield face(here[0].toP);
        putDown(a, here, dest);
        if (other) {
          speak(a, a.id === 'orchestrator' ? `Việc mới: ${w}` : `${w} xong, tới lượt bạn`, 2);
          if (isSeated(other)) {
            react(other, tNow, { look: a.pos, wave: true, dur: 1.5 });
            later(0.7, () => isSeated(other) && speak(other, a.id === 'orchestrator' ? 'Rõ!' : 'Nhận rồi!', 1.3));
          }
        } else if (dest === 'user') speak(a, 'Cần bạn duyệt nhé', 2);
        yield wait(0.75, 'reach');
      }
    }
    if (pending().length) queueCarry(a);
  }

  // Mỗi điểm ngắm cảnh chỉ dành cho một người. Khi có việc mới, ngắt chặng
  // nghỉ tại mốc đường kế tiếp và nhường quyền điều khiển cho đường về cung.
  const reserved = new Map();
  const urgent = occupied;
  const conversations = createConversations(urgent, () => tNow);
  function* stroll(a) {
    const stop = () => urgent(a);
    try {
      for (let step=0;step<4 && !stop();step++) {
        if (step>0 || !reserved.has(a.id)) {
          const taken=new Set(reserved.values());
          const choices=STROLLS.filter(k=>!taken.has(k) && a.node!==k);
          if (!choices.length) return;
          // Ưu tiên bờ đang ở, tránh mọi người cùng đi xuyên tâm hai cầu.
          const local=choices.filter(k=>nav.point(k).x*a.pos.x>=0 && nav.point(k).distanceTo(a.pos)<15);
          reserved.set(a.id,pickOne(local.length ? local : choices));
        }
        const goal=reserved.get(a.id);
        if (a.node!==goal) {
          a.activity='dạo ngự hoa viên';
          yield go(goal,{abort:stop,stroll:true});
        }
        if (stop()) break;
        const p=nav.point(goal);
        a.activity=p.y>.1 ? 'ngắm sen trên cầu' : Math.abs(p.x)>12 ? 'nghỉ dưới liễu' : 'thưởng hoa';
        const direction=p.x>0?-1:1;
        yield { ...face(new THREE.Vector3(p.x+direction*(.3+Math.random()),0,p.z+1.4)), abort:stop };
        yield* conversations.pause(a);
        if(!stop() && !a.lastLake && outings.send(a))return;
      }
    } finally {
      reserved.delete(a.id);
      a.restUntil=tNow+10+Math.random()*10;
    }
  }

  // Chia người rảnh giữa vườn và Tây Hồ ngay khi mở bản đồ. Khi giảm
  // chuyển động, giữ chỗ cũ qua các lượt cập nhật nếu chưa có việc.
  function openGarden() {
    const points=[16,6,10,1,9,4,12,17,5,13];
    const order=[1,7,6,3,8,2,5,4,9,0];
    const sorted=[...stations.values()].sort((a,b)=>order.indexOf(DESKS[a.actor.id].index)-order.indexOf(DESKS[b.actor.id].index));
    for (const {actor:a} of sorted) {
      if (urgent(a) || a.trip || reserved.has(a.id)) continue;
      if (outings.send(a,true))continue;
      const i=DESKS[a.id].index;
      const point=STROLLS[points[i]];
      a.pos.copy(nav.point(point));
      a.node=point;
      a.stand=1;
      a.yaw=(i%2?1:-1)*(.22+.14*(i%4));
      a.activity='dạo ngự hoa viên';
      reserved.set(a.id,point);
      if(crewOn) a.jobs.push(stroll);
    }
  }

  // Đưa mọi thứ về đúng trạng thái dữ liệu ngay, không diễn hoạt cảnh.
  function flush(keepWalks=false) {
    conversations.reset();
    for (const {actor:a} of stations.values()) {
      if (keepWalks && (reserved.has(a.id)||a.trip)) {
        // Giữ người đang dạo tại chỗ khi đổi luồng dữ liệu. Trạng thái mới sẽ gọi họ về.
        a.jobs=a.jobs.filter(job=>job===stroll||job===outings.excursion);
      } else {
        resetActor(a);
        reserved.delete(a.id);
      }
      a.carryQueued=false;
    }
    timers.length = 0;
    for (const g of ghosts) {
      estate.remove(g.group);
      g.material.dispose();
    }
    ghosts.clear();
    for (const f of tickets.values()) Object.assign(f, { heldBy: null, job: null, at: f.desk, placed: false });
    relayout();
  }

  // key đổi (đổi dự án, bật tắt mô phỏng) hoặc lần đầu: xếp thẳng vào chỗ, không diễn lại quá trình.
  function update(next, key = '') {
    if (!inited) {
      for (const m of next.agents) if (DESKS[m.id]) addStation(m);
      scene.updateMatrixWorld(true);
      inited = true;
    }
    invalidate();
    const fresh = key !== sceneKey;
    if (fresh) {
      sceneKey = key;
      flush(true);
    }
    const initial=!model;
    model = next;
    for (const m of next.agents) {
      const v = stations.get(m.id);
      if (v) {
        applyAgent(v,m);
        if (reduce && urgent(v.actor) && !isSeated(v.actor)) {
          resetActor(v.actor);
          reserved.delete(m.id);
        }
      }
    }
    waitingCount = next.waiting.length;
    if (initial || reduce) openGarden();
    for(const [key,tray] of Object.entries(trays)) {
      const n=next.tickets.filter(t=>t.desk===key).length;
      tray.badge.visible=Boolean(n);
      tray.badge.element.querySelector('b').textContent=n;
      tray.badge.element.setAttribute('aria-label',TRAYS[key].label+' · '+n);
    }

    const seen = new Set();
    const blockIndex = new Map();
    for (const t of next.tickets) {
      if (t.kind === 'block' && !blockIndex.has(t.id)) blockIndex.set(t.id, blockIndex.size);
      seen.add(t.id);
      let f = tickets.get(t.id);
      if (!f) {
        // việc mới giao thẳng cho một agent: hồ sơ hiện ra ở bàn điều phối, rồi điều phối mang tới giao
        const viaBoss = !fresh && crewOn && stations.has(t.desk) && t.desk !== 'orchestrator';
        f = makeFolder(t, viaBoss ? 'orchestrator' : t.desk);
        tickets.set(t.id, f);
      }
      Object.assign(f, { desk: t.desk, label: t.label, ticket: t });
      f.group.userData.ticket = t;
      f.material.color.setHex(folderColor(t, blockIndex.get(t.id) ?? 0));
    }
    for (const f of [...tickets.values()]) {
      if (seen.has(f.id)) continue;
      tickets.delete(f.id);
      const at = pickables.indexOf(f.group);
      if (at >= 0) pickables.splice(at, 1);
      ghosts.add(f);
      f.gone = true;
      if (f.heldBy) continue; // người đang mang sẽ lo
      f.job = null;
      // việc kết thúc khi đang nằm trên bàn một agent: agent đó mang hồ sơ đi báo cáo
      if (!fresh && crewOn && stations.has(f.at) && f.at !== 'orchestrator') plan(f);
      else f.dying = performance.now();
    }
    for (const f of tickets.values()) plan(f);
    relayout();
  }

  function highlight(sel) {
    invalidate();
    const v = sel?.type === 'agent' ? stations.get(sel.id) : null;
    for (const station of stations.values()) station.el.setAttribute('aria-pressed', String(station === v));
    selRing.visible = Boolean(v);
    if (v) selRing.position.copy(v.group.localToWorld(new THREE.Vector3(0, 0.02, -0.45)));
  }

  // Chọn và rê chuột.
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const tip = document.createElement('div');
  tip.className = 'office-tip';
  tip.hidden = true;
  container.appendChild(tip);
  let downAt = null;

  function pick(ev) {
    if (!estate.visible && mode!=='lake') return null;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    if(mode==='lake'){
      const id=drawLake.pick(ray.ray);
      return id && (!focusId || focusId===id) ? {type:'lake',id} : null;
    }
    let agent = null;
    for (const h of ray.intersectObjects(pickables, true)) {
      let o = h.object;
      while (o && !o.userData.type) o = o.parent;
      if (!o) continue;
      let parent = o;
      while (parent && parent.visible) parent=parent.parent;
      if (parent) continue;
      if (o.userData.type === 'ticket') return o.userData; // hồ sơ nằm trên bàn: ưu tiên hồ sơ
      agent ??= o.userData;
    }
    return agent;
  }
  renderer.domElement.addEventListener('pointermove', (ev) => {
    const hit = pick(ev);
    renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    illuminate(hit?.type==='register');
    if (hit?.type === 'ticket' || hit?.type === 'lake') {
      tip.textContent = hit.type==='lake' ? (focusId===hit.id?'Về toàn hồ':lakeView(hit.id,night).name) : `${hit.ticket.label}: ${hit.ticket.detail}`;
      const r = container.getBoundingClientRect();
      tip.hidden = false;
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      tip.style.left = Math.max(8, Math.min(x+14, r.width-tip.offsetWidth-8)) + 'px';
      tip.style.top = Math.max(8, y+tip.offsetHeight+22>r.height ? y-tip.offsetHeight-10 : y+14) + 'px';
    } else tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    tip.hidden = true;
    illuminate(false);
  });
  renderer.domElement.addEventListener('pointerdown', (ev) => (downAt = [ev.clientX, ev.clientY]));
  // Mở bảng ở click thay vì pointerup để cú chạm đầu tiên không bấm luôn
  // vào hàng nhân vật vừa xuất hiện ngay dưới ngón tay.
  renderer.domElement.addEventListener('pointercancel', () => { downAt=null; });
  renderer.domElement.addEventListener('click', (ev) => {
    const start = downAt;
    downAt = null;
    if (!start || Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 5) return; // đang xoay, không phải bấm
    const hit = pick(ev);
    if (hit?.type==='lake' && hit.id===focusId)onSelect?.({type:'lake',id:null});
    else if (hit) onSelect?.({type:hit.type,id:hit.id,follow:hit.follow});
  });

  let view=13.6, aspect=1, horizon=0.16, mode='home', flight=null, night=false, darkness=0;
  let focusId=null;
  const followOffset=new THREE.Vector3(), followDelta=new THREE.Vector3();
  let followingLake=false, followingPier=false;
  const officeRoot=container.closest('.office');
  const currentPose=()=>({
    target:controls.target.clone(),
    direction:camera.position.clone().sub(controls.target),
    zoom:camera.zoom, horizon,
  });
  function flyCamera(next, immediate=false) {
    invalidate();
    flight={from:currentPose(),to:next,start:performance.now(),duration:immediate||reduce?0:880};
    if(!flight.duration) moveCamera(flight.start);
  }
  function moveCamera(now) {
    if(!flight) return;
    const {from,to,start,duration}=flight;
    const ratio=duration?THREE.MathUtils.clamp((now-start)/duration,0,1):1;
    const k=ratio*ratio*(3-2*ratio);
    controls.target.lerpVectors(from.target,to.target,k);
    camera.position.lerpVectors(from.direction,to.direction,k).normalize().multiplyScalar(120).add(controls.target);
    camera.zoom=from.zoom*Math.pow(to.zoom/from.zoom,k);
    camera.updateProjectionMatrix();
    horizon=THREE.MathUtils.lerp(from.horizon,to.horizon,k);
    if(ratio===1) flight=null;
  }
  function look(key='home',id=null,immediate=false) {
    mode=key;
    focusId=id;
    officeRoot.dataset.camera=mode;
    const guest=mode==='follow' ? stations.get(id)?.actor : null;
    followingLake=!!guest?.lake;
    followingPier=!!guest?.pier;
    officeRoot.classList.toggle('following-lake',followingLake);
    tip.hidden=true;
    const narrow=container.clientWidth<=680 && container.clientHeight>440;
    const elevation=Math.asin(THREE.MathUtils.clamp((view*1.48-12.6)/80,.48,.84));
    const next={target:target.clone(),direction:direction(.027,elevation),zoom:1,
      horizon:THREE.MathUtils.clamp(.502-(44*Math.sin(elevation)-2)/view*.5,.107,.301)};
    if(mode==='home') {
      // Giữ đỉnh điện chính và thu cảnh về phía đó nếu thanh công cụ đè lên bến nam.
      const h=container.clientHeight, pixels=h/(2*view);
      const up=pixels*(35*Math.sin(elevation)+10.54*Math.cos(elevation));
      const down=pixels*(43.25*Math.sin(elevation)+target.y*Math.cos(elevation));
      const tools=officeRoot.querySelector('.office-tools');
      const safe=tools.getBoundingClientRect().top-container.getBoundingClientRect().top;
      const spill=h*.5+down+(h<485?19:26)-safe;
      if(spill>0){
        next.zoom=Math.max(controls.minZoom,1-spill/(up+down));
        next.target.z+=up*(1-next.zoom)/(pixels*next.zoom*Math.sin(elevation));
      }
    } else if(followingLake){
      // Chừa cả bạn chơi và bạn đồng hành trong khung, lệch khỏi sổ công việc.
      const bridge=onBridge(guest.lake), ride=guest.lake[0]==='boat';
      let radius, height;
      if(bridge) {
        radius=narrow?3.03:4.68;
        height=night?3.5:2.93;
        next.target.set(1.3,night?3.61:2.88,-71.22);
        next.direction=direction(.045,night?.248:.365);
        next.horizon=narrow?.31:night?.43:.24;
      } else if(ride && night) {
        const lotus=lakeView('boat',true);
        radius=narrow?3.31:4.1;
        height=2.68;
        next.target.set(lotus.x+.15,lotus.y,lotus.z);
        next.direction=direction(lotus.az,lotus.el);
        // Trên điện thoại, thuyền ở phần trên khay thông tin. Giữ nước dưới mạn.
        next.horizon=narrow?-.06:.16;
      } else {
        radius=narrow?2.74:4.1;
        height=2.38;
        next.target.set(ride?6.54:-7.89,.36,ride?-64.12:-61.37);
        next.direction=direction(ride?.13:.31,.29);
        next.horizon=narrow?.31:.24;
      }
      const half=Math.max(height,radius/aspect);
      const offset=narrow?0:Math.min(.36,370/container.clientWidth)*half*aspect;
      next.target.x+=offset;
      if(narrow)next.target.y-=half*.59;
      followOffset.copy(next.target).sub(guest.pos);
      next.zoom=view/half;
    } else if((mode==='room'||mode==='follow') && DESKS[id]) {
      const [x,z]=DESKS[id].pos;
      const follow=mode==='follow';
      if (!follow) room.furnish(id);
      // Trên điện thoại dọc, chừa chỗ cho khay thông tin và thanh công cụ ở chân cảnh.
      const compact=narrow && aspect>.57;
      const zoom=Math.min(controls.maxZoom,view/Math.max(follow?3.76:3.92,
        (narrow?4.48:6.66)/aspect,compact&&!follow?9.1:0));
      const offset=narrow ? 0 : Math.min(360,container.clientWidth*.34)*view*aspect/zoom/container.clientWidth;
      const rise=narrow?view/zoom*(compact?.57:.48):0;
      followOffset.set(offset,(follow?1.78:2.09)-rise,-.66-offset*.21);
      if (!follow) followOffset.applyAxisAngle(new THREE.Vector3(0,1,0),DESKS[id].rot);
      if(follow && stations.has(id))next.target.copy(stations.get(id).actor.pos).add(followOffset);
      else next.target.set(x,DESKS[id].base,z).add(followOffset);
      next.direction=direction(follow?.15:DESKS[id].rot+.073,follow?.345:.365);
      next.zoom=zoom;
      next.horizon=-.14;
    } else if(mode==='garden'){
      next.target.set(narrow?1.27:0,1.28,narrow?-.38:-1.58);
      next.direction=direction(.115,narrow?.64:.536);
      next.zoom=view/Math.max(9.14,(narrow?11.95:17.36)/aspect);
      next.horizon=-.125;
    } else if(mode==='lake'){
      const shot=lakeView(id,night);
      const portrait=aspect<.89;
      if(shot){
        next.target.set(shot.x,shot.y,shot.z);
        next.direction=direction(portrait && id==='song' ? .057 : shot.az,shot.el);
        const margin=container.clientHeight<475?1.13:1;
        next.zoom=view/Math.max(shot.halfHeight*margin,shot.halfWidth/aspect);
        next.horizon=night && id==='play' ? .435 : portrait ? .31 : .21;
      }else{
        next.target.set(portrait ? .15 : .42,1.24,portrait?-66.2:-68.97);
        next.direction=direction(.055,portrait ? .53 : .348);
        next.zoom=view/Math.max(container.clientHeight<475?7.4:6.54,(portrait?10.95:12.82)/aspect);
        next.horizon=portrait ? .32 : .372;
      }
    }
    flyCamera(next,immediate);
  }
  function zoomBy(scale) {
    const next=currentPose();
    next.zoom=THREE.MathUtils.clamp(next.zoom*scale,controls.minZoom,controls.maxZoom);
    flyCamera(next);
    if(flight)flight.duration=285;
  }
  controls.addEventListener('start',()=>{flight=null});
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if(!w || !h)return;
    aspect = w/h;
    view = Math.max(34.75,57.65/aspect);
    Object.assign(camera, { left: -view * aspect, right: view * aspect, top: view, bottom: -view });
    renderer.setSize(w, h);
    labels.setSize(w, h);
    look(mode,focusId,true);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  let active = true;
  let raf = 0;
  let last = 0;
  let nextBreakAt = 0;
  let nextStaleAt = 0;
  let nextShadowAt = 0;
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const hand = new THREE.Vector3();
  const handQ = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const headPoint=new THREE.Vector3();
  function guestLabels(){
    const w=container.clientWidth,h=container.clientHeight;
    // Hai ghế chỉ cách nhau 1,35 đơn vị. Tính theo độ phóng để cả màn
    // hình ngang thấp và khi thu nhỏ cảnh đều bấm được từng biển tên.
    const small=w<=690;
    const together=outings.visitors.music && outings.visitors.dance;
    const spacing=1.35*h*camera.zoom/(view*2);
    const stagger=together && spacing<(small?44:61);
    for (const {actor,guest} of stations.values()){
      const person=mode==='lake' && actor.lake && drawLake.visitor(actor.id);
      if(!person){
        if(!guest.hidden)guest.hidden=true;
        continue;
      }
      const slot=actor.lake[0];
      const height=slot==='boat' ? (night?2.41:3.08) : 2.56;
      headPoint.set(0,height,0).applyMatrix4(person.matrixWorld).project(camera);
      const dx=slot==='music'?-1:slot==='dance'?1:0;
      const lantern=night && onBridge(actor.lake);
      const gap=lantern?(slot==='left'?-1:1)*Math.min(20,spacing*.29):0;
      const x=(1+headPoint.x)*w*.5+(together && !stagger?dx*14:0)+gap;
      const y=(1-headPoint.y)*h*.5-4-(stagger && dx<0?(small?24:29):0);
      guest.hidden=x<0 || x>w || y<33 || y>h || Math.abs(headPoint.z)>1;
      if(!guest.hidden){
        const inset=small?34:45;
        const center=THREE.MathUtils.clamp(x,inset,w-inset);
        guest.style.transform=`translate3d(${Math.round(center)}px,${Math.round(y)}px,0) translate(-50%,-100%)`;
      }
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!active || document.hidden || (reduce && !needsFrame)) return;
    needsFrame = false;
    // vừa quay lại sau khi rời màn hình: không diễn bù, đưa thẳng về trạng thái hiện tại
    if (crewOn && last && now - last > 4000 && inited) { flush(); openGarden(); }
    const elapsed = Math.min(3, (now - (last || now)) / 1000);
    const dt = Math.min(0.1, elapsed);
    last = now;
    const t = (tNow = now / 1000);
    const wave = reduce ? 0 : 1;

    for (let i = timers.length - 1; i >= 0; i--) {
      if (timers[i].at > t) continue;
      const [due] = timers.splice(i, 1);
      due.fn();
    }

    if (crewOn && inited && t > nextBreakAt) {
      nextBreakAt = t + 1.25;
      const free=[...stations.values()].map(v=>v.actor).filter(a=>!urgent(a) &&
        isSeated(a) && !a.gen && t>a.restUntil);
      if(free.length && reserved.size<8){
        const a=pickOne(free);
        if(!outings.send(a))a.jobs.push(stroll);
      }
    }
    if (t > nextStaleAt) {
      // hồ sơ chờ người tới lấy quá lâu (người mang đang bận việc khác): cho bay thẳng để hình không lệch dữ liệu
      nextStaleAt = t + 1;
      let changed = false;
      for (const f of [...ghosts, ...tickets.values()]) {
        if (!f.job || f.heldBy || t - f.since < 25) continue;
        f.job = null;
        if (f.gone) f.dying = now;
        else f.at = f.desk;
        changed = true;
      }
      if (changed) relayout();
    }

    let sailing=0;
    for (const v of stations.values()) {
      const a = v.actor;
      // khung hình thưa (cửa sổ bị che, máy chậm): chia nhỏ bước để nhân vật vẫn đi đúng tốc độ thật
      if (crewOn) for (let left = elapsed; left > 1e-4; left -= 0.05) driveActor(a, Math.min(0.05, left));
      if(a.ferry){
        if(!ferries[sailing]){
          const ferry=createFerry(glow);
          estate.add(ferry);
          ferries.push(ferry);
        }
        const ferry=ferries[sailing++];
        ferry.visible=true;
        ferry.position.copy(a.ferry.ferry);
        ferry.rotation.y=a.ferry.yaw;
      }
      a.g.scale.setScalar(a.pier ? .75 : a.ferry ? 1.04 : S);
      const activeDesk = a.status==='working' && isSeated(a) && !a.step && !a.held.length;
      const work = v.deskWork(activeDesk,t+a.phase,wave);
      poseActor(a,dt,t,wave,work);
      v.figure.updateCloth(a,t,wave,work);
      if (a.bubble.visible) a.bubble.position.y = FIGURE.seatY + (mode==='follow' && a.pose==='talk' ? 1.73 : FIGURE.bubbleY);
      // Nhường nửa lối cho người đi ngược chiều, giữ nguyên mốc đích trên lưới.
      let lane=0;
      if (a.moving && !a.ferry && a.stand===1 && a.pos.y<1.02) {
        for(const {actor:b} of stations.values()){
          if(a===b || b.stand!==1 || b.lake || b.ferry)continue;
          const d=a.pos.distanceTo(b.pos);
          if(d<2.86)lane=Math.max(lane,(1-THREE.MathUtils.smoothstep(d,1,2.86))*(b.moving?.43:.51));
        }
      }
      a.slide.x=THREE.MathUtils.damp(a.slide.x,Math.cos(a.yaw)*lane,10,dt);
      a.slide.z=THREE.MathUtils.damp(a.slide.z,-Math.sin(a.yaw)*lane,10,dt);
      a.g.position.add(a.slide);
      a.shadow.visible=a.stand>0 && !a.lake && !a.ferry && !a.pier;
      a.shadow.position.copy(a.g.position);
      a.shadow.position.y-=.016;
      if (v.figure.spinner.visible) v.figure.spinner.rotation.z = t * 4 * wave;
      if (v.bell) v.bell.scale.setScalar(a.status === 'waiting' ? 1.15 + Math.sin(t * 9) * 0.12 * wave : 1);
      const text = tagText(v);
      if (text !== v.tagText) {
        v.tagText = text;
        v.guest.title=DESKS[a.id].title+' · '+text;
        v.guest.setAttribute('aria-label',DESKS[a.id].name+' · '+text+' · Theo chân');
        v.el.querySelector('span').textContent=DESKS[a.id].name+' · '+text;
        onActivity?.(a.activity,a.id);
      }
    }
    for(let i=sailing;i<ferries.length;i++)ferries[i].visible=false;

    trays.user.ringMat.emissiveIntensity = waitingCount ? 1.3 + Math.sin(t * 4) * 0.7 * wave : 0.2;
    // đèn lồng và tàn hương lung linh nhẹ
    for (const o of room.flames) o.material.emissiveIntensity = o.userData.glow * (1 + darkness * 1.35 + 0.16 * wave * Math.sin(t * 5.3 + o.userData.flame * 2.1) * Math.sin(t * 1.7 + o.userData.flame));
    room.sway(reduce?0:t);
    guards.update(t,wave);
    for (const f of [...ghosts, ...tickets.values()]) {
      const a = f.heldBy;
      if (a) {
        // trên tay nhân vật: chồng trước ngực, quay theo hướng người mang
        const i = a.held.indexOf(f);
        // thân cúi chào thì chồng hồ sơ hạ xuống và đưa ra trước theo tay
        const tilt = a.r.body.rotation.x;
        const reach = (FIGURE.carry.y * Math.sin(tilt) + FIGURE.carry.z * Math.cos(tilt)) * S;
        const lift = FIGURE.carry.y * Math.cos(tilt) - FIGURE.carry.z * Math.sin(tilt);
        hand.set(a.g.position.x+Math.sin(a.yaw)*reach,a.pos.y+(a.r.body.position.y+lift+i*.106)*S,a.g.position.z+Math.cos(a.yaw)*reach);
        const k = Math.min(1, (now - f.grab) / 260);
        if (k < 1) {
          f.group.position.lerpVectors(f.fromP, hand, ease(k));
          f.group.quaternion.slerpQuaternions(f.fromQ, handQ, ease(k));
        } else {
          f.group.position.copy(hand);
          f.group.quaternion.copy(handQ);
        }
      } else if (f.t0) {
        const k = reduce ? 1 : Math.min(1, (now - f.t0) / f.dur);
        const e = ease(k);
        f.group.position.lerpVectors(f.fromP, f.toP, e);
        f.group.position.y += Math.sin(PI * k) * f.arc;
        f.group.quaternion.slerpQuaternions(f.fromQ, f.toQ, e);
        if (k >= 1) f.t0 = 0;
      }
      // hiện ra và biến mất bằng cách phóng to, thu nhỏ
      let sc = reduce ? 1 : Math.min(1, (now - f.born) / 220);
      if (f.dying) {
        sc = reduce ? 0 : Math.min(sc, 1 - (now - f.dying) / 220);
        if (sc <= 0) {
          estate.remove(f.group);
          f.material.dispose();
          ghosts.delete(f);
          continue;
        }
      }
      f.group.scale.setScalar(S * Math.max(0.001, sc));
    }

    const followed=mode==='follow'?stations.get(focusId)?.actor:null;
    if(followed && (followingLake!==!!followed.lake || followingPier!==!!followed.pier))look('follow',focusId);
    if (followed && flight) flight.to.target.copy(followed.pos).add(followOffset);
    moveCamera(now);
    if(followed && !flight){
      followDelta.copy(followed.pos).add(followOffset).sub(controls.target);
      controls.target.add(followDelta);
      camera.position.add(followDelta);
    }
    controls.update();
    estate.visible=(!followingLake && mode!=='lake')||controls.target.z>-51;
    const close=(mode==='room'||mode==='follow') && view/camera.zoom<Math.max(11,6/aspect);
    const garden=mode==='garden' && view/camera.zoom<Math.max(15,15/aspect);
    const zFront=close?(followed?.pos.z??DESKS[focusId].pos[1])+4:garden?13.3:Infinity;
    relief.group.visible=!close && mode!=='lake';
    relief.update(t,wave,darkness,seal.classList.contains('is-lit'));
    room.trees.visible=!close;
    // Góc cận giữ lại rặng liễu phía sau người đi dạo.
    room.backTrees.visible=!close || zFront>4;
    const actors=[...stations.values()].map(v=>v.actor);
    for(const [id,interior] of room.rooms){
      const [x,z]=DESKS[id].pos;
      const palace=room.palaces.get(id);
      const local=followed && toHall(DESKS[id],followed.pos.x,followed.pos.z);
      const inside=local && Math.abs(local[0])<4 && Math.abs(local[1])<3.88;
      const enter=close && (followed?inside:focusId===id);
      palace.visible=z<zFront && !enter;
      guards.pairs.get(id).visible=palace.visible;
      if (enter) room.furnish(id);
      interior.visible=Boolean(enter);
      const v=stations.get(id);
      if(v){
        v.group.visible=interior.visible;
        v.figure.actor.visible=v.actor.pier ? controls.target.z<-49 :
          estate.visible && !v.actor.lake && (enter || !isSeated(v.actor));
      }
      if (!palace.visible)continue;
      let nearest=Infinity;
      const [gateX,gateZ]=fromHall(DESKS[id],0,2.5);
      for(const a of actors) {
        if(isSeated(a))continue;
        nearest=Math.min(nearest,Math.hypot(a.pos.x-gateX,a.pos.z-gateZ));
      }
      palace.userData.setDoor(1-THREE.MathUtils.smoothstep(nearest,2.29,3.62));
    }
    const targetNight=night?1:0;
    if(darkness!==targetNight){
      darkness=reduce?targetNight:THREE.MathUtils.damp(darkness,targetNight,4,dt);
      if(Math.abs(darkness-targetNight)<0.002) darkness=targetNight;
      ambient.color.set(0xfff8e4).lerp(new THREE.Color(0x97baff),darkness);
      ambient.intensity=0.84+darkness*0.13;
      sun.color.set(0xffe2b8).lerp(new THREE.Color(0x8eadff),darkness);
      sun.intensity=2.34-1.02*darkness;
      scene.environmentIntensity=0.5-0.29*darkness;
      halo.opacity=0.06+0.96*darkness;
      room.lightBridges(darkness);
      room.shadeWillows(darkness);
      for (const glass of room.lit) glass.emissiveIntensity=.18+.9*darkness;
    }
    breeze.update(t,wave,darkness);
    drawLake(reduce?0:t,aspect,horizon,controls.getAzimuthalAngle(),darkness,close?zFront:Infinity,controls.target.z,outings.visitors);

    camera.updateMatrixWorld();
    drawLake.reflect(renderer,camera,controls.target,now,reduce);
    // Mặt trời cố định. Ở toàn cảnh chỉ cần cập nhật bóng nhỏ cách vài khung.
    renderer.shadowMap.needsUpdate=reduce || !!flight || now>=nextShadowAt;
    if(renderer.shadowMap.needsUpdate) nextShadowAt=now+(close?32:72);
    renderer.render(scene, camera);
    guestLabels();
    if (mode!=='lake') labels.render(scene,camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    update,
    highlight,
    look,
    zoomBy,
    startSong: drawLake.startSong,
    atLake(id) {return !!stations.get(id)?.actor.lake;},
    outside(id) { const a=stations.get(id)?.actor; return a && !isSeated(a); },
    activity(id) { return stations.get(id)?.actor.activity; },
    portrait(id) {
      album ??= portraits(renderer,scene.environment,stations);
      return album.get(id);
    },
    setNight(on) {
      night=on;
      outings.setNight(on);
      tip.hidden=true;
      const slot=followingLake && stations.get(focusId)?.actor.lake;
      if ((mode==='lake' && (focusId==='play' || focusId==='boat')) || onBridge(slot) || slot?.[0]==='boat') {
        look(mode,focusId);
      }
      invalidate();
    },
    setActive(on) {
      active = on;
      if (on) resize();
    },
    dispose() {
      cancelAnimationFrame(raf);
      conversations.reset();
      ro.disconnect();
      pmrem.dispose();
      halo.map.dispose();
      halo.dispose();
      contact.map.dispose();
      contact.dispose();
      breeze.dispose();
      drawLake.dispose();
      controls.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
