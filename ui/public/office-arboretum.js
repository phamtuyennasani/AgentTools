// Mười vườn bên hồ. Tọa độ của từng gốc tính theo mặt đảo, cùng hệ với bờ đá.
import * as THREE from 'three';
import { canvasTexture, rng } from './office-parts.js';

const TAU = 2*Math.PI;
const V = THREE.Vector3, up = new V(0,1,0);
const around = (p,a,r,h=0) => new V(p.x+r*Math.cos(a),p.y+h,p.z+r*Math.sin(a));

// Vẽ chùm lá trên nền trong suốt. Các lớp tán nghiêng theo những hướng khác
// nhau nên nhìn được từ trên, dưới mặt nước phản chiếu và khi xoay sát gốc.
function foliageMap(kind) {
  const random = rng(587);
  return canvasTexture(256,256,c=>{
    const ellipse = (x,y,w,h,angle) => {
      c.beginPath();
      c.ellipse(x,y,w,h,angle,0,TAU);
      c.fill();
    };
    const tint = v=>{ c.fillStyle='rgb('+[v,v,v].join(',')+')'; };
    if(kind==='trúc') {
      for(let k=-1;k<=1;k++) {
        c.save();
        c.translate(14,157);
        c.rotate(k*.49);
        c.strokeStyle='#b7b7b7';
        c.lineWidth=2.6;
        c.beginPath();
        c.moveTo(0,0);
        c.quadraticCurveTo(116,-74,216,-17);
        c.stroke();
        for(let j=0;j<19;j++) {
          const t=(j+random())/21;
          const a=.59*t+(j%2 ? .42 : -.96)+random()*.45;
          const d=24+random()*18;
          tint(172+random()*83);
          ellipse(t*(232-16*t)+d*Math.cos(a),t*(131*t-148)+d*Math.sin(a),d,4+random()*5,a);
        }
        c.restore();
      }
      return;
    }
    if(kind==='tử đằng') {
      for(let j=0;j<115;j++) {
        const t=random(), w=94*(1-.86*t);
        tint(162+random()*73+20*t);
        ellipse(128+(random()-.5)*w*2,17+220*t,w*.27,8.5,random()-.5);
      }
      return;
    }
    for(let j=0;j<158;j++) {
      const a=random()*TAU, r=100*Math.sqrt(random())*(1+.08*Math.sin(7*a));
      const x=128+r*Math.cos(a), y=128+r*Math.sin(a);
      const size=9+random()*10;
      tint(174+random()*81);
      if(kind==='hoa') {
        for(let b=0;b<5;b++) {
          const angle=a+TAU*b/5;
          ellipse(x+Math.cos(angle)*size*.52,y+Math.sin(angle)*size*.52,size*.61,size*.48,angle);
        }
        c.fillStyle='#b57c55';
        ellipse(x,y,size*.25,size*.25,0);
      } else if(kind==='phong') {
        for(let b=-2;b<=2;b++) ellipse(x,y,size*(1.3-.15*Math.abs(b)),size*.29,a+b*.51);
      } else if(kind==='bạch quả') {
        c.beginPath();
        c.moveTo(x,y);
        c.arc(x,y,size*1.33,a-.95,a+.95);
        c.fill();
      } else {
        const needle=kind==='tùng';
        ellipse(x,y,size*1.27,size*(needle ? .4 : .62),random()*2.5);
      }
    }
  });
}

// Đá tai mèo có sống dọc, thắt eo và rêu lục bám mặt trên.
function limestone() {
  const pos=[], colors=[], indices=[], random=rng(739);
  for(const [height,radius,tone] of [
    [-.1,1,0x455963],[.38,.72,0x839a9d],[.59,.54,0x6e8486],
    [.86,.81,0x9cada7],[.99,.44,0x79955c],[1.09,0,0xaab867],
  ]) {
    for(let j=0;j<6;j++) {
      const a=TAU*j/6, r=radius*(.66+random()*.5);
      pos.push(Math.cos(a)*r-.28*height,height+r*.12*random(),Math.sin(a)*r);
      const col=new THREE.Color(tone).multiplyScalar(.78+random()*.39);
      colors.push(col.r,col.g,col.b);
      const i=pos.length/3-1, next=i+(j===5?-5:1);
      if(i>=6 && radius) indices.push(i-6,i,next);
      if(i>=6) indices.push(i-6,next,next-6);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Một lượt vẽ cho mỗi loại cành, chùm lá hay chi tiết đá, dùng chung cả mười đảo.
function nursery() {
  const batches=new Map(), origin=new THREE.Matrix4(), dummy=new THREE.Object3D();
  const stone=new THREE.MeshStandardMaterial({roughness:.92});
  const card=new THREE.PlaneGeometry();
  function register(name,geometry,material=stone) {
    batches.set(name,{geometry,material,items:[]});
  }
  register('cành',new THREE.CylinderGeometry(.68,1,1,6,1,true));
  register('mấu',new THREE.IcosahedronGeometry(1));
  register('đá',limestone(),new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  register('đốt',new THREE.CylinderGeometry(1,1,1,6,1,true));
  register('bệ',new THREE.CylinderGeometry(.92,1,1,8));
  register('mái',new THREE.LatheGeometry([[.01,0],[1,.06],[1.09,.19],[.72,.2],[.43,.34],[.2,.56],[0,.56]]
    .map(([x,y])=>new THREE.Vector2(x,y)),6));
  register('đèn',new THREE.CylinderGeometry(1,1,1,6),new THREE.MeshStandardMaterial({
    emissive:0xff9c3c,emissiveIntensity:.42,
  }));
  function add(kind,p,w,h,d,color,yaw=0,pitch=0,roll=0) {
    if(!batches.has(kind)) register(kind,card,new THREE.MeshLambertMaterial({
      map:foliageMap(kind),side:THREE.DoubleSide,alphaTest:.33,
    }));
    dummy.position.copy(p);
    dummy.scale.set(w,h,d);
    if(yaw.isQuaternion) dummy.quaternion.copy(yaw);
    else dummy.rotation.set(pitch,yaw,roll,'YXZ');
    dummy.updateMatrix();
    batches.get(kind).items.push([dummy.matrix.clone().premultiply(origin),color]);
  }
  function rod(a,b,r,color=0x654338,kind='cành') {
    const axis=new V().subVectors(b,a);
    const len=axis.length();
    add(kind,a.clone().lerp(b,.5),r,len+.48*r,r,color,new THREE.Quaternion().setFromUnitVectors(up,axis.normalize()));
  }
  function finish(parent) {
    for(const [name,{geometry,material,items}] of batches) {
      if(!items.length) continue;
      const mesh=new THREE.InstancedMesh(geometry,material,items.length);
      const tint=new THREE.Color();
      items.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,tint.set(color));
      });
      mesh.name='Vườn Tây Hồ · '+name;
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.layers.enable(1);
      parent.add(mesh);
    }
  }
  return {origin,add,rod,finish};
}

// Tháp lục giác sau rặng bách và đèn đá dưới gốc tùng.
function pagoda({add},x,floors) {
  const z=.49;
  const base=(y,r,h,color,kind='bệ')=>add(kind,new V(x,y,z),r,h,r,color);
  base(.14,.56,.32,0x8e908a);
  base(.34,.48,.11,0xd8ceb0);
  base(.8,.19,.91,0x9ba193);
  base(1.18,.44,.19,0xb5b7a5);
  let y=1.27;
  for(let j=0;j<floors;j++) {
    const s=1-.095*j, h=.51*s;
    base(y+.5*h,.35*s,h,0xffda8b,'đèn');
    for(let k=0;k<6;k++) {
      const p=around(new V(x,y+h/2,z),TAU*k/6,.36*s);
      add('đốt',p,.051*s,h,.051*s,0x585e58);
    }
    base(y+h,.47*s,.12*s,0xc3beac);
    base(y+h,.8*s,.81*s,0x445b60,'mái');
    base(y+h+.18*s,.58*s,.044*s,0xcc9c51,'đốt');
    y+=h+.4*s;
  }
  base(y+.07,.18,.16,0xc4a064);
  base(y+.28,.065,.37,0x988558);
  base(y+.47,.122,.15,0xe1b76b,'mấu');
}

function bamboo({rod,add},random) {
  for(let j=0;j<9;j++) {
    const a=j*2.4, height=3.53+random()*1.92;
    const root=around(new V(),a,.31+random()*.51);
    const point=t=>around(root,a,t*t*(1.52-height*.14),t*height);
    const radius=.058+random()*.046;
    for(let i=1;i<=9;i++) {
      const p=point(i/9);
      const width=radius*(1-.039*i);
      rod(point((i-1)/9),p,width,i<5?0x49854a:0x84b151,'đốt');
      add('đốt',p,width*1.22,.048,width*1.22,0xd3d978);
      if(i<=3) continue;
      for(let side=0;side<2;side++) {
        const angle=a+side*Math.PI+random()*.78;
        const len=.63+random()*.78;
        const end=around(p,angle,.31,.24);
        rod(p,end,.027,0x64894e);
        add('trúc',around(end,angle,len*.42,.06),len,len*.83,1,
          i<7?0x378254:random()>.54?0x75b33f:0xb0d24c,-angle,-random()*1.26,.26);
      }
    }
  }
}

// Màu dưới tán, giữa tán và đầu ngọn đón nắng.
const crowns = [
  ['bạch quả',0xca7616,0xffba0a,0xffeb59],
  ['tùng',0x0b423f,0x217462,0x77a454],
  ['hoa',0xbd486a,0xff91ae,0xffdcdf],
  ['hoa',0x811534,0xdf2541,0xff765d],
  ['lá',0x274755,0x4d7c5c,0x91b760],
  ['tùng',0x173e44,0x217256,0x6a9a57],
  null, // Rặng trúc mọc thành khóm, không chia tầng.
  ['phong',0x95212a,0xe43516,0xff8e17],
  ['hoa',0xbb807d,0xffefe2,0xfffef1],
  ['tùng',0x143e41,0x166452,0x58916b],
];

function tree(g,index,random,side) {
  const {add,rod}=g;
  const [kind,dark,mid,sun]=crowns[index];
  const pine=index===1 || index===9, cypress=index===5, vine=index===4;
  const ginkgo=index===0, plum=index===8;
  const lift=index===1?1.12:0;
  const bend=cypress ? .14 : ginkgo ? .28 : pine ? .94 : .65;
  const trunk=[];
  for(let i=0;i<=6;i++) {
    const t=i/6;
    const x=side*bend*(Math.sin(t*6.3-.91)*.68+.51);
    const p=new V(x,lift-.06+t*(pine ? 4.49 : 4.94),.19*Math.sin(7*t));
    if(i) {
      const width=.31-.039*i, bark=plum?0x553437:0x654332;
      rod(trunk[i-1],p,width,bark);
      add('mấu',p,width*.86,width,width*.86,bark);
    }
    if(i && vine) {
      const twist=(q,k)=>around(q,k*2.3,.31-.025*k);
      rod(twist(trunk[i-1],i-1),twist(p,i),.139-.012*i,0x8b5742);
    }
    trunk.push(p);
  }
  for(let i=0;i<5;i++) rod(around(trunk[0],i*1.26,0,.45),around(trunk[0],i*1.26,.64,-lift*.64),.16);

  const tones=[dark,mid,sun].map(c=>new THREE.Color(c));
  function crown(p,r) {
    const depth=pine ? .47 : cypress ? 1.62 : vine ? .63 : ginkgo ? 1.36 : .98;
    for(let i=0;i<15;i++) {
      const a=i*2.4, level=(i+random())/15;
      const pos=around(p,a,r*(.18+random()*.48),(level-.47)*r*depth);
      const w=r*(.83+random()*.69);
      const light=1.42*level+random()*.58;
      const color=light<1 ? tones[0].clone().lerp(tones[1],light) : tones[1].clone().lerp(tones[2],light-1);
      const pitch=cypress ? -.23-random()*.62 : pine ? -.94-random()*.64 : -.25-random()*1.25;
      add(kind,pos,w,w*depth,1,color,a+random()*2.2,pitch,random()*.62-.31);
    }
    if(index===3) {
      for(let j=0;j<6;j++) add('lá',around(p,j,r*.65,-.28),r*1.31,r,1,0x376542,j,-1);
    }
    if(vine) {
      for(let j=0;j<12;j++) {
        const a=j*2.4, len=.74+random()*1.37;
        const pos=around(p,a,r*(.61+random()*.52),-.41*len);
        add('tử đằng',pos,.24+random()*.26,len,1,[0xad60dc,0xc899ff,0x7842b5][j%3],
          random()*Math.PI,-.2,random()*.25-.125);
      }
    }
  }

  const count=pine?8:cypress?11:13;
  const phase=random()*TAU;
  for(let j=0;j<count;j++) {
    const t=j/count, a=phase+j*2.4;
    const node=1.72+t*3.47, joint=Math.floor(node);
    const start=trunk[joint].clone().lerp(trunk[joint+1],node-joint);
    const span=cypress ? .62 : ginkgo ? 1.51 : pine ? 1.85 : 1.66;
    const reach=span*(1-.49*t*t)*(.88+random()*.27);
    const rise=pine ? .49+random()*.55 : cypress ? .93 : 1.38+random()*.62-.63*t;
    const end=around(start,a,reach,rise);
    const fork=around(start,a+.35,reach*.57,rise*(.19+random()*.35));
    const tip=around(fork,a-.97,.67,.43+random()*.39);
    rod(start,fork,.133-.056*t);
    rod(fork,end,.081-.034*t);
    rod(fork,tip,.053-.016*t);
    const width=(cypress ? .54 : plum ? .56 : pine ? .93 : .78)*(1-.19*t);
    crown(end,width);
    if(!cypress) crown(tip,width*.68);
  }
  crown(trunk[6],cypress ? .61 : .84);
  if(index===5 || index===9) pagoda(g,-side*1.18,index===5?4:1);
}

export function plantIsles(parent,isles) {
  const g=nursery();
  for(const {index,groves} of isles) {
    groves.forEach(([x,z,scale],j)=>{
      const random=rng(371+index*7137+j*1931), side=j%2?1:-1;
      g.origin.makeRotationY((random()-.5)*.81).scale(new V(scale,scale,scale)).setPosition(x,0,z);
      for(let k=0;k<5;k++) {
        const p=around(new V(),k*2.4,k===0?0:.47+random()*.61);
        const h=index===1 ? [1.57,1.17,2.95,1.83,.69][k] : .36+random()*.59;
        const r=k===0 ? .93 : .29+random()*.38;
        g.add('đá',p,r,h,r*.83,0xffffff,random()*TAU);
        // Bụi dương xỉ ở khe đá che chân rễ, chừa lộ các mặt dựng đứng.
        const fern=around(p,k*2.4,.73*r,Math.min(.31,h*.41));
        for(let i=0;i<3;i++) g.add('lá',fern,r*1.44,.51,1,
          [0x457534,0x93b93f,0x6e9739][i],k+2*i,-.63);
      }
      if(index===6) bamboo(g,random);
      else tree(g,index,random,side);
    });
  }
  g.finish(parent);
}
