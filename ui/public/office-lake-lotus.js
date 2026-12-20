// Hoa đăng ở Tây Hồ. Tọa độ thuyền và hoa đều tương đối với mặt nước.
// Dùng lại chuyển động thuyền tại thời điểm thả để đèn cũ trôi độc lập,
// kể cả khi thay khách, chuyển góc nhìn hoặc quay lại sau một quãng nghỉ.
import * as THREE from 'three';

const {sin,cos,PI}=Math;
const {smoothstep,clamp}=THREE.MathUtils;
const PERIOD=7.6, RELEASE=2.68, DROP=.4, LAND=RELEASE+DROP;
const COUNT=8;
export function cruise(boat,view,t) {
  boat.position.set(view.x+.59*cos(t*.19),0,view.z+.31*sin(t*.19));
  boat.rotation.y=.19+.10*sin(t*.19);
  boat.updateMatrix();
}

export function createLaunch(view) {
  const origin=new THREE.Object3D();
  const position=new THREE.Vector3(), rest=new THREE.Vector3();
  const offering={center:new THREE.Vector3()};
  const offset=2.43; // Cảnh tĩnh thấy người đang đỡ đèn qua mạn thuyền.
  function update(t) {
    const phase=(t+offset)%PERIOD;
    const reach=smoothstep(phase,.85,RELEASE);
    offering.center.set(-1.11-.10*reach,.83-.22*reach+.06*sin(PI*reach),.41+.43*reach);
    offering.reach=reach;
    offering.hold=smoothstep(phase,0,.72);
    offering.release=smoothstep(phase,RELEASE,RELEASE+1.23);
    offering.watch=smoothstep(phase,RELEASE-.21,LAND+.67)*(1-smoothstep(phase,PERIOD-1.15,PERIOD));
    return phase-LAND;
  }
  // Kết quả được dùng ngay cho cả hoa, sóng và bóng sáng của cùng một đèn.
  function locate(t,age,boat,skiff) {
    if(age<0){
      position.copy(offering.center).applyMatrix4(skiff.matrix).applyMatrix4(boat.matrix);
      if(age<=-DROP)return position;
      // Đẩy nhẹ qua be rồi rơi xuống nước, chạm mặt hồ ở đúng điểm bắt đầu trôi.
      cruise(origin,view,t-age);
      rest.set(-1.235,.012,1.18).applyMatrix4(origin.matrix);
      const u=1+age/DROP;
      position.x+=(rest.x-position.x)*u;
      position.z+=(rest.z-position.z)*u;
      position.y+=(rest.y-position.y)*u*u;
      return position;
    }
    const start=t-age;
    cruise(origin,view,start);
    position.set(-1.235,.012,1.18).applyMatrix4(origin.matrix);
    const bob=sin(t*2.14+start)*.014;
    position.y+=smoothstep(age,0,.46)*bob-.041*sin(age*9)*Math.exp(-age*2.72);
    position.x+=.135*age+.26*(sin(.39*t)-sin(.39*start))+.25*sin(.43*age);
    position.z+=.23*age+.13*(cos(.56*start)-cos(.56*t))+.11*sin(.65*age);
    return position;
  }
  return {offering,update,locate};
}

// Lớp sáng sát nước, hướng về máy ảnh theo phương ngang. Phản chiếu hình
// cánh hoa vẫn dùng camera dưới hồ. Chỉ vẽ vệt lửa này ở lượt chính.
function createReflections(count) {
  const material=new THREE.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      varying vec2 local;
      varying vec2 water;
      varying vec3 light;
      void main() {
        local=vec2(position.x*2.,position.y*3.6+.99);
        vec3 right=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
        vec3 front=vec3(-right.z,0.,right.x);
        vec4 center=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        vec3 pos=center.xyz+(right*local.x+front*local.y)*instanceMatrix[0][0];
        water=pos.xz;
        light=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec2 local;
      varying vec2 water;
      varying vec3 light;
      void main() {
        float r=length(local);
        float z=local.y;
        float q=water.y*33.+2.3*sin(water.x*3.6+time*.8)-time*2.82;
        float ripple=sin(q)+.65*cos(q*1.73+time)+.42*sin(q*3.55-water.x*8.);
        float x=local.x+.054*ripple*(.7+z*.38);
        float band=smoothstep(-.42,.91,ripple)*.86+.14;
        float streak=exp(-x*x*(24.+27.*band))*exp(-abs(z-.28)*1.63)
          *smoothstep(-.17,.26,z)*(1.-smoothstep(1.3,2.72,z));
        float pool=exp(-7.*r*r);
        vec3 shine=vec3(1.,.32,.056)*pool*(.41+.28*band)
          +vec3(1.,.55,.11)*streak*band*(.84+.83*smoothstep(.78,1.32,ripple));
        // Vòng sóng nhỏ ở nơi đặt hoa.
        float edge=abs(r+.009*sin(water.x*27.+time*2.)-light.g);
        float ring=(1.-smoothstep(.005,.025,edge))*light.b;
        shine+=vec3(.89,.59,.28)*ring*(.35+.65*band);
        gl_FragColor=vec4(shine*light.r,.66*(1.-smoothstep(.64,.8,-z)));
        #include <colorspace_fragment>
      }`,
  });
  material.side=THREE.DoubleSide;
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,count);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

// Nếp gấp ở sống và vành từng cánh sen. Cánh ngoài hồng son,
// cánh trong ngả màu hổ phách ở gần ngọn nến.
function lotusPaper() {
  const points=[], colors=[], indices=[];
  const color=new THREE.Color();
  const trim=new THREE.Color(0xffde99);
  for(const [n,length,height,width,tip] of [[9,.274,.125,.091,0xff4674],[7,.179,.185,.073,0xff9453]]) {
    for(let j=0;j<n;j++){
      const a=2*PI*j/n+(n===7?.37:0);
      const end=new THREE.Color(tip);
      for(let k=0;k<=8;k++){
        const u=k/8;
        for(let side=-2;side<=2;side++){
          const v=side/2;
          const dx=.015+length*(u-.185*u**4)+.023*u;
          const dz=width*v*Math.pow(Math.max(0,sin(PI*u)),.76);
          const y=.023+height*(u*u+.26*sin(u*PI))+.032*v*v*sin(PI*u);
          const id=points.length/3;
          points.push(dx*cos(a)-dz*sin(a),y,dx*sin(a)+dz*cos(a));
          color.set(0xfff9ae).lerp(end,u**.62).multiplyScalar(.95-.22*Math.abs(v)+.06*cos(j));
          if(k===8 || Math.abs(side)===2)color.lerp(trim,.42);
          colors.push(color.r,color.g,color.b);
          if(k && side>-2)indices.push(id-6,id-5,id,id-6,id,id-1);
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  return g;
}

function flame() {
  const profile=[[0,.055],[.035,.06],[.035,.132],[.024,.138],[.047,.186],
    [.041,.223],[.018,.268],[0,.32]];
  const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),12);
  const colors=[];
  for(let i=0;i<g.attributes.position.count;i++){
    const y=g.attributes.position.getY(i);
    colors.push(1,y<.15?.51:.97,y<.15?.12:.62);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return g;
}

export function createFloatingLanterns(view,glow,sites) {
  const root=new THREE.Group();
  const launch=createLaunch(view);
  const count=COUNT+sites.length;
  const paper=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const flowers=new THREE.InstancedMesh(lotusPaper(),paper,count);
  const wicks=new THREE.InstancedMesh(flame(),paper,count);
  const reflections=createReflections(count);
  const light=new THREE.PointLight(0xff9c4b,0,2.15);
  const halos=Array.from({length:count},()=>glow(1,0,0,0));
  for(const obj of [flowers,wicks]){
    obj.layers.enable(1);
    obj.frustumCulled=false;
    obj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  root.add(flowers,wicks,reflections,light,...halos);
  const dummy=new THREE.Object3D();
  const data=new THREE.Color();
  const current=new THREE.Vector3();
  function draw(i,p,k,t,age) {
    const {x,y,z}=p;
    const floating=age>=0;
    const heat=.9+.066*sin(7.3*t+x)+.034*sin(t*11.2+z);
    dummy.position.copy(p);
    dummy.scale.setScalar(k);
    dummy.rotation.set(.059*sin(z+t*1.62),x+.12*t,.053*sin(x+t*1.96));
    dummy.updateMatrix();
    flowers.setMatrixAt(i,dummy.matrix);
    dummy.rotation.set(.04,0,.106*sin(t*4.1+i));
    dummy.scale.y*=heat;
    dummy.updateMatrix();
    wicks.setMatrixAt(i,dummy.matrix);
    halos[i].position.set(x,y+.22*k,z+.03);
    halos[i].scale.setScalar(.99*k*heat);
    // Tấm bắt sáng nằm trên mặt hồ, không đi lên cùng bệ đèn.
    dummy.position.set(x,.013,z);
    dummy.scale.setScalar(k);
    dummy.rotation.set(0,0,0);
    dummy.updateMatrix();
    reflections.setMatrixAt(i,dummy.matrix);
    const splash=floating?clamp(age/1.9,0,1):1;
    data.setRGB(heat*(floating?1:smoothstep(age,-DROP,0)),.14+.64*splash,sin(PI*splash)*.76);
    reflections.setColorAt(i,data);
  }
  function update(t,boat,skiff) {
    skiff.updateMatrix();
    const age=launch.update(t);
    for(let i=0;i<COUNT;i++){
      const drift=age+i*PERIOD;
      const p=launch.locate(t,drift,boat,skiff);
      const size=(i===0?launch.offering.hold:1)*(1-smoothstep(drift,43,50));
      draw(i,p,size,t,drift);
      if(i===0) {
        light.position.copy(p);
        light.position.y+=.29;
        light.intensity=.26*size*(1-smoothstep(drift,.12,1.4));
      }
    }
    sites.forEach(([x,z],i)=>{
      current.set(x+.24*sin(.29*t+i),.021+.012*sin(t*2+i*1.8),z+.21*sin(.41*t+i));
      draw(COUNT+i,current,.87+.13*sin(i*1.91),t,10);
    });
    reflections.material.uniforms.time.value=t;
    reflections.instanceColor.needsUpdate=true;
    for(const obj of [flowers,wicks,reflections])obj.instanceMatrix.needsUpdate=true;
    return launch.offering;
  }
  function dispose(){
    for(const obj of [flowers,wicks,reflections]){
      obj.geometry.dispose();
      obj.dispose();
    }
    paper.dispose();
    reflections.material.dispose();
    root.clear();
  }
  return {root,update,dispose};
}
