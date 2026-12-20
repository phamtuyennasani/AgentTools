// Thuyền du hồ, mũi về -X, mạn gần ở +Z. Gốc thuyền nằm trên mặt nước.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, group, mesh, put, std, ball, box, cyl, rbox, canvasTexture } from './office-parts.js';
import { buildFigure, FIGURE } from './office-figure.js';
import { ROOMS } from './office-layout.js';

const PI = Math.PI, TAU = 2 * PI;
const brass = std(0xffca67), teal = std(0x205554);
const lacquer = std(0xffffff, .56, {vertexColors:true, side:THREE.DoubleSide});

// Mỗi cụm cứng (vỏ thuyền, nón, mái chèo, khung ô) dùng một lần vẽ.
function assemble(parts) {
  const buffers = parts.map(part => {
    part.updateMatrix();
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    g.applyMatrix4(part.matrix);
    g.deleteAttribute('uv');
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i=0; i<colors.length; i+=3) part.material.color.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    return g;
  });
  return mesh(mergeGeometries(buffers),lacquer);
}

function hull() {
  const parts=[];
  const deck = u => .105 + .404 * Math.max(0,(Math.abs(u)-.62)/.38)**2;
  const beam = u => .69 * (1-Math.abs(u)**3.25);
  const rail = u => .335 + .04*u*u + (.34-.045*u)*Math.abs(u)**5;
  // Tiết diện khép từ lườn, qua be sơn, nẹp đồng rồi trở vào mặt ván.
  for (const side of [-1,1]) {
    const rows=[];
    for (let i=0; i<=48; i++) {
      const u=i/24-1, w=side*beam(u), h=rail(u), d=deck(u), y=-.037+.48*u**8;
      rows.push([
        [2.15*u,y,0], [2.15*u,y,.72*w], [2.26*u,y+.086,.86*w],
        [2.29*u,y+.112,.89*w], [2.35*u,h-.135,.95*w], [2.36*u,h-.111,.96*w],
        [2.38*u,h-.054,.98*w], [2.4*u,h-.05,w], [2.4*u,h,w],
        [2.4*u,h,.906*w], [2.32*u,d,.826*w], [2.32*u,d,0],
      ]);
    }
    const finish=[M.roseDark,M.rose,M.lacquer,M.roseLight,brass,teal,M.roseDark,M.rose,brass,M.rose,M.wood];
    finish.forEach((mat,j) => {
      const positions=[], indices=[];
      rows.forEach((row,i) => {
        positions.push(...row[j],...row[j+1]);
        const n=i*2;
        if (i) indices.push(n-2,n,n+1,n-2,n+1,n-1);
      });
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setIndex(indices);
      g.computeVertexNormals();
      parts.push(mesh(g,mat));
    });
    for (let i=-6; i<=6; i++) {
      const u=i/7.2;
      parts.push(put(ball(.018,brass,7),2.37*u,rail(u)-.082,.972*side*beam(u)));
    }
  }
  for (let i=-9; i<=9; i++) {
    const u=i/10;
    parts.push(put(box(.012,.008,1.65*beam(u),M.roseLight),2.32*u,deck(u),0));
  }
  // Bục kê chân trước đôn và hai đòn ngang ở đuôi.
  parts.push(put(rbox(.52,.054,.25,.021,M.roseLight),-1.095,.331,.272,0,-.46));
  for (const z of [-.15,.15]) parts.push(put(box(.05,.233,.214,M.rose),-1.095+z*.896,.221,.272+z*.444,0,-.46));
  for (const x of [1.54,1.72]) parts.push(put(box(.17,.07,.85,M.roseLight),x,.32,0));
  // Đèn lồng có tua son trước mũi.
  parts.push(put(cyl(.021,.032,1.03,M.rose,10),-1.735,.657,0),
    put(box(.446,.04,.038,M.rose),-1.897,1.15,0,0,0,-.105),
    put(cyl(.009,.009,.18,brass,7),-2,1.09,0),
    put(cyl(.018,.033,.12,M.lacquer,10),-2,.622,0));
  for (const y of [.684,1.022]) parts.push(put(cyl(.073,.073,.044,brass,12),-2,y,0));
  return assemble(parts);
}

// Giấy dầu vẽ mai trắng và nụ son trên hai nhánh mực, màu đậm dần về mép.
function plumPaper() {
  return canvasTexture(512,512,c => {
    c.translate(256,256);
    const tint=c.createRadialGradient(0,0,8,0,0,248);
    tint.addColorStop(0,'#ffefbc');
    tint.addColorStop(.66,'#fa9474');
    tint.addColorStop(1,'#c32844');
    c.fillStyle=tint;
    c.fillRect(-256,-256,512,512);
    const line=(width,color,path)=>{
      c.lineWidth=width;
      c.strokeStyle=color;
      c.stroke(new Path2D(path));
    };
    c.lineCap='round';
    line(10,'#562634','M-258 0 Q-190 2 -151 55 T-70 96 Q-28 130 40 118');
    line(5,'#773133','M-154 52 Q-109 26 -101 -52 M-107 84 Q-95 149 -128 193 M-84 92 Q-54 78 -45 41 M-44 109 Q8 155 106 142');
    line(8,'#562634','M260 18 Q181 6 157 -36 T122 -120 Q96 -132 84 -174');
    line(4,'#773133','M179 -12 Q121 -8 83 -38 M148 -52 Q189 -80 171 -142 M133 -99 Q90 -77 43 -100');
    for (const [x,y,r] of [[-188,21,22],[-121,21,14],[-101,-46,8],[-132,73,31],[-106,147,20],
      [-130,183,10],[-53,48,16],[-50,108,23],[22,123,15],[83,144,10],[188,-9,24],[172,-91,17],
      [116,-108,29],[91,-154,14],[98,-32,14],[57,-96,8],[157,61,10],[-42,-145,12]]) {
      c.save();
      c.translate(x,y);
      c.rotate(x);
      c.fillStyle='#345750';
      c.beginPath();c.ellipse(r,-r,.38*r,1.26*r,.79,0,TAU);c.fill();
      for(let i=0; i<5; i++) {
        c.rotate(TAU/5);
        c.fillStyle=r<11?'#ae1b3c':i%2?'#ffebcc':'#fff9e7';
        c.beginPath();c.ellipse(0,-.73*r,.54*r,.78*r,0,0,TAU);c.fill();
      }
      c.fillStyle='#bc3045';
      c.beginPath();c.arc(0,0,.4*r,0,TAU);c.fill();
      c.fillStyle='#ffcf60';
      for(let i=0; i<7; i++) {
        c.rotate(TAU/7);
        c.beginPath();c.arc(0,.35*r,.102*r,0,TAU);c.fill();
      }
      c.restore();
    }
    for (let i=0; i<24; i++) {
      c.rotate(TAU/24);
      line(2,'#80202955','M0 0L0 250');
      line(1.5,'#fff3bb77','M2 0L2 250');
    }
    for (const r of [224,232,242]) {
      c.strokeStyle=r===242?'#751d30':'#ffdc95';
      c.lineWidth=r===232?4:2;
      c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
    }
  });
}

function parasol() {
  const frame=[put(cyl(.018,.019,1.69,M.roseLight,10),0,.69,0),
    put(cyl(.029,.029,.23,M.rose,10),0,-.035,0),
    put(cyl(.04,.04,.083,brass,12),0,-.153,0),
    put(cyl(.043,.064,.101,M.lacquer,12),0,1.545,0),
    put(ball(.043,brass,12),0,1.607,0)];
  const positions=[],uv=[],indices=[];
  for(let i=0; i<=72; i++) {
    const a=i*TAU/72, x=Math.cos(a), z=Math.sin(a);
    for(let j=0; j<=5; j++) {
      const u=j/5, r=u*(i%3?.926:.94), k=positions.length/3;
      positions.push(r*x,1.515-.29*u**1.42-(i%3?.015:0)*u,r*z);
      uv.push(.5+r*x*.516,.5-r*z*.516);
      if(i && j) indices.push(k-7,k-1,k,k-7,k,k-6);
    }
    if(i<72 && i%3===0) frame.push(put(ball(.022,brass,7),.941*x,1.224,.941*z));
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const paper=std(0xffffff,.76,{map:plumPaper(),side:THREE.DoubleSide});
  return group(assemble(frame),mesh(g,paper));
}

function reedHat() {
  const parts=[put(cyl(.069,.735,.476,M.bamboo,36),0,.492,0),
    put(cyl(.736,.736,.023,M.roseLight,36),0,.248,0),
    put(cyl(.063,.13,.061,teal,18),0,.709,0)];
  for(let i=0; i<18; i++) {
    const a=i*TAU/18;
    const rib=put(cyl(.005,.009,.81,M.woodDark,5),.405*Math.cos(a),.494,.405*Math.sin(a));
    rib.rotation.set(0,-a,.95,'YZX');
    parts.push(rib);
  }
  return put(assemble(parts),0,.006,-.024,-.225);
}

function paddle() {
  const blade=new THREE.Shape();
  blade.moveTo(-.026,-1.12);
  blade.bezierCurveTo(-.047,-1.36,-.157,-1.36,-.132,-1.933);
  blade.quadraticCurveTo(0,-2.068,.132,-1.933);
  blade.bezierCurveTo(.157,-1.36,.047,-1.36,.026,-1.12);
  blade.closePath();
  return assemble([
    put(cyl(.032,.028,1.59,M.wood,12),0,-.46,0),
    put(cyl(.036,.036,.072,teal,12),0,.271,0),
    put(ball(.041,brass,10),0,.335,0),
    put(cyl(.035,.035,.085,M.rose,10),0,-1.09,0),
    put(mesh(new THREE.ExtrudeGeometry(blade,{depth:.042,bevelEnabled:false}),M.roseLight),0,0,-.021),
    put(cyl(.024,.008,.721,brass,7),0,-1.463,.019),
  ]);
}

export function createSkiff(glow) {
  const lamp=std(0xe73a28,.72,{emissive:0xff621d});
  const lantern=put(ball(.144,lamp,20),-2,.854,0);
  lantern.scale.y=1.25;
  const boat=group(hull(),lantern,glow(1.3,-2,.854,.15));
  const pilot=buildFigure(0x448886,'boatman',{hair:'knot',band:true,trim:0x163d51});
  pilot.actor.scale.setScalar(.76);
  boat.add(put(pilot.actor,.98,.105,.15));
  const umbrella=parasol(), oar=paddle();
  pilot.actor.add(oar);
  pilot.head.add(reedHat());

  // Mỗi cung dùng lại một nhân vật ngồi thuyền, cùng một chiếc ô. Khách mặc định có khóa null.
  const guests=new Map();
  let guest, guestId, elapsed=0, currentOffering=null;
  const reflect=o=>{
    o.layers.enable(1);
    o.castShadow=false;
  };
  umbrella.traverse(reflect);
  function setVisitor(id) {
    const key=typeof id==='string' && Object.hasOwn(ROOMS,id) ? id : null;
    if(key===guestId) return;
    if(!guests.has(key)) {
      const person=key===null
        ? buildFigure(0xf7c1b6,'guest',{girl:true,hair:'bun',trim:0xbc334d})
        : buildFigure(ROOMS[key].tint,key);
      put(person.actor,-.96,.105,0,0,-.46).scale.setScalar(.75);
      person.actor.add(person.chair);
      person.skirt.panel.scale.set(1.08,.815,1.16);
      person.skirt.panel.position.y=.026;
      for(const leg of person.legs) leg.hip.position.z=.014;
      person.skirt.front.low.rotation.x=PI/2;
      person.skirt.back.low.rotation.x=-PI/2;
      person.actor.traverse(reflect);
      guests.set(key,person);
    }
    guest?.actor.removeFromParent();
    guestId=key;
    guest=guests.get(key);
    umbrella.scale.y=key==='orchestrator' ? 1.125 : 1;
    guest.actor.add(umbrella);
    boat.add(guest.actor);
    poseGuest(elapsed,currentOffering);
  }
  function visitor(id) {
    return guestId!==null && id===guestId ? guest.actor : null;
  }

  const sitting={stand:0,phase:3.7,walkT:0},standing={stand:1,phase:1.5,walkT:0};
  const hands={left:new THREE.Vector3(),right:new THREE.Vector3()};
  // updateCloth dùng toạ độ bàn. Quy đổi từ vị trí đạo cụ ở gốc nhân vật.
  function pose(person,state,t,tilt) {
    const sit=(1-state.stand)*PI/2;
    person.body.rotation.x=tilt;
    for(const leg of person.legs) {
      leg.hip.rotation.x=-sit-tilt;
      leg.knee.rotation.x=sit;
    }
    person.skirt.front.up.rotation.x=-sit-tilt;
    person.skirt.back.up.rotation.x=.94*sit-tilt;
    hands.left.z+=FIGURE.seatZ;
    hands.right.z+=FIGURE.seatZ;
    person.updateCloth(state,t,1,hands);
    const blink=1-.94*Math.max(0,Math.cos(t*1.81+state.phase))**180;
    for (const eye of person.eyes) eye.scale.y=blink;
  }
  const toActor=new THREE.Matrix4(), lotus=new THREE.Vector3();
  const restL=new THREE.Vector3(-.13,.917,.351);
  const restR=new THREE.Vector3(.14,.903,.326);
  function offerLantern(t,{center,reach,release,watch,hold}) {
    // Tựa người tới mạn thuyền, rồi nán nhìn hoa trôi khi hai tay đã về trên gối.
    const retract=Math.max(0,(release-.12)/.88);
    const grasp=release>0 ? 1-retract : hold;
    const bend=release>0 ? 1-retract : reach;
    const follow=Math.sin(Math.PI*release)*(1-retract);
    const tilt=.058+.012*Math.sin(t*1.24)+.698*bend+.057*follow+.116*watch*(1-bend);
    guest.actor.rotation.y=-.35+.062*bend;
    guest.body.position.z=.082*bend;
    // Dải lụa trên tóc rủ theo góc đầu so với mặt nước. Sau khi đặt vải,
    // trừ phần nghiêng của thân để mặt chỉ hơi cúi, mắt vẫn thấy rõ.
    guest.head.rotation.set(.08+.076*grasp+.20*watch+.024*Math.sin(1.7*t)+.26*tilt,
      -.028+.131*watch+.034*Math.sin(.92*t),-.043+.057*bend);

    // Tâm bệ đèn ở hệ tọa độ thuyền. Lúc buông tay chỉ theo đèn một đoạn ngắn,
    // rồi mở hai bàn tay ra hai bên và rút về theo cung cong phía trên be.
    guest.actor.updateMatrix();
    if(release>0)lotus.set(-1.21,.61-.05*follow,.84+.036*follow);
    else lotus.copy(center);
    lotus.applyMatrix4(toActor.copy(guest.actor.matrix).invert());
    const spread=(.234+.052*follow)/.75;
    const y=lotus.y+.018+.086*Math.sin(PI*retract);
    const z=lotus.z-(.092+.042*bend)/.75;
    hands.left.set(lotus.x-spread,y,z).lerp(restL,1-grasp);
    hands.right.set(lotus.x+spread,y,z).lerp(restR,1-grasp);
    pose(guest,sitting,t,tilt);
    guest.head.rotation.x-=tilt;
    guest.skirt.panel.position.z=.034*bend;
    guest.skirt.back.up.rotation.x-=.64*bend;
  }
  function poseGuest(t,offering) {
    umbrella.visible=!offering;
    if(offering)return offerLantern(t,offering);
    guest.actor.rotation.y=-.46;
    guest.body.position.z=0;
    guest.skirt.panel.position.z=0;
    const sway=Math.sin(t*1.24);
    // Nâng cán ngang vai để chừa chỗ cho mũ cánh chuồn.
    const lift=guestId==='orchestrator' ? .17 : guestId ? .08 : 0;
    umbrella.position.set(.613,1.124+lift+.014*sway,.159);
    umbrella.rotation.set(-.062-lift*.42+.025*sway,.18*Math.sin(.66*t),-.254+.026*sway,'ZXY');
    hands.right.copy(umbrella.position);
    hands.left.set(-.116,.91,.341);
    pose(guest,sitting,t,.035+.01*sway);
    guest.head.rotation.set(-.147+.047*Math.sin(t*2.38),-.239+.069*Math.sin(t*.91),-.062+.021*sway);
  }
  function update(t,night=0,offering=null) {
    elapsed=t;
    currentOffering=offering;
    lamp.emissiveIntensity=.33+night*(1.58+.073*Math.sin(t*4));
    poseGuest(t,offering);

    // Quạt mái dầm theo cung ngang. Hạ lưỡi khi kéo, nhấc khỏi nước khi trả.
    const sweep=Math.sin(t*1.82), dip=Math.cos(t*1.82);
    oar.position.set(.046+.111*sweep,1.167-.046*dip,.466+.022*sweep);
    oar.rotation.set(0,-.83+.328*sweep,.805-.096*dip,'YZX');
    hands.left.set(0,.215,0).applyQuaternion(oar.quaternion).add(oar.position);
    hands.right.set(0,-.215,0).applyQuaternion(oar.quaternion).add(oar.position);
    pose(pilot,standing,t,.078+.041*dip);
    pilot.head.rotation.set(-.179-.023*dip,-.529+.089*sweep,-.038*sweep);
  }
  setVisitor(null);
  update(0);
  return {group:boat,update,oar,setVisitor,visitor};
}
