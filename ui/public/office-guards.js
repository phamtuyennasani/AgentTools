// Ngự lâm quân. Dựng một bên, phản chiếu cả người lẫn giáo qua trục cửa cung.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fromHall } from './office-layout.js';

const ink = 0x18232f, steel = 0x285068, teal = 0x367783, copper = 0xbb7130;
const gold = 0xffbf52, light = 0xffdf89, jade = 0x36dcb5, boot = 0x261e28;
const red = 0xc11e30, scarlet = 0xfa3d32, wine = 0x771828, skin = 0xffd5b2;
const ivory = 0xe2d7bc, stone = 0xb6ac96, shadow = 0x897e6c;
const cube = new THREE.BoxGeometry(), bead = new THREE.SphereGeometry(1, 8, 5);
const up = new THREE.Vector3(0, 1, 0);

// Các chi tiết dùng màu đỉnh để gộp cả người thành một lưới có chỉ mục.
function sentry() {
  const parts = [];
  const pose = new THREE.Object3D();
  function add(g, color, x, y, z, w = 1, h = 1, d = 1, rotation = null) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    if (rotation?.isQuaternion) pose.quaternion.copy(rotation);
    else pose.rotation.set(...(rotation || [0, 0, 0]));
    pose.updateMatrix();
    g.applyMatrix4(pose.matrix);
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const box = (...args) => add(cube.clone(), ...args);
  const ball = (c,x,y,z,w,h=w,d=w,r) => add(bead.clone(), c,x,y,z,w,h,d,r);
  const band = (c,x,y,z,top,bottom,h,depth=1,n=14) =>
    add(new THREE.CylinderGeometry(top,bottom,h,n),c,x,y,z,1,1,depth);
  function rod(c,a,b,r,tip=r,n=8) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(up, end.clone().sub(start).normalize());
    add(new THREE.CylinderGeometry(tip,r,start.distanceTo(end),n),c,mid.x,mid.y,mid.z,1,1,1,q);
  }

  // Ủng, áo choàng đỏ xòe sau gối và giáp phiến xếp lớp.
  for (const s of [-1,1]) {
    const x = s * .19;
    band(boot,x,.36,0,.146,.116,.55);
    band(copper,x,.32,0,.144,.142,.043);
    ball(boot,x,.117,.082,.158,.117,.241,[0,s*.12,0]);
    ball(gold,x,.101,.253,.136,.025,.079);
    ball(red,s*.39,.869,-.245,.164,.695,.103,[.13,0,s*.237]);
  }
  band(wine,0,.88,-.275,.36,.57,1.34,.245);
  band(gold,0,.235,-.275,.57,.573,.035,.25);
  band(wine,0,.69,0,.33,.462,.588,.762);
  band(gold,0,.435,0,.46,.465,.038,.76);
  for (let j=0;j<3;j++) {
    const r=.452-j*.04, y=.545+j*.142;
    band(j===1?steel:ink,0,y,0,r-.032,r,.147,.75);
    band(j===1?teal:copper,0,y-.062,0,r,r+.005,.026,.755);
    for (let i=-3;i<=3;i++) {
      const a=i*.414;
      ball(gold,Math.sin(a)*r,y+.014,Math.cos(a)*r*.75,.019);
    }
  }
  box(red,0,.684,.313,.164,.552,.045,[-.193,0,0]);
  box(gold,0,.454,.385,.102,.102,.02,[0,0,Math.PI/4]);
  band(ink,0,1.279,0,.397,.303,.596,.73);
  for (let i=0;i<3;i++) {
    const r=.37+i*.023, y=1.131+i*.137;
    band(i===1?steel:teal,0,y,0,r-.002,r,.145,.742);
    band(copper,0,y-.052,0,r+.004,r+.004,.032,.756);
  }
  band(wine,0,.989,0,.366,.37,.16,.776);
  for (const y of [.916,1.06]) band(gold,0,y,0,.375,.375,.023,.77);
  box(gold,0,.99,.296,.221,.149,.053);
  box(jade,0,.99,.329,.093,.093,.021,[0,0,Math.PI/4]);
  band(red,0,1.564,0,.287,.373,.146,.91);
  ball(gold,0,1.36,.29,.146,.152,.047);
  ball(copper,0,1.36,.327,.108,.11,.028);
  box(light,0,1.36,.359,.107,.107,.018,[0,0,Math.PI/4]);

  // Bao vai đồng, tay trái đặt lên đai, tay phải vòng quanh cán giáo.
  for (const s of [-1,1]) {
    rod(wine,[s*.36,1.448,0],[s*.54,1.102,.079],.155,.13);
    for (let i=0;i<2;i++) {
      const x=s*(.46-i*.058), y=1.351+i*.125;
      band(i?gold:steel,x,y,0,.106,.202,.148,.991,10);
      band(i?copper:gold,x,y-.069,0,.203,.213,.036,.994,10);
    }
    ball(light,s*.421,1.462,.162,.046);
  }
  rod(steel,[-.54,1.112,.068],[-.33,1.021,.308],.139,.109);
  rod(gold,[-.397,1.046,.23],[-.364,1.036,.27],.121);
  ball(skin,-.287,1.024,.317,.102,.108,.085);
  const X=.736, Z=.321;
  rod(steel,[.54,1.076,.066],[X,1.341,Z],.137,.102);
  rod(gold,[.65,1.226,.211],[.69,1.28,.263],.124,.115);
  ball(skin,X,1.38,Z,.116,.122,.113);
  ball(skin,X-.075,1.421,Z+.069,.056,.065,.06);

  // Mặt, tóc mai, mắt có đốm sáng và mày xếch nhẹ.
  add(new THREE.SphereGeometry(1,24,16),skin,0,1.969,.037,.478,.475,.453);
  ball(ink,0,1.978,-.125,.497,.496,.386);
  for (const s of [-1,1]) {
    ball(boot,s*.384,1.984,.239,.065,.217,.079,[0,0,-s*.186]);
    ball(ink,s*.181,1.947,.453,.075,.092,.032,[0,s*.4,0]);
    ball(0x98543b,s*.18,1.913,.476,.044,.033,.014,[0,s*.4,0]);
    ball(0xfff8e4,s*.18-.014,1.978,.484,.02);
    ball(boot,s*.182,2.079,.441,.106,.026,.021,[0,s*.407,s*.231]);
    ball(0xf69882,s*.274,1.835,.383,.065,.028,.021,[.32,s*.628,0]);
    // Giáp che tai và gáy.
    for (let i=0;i<3;i++) {
      const x=s*(.468+i*.014), y=2.088-i*.133;
      band(i===1?steel:ink,x,y,-.047,.071,.086,.139,3.44,10);
      band(gold,x,y-.065,-.047,.088,.09,.026,3.39,10);
    }
    ball(gold,s*.469,2.064,.225,.046);
  }
  ball(0x9f4638,0,1.761,.444,.063,.014,.016);

  // Mũ chóp có sống đồng tỏa xuống vành, ngọc bích ở giữa trán.
  const dome=[[.55,2.163],[.528,2.277],[.456,2.403],[.301,2.515],[.098,2.607],[0,2.626]];
  add(new THREE.LatheGeometry(dome.map(p=>new THREE.Vector2(...p)),24),ink,0,0,0,1,1,.96);
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    const points=dome.map(([r,y])=>[r*Math.sin(a),y,.96*r*Math.cos(a)]);
    for (let j=1;j<5;j++) rod(gold,points[j-1],points[j],.018,.018,5);
  }
  band(copper,0,2.186,0,.563,.599,.079,.978,24);
  band(light,0,2.161,0,.594,.605,.035,.98,24);
  box(gold,0,2.251,.551,.15,.15,.053,[0,0,Math.PI/4]);
  ball(jade,0,2.251,.588,.052,.076,.033);
  band(gold,0,2.618,0,.081,.15,.093);
  ball(light,0,2.681,0,.083);
  // Chùm tua cong về sau. Đầu tua có thể lay nhẹ mà gốc mũ vẫn đứng yên.
  for (let i=-1;i<=1;i++) {
    const x=i*.093;
    const path=new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,2.677,0), new THREE.Vector3(x,2.828,-.064),
      new THREE.Vector3(x,2.875,-.254), new THREE.Vector3(x*1.31,2.808,-.465),
      new THREE.Vector3(x*1.52,2.58+i*.046,-.641),
    ]);
    const g=new THREE.TubeGeometry(path,10,.101,7);
    const v=g.attributes.position, p=new THREE.Vector3();
    for(let j=0;j<=10;j++) {
      const center=path.getPointAt(j/10), width=.13+.94*Math.sin(.33+j*.278);
      for(let k=j*8;k<j*8+8;k++) {
        p.fromBufferAttribute(v,k).sub(center).multiplyScalar(width).add(center);
        v.setXYZ(k,p.x,p.y,p.z);
      }
    }
    add(g,i?red:scarlet,0,0,0);
  }

  // Trường thương, chặn đồng, tua đỏ và mũi thép rèn bốn cạnh.
  band(0x60281b,X,1.637,Z,.044,.045,3.22,1,10);
  for (const y of [.08,1.172,1.586,2.98,3.24]) band(gold,X,y,Z,.057,.06,y<.1?.16:.066,1,10);
  band(red,X,3.109,Z,.051,.138,.268,.91,12);
  for (let i=-1;i<=1;i++) rod(i?red:scarlet,[X,3.198,Z+.03],[X+i*.143,2.918-i*.047,Z+.085],.043,.019,6);
  ball(gold,X,3.248,Z,.093,.067,.093);
  band(0x74969d,X,3.348,Z,.126,.034,.141,.58,4);
  band(0xe1f6fa,X,3.613,Z,0,.126,.39,.58,4);

  const g=mergeGeometries(parts);
  const pos=g.attributes.position;
  const wind=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++) {
    const reach=Math.max(0,-pos.getZ(i)-.12);
    if(pos.getY(i)>2.531) wind.setXYZ(i,reach*.163,reach*.078,0);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[wind];
  return g;
}

export function createGuards(parent, rooms) {
  const pairs=new Map(), sentries=[];
  const body=sentry();
  const armor=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.085});
  const stonework=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89});
  const plinths=new Map();
  for (const [id,room] of Object.entries(rooms)) {
    const pair=new THREE.Group(), offset=room.wide?3.68:2.56, h=room.base+.06;
    const [x,z]=fromHall(room,0,3.94);
    pair.position.set(x,h,z);
    pair.rotation.y=room.rot;
    pair.name='Guards '+id;
    pairs.set(id,pair);
    parent.add(pair);
    // Mép sau đôn ăn vào thềm đá. Cả gót ủng và vạt áo đều ở trước lan can.
    if(!plinths.has(h)) {
      const slabs=[];
      for(const s of [-1,1]) {
        for(const [c,y,w,height,d] of [
          [stone,.082-h,1.472,.164,1.144], [shadow,-h/2,1.348,h-.19,1.071],
          [stone,-.216,1.445,.134,1.153], [ivory,-.08,1.535,.16,1.195],
        ]) {
          const slab=cube.clone().scale(w,height,d).translate(s*(offset+.117),y,-.015);
          const color=new THREE.Color(c);
          const rgb=new Float32Array(slab.attributes.position.count*3);
          for(let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
          slab.setAttribute('color',new THREE.BufferAttribute(rgb,3));
          slabs.push(slab);
        }
      }
      plinths.set(h,mergeGeometries(slabs));
    }
    const base=new THREE.Mesh(plinths.get(h),stonework);
    base.receiveShadow=true;
    pair.add(base);
    for(const s of [-1,1]) {
      const guard=new THREE.Mesh(body,armor);
      guard.castShadow=guard.receiveShadow=true;
      guard.position.x=s*offset;
      guard.scale.x=s;
      pair.add(guard);
      sentries.push(guard);
    }
  }
  function update(time,wave) {
    const breeze=Math.sin(time*2.8)*wave;
    for (const guard of sentries) guard.morphTargetInfluences[0]=guard.scale.x*breeze;
  }
  return {pairs,update};
}
