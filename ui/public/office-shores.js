// Mép bãi bồi, kè đá và sân gạch mười đảo cung. Lối lát theo đúng các mốc đi bộ.
import * as THREE from 'three';
import { group, put, mesh, std, rng, canvasTexture } from './office-parts.js';
import { GARDEN_RIM, ISLES } from './office-islands.js';
import { fromHall } from './office-layout.js';
import { plantIsles } from './office-arboretum.js';

const TAU=2*Math.PI;
const bank=std(0x797a5e,.98);
const span=24;

export function layPath(c,line,width) {
  c.save();
  c.lineJoin='round'; c.lineCap='round';
  c.beginPath();
  for(const [x,z] of line)c.lineTo(x,z);
  for(const [size,col] of [[width+.2,'#7c694c'],[width+.13,'#f8dfb5'],[width-.03,'#948573'],[width-.14,'#e1d6bf']]){
    c.lineWidth=size;c.strokeStyle=col;c.stroke();
  }
  c.strokeStyle='#ad9b855c'; c.lineWidth=.034;
  for(let j=1;j<line.length;j++){
    const [x,z]=line[j-1], [u,v]=line[j];
    c.save(); c.translate(x,z); c.rotate(Math.atan2(v-z,u-x));
    const l=Math.hypot(u-x,v-z),r=width*.5-.07;
    c.beginPath(); c.moveTo(0,0); c.lineTo(l,0);
    for(let t=.35;t<l-.09;t+=.72) {
      c.moveTo(t,-r); c.lineTo(t,r);
    }
    c.stroke();
    c.restore();
  }
  c.restore();
}

function courtyard({index,room,grass,localPath,bridge,rim}) {
  const random=rng(42+index);
  return canvasTexture(512,512,(c,w,h)=>{
    c.translate(w/2,h/2);
    c.scale(w/span,h/span);
    c.fillStyle=grass;
    c.fillRect(-12,-12,24,24);
    c.beginPath();
    for(const [x,z] of rim)c.lineTo(x,z);
    c.closePath();
    for(const [width,color] of [[3,'#24483c31'],[.87,'#2644314a'],[.34,'#e3c88369']]){
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    for(let i=0;i<10300;i++){
      c.fillStyle=i%2?'#fce98124':'#153f3550';
      c.fillRect(random()*20-10,random()*18-8,.07+random()*.25,.06+random()*.13);
    }
    const width=room.wide?4.65:3.34;
    layPath(c,[[0,3.1],[0,5.9]],width);
    layPath(c,localPath,bridge.width-.26);
    const [x,z]=localPath[0];
    c.translate(x,z);
    for(const [r,color] of [[1.12,'#87653f'],[1.06,'#f0ce81'],[.96,'#526c65'],[.81,'#365853']]) {
      c.beginPath(); c.arc(0,0,r,0,TAU); c.fillStyle=color; c.fill();
    }
    const count=5+index%5;
    for(let i=0;i<count;i++){
      c.rotate(TAU/count);
      c.beginPath(); c.ellipse(0,.43,.145,.335,0,0,TAU);
      c.fillStyle='#ffe2a3'; c.fill();
    }
  });
}

// Đá, tán thấp, hoa và lá súng dùng chung bốn lượt vẽ cho cả quần đảo.
function edgePlants(parent) {
  const random=rng(2086), tmp=new THREE.Object3D();
  const rocks=[],leaves=[],buds=[],pads=[],flowerSpots=[];
  function add(batch,x,y,z,w,h,d,color) {
    tmp.position.set(x,y,z);
    tmp.rotation.set(random()*.19,random()*TAU,(random()-.5)*.46);
    tmp.scale.set(w,h,d);tmp.updateMatrix();
    // Chừa lối từ đường lát phía bắc ra hai bến đò, giữ nguyên hạt giống phần còn lại.
    if(Math.abs(Math.abs(x)-8.9)<1.18 && z>-13.9 && z<-11)return;
    batch.push([tmp.matrix.clone(),color]);
  }
  function tuft(x,z,s,bloom) {
    for(let i=0;i<4;i++){
      const t=random()*TAU, dx=x+Math.cos(t)*s*.46, dz=z+Math.sin(t)*s*.46;
      const h=(.27+.44*random())*s;
      add(leaves,dx,.035,dz,.7*s,h,.59*s,[0x255c46,0x45763c,0x659138,0x92af4d][i]);
      if(bloom)for(let k=0;k<3;k++){
        add(buds,dx+(random()-.5)*s*.72,h+.04,dz+(random()-.5)*s*.69,.15*s,.14*s,.13*s,random()<.15?0xffe5bd:bloom);
      }
    }
  }
  const dist=([x,z],[u,v])=>Math.hypot(x-u,z-v);
  function edge(rim,mid,ends,bloom,scale){
    for(let j=0;j<rim.length;j++){
      const [x,z]=rim[j], [u,v]=rim[(j+1)%rim.length];
      const n=Math.ceil(Math.hypot(u-x,v-z)/.81);
      for(let i=0;i<n;i++){
        const X=x+(u-x)*i/n,Z=z+(v-z)*i/n;
        if(ends.some(p=>dist(p,[X,Z])<2.35))continue;
        const f=.4+random()*.49;
        add(rocks,X,-.61,Z,f,.51+random()*.46,f*.89,[0x68715e,0x938976,0x686754,0x44544a][j%4]);
        const dx=(X-mid[0])/scale,dz=(Z-mid[1])/scale;
        if((i+j)%3===1)tuft(X-.44*dx,Z-.44*dz,.44+random()*.4,random()<.6?bloom:null);
        if(j%19===4 && !i)for(let k=0;k<11;k++){
          const a=1.36+random()*1.53;
          const U=X+a*dx+(random()-.5)*1.61,V=Z+a*dz+(random()-.5)*1.5;
          const radius=.14+random()*.28;
          add(pads,U,-.922,V,radius,.025,radius,k%2?0x70983d:0x3f7f47);
          if(k===3||k===8)for(let l=0;l<6;l++){
            add(buds,U+.084*Math.sin(l*1.047),-.763,V+.084*Math.cos(l*1.047),.104,.17,.098,l%2?0xff9cbe:0xffd2cc);
          }
        }
      }
    }
  }
  edge(GARDEN_RIM,[0,0],ISLES.map(i=>i.bridge.from),0xff9b8a,16);
  for(const {room,rim,bridge,bloom,localPath} of ISLES) {
    const world=([u,v])=>fromHall(room,u,v);
    edge(rim.map(world),world([0,1.25]),[bridge.to],bloom,8.8);
    for(const side of [-1,1]) {
      // Phía có lối đi vòng chỉ trồng dọc mép trong, chừa khoảng trống cho khách.
      const path=localPath.at(-1)[0]*side>2;
      const start=room.wide?4.85:3.73;
      const bed=[side*start,4.24];
      flowerSpots.push(world(bed));
      for(let j=0;j<(path?3:7);j++){
        const a=j*.46;
        const [x,z]=world([side*(start+.61*Math.sin(a)),4.18+1.88*(1-Math.cos(a))*.51]);
        tuft(x,z,.48+random()*.23,bloom);
      }
      if(path)continue;
      for(let j=0;j<7;j++){
        const [x,z]=world([side*(room.wide?7.16:5.27),-3.11+j*1.16]);
        tuft(x,z,.69+random()*.32,j%2?bloom:null);
      }
    }
  }
  const mat=std(0xffffff,.96,{flatShading:true});
  for(const [list,geo] of [[rocks,new THREE.IcosahedronGeometry(1,0)],[leaves,new THREE.IcosahedronGeometry(1)],
    [buds,new THREE.OctahedronGeometry(1)],[pads,new THREE.CylinderGeometry(1,.84,1,9)]]){
    const batch=new THREE.InstancedMesh(geo,mat,list.length);
    list.forEach(([matrix,hex],j)=>{
      batch.setMatrixAt(j,matrix);batch.setColorAt(j,new THREE.Color(hex));
    });
    batch.receiveShadow=true;
    if(list===rocks||list===leaves)batch.layers.enable(1);
    parent.add(batch);
  }
  return flowerSpots;
}

export function outerBanks(parent){
  for(const isle of ISLES) {
    const {room,rim}=isle;
    const shape=new THREE.Shape(rim.map(([x,z])=>new THREE.Vector2(x,-z)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:1.55,bevelEnabled:false});
    const {position,uv}=geo.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/span,.5+position.getY(i)/span);
    const base=mesh(geo,[std(0xfffcf4,.98,{map:courtyard(isle)}),bank],false);
    const ground=put(group(),room.pos[0],0,room.pos[1],0,room.rot);
    ground.add(put(base,0,-1.55,0,-Math.PI/2));
    parent.add(ground);
  }
  plantIsles(parent,ISLES);
  return edgePlants(parent);
}
