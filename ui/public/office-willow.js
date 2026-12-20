// Liễu ven hồ. Gom toàn bộ hàng cây thành hai lưới, phần gỗ và phần cành lá mềm.
import * as THREE from 'three';

const V = THREE.Vector3;
const up = new V(0, 1, 0);
const tau = 2 * Math.PI;
const radial = a => new V(Math.cos(a), 0, Math.sin(a));

function batch() {
  const position = [], color = [], bend = [], indices = [];
  const matrix = new THREE.Matrix4(), v = new V();
  function vertex(point, tint, flex, phase, flutter = 0) {
    v.copy(point).applyMatrix4(matrix);
    position.push(v.x, v.y, v.z);
    color.push(tint.r, tint.g, tint.b);
    if (flex !== undefined) bend.push(flex*matrix.elements[5], phase, flutter*matrix.elements[5]);
    return position.length / 3 - 1;
  }
  function quad(a,b,c,d) {
    indices.push(a,b,c, a,c,d);
  }
  function build(padding = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(indices);
    if (bend.length) {
      g.setAttribute('bend', new THREE.Float32BufferAttribute(bend, 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += padding;
    } else g.computeVertexNormals();
    return g;
  }
  return {matrix, vertex, quad, build};
}

// Các vòng vỏ gỗ thu nhỏ dần và xoắn theo đường trục của thân hoặc cành.
function limb(wood, path, sides) {
  let u = new V(1, 0, 0);
  for (let i=0; i<path.length; i++) {
    const [p, radius] = path[i];
    const axis = new V().subVectors(path[Math.min(path.length-1,i+1)][0],path[Math.max(i-1,0)][0]).normalize();
    const v = new V().crossVectors(axis, u).normalize();
    u = new V().crossVectors(v, axis).normalize();
    for (let j=0; j<sides; j++) {
      const a = tau*j/sides + i*0.12;
      const r = radius*(1 + 0.085*Math.sin(j*2.8+i*0.65));
      const point = p.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a));
      const tint = new THREE.Color(j%3 ? 0x674333 : 0x865941);
      if (point.y<0.3) tint.lerp(new THREE.Color(0x46432d),0.65);
      const k = wood.vertex(point,tint);
      const next = j===sides-1 ? k-j : k+1;
      if(i) wood.quad(k-sides,next-sides,next,k);
    }
  }
}

// Đá chân cây có eo lõm, vân dọc và rêu bám ở các gờ hứng sáng.
function rock(wood, rand, x,z, w,h) {
  const rings = [[-0.18,1],[0.32,0.88],[0.52,0.56],[0.77,0.83],[0.97,0.52],[1,0]];
  const colors = [0x475558,0x758583,0x657471,0x94a29a,0x90a26d,0xb3bf89];
  for(let i=0; i<rings.length; i++) {
    const [y,r] = rings[i];
    for(let j=0; j<7; j++) {
      const a = tau*j/7;
      const d = w*r*(0.68+rand()*0.55);
      const p = new V(x+Math.cos(a)*d-0.3*y*w,h*(y+r*rand()*0.135),z+Math.sin(a)*d*0.72);
      const k = wood.vertex(p,new THREE.Color(colors[i]).multiplyScalar(0.7+rand()*0.4));
      const next = j===6 ? k-6 : k+1;
      if(i) wood.quad(k-7,k,next,next-7);
    }
  }
}

// Mỗi nhánh non vươn thành một cung rồi buông xuống. Lá mọc so le,
// dùng chung độ uốn với cuống để khi có gió không bị rời khỏi cành.
function spray(leaves, rand, p, angle, reach, lift, drop, light) {
  const out = radial(angle), across = radial(angle+Math.PI/2);
  const curl = rand()*0.3-0.15;
  const phase = angle*2.4 + curl*13 + reach*4;
  const vertex = (point, tint, flex, flutter) => leaves.vertex(point, tint, flex, phase, flutter);
  const points = [];
  for (let i=0; i<=8; i++) {
    const t = Math.max(0,(i-2)/6);
    const radius = i<2 ? i*0.28 : 1-0.37*Math.exp(-7*t)+curl*t;
    const y = i<2 ? lift*i*0.8 : lift-drop*t**1.65;
    const q = p.clone().addScaledVector(out,reach*radius).addScaledVector(across,curl*Math.sin(6*t));
    q.y += y;
    points.push(q);
    const flex = (i/8)**2 * drop*0.34;
    const tint = new THREE.Color(0x668142).lerp(new THREE.Color(0xa9c85c),t);
    const w = 0.021-0.014*t;
    const k = vertex(q.clone().addScaledVector(across,-w),tint,flex);
    vertex(q.clone().addScaledVector(across,w),tint,flex);
    if(i) leaves.quad(k-2,k-1,k+1,k);
  }

  const count = Math.round(14+3.1*drop);
  const shade = new THREE.Color(0x176349), jade = new THREE.Color(0x61ab59), sun = new THREE.Color(0xc3d862);
  for(let j=0; j<count; j++) {
    const f = (j+rand()*0.7)*8/count, i = Math.floor(f), t = f/8;
    const base = points[i].clone().lerp(points[i+1],f-i);
    const flex = (i*i+(2*i+1)*(f-i))/64 * drop*0.34;
    const size = (0.36+0.2*rand())*(1-0.34*t*t);
    const dir = radial(angle+(j%2 ? 1 : -1)*(0.68+rand()*1.53));
    const axis = dir.clone().multiplyScalar(size*(0.44+rand()*0.42));
    axis.y = -size*(0.4+0.47*t+rand()*0.17);
    axis.addScaledVector(out,size*0.52*(1-t));
    const mid = base.clone().addScaledVector(axis,0.39);
    mid.y += 0.055*(1-t);
    const side = dir.cross(up).applyAxisAngle(axis.clone().normalize(),rand()*1.85-0.93).multiplyScalar(size*0.16);
    const value = light+0.49*rand()+0.29*Math.sin(t*Math.PI*1.65)-0.2*t;
    const tint = shade.clone().lerp(jade,THREE.MathUtils.clamp(value,0,1)).lerp(sun,Math.max(0,value-0.92));
    const k = vertex(base,tint.clone().multiplyScalar(0.68),flex);
    vertex(mid.clone().sub(side),tint,flex,size*0.38);
    vertex(base.clone().add(axis),tint.clone().lerp(sun,0.25),flex,size);
    vertex(mid.add(side),tint,flex,size*0.38);
    leaves.quad(k,k+1,k+2,k+3);
  }
}

function tree(wood, leaves, rand) {
  const trunk = [
    [new V(0,-0.1,0),0.45], [new V(-0.08,0.38,0.04),0.29],
    [new V(0.07,0.95,0.11),0.235], [new V(0.5,1.68,0.07),0.21],
    [new V(0.64,2.21,-0.05),0.185], [new V(0.48,2.79,-0.14),0.149],
    [new V(0.67,3.38,-0.02),0.117], [new V(0.88,3.93,0.07),0.088],
    [new V(0.78,4.49,0.05),0.045],
  ];
  limb(wood,trunk,11);
  for(let i=0; i<7; i++) {
    const dir = radial(i*tau/7);
    limb(wood,[
      [trunk[1][0],0.16],
      [dir.clone().multiplyScalar(0.39).setY(0.12),0.115],
      [dir.multiplyScalar(0.67+0.39*rand()).setY(-0.04),0.025],
    ],5);
  }
  rock(wood,rand,-0.54,-0.23,0.42,0.91);
  rock(wood,rand,-0.84,0.09,0.33,0.44);
  rock(wood,rand,0.41,0.35,0.34,0.32);
  rock(wood,rand,0.74,0.18,0.22,0.23);

  const phase = rand()*tau;
  // Cành tầng thấp vươn xa nhất, tầng ngọn ngắn và bắt nắng nhiều hơn.
  for(const [level,n,radius,height] of [[0,9,1.49,3.46],[1,7,1.05,4.1],[2,4,0.55,4.76]]) {
    for(let j=0; j<n; j++) {
      const angle = phase+tau*j/n+level*1.52+rand()*0.27;
      const start = trunk[3+level*2+j%2][0];
      const end = new V(0.65,height+(rand()-0.5)*0.45,0).addScaledVector(radial(angle),radius+rand()*0.18);
      const elbow = start.clone().lerp(end,0.39).addScaledVector(radial(angle+1.57),rand()*0.44-0.22);
      const fork = elbow.clone().lerp(end,0.52);
      fork.y += 0.15;
      limb(wood,[[start,0.103-level*0.022],[elbow,0.074-level*0.015],[fork,0.047],[end,0.019]],5);
      const length = 2.05+1.26*rand()-level*0.21;
      for(let k=0; k<7; k++) {
        const spread = (k-3)*0.276+rand()*0.15;
        const origin = fork.clone().lerp(end,k%3===0 ? rand()*0.45 : 0.7+rand()*0.3);
        const reach = 0.78+0.43*rand();
        const lift = 0.36+rand()*0.37;
        const drop = Math.min(origin.y+lift-0.35,length*(0.64+rand()*0.46));
        spray(leaves,rand,origin,angle+spread,reach,lift,drop,level*0.205+rand()*0.46);
      }
    }
  }
  // Chồi ngắn phủ đầu thân khi nhìn nghiêng từ trên xuống.
  for(let i=0; i<13; i++) {
    spray(leaves,rand,trunk[8][0],phase+i*2.4,0.52+0.85*rand(),0.64+0.35*rand(),1+rand(),0.76);
  }
}

export function createWillows(parent, specs) {
  if(!specs.length) return () => {};
  const wood = batch(), leaves = batch(), time = {value:0};
  let seed = 14772;
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for (const [x,z,scale,angle] of specs) {
    wood.matrix.makeRotationY(angle).scale(new V(scale,scale,scale)).setPosition(x,0,z);
    leaves.matrix.copy(wood.matrix);
    tree(wood,leaves,rand);
  }
  const trunk = new THREE.Mesh(wood.build(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.94}));
  trunk.name = 'Liễu · thân và đá';
  trunk.castShadow = trunk.receiveShadow = true;
  const windMargin = 0.68*Math.max(...specs.map(spec => spec[2]));
  const canopy = new THREE.Mesh(leaves.build(windMargin),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  canopy.name = 'Liễu · cành rủ';
  canopy.castShadow = true;
  canopy.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  // Dùng chung biến thời gian cho tán lá và bóng đổ.
  canopy.material.onBeforeCompile = canopy.customDepthMaterial.onBeforeCompile = shader => {
    shader.uniforms.willowTime = time;
    shader.vertexShader = 'uniform float willowTime; attribute vec3 bend;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        // Gió lướt qua cả hàng, từng cành đuổi theo và đầu lá rung nhanh hơn cuống.
        float gust = willowTime*1.32 - dot(position.xz,vec2(0.52,0.36)) - bend.x*1.35;
        float sway = sin(gust) * (0.26 + 0.07*sin(gust*0.39 + bend.y));
        float branch = sin(willowTime*2.27 + bend.y - bend.x*2.15);
        vec2 shift = bend.x*vec2(sway + 0.106*branch, 0.14*cos(gust*0.86) - 0.077*branch);
        float flutter = bend.z*sin(willowTime*4.3 + bend.y + position.y*4.7);
        transformed.xz += shift;
        transformed.xy += vec2(0.074*flutter, 0.19*dot(shift,shift) + 0.11*flutter);
      `);
  };
  parent.add(trunk, canopy);
  return seconds => { time.value = seconds; };
}
