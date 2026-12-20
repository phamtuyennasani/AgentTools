// Bình đồ dùng chung cho sân lát, cầu và lộ trình đi bộ.
import { ROOMS, fromHall } from './office-layout.js';

const halfGarden = [
  [0,-13.9],[5.3,-13.83],[9.7,-12.46],[13.6,-11.56],[16.35,-9.89],
  [18.64,-6.44],[18.91,-4.08],[18.47,-1.14],[18.69,2.28],[18.92,5.67],
  [17.97,7.86],[16.13,10.12],[13.4,11.68],[9.45,12.64],[5.04,13.77],[0,13.83],
];
export const GARDEN_RIM = [...halfGarden,...halfGarden.slice(1,-1).reverse().map(([x,z])=>[-x,z])];

// Bán trục, độ tròn, số và độ sâu các thùy, sắc cỏ, sắc hoa và các cụm cây.
const profiles = {
  orchestrator:       [11,8.33,.57,8,.018,'#879b54',0xffbc3a, [[-8.22,-1.64,1.17],[8.22,-1.64,1.17],[-8.35,3.1,.63],[8.35,3.1,.63]]],
  'basecode-surveyor':[8.95,8.1,.73,5,.082,'#698f62',0xe7e0a2, [[-6.41,-.5,1.32],[5.95,-2.1,.91],[-5.96,4.15,.73]]],
  'design-analyst':   [9.14,7.9,.84,5,.105,'#8ea85f',0xff749b, [[6.5,-2,1.28],[-6.3,-1,.96],[6.53,2.23,.83],[-5,5.22,.62]]],
  'html-builder':     [8.84,7.9,.64,6,.073,'#819f50',0xe43c54, [[-6.52,.21,1.19],[5.95,-2,1.06],[-5.66,4.23,.81]]],
  'html-reviewer':    [9.27,8.1,.92,3,.057,'#699768',0xb99bfd, [[-6.43,-.33,1.21],[-4.73,5.09,.78],[6.05,-3.61,.74]]],
  'backend-config':   [9.15,7.9,.53,8,.034,'#658f6b',0x93c9ff, [[6.57,-1,1.12],[-6.46,-2,.9],[6.67,3.77,.7]]],
  'asset-data':       [9.25,8.2,.68,5,.061,'#739e51',0xffdd73, [[6.32,-.74,1.18],[6.18,3.37,.9],[-5.8,-3.23,.84],[2.47,-5.37,.83]]],
  'block-coder':      [9.1,8.1,.68,7,.063,'#a39c53',0xffa945, [[6.65,-.4,1.14],[5.74,4.26,.9],[.95,-5.28,1.1]]],
  'block-fixer':      [9.17,8.2,.7,5,.087,'#78a273',0xffe6ed, [[-6.74,-.48,1.2],[-5.92,4.12,.76],[-2,-5.21,.98]]],
  'block-tester':     [9.09,8.6,.5,4,.038,'#7b9359',0xff6b4c, [[-6.6,-1,1.14],[-6.34,3.78,.88],[2.06,-5.38,.83]]],
};

// Điểm nối đường vòng, đầu cầu trên đảo giữa, hướng bến và khúc ngoặt tính từ bậc thềm.
const gates = {
  north: [[0,-9],[0,-13.19], [0,1]],
  upper: [[11,-9],[12.44,-11.02], [0,1]],
  wing: [[15,-6],[17.93,-5.64], [.52,1],[2.14,6.28]],
  side: [[15,6],[17.97,5.54], [1,-.055],[4.23,6.27],[6.24,4.2],[6.24,1.31]],
  lower: [[11,9],[12.33,10.95], [1,-.81],[4.23,6.27],[6.2,4.15],[6.2,-1.98]],
  south: [[0,9],[0,13.16], [1,-.77],[4.2,6.27],[6.24,4.17],[6.24,-2.23]],
};

const power=(t,p)=>Math.sign(t)*Math.abs(t)**p;
function createIsland([id,room]) {
  const {index,wide}=room;
  const [rx,rz,exponent,lobes,amplitude,grass,bloom,trees]=profiles[id];
  const rim=Array.from({length:96},(_,i)=>{
    const a=i*Math.PI/48;
    const k=1+amplitude*(Math.cos(lobes*a+index*.89)+.39*Math.sin((lobes+3)*a));
    return [rx*power(Math.cos(a),exponent)*k,1.25+rz*power(Math.sin(a),exponent)*k];
  });
  const side=room.pos[0]>0?-1:1;
  const gate=['north','upper','upper','wing','side','wing','side','lower','lower','south'][index];
  const [entry,shore,[dx,dz],...turns]=gates[gate];
  const mirror=([x,z])=>[side*x,z];
  const garden=([x,z])=>[-side*x,z];
  // Cắt tia từ tâm đảo với bờ thật để chân cầu luôn ăn vào đất.
  let reach=Infinity;
  for(let i=0;i<rim.length;i++) {
    const [x,z]=rim[i], [x1,z1]=rim[(i+1)%rim.length];
    const u=x1-x,v=z1-z,det=dx*side*v-dz*u;
    if(Math.abs(det)<1e-6)continue;
    const t=(x*v-(z-1.25)*u)/det, s=(dz*x-side*dx*(z-1.25))/det;
    if(t>0 && s>=-1e-9 && s<=1+1e-9)reach=Math.min(reach,t);
  }
  // Hai bờ chéo cần mố sâu hơn để cả hai góc đều nằm trên bãi.
  const overlap=id==='block-tester'?1.78:id==='backend-config'?1.28:.78;
  const k=reach-overlap/Math.hypot(dx,dz);
  const land=[side*dx*k,1.25+dz*k];
  const localPath=[[0,6.27],...turns.map(mirror),land];
  const approach=localPath.map(([u,v])=>fromHall(room,u,v));
  const bridge={id,index,from:garden(shore),to:approach.at(-1),
    rise:[1.38,1.07,1.07,.94,1.14,.94,1.14,1.24,1.24,1.31][index],width:wide?3.8:index===9?3.06:2.7};
  return {id,index,room,rim,grass,bloom,localPath,approach,bridge,
    footpath:[garden(entry),bridge.from],
    groves:trees.map(([x,z,scale])=>[...fromHall(room,x,z),scale])};
}

export const ISLES=Object.entries(ROOMS).map(createIsland);
export const BRIDGES=ISLES.map(isle=>isle.bridge);
