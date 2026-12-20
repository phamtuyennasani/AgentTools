// Núi xa vẽ thành nhiều lớp mực. Mặt nước lấy tọa độ thế giới để gợn sóng bám theo mặt hồ khi xoay máy.
import * as THREE from 'three';
import { M, group, mesh, put, std, rng, canvasTexture } from './office-parts.js';
import { fromHall } from './office-layout.js';
import { ISLES, GARDEN_RIM } from './office-islands.js';
import { joinery, eaves } from './office-estate.js';
import { createFestival } from './office-lake-festival.js';

const PI = Math.PI;
const WATER = -0.99;
const rand = rng(6902);
const shores = [GARDEN_RIM,...ISLES.map(i=>i.rim.map(([x,z])=>fromHall(i.room,x,z)))];

function panorama() {
  return canvasTexture(2800, 640, (ctx,w,h) => {
    const r = rng(891);
    const shore = 412;
    const sky = ctx.createLinearGradient(0,0,0,shore);
    sky.addColorStop(0,'#f0b493'); sky.addColorStop(0.46,'#ffdfb5'); sky.addColorStop(1,'#fff4d6');
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    function ellipse(x,y,rx,ry,ink) {
      ctx.fillStyle=ink;
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*PI);ctx.fill();
    }
    const sun=ctx.createRadialGradient(1050,145,10,1050,145,438);
    sun.addColorStop(0,'#fffcdc');sun.addColorStop(0.26,'#fff3cd');sun.addColorStop(1,'#fff5d200');
    ctx.fillStyle=sun;ctx.fillRect(0,0,w,h);

    for(let i=0;i<54;i++) {
      const x=r()*w,y=r()*210;
      for(let j=0;j<12;j++)ellipse(x+r()*160,y+r()*13,r()*127,r()*6,'#fff9de1d');
    }
    function trees(x,y,size,color) {
      ctx.fillStyle=color;
      ctx.fillRect(x-size*0.055,y-size*0.8,size*0.11,size);
      for(let j=0;j<10;j++)ellipse(x+(r()-0.5)*size*0.78,y-size*(0.45+r()*0.56),size*(0.18+r()*0.26),size*(0.14+r()*0.14),color);
    }
    function ridge(seed,ink,base,spread,forest) {
      const knots=[...seed];
      while(knots.length<w) {
        let shift=spread;
        const stage=knots.slice();
        knots.length=0;
        for(let i=0;i<stage.length-1;i++)knots.push(stage[i],(stage[i]+stage[i+1])/2+(r()-0.5)*shift);
        knots.push(stage.at(-1));
        spread*=0.6;
      }
      const tint=ctx.createLinearGradient(0,base-205,0,base+12);
      tint.addColorStop(0,ink);tint.addColorStop(1,'#faf1d8');
      ctx.fillStyle=tint;
      ctx.beginPath();ctx.moveTo(0,base);
      for(let x=0;x<w;x++)ctx.lineTo(x,knots[Math.floor(x/w*knots.length)]);
      ctx.lineTo(w,base);ctx.fill();
      if(forest)for(let i=0;i<610;i++){
        const x=r()*w,y=knots[Math.floor(x/w*knots.length)];
        if (y<base-5)trees(x,y+3,3+r()*12,tint);
      }
      // Mây mỏng giữa những dãy núi.
      for(let j=0;j<160;j++)ellipse(r()*w,base-r()*60,r()*240,r()*6,'#fff4dc17');
    }
    ridge([141,24,87,126,57,94,235,263,184,91,78,115,35,72,4,92,14],'#b68478',335,78,false);
    ridge([70,154,102,162,128,187,289,256,226,174,192,152,113,193,92,105,24],'#888783',350,59,true);
    ridge([121,190,165,204,270,250,305,327,274,296,206,238,192,160,197,100,104],'#677f7f',371,69,true);
    ridge([153,149,217,286,277,341,334,390,397,341,326,308,270,304,212,226,143],'#336168',396,43,true);
    function tower(x,y,n,s,ink) {
      ctx.save();ctx.translate(x,y);ctx.scale(s,s);
      ctx.fillStyle=ink;
      for(let k=0;k<n;k++){
        const b=52-3.2*k;
        ctx.fillRect(-b*0.63,-25,b*1.26,25);
        for(let a=-2;a<=2;a++)ctx.fillRect(a*b*0.257-1.4,-36,2.8,33);
        ctx.fillStyle='#eab887';
        for(let a=-2;a<=2;a++)ctx.fillRect(a*b*0.242-2,-18,4,10);
        ctx.fillStyle=ink;
        ctx.fillRect(-b*0.79,-3,b*1.58,4);
        ctx.beginPath();ctx.moveTo(-b,-34);ctx.quadraticCurveTo(-b*0.86,-24,-b*0.34,-36);
        ctx.lineTo(0,k===n-1?-59:-42);ctx.lineTo(b*0.34,-36);ctx.quadraticCurveTo(b*0.86,-24,b,-34);
        ctx.quadraticCurveTo(b*0.89,-15,0,-22);ctx.quadraticCurveTo(-b*0.89,-15,-b,-34);ctx.fill();
        ctx.translate(0,-32);
      }
      ctx.fillRect(-1.8,-59,3.6,35);
      for(let i=0;i<4;i++)ellipse(0,-34-5*i,5-i,2.1,ink);
      ctx.restore();
    }
    tower(1830,323,5,1.09,'#555451');
    tower(531,307,3,0.55,'#637174');
    // Đường đê và cây cầu vòng hiện qua màn sương.
    ctx.fillStyle='#647774';
    ctx.beginPath();ctx.moveTo(351,393);ctx.quadraticCurveTo(569,247,801,393);
    ctx.lineTo(726,393);ctx.quadraticCurveTo(676,340,631,393);
    ctx.lineTo(625,393);ctx.bezierCurveTo(624,324,527,324,524,393);
    ctx.lineTo(517,393);ctx.quadraticCurveTo(465,340,427,393);ctx.fill();
    ctx.beginPath();
    ctx.strokeStyle='#5c706b';ctx.lineWidth=3;
    ctx.moveTo(345,383);ctx.quadraticCurveTo(569,235,807,383);ctx.stroke();
    for(let i=0;i<30;i++){
      const t=i/29;ctx.fillRect(345+t*460,379-295*t*(1-t),3,17);
    }
    for(const [x1,x2,y,size] of [[0,433,395,74],[741,926,394,35],[1610,2800,382,83],[1700,2070,355,77]]){
      const m=ctx.createLinearGradient(0,y-size*1.65,0,y);m.addColorStop(0,'#284e52');m.addColorStop(1,'#819993');
      for(let x=x1;x<x2;x+=2+r()*9){
        const f=Math.sin((x-x1)/(x2-x1)*PI);
        const ty=y-f*size*(0.1+r()*0.4);
        ctx.fillStyle=m;ctx.fillRect(x,ty,12,y-ty);
        trees(x,ty+3,size*(0.2+r()*0.84)*f,m);
      }
      ctx.fillStyle='#778983';ctx.fillRect(x1-21,y,x2-x1+42,4);
    }
    for(let k=0;k<10;k++) {
      const x=1260+r()*330, y=60+Math.abs(x-1400)*0.45+r()*90;
      ctx.beginPath();ctx.strokeStyle='#625c54';ctx.lineWidth=2.6;
      ctx.moveTo(x-11,y-5);ctx.quadraticCurveTo(x-5,y-6,x,y);ctx.quadraticCurveTo(x+5,y-7,x+12,y-8);ctx.stroke();
    }
    const wash=ctx.createLinearGradient(0,315,0,415);
    wash.addColorStop(0,'#ffe4ba00');wash.addColorStop(0.93,'#ffeece70');wash.addColorStop(1,'#ffeacaaa');
    ctx.fillStyle=wash;ctx.fillRect(0,315,w,102);
    const lake=ctx.createLinearGradient(0,shore,0,h);
    lake.addColorStop(0,'#f4e7c7');lake.addColorStop(1,'#85bbbb');
    ctx.fillStyle=lake;ctx.fillRect(0,shore,w,h-shore);
    ctx.globalAlpha=0.26;
    for(let i=0;i<194;i+=2)ctx.drawImage(ctx.canvas,0,shore-i-2,w,2,(r()-0.5)*(4+i*0.16),shore+i,w,2);
    ctx.globalAlpha=1;
    for(let i=0;i<900;i++)ellipse(r()*w,shore+r()*225,2+r()*22,r()*1.35,'#fffad761');
    // Vân giấy cố định trên nền trời.
    const pixels=ctx.getImageData(0,0,w,h), data=pixels.data;
    for(let k=0;k<data.length;k+=4){
      const n=(r()+r()-1)*7;
      data[k]+=n;data[k+1]+=n;data[k+2]+=n;
    }
    ctx.putImageData(pixels,0,0);
  });
}

// Bản đồ bóng bờ được tạo một lần từ chính đường viền 11 đảo.
function shoreline(){
  const mask=canvasTexture(1024,1024,(c,w,h)=>{
    c.fillStyle='#000';c.fillRect(0,0,w,h);
    c.translate(w/2,h/2);c.scale(8,8);
    c.fillStyle='#fff';c.shadowColor='#fff';c.shadowBlur=23;
    for(const outline of shores){
      c.beginPath();
      for(const [x,z] of outline)c.lineTo(x,z);
      c.closePath();c.fill();
    }
  });
  mask.colorSpace=THREE.NoColorSpace;
  return mask;
}

function water(scene) {
  const uniforms = {
    coast:{value:shoreline()},mountains:{value:panorama()}, elapsed:{value:0}, aspect:{value:1}, horizon:{value:0.17},
    slide:{value:0}, dusk:{value:0}, mirror:{value:null}, reflected:{value:0}, westLake:{value:0},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite:false,
    vertexShader: `
      varying vec2 screen;
      varying vec2 p;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        p=world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
        screen=gl_Position.xy*.5+.5;
      }`,
    fragmentShader:`
      uniform float elapsed,aspect,horizon,slide,dusk,westLake;
      uniform sampler2D mountains, mirror, coast;
      uniform float reflected;
      varying vec2 screen;
      varying vec2 p;
      float hash(vec2 x){return fract(sin(dot(x,vec2(137.1,311.7)))*43758.545);}
      float noise(vec2 x){
        vec2 f=fract(x);f=f*f*(3.-2.*f);
        vec2 i=floor(x);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float top=1.-screen.y, a=clamp(aspect*.47,.72,.91);
        float u=.5+(screen.x-.5)*a+slide;
        float h=top-horizon;
        float v=.644 + h / max(.12,horizon)*.62;
        vec3 bg=texture2D(mountains, vec2(u,1.-clamp(v,.001,.999))).rgb;
        float disc=length(vec2((u-.375)*aspect/a,top-horizon*.35))/max(horizon,.001);
        float sun=1.-smoothstep(.174,.19,disc);
        bg=mix(bg,vec3(1.,.997,.853),sun);
        float t=elapsed*.4;
        float n=noise(p*.45+vec2(t*.11,0.));
        float q=noise(p*vec2(1.45,8.2)+vec2(t,-t*.7)+n*2.);
        float w=noise(p*vec2(.97,5.3)+vec2(0.,t));
        float wav=q*.59+w*.41;
        vec3 sea=mix(vec3(.245,.516,.511),vec3(.021,.235,.253),smoothstep(.06,1.,h));
        sea+=.053*(n-.5)+.073*(wav-.5);
        float bank = texture2D(coast,vec2(.5)+vec2(p.x,-p.y)/128.).r;
        sea*=1.-.57*smoothstep(.0,.66,bank);
        sea+=vec3(.10,.22,.17)*smoothstep(.08,.31,bank)*smoothstep(.48,.76,wav);
        sea += vec3(.037,.064,.058)*(smoothstep(.56,.75,wav)+.55*smoothstep(.69,.88,q));
        vec3 c=mix(bg,sea,smoothstep(-.01,.165,h));
        float glitter=exp(-abs(u-.375+.047*(n-.5))*(15.+14.*h));
        c+=vec3(.98,.6,.25)*glitter*smoothstep(-.01,.05,h)*(1.-smoothstep(.05,.56,h))*(.25+1.46*smoothstep(.49,.75,wav));
        c+=.31*smoothstep(.74,.88,wav)*smoothstep(.015,.09,h);
        // Nước ngọc và vệt sáng lăn tăn ở hai ao sen hai bên ngự đạo.
        float pond=1.-smoothstep(5.9,7.,length(vec2(abs(p.x)-8.,p.y*.91)));
        c=mix(c,vec3(.018,.256,.223)+vec3(.072,.16,.099)*wav+.11*smoothstep(.61,.82,wav),pond);
        vec2 uv=vec2(screen.x,1.-screen.y)+vec2(wav-.5,w-.5)*vec2(.009,.023);
        vec4 refl=texture2D(mirror,clamp(uv,.001,.999));
        float amount=refl.a*reflected*smoothstep(.0,.12,h)*(.6-.28*wav);
        c=mix(c,refl.rgb,amount);
        vec3 night=c*vec3(.13,.29,.43)+vec3(.009,.022,.049);
        // Chàm thẫm phía trên đèn trời, nhạt dần xuống màn sương ven hồ.
        float sky=westLake*(1.-smoothstep(.0,1.06,top/max(horizon,.001)));
        night*=mix(vec3(1.),vec3(.19,.27,.53),sky);
        night+=vec3(.8,.67,.47)*sun+vec3(.058,.09,.12)*exp(-disc*3.);
        night+=vec3(.22,.19,.11)*glitter*smoothstep(-.01,.05,h)*smoothstep(.46,.76,wav);
        night+=refl.rgb*amount*.41;
        // Điểm sao thưa trên nền trời. Tránh vùng sáng của trăng và núi.
        vec2 cell=vec2(u*aspect/a,top)*76.;
        float stars=smoothstep(.975,1.,hash(floor(cell)))*(1.-smoothstep(.01,.105,length(fract(cell)-.5)));
        night+=vec3(.71,.84,1.)*stars*(1.-smoothstep(.09,.53,top/max(horizon,.001)))*smoothstep(.2,.42,disc);
        gl_FragColor=vec4(mix(c,night,dusk),1.);
        #include <colorspace_fragment>
      }`,
  });
  const surface=put(new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),material),0,WATER,0,-PI/2);
  surface.renderOrder=-10;
  scene.add(surface);
  return {uniforms,material};
}

// Cành cây và các cụm hoa dùng chung hình học, màu từng cụm biến thiên từ bóng tới ngọn.
function grove(scene, shoreTrees, lotus=[]) {
  const leaves=[],trunks=[],flowers=[],rocks=[];
  const a=new THREE.Vector3(), b=new THREE.Vector3();
  const Y=new THREE.Vector3(0,1,0);
  const dummy=new THREE.Object3D();
  const fill=(items,p,scale,color,turn=0)=>{
    dummy.position.set(...p);
    dummy.scale.set(...scale);
    dummy.rotation.set(rand()*0.28,rand()*PI,turn);
    dummy.updateMatrix();
    items.push([dummy.matrix.clone(),color]);
  };
  const limb=(p1,p2,r,color=0x53372b)=>{
    a.set(...p1);b.set(...p2);
    dummy.position.lerpVectors(a,b,0.5);
    dummy.scale.set(r,a.distanceTo(b),r);
    dummy.quaternion.setFromUnitVectors(Y,b.sub(a).normalize());
    dummy.updateMatrix();trunks.push([dummy.matrix.clone(),color]);
  };
  const tree=(x,z,k,willow=false)=>{
    const y=0.02;
    const p=(u,v,w)=>[x+u*k,y+v*k,z+w*k];
    const high=p(0.26,2.46,-0.1);
    limb(p(0,0,0),p(-0.19,1.33,0),0.23*k);
    limb(p(-0.19,1.29,0),high,0.17*k);
    for(let branch=0;branch<9;branch++){
      const angle=2.4*branch;
      const h=2.5+branch*0.214, len=2.02-branch*0.132;
      const x0=Math.cos(angle)*len, z0=Math.sin(angle)*len;
      const mid=p(x0*0.75,h-0.76,z0*0.7),tip=p(x0,h,z0);
      limb(branch<3?p(-0.19,1.32,0):high,mid,0.12*k);
      limb(mid,tip,0.084*k);
      for(let j=0;j<23;j++){
        const u=x0+(rand()-0.5)*1.76, v=h+rand()*0.78, w=z0+(rand()-0.5)*1.38;
        const col=willow?[0x2b5a48,0x4a7854,0x739452,0xa4ae64]:[0xa83f56,0xd6647c,0xe99398,0xffbfc0];
        const c=col[Math.floor((v-h)*3.6+rand())];
        const size=k*(0.22+rand()*0.39);
        fill(leaves,p(u,v,w),[size,size*0.69,size*0.88],c,rand()*0.38);
        if(willow) {
          const reach=rand()*2.28+0.85;
          const tail=p(u+0.09,v-reach*0.46,w+0.16);
          limb(p(u,v,w),tail,0.036*k,c);
          limb(tail,p(u-0.06,v-reach,w+0.24),0.021*k,c);
          for(let leaf=0;leaf<4;leaf++){
            const f=rand()*0.8;
            fill(flowers,p(u+0.13-f*0.19,v-reach*(0.22+f),w+0.23),[k*0.05,k*0.19,k*0.045],c,leaf%2?0.41:-0.33);
          }
        } else for(let j=0;j<7;j++){
          const t=rand()*PI*2,rad=(rand()*0.74+0.43)*size;
          fill(flowers,[x+u*k+Math.cos(t)*rad,y+v*k+size*(rand()*0.95-0.26),z+w*k+Math.sin(t)*rad],[0.107*k,0.083*k,0.118*k],rand()<0.22?0xffddd4:c);
        }
      }
    }
  };
  for(const [x,z,s,w] of shoreTrees) {
    for(let i=0;i<14;i++){
      const u=rand()*PI*2,d=rand()*1.95*s;
      const X=x+d*Math.cos(u),Z=z+d*Math.sin(u);
      fill(rocks,[X,-0.71,Z],[s*(0.42+rand()),(0.67+rand()*0.58),s*(0.67+rand()*0.46)],rand()<0.5?0x787b6b:0x586c62,rand()-0.5);
      fill(leaves,[X,0.06,Z],[s*0.62,s*0.47,s*0.68],rand()<0.5?0x6d953d:0x376341);
    }
    tree(x,z,s,w);
  }
  // Sen và súng ven bến nước.
  for(const [x,z] of lotus){
    for(let j=0;j<32;j++) {
      const u=x+(rand()-0.5)*5, v=z+(rand()-0.5)*2.84, radius=0.15+rand()*0.29;
      fill(leaves,[u,WATER+0.062,v],[radius,0.034,radius],rand()<0.4?0x6a9944:0x3b8057);
      if(j%5) continue;
      limb([u,WATER,v],[u,WATER+0.29,v],0.016,0x547a3c);
      for(let l=0;l<7;l++){
        const t=l*0.8976;
        fill(flowers,[u+Math.cos(t)*0.092,WATER+0.33,v+Math.sin(t)*0.092],[0.077,0.164,0.083],l%2?0xff93ac:0xffdbce,0.78);
      }
    }
  }
  function addBatch(geometry,items,shade) {
    const model=new THREE.InstancedMesh(geometry,new THREE.MeshStandardMaterial({roughness:0.93,flatShading:true}),items.length);
    for(let i=0;i<items.length;i++) {
      model.setMatrixAt(i,items[i][0]);model.setColorAt(i,new THREE.Color(items[i][1]));
    }
    model.castShadow=shade;model.receiveShadow=true;
    scene.add(model);
  }
  addBatch(new THREE.CylinderGeometry(0.69,1,1,7),trunks,true);
  addBatch(new THREE.IcosahedronGeometry(1,0),rocks,true);
  addBatch(new THREE.DodecahedronGeometry(1),leaves,true);
  addBatch(new THREE.OctahedronGeometry(1),flowers,false);
}

function sampan(glow) {
  const g=group();
  const {bar,post,sphere,finish}=joinery();
  const hull=new THREE.Shape();
  hull.moveTo(-2.32,0.67);hull.quadraticCurveTo(-2.05,0.02,-1.57,-0.06);
  hull.lineTo(1.65,-0.06);hull.quadraticCurveTo(1.99,0.09,2.32,0.67);
  hull.quadraticCurveTo(0,0.07,-2.32,0.67);
  g.add(put(mesh(new THREE.ExtrudeGeometry(hull,{depth:1.12,bevelEnabled:false}),M.rose),0,0,-0.56));
  bar(M.wood,0,0.36,0,3.7,0.062,1.04);
  for(const z of [-0.55,0.55]) {
    bar(M.rose,0,0.51,z,3.7,0.18,0.072);
    bar(M.gold,0,0.61,z,3.72,0.026,0.075);
    for(const x of [-0.85,0.82])post(M.rose,x,0.82,z,0.043,0.89);
  }
  const canopy=new THREE.CylinderGeometry(0.75,0.75,2.21,24,1,true,PI,PI);
  const canvas=std(0x99603a,0.95,{side:THREE.DoubleSide});
  g.add(put(mesh(canopy,canvas),0,0.92,0,0,0,-PI/2));
  for(const x of [-1.09,-0.52,0.04,0.59,1.1]){
    const rib=new THREE.TorusGeometry(0.758,0.043,6,18,PI);
    g.add(put(mesh(rib,M.roseDark),x,0.92,0,0,PI/2));
  }
  post(M.rose,1.56,0.96,0,0.044,1.14);
  post(M.gold,1.95,1.46,0,0.086,0.091);
  post(M.gold,1.95,1.037,0,0.086,0.049);
  post(M.lacquer,1.95,0.936,0,0.023,0.17);
  g.add(glow(1.65,1.95,1.26,0.15));
  bar(M.rose,1.74,1.54,0,0.56,0.054,0.056);
  sphere(std(0xdf4225,0.66,{emissive:0xfc4b13,emissiveIntensity:0.94}),1.95,1.24,0,0.159,0.204);
  bar(M.woodDark,-1.87,0.45,0.68,2.34,0.055,0.09,0.37,0.54);
  finish(g);
  return g;
}

// Cầu đá ba nhịp nối thủy tạ với đảo liễu sau phủ.
function distantGarden(glow) {
  const scenery=group();
  const {bar,post,sphere,finish}=joinery();
  const x=10.36,z=-40.2;
  const stone=std(0xbab29b);
  bar(stone,x,-0.74,z,6.44,1.17,5.45);
  bar(M.stone,x,-0.14,z,6.68,0.34,5.58);
  bar(M.rose,x,0.14,z,5.97,0.26,4.76);
  for(const s of [-1,1])for(const f of [-1,1]){
    const X=x+s*2.36, Z=z+f*1.81;
    post(M.lacquer,X,1.86,Z,0.163,3.26);
    post(M.gold,X,3.03,Z,0.193,0.096);
    post(stone,X,0.47,Z,0.24,0.43);
    for(const i of [0,1,2])bar(i===1?M.gold:M.rose,X,3.14+i*0.115,Z,0.44+i*0.23,0.15,0.52+i*0.18);
    if(f>0) {
      post(M.rose,X-s*0.52,3.14,Z+0.33,0.02,0.7);
      sphere(std(0xf2422c,0.72,{emissive:0xff6e31,emissiveIntensity:0.93}),X-s*0.52,2.65,Z+0.33,0.26,0.34);
      post(M.lacquer,X-s*0.52,2.16,Z+0.33,0.028,0.37);
      for(const H of [2.995,2.3])post(M.gold,X-s*0.52,H,Z+0.33,0.134,0.075);
      scenery.add(glow(2.74,X-s*0.52,2.65,Z+0.58));
    }
  }
  for(const offset of [1.84,-1.84]) {
    bar(M.rose,x,3.35,z+offset,5.83,0.32,0.39);
    bar(M.gold,x,3.15,z+offset,5.66,0.06,0.28);
    bar(M.rose,x,0.94,z+offset,4.72,0.11,0.12);
    for(let j=0;j<=12;j++)bar(M.lacquer,x-2.1+j*0.35,0.57,z+offset,0.076,0.66,0.07);
  }
  // Ô cửa giấy của thủy tạ và lan can bên hông.
  const paper=std(0xffd691,0.92,{emissive:0xff9b43,emissiveIntensity:0.64});
  for(const s of [-1,1]) {
    bar(M.rose,x+s*2.36,0.94,z,0.13,0.11,3.6);
    for(let j=-4;j<=4;j++)bar(M.lacquer,x+s*2.36,0.58,z+j*0.36,0.07,0.66,0.073);
    bar(paper,x+s*1.5,1.95,z-1.84,1.32,1.98,0.078);
    for(let k=-2;k<=2;k++)bar(M.rose,x+s*1.5+k*0.321,1.95,z-1.755,0.038,2.04,0.066);
    for(const h of [1.03,1.33,2.31,2.66,2.97])bar(M.rose,x+s*1.5,h,z-1.75,1.36,0.047,0.061);
  }
  scenery.add(put(eaves(7.37,5.84,1.36),x,3.52,z));
  bar(M.rose,x,4.69,z,2.6,1.02,1.68);
  bar(M.gold,x,5.03,z,2.83,0.12,1.84);
  scenery.add(put(eaves(4.48,3.39,1.22),x,5.21,z));
  post(M.gold,x,6.82,z,0.069,0.71);
  sphere(M.gold,x,7.1,z,0.11,0.21);
  const arch=new THREE.Shape();
  const height=u=>0.28+Math.sin(u*PI)*1.58;
  arch.moveTo(0,-1.06);
  for(let i=0;i<=48;i++)arch.lineTo(i/4,height(i/48));
  arch.lineTo(12,-1.06);
  const spans=[[11.53,9.25,-.12],[8.61,3.39,1.28],[2.75,.47,-.12]];
  for(const [a,b,y] of spans){
    arch.lineTo(a,-1.06);
    arch.bezierCurveTo(a,y+0.66,b,y+0.66,b,-1.06);
  }
  arch.closePath();
  const dz=-42;
  scenery.add(put(mesh(new THREE.ExtrudeGeometry(arch,{depth:1.69,bevelEnabled:false}),stone),-4.7,0,dz));
  // Viên đá nêm men theo từng vòm và chỉ đá chạy dọc mặt cầu.
  const carved=std(0xd9d0b8), limestone=std(0xc8bea6);
  for(const [a,b,y] of spans){
    const count=a-b>3 ? 27 : 13;
    const point=t=>[b-4.7+(a-b)*t*t*(3-2*t),-1.06+3*(y+1.72)*t*(1-t)];
    for(let i=0;i<count;i++){
      const [x0,h0]=point(i/count), [x1,h1]=point((i+1)/count);
      const angle=Math.atan2(h1-h0,x1-x0);
      const crown=i===(count-1)/2;
      const width=crown?.239:count===27?.17:.125;
      bar(i%2?carved:limestone,(x0+x1)/2-Math.sin(angle)*width*.45,(h0+h1)/2+Math.cos(angle)*width*.45,
        dz+1.703,Math.hypot(x1-x0,h1-h0)+.007,width,.058,0,angle);
    }
  }
  for (const x of [-1.63,4.23]) {
    sphere(limestone,x,.373,dz+1.7,.309,.309,.051);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      bar(carved,x+Math.sin(a)*.143,.373+Math.cos(a)*.143,dz+1.757,.079,.201,.081,0,-a);
    }
    sphere(stone,x,.373,dz+1.82,.076,.076,.052);
  }
  for(let j=0;j<48;j++){
    const h=height(j/48), delta=height((j+1)/48)-h;
    const turn=Math.atan2(delta,.25), x=-4.575+j/4;
    bar(j%2?limestone:stone,x,h+delta*.5-.009,dz+.845,Math.hypot(.25,delta)-.012,.024,1.57,0,turn);
    bar(carved,x,h+delta*.5-.087,dz+1.697,Math.hypot(.25,delta)+.008,.046,.064,0,turn);
  }
  for(const f of [dz+0.05,dz+1.64]){
    for(let i=0;i<=24;i++){
      const u=i/24, h=height(u), X=-4.7+i/2;
      bar(M.stone,X,h+0.27,f,0.074,0.57,0.09);
      sphere(M.stone,X,h+0.57,f,0.066);
      if(i===24)continue;
      const delta=height(u+1/24)-h;
      for(const y of [0,0.49])bar(M.stone,X+0.25,h+delta/2+y,f,Math.hypot(0.5,delta)+0.04,0.079,0.15,0,Math.atan2(delta,0.5));
    }
  }
  grove(scenery,[
    [-6.08,-42.2,0.81,true],[-7.94,-42.4,1.05,false],[-10.24,-43.5,1.19,false],
    [-13.48,-42,1.38,true],[15.08,-40.13,1.07,true],[17.3,-39,1.14,false],
  ],[[-9.8,-38.8],[-12.7,-34.8],[-8.8,-23.1],[11.3,-35.8],[13.6,-33.6],[10.1,-20]]);
  finish(scenery);
  return scenery;
}

export function buildLake(scene,glow) {
  const {uniforms,material:surface}=water(scene);
  const reflectionGroup=group();
  scene.add(reflectionGroup);
  const foreground=group();
  reflectionGroup.add(foreground);
  grove(foreground,[
    [-6.32,6.44,.71,false],[11.98,6.16,.63,false],[-9.67,-7.17,.7,false],[9.45,-7.14,.63,false],
  ],[[-12,16.63],[9.82,19.74],[-23,-1.83],[24,1.91],[-14.1,-27.35],[13.23,-26.84]]);
  const vista = distantGarden(glow);
  vista.position.z=-30;
  reflectionGroup.add(vista);
  let festival;
  let verseStart=0;
  const boats = [[-11.33,21,-.45],[9.5,-19,.12],[-25.3,1,.38],[26.27,-15.87,-.39],[27.86,18.85,-.64]].map(([x,z,yaw])=>{
    const boat=sampan(glow);
    boat.scale.setScalar(.71);
    reflectionGroup.add(put(boat,x,WATER,z,0,yaw));
    return {boat,x,z};
  });
  // Tháp đá trên mặt hồ gợi cảnh Tam Đàn Ấn Nguyệt.
  const {sphere,post,finish}=joinery();
  for(const [x,z] of [[-28.9,-2.53],[-30.21,-1.14],[-29.67,.27],[29.9,-1.44],[31.32,-.64],[30,1.02]]) {
    post(M.stone,x,-0.77,z,0.26,0.54);
    sphere(M.stone,x,-0.18,z,0.41,0.44);
    post(M.roseDark,x,0.174,z,0.27,0.12);
    post(M.stone,x,0.29,z,0.46,0.14);
    sphere(M.stone,x,0.39,z,0.36,0.15);
    sphere(M.stone,x,0.59,z,0.131,0.231);
  }
  finish(reflectionGroup);
  // Chỉ dựng phản chiếu của vật sát hồ. Không vẽ lại hàng nghìn chi tiết nội thất.
  reflectionGroup.traverse(o=>o.layers.enable(1));
  const reflection=new THREE.WebGLRenderTarget(640,384,{depthBuffer:true});
  const reflectedCamera=new THREE.OrthographicCamera();
  const reflectedTarget=new THREE.Vector3();
  uniforms.mirror.value=reflection.texture;
  let lastFrame=-1;
  const previous=new THREE.Matrix4();
  const petals=new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.068),new THREE.MeshBasicMaterial({color:0xffc6cd}),115);
  petals.frustumCulled=false;
  const seed=Array.from({length:petals.count},()=>[rand()*54-27,rand()*8,rand()*38-18]);
  const dummy=new THREE.Object3D();
  scene.add(petals);
  function updateLake(time,aspect,horizon,azimuth,dusk,zFront,centerZ,roster) {
    foreground.visible=!Number.isFinite(zFront) && centerZ>-51;
    petals.visible=centerZ>-51;
    vista.visible=centerZ<-49;
    uniforms.westLake.value=vista.visible?1:0;
    // Che phần lưỡi dầm đã chìm. Phản chiếu vẫn lấy từ camera dưới nước.
    surface.depthWrite=vista.visible;
    // Hoãn dựng diễn viên cho đến lần đầu vào hồ. Các nhân vật này biệt lập
    // với hệ thống công việc và chỉ chạy khi nhìn thấy thủy tạ.
    if (vista.visible && !festival) {
      festival=createFestival(WATER,glow);
      reflectionGroup.add(festival.root);
    }
    if (festival) {
      festival.root.visible=vista.visible;
      if (vista.visible) {
        festival.setVisitors(roster);
        festival.update(time,dusk,verseStart,roster?.night);
      }
    }
    uniforms.elapsed.value=time;
    uniforms.aspect.value=aspect;
    uniforms.horizon.value=horizon;
    uniforms.slide.value=0.043*Math.sin(azimuth-0.16);
    uniforms.dusk.value=dusk;
    boats.forEach(({boat,x,z},i)=>{
      boat.visible=!vista.visible;
      boat.position.set(x+Math.sin(time*0.068+i)*1.33,WATER+Math.sin(time*1.54+i)*0.035,z+Math.sin(time*0.12+i)*0.26);
      boat.rotation.z=Math.sin(time*1.1+i)*0.034;
    });
    seed.forEach(([x,y,z],i)=>{
      const phase=(8-y+time*0.71)%8;
      dummy.position.set(x+phase*0.38+Math.sin(i+time)*0.47,7-phase,z+Math.cos(time*1.2+i)*0.4);
      dummy.rotation.set(time*1.3,i,time*2.3+i);
      dummy.scale.set(1.18,0.52,0.14);
      dummy.updateMatrix();
      petals.setMatrixAt(i,dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate=true;
  }
  // Vào câu đầu mà vẫn giữ phách đang gảy, đồng bộ cử động môi với lời ngân.
  updateLake.startSong=()=>{
    const t=performance.now()/1000;
    verseStart=t-t%.75;
    return t-verseStart;
  };
  updateLake.pick = ray => vista.visible && festival?.pick(ray);
  updateLake.visitor = id => vista.visible ? festival?.visitor(id) : null;
  updateLake.reflect = (renderer,camera,target,now,force)=>{
    const matrix=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // Khi kéo, xoay hoặc phóng to, chân trời luôn ở sau bờ xa nhất của quần đảo.
    if(!vista.visible && uniforms.horizon.value>-.12){
      const m=matrix.elements;
      let high=-1;
      for(const rim of shores)for(const [x,z] of rim)high=Math.max(high,m[1]*x+m[9]*z+m[13]);
      uniforms.horizon.value=Math.min(uniforms.horizon.value,Math.max(-.12,.474-high*.5));
    }
    if (!force && lastFrame>=0 && now-lastFrame < (matrix.equals(previous)?(vista.visible?116:330):45)) return;
    previous.copy(matrix);
    lastFrame=now;
    reflectedCamera.copy(camera);
    reflectedCamera.layers.set(1);
    reflectedCamera.position.y=2*WATER-camera.position.y;
    reflectedTarget.copy(target);
    reflectedTarget.y=2*WATER-target.y;
    reflectedCamera.lookAt(reflectedTarget);
    const auto=renderer.shadowMap.autoUpdate;
    const bg=renderer.getRenderTarget();
    renderer.shadowMap.autoUpdate=false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,reflectedCamera);
    renderer.setRenderTarget(bg);
    renderer.shadowMap.autoUpdate=auto;
    uniforms.reflected.value=1;
  };
  updateLake.dispose=()=>{
    festival?.dispose();
    uniforms.coast.value.dispose();
    uniforms.mountains.value.dispose();
    reflection.dispose();
  };
  return updateLake;
}
