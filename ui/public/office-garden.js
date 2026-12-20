// Đảo Ngự Hoa Viên và bậc thềm các cung. Đường lát đá cùng tọa độ với lưới di chuyển trong office-nav.
import * as THREE from 'three';
import { group, put, mesh, std, rng, canvasTexture, standLantern, hangLantern } from './office-parts.js';
import { ISLES, BRIDGES, GARDEN_RIM } from './office-islands.js';
import { buildBridges } from './office-bridges.js';
import { layPath, outerBanks } from './office-shores.js';
import { ROOMS, STAIR_TOP, STAIR_END, bridgeHeight } from './office-layout.js';
import { joinery, eaves } from './office-estate.js';
import { createWillows } from './office-willow.js';

const PI = Math.PI;
const ivory = std(0xe2d7bc), stone = std(0xb6ac96), shade = std(0x897e6c);
const golden = std(0xd99232), red = std(0xa63525);
const vertex = ([x,z]) => new THREE.Vector2(x,-z);

function courtMap() {
  const random = rng(541);
  return canvasTexture(2048,2048,ctx=>{
    ctx.translate(1024,1024);
    ctx.scale(32,32);
    const rect=(x,z,w,d,c)=>{
      ctx.fillStyle=c;
      ctx.fillRect(x-w/2,z-d/2,w,d);
    };
    rect(0,0,64,64,'#759351');
    for(let i=0;i<75000;i++) {
      const k=random()**3;
      rect(random()*64-32,random()*64-32,0.03+k*0.36,0.04+k*0.25,i%2?'#b6ba5b33':'#143e3030');
    }
    function avenue(x,z,w,d,imperial=false) {
      rect(x,z,w+.22,d+.22,'#67694c');
      rect(x,z,w+.17,d+.17,'#ddd4b8');
      rect(x,z,w,d,'#a59884');
      const nx=Math.ceil(w/(imperial?1.25:1.4)),nz=Math.ceil(d/.78);
      const colors = imperial?['#efe5cb','#e3d6c2','#e7ddc7']:['#d1c2a8','#d2c8b4','#cdc3b4','#bcb7a8'];
      for(let a=0;a<nx;a++)for(let b=0;b<nz;b++) {
        rect(x-w/2+(a+.5)*w/nx,z-d/2+(b+.5)*d/nz,w/nx-.028,d/nz-.029,colors[Math.floor(random()*colors.length)]);
      }
    }
    for (const s of [-1,1]) {
      avenue(s*15,0,2.47,18.1);
    }
    for(const {footpath,bridge} of ISLES)layPath(ctx,footpath,bridge.width-.16);
    for(const z of [-9,9])avenue(0,z,31.8,2.18);
    avenue(0,0,3.93,20.5,true);
    for (const s of [-1,1]) {
      rect(s*1.78,0,.14,20.49,'#958369');
      rect(s*1.61,0,.063,20.49,'#ae8763');
      avenue(6.6*s,-11,3.49,2.37);
    }
    avenue(-6.5,11.17,5.19,2.42);
    // Khảm hoa sen ở điểm giao của hai cầu đá và trục chính.
    const circle=(r,color)=>{
      ctx.beginPath();ctx.arc(0,0,r,0,PI*2);ctx.fillStyle=color;ctx.fill();
    };
    circle(3.19,'#9e9174');circle(3.13,'#ffefca');circle(3,'#40605a');
    circle(2.7,'#eccc89');circle(2.59,'#789087');
    for(let j=0;j<36;j++) {
      ctx.rotate(PI/18);
      rect(0,2.85,.07,.23,'#e6c48d');
    }
    for(const [size,n] of [[1,12],[.69,8]]) {
      ctx.rotate(.19);
      for(let j=0;j<n;j++) {
        ctx.rotate(PI*2/n);
        ctx.beginPath();ctx.moveTo(0,0);
        ctx.bezierCurveTo(-.67*size,.81*size,-.63*size,1.52*size,0,2.51*size);
        ctx.bezierCurveTo(.63*size,1.52*size,.67*size,.81*size,0,0);
        ctx.fillStyle=size===1?'#52736c':'#ffefd0';ctx.fill();
        ctx.lineWidth=.077;ctx.strokeStyle=size===1?'#ffe4ac':'#9a7044';ctx.stroke();
      }
    }
    circle(.59,'#a57635');circle(.46,'#e8b950');
    for (let i=0;i<15000;i++) rect(random()*60-30,random()*60-30,.059,.06,'#47282618');
  });
}

function pond(s, i) {
  const a = 2*PI*i/88;
  const r = 1+.06*Math.sin(a*5+s)+.036*Math.cos(a*4+s);
  return [s*(8.07+5.16*r*Math.cos(a)),5.99*r*Math.sin(a)+.16];
}

function terrain(parent) {
  const island = new THREE.Shape(GARDEN_RIM.map(vertex));
  for (const s of [-1,1]) {
    const outline=Array.from({length:88},(_,i)=>vertex(pond(s,i)));
    island.holes.push(new THREE.Path(outline));
  }
  const foundation = new THREE.ExtrudeGeometry(island,{depth:1.4,bevelEnabled:false});
  const pos = foundation.getAttribute('position'), uv=foundation.getAttribute('uv');
  for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/64,.5+pos.getY(i)/64);
  const base=mesh(foundation,[std(0xfbf8ef,.98,{map:courtMap()}),shade],false);
  parent.add(put(base,0,-1.4,0,-PI/2));
}

// Mạch lan can và hai nhịp cầu. Chiều cao tuyến đi bộ trùng với đường cong của mặt cầu.
function architect(parent) {
  const {bar,sphere,finish}=joinery();
  const finial=(x,y,z,k=1)=>{
    bar(ivory,x,y+.43*k,z,.205*k,.86*k,.205*k);
    bar(stone,x,y+.13*k,z,.29*k,.25*k,.29*k);
    bar(stone,x,y+.78*k,z,.256*k,.075*k,.256*k);
    sphere(ivory,x,y+.96*k,z,.14*k,.165*k);
  };
  const rail=(x,z,y,dx,dz)=>{
    const len=Math.hypot(dx,dz), n=Math.ceil(len/1.58), a=Math.atan2(-dz,dx);
    for(let i=0;i<=n;i++){
      const X=x+dx*i/n,Z=z+dz*i/n;
      finial(X,y,Z,.9);
      if(i===n)break;
      bar(stone,X+dx/n/2,y+.27,Z+dz/n/2,len/n,.42,.112,a);
      bar(ivory,X+dx/n/2,y+.55,Z+dz/n/2,len/n,.092,.168,a);
    }
  };
  for(const s of [-1,1]){
    for(let i=0;i<=24;i++){
      const x=2+i/2, y=bridgeHeight(x);
      const slope=bridgeHeight(x+.5)-y;
      const len=Math.hypot(.5,slope), a=s*Math.atan2(slope,.5);
      if(i<24) {
        bar(ivory,(x+.25)*s,y+slope/2-.137,0,len+.013,.29,2.14,0,a);
        for(const f of [-1,1]) {
          bar(stone,(x+.25)*s,y+slope/2-.35,f*.98,len+.05,.18,.21,0,a);
          bar(ivory,(x+.25)*s,y+slope/2+.57,f*1.02,len+.03,.11,.122,0,a);
          bar(stone,(x+.25)*s,y+slope/2+.22,f*1.02,len+.02,.27,.128,0,a);
        }
      }
      if(i%3===0) for(const f of [-1,1])finial(x*s,y,f*1.02,.87);
    }
    for(const x of [5,11]) {
      bar(stone,s*x,-.51,0,.56,1.96,2.26);
      bar(ivory,s*x,.28,0,.87,.23,2.46);
    }
    for (const [x,z] of [[2.57,-7.66],[2.41,7.18],[13.39,-1.39],[13.39,1.39],[16.67,-.08]]) {
      parent.add(put(standLantern(x*s),x*s,0,z,0,z<0?0:PI));
    }
  }
  finish(parent);
  for(const {pos,rot,base:h,wide} of Object.values(ROOMS)){
    const terrace=put(group(),pos[0],0,pos[1],0,rot);
    parent.add(terrace);
    const x=0,z=0;
    const half=wide?6.48:4.59;
    const stairs=wide?5.21:3.18;
    bar(shade,x,h*.5,z,half*2-.24,h,6.8);
    bar(stone,x,.16,z,half*2,.31,6.94);
    bar(ivory,x,h-.09,z,half*2,.19,6.9);
    bar(stone,x,h-.27,z,half*2-.08,.13,6.81);
    if(wide){
      // Dải gấm ở điện chính và bệ chạm hai bên bậc rồng.
      bar(red,x,h+.02,z+3,2.23,.047,.93);
      for(const s of [-1,1]) {
        bar(golden,x+s*1.016,h+.048,z+3,.059,.014,.93);
        const X=x+s*4.6;
        bar(ivory,X,h*.51,z+3.399,3.11,1.13,.118);
        bar(stone,X,h*.51,z+3.468,2.88,.93,.061);
        for(const k of [-1,0,1]){
          bar(ivory,X+k*.88,h*.51,z+3.512,.46,.46,.056,0,PI/4);
          sphere(golden,X+k*.88,h*.51,z+3.559,.118);
        }
      }
    }
    const n=wide?10:6;
    const step=(STAIR_END-STAIR_TOP)/n;
    for(let j=0;j<n;j++){
      const top=h*(n-j)/n;
      if (wide) {
        const Z=z+STAIR_TOP+step*(j+.5);
        bar(red,x,top+.012,Z,2.23,.028,step+.008);
        bar(red,x,top-.075,Z+step*.5,2.23,.18,.042);
        for(const s of [-1,1]){
          bar(golden,x+s*1.016,top+.029,Z,.059,.015,step+.028);
          bar(golden,x+s*1.016,top-.062,Z+step*.5+.026,.059,.19,.015);
        }
      }
      bar(ivory,x,top/2,z+STAIR_TOP+step*(j+.5),stairs,top,step+.009);
      bar(stone,x,top-.038,z+STAIR_TOP+step*(j+1),stairs,.064,.038);
    }
    for(const s of [-1,1]){
      const edge=x+s*(stairs/2+.18);
      rail(edge,z+3.37,h,s*(half-stairs/2-.31),0);
      rail(x+s*(half-.13),z+3.37,h,0,-6.68);
      const run=STAIR_END-STAIR_TOP;
      for(const y of [.017,.51]) bar(ivory,edge,h/2+y,z+STAIR_TOP+run/2,.23,y>.1?.115:.38,Math.hypot(run,h),0,0,Math.atan2(h,run));
      finial(edge,0,z+STAIR_END);
      finial(edge,h*.5,z+STAIR_TOP+run*.5,.88);
    }
    finish(terrace);
  }
}

// Cổng lợp lưu ly đánh dấu bến chính. Chừa đủ tĩnh không cho khách mang hồ sơ.
function gardenGate(parent) {
  const gate=put(group(),0,0,-11.78);
  const {bar,post,sphere,finish}=joinery();
  const teal=std(0x16494a), gilt=std(0xffc45d);
  for(const s of [-1,1]){
    const x=s*2.44;
    post(stone,x,.28,0,.395,.56);
    post(ivory,x,.54,0,.35,.18);
    post(red,x,2.32,0,.192,3.56);
    for(const y of [.67,.77,3.53,3.86])post(gilt,x,y,0,.217,.084);
    for(let k=0;k<3;k++){
      bar(k===1?gilt:teal,x,3.82+k*.17,0,.63+k*.34,.143,.66+k*.18);
    }
    bar(red,x+s*.46,3.75,0,1.05,.19,.21,0,s*.7);
    bar(red,x-s*.46,3.75,0,1.05,.19,.21,0,-s*.7);
    const lantern=hangLantern(s);
    lantern.scale.setScalar(1.25);
    gate.add(put(lantern,3.18*s,-.033,-.38));
    sphere(gilt,x,3.71,.23,.09);
  }
  bar(red,0,4.02,0,7.22,.32,.53);
  bar(gilt,0,4.14,0,7.38,.11,.58);
  bar(teal,0,4.25,0,7.34,.15,.67);
  const tablet=canvasTexture(768,168,(c,w,h)=>{
    c.fillStyle='#0d373b'; c.fillRect(0,0,w,h);
    c.strokeStyle='#f8c35b'; c.lineWidth=8; c.strokeRect(4,4,w-8,h-8);
    c.lineWidth=3; c.strokeRect(16,16,w-32,h-32);
    c.fillStyle='#ffe4a5'; c.font='bold 90px Georgia, serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText('Ngự Hoa Viên',w/2,h/2+5);
  });
  const sign=std(0xffffff,.7,{map:tablet,emissive:0xffdc95,emissiveMap:tablet,emissiveIntensity:.33});
  bar(sign,0,4.3,1.49,3.58,.79,.12);
  for(const s of [-1,1])bar(gilt,s*1.5,4.15,.79,.093,.111,1.49);
  finish(gate);
  gate.add(put(eaves(8.19,2.8,1.18),0,4.34,0));
  parent.add(gate);
}

function flowerBeds(parent){
  const rand=rng(164), obj=new THREE.Object3D();
  const leaves=[],flowers=[],rocks=[],lotus=[];
  const add=(list,x,y,z,sx,sy,sz,c,angle=0)=>{
    obj.position.set(x,y,z);
    obj.scale.set(sx,sy,sz);
    obj.rotation.set(rand()*.21,rand()*PI,angle);
    obj.updateMatrix();
    list.push([obj.matrix.clone(),c]);
  };
  const choose=colors=>colors[Math.floor(rand()*colors.length)];
  const greens=[0x174e3a,0x245a3e,0x4c743a,0x8eab40,0x63983b];
  const buds=[0xff839e,0xed435e,0xffb2af,0xffe9bb,0xb64b7c,0xffc055];
  function bush(x,z,k,flower){
    for(let i=0;i<7;i++){
      const X=x+(rand()-.5)*k*1.45,Z=z+(rand()-.5)*k*1.29,h=k*(.23+rand()*.46);
      add(leaves,X,.1,Z,.57*k,h,.63*k,choose(greens));
      if(flower)for(let b=0;b<6;b++){
        add(flowers,X+(rand()-.5)*k*.72,h+.095+rand()*.075,Z+(rand()-.5)*k*.73,.123*k,.12*k,.11*k,rand()>.27?flower:0xffd8af);
      }
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<88;i++){
      const [x,z]=pond(s,i);
      const r=.28+rand()*.41;
      add(rocks,x,Math.abs(z)<1.65?-1.2:-.42,z,r,.41+rand()*.43,r*1.24,choose([0x7b8872,0x536259,0x878778,0x676256]),rand()-.5);
      if(Math.abs(z)>1.55 && i%2===0)bush(x,z,r+.12,rand()<.5?choose(buds):null);
      if(i%13>=7||Math.abs(z)<2.2)continue;
      for(let j=0;j<5;j++){
        const f=.5+rand()*.29;
        const X=8*s+(x-8*s)*f,Z=z*f,sz=.15+rand()*.184;
        add(lotus,X,-.936,Z,sz,.044,sz,choose([0x409346,0x79ab48,0x316f46]));
        if(j>0)continue;
        for(let k=0;k<7;k++)add(flowers,X+Math.sin(k*.9)*.085,-.794,Z+Math.cos(k*.9)*.085,.08,.16,.066,k%2?0xff9eab:0xffbad5,.65);
      }
    }
    for(const z of [-8.24,-3.31,-1.16,2.68,4.07,8.83]){
      bush(s*16.99,z,.85,choose(buds));
    }
    for(let i=0;i<18;i++){
      const x=2.7+.46*i;
      if(s>0||x<3.7||x>9.3)bush(x*s,10.82,.5+rand()*.21,i%9>4?0xd94978:0xffc044);
      if(x>6.6)bush(x*s,-7.41,.47+rand()*.26,i%8>4?0xffcf71:0xff87ab);
      if(i<6)bush(x*s,-12.7,.59,0xffcad5);
    }
  }
  function batch(items,geo) {
    const m=new THREE.InstancedMesh(geo,std(0xffffff,.93,{flatShading:true}),items.length);
    items.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new THREE.Color(color))});
    m.receiveShadow=true;
    parent.add(m);
  }
  batch(rocks,new THREE.IcosahedronGeometry(1,0));
  batch(leaves,new THREE.DodecahedronGeometry(1));
  batch(flowers,new THREE.OctahedronGeometry(1));
  batch(lotus,new THREE.CylinderGeometry(1,.9,1,12));
}

export function buildGarden(parent) {
  const trees=group(), grounds=group();
  parent.add(grounds,trees);
  terrain(grounds);
  architect(grounds);
  gardenGate(grounds);
  flowerBeds(grounds);
  const flowerSpots=outerBanks(grounds);
  const lightBridges=buildBridges(grounds,BRIDGES);
  const backTrees=group();
  parent.add(backTrees);
  const swayBack=createWillows(backTrees,[
    [-12.15,-4.74,.93,.34],[11.84,-5.37,1.06,3.79]
  ]);
  const swayFront=createWillows(trees,[
    [4.08,5.63,.78,1.87],
    [-11.48,5.81,1.02,1.24],[-17.52,2.01,.8,3.19],[17.5,2.32,.84,.08],
    [-9.92,11.7,.6,4.35],[8.34,11.75,.83,4.73],
  ]);
  const shadeWillows=darkness=>{
    for (const row of [trees,backTrees]) {
      for(const o of row.children) if(o.material?.isMeshBasicMaterial) {
        o.material.color.setRGB(1-.69*darkness,1-.54*darkness,1-.26*darkness);
      }
    }
  };
  for(const g of [backTrees,trees])g.traverse(o=>o.layers.enable(1));
  return {flowerSpots,backTrees,trees,lightBridges,shadeWillows,sway(t){swayFront(t);swayBack(t);}};
}
