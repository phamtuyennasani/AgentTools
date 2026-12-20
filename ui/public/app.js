// Giao diện: Văn phòng 3D, Dự án, Trang, Cấu hình. Đọc và ghi qua API của ui/server.mjs.
import { createRegister, stateMarkup } from '/office-register.js';
import { ROOMS } from '/office-layout.js';
import { createLakeScore } from '/office-lake-score.js';
import { createDesk } from '/office-desk.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = $('#view');
const officeEl = $('#office');

const STATUS = { pending: 'Chưa làm', doing: 'Đang làm', review: 'Chờ duyệt', changes: 'Cần sửa', done: 'Đạt', escalated: 'Chờ bạn quyết' };
const STAGES = [['analyze', 'Phân tích design'], ['spec-approved', 'Bạn xác nhận block'], ['html-base', 'Khung trang'], ['html-page', 'Duyệt cả trang HTML'], ['backend', 'Backend'], ['data-prepare', 'Chuẩn bị dữ liệu'], ['data-enter', 'Nhập admin'], ['site-page', 'Test cả trang']];
const MODEL_LABEL = { inherit: 'Theo phiên chat', haiku: 'Haiku (nhanh, rẻ)', sonnet: 'Sonnet', opus: 'Opus', fable: 'Fable (mạnh nhất)' };
const EFFORT_LABEL = { low: 'Thấp (low)', medium: 'Vừa (medium)', high: 'Cao (high)', xhigh: 'Rất cao (xhigh)', max: 'Max', ultra: 'Ultra', persistent: 'Persistent' };

async function request(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Máy chủ trả lỗi ${res.status}`);
  return data;
}
const get = (url) => request(url);
const post = (url, body) => request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const text = async (p) => (await fetch(`/api/text?p=${encodeURIComponent(p)}`)).text();

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

const pill = (status, round) => `<span class="pill s-${esc(status)}">${esc(STATUS[status] || status)}${round ? ` · vòng ${round}` : ''}</span>`;
// Cùng một quy trình: Claude Code gọi bằng /tên, Codex gọi bằng $tên.
const cmd = (line) => `<div class="cmd"><button class="edict" type="button" data-assign="${esc('$'+line.slice(1))}">Giao việc</button><code>${esc(line)}</code><button type="button" class="btn is-small" data-copy="${esc(line)}" data-tool="Claude">Chép cho Claude</button><button type="button" class="btn is-small" data-copy="${esc('$' + line.slice(1))}" data-tool="Codex">Chép cho Codex</button></div>`;

document.addEventListener('click', async (ev) => {
  const btn = ev.target.closest('[data-copy]');
  if (!btn) return;
  await navigator.clipboard.writeText(btn.dataset.copy);
  toast(`Đã chép ${btn.dataset.copy.split(' ')[0]}. Dán vào khung chat của ${btn.dataset.tool || 'Claude'} để chạy.`);
});

// ---------- thông báo việc chờ bạn ----------

async function refreshWaiting() {
  try {
    const model = await get('/api/office');
    desk.running(Boolean(model.dispatching));
    const list = $('#waiting-list');
    $('#waiting-count').textContent = model.waiting.length || '';
    list.innerHTML = model.waiting.length
      ? model.waiting.map((w) => `<li><a href="${w.page ? `#/page/${esc(w.project)}/${esc(w.page)}` : `#/project/${esc(w.project)}`}">${esc(w.text)}<small>${esc(w.project)}${w.page ? ' / ' + esc(w.page) : ''}</small></a></li>`).join('')
      : '<li class="none">Không có việc nào đang chờ.</li>';
  } catch {
    /* máy chủ tạm ngắt: giữ nguyên danh sách cũ */
  }
}

// ---------- văn phòng ----------

let office = null;
let officeModel = null;
let officeDemo = false;
let officeSel = null;
let officeTimer = 0;
let pollVersion = 0;
let officeReady = null;
let cameraView = 'home';
const compactHeader = matchMedia('(max-width:560px), (max-height:360px) and (orientation:landscape)');
const allProjectsLabel = () => compactHeader.matches ? 'Tất cả' : 'Tất cả dự án';
compactHeader.addEventListener('change', () => {
  const option = $('#office-project').options[0];
  if (option) option.textContent = allProjectsLabel();
});
const waitingButton = $('#waiting-trigger');
const deptButton = $('#dept-trigger');
const rooms = $('#room-list');
const drawer = $('#office-drawer');
const note = $('#office-note');
const icon = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const desk=createDesk({
  get,post,esc,icon,
  portrait:id=>office?.portrait(id),
  project:()=> {
    const [,screen,name]=location.hash.split('/');
    return ['page','project'].includes(screen) ? name : $('#office-project').value;
  },
  demo:()=>officeDemo && !officeEl.hidden,
  changed:()=>{
    if(officeDemo && !officeEl.hidden)$('#office-demo').click();
    else pollOffice();
    refreshWaiting();
  },
});

function openPanel(btn, open) {
  const panel=document.getElementById(btn.getAttribute('aria-controls'));
  if(open) {
    const other=btn===deptButton?waitingButton:deptButton;
    openPanel(other,false);
  }
  btn.setAttribute('aria-expanded',String(open));
  panel.hidden=!open;
}
for(const btn of [waitingButton,deptButton])btn.onclick=()=>openPanel(btn,btn.getAttribute('aria-expanded')!=='true');
$('#dept-close').onclick=()=>{openPanel(deptButton,false);deptButton.focus()};
document.addEventListener('pointerdown',ev=>{
  for(const btn of [waitingButton,deptButton]){
    const panel=document.getElementById(btn.getAttribute('aria-controls'));
    if(!panel.hidden && !panel.contains(ev.target) && !btn.contains(ev.target)) openPanel(btn,false);
  }
});

const register = createRegister($('#register'), {
  getOffice: () => office,
  visit(id) { choose({type:'agent',id,fromRegister:true}); }
});
function openRegister() {
  if (!officeModel) return;
  openPanel(deptButton,false);
  openPanel(waitingButton,false);
  register.open(officeModel, $('#office-project').value);
}
$('#office-stats').onclick = $('.open-register').onclick = openRegister;

// Nhạc chỉ phát sau thao tác của người xem. Khi rời hồ, hủy cả lần tải đang chờ.
const score = createLakeScore();
const music = $('#lake-music');
let musicVersion = 0;
function stopMusic() {
  musicVersion++;
  score.stop();
  music.setAttribute('aria-pressed','false');
  $('span',music).textContent='Nghe đàn';
}
music.onclick=async()=>{
  if(music.getAttribute('aria-pressed')==='true')return stopMusic();
  const version=++musicVersion;
  music.setAttribute('aria-pressed','true');
  $('span',music).textContent='Đang mở…';
  try {
    await score.start(office.startSong());
    if(version===musicVersion)$('span',music).textContent='Tắt nhạc';
  } catch {
    if(version!==musicVersion)return;
    stopMusic();
    toast('Chưa phát được nhạc. Hãy kiểm tra quyền âm thanh của trình duyệt.');
  }
};
document.addEventListener('visibilitychange',()=>{ if(document.hidden)stopMusic(); });
window.addEventListener('pagehide',e=>{ if(e.persisted)stopMusic(); else score.dispose(); });
for (const button of document.querySelectorAll('[data-lake]')) {
  button.onclick=()=>changeView('lake',button.getAttribute('aria-pressed')==='true'?null:button.dataset.lake);
}
function changeView(key,id) {
  if(key!=='lake' && !(key==='follow' && office?.atLake(id)))stopMusic();
  if(!officeEl.hidden && (cameraView==='lake'||key==='lake')){
    const hash=key==='lake' ? '#/office/lake'+(id?'/'+id:'') : '#/office';
    if(location.hash!==hash)history.replaceState(history.state,'',hash);
  }
  cameraView=key;
  office?.look(key,id);
  document.querySelectorAll('[data-lake]').forEach(btn=>btn.setAttribute('aria-pressed',String(key==='lake'&&btn.dataset.lake===id)));
  document.querySelectorAll('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===key)));
}
function choose(sel) {
  if(sel?.type==='lake')return changeView('lake',sel.id);
  if (sel?.type==='register') return openRegister();
  const wasRoom=officeSel?.type==='agent';
  const backToLake=wasRoom && cameraView==='follow' && office?.atLake(officeSel.id);
  officeSel=sel;
  openPanel(deptButton,false);
  if(sel?.type==='agent') {
    const follow=sel.follow ?? office?.outside(sel.id);
    changeView(follow ? 'follow' : 'room',sel.id);
  }
  else if(wasRoom)changeView(backToLake?'lake':'home');
  drawDrawer();
}
function showActivity(activity,id) {
  register.activity(id,activity);
  if (officeSel?.id !== id) return;
  if(cameraView==='follow' && !office?.atLake(id) && music.getAttribute('aria-pressed')==='true')stopMusic();
  const line = $('.room-activity',drawer);
  if(line) line.textContent = activity ? ' · ' + activity : '';
}
function drawDrawer() {
  office?.highlight(officeSel);
  if (!officeSel || !officeModel) { drawer.hidden=true; return; }
  let body;
  if(officeSel.type==='agent'){
    const a=officeModel.agents.find(v=>v.id===officeSel.id);
    if(!a)return choose(null);
    const list=a.tasks.map((t,i)=>{
      const job=a.id==='orchestrator'?officeModel.waiting[i]:officeModel.tickets.find(v=>v.id===t.id);
      let link;
      if (job && !officeModel.demo) link=job.page ? `#/page/${job.project}/${job.page}` : `#/project/${job.project}`;
      return `<li>${link?`<a href="${esc(link)}">${esc(t.text)}</a>`:esc(t.text)}</li>`;
    }).join('');
    const loc=ROOMS[a.id];
    body=`<div class="sheet-kicker">${esc(loc?.name || a.label)} · ${esc(a.id)}</div>
      <h2>${esc(loc?.title || a.label)}</h2><p class="role">${esc(a.role)}</p>
      <div class="agent-state" data-status="${a.status}">${stateMarkup(a.status)}<span class="room-activity"></span></div>
      ${office ? `<div class="visit-mode"><button type="button" data-visit="follow" aria-pressed="${cameraView==='follow'}">${icon('follow')} Theo chân</button><button type="button" data-visit="room" aria-pressed="${cameraView==='room'}">${icon('hall')} Vào cung</button></div>` : ''}
      ${a.running?`<div class="muted">${a.running} phiên đang chạy qua ${a.via.map(v=>v==='codex'?'Codex':'Claude Code').join(' và ')}</div>`:''}
      <div class="desk-links">
        <button type="button" data-dossier="profile">${icon('user')} Hồ sơ</button>
        <button type="button" data-dossier="history">Lịch sử</button>
        <button type="button" data-dossier="prompt">${icon('working')} Prompt</button>
      </div>
      ${a.id==='orchestrator'?'<button type="button" class="edict chief-assign" data-assign>'+icon('edict')+'Giao việc cho điều phối</button>':''}
      <h3>${icon('register')}Công việc · ${a.tasks.length}</h3>
      <ul>${list || '<li class="muted empty-tasks">Chưa có việc.</li>'}</ul>
      <div class="room-jump"><button type="button" data-step="-1">${icon('back')} Cung trước</button><button type="button" data-step="1">Cung sau ${icon('next')}</button></div>
      ${officeSel.fromRegister?'<button type="button" class="open-register" aria-haspopup="dialog" aria-controls="register">'+icon('register')+'Trở lại sổ trực</button>':''}`;
  }else{
    const t=officeModel.tickets.find(x=>x.id===officeSel.id);
    if(!t)return choose(null);
    const at=officeModel.agents.find(a=>a.id===t.desk)?.label || {inbox:'Việc mới',queue:'Chờ code',user:'Chờ bạn',done:'Đã xong'}[t.desk];
    body=`<div class="sheet-kicker">${icon('folder')}Hồ sơ · ${esc(at)}</div><h2>${esc(t.name||t.label)}</h2><p class="role">${esc(t.project)} / ${esc(t.page)}</p><p>${esc(t.detail)}</p>
      ${officeModel.demo?'':`<a class="btn is-primary" href="#/page/${esc(t.project)}/${esc(t.page)}">Mở tiến độ trang</a>`}`;
  }
  const content=`<button type="button" class="icon-button close" aria-label="Đóng">${icon('close')}</button>`+body;
  if(drawer._contents!==content){
    drawer._contents=content;
    drawer.innerHTML=content;
  }
  if(officeSel.type==='agent')showActivity(office?.activity(officeSel.id),officeSel.id);
  drawer.hidden=false;
}
drawer.onclick=ev=>{
  const btn=ev.target.closest('button');
  if(!btn)return;
  if(btn.dataset.dossier)return desk.profile(officeSel.id,btn.dataset.dossier);
  if(btn.classList.contains('close'))return choose(null);
  if(btn.classList.contains('open-register'))return register.open(officeModel,$('#office-project').value,true);
  if(btn.dataset.visit){
    choose({...officeSel,follow:btn.dataset.visit==='follow'});
    drawer.querySelector('[data-visit="'+btn.dataset.visit+'"]')?.focus({preventScroll:true});
  }
  if(btn.dataset.step) {
    const ids=Object.keys(ROOMS);
    choose({...officeSel,id:ids[(ids.indexOf(officeSel.id)+Number(btn.dataset.step)+ids.length)%ids.length],follow:cameraView==='follow'});
    drawer.querySelector('[data-step="'+btn.dataset.step+'"]')?.focus({preventScroll:true});
  }
};
rooms.onclick=ev=>{
  const btn=ev.target.closest('button');
  if(btn)choose({type:'agent',id:btn.dataset.room,follow:false});
};
function refreshRooms(){
  const people=officeModel.agents;
  const buttons=Object.keys(ROOMS).map(id=>{
    const a=people.find(m=>m.id===id);
    if(!a)return '';
    return `<button type="button" data-room="${id}" data-status="${a.status}"><span><b>${esc(ROOMS[id].title)}</b><em>${esc(ROOMS[id].name)}</em></span><small>${stateMarkup(a.status)}${a.tasks.length?' · '+a.tasks.length:''}</small></button>`;
  }).join('');
  if(buttons!==rooms._contents){
    const active=document.activeElement?.dataset?.room;
    rooms._contents=buttons;
    rooms.innerHTML=buttons;
    if(active)rooms.querySelector('[data-room="'+active+'"]')?.focus({preventScroll:true});
  }
  const doing=people.filter(a=>a.status==='working').length;
  const waiting=officeModel.waiting.length;
  const blocked=officeModel.tickets.filter(t=>t.status==='blocked').length;
  $('#office-stats').innerHTML=`${icon('register')}<span data-status="working">${icon('working')}${doing} đang làm</span><span data-status="waiting">${icon('waiting')}${waiting} chờ bạn</span>${blocked?`<span data-status="blocked">${icon('blocked')}${blocked} bị kẹt</span>`:''}`;
}
async function pollOffice() {
  clearTimeout(officeTimer);
  if(officeEl.hidden)return;
  const version=++pollVersion;
  try {
    const project=$('#office-project').value;
    const key=officeDemo?'demo':'real|'+project;
    const data=await get('/api/office?'+(officeDemo?'demo=1':project?'project='+encodeURIComponent(project):''));
    if(version!==pollVersion||officeEl.hidden)return;
    officeModel=data;
    office?.update(officeModel,key);
    refreshRooms();
    register.refresh(officeModel,project);
    drawDrawer();
    note.hidden=!officeDemo&&Boolean(office);
    const progress=officeDemo?'Đang mô phỏng · '+data.tickets.filter(t=>t.status==='done').length+'/6 block đã đạt':'';
    note.textContent=office ? progress : progress || 'Chế độ danh sách · Không mở được 3D';
  } catch(e) {
    note.hidden=false;
    note.textContent='Không lấy được tiến độ. '+e.message;
    register.stale();
  }
  if(version===pollVersion&&!officeEl.hidden)officeTimer=setTimeout(pollOffice,officeDemo?1300:2500);
}

async function showOffice() {
  try {
    officeReady ??= import('/office.js').then(({createOffice})=>createOffice($('#office-canvas'),{onSelect:choose,onActivity:showActivity}));
    office=await officeReady;
    office.setActive(!officeEl.hidden);
    officeEl.classList.remove('no-scene');
  } catch(e) {
    console.warn('Không khởi tạo được hoàng cung 3D',e);
    officeEl.classList.add('no-scene');
    officeReady=null;
    $('#office-canvas').replaceChildren();
    openPanel(deptButton,true);
  }
  await pollOffice();
  $('#office-loading').hidden=true;
}

$('#office-demo').onclick=ev=>{
  officeDemo=!officeDemo;
  choose(null);
  const btn=ev.currentTarget;
  btn.setAttribute('aria-pressed',String(officeDemo));
  btn.innerHTML=icon(officeDemo?'stop':'play')+'<span>'+(officeDemo?'Dừng mô phỏng':'Mô phỏng')+'</span>';
  btn.setAttribute('aria-label',officeDemo?'Dừng mô phỏng':'Xem bản mô phỏng');
  btn.title=officeDemo?'Dừng mô phỏng':'Xem hoạt động mẫu của 6 block';
  $('#office-project').disabled=officeDemo;
  pollOffice();
};
$('#office-project').onchange=()=>{choose(null);pollOffice()};
$('.office-tools').addEventListener('click',async ev=>{
  const btn=ev.target.closest('button');
  if(!btn||!office)return;
  const act=btn.dataset.action;
  if(btn.dataset.view){
    officeSel=null;
    drawDrawer();
    changeView(btn.dataset.view);
    return;
  }
  if(act==='plus'||act==='minus')return office.zoomBy(act==='plus'?1.3:1/1.3);
  const on=btn.getAttribute('aria-pressed')!=='true';
  if(act==='moon'){
    office.setNight(on);
    officeEl.dataset.night=String(on);
    $('[data-lake=play]').textContent=on?'Thả đèn trời':'Đá cầu';
    $('[data-lake=boat]').textContent=on?'Thả hoa đăng':'Du hồ';
    btn.innerHTML=icon(on?'sun':'moon');
    btn.title=on?'Chuyển sang ngày':'Chuyển sang đêm';
  } else if(act==='tag'){
    officeEl.classList.toggle('no-tags',!on);
    btn.title=on?'Ẩn biển tên':'Hiện biển tên';
  } else if(act==='full'){
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await officeEl.requestFullscreen();
    }catch{toast('Trình duyệt chưa hỗ trợ toàn màn hình.')}
    return;
  } else return;
  btn.setAttribute('aria-pressed',String(on));
});
const fullscreen=$('[data-action="full"]');
if (!document.fullscreenEnabled)fullscreen.hidden=true;
document.addEventListener('fullscreenchange',()=>{
  const on=Boolean(document.fullscreenElement);
  fullscreen.setAttribute('aria-pressed',String(on));
  fullscreen.innerHTML=icon(on?'small':'full');
  fullscreen.title=on?'Thoát toàn màn hình':'Toàn màn hình';
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape' || document.querySelector('dialog[open]'))return;
  if(!$('#waiting').hidden)openPanel(waitingButton,false);
  else if(!$('#departments').hidden)openPanel(deptButton,false);
  else if(!officeEl.hidden){
    if(cameraView==='lake' && $('[data-lake][aria-pressed=true]'))changeView('lake');
    else if(officeSel)choose(null);
    else if(cameraView!=='home')changeView('home');
  }
});

// ---------- dự án ----------

async function pickFolder(input) {
  const dlg = $('#folder-dialog');
  let current = input.value.trim();
  const show = async (dir) => {
    const err = $('#folder-error');
    try {
      const data = await get(`/api/browse?dir=${encodeURIComponent(dir)}`);
      current = data.dir;
      err.hidden = true;
      $('#folder-path').textContent = data.dir || 'Chọn ổ đĩa';
      const up = data.parent !== null ? `<li><button type="button" data-dir="${esc(data.parent)}">↑ Lên thư mục cha</button></li>` : '';
      $('#folder-list').innerHTML = up + (data.dirs.length ? data.dirs.map((d) => `<li><button type="button" data-dir="${esc(data.dir ? `${data.dir.replace(/\/$/, '')}/${d}` : d)}">${esc(d)}</button></li>`).join('') : '<li class="muted" style="padding:8px 10px">Không có thư mục con.</li>');
    } catch (e) {
      err.textContent = e.message;
      err.hidden = false;
      if (dir) show('');
    }
  };
  $('#folder-list').onclick = (ev) => {
    const b = ev.target.closest('[data-dir]');
    if (b) show(b.dataset.dir);
  };
  $('#folder-cancel').onclick = () => dlg.close();
  $('#folder-choose').onclick = () => {
    if (current) input.value = current;
    dlg.close();
  };
  await show(current);
  dlg.showModal();
}

async function viewProjects() {
  const { projects } = await get('/api/overview');
  view.innerHTML = `
    <h1>Dự án</h1>
    <p class="lede">Mỗi bộ code là một dự án riêng, có thư mục source, tài liệu quy ước và các trang của nó. Agent làm dự án nào chỉ dùng tài liệu của dự án đó.</p>
    <h2>Các dự án đang có</h2>
    ${projects.length ? `<table><thead><tr><th>Tên</th><th>Thư mục source</th><th>Tài liệu quy ước</th><th class="num">Trang</th></tr></thead><tbody>
      ${projects.map((p) => `<tr class="is-link" data-href="#/project/${esc(p.name)}"><td><a href="#/project/${esc(p.name)}"><b>${esc(p.name)}</b></a>${p.basedOn ? `<br><span class="muted">cùng basecode với ${esc(p.basedOn)}</span>` : ''}</td>
        <td class="path">${p.source ? esc(p.source) + (p.sourceExists ? '' : ' <span class="error">(không tìm thấy)</span>') : '<span class="muted">Chưa gắn</span>'}</td>
        <td>${p.hasGuide ? '<span class="pill s-done">Đã khảo sát</span>' : '<span class="pill s-pending">Chưa khảo sát</span>'}</td><td class="num">${p.pages.length}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">Chưa có dự án nào. Thêm dự án đầu tiên ở bên dưới.</p>'}
    <h2>Thêm dự án</h2>
    <form class="form" id="add-project">
      <label>Tên dự án <small>Chữ thường không dấu, số và gạch nối. Ví dụ: cong-ty-a</small><input name="name" required pattern="[a-z0-9][a-z0-9-]*" autocomplete="off"></label>
      <label>Thư mục source <small>Để trống nếu chưa có source và chỉ muốn làm HTML mẫu trước.</small>
        <span class="row"><input name="source" autocomplete="off" placeholder="D:/du-an/cong-ty-a"><button type="button" class="btn" id="browse">Chọn thư mục</button></span></label>
      <label>Cùng basecode với <small>Chọn nếu bộ code này dựng trên cùng basecode với một dự án đã khảo sát. Agent sẽ kiểm chứng lại thay vì khảo sát từ đầu.</small>
        <select name="from"><option value="">Không, đây là bộ code khác</option>${projects.map((p) => `<option>${esc(p.name)}</option>`).join('')}</select></label>
      <label>Ghi chú <small>Không bắt buộc.</small><input name="note" autocomplete="off"></label>
      <p class="error" id="add-error" hidden></p>
      <div class="actions"><button class="btn is-primary">Thêm dự án</button></div>
    </form>`;
  view.querySelectorAll('tr[data-href]').forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.href)));
  $('#browse').onclick = () => pickFolder($('#add-project [name=source]'));
  $('#add-project').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    try {
      await post('/api/project', f);
      toast('Đã thêm dự án');
      location.hash = `#/project/${f.name}`;
    } catch (e) {
      $('#add-error').textContent = e.message;
      $('#add-error').hidden = false;
    }
  };
}

async function viewProject(name) {
  const { projects } = await get('/api/overview');
  const p = projects.find((x) => x.name === name);
  if (!p) return (view.innerHTML = `<p class="crumb"><a href="#/projects">Dự án</a></p><h1>Không có dự án "${esc(name)}"</h1>`);
  const next = !p.source
    ? '<p><b>Bước tiếp theo:</b> gắn thư mục source cho dự án. Khi chưa có source, bạn vẫn tạo trang và làm được phần HTML mẫu.</p>'
    : !p.hasGuide
      ? `<p>Giao cho điều phối khảo sát bộ code và viết tài liệu quy ước.</p>${cmd(`/khao-sat-basecode ${p.name}`)}`
      : '<p>Bộ code đã được khảo sát. Thêm trang bên dưới, hoặc mở một trang đang làm.</p>';
  view.innerHTML = `
    <p class="crumb"><a href="#/projects">Dự án</a></p>
    <h1>${esc(p.name)}</h1>
    ${p.note ? `<p class="lede">${esc(p.note)}</p>` : ''}
    <dl class="facts">
      <dt>Thư mục source</dt><dd><span class="path">${p.source ? esc(p.source) : 'Chưa gắn'}</span> <button type="button" class="btn is-small" id="change-source">${p.source ? 'Đổi' : 'Gắn thư mục'}</button></dd>
      <dt>Tài liệu quy ước</dt><dd>${p.hasGuide ? `<span class="pill s-done">Đã khảo sát</span> <button type="button" class="btn is-small" id="show-guide">Đọc tài liệu</button>` : '<span class="pill s-pending">Chưa khảo sát</span>'}</dd>
      ${p.basedOn ? `<dt>Cùng basecode với</dt><dd><a href="#/project/${esc(p.basedOn)}">${esc(p.basedOn)}</a></dd>` : ''}
    </dl>
    <form class="form" id="source-form" hidden style="margin-top:14px">
      <label>Thư mục source<span class="row"><input name="source" value="${esc(p.source || '')}" autocomplete="off"><button type="button" class="btn" id="browse">Chọn thư mục</button></span></label>
      <p class="error" id="source-error" hidden></p>
      <div class="actions"><button class="btn is-primary">Lưu thư mục</button></div>
    </form>
    <div class="next">${next}</div>
    <pre class="doc" id="guide" hidden></pre>
    <h2>Các trang</h2>
    ${p.pages.length ? `<table><thead><tr><th>Trang</th><th class="num">Block</th><th class="num">HTML đạt</th><th class="num">Test đạt</th><th>Chờ bạn</th></tr></thead><tbody>
      ${p.pages.map((g) => `<tr class="is-link" data-href="#/page/${esc(p.name)}/${esc(g.name)}"><td><a href="#/page/${esc(p.name)}/${esc(g.name)}"><b>${esc(g.name)}</b></a></td><td class="num">${g.blocks}</td><td class="num">${g.htmlDone}/${g.blocks}</td><td class="num">${g.testDone}/${g.blocks}</td><td>${g.waiting ? `<span class="pill s-escalated">${g.waiting} việc</span>` : '<span class="muted">Không</span>'}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">Dự án chưa có trang nào.</p>'}
    <h2>Thêm trang</h2>
    <form class="form" id="add-page">
      <label>Tên trang <small>Chữ thường không dấu, số và gạch nối. Ví dụ: trang-chu</small><input name="page" required pattern="[a-z0-9][a-z0-9-]*" autocomplete="off"></label>
      <label>Link Figma <small>Link tới đúng frame của trang: chuột phải vào frame trong Figma, chọn Copy link to selection.</small><input name="figma" required type="url" autocomplete="off" placeholder="https://www.figma.com/design/…?node-id=…"></label>
      <p class="error" id="page-error" hidden></p>
      <div class="actions"><button class="btn is-primary">Thêm trang</button></div>
    </form>`;
  view.querySelectorAll('tr[data-href]').forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.href)));
  $('#change-source').onclick = () => ($('#source-form').hidden = !$('#source-form').hidden);
  $('#browse').onclick = () => pickFolder($('#source-form [name=source]'));
  $('#source-form').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const r = await post('/api/project/source', { name, source: new FormData(ev.target).get('source') });
      toast(r.note || 'Đã lưu thư mục source');
      viewProject(name);
    } catch (e) {
      $('#source-error').textContent = e.message;
      $('#source-error').hidden = false;
    }
  };
  if ($('#show-guide')) {
    $('#show-guide').onclick = async () => {
      const el = $('#guide');
      if (el.hidden) el.textContent = await text(`${name}/guide.md`);
      el.hidden = !el.hidden;
    };
  }
  $('#add-page').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    try {
      await post('/api/page', { project: name, ...f });
      toast('Đã thêm trang');
      location.hash = `#/page/${name}/${f.page}`;
    } catch (e) {
      $('#page-error').textContent = e.message;
      $('#page-error').hidden = false;
    }
  };
}

// ---------- trang ----------

let routeVersion = 0;
let pageTimer = 0;
const pageUi = { block: null, source: 'review', viewport: null, report: null };

function compareHtml(d) {
  const b = d.blocks.find((x) => x.id === pageUi.block);
  if (!b) return '';
  const check = b[pageUi.source];
  const vps = check?.viewports.filter((v) => v.images.actual) || [];
  const vp = vps.find((v) => v.name === pageUi.viewport) || vps[0];
  const reports = pageUi.source === 'review' ? b.reviewReports : b.testReports;
  const tab = (key, label) => `<button type="button" data-source="${key}" aria-selected="${pageUi.source === key}">${label}</button>`;
  const shot = (label, src) => `<figure><figcaption>${label}</figcaption>${src ? `<a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}?t=${encodeURIComponent(check.time)}" alt="${label}" loading="lazy"></a>` : '<p class="muted">Chưa có ảnh.</p>'}</figure>`;
  return `<section class="compare">
    <div class="compare-head">
      <h3>${esc(b.id)} — ${esc(b.name)}</h3>
      <div class="tabs" role="tablist">${tab('review', 'HTML mẫu so với Figma')}${tab('test', 'Site so với Figma')}</div>
      ${vps.length > 1 ? `<div class="tabs">${vps.map((v) => `<button type="button" data-viewport="${esc(v.name)}" aria-selected="${v.name === vp.name}">${esc(v.name)}</button>`).join('')}</div>` : ''}
    </div>
    ${vp ? `<p style="margin-bottom:10px"><span class="pill s-${vp.status === 'pass' ? 'pass' : 'fail'}">${vp.status === 'pass' ? 'Máy đo: đạt' : 'Máy đo: chưa đạt'}</span>
        &nbsp; Lệch <b>${vp.mismatchPct ?? '?'}%</b> (ngưỡng ${check.threshold}%) · Figma ${esc(vp.refSize || '?')} · Thực tế ${esc(vp.actualSize || '?')}
        ${vp.failedRequests.length ? ` · <span class="error">${vp.failedRequests.length} file không tải được</span>` : ''}${vp.fontsNotLoaded.length ? ` · <span class="error">Thiếu font: ${esc(vp.fontsNotLoaded.join(', '))}</span>` : ''}${vp.consoleErrors ? ` · ${vp.consoleErrors} lỗi console` : ''}</p>
      <div class="shots">${shot('Figma', vp.images.ref)}${shot(pageUi.source === 'review' ? 'HTML mẫu' : 'Site', vp.images.actual)}${shot('Điểm lệch (tô đỏ)', vp.images.diff)}</div>`
      : `<p class="muted">${pageUi.source === 'review' ? 'Block này chưa được so với Figma.' : 'Block này chưa được test trên site.'}</p>`}
    ${reports.length ? `<p style="margin-top:14px">Báo cáo: ${reports.map((r) => `<button type="button" class="btn is-small" data-report="${esc(r)}">Vòng ${esc(/round-(\d+)\.md$/.exec(r)?.[1] ?? '?')}</button>`).join(' ')}
      ${b.spec ? `<button type="button" class="btn is-small" data-report="${esc(b.spec)}">Bản phân tích</button>` : ''}</p>` : b.spec ? `<p style="margin-top:14px"><button type="button" class="btn is-small" data-report="${esc(b.spec)}">Bản phân tích</button></p>` : ''}
    <pre class="doc" id="report" hidden></pre>
  </section>`;
}

async function viewPage(project, page) {
  const version = routeVersion;
  const url = `/api/page?project=${encodeURIComponent(project)}&page=${encodeURIComponent(page)}`;
  const reading = () => $('#report:not([hidden]), #plan:not([hidden]), details[open]', view);
  function schedule() {
    if (version === routeVersion) pageTimer = setTimeout(refresh, 5000);
  }
  async function refresh() {
    if (version !== routeVersion) return;
    try {
      if (reading()) return;
      const next = await get(url);
      // Người dùng có thể mở tài liệu hoặc chuyển trang khi đang chờ máy chủ.
      if (version === routeVersion && !reading()) renderPage(project, page, next, true);
    } catch {
      /* Giữ tiến độ cũ và thử lại ở lượt sau. */
    } finally {
      schedule();
    }
  }
  const d = await get(url);
  if (version !== routeVersion) return;
  renderPage(project, page, d, false);
  schedule();
}

function renderPage(project, page, d, keep) {
  if (!keep) Object.assign(pageUi, { block: null, source: 'review', viewport: null, report: null });
  const scroll = scrollY;
  const pct = (c) => (c ? c.viewports.filter((v) => v.mismatchPct !== null).map((v) => `${esc(v.name)} ${v.mismatchPct}%`).join('<br>') || '—' : '—');
  const started = d.blocks.length > 0;
  view.innerHTML = `
    <p class="crumb"><a href="#/projects">Dự án</a> / <a href="#/project/${esc(project)}">${esc(project)}</a></p>
    <h1>${esc(page)}</h1>
    <p class="lede">${d.figma ? `<a href="${esc(d.figma)}" target="_blank" rel="noopener">Mở design trên Figma</a>` : ''}${d.links.mock ? ` · <a href="${esc(d.links.mock)}" target="_blank" rel="noopener">Mở HTML mẫu</a>` : ''}${d.siteUrl ? ` · <a href="${esc(d.siteUrl)}" target="_blank" rel="noopener">Mở trang trên site</a>` : ''}
      · Ngưỡng lệch ${d.threshold}%${d.thresholdOwn ? ' (riêng của trang này)' : ''}</p>
    ${d.waiting.length ? `<div class="next"><p><b>Đang chờ bạn:</b></p>${d.waiting.map((w) => `<p>${esc(w.text)}</p>`).join('')}<p class="muted">Trả lời trong phiên đã giao việc.</p><button type="button" class="btn" data-assign data-tasks>Xem việc đã giao</button></div>` : ''}
    ${!started ? `<div class="next"><p>Giao cho điều phối bắt đầu làm trang này.</p>${cmd(`/lam-trang ${project} ${page}`)}</div>` : ''}
    <ol class="stages">${STAGES.map(([k, label]) => `<li>${esc(label)} ${pill(d.stages[k] || 'pending')}</li>`).join('')}</ol>
    ${d.questions ? `<h2>Câu hỏi của agent phân tích</h2><pre class="doc">${esc(d.questions)}</pre>` : ''}
    <h2>Các block</h2>
    ${started ? `<table><thead><tr><th>Block</th><th>HTML mẫu</th><th>Dữ liệu</th><th>Code</th><th>Test</th><th class="num">Lệch ở HTML</th><th class="num">Lệch ở site</th></tr></thead><tbody>
      ${d.blocks.map((b) => `<tr class="is-link" data-block="${esc(b.id)}" aria-selected="${pageUi.block === b.id}" tabindex="0"><td><b>${esc(b.id)}</b><br><span class="muted">${esc(b.name)}</span></td>
        ${['html', 'data', 'code', 'test'].map((t) => `<td>${pill(b.tracks[t].status, b.tracks[t].round)}</td>`).join('')}
        <td class="num">${pct(b.review)}</td><td class="num">${pct(b.test)}</td></tr>`).join('')}
      </tbody></table><p class="muted" style="margin-top:8px">Bấm một block để xem ảnh so sánh và báo cáo.</p>` : '<p class="muted">Chưa có block nào. Danh sách block xuất hiện sau khi agent phân tích design xong.</p>'}
    <div id="compare">${compareHtml(d)}</div>
    ${d.links.plan ? `<h2>Kế hoạch nhập dữ liệu</h2><p><button type="button" class="btn is-small" data-doc="${esc(d.links.plan)}">Đọc kế hoạch</button></p><pre class="doc" id="plan" hidden></pre>` : ''}
    <details><summary>Nhật ký thay đổi trạng thái</summary><pre class="doc">${esc(d.log.join('\n')) || 'Chưa có.'}</pre></details>`;

  const redraw = () => {
    $('#compare').innerHTML = compareHtml(d);
    bindCompare();
    view.querySelectorAll('tr[data-block]').forEach((tr) => tr.setAttribute('aria-selected', tr.dataset.block === pageUi.block));
  };
  const showReport = async (p) => {
    pageUi.report = p;
    const el = $('#report');
    if (!el) return;
    const content = await text(p);
    if (pageUi.report !== p) return;
    el.textContent = content;
    el.hidden = false;
  };
  function bindCompare() {
    const box = $('#compare');
    box.querySelectorAll('[data-source]').forEach((b) => (b.onclick = () => ((pageUi.source = b.dataset.source), (pageUi.report = null), redraw())));
    box.querySelectorAll('[data-viewport]').forEach((b) => (b.onclick = () => ((pageUi.viewport = b.dataset.viewport), redraw())));
    box.querySelectorAll('[data-report]').forEach((b) => (b.onclick = () => {
      if (pageUi.report === b.dataset.report) {
        pageUi.report = null;
        $('#report').hidden = true;
      } else showReport(b.dataset.report);
    }));
    if (pageUi.report) showReport(pageUi.report);
  }
  view.querySelectorAll('tr[data-block]').forEach((tr) => {
    const open = () => {
      pageUi.report = null;
      pageUi.block = pageUi.block === tr.dataset.block ? null : tr.dataset.block;
      pageUi.report = null;
      redraw();
      if (pageUi.block) $('#compare').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    tr.onclick = open;
    tr.onkeydown = (ev) => ev.key === 'Enter' && open();
  });
  const planButton = $('[data-doc]', view);
  if (planButton) {
    const plan = $('#plan', view);
    let planVersion = 0;
    planButton.onclick = async () => {
      const version = ++planVersion;
      plan.hidden = !plan.hidden;
      if (plan.hidden) return;
      plan.textContent = 'Đang tải kế hoạch…';
      const content = await text(planButton.dataset.doc).catch(() => 'Không tải được kế hoạch. Đóng và mở lại để thử lại.');
      if (version === planVersion && plan.isConnected) plan.textContent = content;
    };
  }
  bindCompare();
  if (keep) {
    wrapTables();
    scrollTo(0, scroll);
  }
}

// ---------- cấu hình ----------

function modelOptions(choices, selected, saved = selected) {
  // Model đã lưu hoặc vừa chọn có thể không có trong danh sách mới tải.
  if (!choices.has(saved)) choices.set(saved, saved);
  if (!choices.has(selected)) choices.set(selected, selected);
  return [...choices].map(([id, label]) => `<option value="${esc(id)}"${id === selected ? ' selected' : ''}>${esc(label)}</option>`).join('');
}

function modelRow(a, d) {
  const chief = a.id === 'orchestrator';
  const claude = new Map(d.modelChoices.map(id => [id, MODEL_LABEL[id] || id]));
  return `<tr id="model-${esc(a.id)}">
    <th scope="row">
      <div class="model-name"><b>${esc(a.label)}</b><span>${esc(ROOMS[a.id]?.title)}</span></div>
      <small><code>${esc(a.id)}</code> · ${esc(a.role)}</small>
    </th>
    <td><label><span>Codex</span>
      <select name="codexModel:${esc(a.id)}" aria-label="Model Codex cho ${esc(a.label)}"></select>
    </label></td>
    <td><label><span>Mức suy luận</span>
      <select name="codexEffort:${esc(a.id)}" aria-label="Mức suy luận Codex cho ${esc(a.label)}"></select>
    </label></td>
    <td>${chief ? '<span class="muted">Chọn trong Claude Code</span>' : `<label><span>Claude Code</span>
      <select name="model:${esc(a.id)}" aria-label="Model Claude Code cho ${esc(a.label)}">
        ${modelOptions(claude, d.models[a.id] || 'inherit')}
      </select>
    </label>`}</td>
  </tr>`;
}

function fillCodexChoices(form, data, models = []) {
  const catalog = new Map(models.map(model => [model.id, model]));
  for (const { id } of data.agents) {
    const select = form.elements.namedItem('codexModel:' + id);
    const effort = form.elements.namedItem('codexEffort:' + id);
    const saved = data.codexModels?.[id] || 'inherit';
    const choices = new Map([['inherit', id === 'orchestrator' ? 'Mặc định Codex' : 'Theo phiên chính']]);
    for (const model of models) choices.set(model.id, model.label || model.id);
    // Chỉ cập nhật các option để giữ focus và mọi thay đổi trong lúc chờ API.
    select.innerHTML = modelOptions(choices, select.value || saved, saved);

    function updateEffort(changed) {
      const inherited = select.value === 'inherit';
      const model = catalog.get(select.value);
      const levels = model?.efforts || [];
      const options = new Map([['inherit', inherited ? 'Chọn model trước' : 'Theo Codex']]);
      for (const level of levels) options.set(level, EFFORT_LABEL[level] || level);
      let value = effort.value || data.codexEfforts?.[id] || 'inherit';
      // Khi chờ danh sách hoặc mất kết nối, giữ mức của model đã lưu.
      if (inherited || ((changed || Array.isArray(model?.efforts)) && !options.has(value))) value = 'inherit';
      effort.innerHTML = modelOptions(options, value);
      effort.disabled = inherited || !levels.length;
    }
    updateEffort(false);
    select.onchange = () => updateEffort(true);
  }
}

async function loadCodexModels(form, data, refresh = false) {
  const status = $('#codex-status', form);
  const retry = $('#codex-retry', form);
  retry.hidden = true;
  status.textContent = 'Đang tải danh sách model Codex…';
  try {
    const { models, warning } = await get('/api/codex-models' + (refresh ? '?refresh=1' : ''));
    if (!form.isConnected) return;
    if (!models?.length) {
      status.textContent = warning || 'Không tìm thấy model Codex.';
      retry.hidden = false;
      return;
    }
    fillCodexChoices(form, data, models);
    status.textContent = warning || '';
    retry.hidden = !warning;
  } catch (e) {
    status.textContent = 'Không tải được danh sách model Codex. ' + e.message;
    retry.hidden = false;
  }
}

async function viewConfig() {
  const version = routeVersion;
  const d = await get('/api/config');
  if (version !== routeVersion) return;
  view.innerHTML = `
    <h1>Cấu hình</h1>
    <p class="lede">Áp dụng cho mọi dự án.</p>
    <form class="form" id="config">
      <div class="config-limits">
        <label>Ngưỡng lệch cho phép (%) <small>Tỉ lệ điểm ảnh khác với Figma tối đa để một block được tính là khớp. Mặc định ${esc(d.defaults.threshold)}.</small><input name="threshold" type="number" min="0" max="20" step="0.1" value="${esc(d.config.threshold)}" required></label>
        <label>Số vòng sửa tối đa cho một block <small>Hết số vòng này mà chưa đạt thì agent dừng lại hỏi bạn. Mặc định ${esc(d.defaults.maxRounds)}.</small><input name="maxRounds" type="number" min="1" max="10" step="1" value="${esc(d.config.maxRounds)}" required></label>
        <label>Số block HTML làm cùng lúc <small>Nhiều hơn thì nhanh hơn nhưng tốn nhiều lượt dùng hơn trong cùng thời gian. Mặc định ${esc(d.defaults.parallelBlocks)}.</small><input name="parallelBlocks" type="number" min="1" max="8" step="1" value="${esc(d.config.parallelBlocks)}" required></label>
      </div>
      <div class="config-models">
        <h2 id="model-heading">${icon('register')} Model cho từng agent</h2>
        <p>Codex và Claude Code có cấu hình riêng. Chọn “Theo phiên chính” hoặc “Theo phiên chat” để dùng model của phiên tương ứng.</p>
        <p>Chọn model Codex cụ thể để chỉnh mức suy luận (effort). Mức cao hơn có thể tốn thêm thời gian và token.</p>
        <table aria-labelledby="model-heading">
          <thead><tr><th scope="col">Agent</th><th scope="col">Codex</th><th scope="col">Mức suy luận</th><th scope="col">Claude Code</th></tr></thead>
          <tbody>${d.agents.map(a => modelRow(a, d)).join('')}</tbody>
        </table>
      </div>
      <div class="config-save">
        <div>
          <p class="error" id="config-error" role="alert" hidden></p>
          <span id="codex-status" role="status"></span>
          <button type="button" id="codex-retry" hidden>Thử lại</button>
          <p>Áp dụng từ phiên mới.</p>
        </div>
        <button class="edict" type="submit">Lưu cấu hình</button>
      </div>
    </form>`;
  const form = $('#config');
  const save = $('button[type="submit"]', form);
  const error = $('#config-error', form);
  fillCodexChoices(form, d);
  $('#codex-retry', form).onclick = () => loadCodexModels(form, d, true);
  loadCodexModels(form, d);
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const models = {};
    const codexModels = {};
    const codexEfforts = {};
    for (const { id } of d.agents) {
      codexModels[id] = f.get('codexModel:' + id);
      // FormData bỏ qua ô bị khóa khi chưa tải được danh sách mức suy luận.
      codexEfforts[id] = form.elements.namedItem('codexEffort:' + id).value;
      if (id !== 'orchestrator') models[id] = f.get('model:' + id);
    }
    save.disabled = true;
    error.hidden = true;
    try {
      await post('/api/config', { threshold: f.get('threshold'), maxRounds: f.get('maxRounds'), parallelBlocks: f.get('parallelBlocks'), models, codexModels, codexEfforts });
      d.codexModels = codexModels;
      d.codexEfforts = codexEfforts;
      toast('Đã lưu cấu hình');
    } catch (e) {
      error.textContent = e.message;
      error.hidden = false;
    } finally {
      save.disabled = false;
    }
  };
}

// ---------- điều hướng ----------

function wrapTables() {
  for(const table of view.querySelectorAll(':scope > table')) {
    const wrap=document.createElement('div');
    wrap.className='table-scroll';
    table.replaceWith(wrap);
    wrap.append(table);
  }
}
async function route() {
  const version = ++routeVersion;
  clearTimeout(pageTimer);
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const screen = parts[0] || 'office';
  const nav = screen === 'project' || screen === 'page' ? 'projects' : screen;
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const isOffice = screen === 'office';
  if(!isOffice)stopMusic();
  clearTimeout(officeTimer);
  pollVersion++;
  openPanel(waitingButton,false);
  openPanel(deptButton,false);
  $('#project-picker').hidden=$('#office-demo').hidden=!isOffice;
  const sameConfig = screen === 'config' && document.body.dataset.screen === 'config' && $('#config');
  document.body.dataset.screen=nav;
  if (!isOffice && document.fullscreenElement === officeEl) document.exitFullscreen().catch(()=>{});
  if(!isOffice)$('#register').close();
  officeEl.hidden = !isOffice;
  view.hidden = isOffice;
  office?.setActive(isOffice);
  try {
    if (isOffice) {
      const { projects } = await get('/api/overview');
      const sel = $('#office-project');
      const cur = sel.value;
      $('#office-create').hidden=projects.length>0;
      sel.innerHTML = '<option value="">'+allProjectsLabel()+'</option>' + projects.map((p) => `<option ${p.name === cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
      await showOffice();
      if(version===routeVersion && parts[1]==='dispatch'){
        history.replaceState(history.state,'','#/office');
        desk.assign();
      }
      if(version===routeVersion && office && parts[1]==='lake'){
        const id=['song','play','boat'].includes(parts[2])?parts[2]:null;
        officeSel=null;
        drawDrawer();
        changeView('lake',id);
      } else if(version===routeVersion && cameraView==='lake')changeView('home');
    } else if (screen === 'projects') await viewProjects();
    else if (screen === 'project') await viewProject(parts[1]);
    else if (screen === 'page') await viewPage(parts[1], parts[2]);
    else if (screen === 'config') {
      if (!sameConfig) await viewConfig();
    }
    else location.hash = '#/office';
    if (version !== routeVersion) return;
    const modelSelect = screen === 'config' && parts[1] && $('#config').elements.namedItem('codexModel:' + parts[1]);
    if (modelSelect) {
      modelSelect.closest('tr').scrollIntoView({ block: 'center' });
      modelSelect.focus({ preventScroll: true });
    } else if (!isOffice) scrollTo(0, 0);
  } catch (e) {
    if (version !== routeVersion) return;
    if(isOffice){$('#office-loading').hidden=true;note.hidden=false;note.textContent='Không kết nối được máy chủ giao diện. '+e.message;return}
    view.innerHTML = `<h1>Không tải được màn hình này</h1><p class="error">${esc(e.message)}</p><p class="muted">Kiểm tra máy chủ giao diện còn chạy không (node ui/server.mjs).</p>`;
  }
  wrapTables();
  refreshWaiting();
}

addEventListener('hashchange', route);
setInterval(refreshWaiting, 6000);
route();
