// Chỗ trên hồ được giữ từ lúc quyết định đi. Chỉ khi cập bến mới thay khách
// trong hoạt cảnh. Chặng về sử dụng lại đường đi bộ và hàng đợi việc của cung.
import * as THREE from 'three';
import { go, wait } from './office-actors.js';
import { LANDINGS } from './office-nav.js';

const PI=Math.PI;
const visits=[
  ['music','nghe đàn ở Tây Hồ',-8.79,-61.42],
  ['left','đá cầu ở Tây Hồ',-.56,-71.22],
  ['boat','đi thuyền ngắm Tây Hồ',5.72,-64.12],
  ['dance','xem múa ở Tây Hồ',-7.55,-61.37],
  ['right','đá cầu ở Tây Hồ',3.16,-71.22],
];
export const onBridge=slot=>slot?.[0]==='left' || slot?.[0]==='right';
const shore=new THREE.Vector3();
const tangent=new THREE.Vector3();
// Luồng đò đi giữa Kim Loan Điện và hai đảo phía bắc, tránh cầu đi bộ.
const routes=[-1,1].map(sign=>new THREE.CatmullRomCurve3([
  [8.9,-17.13],[9.3,-20.6],[12.88,-26.8],[13.62,-33.5],[13.41,-40.1],[11,-47],[7.7,-54.7],
].map(([x,z])=>new THREE.Vector3(x*sign,-.99,z))));

export const occupied = a => a.status!=='idle' || a.running>0 || a.taskCount>0 ||
  a.jobs.length>0 || a.carryQueued || a.held.length>0;

function onWater(a,trip,headingHome) {
  const route=routes[trip.side];
  const dock=a.nav.point(trip.dock);
  // Dành chặng đầu để lên thuyền. Nếu có việc giữa đường, đảo chiều ngay
  // từ cùng thông số đường cong, kể cả lúc đang bước từ bến xuống đò.
  return { type:'ferry', advance(dt){
    if(!headingHome && occupied(a))return true;
    const hurry=headingHome && occupied(a);
    if(hurry)a.activity='rời Tây Hồ về cung nhận việc';
    const speed=trip.progress<.12 ? .21 : hurry ? .38 : .21;
    trip.progress=THREE.MathUtils.clamp(trip.progress+(headingHome?-1:1)*speed*dt,0,1);
    const boarding=Math.min(1,trip.progress/.12), f=(trip.progress-.12)/.88;
    route.getPointAt(Math.max(0,f),trip.ferry);
    route.getTangentAt(Math.max(0,f),tangent);
    trip.yaw=Math.atan2(tangent.x,tangent.z)+(headingHome?PI:0);
    shore.copy(trip.ferry);
    shore.y+=.59;
    a.pos.lerpVectors(dock,shore,boarding);
    a.pos.y+=.19*Math.sin(PI*boarding);
    a.moving=boarding<1;
    if (a.moving) a.walkT+=dt*9;
    const turn=Math.atan2(Math.sin(trip.yaw-a.yaw),Math.cos(trip.yaw-a.yaw));
    a.yaw+=THREE.MathUtils.clamp(turn,-dt*10,dt*10);
    a.ferry=trip;
    if (trip.progress===(headingHome?0:1)) {
      a.moving=false;
      a.ferry=null;
      return true;
    }
    return false;
  }};
}

export function createOutings(now, reduced=false) {
  const leases=new Map();
  // Mỗi luồng chỉ đón một đò. Khách có việc rời hoạt cảnh ngay và đợi
  // ở thủy tạ nếu đò đang chạy. Các chuyến về được ưu tiên trước chuyến đi.
  const channels=routes.map(()=>({boat:null,queue:[]}));
  const visitors={version:0,night:false};
  function activity(slot) {
    if (visitors.night && onBridge(slot))return 'thả đèn trời ở Tây Hồ';
    if (visitors.night && slot[0]==='boat')return 'thả hoa đăng ở Tây Hồ';
    return slot[1];
  }
  function setNight(on) {
    visitors.night=on;
    // Đổi trò trên cầu và thuyền du hồ. Người còn trên đò giữ mô tả chặng đường.
    for (const [slot,a] of leases) if (a.lake) a.activity=activity(slot);
  }
  let next=0;
  function releaseBoat(trip){
    const channel=channels[trip.side];
    if(channel.boat===trip)channel.boat=null;
    const i=channel.queue.indexOf(trip);
    if(i!==-1)channel.queue.splice(i,1);
  }
  function* cross(a,trip,home){
    const channel=channels[trip.side];
    if(channel.boat!==trip){
      if(home)channel.queue.push(trip);
      const ready=()=>!channel.boat && (!channel.queue.length || channel.queue[0]===trip);
      if(!ready()){
        a.activity=home?'đợi đò về cung tại thủy tạ':'chờ đò ra Tây Hồ';
        if(home){
          a.pier=true;
          a.pos.set(8.68+visits.indexOf(trip.slot)*.84,.28,-69.74);
          a.yaw=-.5;
        }
        yield wait(Infinity,null,()=>ready() || !home && occupied(a));
        a.pier=false;
        if(!home && occupied(a))return;
      }
      if(home)channel.queue.shift();
      channel.boat=trip;
    }
    a.activity=home?'đi đò về cung':'đi đò sang Tây Hồ';
    yield onWater(a,trip,home);
    // Đang đi mà có việc thì giữ chính thuyền đó để quay về.
    if(home || trip.progress===1)releaseBoat(trip);
  }
  function arrive(a){
    const {slot}=a.trip;
    a.lake=slot;
    a.lastLake=slot;
    a.activity=activity(slot);
    a.stand=1;
    a.moving=false;
    a.pos.set(slot[2],slot[3]<-70?1.68:-.85,slot[3]);
    a.bubble.visible=false;
    visitors[slot[0]]=a.id;
    visitors.version++;
  }
  function leave(a){
    if(!a.lake)return;
    visitors[a.lake[0]]=null;
    visitors.version++;
    a.lake=null;
  }
  function clear(a){
    if(!a.trip)return;
    leave(a);
    releaseBoat(a.trip);
    leases.delete(a.trip.slot);
    a.pier=false;
    a.ferry=null;
    a.trip=null;
  }
  function* excursion(a) {
    const trip=a.trip;
    const stop=()=>occupied(a);
    try {
      if(!a.lake){
        if(stop())return;
        a.activity='ra bến đò Tây Hồ';
        yield go(trip.dock,{abort:stop});
        if(stop())return;
        yield* cross(a,trip,false);
        if(!stop())arrive(a);
      }
      if(!stop())yield wait(trip.duration,null,stop);
      leave(a);
      if(trip.progress>0) {
        yield* cross(a,trip,true);
      }
    } finally {
      clear(a);
      a.restUntil=now()+18+Math.random()*9;
    }
  }
  function send(a,initial=false){
    if(a.trip || occupied(a) || leases.size===visits.length)return false;
    const choices=visits.slice(next).concat(visits.slice(0,next)).filter(slot=>!leases.has(slot));
    const slot=choices.find(s=>s[1]!==a.lastLake?.[1]) || choices[0];
    const index=visits.indexOf(slot);
    next=(index+1)%visits.length;
    const side=slot[2]>0?1:0;
    leases.set(slot,a);
    a.trip={slot,side,dock:LANDINGS[side],progress:initial?1:0,release:()=>clear(a),
      ferry:new THREE.Vector3(),duration:initial?23+index*7:32+Math.random()*17};
    if(initial){
      a.node=a.trip.dock;
      arrive(a);
    }
    if(!reduced)a.jobs.push(excursion);
    return true;
  }
  return {visitors,send,clear,excursion,setNight};
}
