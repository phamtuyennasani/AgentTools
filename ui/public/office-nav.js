// Mọi lộ trình từ bàn làm việc đều đi qua cửa cung và bậc thềm.
import * as THREE from 'three';
import { SCALE, STAIR_TOP, STAIR_END, TRAY_POS, BANK, bridgeHeight, fromHall } from './office-layout.js';
import { ISLES } from './office-islands.js';

const FLOOR = 0.05;
export const TRAY_NAV = { inbox: 'inb', queue: 'que', user: 'usr', done: 'sh' };
export const REPORT_SPOTS = ['visit:orchestrator'];
export const STATION_NAV = {};
export const STROLLS = [];
export const LANDINGS = [];
const POINTS = {};
const LANES = [];
const point = (id,x,z,y=0) => {
  POINTS[id] = [x,z,y+FLOOR];
  return id;
};
const road = (x,z,y=0) => point('walk:'+x+':'+z,x,z,y);

for (const {id,room,bridge,footpath,approach} of ISLES) {
  const {base,wide}=room;
  const at=(name,u,v,y=base)=>point(name+':'+id,...fromHall(room,u,v),y);
  const visit=at('visit',0,1.88);
  const exits=[];
  for (const sign of [-1,1]) {
    const side=sign*(wide?3.02:2.38);
    const exit=at(sign<0?'left':'right',side,-0.92*SCALE);
    LANES.push([exit,at('corner'+sign,side,1.88),visit]);
    exits.push(exit);
  }
  const door=at('door',0,STAIR_TOP);
  // Bám tâm các mặt bậc thay vì đi xuyên mép bậc cuối khi lên điện.
  const steps=wide?10:6, tread=(STAIR_END-STAIR_TOP)/steps;
  LANES.push([visit,door,at('top',0,STAIR_TOP+tread*.5),
    at('last',0,STAIR_END-tread*.5,base/steps),at('steps',0,STAIR_END+tread*.5,0),...approach.map(p=>road(...p))]);
  STATION_NAV[id]={exits,visit,door};

  const {from:[x,z],to:[X,Z],rise}=bridge;
  const lane=footpath.map(p=>road(...p));
  const n=Math.ceil(Math.hypot(X-x,Z-z)/1.15);
  for(let j=1;j<n;j++){
    const t=j/n;
    lane.push(point('bridge:'+id+':'+j,x+(X-x)*t,z+(Z-z)*t,rise*Math.sin(Math.PI*t)));
  }
  LANES.push([...lane,road(X,Z)]);
}

// Trục giữa xuyên suốt. Hai đường vòng gom khách từ mười bến về hai cầu qua hồ sen.
LANES.push([-9,-6,-3,0,3,6,9].map(z=>road(0,z)));
for(const sign of [-1,1]){
  const line=(z,xs)=>xs.map(x=>road(x*sign,z));
  LANES.push(line(-9,[0,4.27,6.6,8.9,11,BANK]));
  const pier=point(sign<0?'lake:west':'lake:east',sign*8.9,-14.15);
  LANES.push([road(sign*8.9,-9),road(sign*8.9,-11.6),pier]);
  LANDINGS.push(pier);
  LANES.push([-9,-6,-3,0,3,6,9].map(z=>road(sign*BANK,z)));
  const bridge=[0,2,3.5,5,6.5,8,9.5,11,12.5,14,BANK].map(x=>road(x*sign,0,bridgeHeight(x)));
  LANES.push(bridge);
  LANES.push(line(9,[0,4,6.5,8.9,11,BANK]));
  STROLLS.push(bridge[3],bridge[5],bridge[7],road(sign*BANK,3),road(sign*11,9),
    road(sign*4,9),road(sign*BANK,-3),road(sign*8.9,-9));
}
STROLLS.push(road(0,3),road(0,-3),road(0,6));
for(const [key,[x,z]] of Object.entries(TRAY_POS)){
  const dest=key==='done'?9:-9;
  LANES.push([road(x,dest),point(TRAY_NAV[key],x,z+(key==='done'?-1.34:key==='user'?-1.51:1.34))]);
}

export function createNav() {
  const pos = new Map();
  const adj = new Map();
  const add = (k, p) => (pos.set(k, p), adj.set(k, []));
  const link = (a, b) => {
    const d = pos.get(a).distanceTo(pos.get(b));
    adj.get(a).push([b, d]);
    adj.get(b).push([a, d]);
  };
  for (const [k, [x, z, y = FLOOR]] of Object.entries(POINTS)) add(k, new THREE.Vector3(x, y, z));
  for (const lane of LANES) for (let i = 1; i < lane.length; i++) link(lane[i - 1], lane[i]);

  // Đường ngắn nhất giữa hai điểm. Ghế chỉ là điểm đầu hoặc cuối, không ai đi xuyên qua ghế của người khác.
  function search(from, to) {
    const dist = new Map([[from, 0]]);
    const prev = new Map();
    const done = new Set();
    for (;;) {
      let cur = null;
      let best = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < best) [cur, best] = [k, d];
      if (cur === null || cur === to) break;
      done.add(cur);
      if (cur !== from && cur.startsWith('seat:')) continue;
      for (const [n, w] of adj.get(cur)) {
        if (best + w < (dist.get(n) ?? Infinity)) {
          dist.set(n, best + w);
          prev.set(n, cur);
        }
      }
    }
    if (!dist.has(to)) return { keys: [from], dist: Infinity };
    const keys = [to];
    while (keys[0] !== from) keys.unshift(prev.get(keys[0]));
    return { keys, dist: dist.get(to) };
  }

  return {
    point: (k) => pos.get(k),
    addSeat(id, p) {
      const k = `seat:${id}`;
      add(k, p.clone());
      for (const e of STATION_NAV[id].exits) link(k, e);
      return k;
    },
    route: (from, to) => search(from, to).keys,
    distance: (from, to) => search(from, to).dist,
  };
}
