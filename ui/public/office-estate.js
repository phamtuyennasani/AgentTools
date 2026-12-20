// Bên ngoài là cung điện hoàn chỉnh. Vào cung thì mở mặt cắt riêng của gian đó.
import * as THREE from 'three';
import { put, group, mesh, std } from './office-parts.js';
import { furnishHall } from './office-interior.js';
import { ROOMS } from './office-layout.js';
import { buildPalace } from './office-palace.js';
import { buildGarden } from './office-garden.js';

const PI = Math.PI;
const JADE = std(0x224545, 0.65);
const TILE = std(0x315455, 0.54, { side: THREE.DoubleSide });
const COPPER = std(0xd69e4c, 0.52);
const geometries = {
  box: new THREE.BoxGeometry(),
  post: new THREE.CylinderGeometry(1, 1, 1, 14),
  sphere: new THREE.SphereGeometry(1, 12, 8),
};

// Gom cả hàng chấn song, lan can, cột hay viên ngói vào cùng một lượt vẽ.
export function joinery() {
  const batches = new Map();
  const dummy = new THREE.Object3D();
  function add(shape, mat, x, y, z, w, h, d, ry=0, rz=0, rx=0) {
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.updateMatrix();
    if (!batches.has(mat)) batches.set(mat, new Map());
    const batch = batches.get(mat);
    if (!batch.has(shape)) batch.set(shape,[]);
    batch.get(shape).push(dummy.matrix.clone());
  }
  return {
    bar: (...args) => add('box',...args),
    post: (mat,x,y,z,r,h) => add('post',mat,x,y,z,r,h,r),
    sphere: (mat,x,y,z,r,h=r,d=r) => add('sphere',mat,x,y,z,r,h,d),
    finish(parent) {
      for (const [mat,batch] of batches) for (const [shape,items] of batch) {
        const m=new THREE.InstancedMesh(geometries[shape],mat,items.length);
        items.forEach((a,i)=>m.setMatrixAt(i,a));
        m.receiveShadow=true;
        m.castShadow=!mat.map;
        parent.add(m);
      }
      batches.clear();
    }
  };
}

// Mái ngói cong có sống nhô và diềm vểnh ở bốn đầu. Độ cong thay đổi dọc theo mái.
export function eaves(width, depth, rise, detail = true) {
  const g = group();
  const {bar,post,sphere,finish}=joinery();
  const slices=Math.ceil(width / (detail ? 0.22 : 0.4));
  const nx = slices * (detail ? 4 : 2);
  const nz=12;
  const pts=[], index=[];
  const height = (u,v) => rise * (1-Math.abs(v))**1.75 + (0.28+0.38*Math.abs(v)) * Math.abs(u)**5 * Math.min(width/5,1);
  const half = v => width/2 - (1-Math.abs(v))*depth*0.28;
  for(let j=0; j<=nz; j++) for(let i=0; i<=nx; i++){
    const u=2*i/nx-1, v=2*j/nz-1, k=pts.length/3;
    const rib = detail ? (i%4===0 ? 0.056 : i%2 ? 0.01 : 0) : 0;
    pts.push(half(v)*u,height(u,v)+rib,v*depth/2);
    if(i&&j) index.push(k-nx-2,k-1,k, k,k-nx-1,k-nx-2);
  }
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  surface.setIndex(index);
  surface.computeVertexNormals();
  g.add(mesh(surface,TILE));
  const trim = (mat, points, radius) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),24,radius,7,false);
    g.add(mesh(geo,mat,false));
  };
  for (const v of [-1,0,1]) {
    const line = Array.from({length:17},(_,i)=>new THREE.Vector3((i/8-1)*half(v),height(i/8-1,v),v*depth/2));
    trim(JADE,line,v ? 0.082:0.115);
    if(v!==-1) trim(COPPER,line.map(p=>p.clone().add(new THREE.Vector3(0,v?-0.08:0.096,0.055))),0.025);
  }
  for(const s of [-1,1]) {
    for (const sign of [-1,1]) {
      const edge=Array.from({length:9},(_,i)=>new THREE.Vector3(s*half(i/8),height(1,i/8)+0.045,sign*depth/2*i/8));
      edge.push(new THREE.Vector3(s*(width/2+0.13),height(1,1)+0.24,sign*(depth/2+0.04)));
      trim(JADE,edge,0.09);
      sphere(COPPER,edge[9].x,edge[9].y,edge[9].z,0.079);
    }
    const x=s*half(0), y=height(1,0);
    bar(JADE,x,y+0.1,0,0.21,0.39,0.21,0,-s*0.39);
    post(COPPER,x+s*0.08,y+0.32,0,0.061,0.12);
    sphere(COPPER,x+s*0.08,y+0.42,0,0.069);
  }
  if(detail) for(let i=0; i<=slices; i++){
    const u=2*i/slices-1;
    sphere(TILE,u*width/2,height(u,1)+0.02,depth/2+0.018,0.077,0.079,0.098);
  }
  finish(g);
  return g;
}

export function buildEstate(scene,glow) {
  const garden=buildGarden(scene);
  const roofs=[eaves(8.36,1.72,.95),eaves(9.4,1.91,1.13)];
  const rooms=new Map(), palaces=new Map(), lit=new Set();
  for (const [id,room] of Object.entries(ROOMS)) {
    const palace=buildPalace(id,room);
    palace.position.set(room.pos[0],room.base,room.pos[1]);
    const hall=group();
    hall.position.copy(palace.position);
    hall.rotation.y=palace.rotation.y=room.rot;
    hall.visible=false;
    scene.add(hall,palace);
    rooms.set(id,hall);
    palaces.set(id,palace);
  }
  const flames=[];
  scene.traverse(o=>{
    if(o.userData.flame!==undefined)flames.push(o);
    if(o.material?.userData?.windowGlow) lit.add(o.material);
  });
  // Chỉ vẽ tranh và dựng đồ đạc lần đầu mở một cung, dùng lại khi ghé lần sau.
  function furnish(id) {
    const hall=rooms.get(id);
    if (!hall || hall.children.length) return;
    const room=ROOMS[id];
    const roof=roofs[+room.wide].clone();
    furnishHall(hall,id,room,joinery,roof);
    hall.traverse(o=>{
      if (o.userData.flame===undefined) return;
      flames.push(o);
      // Vầng sáng tính theo hệ tọa độ phòng để không bị tỉ lệ của đèn làm méo.
      const p = o.position;
      o.parent.add(glow(1.75,p.x,p.y,p.z+.31));
    });
  }
  return {flames,rooms,palaces,lit,furnish,...garden};
}
