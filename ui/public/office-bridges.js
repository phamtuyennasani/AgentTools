// Cầu Nguyệt. Trục X cục bộ chạy từ hoa viên tới cung, Z chạy ngang mặt cầu.
import * as THREE from 'three';
import { canvasTexture, rng, std } from './office-parts.js';

const PI = Math.PI;
const ivory = 0xffefcc, white = 0xf0dfbb, ash = 0xb4ab96, shade = 0x817f73;
const red = 0xce3724, jade = 0x21776c, gold = 0xfabb4b, bronze = 0x995825;
// Sơn tay vịn và chấn song theo thứ tự các cung trong ROOMS.
const rails = [red, jade, red, red, ivory, ivory, jade, ivory, jade, red];

// Dùng chung một tấm lát cho cả mười cầu. Phần giữa có hoa khảm được
// giữ đúng tỉ lệ, hai đoạn lát đá hai đầu mới co giãn theo chiều dài.
function paving() {
  const random = rng(623);
  return canvasTexture(384,1536,(c,w,h)=>{
    c.fillStyle='#aca08a';
    c.fillRect(0,0,w,h);
    const tiles=['#e1d5c1','#e8dcc6','#e3d9c6','#eee2cb'];
    for(let i=0;i<3;i++) for(let j=0;j<24;j++) {
      c.fillStyle=tiles[Math.floor(random()*4)];
      c.fillRect(i*128+1,j*64+1,126,62);
      c.fillStyle='#fff8de';
      c.fillRect(i*128+1,j*64+1,126,1.5);
    }
    for(let i=0;i<18000;i++){
      c.fillStyle=i%2?'#684e3110':'#ffeec322';
      c.fillRect(random()*w,random()*h,random()*7,1);
    }
    for(const x of [40,w-40]) {
      c.fillStyle='#537267';
      c.fillRect(x-9,0,18,h);
      c.fillStyle='#edbf68';
      c.fillRect(x-7,0,2,h);
      c.fillRect(x+5,0,2,h);
      for(let j=0;j<24;j++) c.fillRect(x-3,j*64+26,6,12);
    }
    c.translate(w/2,h/2);
    for(const [r,color] of [[113,'#967042'],[110,'#ffe4a2'],[104,'#476960'],[91,'#efc474'],[88,'#245b59']]) {
      c.beginPath(); c.arc(0,0,r,0,2*PI); c.fillStyle=color; c.fill();
    }
    for(const [r,color] of [[82,'#7da99b'],[55,'#fff1d1']]) {
      c.rotate(PI/8);
      for(let i=0;i<8;i++){
        c.rotate(PI/4);
        c.beginPath(); c.moveTo(0,0);
        c.bezierCurveTo(-r*.34,r*.46,-r*.25,r*.63,0,r);
        c.bezierCurveTo(r*.25,r*.63,r*.34,r*.46,0,0);
        c.fillStyle=color; c.fill();
        c.strokeStyle='#d5a34e'; c.lineWidth=2.8; c.stroke();
      }
    }
    c.beginPath(); c.arc(0,0,17,0,2*PI); c.fillStyle='#edbb58'; c.fill();
  });
}

// Mỗi dải là hai đường biên có cùng số đỉnh. Dùng chung đỉnh dọc đường
// cong, tách đỉnh tại gờ để pháp tuyến của những mặt kề nhau không bị trộn.
function strips() {
  const pos=[],rgb=[],uv=[],indices=[], tint=new THREE.Color();
  function add(frame,color,rows,flip=false) {
    tint.set(color);
    for(let i=0;i<rows.length;i++){
      const k=pos.length/3;
      for(const [x,y,z,u=0,v=0] of rows[i]){
        pos.push(frame.x+x*frame.c-z*frame.s,y,frame.z+x*frame.s+z*frame.c);
        rgb.push(tint.r,tint.g,tint.b);
        uv.push(u,v);
      }
      if(!i) continue;
      if(flip) indices.push(k-2,k,k-1, k-1,k,k+1);
      else indices.push(k-2,k-1,k, k-1,k+1,k);
    }
  }
  function geometry(mapped) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    if(mapped) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    else g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  return {add,geometry};
}

// Một hoặc ba cửa vòm. Viên đá khóa ở đỉnh mỗi vòm nhô lên khỏi hàng đá cuốn.
function archways({length:L,half,imperial,height,band,bar}) {
  const wall=half-.095, foot=-1.23, blocks=[[0,foot]];
  const end=.86, pier=.64, span=.265*L;
  const openings = imperial || L>=13
    ? [[end,span-pier/2],[span+pier/2,L-span-pier/2],[L-span+pier/2,L-end]]
    : [[end,L-end]];
  for(const [a,b] of openings) {
    const middle=(a+b)/2, radius=(b-a)/2;
    const rise=height(middle)-foot-.55;
    const steps=2*Math.ceil(radius*2)+5;
    const arc=(i,extra)=>{
      const angle=PI*i/steps;
      return [middle-(radius+extra)*Math.cos(angle),foot+(rise+extra)*Math.sin(angle)];
    };
    for(let i=0;i<=steps;i++){
      const pt=arc(i,0);
      blocks.push(pt);
      if(!i) continue;
      const key=i===(steps+1)/2;
      for(const side of [-1,1]){
        const z=side*(wall+.045);
        const row=j=>[[...arc(j,key ? .3 : .21),z],[...arc(j,0),z]];
        const edge=[row(i-1),row(i)];
        const color=key && imperial ? gold : i%2 ? ivory : 0xe6d4ae;
        band(color,edge,side<0);
        band(color,edge.map(([[x,y]])=>[[x,y,side*wall],[x,y,z]]),side<0);
      }
    }
  }
  blocks.push([L,foot]);
  band(shade,blocks.map(([x,y])=>[[x,y,wall+.045],[x,y,-wall-.045]]));
  for(const side of [-1,1]){
    const z=side*wall;
    band(ash,blocks.map(([x,y])=>[[x,height(x)-.16,z],[x,y,z]]),side<0);
  }
  for(const x of openings.length===1 ? [.4,L-.4] : [.4,span,L-span,L-.4]) {
    bar(shade,x,-.94,0,.91,.58,half*2+.1);
    bar(white,x,-.62,0,1,.12,half*2+.17);
  }
  // Bờ đảo lượn xiên dưới hai góc mặt cầu. Mố chìm ăn sâu thêm .56
  // vào bờ, mặt mố nằm dưới cốt sân để không trùng mặt với đường lát.
  for(const x of [-.21,L+.21]) {
    bar(ash,x,-.69,0,.7,1.04,half*2-.11);
    bar(white,x,-.127,0,.7,.23,half*2+.095);
  }
}

function balustrade({length:L,half,imperial,height,profile,bar,bud,lamp,paint}) {
  const bays=Math.max(4,2*Math.round(L/3.46));
  const step=L/bays;
  for(const side of [-1,1]){
    const z=side*(half-.07);
    // Các gờ cong liên tục theo đúng độ dốc mặt cầu.
    profile(z,[[.1,.045,paint],[-.1,.045,paint],[-.1,.18,white],[.1,.18,paint],[.1,.045]]);
    profile(z,[[.087,.63,bronze],[-.087,.63,paint],[-.087,.72,gold],[-.055,.76,paint],
      [.055,.76,gold],[.087,.72,paint],[.087,.63]]);
    function rod(color,x0,h0,x1,h1,w,d) {
      const y0=height(x0)+h0,y1=height(x1)+h1;
      bar(color,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0),w,d,Math.atan2(y1-y0,x1-x0));
    }
    for(let i=0;i<=bays;i++){
      const x=i*step,y=height(x);
      const light=i===0 || i===bays || i===bays/2;
      const scale=light ? imperial ? 1.22 : 1.08 : 1;
      bar(ash,x,y+.065,z,.33*scale,.26,.33*scale);
      bar(light ? ivory : white,x,y+.5,z,.19*scale,.73,.19*scale);
      bar(gold,x,y+.78,z,.244*scale,.05,.244*scale);
      bar(white,x,y+.855,z,.294*scale,.105,.294*scale);
      if(light){
        lamp(x,y+.905,z,scale);
        bud(x,y+.905+.43*scale,z,scale*.84);
      } else bud(x,y+.905,z,1);
      if(i===bays) continue;
      const mid=x+step*.5;
      for(const sign of [-1,1]){
        const end=mid+sign*.23*step;
        rod(paint,end,.17,end,.65,.063,.087);
        rod(paint,mid,.18,end,.405,.065,.085);
        rod(paint,mid,.63,end,.405,.065,.085);
        rod(imperial ? gold : paint,end,.405,mid+sign*.46*step,.405,.065,.085);
      }
      rod(paint,mid,.18,mid,.63,.042,.053);
      bar(gold,mid,height(mid)+.405,z,.137,.137,.101,PI/4);
    }
  }
}

export function buildBridges(parent,bridges) {
  if(!bridges.length) return ()=>{};
  const stone=strips(), floor=strips(), boxes=[], tips=[], lights=[];
  const model=new THREE.Object3D();
  for(const {index,from:[x,z],to:[tx,tz],width,rise} of bridges) {
    const length=Math.hypot(tx-x,tz-z), yaw=-Math.atan2(tz-z,tx-x);
    const frame={x,z,c:(tx-x)/length,s:(tz-z)/length};
    const height=u=>rise*Math.sin(PI*u/length);
    const band=(...args)=>stone.add(frame,...args);
    function place(items,color,u,y,v,w,h,d,roll=0) {
      model.position.set(x+u*frame.c-v*frame.s,y,z+u*frame.s+v*frame.c);
      model.rotation.set(0,yaw,roll,'YXZ');
      model.scale.set(w,h,d);
      model.updateMatrix();
      items.push([model.matrix.clone(),color]);
    }
    const bar=(...args)=>place(boxes,...args);
    const bud=(u,y,v,k)=>place(tips,0xffffff,u,y,v,k,k,k);
    const lamp=(u,y,v,k)=>place(lights,0xffffff,u,y,v,k,k,k);
    const half=width/2, imperial=index===0, paint=rails[index]??ivory;
    const n=2*Math.ceil(length*1.35);
    const path=Array.from({length:n+1},(_,i)=>i*length/n);
    function profile(center,section) {
      for(let i=1;i<section.length;i++){
        const [a,h,color]=section[i-1],[b,k]=section[i];
        band(color,path.map(u=>[[u,height(u)+h,center+a],[u,height(u)+k,center+b]]));
      }
    }
    floor.add(frame,0xffffff,path.map(u=>{
      const dist=u-length/2, edge=width*.36;
      const v=Math.abs(dist)<edge ? .5+dist/(4*width)
        : .5+Math.sign(dist)*(.09+.41*(Math.abs(dist)-edge)/(length/2-edge));
      return [[u,height(u),-half,0,v],[u,height(u),half,1,v]];
    }));
    const rim=half+.065;
    profile(0,[[half,0,white],[rim,-.055,white],[rim,-.19,imperial ? gold : ash],
      [half,-.26,shade],[-half,-.26,imperial ? gold : ash],[-rim,-.19,white],[-rim,-.055,white],[-half,0]]);
    const bridge={length,half,imperial,height,band,profile,bar,bud,lamp,paint};
    archways(bridge);
    balustrade(bridge);
  }
  // Năm lượt vẽ ban ngày cho tất cả các cầu, kể cả đèn và chóp sen.
  function add(mesh,cast=true) {
    mesh.castShadow=cast;
    mesh.receiveShadow=true;
    mesh.layers.enable(1);
    parent.add(mesh);
  }
  function copies(items,geometry,material,cast) {
    const m=new THREE.InstancedMesh(geometry,material,items.length);
    const tint=new THREE.Color();
    items.forEach(([matrix,color],i)=>{
      m.setMatrixAt(i,matrix);
      if(items===boxes) m.setColorAt(i,tint.set(color));
    });
    add(m,cast);
  }
  add(new THREE.Mesh(stone.geometry(false),std(0xffffff,.69,{vertexColors:true})));
  add(new THREE.Mesh(floor.geometry(true),std(0xffffff,.83,{map:paving()})),false);
  copies(boxes,new THREE.BoxGeometry(),std(0xffffff,.56),true);
  const lathe=points=>new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),10);
  const lotus=lathe([[.005,0],[.147,0],[.142,.035],[.084,.064],[.121,.137],[.095,.205],[0,.32]]);
  const colors=[];
  for(let i=0;i<lotus.attributes.position.count;i++){
    const y=lotus.attributes.position.getY(i);
    colors.push(...new THREE.Color(y<.05 || y>.29 ? gold : y<.17 ? 0x4a947d : 0xd5f4ce).toArray());
  }
  lotus.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  copies(tips,lotus,std(0xffffff,.38,{vertexColors:true}),false);
  const paper=canvasTexture(160,80,(c,w,h)=>{
    c.fillStyle='#fb3e19'; c.fillRect(0,0,w,h);
    c.fillStyle='#b31f11';
    for(let x=0;x<w;x+=16) c.fillRect(x,0,1.6,h);
    c.fillStyle='#ffca59';
    for(const y of [0,10,67,77]) c.fillRect(0,y,w,3);
  });
  const silk=std(0xffffff,.58,{map:paper,emissiveMap:paper,emissive:0xffc66e,emissiveIntensity:.18});
  copies(lights,lathe([[.104,0],[.177,.081],[.198,.215],[.177,.349],[.104,.43]]),silk,false);
  // Chỉ một lượt vẽ cho 60 quầng sáng. Đặt cùng tâm đèn và xoay theo máy ảnh.
  const glow=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{strength:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 lamp=modelViewMatrix*instanceMatrix*vec4(0.,.214,0.,1.);
        lamp.xy+=position.xy*2.55;
        lamp.z+=.24;
        gl_Position=projectionMatrix*lamp;
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float strength;
      void main(){
        float d=dot(p,p);
        float f=.76*exp(-20.*d)+.29*exp(-4.9*d);
        gl_FragColor=vec4(1.,.37,.063,f*strength);
        #include <colorspace_fragment>
      }`,
  });
  const halos=new THREE.InstancedMesh(new THREE.PlaneGeometry(),glow,lights.length);
  lights.forEach(([m],i)=>halos.setMatrixAt(i,m));
  halos.visible=false;
  parent.add(halos);
  return darkness=>{
    halos.visible=darkness>.015;
    glow.uniforms.strength.value=darkness;
    silk.emissiveIntensity=.18+darkness*2.2;
  };
}
