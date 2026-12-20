// Khổng Minh đăng trên cầu Tây Hồ. Đèn trên tay và đèn bay cùng dùng
// một thân giấy, một lớp quầng sáng và cùng tọa độ với khớp tay nhân vật.
import * as THREE from 'three';
import { canvasTexture, rng } from './office-parts.js';

const {sin,cos,PI}=Math;
const {smoothstep}=THREE.MathUtils;
const period=7.8, letGo=3.25;
const bridgeZ=-41.22;

// Mỗi mặt có hai nếp gấp, dấu phúc và hoa mai in mực son trên giấy dầu.
function silkPaper() {
  const texture=canvasTexture(384,512,(c,w,h)=>{
    const fire=c.createLinearGradient(0,0,0,h);
    for(const [stop,color] of [[0,'#c73824'],[.07,'#ff6024'],[.34,'#ffa138'],[.69,'#ffdf71'],[.86,'#fffdce'],[1,'#ffb634']])
      fire.addColorStop(stop,color);
    c.fillStyle=fire;
    c.fillRect(0,0,w,h);
    const seam=c.createLinearGradient(0,0,w,0);
    for (const [s,a] of [[0,.57],[.045,.24],[.26,.015],[.5,.1],[.54,0],[.82,.05],[1,.5]])
      seam.addColorStop(s,'rgba(166,30,12,'+a+')');
    c.fillStyle=seam;c.fillRect(0,0,w,h);
    const rand=rng(276);
    c.fillStyle='#84281316';
    for(let i=0;i<1700;i++) c.fillRect(rand()*w,rand()*h,rand()*3,rand()*7);
    for(const y of [42,55,470,483]){
      c.fillStyle='#a03418';c.fillRect(0,y,w,6);
      c.fillStyle='#ffcf5e';c.fillRect(0,y+6,w,3);
    }
    c.strokeStyle='#ab361c';
    c.lineWidth=7;
    c.beginPath();
    c.moveTo(0,235); c.bezierCurveTo(35,156,73,171,107,98);
    c.moveTo(52,167); c.lineTo(151,127);
    c.stroke();
    for(const [x,y,r] of [[58,167,24],[100,107,20],[141,131,15],[24,195,13],[318,363,22],[280,387,14]]){
      c.fillStyle='#d04221';
      for(let j=0;j<5;j++){
        c.beginPath(); c.arc(x+r*.64*cos(j*PI*.4),y+r*.64*sin(j*PI*.4),r*.52,0,2*PI); c.fill();
      }
      c.fillStyle='#ffcb47'; c.beginPath(); c.arc(x,y,r*.28,0,2*PI); c.fill();
    }
    // Chữ phúc triện vẽ nét để không phụ thuộc phông chữ trên máy.
    c.translate(w*.5,258);
    c.strokeStyle='#ba3619';
    c.lineWidth=5;
    c.beginPath();c.arc(0,0,103,0,2*PI);c.stroke();
    c.lineJoin='round'; c.lineCap='round'; c.lineWidth=12;
    c.beginPath();
    c.moveTo(-58,-63); c.lineTo(-46,-48);
    c.moveTo(-73,-28); c.lineTo(-30,-28); c.lineTo(-74,22);
    c.moveTo(-50,-3); c.lineTo(-50,56);
    c.moveTo(-49,-4); c.lineTo(-28,16);
    c.moveTo(-18,-61); c.lineTo(49,-61);
    c.rect(-7,-38,54,30); c.rect(-13,12,73,48);
    c.moveTo(23,12);c.lineTo(23,60); c.moveTo(-13,36);c.lineTo(60,36); c.stroke();
  });
  texture.wrapS=THREE.RepeatWrapping;
  texture.repeat.x=4;
  texture.offset.x=.5;
  return texture;
}

function envelope() {
  const profile=[[0,-.375],[.158,-.38],[.178,-.39],[.186,-.36],[.183,-.32],
    [.228,-.17],[.273,.03],[.288,.24],[.278,.335],[.248,.38],[0,.39]];
  const shape=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),16);
  const {position,uv}=shape.attributes;
  const tint=[];
  for(let i=0;i<position.count;i++){
    const j=i%profile.length, k=Math.floor(i/profile.length);
    uv.setY(i,(position.getY(i)+.39)/.78);
    if(j===0 || j===1) tint.push(1,1,.85);
    else if(j===2 || j===3) tint.push(.42,.17,.045);
    else {
      const fold=[1,.93,.7,.83][k%4];
      tint.push(fold,fold,fold);
    }
  }
  shape.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  return shape;
}

function aura() {
  return canvasTexture(128,128,c=>{
    const halo=c.createRadialGradient(64,64,0,64,64,64);
    for(const [r,a] of [[0,.96],[.15,.64],[.29,.28],[.53,.08],[1,0]])
      halo.addColorStop(r,'rgba(255,146,51,'+a+')');
    c.fillStyle=halo; c.fillRect(0,0,128,128);
  });
}

export function createSkyLanterns() {
  const group=new THREE.Group();
  const rand=rng(5477);
  // Đèn ở bờ bên kia chia thành từng tốp lệch pha theo gió.
  const distant=Array.from({length:42},(_,i)=>({
    x:(i%14)*1.63-10.35+rand()*1.31, z:bridgeZ-3.7-rand()*5.7,
    seed:(Math.floor(i/14)+rand()*.84)/3, speed:.018+rand()*.021,
    size:.101+rand()**2*.33,
  }));
  const count=distant.length+4;
  const paper=new THREE.InstancedMesh(envelope(), new THREE.MeshBasicMaterial({
    map:silkPaper(),vertexColors:true,toneMapped:false,
  }),count);
  const glow=new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    map:aura(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  }),count);
  for(const mesh of [paper,glow]){
    mesh.layers.enable(1);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
  }
  const states=[1,-1].map(side=>{
    const light=new THREE.PointLight(0xff923e,0,2.6);
    group.add(light);
    return {side,center:new THREE.Vector3(),light};
  });
  const dummy=new THREE.Object3D();
  const tint=new THREE.Color();
  let cursor;
  function place(x,y,z,size,yaw,roll,heat) {
    dummy.position.set(x,y,z);
    dummy.rotation.set(.03,yaw,roll,'ZXY');
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    paper.setMatrixAt(cursor,dummy.matrix);
    tint.setRGB(1,.74+.26*heat,.73+.27*heat);
    paper.setColorAt(cursor,tint);
    dummy.position.y-=.165*size;
    dummy.rotation.set(0,0,0);
    dummy.scale.setScalar(size*(2.37+.22*heat));
    dummy.updateMatrix();
    glow.setMatrixAt(cursor,dummy.matrix);
    cursor++;
  }
  function launch(s,i,t) {
    const phase=(t+(i===0?2.96:.65))%period;
    const age=phase-letGo;
    const side=s.side, x=1.3-side*1.86;
    const base=.28+1.58*sin(PI*(x+4.7)/12);
    s.hold=smoothstep(phase,0,.65);
    s.lift=smoothstep(phase,1.16,letGo)*(1-smoothstep(phase,period-1.62,period-.36));
    s.release=smoothstep(age,0,1.04);
    s.watch=smoothstep(age,-.58,.98)*(1-smoothstep(phase,period-1.57,period-.23));
    const heat=.75+.13*sin(9*t+i)+.12*sin(15*t+i);
    // Trước khi buông, tâm đèn nằm giữa hai lòng bàn tay. Sau đó đèn
    // lấy độ cao dần, vẫn giữ quỹ đạo khi người thả đã quay về cung.
    for(let lap=0;lap<2;lap++){
      const flight=Math.max(0,age+lap*period);
      const free=smoothstep(flight,0,1.35);
      const lift=flight>0?1:s.lift;
      const distance=.576+.013*lift;
      const rise=.83+.74*lift+.017*sin(t*2.1+i)*(1-lift);
      const climb=flight-.86*(1-Math.exp(-flight/.86));
      const px=x+side*(distance*sin(.96)+.104*cos(.96))+climb*.28+.14*sin(t*1.26+i)*free;
      const py=base+rise+.84*climb;
      const pz=bridgeZ+distance*cos(.96)-.104*sin(.96)-.54*climb;
      const size=(flight>0?1:s.hold)*(1-smoothstep(flight,7,11.8))*(1-.039*flight);
      place(px,py,pz,size,side*.16+flight*.23,free*.115*sin(t*1.49+i),heat);
      if(lap===0){
        s.center.set(px,py,pz);
        s.light.position.set(px,py-.18,pz);
        s.light.intensity=(.54+.28*heat)*size*(1-smoothstep(flight,.45,2.45));
      }
    }
  }
  function update(t) {
    cursor=0;
    for(let i=0;i<states.length;i++)launch(states[i],i,t);
    for(let i=0;i<distant.length;i++){
      const {x,z,seed,speed,size}=distant[i];
      const u=(seed+t*speed)%1;
      const sway=sin(.68*t+i);
      const k=smoothstep(u,0,.14)*(1-smoothstep(u,.84,1));
      place(x+u*1.94+.192*sway, .55+8.04*u,z-u*1.8,size*k,
        i+t*.19,.19*sway,.45+.34*sin(i+t*3.7));
    }
    paper.instanceMatrix.needsUpdate=true;
    paper.instanceColor.needsUpdate=true;
    glow.instanceMatrix.needsUpdate=true;
  }
  function dispose(){
    for (const mesh of [paper,glow]){
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.map.dispose();
      mesh.material.dispose();
    }
    group.clear();
  }
  return {group,update,pose:i=>states[i],dispose};
}
