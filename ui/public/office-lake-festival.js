// Các hoạt cảnh trên Tây Hồ có chung nhịp thời gian với mặt nước.
import * as THREE from 'three';
import { group, put, std, rng } from './office-parts.js';
import { createBarge } from './office-lake-barge.js';
import { createTroupe } from './office-lake-troupe.js';
import { createShuttleGame } from './office-lake-play.js';
import { createSkiff } from './office-lake-skiff.js';
import { createFloatingLanterns, cruise } from './office-lake-lotus.js';
import { createAudience } from './office-lake-audience.js';

const PI = Math.PI;
export const LAKE_VIEWS = {
  song: { name:'Ca múa trên thuyền', x:-1.72, y:.87, z:-63.4, halfWidth:4.86, halfHeight:2.95, az:-.04, el:.343 },
  play: { name:'Đá cầu trên cầu đá', x:1.3, y:2.78, z:-71.22, halfWidth:3.45, halfHeight:2.55, az:.13, el:.396 },
  boat: { name:'Du thuyền ngắm sen', x:6.68, y:.3, z:-64.12, halfWidth:3.52, halfHeight:2.22, az:.17, el:.324 },
};
const NIGHT_VIEWS={
  play:{...LAKE_VIEWS.play,name:'Thả đèn trời trên cầu đá',y:3.65,halfWidth:3.17,halfHeight:3.27,az:.035,el:.248},
  boat:{name:'Thả hoa đăng trên Tây Hồ',x:6.56,y:-.48,z:-63.16,halfWidth:3.46,halfHeight:2.53,az:.14,el:.48},
};
export const lakeView=(id,night)=>night && NIGHT_VIEWS[id] ? NIGHT_VIEWS[id] : LAKE_VIEWS[id];

const sites = [[-8.4,-66],[-7.43,-65.2],[-5.34,-58.3],[-4.25,-57.39],[-.02,-57.5],
    [2.72,-61.55],[3.77,-60.71],[2.15,-59.53],[7.28,-59.4],[9.52,-62.43],
    [5.13,-68.27],[4.31,-68.99],[-3.14,-68.8],[-2.14,-68.05],[-.86,-52.9],[.66,-54.1]];

// Hoa trên hồ khi trời sáng.
function flowerLights(root,glow) {
  const paper=std(0xffffff,.9,{emissive:0xff4313});
  const wax=std(0xffd366,.7,{emissive:0xffa329});
  const petals=new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),paper,sites.length*16);
  const flames=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),wax,sites.length);
  const dummy=new THREE.Object3D();
  root.add(petals,flames);
  const halos=sites.map(()=>{
    const halo=glow(1.21,0,0,0);
    root.add(halo);
    return halo;
  });
  for(let j=0;j<petals.count;j++)petals.setColorAt(j,new THREE.Color(j%16<8?0xf56078:0xffc48a));
  return (t,night)=>{
    paper.emissiveIntensity=night*.53;
    wax.emissiveIntensity=.48+night*1.8;
    sites.forEach(([X,Z],i)=>{
      const x=X+.16*Math.sin(t*.29+i), z=Z+.17*Math.sin(t*.45+i);
      const y=.025+.014*Math.sin(t*2+i*1.8), k=.85+.17*Math.sin(i*1.91);
      for(let j=0;j<16;j++){
        const a=(j+(j>=8?.5:0))*PI/4+i+t*.15;
        const d=k*(j>=8?.108:.169);
        dummy.position.set(x+Math.sin(a)*d,y+k*(j>=8?.122:.075),z+Math.cos(a)*d);
        dummy.scale.set(.072*k,.129*k,.047*k);
        dummy.rotation.set(j>=8?.46:.97,a,0,'YXZ');
        dummy.updateMatrix();
        petals.setMatrixAt(i*16+j,dummy.matrix);
      }
      dummy.position.set(x,y+.191*k,z);
      dummy.scale.set(.047*k,(.11+.018*Math.sin(7*t+i))*k,.047*k);
      dummy.rotation.set(0,0,.12*Math.sin(t*3+i));
      dummy.updateMatrix();
      flames.setMatrixAt(i,dummy.matrix);
      halos[i].position.set(x,y+.244*k,z+.093);
    });
    petals.instanceMatrix.needsUpdate=flames.instanceMatrix.needsUpdate=true;
  };
}

// Gợn sóng lan ra từ thân thuyền, đứt nét ở hai đầu thay vì vòng kín.
function wake(root, width, depth) {
  const rings=[];
  for(const sign of [0,1])for(let j=0;j<2;j++){
    const geo=new THREE.RingGeometry(.973,1,42,1,sign*PI+.18,PI-.36);
    const mat=new THREE.MeshBasicMaterial({color:0xe0fff8,transparent:true,depthWrite:false});
    const arc=put(new THREE.Mesh(geo,mat),0,.017,0,-PI/2);
    root.add(arc);
    rings.push(arc);
  }
  return (t,night)=>{
    rings.forEach((ring,i)=>{
      const f=(t*.37+i*.5)%1;
      ring.scale.set(width+.98*f,depth+1.21*f,1);
      ring.material.opacity=Math.sin(PI*f)*(.32-.2*night);
    });
  };
}

// Đặt gợn sóng ở giao điểm thực của lưỡi dầm và mặt hồ, kể cả khi thuyền chòng chành.
function paddleRipple(boat,oar) {
  const tip=new THREE.Vector3(), grip=new THREE.Vector3();
  const waterline=new THREE.RingGeometry(.91,1,32);
  const ripple=put(new THREE.Mesh(waterline,new THREE.MeshBasicMaterial({
    color:0xf0fff9,transparent:true,depthWrite:false,
  })),0,.021,0,-PI/2);
  boat.add(ripple);
  return night=>{
    boat.worldToLocal(oar.localToWorld(tip.set(0,-2,0)));
    boat.worldToLocal(oar.localToWorld(grip.set(0,0,0)));
    ripple.visible=tip.y<.015;
    if (!ripple.visible) return;
    const depth=Math.max(0,-tip.y);
    tip.lerp(grip,depth/(grip.y+depth));
    ripple.position.set(tip.x,.021,tip.z);
    ripple.scale.set(.11+depth*1.4,.13+depth*.85,1);
    ripple.material.opacity=THREE.MathUtils.smoothstep(depth,0,.08)*(.63-.3*night);
  };
}

function blossomShower(root) {
  const random=rng(6428);
  const petals=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.059),new THREE.MeshBasicMaterial({color:0xffcccc}),66);
  const seeds=Array.from({length:petals.count},()=>[random()*7-11,random()*7,random()*10-72]);
  const dummy=new THREE.Object3D();
  petals.frustumCulled=false;
  root.add(petals);
  return t=>{
    seeds.forEach(([x,seed,z],i)=>{
      const phase=(seed+t*.61)%7;
      dummy.position.set(x+phase*.67+Math.sin(i+t)*.47,7-phase,z+Math.cos(t*1.13+i)*.41);
      dummy.rotation.set(t*1.8,i,t*2.3+i);
      dummy.scale.set(1.18,.58,.16);
      dummy.updateMatrix();
      petals.setMatrixAt(i,dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  };
}

export function createFestival(water,glow) {
  const root=group();
  const lake=put(group(),0,water,0);
  const barge=createBarge(glow), troupe=createTroupe(), game=createShuttleGame(), skiff=createSkiff(glow);
  const audience=createAudience(glow), spectators=group(audience.group);
  const audienceWake=wake(spectators,1.65,.78);
  spectators.visible=false;
  let revision=-1;
  // Mặt cầu được dựng trong hệ tọa độ của thủy tạ, cách gốc cảnh 30 đơn vị.
  root.add(lake,put(game.group,0,0,-30));
  const song=group(barge.root), boat=group(skiff.group);
  lake.add(song,boat,spectators);
  barge.deck.add(troupe.group);
  const daylight=group();
  lake.add(daylight);
  const illuminate=flowerLights(daylight,glow), petals=blossomShower(lake);
  const bigWake=wake(song,3.91,1.34), smallWake=wake(boat,2.19,.68);
  const paddle=paddleRipple(boat,skiff.oar);
  const amber=new THREE.PointLight(0xffbd79,0,8);
  song.add(put(amber,0,3.78,2.36));
  // Vùng chọn đơn giản để không phải dò tia qua từng hoa văn, sợi dây đàn.
  const boxes=Object.entries(LAKE_VIEWS).map(([id,view])=>{
    const center=new THREE.Vector3(view.x,view.y,view.z);
    const size=id==='song'?[8.53,3.71,2.95]:id==='boat'?[5.56,3.22,1.91]:[5.24,2.34,1.46];
    return {id,box:new THREE.Box3().setFromCenterAndSize(center,new THREE.Vector3(...size))};
  });
  root.traverse(o=>{
    o.layers.enable(1);
    // Ngoài khung đổ bóng của cung điện. Bóng tiếp xúc nằm ngay trên sàn.
    o.castShadow=false;
  });
  // Chừa dòng nước trước mạn cho các hoa đăng được thả liên tiếp.
  const rim=sites.filter(([x])=>x<4 || x>9);
  rim.push([3.18,-65.32],[4.04,-66.12]);
  const lotus=createFloatingLanterns(LAKE_VIEWS.boat,glow,rim);
  lake.add(lotus.root);
  return {
    root,
    setVisitors(roster){
      if(!roster || roster.version===revision)return;
      game.setVisitors(roster.left,roster.right);
      skiff.setVisitor(roster.boat);
      audience.setVisitors(roster.music,roster.dance);
      spectators.visible=!!(roster.music||roster.dance);
      revision=roster.version;
    },
    visitor(id){return game.visitor(id)||skiff.visitor(id)||audience.visitor(id);},
    dispose(){game.dispose();lotus.dispose();},
    pick(ray) { return boxes.find(({box})=>ray.intersectsBox(box))?.id; },
    update(t,night,verseStart,lanternMode=night>=.5) {
      const {song:stage,boat:skiffView}=LAKE_VIEWS;
      song.position.set(stage.x+.17*Math.sin(t*.23),0,stage.z+.12*Math.sin(t*.27));
      song.rotation.y=-.062+.016*Math.sin(t*.37);
      barge.root.position.y=.024*Math.sin(t*1.62);
      barge.root.rotation.set(.009*Math.sin(t*1.4),0,.008*Math.sin(t*1.23));
      cruise(boat,skiffView,t);
      if(spectators.visible){
        spectators.position.set(-7.98+.117*Math.sin(t*.27),0,-61.37+.17*Math.cos(t*.27));
        spectators.rotation.y=.11+.028*Math.cos(t*.37);
        audience.group.position.y=.024*Math.sin(t*1.56);
        audience.group.rotation.z=.014*Math.sin(t*1.07);
        audience.update(t,night);
        audienceWake(t+.32,night);
      }
      skiff.group.position.y=.033*Math.sin(t*1.54);
      skiff.group.rotation.set(.026*Math.sin(t*1.35),0,.018*Math.sin(t*1.1));
      amber.intensity=.53+night*10.2;
      barge.update(t,night);
      troupe.update(t,night,t ? t-verseStart : 0);
      game.update(t,night,lanternMode);
      daylight.visible=!lanternMode;
      lotus.root.visible=lanternMode;
      const offering=lanternMode?lotus.update(t,boat,skiff.group):null;
      skiff.update(t,night,offering);
      paddle(night);
      if(!lanternMode)illuminate(t,night);
      petals(t);
      bigWake(t,night);
      smallWake(t+.91,night);
    },
  };
}
