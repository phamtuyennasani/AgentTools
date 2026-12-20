// Bướm và đom đóm trong ngự hoa viên. Mỗi đàn chỉ cần một lần vẽ.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, rng } from './office-parts.js';

const tau = 2*Math.PI;
const { sin, cos } = Math;

// Ba cột màu, hai hàng cánh trước và cánh sau. Mặt trái dùng lại cùng hoa văn.
function wingTexture() {
  const colors = [
    ['#d94b11','#ffad19','#ffea69'],
    ['#2444ad','#229dff','#84ffff'],
    ['#86adaf','#fffde9','#ffffff'],
  ];
  return canvasTexture(600,400,g=>{
    g.scale(2,2);
    g.lineCap = 'round';
    function wing(contour, veins, spots, palette) {
      const edge = new Path2D(contour);
      const fill = g.createRadialGradient(4,55,0,4,55,94);
      fill.addColorStop(0,palette[0]);
      fill.addColorStop(.52,palette[1]);
      fill.addColorStop(.86,palette[2]);
      fill.addColorStop(1,palette[1]);
      g.save();
      g.clip(edge);
      g.fillStyle = fill;
      g.fillRect(0,0,100,100);
      g.strokeStyle = '#221936a8';
      g.lineWidth = 1.8;
      g.stroke(new Path2D(veins));
      g.lineWidth = 11;
      g.strokeStyle = '#231e34';
      g.stroke(edge);
      for (const [x,y,r] of spots) {
        g.beginPath();
        g.arc(x,y,r,0,tau);
        g.lineWidth = 4.5;
        g.stroke();
        g.fillStyle = '#fffad4';
        g.fill();
      }
      g.restore();
    }
    colors.forEach((palette,i)=>{
      g.save();
      g.translate(100*i,0);
      wing('M2 73 Q31 21 79 6 C100 1 99 23 91 43 Q93 54 84 61 Q84 71 71 76 Q66 93 42 91 L2 84Z',
        'M1 80 Q41 39 88 8 M8 77 Q47 46 60 55 L90 42 M60 55 L84 62 M60 55 Q45 73 7 80 M51 62 L71 77 M34 72 L46 91',
        [[83,16,5],[89,29,2.6],[86,41,3],[79,57,2.2],[67,72,2.5],[53,84,1.8]],palette);
      g.translate(0,100);
      wing('M2 16 Q43 1 72 22 Q90 42 73 57 Q71 73 55 75 Q50 91 38 88 Q22 101 14 81 Q3 66 2 16Z',
        'M5 16 Q37 29 78 32 M6 20 Q37 44 76 55 M37 42 L57 76 M9 25 Q35 56 39 89 M24 48 L19 86',
        [[72,47,2.4],[62,62,3.3],[45,77,4.1],[28,84,2]],palette);
      g.restore();
    });
  });
}

function butterflyGeometry() {
  const parts = [];
  function add(geometry, wing = 0) {
    const values = new Float32Array(geometry.attributes.position.count).fill(wing);
    geometry.setAttribute('wing',new THREE.BufferAttribute(values,1));
    parts.push(geometry);
  }
  function body(x,y,z,w,h,d) {
    add(new THREE.SphereGeometry(1,8,5).scale(w,h,d).translate(x,y,z));
  }
  body(0,0,.22,.044,.049,.35);
  body(0,0,-.09,.072,.077,.205);
  body(0,.013,-.295,.068,.062,.073);
  for(const s of [-1,1]) {
    add(new THREE.PlaneGeometry(1,1.12,4,3).rotateX(-Math.PI/2).translate(.5,.025,-.38).scale(s,1,1),1);
    add(new THREE.PlaneGeometry(1,1.15,4,3).rotateX(-Math.PI/2).translate(.5,-.022,.325).scale(s,1,1),2);
    const tip = new THREE.Vector3(s*.19,.125,-.67);
    const antenna = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0,.04,-.31),
      new THREE.Vector3(s*.047,.13,-.6),tip);
    add(new THREE.TubeGeometry(antenna,4,.009,4,false));
    body(tip.x,tip.y,tip.z,.016,.016,.027);
  }
  return mergeGeometries(parts);
}

function butterflies(spots, random) {
  const geometry = butterflyGeometry();
  const flight = new THREE.InstancedBufferAttribute(new Float32Array(spots.length*2),2);
  geometry.setAttribute('flight',flight.setUsage(THREE.DynamicDrawUsage));
  const uniforms = { art:{value:wingTexture()}, fade:{value:1} };
  const material = new THREE.ShaderMaterial({
    uniforms, side:THREE.DoubleSide, transparent:true, forceSinglePass:true,
    vertexShader:`
      attribute float wing;
      attribute vec2 flight;
      varying vec2 pattern;
      varying float light;
      void main() {
        vec3 p = position;
        light = 0.0;
        pattern = vec2((uv.x + flight.x)/3.0, (uv.y + 2.0 - wing)*0.5);
        if (wing > 0.0) {
          // Hai đôi cánh gập quanh thân. Mép sau mềm và theo chậm hơn.
          float a = sign(p.x)*(flight.y - 0.22*smoothstep(0.0,0.9,p.z));
          p.y += 0.31*abs(p.x)*(1.0 - abs(p.x));
          p.xy = mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
          light = 0.86 + 0.14*cos(a) + 0.18*sin(a);
        }
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D art;
      uniform float fade;
      varying vec2 pattern;
      varying float light;
      void main() {
        vec4 ink = light > 0.0 ? texture2D(art,pattern) : vec4(0.029,0.018,0.026,1.);
        if (ink.a < 0.36) discard;
        gl_FragColor = vec4(ink.rgb*max(0.78,light),fade);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry,material,spots.length);
  mesh.name = 'Bướm · hổ phách, lam, ngà';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pose = new THREE.Object3D();
  const flock = spots.map(([x,z,color])=>({
    x,z,color, phase:tau*random(), dir:random()>.5?1:-1,
    pace:.73+.44*random(), beat:20+random()*7, size:.4+.08*random(),
    rx:.64+.39*random(), rz:.46+.23*random(),
  }));
  function update(t,wave,day) {
    mesh.visible = day>0;
    if(!mesh.visible) return;
    uniforms.fade.value = day;
    flock.forEach(({x,z,color,phase,dir,pace,beat,size,rx,rz},i)=>{
      const a = phase + dir*(pace*t + .32*sin(t*1.35+phase));
      const b = 2*a + .3*phase;
      const stroke = .48 + wave*(.49+.2*sin(3.7*t+phase))*sin(beat*t+phase+.55*sin(4*t));
      const rise = .31*sin(1.71*a+phase) + .14*cos(t*2.8+phase);
      pose.position.set(x+rx*cos(a)+.16*sin(b), 1.29+rise-.039*stroke, z+rz*sin(a)+.1*cos(b));
      // Thân bướm hướng theo tiếp tuyến của vòng lượn.
      const dx = -rx*sin(a)+.32*cos(b), dz = rz*cos(a)-.2*sin(b);
      if(wave) pose.rotation.set(.2+.17*cos(1.71*a+phase),Math.atan2(-dir*dx,-dir*dz),dir*.24*sin(b),'YXZ');
      else pose.rotation.set(.26,.94*sin(phase),.08*sin(b),'YXZ');
      pose.scale.setScalar(size);
      pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);
      flight.setXY(i,color,stroke);
    });
    mesh.instanceMatrix.needsUpdate = flight.needsUpdate = true;
  }
  return {mesh,update,texture:uniforms.art.value};
}

// Mặt sáng luôn hướng về camera, tâm và quầng cùng một mặt phẳng để khỏi lệch nhau.
function fireflies(spots, random) {
  const uniforms = { time:{value:0}, fade:{value:0} };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time;
      attribute vec3 rhythm;
      varying float intensity;
      varying vec2 disc;
      void main() {
        float a = time*rhythm.x + rhythm.z;
        vec3 p = instanceMatrix[3].xyz;
        p += vec3(0.5*sin(a)+0.16*cos(2.1*a), 0.31*cos(1.63*a), 0.4*sin(1.3*a));
        float pulse = 0.5 + 0.5*sin(time*rhythm.y + rhythm.z + 0.93*cos(a));
        intensity = 0.13 + 0.87*pulse*pulse;
        vec4 view = modelViewMatrix*vec4(p,1.);
        view.xy += position.xy * instanceMatrix[0][0];
        gl_Position = projectionMatrix*view;
        disc = uv*2.0 - 1.0;
      }`,
    fragmentShader:`
      uniform float fade;
      varying float intensity;
      varying vec2 disc;
      void main() {
        float r = dot(disc,disc);
        float core = 1.0 - smoothstep(0.006,0.02,r);
        float glow = 0.36*exp(-5.8*r) + 0.35*exp(-27.0*r);
        vec3 tint = mix(vec3(1.,0.55,0.025),vec3(1.,1.,0.51),core);
        gl_FragColor = vec4(tint, min(1.,core+glow)*intensity*fade);
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new THREE.PlaneGeometry();
  const mesh = new THREE.InstancedMesh(geometry,material,spots.length*3);
  mesh.name = 'Đom đóm ven hồ';
  const rhythm = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count*3),3);
  geometry.setAttribute('rhythm',rhythm);
  const matrix = new THREE.Matrix4();
  spots.forEach(([x,z],i)=>{
    const angle = tau*random();
    for(let j=0;j<3;j++) {
      const a = angle + tau*j/3;
      const d = .73 + .56*random();
      const size = .95 + .48*random();
      matrix.makeScale(size,size,size).setPosition(x+d*cos(a),.8+random()*1.06,z+d*sin(a));
      mesh.setMatrixAt(3*i+j,matrix);
      rhythm.setXYZ(3*i+j,.67+random()*.47,1.35+1.29*random(),tau*random());
    }
  });
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += 1;
  function update(t,night) {
    mesh.visible = night>0;
    uniforms.time.value = t;
    uniforms.fade.value = night;
  }
  return {mesh,update};
}

export function createBreeze(parent, flowerSpots = []) {
  // Giữ trống trục hai cầu và khoảng nhìn tới phù điêu bên bờ bắc.
  const spots = [
    [-6.54,-4.85,0],[-4.08,-4.12,2],[8.62,-4.7,1],
    [-7.93,5.31,1],[-5.46,4.9,0],[6.42,3.5,2],[10.45,5.5,1],
    [-3.26,10.82,2],[5.28,10.75,0],[12.55,4.12,2],
  ];
  // Các luống sát nhau trên đảo dùng chung đàn.
  for(const [x,z] of flowerSpots) {
    if(spots.some(([u,v])=>(x-u)**2+(z-v)**2<16)) continue;
    spots.push([x,z,spots.length%3]);
    if(spots.length>=30) break;
  }
  const day = butterflies(spots,rng(1457));
  const night = fireflies([...spots,[-10.27,-4.47],[-4.14,2.94],[8.38,3.81],[4.85,5.68]],rng(3128));
  parent.add(day.mesh,night.mesh);
  function update(t,wave,darkness) {
    const time = wave*t;
    day.update(time,wave,1-THREE.MathUtils.smoothstep(darkness,.16,.68));
    night.update(time,THREE.MathUtils.smoothstep(darkness,.42,.98));
  }
  function dispose() {
    day.texture.dispose();
    for(const {mesh} of [day,night]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
  update(0,0,0);
  return {update,dispose};
}
