// Họa phảng. Sân diễn nằm giữa hai mũi thuyền vểnh lên, để trống phía khán giả.
import * as THREE from 'three';
import { M, std, mesh, group, put, canvasTexture } from './office-parts.js';
import { joinery } from './office-estate.js';

const PI = Math.PI;
const HALF = 4.22;
const FLOOR = .96;

// Tiết diện thu dần về mũi, hai nẹp vàng chạy liên tục theo đường cong của mạn.
function hull(root, red, gold, jade) {
  const parts = [new THREE.Color(0x4b2022), red.color, gold.color, jade.color, new THREE.Color(0xb2683c)];
  const bands = [
    [0, .93, 0], [.21, 1.32, 2], [.27, 1.36, 1], [.39, 1.43, 2],
    [.43, 1.45, 3], [.73, 1.49, 2], [.79, 1.54, 1], [.9, 1.57, 2], [FLOOR, 1.58, 4],
  ];
  const pos = [], colors = [], indices = [];
  const sample = (x, y, z) => {
    const d = Math.max(0, (Math.abs(x) - 2.66) / (HALF - 2.66));
    return [x, y + d*d*.67, z*(1 - .995*d*d)];
  };
  function strip(a, b, material) {
    const {r,g,b:blue} = parts[material];
    for (let i=0; i<=64; i++) {
      const x = HALF*(i/32-1), k = pos.length/3;
      pos.push(...sample(x,...a), ...sample(x,...b));
      colors.push(r,g,blue, r,g,blue);
      if (i) indices.push(k-2,k,k-1, k-1,k,k+1);
    }
  }
  for (let i=1; i<bands.length; i++) {
    const [y,z,mat] = bands[i-1], [Y,Z] = bands[i];
    strip([y,z], [Y,Z], mat);
    strip([Y,-Z], [y,-z], mat);
  }
  strip([FLOOR,1.58], [FLOOR,-1.58], 4);
  strip([0,-.93], [0,.93], 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  root.add(mesh(geometry,std(0xffffff,.7,{vertexColors:true,side:THREE.DoubleSide})));
}

// Gân lụa nổi và hàng chỉ kim tuyến trên đèn bí.
function lanternPaper() {
  const map=canvasTexture(512,256,(ctx,w,h)=>{
    for(let x=0;x<w;x+=32){
      const dye=ctx.createLinearGradient(x,0,x+32,0);
      dye.addColorStop(0,'#a9131e');
      dye.addColorStop(.52,'#ff5535');
      dye.addColorStop(1,'#c11e21');
      ctx.fillStyle=dye;ctx.fillRect(x,0,32,h);
    }
    ctx.strokeStyle='#ffbf5a';
    ctx.lineWidth=3;
    for(const y of [48,55,201,208]){
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
    }
    for(let j=0;j<4;j++){
      ctx.save();
      ctx.translate(64+j*128,128);
      ctx.beginPath();ctx.arc(0,0,36,0,2*PI);ctx.stroke();
      for(let i=0;i<6;i++){
        ctx.rotate(PI/3);
        ctx.beginPath();ctx.ellipse(0,14,7,14,0,0,2*PI);ctx.stroke();
      }
      ctx.restore();
    }
  });
  return std(0xffffff,.72,{map,emissive:0xffb477,emissiveMap:map});
}

// Gấm dệt hoa sen, đường diềm hồi văn hai lớp.
function silk() {
  const map = canvasTexture(1024,512,(ctx,w,h)=>{
    ctx.fillStyle='#832435'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#f3bb67';
    for (const gap of [5,12,40,46]) {
      ctx.lineWidth = gap===12 ? 6 : 2;
      ctx.strokeRect(gap,gap,w-gap*2,h-gap*2);
    }
    ctx.translate(w/2,h/2);
    for(let i=0; i<2; i++){
      for (let x=-480;x<480;x+=40)ctx.strokeRect(x,-236,24,14);
      for (let y=-200;y<200;y+=40)ctx.strokeRect(476,y,14,24);
      ctx.rotate(PI);
    }
    for(const x of [-324,0,324]){
      ctx.save();
      ctx.translate(x,0);
      if(x)ctx.scale(.58,.58);
      for(const radius of [166,174,186]){
        ctx.beginPath();ctx.arc(0,0,radius,0,2*PI);ctx.stroke();
      }
      for(let l=0;l<3;l++){
        ctx.fillStyle=['#a6373b','#be523e','#d47742'][l];
        for(let i=0;i<10;i++){
          ctx.rotate(PI/5);ctx.beginPath();ctx.moveTo(0,0);
          ctx.quadraticCurveTo(-67,-80,0,-162);
          ctx.quadraticCurveTo(67,-80,0,0);
          ctx.fill();ctx.stroke();
        }
        ctx.scale(.67,.67);ctx.rotate(PI/10);
      }
      ctx.restore();
    }
  });
  return mesh(new THREE.PlaneGeometry(5.32,2.66),std(0xffffff,.86,{map}),false);
}

export function createBarge(glow) {
  const root = group();
  const cinnabar = std(0xa3251c,.49);
  const gilt = std(0xefad4b,.42,{metalness:.23});
  const jade = std(0x123e3f,.58);
  const candle = lanternPaper();
  const porcelain = std(0x3b7975,.32), green=std(0x40623a), pink=std(0xff9caa);
  const lanternShape=new THREE.SphereGeometry(.335,32,16);
  const haze=glow(1,0,0,0).material.clone();
  hull(root,cinnabar,gilt,jade);
  root.add(put(silk(),0,FLOOR+.008,0,-PI/2));
  const {bar,post,sphere,finish} = joinery();
  const lamps = [];
  for (const s of [-1,1]) {
    // Lan can thấp, chấn song hình thoi và đầu cột búp sen.
    for (let i=-6;i<=6;i++) {
      const x=i*.43;
      bar(gilt,x,.58,1.488*s,.13,.13,.035,0,PI/4);
      for (const side of [-1,1]) bar(gilt,x+side*.142,.58,1.483*s,.09,.034,.029);
    }
    for (let i=0;i<=6;i++) {
      const z=i*.433-1.3, x=2.91*s;
      post(cinnabar,x,1.26,z,.057,.62);
      post(gilt,x,1.53,z,.071,.078);
      sphere(gilt,x,1.62,z,.081,.11);
      if(i<6)for (const a of [-1,1])bar(jade,x,1.26,z+.216,.064,.53,.05,0,0,a*.9);
    }
    for (const y of [1.06,1.51]) {
      bar(cinnabar,s*2.91,y,0,.138,.088,2.76);
      bar(cinnabar,0,y,-1.33,5.82,.088,.126);
    }
    bar(gilt,s*2.91,1.562,0,.133,.024,2.76);
    for (let i=-7;i<=7;i++)bar(gilt,i*.34,1.28,-1.33,.052,.415,.053,0,s*.72);
    // Cột treo đèn, đấu củng và hai đầu vểnh chạm vàng.
    const x=s*2.95;
    post(cinnabar,x,2.36,-.93,.084,2.76);
    for (const y of [1.06,1.23,1.78,3.18,3.46,3.62])post(gilt,x,y,-.93,.117,.067);
    post(jade,x,1.18,-.93,.152,.34);
    bar(cinnabar,x+s*.32,3.49,-.93,1.32,.092,.12,0,.1*s);
    bar(gilt,x+s*.32,3.56,-.93,1.39,.035,.14,0,.1*s);
    bar(cinnabar,x+s*.25,3.31,-.93,.631,.063,.075,0,.59*s);
    sphere(gilt,x,3.78,-.93,.115,.174);
    for(const size of [1,.66]){
      const lamp=group();
      const trim=joinery();
      const span=.194;
      trim.post(M.woodDark,0,-.13,0,.018,.26);
      const paper=put(mesh(lanternShape,candle),0,-.62,0);
      paper.scale.y=1.27;
      lamp.add(paper);
      for(const y of [-.248,-.998]) {
        trim.post(gilt,0,y,0,span,.064);
        trim.post(jade,0,y+.012,0,span*.93,.108);
      }
      trim.sphere(gilt,0,-1.096,0,.05,.074);
      trim.post(cinnabar,0,-1.33,0,.063,.37);
      trim.post(gilt,0,-1.18,0,.066,.064);
      trim.finish(lamp);
      const light=glow(2.39,0,-.62,.52);
      light.material=haze;
      lamp.add(light);
      lamp.scale.setScalar(size);
      root.add(put(lamp,x+s*(size===1?.72:-.26),size===1?3.51:3.42,-.93));
      lamps.push(lamp);
    }
    // Bình men ngọc và cành đào ở hai mũi thuyền.
    const vase=s*3.35;
    post(gilt,vase,1.142,.05,.20,.105);
    sphere(porcelain,vase,1.338,.05,.26,.255,.26);
    post(porcelain,vase,1.53,.05,.136,.22);
    post(gilt,vase,1.64,.05,.159,.041);
    for(let i=0;i<5;i++){
      const a=.8-i*.32, x=vase+s*Math.sin(a)*.52, y=1.86+.18*Math.sin(i*1.48), z=.11+.183*Math.cos(i*1.47);
      bar(green,(x+vase)/2,(y+1.52)/2,z*.58,.032,Math.hypot(x-vase,y-1.52),.03,0,-Math.atan2(x-vase,y-1.52),.24);
      sphere(green,x+.04,y-.08,z,.172,.067,.115);
      for(let j=0;j<5;j++){
        const angle=j*PI*.4;
        sphere(i%2?pink:cinnabar,x+.082*Math.sin(angle),y+.066*Math.cos(angle),z+.03*Math.sin(2*angle),.084,.078,.081);
      }
      sphere(gilt,x,y,z+.098,.049);
    }
    sphere(gilt,s*4.19,1.715,0,.114,.168);
    sphere(cinnabar,s*4.17,1.87,0,.063,.076);
  }
  finish(root);
  const deck = put(group(),0,FLOOR+.017,0);
  root.add(deck);
  return {
    root,deck,
    update(t,night){
      haze.opacity=.055+.615*night;
      candle.emissiveIntensity=.28+night*(1.15+.08*Math.sin(t*4.8));
      lamps.forEach((lamp,i)=>{
        lamp.rotation.z=.071*Math.sin(t*1.65+i*.62)+.04*Math.cos(t*2.8);
        lamp.rotation.x=.04*Math.sin(t*1.12+i*.54);
      });
    },
  };
}
