// Mỗi cung có một bộ đồ nghề, màu men, gấm lụa và hình bình phong riêng.
import * as THREE from 'three';
import { M, put, group, mesh, std, cyl, torus, rugTexture, roundRugTexture, vase, bonsai, bamboo } from './office-parts.js';
import { inkPainting } from './office-ink.js';
import { specialty } from './office-specialties.js';

const PI = Math.PI;
const gold = std(0xe2b25d,.38,{metalness:.33});
const brass = std(0xab7136,.5);
const ebony = std(0x351e20,.5);
const silk = std(0xffe2a2,.8);
const back = -3.22;
const themes = {
  // Bố cục bình phong, hướng đặt món đồ nghề, kiểu thư các, gỗ, gấm, men và đèn.
  orchestrator:       ['throne',  1,'imperial',0x68251d,0xa81e21,0x742221,0xff452d],
  'basecode-surveyor':['scroll', -1,'archive', 0x513525,0x206961,0x254b49,0xffce80],
  'design-analyst':   ['flower',  1,'steps',   0x73372c,0xb44350,0x80344a,0xff8b68],
  'html-builder':     ['fold',   -1,'steps',   0x82432a,0x267368,0x235b57,0xff6851],
  'html-reviewer':    ['moon',    1,'moon',    0x372338,0x724375,0x513663,0xf39abe],
  'backend-config':   ['octagon',-1,'archive', 0x292237,0x283866,0x1a3249,0xffc65c],
  'asset-data':       ['scroll',  1,'library', 0x513225,0x457158,0x285143,0xfc9955],
  'block-coder':      ['fold',    1,'archive', 0x392632,0x15576c,0x1e435b,0xffcb82],
  'block-fixer':      ['moon',   -1,'steps',   0x5a2f21,0x9d3135,0x345c55,0xfb5643],
  'block-tester':     ['octagon', 1,'imperial',0x693427,0x9a4824,0x833521,0xffb33d],
};

// Các cánh cùng lấy mẫu từ một bức họa để nét mực nối qua bản lề.
function screen({hall,id,style,frame,room,timber,glaze,fabric,side}) {
  const {bar,post,sphere}=frame;
  const throne=style==='throne', scroll=style==='scroll';
  const oval=style==='moon'||style==='flower', polygon=style==='octagon';
  const width=throne?4.36:polygon?3.8:oval?3.62:scroll?3.34:3.74;
  const height=throne?2.79:polygon||oval?2.97:scroll?2.56:2.72;
  const center=throne?2.35:2.03, z=back+.37;
  const map=inkPainting(id,width/height);
  const paint=std(0xfffaf0,.86,{map,emissive:0xfff5e0,emissiveMap:map,emissiveIntensity:.22});
  if (oval || polygon) {
    const n=polygon?8:80, start=polygon?PI/8:0;
    const geometry=new THREE.CircleGeometry(1,n,start);
    geometry.scale(width/2,height/2,1);
    hall.add(put(mesh(geometry,paint,false),0,center,z));
    for(const [outline,thickness,offset] of [[timber,.096,0],[gold,.019,-.064],[gold,.021,.08]]) {
      const rim=new THREE.TorusGeometry(1,thickness*2/width,6,n).rotateZ(start);
      const shape=mesh(rim,outline);
      shape.scale.set(width/2+offset,height/2+offset,1.42);
      hall.add(put(shape,0,center,z+.026));
    }
    for (const s of [-1,1]) {
      const x=1.31*s;
      bar(timber,x,.44,z,.12,.84,.13);
      bar(gold,x,.29,z,.145,.061,.19);
      bar(timber,x,.15,z,.48,.17,.47);
      for(let k=0;k<4;k++) {
        const u=s*(1.13+k*.172);
        bar(timber,u,3.33,z-.15,.065,.83,.08);
        bar(gold,u,3.56,z-.1,.083,.083,.035,0,PI/4);
      }
    }
  } else {
    const panels=scroll?1:throne||id==='block-coder'?5:3;
    const w=width/panels;
    for(let i=0;i<panels;i++) {
      const k=i-(panels-1)*.5;
      const x=k*w;
      const yaw=-k*(panels===5?.103:.19);
      const depth=z+.5*w*Math.abs(k)*Math.abs(yaw);
      const geo=new THREE.PlaneGeometry(w-.034,height);
      const uv=geo.attributes.uv;
      for(let j=0;j<4;j++)uv.setX(j,(i+uv.getX(j))/panels);
      hall.add(put(mesh(geo,paint,false),x,center,depth,0,yaw));
      const crown=throne?.315-.089*Math.abs(k):.143;
      bar(timber,x,center,depth-.066,w+.03,height+.14,.11,yaw);
      for(const s of [-1,1]){
        const xx=x+s*w*.496, zz=depth-s*Math.sin(yaw)*w*.496;
        bar(timber,xx,center,zz+.018,.064,height+.22,.092);
        bar(gold,xx,center,zz+.069,.014,height+.16,.012);
        bar(timber,x,center+s*(height/2+.065),depth,w+.028,.156,.128,yaw);
        bar(gold,x,center+s*(height/2-.014),depth+.031,w-.02,.025,.02,yaw);
      }
      const foot=center-height/2;
      bar(timber,x,foot/2,depth,w+.016,foot-.086,.128,yaw);
      bar(glaze,x,foot/2,depth+.072,w-.165,foot*.55,.04,yaw);
      bar(gold,x,foot*.51,depth+.102,.115,.115,.045,yaw,PI/4);
      if(!scroll) {
        const top=center+height*.5;
        bar(timber,x,top+crown/2,depth,w,crown,.106,yaw);
        bar(gold,x,top+crown,depth+.04,w,.035,.12,yaw);
        if(throne) {
          sphere(gold,x,top+crown*.47,depth+.065,.21,.072,.043);
          sphere(M.jade,x,top+crown*.47,depth+.099,.064,.064,.032);
        }
        bar(timber,x,.13,depth,.31,.17,.55);
      }
    }
    if(scroll) {
      for(const s of [-1,1]){
        bar(fabric,s*(width/2+.07),center,z,.128,height+.17,.055);
        bar(fabric,0,center+s*(height/2+.102),z+.036,width+.24,.178,.06);
        hall.add(put(cyl(.059,.059,width+.52,timber,16),0,center+s*(height/2+.2),z+.06,0,0,PI/2));
        for(const u of [-1,1]) sphere(gold,u*(width/2+.25),center+s*(height/2+.2),z+.062,.074);
      }
    }
  }
  // Song gỗ sau kỷ trưng bày
  const x=side*(room.wide?3.05:2.56);
  for(let n=-3;n<=3;n++)bar(timber,x+n*.21,2.2,back+.155,.045,2.96,.055);
  for(const y of [2.31,2.44,3.22,3.34])bar(timber,x,y,back+.17,1.61,.055,.072);
  for(let n=-1;n<=1;n++)bar(gold,x+.43*n,2.84,back+.208,.112,.112,.037,0,PI/4);
}

// Thư các có ngăn ngang cho sách đóng chỉ, khoang dọc cho thư họa và đồ sứ.
function library({hall,room,shelves,side,joinery,timber,fabric,glaze}) {
  const casework=group(), batch=joinery();
  const {bar,post,sphere}=batch;
  const steps=shelves==='steps', full=shelves==='library', lunar=shelves==='moon';
  const width=room.wide?1.76:1.54;
  const bottom=.65, tier=full?.478:.548, n=full?5:steps?3:4;
  const height=bottom+n*tier;
  const covers=[glaze,M.lacquer,brass,fabric,M.silkTeal,M.rose,M.glaze];
  const cover=i=>covers[(i+room.index)%covers.length];
  bar(ebony,0,height/2,-.283,width,height,.062);
  for(const s of [-1,1]) {
    const x=s*(width/2-.033);
    bar(timber,x,height/2,0,.088,height,.647);
    bar(gold,x,height/2,.332,.014,height-.19,.02);
    bar(timber,x,.125,0,.119,.24,.693);
    bar(timber,s*width/4,.36,0,width/2-.048,.518,.564);
    bar(glaze,s*width/4,.374,.294,width/2-.156,.382,.024);
    bar(gold,s*.134,.39,.319,.123,.123,.048,0,PI/4);
    sphere(ebony,s*.136,.387,.364,.032);
  }
  for(let i=0;i<=n;i++) {
    const y=bottom+tier*i;
    bar(timber,0,y,0,width+.04,.071,.676);
    bar(brass,0,y+.006,.342,width,.017,.018);
    if(i===n)break;
    const split=(i+room.index)%2?.107:-.097;
    bar(timber,split,y+tier/2,.046,.055,tier,.57);
    for(const s of [-1,1]) {
      const x=s*width*.245+split/2;
      const w=width/2-.138-split*s;
      const kind=(i*5+(s>0?2:0)+room.index)%6;
      if(kind===0 && !full){
        const jar=vase();
        jar.scale.setScalar(.86);
        casework.add(put(jar,x,y+.037,.066));
      }else if(kind===3 || full && i%2){
        const count=Math.floor(w/.137);
        for(let j=0;j<count;j++){
          const xx=x+(j-(count-1)/2)*.13;
          const length=.29+.056*(j%3);
          post(silk,xx,y+.04+length/2,.11,.059,length);
          post(cover(j+i),xx,y+.18,.11,.064,.065);
          post(timber,xx,y+.057+length,.11,.026,.048);
        }
      }else if(kind===2 || kind===5) {
        const count=Math.floor(w/.115);
        for(let j=0;j<count;j++){
          const xx=x+(j-(count-1)/2)*.112;
          const length=tier-.13-(j%3)*.033;
          bar(cover(j+i*4),xx,y+.042+length/2,.05,.105,length,.388);
          bar(silk,xx,y+length-.058,.253,.047,.118,.015);
          bar(brass,xx,y+.111,.249,.101,.016,.01);
        }
      }else{
        for(let j=0;j<3+(kind===1?1:0);j++) {
          const yy=y+.086+j*.087;
          bar(cover(i+j*2),x,yy,.044,w-.036*(j%2),.081,.402);
          bar(silk,x,yy,.249,w-.086-.036*(j%2),.038,.009);
        }
      }
    }
  }
  bar(timber,0,height+.074,0,width+.159,.10,.755);
  bar(gold,0,height+.142,0,width+.104,.029,.731);
  if(lunar || shelves==='imperial') {
    for(const s of [-1,1])bar(timber,s*.32,height+.215,0,.76,.079,.63,0,-s*.169);
    sphere(gold,0,height+.32,0,.08);
  }
  batch.finish(casework);
  if(steps) {
    const tree=bonsai();
    tree.scale.setScalar(.58);
    casework.add(put(tree,-side*.21,height+.15,.02));
    const pot=vase();
    pot.scale.setScalar(1.06);
    casework.add(put(pot,side*.377,height+.15,.065));
  }
  hall.add(put(casework,-side*(room.wide?3:2.56),.047,-2.561,0,side*.146));
}

// Lụa xếp nếp, gom lại tại đai buộc ở cột rồi xòe ra ở chân.
function curtains({hall,h,half,accent,frame,style}) {
  const cloth=std(accent,.7,{side:THREE.DoubleSide});
  const {bar,post,sphere} = frame;
  for(const s of [-1,1]){
    const clothShape=new THREE.PlaneGeometry(1,1,28,24);
    const coords=clothShape.attributes.position;
    const edging=[];
    for(let i=0;i<coords.count;i++) {
      const u=coords.getX(i)+.5,v=.5-coords.getY(i);
      const pleat=Math.sin(u*PI*8-.3);
      const span=.185+(style==='throne'?3.96:3.11)*Math.max(0,.63-v)**2+.5*Math.max(0,v-.63)*2;
      const x=s*(half-.017-u*span);
      const y=h-.22-v*(h-.47)+.073*pleat*v;
      const z=-1.886+.075*pleat+.06*Math.sin(v*7);
      coords.setXYZ(i,x,y,z);
      if(i%29===28)edging.push(new THREE.Vector3(x,y,z+.015));
    }
    clothShape.computeVertexNormals();
    hall.add(mesh(clothShape,cloth,false));
    hall.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edging),30,.017,6,false),gold,false));
    const x=s*(half-.123), y=h*.365;
    bar(gold,x,y,-1.844,.34,.085,.207);
    sphere(gold,x-s*.1,y,-1.711,.083);
    post(brass,x-s*.083,y-.123,-1.71,.021,.229);
    post(gold,x-s*.083,y-.29,-1.71,.047,.189);
  }
}

function lanterns({hall,h,half,style,light,room,frame}) {
  const {bar,post,sphere}=frame;
  const long=style==='scroll'||style==='octagon';
  const count=style==='throne'||style==='flower'?2:1;
  const paper=std(light,.53,{emissive:light,emissiveIntensity:.57});
  const thread=std(0xffc669,.55);
  for(const s of [-1,1])for(let i=0;i<count;i++) {
    const x=s*(half-.47-i*.56),y=h-(i?.725:1.044),z=-1.234-i*.162;
    bar(ebony,x,h-.12,-2.19,.069,.089,2.17);
    const scale=i?.67:1, r=scale*(long?.261:.323), v=scale*(long?.356:.297);
    const upper=h-.12, lower=y+v;
    post(brass,x,(lower+upper)/2,z,.016,upper-lower);
    const lamp=long ? cyl(r,r,2*v,paper,8) : mesh(new THREE.SphereGeometry(1,24,16),paper,false);
    if(!long)lamp.scale.set(r,v,r);
    lamp.castShadow=false;
    lamp.userData.flame=x+room.index*.6;
    lamp.userData.glow=.52;
    hall.add(put(lamp,x,y,z));
    const cap=long?r*1.09:r*.56;
    for(const sign of [-1,1]) {
      post(ebony,x,y+sign*v,z,cap,.067);
      post(gold,x,y+sign*(v+.025),z,cap+.014,.023);
    }
    if(long) {
      for(let k=0;k<8;k++)post(brass,x+r*Math.sin(PI/4*k),y,z+r*Math.cos(PI/4*k),.014,2*v);
      bar(gold,x,y,z+r+.018,.145,.145,.03,0,PI/4);
    } else {
      for(let k=0;k<5;k++) {
        const hoop=torus(1,.019,thread);
        hoop.scale.set(r*1.01,v*1.01,r*1.01);
        hall.add(put(hoop,x,y,z,0,k*.2*PI));
      }
      sphere(gold,x,y,z+r,.063);
    }
    sphere(gold,x,y-v-.089,z,.05);
    post(M.lacquer,x,y-v-.23,z,.037,.236);
    post(gold,x,y-v-.17,z,.042,.039);
  }
}

function floor({hall,id,side,style,accent,half,frame}) {
  const round=style==='moon'||style==='flower'||style==='throne';
  const width=half*2-.68,depth=4.98;
  const map=round ? roundRugTexture(accent) : rugTexture(accent,'',width,depth);
  const geo=round?new THREE.CircleGeometry(1,64):new THREE.PlaneGeometry(width,depth);
  const rug=mesh(geo,std(0xfff2de,.94,{map}),false);
  if(round)rug.scale.set(width/2,depth/2,1);
  hall.add(put(rug,0,.047,-.21,-PI/2));
  for(let i=0;i<12;i++)frame.bar(M.woodDark,0,.0425,-3+i*.489,2*half,.002,.014);
  if(['asset-data','basecode-surveyor','block-coder'].includes(id)) hall.add(put(bamboo(.66),-side*(half-.41),.05,.41));
}

export function furnishHall(hall,id,room,joinery,roof) {
  const [style,side,shelves,wood,accent,tile,light] = themes[id];
  const wide = room.wide, half=wide?4.36:3.82, h=wide?4.62:4.22;
  const timber=std(wood,.47), fabric=std(accent,.72), glaze=std(tile,.46,{side:THREE.DoubleSide});
  const frame=joinery();
  const {bar,post,sphere}=frame;
  const layout = {hall,id,room,style,side,shelves,light,accent,timber,fabric,glaze,half,h,frame,joinery};
  roof.traverse(o=>{ if(o.geometry?.type==='BufferGeometry' && o.material?.side===THREE.DoubleSide) o.material=glaze; });
  hall.add(put(roof,0,h,back));
  bar(M.wood,0,.016,-.33,half*2,.052,5.94);
  bar(timber,0,.022,2.58,half*2,.08,.19);
  bar(glaze,0,h/2,back,half*2,h,.16);
  bar(timber,0,.44,back+.08,half*2,.86,.15);
  for(const y of [.78,.91,h-.39,h-.08]) bar(gold,0,y,back+.16,half*2,.028,.145);
  bar(timber,0,h-.21,back+.11,half*2,.29,.26);
  for(const s of [-1,1]) {
    const x=s*(half-.18);
    post(timber,x,h/2,back+.19,.175,h);
    post(M.stone,x,.2,back+.19,.23,.4);
    for(const y of [.46,h-.61,h-.36]) post(gold,x,y,back+.19,.19,.072);
    for(let i=0;i<3;i++)bar(i===1?glaze:timber,x,h-.48+i*.16,back+.18,.54+i*.16,.16,.65+.22*i);
    const edge=s*(half-.08);
    bar(ebony,edge,.2,-.24,.15,.34,5.78);
    for (const [z,len,height] of [[-2.04,2.08,2.25],[-.11,1.78,1.22],[1.68,1.8,.84]]) {
      bar(timber,edge,height,z,.20,.12,len+.075);
      bar(gold,edge,height-.094,z,.175,.034,len);
      bar(timber,edge,height/2,z+len/2,.17,height+.21,.17);
      sphere(gold,edge,height+.19,z+len/2,.106);
      for(let j=1;j<6;j++)bar(timber,edge,(height+.35)/2,z+len*(j/6-.5),.075,height-.35,.064);
      if(height>1)bar(timber,edge,height-.34,z,.11,.066,len);
    }
  }
  floor(layout);
  screen(layout);
  library(layout);
  if (['throne','moon','flower','fold'].includes(style)) curtains(layout);
  lanterns(layout);
  const artifact = specialty(id,room);
  hall.add(put(artifact,side*(wide?3.03:2.54),.048,-2.49,0,-side*.145));
  frame.finish(hall);
}
