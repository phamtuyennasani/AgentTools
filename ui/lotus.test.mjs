// Kiểm tra quỹ đạo và ánh phản chiếu trong không gian 3D, không cần trình duyệt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Object3D, Vector3 } from 'three';
import { createFloatingLanterns, createLaunch, cruise } from './public/office-lake-lotus.js';

const view={x:6.68,z:-64.12};
const boat=new Object3D(), skiff=new Object3D();
function position(t){
  cruise(boat,view,t);
  skiff.position.y=.033*Math.sin(t*1.54);
  skiff.rotation.set(.026*Math.sin(t*1.35),0,.018*Math.sin(t*1.1));
  skiff.updateMatrix();
}

test('Hoa qua mạn thuyền, chạm nước liên tục rồi trôi theo dòng kể cả khi quay lại cảnh',()=>{
  const launch=createLaunch(view);
  const old=new Vector3();
  let drops=0, previous;
  for(let frame=0;frame<7200;frame++){
    const t=frame/60;
    position(t);
    const age=launch.update(t);
    // Theo đúng chiếc đèn cũ khi khách bắt đầu nâng chiếc mới.
    const elapsed=age<previous ? age+7.6 : age;
    const p=launch.locate(t,elapsed,boat,skiff);
    if(frame)assert.ok(p.distanceTo(old)<.062,'Đèn nhảy vị trí tại '+t);
    if(age>=0 && previous<0)drops++;
    if(elapsed>=0) {
      assert.ok(Math.abs(p.y)<.05);
      assert.ok(p.z>boat.position.z+1,'Hoa đã ra ngoài mạn');
    }
    old.copy(launch.locate(t,age,boat,skiff));
    previous=age;
  }
  assert.ok(drops>=15);
  const a=launch.locate(42,20,boat,skiff).clone();
  position(120);
  const b=launch.locate(42,20,boat,skiff);
  assert.ok(a.equals(b),'Không kéo đèn cũ theo vị trí mới của thuyền');
});

test('Vệt nến nằm trên mặt hồ, bám theo hoa và không phản chiếu lặp',()=>{
  const lotus=createFloatingLanterns(view,()=>new Object3D(),[]);
  const [flowers,wicks,shine]=lotus.root.children;
  const fresh=new Matrix4(),light=new Matrix4();
  assert.ok(flowers.layers.isEnabled(1) && wicks.layers.isEnabled(1));
  assert.ok(!shine.layers.isEnabled(1));
  for(let i=0;i<240;i++){
    const t=i*.086;
    position(t);
    lotus.update(t,boat,skiff);
    for(let k=0;k<flowers.count;k++){
      flowers.getMatrixAt(k,fresh);
      shine.getMatrixAt(k,light);
      assert.equal(fresh.elements[12],light.elements[12]);
      assert.equal(fresh.elements[14],light.elements[14]);
      assert.ok(Math.abs(light.elements[13]-.013)<1e-5);
      if(fresh.elements[13]>.65)assert.equal(shine.instanceColor.getX(k),0);
      if(k===1)assert.ok(shine.instanceColor.getX(k)>.7);
    }
  }
  lotus.dispose();
  assert.equal(lotus.root.children.length,0);
});
