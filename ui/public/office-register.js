import { ROOMS } from '/office-layout.js';

const filters = { all:'Tất cả', working:'Đang làm', waiting:'Chờ bạn', idle:'Rảnh' };
const notes = { working:'Chưa có agent nào đang làm việc.', waiting:'Không có agent nào chờ bạn duyệt.', idle:'Tất cả agent đều đang bận.' };
const capitalize = s => s.slice(0,1).toUpperCase() + s.slice(1);
const clock = new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',second:'2-digit'});

// Cùng một ký hiệu cho mục lọc, danh sách các cung và thông tin chi tiết.
export function stateMarkup(status) {
  const key = Object.hasOwn(filters, status) ? status : 'idle';
  return `<svg aria-hidden="true"><use href="#i-${key==='all'?'register':key}"/></svg>${filters[key]}`;
}

// Mỗi hàng giữ nguyên nút và chân dung khi dữ liệu đổi để không mất focus, vị trí cuộn.
export function createRegister(dialog, {getOffice, visit}) {
  const list = dialog.querySelector('#register-list');
  const empty = dialog.querySelector('#register-empty');
  const scope = dialog.querySelector('#register-scope');
  const time = dialog.querySelector('#register-time');
  const toolbar = dialog.querySelector('.register-filters');
  const rows = new Map();
  let filter = 'all';
  let offline = false;

  for (const key of Object.keys(filters)) {
    const control = document.createElement('button');
    control.type = 'button';
    control.innerHTML = stateMarkup(key);
    control.dataset.filter = key;
    control.append(document.createElement('b'));
    control.onclick = () => { filter=key; list.scrollTop=0; applyFilter(); };
    toolbar.append(control);
  }
  function applyFilter() {
    let matches = 0;
    for (const row of rows.values()) {
      row.hidden = filter!=='all' && filter!==row.dataset.status;
      if (!row.hidden) matches++;
    }
    for (const button of toolbar.children) {
      const key = button.dataset.filter;
      button.setAttribute('aria-pressed',String(key===filter));
      button.lastChild.textContent = key==='all' ? rows.size : [...rows.values()].filter(row=>row.dataset.status===key).length;
    }
    empty.hidden = !!matches;
    empty.textContent = notes[filter] || 'Chưa có dữ liệu.';
  }
  function createRow(id) {
    const row = document.createElement('button');
    const room = ROOMS[id];
    row.type = 'button';
    row.dataset.person = id;
    row.style.setProperty('--robe','#'+room.tint.toString(16).padStart(6,'0'));
    row.innerHTML = '<span class="portrait"></span><span class="roll-name"><b></b><small></small></span><span class="roll-state"></span><span class="roll-info"></span><span class="roll-task"></span>';
    row.querySelector('b').textContent = room.title;
    row.querySelector('small').textContent = room.name;
    const portrait = getOffice()?.portrait(id);
    if (portrait) row.firstChild.append(portrait);
    else row.firstChild.textContent = room.title[0];
    row.onclick = () => { dialog.close(); visit(id); };
    rows.set(id,row);
    list.append(row);
    return row;
  }
  function activity(id, action) {
    if (!dialog.open) return;
    const row = rows.get(id);
    if (!row) return;
    const motion = action && capitalize(action);
    const info = row.querySelector('.roll-info');
    const text = [motion || row.dataset.rest, row.dataset.live].filter(Boolean).join(' · ');
    if (text !== info.textContent) info.textContent = text;
  }
  function stale() {
    offline = true;
    time.textContent = 'Mất kết nối · Đang hiện dữ liệu gần nhất';
    time.classList.add('stale');
  }
  function refresh(model, project) {
    offline = false;
    if (!dialog.open) return;
    scope.textContent = model.demo ? 'Mô phỏng · Trang chủ' : project || 'Tất cả dự án';
    for (const id of Object.keys(ROOMS)) {
      const a = model.agents.find(person=>person.id===id);
      if (!a) { rows.get(id)?.remove(); rows.delete(id); continue; }
      const row = rows.get(id) || createRow(id);
      if (row.dataset.status !== a.status) {
        row.dataset.status = a.status;
        row.querySelector('.roll-state').innerHTML = stateMarkup(a.status);
      }
      const resting = a.status==='idle' ? 'Nghỉ trong cung' : '';
      row.dataset.rest = a.tasks.length ? '' : a.status==='working' ? (id==='orchestrator'?'Điều phối công việc':a.role) : resting;
      row.dataset.live = a.running ? a.running+' phiên '+a.via.map(v=>v==='codex'?'Codex':'Claude Code').join(', ') : '';
      activity(id,getOffice()?.activity(id));
      const work = row.querySelector('.roll-task');
      const details = a.tasks.map(task=>task.text);
      const summary = details.length ? details[0]+(details.length>1?' · +'+(details.length-1)+' việc':'') : '';
      if (work.textContent!==summary) work.textContent = summary;
      row.title = details.join('\n') || a.role;
    }
    time.classList.remove('stale');
    time.textContent = 'Cập nhật lúc '+clock.format(new Date(model.updated));
    applyFilter();
  }
  dialog.querySelector('#register-close').onclick = () => dialog.close();
  dialog.addEventListener('click',ev=>{
    if (ev.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (ev.clientX<r.left || ev.clientX>r.right || ev.clientY<r.top || ev.clientY>r.bottom) dialog.close();
  });
  function open(model, project, resume=false) {
    if (!resume) filter = 'all';
    const scroll = resume ? list.scrollTop : 0;
    dialog.showModal();
    const wasOffline = offline;
    refresh(model,project);
    if (wasOffline) stale();
    list.scrollTop=scroll;
  }
  return {open, refresh, activity, stale};
}
