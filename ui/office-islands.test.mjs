// Chạy từ thư mục gốc bằng node --test ui/office-islands.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROOMS, SCALE, fromHall, toHall } from './public/office-layout.js';
import { GARDEN_RIM, ISLES } from './public/office-islands.js';
import { createNav, STATION_NAV, STROLLS, TRAY_NAV } from './public/office-nav.js';

function onLand([x,z],rim) {
  let inside=false;
  for(let i=0,j=rim.length-1;i<rim.length;j=i++) {
    const [a,b]=rim[i], [c,d]=rim[j];
    if((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
  }
  return inside;
}

test('Mỗi cung có một cầu riêng, bốn góc của hai đầu cầu đều tựa trên bờ',()=>{
  assert.deepEqual(ISLES.map(i=>i.id),Object.keys(ROOMS));
  assert.equal(new Set(ISLES.map(i=>i.bridge.from.join(','))).size,10);
  for(const {id,room,rim,bridge,localPath} of ISLES){
    const {from:[x,z],to:[u,v],width}=bridge;
    const k=width/(2*Math.hypot(u-x,v-z));
    for(const sign of [-1,1]){
      const dx=sign*k*(v-z),dz=sign*k*(x-u);
      assert.ok(onLand([x+dx,z+dz],GARDEN_RIM),id);
      assert.ok(onLand(toHall(room,u+dx,v+dz),rim),id);
    }
    assert.ok(localPath.every(p=>onLand(p,rim)),id);
    const mid=[(x+u)/2,(z+v)/2];
    assert.ok(!onLand(mid,GARDEN_RIM) && !onLand(toHall(room,...mid),rim),id);
  }
});

test('Đường đi từ bàn qua cửa, đúng cầu và đến được mọi điểm dạo cùng các khay',()=>{
  const nav=createNav();
  const seats=ISLES.map(({id,room})=>{
    const [x,z]=fromHall(room,0,-.92*SCALE);
    return nav.addSeat(id,new Vector3(x,room.base+.05,z));
  });
  for(const {index,id,bridge} of ISLES){
    const seat=seats[index];
    for(const target of [...STROLLS,...Object.values(TRAY_NAV)]){
      const path=nav.route(seat,target);
      assert.equal(path.at(-1),target);
      assert.ok(path.includes(STATION_NAV[id].door));
      const overWater=path.filter(k=>k.startsWith('bridge:'));
      assert.ok(overWater.length && overWater.every(k=>k.startsWith('bridge:'+id+':')));
    }
    const [x,z]=bridge.from,[u,v]=bridge.to;
    const length=Math.hypot(u-x,v-z);
    const route=nav.route(STROLLS[0],seat);
    const first=route.indexOf('bridge:'+id+':1');
    assert.ok(first>0);
    for(let i=first;i===first || route[i-1].startsWith('bridge:');i++){
      const mid=nav.point(route[i-1]).clone().lerp(nav.point(route[i]),.5);
      const t=Math.hypot(mid.x-x,mid.z-z)/length;
      assert.ok(Math.abs(mid.y-.05-bridge.rise*Math.sin(Math.PI*t))<.02,id);
    }
    for(const other of seats){
      const route=nav.route(seat,other);
      assert.equal(route.at(-1),other);
      assert.ok(!route.slice(1,-1).some(k=>k.startsWith('seat:')));
    }
  }
});
