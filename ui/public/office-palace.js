// Vỏ cung điện. Cửa quay về +Z, cốt nền ở y = 0. Ẩn cả nhóm khi camera vào trong.
import * as THREE from 'three';
import { canvasTexture, group, mesh, put, std } from './office-parts.js';

const PI = Math.PI, signs = [-1, 1];
const RED = 0xcd3120, WALL = 0xa7291d, WINE = 0x651e15, SHADE = 0x411917;
const JADE = 0x128578, BLUE = 0x124562, INK = 0x102f3a, IVORY = 0xf0dab1;
const GOLD = 0xffc350, SUN = 0xffde84, OCHRE = 0xc26c13;
const wood = std(0xffffff, 0.53);
const glaze = std(0xffffff, 0.37, { vertexColors: true, side: THREE.DoubleSide });
const cube = new THREE.BoxGeometry();
const round = new THREE.CylinderGeometry(1, 1, 1, 12);
const tip = new THREE.CylinderGeometry(0.14, 1, 1, 9);
const bead = new THREE.SphereGeometry(1, 6, 3);
const panel = new THREE.PlaneGeometry();

// Con giống bằng sứ ở góc mái và li vẫn hai đầu đại tích.
function carving(points) {
  const shape = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }).translate(0,0,-0.125);
}
const dragon = carving([[-0.44,0],[-0.47,0.29],[-0.24,0.29],[-0.4,0.42],[-0.24,0.5],
  [-0.1,0.49],[-0.22,0.71],[0.01,0.57],[0.26,0.66],[0.46,1],[0.45,0.61],
  [0.32,0.33],[0.52,0.4],[0.36,0.15],[0.15,0],[-0.44,0]]);
const guardian = carving([[-0.45,0],[-0.37,0.26],[-0.51,0.55],[-0.25,0.36],
  [-0.16,0.49],[0.06,0.45],[0.15,0.92],[0.29,0.77],[0.55,0.61],
  [0.52,0.48],[0.32,0.45],[0.21,0.12],[0.38,0],[-0.45,0]]);
const fork = carving([[-0.29,0],[-0.3,0.26],[0.05,0.37],[0.67,1],[0.51,0.5],
  [0.33,0.31],[0.87,0.6],[0.55,0.18],[0.23,0]]);
const star = carving([[0,0],[0.11,0.39],[0.5,0.5],[0.11,0.61],[0,1],
  [-0.11,0.61],[-0.5,0.5],[-0.11,0.39]]);
const orbit = new THREE.TorusGeometry(1,0.106,6,24);
const moon = new THREE.Shape();
moon.moveTo(0.4,0.92);
moon.bezierCurveTo(-0.53,1.45,-0.79,0.01,0,0);
moon.quadraticCurveTo(0.31,0,0.48,0.25);
moon.bezierCurveTo(-0.14,-0.01,-0.32,0.89,0.4,0.92);
const crescent = new THREE.ExtrudeGeometry(moon,{depth:0.14,bevelEnabled:false}).translate(0,0,-0.07);

function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x,y,r,0,PI*2);
  c.fill();
}

// Bốn lớp men và đường mí ngói. UV tính theo bề ngang thực để các hàng
// chạy thẳng từ diềm lên nóc, không hội tụ thành hình quạt ở mái hông.
function tileMaterial(stops) {
const tiles = canvasTexture(128,128,(c,w,h) => {
  const g = c.createLinearGradient(0,0,w,0);
  const positions=[0,.3,.42,.51,.62,.69,.77,.85,1];
  stops.forEach((color,i)=>g.addColorStop(positions[i],color));
  c.fillStyle = g;
  c.fillRect(0,0,w,h);
  for (const [x,y,a,b] of [[0,0,58,7],[58,52,49,9],[107,0,21,7]]) {
    c.fillStyle='#63290780';
    c.fillRect(x,y,a,b);
    c.fillStyle='#fff0a58c';
    c.fillRect(x,y+b,a,4);
  }
});
tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
return std(0xffffff,0.49,{map:tiles, vertexColors:true, side:THREE.DoubleSide});
}
const amber=tileMaterial(['#e99213','#c56f0c','#7d410e','#cd750c','#fdb62b','#ffda6c','#f8ac23','#a75009','#e99213']);
const jade=tileMaterial(['#18545b','#164a48','#0e272a','#234847','#2e7172','#649e8b','#33706b','#184449','#18545b']);
const blue=tileMaterial(['#243f50','#213c52','#16202e','#264052','#375e6e','#7298a0','#386276','#192c3f','#243f50']);
const cinnabar=tileMaterial(['#9b3e28','#923325','#501d1e','#ac4729','#cc6239','#f8ac63','#d86a42','#702522','#9b3e28']);
const celadon=tileMaterial(['#438076','#32675e','#133f44','#3d786d','#61a287','#a8cb9c','#75ac8a','#295c59','#438076']);

function lightPanel(map) {
  const m = std(0xffffff,0.75,{map,emissiveMap:map,emissive:0xffc57e,emissiveIntensity:0.18});
  m.userData.windowGlow = true;
  return m;
}
const lattice = [0,1,2].map(style => lightPanel(canvasTexture(384,384,(c,w,h) => {
  const g = c.createRadialGradient(188,215,15,192,192,245);
  g.addColorStop(0,'#fff2bc');
  g.addColorStop(0.67,'#ffcc71');
  g.addColorStop(1,'#b95c2a');
  c.fillStyle=g;
  c.fillRect(0,0,w,h);
  c.strokeStyle='#631e14';
  c.lineWidth=9;
  c.save();
  c.translate(w/2,h/2);
  if (style===1) c.rotate(PI/4);
  for(let i=-5;i<=5;i++){
    c.strokeRect(i*64,-320,64,640);
    c.strokeRect(-320,i*64,640,64);
    for(let j=-5;j<=5;j++) if((i+j)%2===0) c.strokeRect(i*64-15,j*64-15,30,30);
  }
  c.restore();
  if(style===2) {
    disc(c,192,192,102,'#62190d');
    disc(c,192,192,88,'#ffd77d');
    disc(c,192,192,82,'#702513');
    disc(c,192,192,75,'#ffdd92');
    c.translate(192,192);
    for(let i=0;i<8;i++) {
      c.rotate(PI/4);
      c.strokeRect(-15,-69,30,37);
    }
    c.translate(-192,-192);
  }
  c.lineWidth=24;
  c.strokeRect(0,0,w,h);
  c.strokeStyle='#fab957';
  c.lineWidth=4;
  c.strokeRect(12,12,w-24,h-24);
})));

// Dải hoa văn liên hoàn trên xà ngang, có huy chương hoa sen ở chính giữa.
const frieze = std(0xffffff,0.6,{ map:canvasTexture(512,96,(c,w,h) => {
  c.fillStyle='#0e6c63';
  c.fillRect(0,0,w,h);
  c.strokeStyle='#ffc95f';
  c.lineWidth=5;
  c.strokeRect(3,3,w-6,h-6);
  c.translate(256,48);
  for(const s of signs) {
    c.save();
    c.scale(s,1);
    c.fillStyle='#173e69';
    c.beginPath();
    c.moveTo(0,-33);
    c.lineTo(136,-33);
    c.lineTo(169,0);
    c.lineTo(136,33);
    c.lineTo(0,33);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(38,0);
    c.bezierCurveTo(80,-51,95,39,139,0);
    c.bezierCurveTo(113,-25,76,39,38,0);
    c.stroke();
    c.strokeRect(180,-29,57,58);
    c.strokeRect(195,-14,27,28);
    c.restore();
  }
  disc(c,0,0,42,'#f8cf67');
  disc(c,0,0,37,'#147062');
  for(let i=0;i<8;i++) {
    c.rotate(PI/4);
    disc(c,0,22,9,'#f2cd80');
  }
  disc(c,0,0,12,'#e74c1e');
})});

// Cột, xà, đầu ngói và linh thú dùng màu theo từng instance, bất kể tầng.
function fittings(root) {
  const batches = new Map();
  const model = new THREE.Object3D();
  function add(geo,color,x,y,z,w,h,d,yaw=0,roll=0,mat=wood) {
    const key = mat===wood ? geo : mat;
    if(!batches.has(key)) batches.set(key,{geo,mat,items:[]});
    model.position.set(x,y,z);
    model.scale.set(w,h,d);
    model.rotation.set(0,yaw,roll,'YXZ');
    model.updateMatrix();
    batches.get(key).items.push([model.matrix.clone(),color]);
  }
  const bar = (...args) => add(cube,...args);
  const pole = (color,x,y,z,r,h) => add(round,color,x,y,z,r,h,r);
  const ball = (color,x,y,z,r,h=r,d=r) => add(bead,color,x,y,z,r,h,d);
  function finish() {
    const tint = new THREE.Color();
    for(const {geo,mat,items} of batches.values()) {
      const m = new THREE.InstancedMesh(geo,mat,items.length);
      items.forEach(([matrix,color],i) => {
        m.setMatrixAt(i,matrix);
        m.setColorAt(i,tint.set(color));
      });
      m.receiveShadow=true;
      m.castShadow=geo===cube || geo===round;
      root.add(m);
    }
  }
  return {add,bar,pole,ball,finish};
}

// Lưới tham số chung cho các tầng mái. Một lượt vẽ phần ngói, một lượt
// cho máng, diềm sơn, mặt dưới, bờ nóc và bờ quyết.
function surface(material) {
  const pos=[],uv=[],rgb=[],indices=[];
  const shade=new THREE.Color();
  function grid(nx,ny,sample) {
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
      const [x,y,z,color,u=0,v=0] = sample(i/nx,j/ny);
      const k=pos.length/3;
      pos.push(x,y,z);
      rgb.push(...shade.set(color).toArray());
      uv.push(u,v);
      if(i&&j) indices.push(k-nx-2,k-nx-1,k,k-nx-2,k,k-1);
    }
  }
  function finish(root) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    root.add(mesh(geo,material));
  }
  return {grid,finish};
}

// Bảo đỉnh đặt trên đại tích hoặc ngay chỗ các bờ quyết hội tụ.
// Mỗi kiểu trả về cao độ đỉnh để nhãn vẫn nằm trên cả linh thú và chóp.
function finial(f,x,y,emblem) {
  if(!emblem) return y;
  f.pole(OCHRE,x,y+0.16,0,0.25,0.22);
  f.ball(GOLD,x,y+0.26,0,0.33,0.13);
  if(emblem==='sun') {
    for(const s of signs) f.add(dragon,GOLD,x+s*0.9,y+0.2,0,0.91,0.91,1.16,s>0?0:PI);
    f.add(orbit,GOLD,x,y+0.85,0,0.65,0.65,0.9);
    f.add(globe,RED,x,y+0.85,0,0.51,0.51,0.51);
    for(const s of signs) f.ball(SUN,x-0.14,y+1.07,s*0.42,0.092);
    return y+1.57;
  }
  if(emblem==='star') {
    f.pole(OCHRE,x,y+0.55,0,0.079,0.72);
    for(let i=0;i<3;i++) f.ball(GOLD,x,y+0.41+i*0.16,0,0.31-i*0.054,0.099);
    for(const yaw of [0,PI/2]) f.add(star,SUN,x,y+0.69,0,0.91,0.91,0.51,yaw);
    return y+1.6;
  }
  if(emblem==='moon') {
    f.add(crescent,SUN,x,y+0.3,0,1.25,1.25,1.5);
    f.add(star,GOLD,x+0.3,y+0.76,0,0.43,0.43,0.64);
    return y+1.596;
  }
  if(emblem==='sphere') {
    f.pole(OCHRE,x,y+0.83,0,0.046,1.37);
    for(const yaw of [0,PI/2]) f.add(orbit,GOLD,x,y+0.85,0,0.53,0.53,0.53,yaw);
    f.ball(SUN,x,y+0.85,0,0.29);
    f.ball(GOLD,x,y+1.52,0,0.11);
    return y+1.63;
  }
  if(emblem==='lotus') {
    for(let i=0;i<8;i++) {
      const t=i*PI/4;
      f.add(bead,i%2?GOLD:SUN,x+0.31*Math.cos(t),y+0.55,-0.31*Math.sin(t),
        0.18,0.44,0.18,t,-0.82);
    }
    f.ball(SUN,x,y+0.71,0,0.24,0.44);
    return y+1.15;
  }
  f.pole(JADE,x,y+0.44,0,0.13,0.19);
  f.ball(SUN,x,y+0.59,0,0.2,0.23);
  f.add(tip,GOLD,x,y+0.91,0,0.093,0.39,0.093);
  return y+1.105;
}

// Mái tứ giác và bát giác dùng chung lưới ngói và các đường diềm.
function roof(f,skin,edge,level,wide,center=0) {
  const {a,b,y,rise,tx,tz,curl,sweep=0,octagon,emblem,swallow} = level;
  const crown = !tz;
  const top = y+rise;
  const sides=octagon?8:4;
  const lift = (u,t) => curl*Math.abs(u)**6*(1-t)**3;
  const h = (u,t,endFace=false) => y+rise*(0.3*t+0.7*t*t)+lift(u,t)
    +sweep*t**3*(endFace?1:Math.abs(u)**3);
  const profile = [[0,0,SUN],[0.008,-0.073,OCHRE],[0.038,-0.081,GOLD],
    [0.04,-0.113,WINE],[0.044,-0.165,RED],[0.07,-0.176,INK],
    [0.074,-0.21,JADE],[0.085,-0.234,BLUE],[0.105,-0.247,SUN]];
  for(let side=0;side<sides;side++) {
    const yaw=side*2*PI/sides, cs=Math.cos(yaw), sn=Math.sin(yaw);
    const [span,depth,cap,end] = octagon ? [a*Math.tan(PI/8),a,0,0] :
      side%2 ? [b,a,tz,tx] : [a,b,tx,tz];
    const local = (u,t,inset=0) => {
      const q = u*(span+(cap-span)*t-inset*(octagon?Math.tan(PI/8):1));
      const d = depth+(end-depth)*t-inset;
      return [center+q*cs+d*sn,d*cs-q*sn,q];
    };
    const rows = Math.max(4, Math.round((depth-end)*3));
    const n = Math.round(2*span/0.18);
    skin.grid(24,rows,(s,t) => {
      const u=2*s-1;
      const [x,z,q]=local(u,t);
      const color = t===1 && !crown ? 0xa66232 : t===0 ? 0xffdf95 : 0xffffff;
      return [x,h(u,t,side%2),z,color,q*n/(2*span)+n/2+0.32,t*rows];
    });
    edge.grid(24,profile.length-1,(s,t) => {
      const [inset,dy,color]=profile[Math.round(t*(profile.length-1))];
      const [x,z]=local(2*s-1,0,inset);
      return [x,h(2*s-1,0)+dy,z,color];
    });
    edge.grid(24,3,(s,t) => {
      const u=2*s-1, [x,z]=local(u,0,0.105);
      return [x*(1-t)+center*t,y-0.247+lift(u,t),z*(1-t),t===0?WINE:SHADE];
    });
    for(let i=0;i<n;i++) {
      const u=(2*i+1)/n-1;
      const [x,z]=local(u,0);
      f.add(bead,GOLD,x,h(u,0)-0.018,z,0.062,0.062,0.076,yaw);
    }

    // Mỗi mặt phụ trách bờ quyết bên phải, hai mặt kề luôn chung góc mái.
    const angle=yaw-Math.atan2(depth-end,span-cap);
    const corner = t => {
      const [x,z]=local(1,t);
      return [x,h(1,t),z];
    };
    edge.grid(8,14,(s,t) => {
      const [x,base,z]=corner(t);
      const offset=Math.sin(2*PI*s)*0.105;
      const v=Math.cos(2*PI*s);
      return [x+offset*Math.sin(angle),base+0.05+v*0.132,z+offset*Math.cos(angle),
        v>0.9?SUN:v>0.1?GOLD:v>-0.5?OCHRE:WINE];
    });
    const [x,base,z]=corner(0);
    f.add(dragon,GOLD,x,base+0.03,z,0.46,0.43,0.66,angle);
    const count=wide ? 5 : crown && !octagon ? 3 : 2;
    const length=Math.hypot(span-cap,depth-end);
    for(let i=0;i<count;i++) {
      const [px,py,pz]=corner((0.32+i*0.26)/length);
      f.add(guardian,i%2?GOLD:SUN,px,py+0.118,pz,0.24,0.29,0.39,angle);
    }
    if(!crown) {
      f.pole(OCHRE,x,base-0.32,z,0.013,0.4);
      f.add(tip,GOLD,x,base-0.59,z,0.087,0.17,0.087);
      f.ball(SUN,x,base-0.69,z,0.039);
    }
  }
  let peak=Math.max(y+curl+0.46,top+0.182);
  if(!crown) return peak;
  if(tx>0) {
    // Sống nóc cong tiếp tuyến với hàng ngói cuối. Hai đầu có thể vút đuôi én.
    const molding=[[-0.113,-0.072,WINE],[-0.113,0.123,OCHRE],[-0.14,0.144,GOLD],
      [-0.14,0.209,GOLD],[-0.06,0.24,SUN],[0.06,0.24,SUN],[0.14,0.209,GOLD],
      [0.14,0.144,GOLD],[0.113,0.123,OCHRE],[0.113,-0.072,WINE]];
    edge.grid(24,molding.length-1,(s,t) => {
      const u=2*s-1;
      const [z,dy,color]=molding[Math.round(t*(molding.length-1))];
      return [center+tx*u,h(u,1)+dy,z,color];
    });
    const scale=wide?1.05:swallow?0.96:0.65;
    for(const s of signs) {
      const x=center+s*tx;
      f.add(swallow?fork:dragon,GOLD,x,top+sweep+0.01,0,scale,scale,1.18,s>0?0:PI);
      f.ball(SUN,x,top+sweep+scale*0.3,0,0.12,0.13,0.19);
    }
    peak=Math.max(peak,top+sweep+scale+0.01);
  }
  return Math.max(peak,finial(f,center,top,emblem));
}

const doors = std(0xffffff,0.48,{map:canvasTexture(256,512,(c,w,h) => {
  const g = c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#481515');
  g.addColorStop(0.55,'#b02c1e');
  g.addColorStop(1,'#771a16');
  c.fillStyle=g;
  c.fillRect(0,0,w,h);
  for(let j=0;j<10;j++) for(let i=0;i<5;i++) {
    const x=32+48*i, y=40+48*j;
    disc(c,x+1,y+3,10,'#521613');
    disc(c,x,y,9,'#c77b2a');
    disc(c,x-2,y-2,6,'#ffcc57');
    disc(c,x-3,y-3,3,'#fff1c4');
  }
  c.lineWidth=24;
  c.strokeStyle='#541513';
  c.strokeRect(0,0,w,h);
  c.strokeStyle='#d99740';
  c.lineWidth=3;
  c.strokeRect(14,14,w-28,h-28);
})});
const knocker = new THREE.TorusGeometry(0.091,0.02,6,12);
const brass = std(GOLD,0.34);
// Hành lang ngang ở z=1.88. Mặt trong tường ở z=2.54, bản lề ở z=2.67.
const HALF_DOOR = 1.37, HALF_DEPTH = 2.925;

function entrance(root,hall,f,room,height,gate) {
  const front = HALF_DEPTH;
  const h=height-(gate?1.19:0.99);
  const leaves=[];
  for(const s of signs) {
    const hinge=put(group(),s*HALF_DOOR,0,front-0.08);
    const leaf=put(mesh(cube,doors),-s*HALF_DOOR/2,h/2,0);
    leaf.scale.set(HALF_DOOR-0.009,h,0.1);
    hinge.add(leaf,put(mesh(knocker,brass,false),-s*(HALF_DOOR-0.21),h*0.46,0.106));
    hall.add(hinge);
    leaves.push(hinge);
    // Nẹp sau bản lề che khe khi đóng, chừa khoảng quét cho cánh xoay ra sân.
    f.bar(WINE,s*HALF_DOOR,h/2,front-0.169,0.15,h,0.058);
    f.bar(WINE,s*(HALF_DOOR+0.148),h/2,front-0.01,0.186,h,0.32);
    f.bar(GOLD,s*(HALF_DOOR+0.076),h/2,front+0.152,0.036,h,0.019);
  }
  root.userData.setDoor = k => {
    const angle=THREE.MathUtils.clamp(k,0,1)*PI/2;
    leaves[0].rotation.y=-angle;
    leaves[1].rotation.y=angle;
  };
  f.bar(WINE,0,h+0.255,front-0.1,3.1,0.51,0.31);
  f.bar(GOLD,0,h+0.027,front+0.069,3,0.054,0.05);
  if(gate) {
    // Vòm đá ghép từng phiến bên ngoài ô cửa chữ nhật.
    for(let i=-9;i<=9;i++) {
      const t=i*PI/19;
      f.bar(i===0?GOLD:i%2?IVORY:0xcaa981,1.72*Math.sin(t),h-0.23+0.84*Math.cos(t),
        front+0.194,0.292,0.22,0.18,0,-t);
    }
    for(const s of signs) f.bar(IVORY,1.72*s,(h-0.23)/2,front+0.194,0.24,h-0.23,0.18);
  }
  const width=room.wide?3.1:2.47;
  const sign=canvasTexture(768,176,(c,w,h) => {
    c.fillStyle='#132c43';
    c.fillRect(0,0,w,h);
    c.lineWidth=7;
    c.strokeStyle='#f9ba4b';
    c.strokeRect(5,5,w-10,h-10);
    c.lineWidth=3;
    c.strokeRect(20,20,w-40,h-40);
    c.fillStyle='#ffde81';
    c.font='bold 78px Cambria, serif';
    c.textAlign='center';
    c.textBaseline='middle';
    c.fillText(room.title || room.name,w/2,h/2+3,w-80);
  });
  const boardY = h+(gate?0.56:0.34);
  f.bar(SHADE,0,boardY,front+0.424,width+0.085,0.648,0.14);
  const nameplate=put(mesh(panel,std(0xffffff,0.55,{map:sign,emissive:0xffdc91,emissiveMap:sign,emissiveIntensity:0.36}),false),
    0,boardY,front+0.5);
  nameplate.scale.set(width,0.58,1);
  hall.add(nameplate);
}

const silk = canvasTexture(256,128,(c,w,h) => {
  c.fillStyle='#f5210e';
  c.fillRect(0,0,w,h);
  c.fillStyle='#8e170b';
  for(let i=0;i<16;i++) c.fillRect(i*16,0,2,h);
  c.fillStyle='#ffbb48';
  for(const y of [25,31,94,100]) c.fillRect(0,y,w,3);
});
const globe = new THREE.SphereGeometry(1,24,14);
function lanterns(hall,f,room,gate,height) {
  const lamp = std(0xffffff,0.5,{map:silk, emissiveMap:silk, emissive:0xffbb58, emissiveIntensity:0.78});
  const outer=room.wide?4.62:3.47;
  const row = room.wide||gate ? [-outer,-1.94,1.94,outer] : [-2.1,2.1];
  const body = new THREE.InstancedMesh(globe,lamp,row.length);
  body.userData.flame = room.index+0.5;
  body.userData.glow = 0.78;
  const radius=room.wide||gate?0.315:0.274;
  const y=height-1.58, z=HALF_DEPTH+0.69;
  row.forEach((x,i) => {
    body.setMatrixAt(i,new THREE.Matrix4().makeScale(radius,radius*1.06,radius).setPosition(x,y,z));
    f.bar(WINE,x,y+0.68,z-0.32,0.095,0.094,0.86);
    f.pole(SHADE,x,y+0.48,z,0.014,0.45);
    for(const s of signs) f.pole(GOLD,x,y+s*radius,z,radius*0.56,0.066);
    f.ball(SUN,x,y-radius-0.094,z,0.058);
    f.add(tip,RED,x,y-radius-0.246,z,0.067,0.315,0.067);
  });
  hall.add(body);
}

// Dựng từng mặt trong hệ trục cục bộ rồi xoay khung cột quanh tâm nhà.
function storey(f,room,gate,halfW,halfD,bottom,roofY,center=0) {
  const upper=bottom>0, h=roofY-bottom;
  const lintel = upper?0.33:0.86;
  const sill = upper?0.06:gate?0.99:0.67;
  const open = h-lintel-sill;
  for(let side=0;side<4;side++) {
    const yaw=side*PI/2;
    const cs=Math.round(Math.cos(yaw)), sn=Math.round(Math.sin(yaw));
    const [span,d] = side%2 ? [halfD,halfW] : [halfW,halfD];
    const face=(u,y,v=0) => [center+cs*u+sn*(d+v),bottom+y,cs*(d+v)-sn*u];
    const beam=(color,u,y,v,w,b,depth) => f.bar(color,...face(u,y,v),w,b,depth,yaw);
    const paper=(mat,u,y,v,w,b) => f.add(panel,0xffffff,...face(u,y,v),w,b,1,yaw,0,mat);
    const entry=!upper && side===0;
    const bays = Math.max(2,Math.round(2*span/(upper?1.32:1.95)));
    const stops = entry ? (room.wide?[-span,-3.34,-1.62,1.62,3.34,span]:[-span,-1.62,1.62,span])
      : Array.from({length:bays+1},(_,i) => -span+2*span*i/bays);
    for(let i=1;i<stops.length;i++) {
      const width=stops[i]-stops[i-1], x=stops[i]-width/2;
      if(!entry || Math.abs(x)>0.01) {
        beam(upper?WINE:WALL,x,(h-0.25)/2,-0.105,width,h-0.25,0.21);
        const panes = width-(upper?0.15:gate?0.63:0.36);
        beam(WINE,x,sill+open/2,0.021,panes+0.12,open+0.08,0.075);
        paper(lattice[upper?0:room.index%3],x,sill+open/2,0.065,panes,open);
        if(!upper) {
          beam(WINE,x,sill-0.035,0.084,width,0.14,0.19);
          beam(GOLD,x,sill+0.012,0.191,width,0.038,0.026);
          beam(SHADE,x,0.126,0.015,width,0.252,0.22);
          beam(IVORY,x,0.227,0.03,width,0.089,0.26);
          for(const s of signs) beam(RED,x+s*panes*0.25,sill+open/2,0.086,0.05,open,0.067);
          beam(WINE,x,sill+open*0.74,0.1,panes,0.073,0.093);
        }
      }
      if(!upper) paper(frieze,x,h-0.81,0.194,width,0.32);
    }
    beam(INK,0,h-lintel/2-0.08,0,span*2+0.22,lintel-0.16,0.36);
    beam(upper?GOLD:RED,0,h-lintel-0.028,0.11,span*2+0.3,upper?0.053:0.15,0.225);
    if(upper) beam(GOLD,0,0.03,0.042,span*2+0.21,0.064,0.16);
    const radius=upper?0.094:room.wide?0.202:0.164;
    for(const u of stops.slice(1)) {
      f.pole(RED,...face(u,(h-0.33)/2,0.108),radius,h-0.33);
      if(!upper) {
        f.pole(IVORY,...face(u,0.118,0.108),radius*1.56,0.236);
        f.pole(GOLD,...face(u,0.31,0.108),radius*1.23,0.088);
        f.pole(GOLD,...face(u,h-1.02,0.108),radius*1.1,0.078);
      }
    }
    if(upper) continue;
    // Đấu củng xếp ba lớp vươn dần ra đỡ tàu mái.
    const n=Math.ceil(2*span/0.85);
    for(let i=0;i<=n;i++) {
      const u=span*(2*i/n-1);
      beam(JADE,u,h-0.572,0.205,0.265,0.135,0.34);
      beam(BLUE,u,h-0.46,0.268,0.56,0.115,0.34);
      beam(GOLD,u,h-0.462,0.45,0.15,0.093,0.042);
      for(const s of signs) beam(JADE,u+s*0.196,h-0.344,0.27,0.13,0.127,0.53);
    }
    beam(RED,0,h-0.268,0.27,span*2+0.8,0.079,0.48);
  }
}

// Từ mái hiên lên đỉnh: men, nửa rộng, nửa sâu, độ vồng, nửa rộng và
// nửa sâu tại đỉnh, độ vểnh góc, chiều cao hàng cửa bên dưới, kiểu nóc.
function tier(tile,a,b,rise,tx,tz,curl,gap=0,detail={}) {
  return {tile,a,b,rise,tx,tz,curl,gap,...detail};
}

const roofs = {
  // Kim Loan Điện: ba lớp hoàng lưu ly, lưỡng long chầu nhật.
  orchestrator: [
    tier(amber,6.62,4.31,0.9,4.54,2.5,0.85),
    tier(amber,5.73,3.53,0.8,3.67,1.88,0.72,1.08),
    tier(amber,4.94,3.04,1.61,2.74,0,0.74,1.03,{sweep:0.34,emblem:'sun'}),
  ],
  // Quan Tinh Các: ba tầng thu dần tới đài ngắm sao.
  'basecode-surveyor': [
    tier(jade,4.56,3.79,0.64,2.52,1.99,0.6),
    tier(jade,3.51,2.98,0.65,1.47,1.27,0.53,0.74),
    tier(jade,2.38,2.19,1.46,0,0,0.57,0.73,{emblem:'star'}),
  ],
  // Đan Thanh Các: mái son xòe, hai đầu nóc chẻ đuôi én.
  'design-analyst': [
    tier(cinnabar,5.13,4.07,2.02,2.97,0,1.1,0,{sweep:0.74,swallow:true,emblem:'lotus'}),
  ],
  // Cẩm Tú Cung: hai dải men như hai lớp gấm, nếp trên nhọn và mảnh.
  'html-builder': [
    tier(jade,5.04,3.95,0.81,2.56,1.85,0.95),
    tier(celadon,3.94,2.96,1.69,1.27,0,0.99,0.82,{sweep:0.41,emblem:'pearl'}),
  ],
  // Minh Nguyệt Cung: lầu bát giác, trăng khuyết trên nền men lam.
  'html-reviewer': [
    tier(blue,4.7,3.94,0.88,1.69,1.69,0.57),
    tier(blue,3.09,3.09,1.65,0,0,0.47,0.77,{octagon:true,emblem:'moon'}),
  ],
  // Huyền Cơ Điện: đài cao vuông, hỗn thiên nghi trên chóp.
  'backend-config': [
    tier(blue,4.68,3.91,0.81,1.99,1.95,0.48),
    tier(amber,3.01,2.97,1.84,0,0,0.51,1.42,{emblem:'sphere'}),
  ],
  // Văn Uyên Các: mái thấp dài như cuộn thư mở giữa rặng trúc.
  'asset-data': [
    tier(celadon,5.26,3.78,1.68,3.44,0,0.59,0,{sweep:0.12}),
  ],
  // Văn Hoa Điện: hai mái dài gần bằng nhau, đuôi én xanh thẫm.
  'block-coder': [
    tier(blue,4.93,3.86,0.77,3.38,2.03,0.52),
    tier(blue,4.61,3.23,1.41,2.65,0,0.71,0.78,{sweep:0.37,swallow:true}),
  ],
  // Trường Xuân Cung: bốn cánh mái uốn về một đóa sen.
  'block-fixer': [
    tier(jade,4.79,4.17,2.68,0,0,1.02,0,{emblem:'lotus'}),
  ],
  // Thần Vũ Lâu: hai vọng gác cân xứng trên cổng vòm.
  'block-tester': [
    tier(amber,5.11,3.89,0.74,3.6,1.71,0.52),
    tier(blue,2.02,2.57,1.54,0,0,0.53,1.22,{twin:2.24,emblem:'pearl'}),
  ],
};

export function buildPalace(id,room) {
  const hall=put(group(),0,0,-0.175);
  const root=group(hall);
  const f=fittings(hall), skins=new Map(), edge=surface(glaze);
  const gate=id==='block-tester', wide=room.wide;
  const first=wide?4.68:gate?4.89:4.66;
  const layers=roofs[id]??roofs['asset-data'];
  storey(f,room,gate,wide?5:3.6,HALF_DEPTH,0,first);
  entrance(root,hall,f,room,first,gate);
  lanterns(hall,f,room,gate,first);
  let y=first, crestHeight=0;
  layers.forEach((layer,i) => {
    const {tile,rise,gap,twin}=layer;
    const previous=layers[i-1];
    if(!skins.has(tile)) skins.set(tile,surface(tile));
    if(twin) {
      // Sân thượng nối hai vọng gác. Lan can chừa khoảng trời giữa hai mái.
      const {tx,tz}=previous;
      f.bar(WINE,0,y-0.07,0,2*tx,0.14,2*tz);
      for(const s of signs) {
        const z=s*(tz-0.12), span=2*twin-tx;
        f.bar(GOLD,0,y+0.43,z,2*span,0.075,0.12);
        for(let k=-2;k<=2;k++) f.pole(RED,k*span/2,y+0.21,z,0.05,0.42);
      }
    }
    for(const x of twin?[-twin,twin]:[0]) {
      if(previous) {
        storey(f,room,gate,previous.tx-Math.abs(x)+0.03,previous.tz+0.03,y-0.02,y+gap,x);
      }
      const level={...layer,y:y+gap};
      crestHeight=Math.max(crestHeight,roof(f,skins.get(tile),edge,level,wide,x));
    }
    y+=gap+rise;
  });
  root.userData.crestHeight=crestHeight;
  for(const skin of skins.values()) skin.finish(hall);
  edge.finish(hall);
  f.finish(hall);
  return root;
}
