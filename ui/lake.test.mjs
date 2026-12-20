// node --test ui/lake.test.mjs – dùng Chrome, không cần chạy máy chủ hoặc tạo dự án.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ROOMS } from './public/office-layout.js';

const { chromium } = createRequire(new URL('../pipeline/tools/package.json', import.meta.url))('playwright-core');

test('Tây Hồ đổi hoạt cảnh trên cầu và thuyền theo ngày đêm, theo chân khách và dừng nhạc khi khách về cung', async t => {
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];
  const agents=Object.entries(ROOMS).map(([id,room])=>({
    id,label:room.name,role:room.title,status:'idle',tasks:[],running:0,via:[],
  }));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error')errors.push(m.text()); });
  let officeUpdates;
  await page.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname;
    if (path==='/api/overview')return route.fulfill({json:{projects:[]}});
    if (path==='/api/office'){
      await officeUpdates;
      return route.fulfill({json:{agents,waiting:[],tickets:[]}});
    }
    const asset=path.startsWith('/vendor/three/') ? path.replace('/vendor/','./node_modules/') :
      path.startsWith('/vendor/font/') ? path.replace('/vendor/font/','./node_modules/@fontsource/be-vietnam-pro/') :
      './public'+(path==='/'?'/index.html':path);
    return route.fulfill({path:fileURLToPath(new URL(asset,import.meta.url))});
  });
  // Quan sát chính nguồn âm Web Audio mà trình duyệt chạy, kể cả lúc dừng giữa chừng.
  await page.addInitScript(()=>{
    window.audioSessions=[];
    const Base=window.AudioContext;
    window.AudioContext=class extends Base {
      constructor(...args) { super(...args); window.audioSessions.push(this); }
    };
  });
  await page.goto('http://lake.test/#/office/lake');
  await page.locator('#office[data-camera=lake] canvas').first().waitFor({timeout:60000});
  const music=page.locator('#lake-music');
  const moon=page.locator('[data-action=moon]');
  const view=id=>page.locator(`[data-lake="${id}"]`);
  const guests=page.locator('.lake-guest:visible');
  const scenes={
    play:{dayLabel:'Đá cầu',nightLabel:'Thả đèn trời',day:'đá cầu ở Tây Hồ',night:'thả đèn trời ở Tây Hồ'},
    boat:{dayLabel:'Du hồ',nightLabel:'Thả hoa đăng',day:'đi thuyền ngắm Tây Hồ',night:'thả hoa đăng ở Tây Hồ'},
  };
  const guestIds=activity=>page.locator(`.lake-guest[title$=" · ${activity}"]:visible`)
    .evaluateAll(items=>items.map(el=>el.dataset.guest).sort());
  await guests.first().waitFor();
  const players=await guestIds(scenes.play.day);
  const passengers=await guestIds(scenes.boat.day);
  assert.equal(players.length,2);
  assert.equal(passengers.length,1);
  assert.equal(await page.evaluate(()=>audioSessions.length),0);
  // Giữ phản hồi đồng bộ để kiểm tra việc đổi cảnh và lời mô tả ngay tại máy.
  let resumeOffice;
  officeUpdates=new Promise(resolve=>{resumeOffice=resolve;});
  const canvas=page.locator('#office-canvas canvas');
  for (const [id,x,y] of [['song',516,491],['play',595,271],['boat',929,528]]) {
    const button=view(id);
    const scene=scenes[id];
    if (scene) assert.equal(await button.textContent(),scene.dayLabel);
    await canvas.click({position:{x,y}});
    assert.equal(await button.getAttribute('aria-pressed'),'true',id);
    if (scene) {
      for (const label of [scene.nightLabel,scene.dayLabel]) {
        await moon.click();
        assert.equal(await button.textContent(),label);
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        assert.equal(new URL(page.url()).hash,'#/office/lake/'+id);
      }
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-lake][aria-pressed=true]').count(),0);
  }
  await view('song').click();
  assert.equal(new URL(page.url()).hash,'#/office/lake/song');
  await moon.click();
  await music.click();
  await page.waitForFunction(()=>audioSessions[0]?.state==='running' && document.querySelector('#lake-music span').textContent==='Tắt nhạc');
  await page.locator('[data-view=garden]').click();
  await page.waitForFunction(()=>audioSessions[0].state==='closed');
  assert.equal(await music.isVisible(),false);
  await page.setViewportSize({width:360,height:780});
  await page.locator('[data-view=lake]').click();
  assert.equal(await music.getAttribute('aria-pressed'),'false');
  const bar=await page.locator('.lake-views').boundingBox();
  const musicBox=await music.boundingBox();
  assert.ok(musicBox.x>=0 && musicBox.x+musicBox.width<=bar.x && bar.x+bar.width<=360);
  for (const [id,{nightLabel}] of Object.entries(scenes)) {
    const button=view(id);
    assert.equal(await button.textContent(),nightLabel);
    assert.ok(await button.evaluate(el=>{
      const label=document.createRange();
      label.selectNodeContents(el);
      const lines=new Set([...label.getClientRects()].map(rect=>rect.top));
      return el.scrollWidth<=el.clientWidth && lines.size===1;
    }),`Nút ${nightLabel} phải vừa một dòng trên điện thoại`);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(new URL(page.url()).hash,'#/office/lake/'+id);
    await button.click();
    assert.equal(new URL(page.url()).hash,'#/office/lake');
  }
  // Khi rời góc cận cảnh thuyền, đợi toàn bộ năm biển tên hiện lại.
  await guests.nth(4).waitFor();
  const names=await guests.evaluateAll(items=>items.map(el=>el.title.split(' · ')[1]));
  assert.deepEqual(names.sort(),['nghe đàn ở Tây Hồ','xem múa ở Tây Hồ',scenes.play.night,scenes.play.night,scenes.boat.night].sort());
  assert.deepEqual(await guestIds(scenes.play.night),players);
  assert.deepEqual(await guestIds(scenes.boat.night),passengers);
  const boxes=await guests.evaluateAll(items=>items.map(el=>el.getBoundingClientRect().toJSON()));
  for (const [i,box] of boxes.entries()) {
    assert.ok(box.left>=0 && box.right<=360);
    for (const other of boxes.slice(0,i)) {
      assert.ok(box.bottom<=other.top || box.top>=other.bottom || box.left>=other.right || box.right<=other.left,
        'Biển tên của từng khách phải bấm được riêng trên điện thoại');
    }
  }
  const viewer=page.locator('[data-guest=html-builder]');
  await viewer.click();
  assert.equal(await page.locator('[data-visit=follow]').getAttribute('aria-pressed'),'true');
  assert.match(await page.locator('.room-activity').textContent(),/xem múa ở Tây Hồ/);
  await page.keyboard.press('Escape');
  async function followGuest(id,{day,night}) {
    const guest=page.locator(`[data-guest="${id}"]`);
    await guest.click();
    const activity=page.locator('#office.following-lake .room-activity');
    assert.ok((await activity.textContent()).includes(night));
    for (const expected of [day,night]) {
      await moon.click();
      await activity.filter({hasText:expected}).waitFor();
      assert.equal(await page.locator('[data-visit=follow]').getAttribute('aria-pressed'),'true');
      assert.ok((await page.locator('#office-drawer .sheet-kicker').textContent()).endsWith(id));
    }
    return guest;
  }
  await followGuest(passengers[0],scenes.boat);
  await page.keyboard.press('Escape');
  const player=await followGuest(players[0],scenes.play);
  await music.click();
  await page.waitForFunction(()=>audioSessions[1]?.state==='running');
  // Nhận việc qua cùng vòng đồng bộ. Chế độ giảm chuyển động đưa khách về bàn ngay.
  const worker=agents.find(a=>a.id===players[0]);
  Object.assign(worker,{status:'working',running:1,via:['codex']});
  resumeOffice();
  await page.waitForFunction(()=>document.querySelector('#office:not(.following-lake) .agent-state[data-status=working]') &&
    document.querySelector('.room-activity').textContent==='' && audioSessions[1].state==='closed');
  assert.equal(await music.isVisible(),false);
  await page.locator('[data-view=lake]').click();
  await guests.first().waitFor();
  assert.equal(await player.isVisible(),false);
  assert.equal(await guests.count(),4);
  assert.deepEqual(await guestIds(scenes.play.night),[players[1]]);
  Object.assign(worker,{status:'idle',running:0,via:[]});
  await player.waitFor({state:'visible'});
  assert.equal(await guests.count(),5);
  assert.deepEqual(await guestIds(scenes.play.night),players);
  assert.deepEqual(await guestIds(scenes.boat.night),passengers);
  assert.deepEqual(errors,[]);
});
