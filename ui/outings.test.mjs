// node --test ui/outings.test.mjs. Chạy đồng hồ mô phỏng, không cần máy chủ hoặc WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { Object3D, Vector3 } from 'three';
import { ROOMS, SCALE, fromHall } from './public/office-layout.js';
import { STATION_NAV, LANDINGS, createNav } from './public/office-nav.js';
import { ISLES, GARDEN_RIM, BRIDGES } from './public/office-islands.js';

// Trình duyệt lấy /office-*.js ở gốc public. Giữ nguyên mã nhân vật và đường đi thật.
register('data:text/javascript,'+encodeURIComponent(`
  export function resolve(name,context,next) {
    return next(name.startsWith('/office-') ? '.'+name : name,context);
  }
`));
const {createActor,driveActor,isSeated,resetActor,wait}=await import('./public/office-actors.js');
const {createOutings,occupied}=await import('./public/office-outings.js');

const dt=.04;
const slots=['music','dance','left','right','boat'];
function office(reduced=false) {
  let time=0;
  const outings=createOutings(()=>time,reduced);
  const nav=createNav();
  const actors=Object.entries(ROOMS).map(([id,room])=>{
    const [x,z]=fromHall(room,0,-.92*SCALE);
    const seat=new Vector3(x,room.base+.05,z);
    const figure={actor:new Object3D(),chair:new Object3D()};
    const a=createActor({id,label:room.name,figure,seat,seatYaw:room.rot,nav});
    a.bubble={visible:false};
    a.taskCount=0;
    return a;
  });
  function tick() {
    time+=dt;
    for(const a of actors)driveActor(a,dt);
  }
  function until(done,check,seconds=150) {
    for(let i=0;i<seconds/dt;i++) {
      tick();
      check?.();
      if(done())return;
    }
    assert.fail('Hết thời gian mô phỏng '+JSON.stringify(actors.map(a=>[a.id,a.node,a.activity])));
  }
  return {actors,tick,until,...outings};
}

const settled=a=>!a.trip && !a.jobs.length && !a.gen && !a.step && isSeated(a);
function atDesk(a) {
  assert.ok(settled(a),a.id);
  assert.ok(!a.lake && !a.ferry && !a.moving,a.id);
  assert.equal(a.node,a.seatKey);
  assert.ok(a.pos.equals(a.seat),a.id);
  assert.equal(a.yaw,a.seatYaw);
}

test('Mười người đi hai lượt, mỗi chỗ chỉ có một người và ai cũng về đúng ghế',()=>{
  const {actors,send,until,visitors}=office();
  assert.equal(actors.length,10);
  for(const start of [0,5]) {
    const crew=actors.slice(start,start+5);
    const records=crew.map(a=>{
      assert.ok(send(a));
      assert.ok(!send(a));
      assert.ok(LANDINGS.includes(a.trip.dock));
      return {a,trip:a.trip,phases:[],nodes:new Set()};
    });
    assert.ok(!send(actors[5-start]));
    assert.deepEqual(new Set(records.map(r=>r.trip.slot[0])),new Set(slots));
    assert.equal(new Set(records.map(r=>r.trip.slot[1])).size,4);
    until(()=>crew.every(settled),()=>{
      for(const {a,trip,phases,nodes} of records) {
        const visited=phases.includes('hồ');
        const phase=a.lake?'hồ':a.pier?'thủy tạ':a.ferry?(visited?'đò về':'đò đi'):visited?'về cung':'ra bến';
        if(phase!==phases.at(-1))phases.push(phase);
        nodes.add(a.node);
        const [slot,activity]=trip.slot;
        assert.equal(visitors[slot]??null,a.lake?a.id:null);
        if(a.lake) {
          assert.equal(a.activity,activity);
          assert.equal(trip.progress,1);
          assert.ok(!a.ferry && !a.moving);
        }
      }
    });
    for(const {a,trip,phases,nodes} of records) {
      const pause=phases.includes('thủy tạ')?['thủy tạ']:[];
      assert.deepEqual(phases,['ra bến','đò đi','hồ',...pause,'đò về','về cung'],a.id);
      assert.ok(nodes.has(STATION_NAV[a.id].door) && nodes.has(trip.dock),a.id);
      assert.equal(trip.progress,0);
      atDesk(a);
    }
    assert.equal(visitors.version,(start+5)*2);
  }
});

test('Người có việc không nhận chỗ dù còn trống',()=>{
  const {actors,send}=office();
  const busy=[{status:'running'},{running:1},{taskCount:1},{jobs:[function*(){}]},{carryQueued:true},{held:[{}]}];
  busy.forEach((state,i)=>{
    const a=Object.assign(actors[i],state);
    assert.ok(occupied(a));
    assert.ok(!send(a) && !send(a,true));
    assert.ok(!a.trip);
  });
});

test('Đổi ngày đêm giữ nguyên người trên cầu, tôn trọng chuyến đò và việc gọi về',()=>{
  const {actors,send,until,tick,visitors,setNight}=office();
  // Chỗ thứ hai dành cho người đang từ cung tới. Bốn người khác đã ở hồ.
  for(const [i,a] of actors.slice(0,5).entries())assert.ok(send(a,i!==1));
  const left=actors.find(a=>a.trip?.slot[0]==='left');
  const right=actors.find(a=>a.trip?.slot[0]==='right');
  const audience=actors.find(a=>a.trip?.slot[0]==='music');
  const sailor=actors.find(a=>a.trip?.slot[0]==='boat');
  until(()=>left.ferry);
  const crossing=left.activity;
  setNight(true);
  assert.equal(left.activity,crossing);
  until(()=>left.lake && right.lake);
  const trip=left.trip;
  for (const night of [true,false,true]) {
    setNight(night);
    assert.equal(visitors.left,left.id);
    assert.equal(visitors.right,right.id);
    assert.equal(left.trip,trip);
    assert.equal(left.activity,night?'thả đèn trời ở Tây Hồ':'đá cầu ở Tây Hồ');
    assert.equal(right.activity,left.activity);
    assert.equal(audience.activity,'nghe đàn ở Tây Hồ');
    assert.equal(visitors.boat,sailor.id);
    assert.equal(sailor.activity,night?'thả hoa đăng ở Tây Hồ':'đi thuyền ngắm Tây Hồ');
  }
  left.status='working';
  sailor.status='working';
  tick();
  assert.equal(visitors.left,null);
  assert.equal(visitors.boat,null);
  const returning=left.activity;
  const fromBoat=sailor.activity;
  setNight(false);
  assert.equal(left.activity,returning);
  assert.equal(sailor.activity,fromBoat);
  assert.equal(right.activity,'đá cầu ở Tây Hồ');
  until(()=>settled(left)&&settled(sailor));
  atDesk(left);
  atDesk(sailor);
});

test('Gọi về khi đang đi bộ, bước xuống đò hoặc đang qua hồ',()=>{
  for(const phase of ['walk','board','sail']) {
    const {actors:[a],send,until,tick,visitors}=office();
    assert.ok(send(a));
    const trip=a.trip;
    if(phase==='walk')until(()=>a.node===STATION_NAV[a.id].door && a.moving);
    else until(()=>a.ferry && trip.progress>(phase==='board'?.06:.52));
    const progress=trip.progress, before=a.pos.clone();
    a.running=1;
    tick();
    if(phase!=='walk') {
      assert.ok(trip.progress<progress && trip.progress>0);
      assert.ok(a.pos.distanceTo(before)<1);
    }
    until(()=>settled(a),()=>{
      assert.ok(!a.lake && trip.progress<=progress);
      assert.equal(visitors.version,0);
    });
    atDesk(a);
  }
});

test('Có việc giữa buổi nghe đàn, xem múa, đá cầu và du thuyền thì nhường chỗ và trở về',()=>{
  const {actors,send,tick,until,visitors}=office();
  const guests=actors.slice(0,5);
  for(const a of guests)assert.ok(send(a,true));
  tick();
  const bySlot=Object.fromEntries(guests.map(a=>[a.lake[0],a]));
  bySlot.music.running=1;
  bySlot.dance.status='running';
  bySlot.left.taskCount=1;
  bySlot.right.carryQueued=true;
  let resumed;
  const dock=bySlot.boat.trip.dock;
  bySlot.boat.jobs.push(function*(a) {
    resumed={node:a.node,travelling:!!a.trip};
    yield wait(.08);
  });
  tick();
  for(const a of guests)assert.ok(!a.lake && (a.pier || a.ferry && a.trip.progress<1),a.id);
  for(const slot of slots)assert.equal(visitors[slot],null);
  assert.equal(resumed,undefined);
  until(()=>guests.every(settled),()=>{
    const afloat=guests.map(a=>a.ferry).filter(Boolean);
    assert.equal(new Set(afloat.map(f=>f.side)).size,afloat.length,'Không chồng đò cùng tuyến');
    for (const trip of afloat) assert.ok(Math.cos(trip.yaw)>0,'Mũi hướng về bến phía nam');
  });
  assert.deepEqual(resumed,{node:dock,travelling:false});
  guests.forEach(atDesk);
});

test('Đặt lại trước khung đầu, trên đò, ở hồ hoặc khi giảm chuyển động đều trả chỗ',()=>{
  for(const phase of ['queued','initial','walk','sail','visit','reduced']) {
    const {actors,send,until,tick,visitors}=office(phase==='reduced');
    const [a,...others]=actors;
    assert.ok(send(a,['initial','visit','reduced'].includes(phase)));
    if(phase==='walk')until(()=>a.moving);
    if(phase==='sail')until(()=>a.ferry && a.trip.progress>.4);
    if(phase==='visit')tick();
    resetActor(a);
    atDesk(a);
    for(const slot of slots)assert.ok(!visitors[slot],phase);
    for(const b of others.slice(0,5))assert.ok(send(b,true),phase);
    assert.ok(!send(a,true));
    assert.equal(new Set(slots.map(slot=>visitors[slot])).size,5);
  }
});

function distance(x,z,[ax,az],[bx,bz]) {
  const dx=bx-ax,dz=bz-az;
  const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-ax-dx*u,z-az-dz*u);
}
test('Hai tuyến đò bám mặt nước, thân đò không xuyên bờ đảo hoặc cầu',()=>{
  const {actors,send,until}=office();
  const shores=[GARDEN_RIM,...ISLES.map(({room,rim})=>rim.map(p=>fromHall(room,...p)))];
  // Chia thân đò 4,1 x 1,6 thành bốn đoạn và kiểm tra cả vòng tròn ngoại tiếp mỗi đoạn.
  const length=4.1/4, radius=Math.hypot(.8,length/2);
  const routes=new Map();
  for(const a of actors.slice(0,5)){
    assert.ok(send(a));
    routes.set(a.trip.side,a);
  }
  assert.equal(routes.size,2);
  let bank=Infinity,bridge=Infinity;
  until(()=>[...routes.values()].every(a=>a.lake),()=>{
    for(const a of routes.values()) {
      if(!a.ferry)continue;
      const {ferry,yaw,progress}=a.ferry;
      assert.ok(Math.abs(ferry.y+.99)<1e-8);
      if(progress>=.12) {
        assert.ok(Math.abs(a.pos.y-ferry.y-.59)<1e-8);
        assert.ok(Math.hypot(a.pos.x-ferry.x,a.pos.z-ferry.z)<1e-8);
      }
      for(let i=0;i<4;i++){
        const d=(i-1.5)*length;
        const x=ferry.x+d*Math.sin(yaw),z=ferry.z+d*Math.cos(yaw);
        for(const rim of shores)for(let j=0;j<rim.length;j++)
          bank=Math.min(bank,distance(x,z,rim[j],rim[(j+1)%rim.length])-radius);
        for(const {from,to,width} of BRIDGES)
          bridge=Math.min(bridge,distance(x,z,from,to)-width/2-radius);
      }
    }
  });
  assert.ok(Number.isFinite(bank) && bank>0,'Khoảng hở với bờ '+bank);
  assert.ok(Number.isFinite(bridge) && bridge>0,'Khoảng hở với cầu '+bridge);
});
