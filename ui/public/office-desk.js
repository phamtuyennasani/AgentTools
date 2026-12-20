import { ROOMS } from './office-layout.js';

const labels={running:'Đang làm',done:'Đã trả lời',error:'Gặp lỗi',cancelled:'Đã dừng'};
const date=new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const stamp=t=>Number.isFinite(Date.parse(t))?date.format(new Date(t)):'';
const title='Giao việc cho điều phối';

// Chỉ định dạng chữ đậm và mã nội tuyến. Giữ nguyên từng dòng trong khối mã.
function formatAnswer(text){
  const fragment=document.createDocumentFragment();
  let fence='';
  for(const line of text.split(/(?<=\n)/)){
    const marker=/^\s*(`{3,}|~{3,})(.*)/.exec(line);
    if(fence || marker){
      fragment.append(line);
      if(!fence)fence=marker[1];
      else if(marker && marker[1].startsWith(fence) && !marker[2].trim())fence='';
      continue;
    }
    let from=0;
    for(const match of line.matchAll(/`([^`\r\n]+)`|\*\*([^*\r\n]+)\*\*/g)){
      const el=document.createElement(match[1]?'code':'strong');
      el.textContent=match[1] ?? match[2];
      fragment.append(line.slice(from,match.index),el);
      from=match.index+match[0].length;
    }
    fragment.append(line.slice(from));
  }
  return fragment;
}

// Dùng một cửa sổ riêng với ngăn thông tin cung. Các lượt đọc tiến độ 3D
// không tạo lại trường nhập hoặc làm mất bản nháp.
export function createDesk({get,post,esc,icon,portrait,project,demo,changed}) {
  const dialog=document.createElement('dialog');
  dialog.id='palace-desk';
  dialog.className='register ledger';
  dialog.setAttribute('aria-labelledby','ledger-title');
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s);
  let version=0,timer=0,editing,busy=false;
  const dirty=()=>editing && editing.field.value!==editing.initial;
  function allowClose(){
    if(busy)return false;
    return !dirty() || confirm('Bỏ phần prompt chưa lưu?');
  }
  function close(){
    if(!allowClose())return;
    clearTimeout(timer);
    version++;
    editing=null;
    dialog.close();
  }
  dialog.oncancel=e=>{e.preventDefault();close();};
  window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=true;}});
  function begin(id,heading,kicker,tabs) {
    if(dialog.open && !allowClose())return;
    clearTimeout(timer);
    const key=++version;
    editing=null;
    const host=document.fullscreenElement || document.body;
    if(dialog.parentElement!==host)host.append(dialog);
    dialog.innerHTML=`<header><span class="portrait">${icon('hall')}</span>
      <div><div class="register-kicker">${esc(kicker)}</div><h2 id="ledger-title">${esc(heading)}</h2></div>
      <button type="button" class="icon-button" aria-label="Đóng" data-exit>${icon('close')}</button></header>
      <nav class="ledger-tabs" aria-label="Nội dung">${Object.entries(tabs).map(([key,name])=>
        `<button type="button" data-pane="${key}">${name}</button>`).join('')}</nav>
      <div class="ledger-body"><p role="status">Đang mở sổ…</p></div>`;
    const canvas=portrait(id);
    if(canvas?.width){
      // Giữ nguyên chân dung đang dùng trong sổ trực.
      const copy=document.createElement('canvas');
      copy.width=canvas.width;copy.height=canvas.height;
      copy.getContext('2d').drawImage(canvas,0,0);
      find('.portrait').replaceChildren(copy);
    }
    find('[data-exit]').onclick=close;
    if(!dialog.open)dialog.showModal();
    const body=find('.ledger-body');
    const valid=()=>dialog.open && key===version;
    function select(pane){
      for(const b of dialog.querySelectorAll('[data-pane]'))b.setAttribute('aria-pressed',String(b.dataset.pane===pane));
      for(const p of body.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==pane;
      body.scrollTop=0;
    }
    return {body,valid,select};
  }

  async function profile(id,pane='profile') {
    const room=ROOMS[id];
    const ui=begin(id,room.title,room.name+' · '+id,{profile:'Hồ sơ',history:'Lịch sử',prompt:'Prompt'});
    if(!ui)return;
    const {body,valid,select}=ui;
    select(pane);
    try{
      const data=await get('/api/agent?id='+encodeURIComponent(id));
      if(!valid())return;
      const section=(name,items)=>`<section><h3>${name}</h3><ul class="duties">${items.map(s=>'<li>'+esc(s)+'</li>').join('')}</ul></section>`;
      body.innerHTML=`
        <div data-panel="profile">
          <h3>${esc(data.label)}</h3><p class="ledger-role">${esc(data.description || data.role)}</p>
          <div class="agent-model"><span>Model Codex · <b>${data.codexModel && data.codexModel!=='inherit' ? esc(data.codexModel) : id==='orchestrator'?'Mặc định Codex':'Theo phiên chính'}</b>
            ${data.codexEffort && data.codexEffort!=='inherit' ? ' · Effort <b>'+esc(data.codexEffort)+'</b>' : ''}</span>
            <button type="button" class="desk-text" data-edit-model>Chọn model</button></div>
          <div class="charge">${section('Kỹ năng',data.skills)}${section('Quyền hạn',data.permissions)}</div>
          <p class="desk-hint">Kỹ năng và quyền hạn mô tả vai trò trong quy trình. Quyền truy cập thực tế còn phụ thuộc vào phiên chạy.</p>
          ${id==='orchestrator'?'<button class="edict" data-assign>'+icon('edict')+title+'</button>':''}
        </div>
        <div data-panel="history">
          <h3>Lịch sử làm việc</h3>
          <p class="desk-hint">Các mốc đã ghi nhận trên máy này, không gồm mô phỏng.</p>
          <ol class="desk-log">${data.history.map(h=>`<li><time>${stamp(h.time)}</time>
            <div><strong>${esc(h.label)}</strong><p>${esc(h.detail)}</p>
            ${h.taskId?'<button class="desk-text" data-record="'+esc(h.taskId)+'">Xem trao đổi</button>':''}</div></li>`).join('') ||
              '<li class="log-empty">Chưa ghi nhận hoạt động của agent này.</li>'}</ol>
        </div>
        <div data-panel="prompt">
          <div class="prompt-meta"><label for="agent-prompt">Prompt gốc</label><code>${esc(data.source)}</code></div>
          <p class="desk-hint">Áp dụng cho các phiên mới của mọi dự án. ${id==='orchestrator'?'Tệp này chứa cả quy tắc điều phối chung.':'Khi lưu, bản dành cho Codex cũng được cập nhật.'}</p>
          <textarea class="ledger-input" id="agent-prompt" spellcheck="false"></textarea>
          <div class="desk-result" role="status"></div>
          <div class="desk-controls"><button type="button" data-restore class="desk-text">Khôi phục bản trước</button>
            <button type="button" data-reload class="desk-text">Đọc lại</button>
            <button type="button" class="edict" data-save>${icon('working')} Lưu prompt</button></div>
        </div>`;
      const field=find('#agent-prompt'),save=find('[data-save]'),restore=find('[data-restore]'),note=find('.desk-result');
      find('[data-edit-model]').onclick=()=>{
        close();
        if(!dialog.open)location.hash='#/config/'+id;
      };
      function reset(next){
        Object.assign(data,next);
        field.value=data.prompt;
        editing={initial:field.value,field};
        restore.hidden=!data.canRestore;
        restore.title=data.canRestore?'Bản lưu lúc '+stamp(data.backupAt):'';
        save.disabled=true;
      }
      reset(data);
      field.oninput=()=>{save.disabled=!dirty() || !field.value.trim();note.textContent=dirty()?'Có thay đổi chưa lưu.':'';note.classList.remove('error');};
      find('[data-reload]').onclick=()=>profile(id,'prompt');
      async function submit(revert) {
        if(busy || !valid())return;
        if(revert && !confirm('Khôi phục prompt trước lần lưu gần nhất? Phần đang nhập sẽ được thay thế.'))return;
        busy=field.readOnly=save.disabled=restore.disabled=true;
        note.textContent='Đang lưu…';note.classList.remove('error');
        try{
          const next=await post(revert?'/api/agent/restore':'/api/agent/prompt',{id,revision:data.revision,prompt:field.value});
          if(!valid())return;
          reset(next);
          note.textContent=revert?'Đã khôi phục prompt.':'Đã lưu prompt và giữ lại bản trước.';
        }catch(e){note.textContent=e.message;note.classList.add('error');}
        finally{busy=field.readOnly=restore.disabled=false;save.disabled=!dirty();}
      }
      save.onclick=()=>submit(false);
      restore.onclick=()=>submit(true);
      for(const b of dialog.querySelectorAll('[data-pane]'))b.onclick=()=>select(b.dataset.pane);
      for(const b of body.querySelectorAll('[data-record]'))b.onclick=()=>assign('',b.dataset.record);
      select(pane);
    }catch(e){if(valid())body.textContent=e.message;}
  }

  function running(on) {
    const btn=document.querySelector('#assign-trigger');
    btn.classList.toggle('is-running',on);
    btn.title=on?'Điều phối đang làm việc. Mở để xem tiến độ.':title;
  }

  async function assign(seed='',recordId=null) {
    const ui=begin('orchestrator','Giao việc','Kim Loan Điện · Điều phối',{new:'Việc mới',tasks:'Đã giao'});
    if(!ui)return;
    const {body,valid,select}=ui;
    const initial=project();
    select(recordId?'tasks':'new');
    try{
      const [{projects},{tasks}]=await Promise.all([get('/api/overview'),get('/api/dispatch')]);
      if(!valid())return;
      body.innerHTML=`
        <form data-panel="new">
          <label for="task-project">Dự án</label>
          <select id="task-project" class="ledger-input">
            <option value="">Việc chung · Tây Hồ Cung</option>
            ${projects.map(p=>`<option value="${esc(p.name)}" ${initial===p.name?'selected':''}>${esc(p.name)}</option>`).join('')}
          </select>
          <div class="replying" hidden><span></span><button class="desk-text" type="button">Tạo việc mới</button></div>
          <label for="task-message">Yêu cầu của bạn</label>
          <textarea id="task-message" class="ledger-input" maxlength="16000" required placeholder="Ví dụ, tổng hợp tiến độ các trang và cho biết chỗ nào cần tôi duyệt."></textarea>
          <p class="desk-hint">Điều phối sẽ mở phiên Codex riêng trên máy này và có thể sửa tệp theo yêu cầu. Bạn có thể đóng sổ và xem kết quả ở mục Đã giao.</p>
          ${demo()?'<p class="desk-warning">Gửi yêu cầu sẽ thoát mô phỏng và chạy việc thật.</p>':''}
          <div class="desk-controls">
            <button class="desk-text" type="button" data-chief>Hồ sơ điều phối</button>
            <button class="edict" type="submit">${icon('edict')}<span>Gửi điều phối</span></button></div>
        </form>
        <div data-panel="tasks">
          <div class="desk-list"></div>
          <section class="desk-detail" hidden>
            <button class="desk-text" type="button" data-back>${icon('back')} Tất cả yêu cầu</button>
            <div class="dispatch-head"><strong></strong><time></time></div>
            <p class="desk-message"></p><h3>Phản hồi của điều phối</h3><pre role="status"></pre>
            <div class="desk-controls"><button type="button" class="desk-text" data-stop>Dừng việc</button>
            <button type="button" class="edict" data-reply>Trả lời tiếp</button></div>
          </section>
        </div>
        <div class="desk-result" role="status"></div>`;
      const input=find('#task-message'),scope=find('#task-project'),form=find('form'),send=find('[type=submit]');
      const list=find('.desk-list'),detail=find('.desk-detail'),error=find('.desk-result');
      const reply=find('[data-reply]'),stop=find('[data-stop]'),context=find('.replying');
      const tabs=find('[data-pane=tasks]');
      let rows=tasks, opened=recordId, replyTo=null, sequence=0, lastOutput;
      input.value=seed;
      const selected=()=>rows.find(r=>r.id===opened);
      const active=()=>rows.find(r=>r.status==='running');
      const caption=r=>r.project || 'Việc chung';
      const notice=message=>{error.textContent=message;error.classList.toggle('error',!!message);};
      function render(){
        const current=selected();
        running(!!active());
        send.disabled=busy || !!active() || !input.value.trim();
        send.querySelector('span').textContent=active()?'Đang có việc chạy':replyTo?'Gửi trả lời':'Gửi điều phối';
        tabs.textContent='Đã giao · '+rows.length;
        list.hidden=!!current;
        detail.hidden=!current;
        if(current){
          find('.dispatch-head strong').textContent=[caption(current),labels[current.status],current.model,current.effort].filter(Boolean).join(' · ');
          find('.dispatch-head time').textContent=stamp(current.createdAt);
          find('.desk-message').textContent=current.message;
          if(lastOutput!==current.output){
            find('pre').replaceChildren(formatAnswer(current.output));
            lastOutput=current.output;
          }
          stop.hidden=current.status!=='running';
          reply.hidden=!current.sessionId || !!active();
        }else{
          const html=rows.map(row=>`<button type="button" data-job="${esc(row.id)}">
            <span><small>${esc(caption(row))} · ${stamp(row.createdAt)}</small>
            <b>${esc(row.message)}</b></span><em data-state="${esc(row.status)}">${labels[row.status]}</em>${icon('next')}
            </button>`).join('') || '<p class="log-empty">Chưa có việc nào được giao từ giao diện.</p>';
          if(list._rows!==html){list._rows=html;list.innerHTML=html;}
        }
      }
      function show(id=null){
        opened=id;
        notice('');
        render();
        select('tasks');
      }
      function compose(row){
        replyTo=row?.id || null;
        context.hidden=!row;
        scope.disabled=!!row;
        if(row){
          scope.value=row.project || '';
          context.querySelector('span').textContent='Tiếp tục phiên · '+row.message.slice(0,85);
        }
        input.placeholder=row?'Nhập câu trả lời cho điều phối…':'Mô tả việc bạn muốn điều phối thực hiện…';
        notice('');
        select('new');
        render();
        input.focus();
      }
      async function refresh(){
        const seq=++sequence;
        if(!valid())return;
        try{
          const data=await get('/api/dispatch');
          if(!valid() || seq!==sequence)return;
          const wasActive=active();
          rows=data.tasks;
          render();
          if(wasActive && !active())changed();
        }catch(e){if(valid() && seq===sequence)notice(e.message);}
        if(valid() && seq===sequence && active())timer=setTimeout(refresh,1600);
      }
      async function request(path,payload){
        busy=true;
        sequence++;
        clearTimeout(timer);
        send.disabled=stop.disabled=input.readOnly=true;
        notice('');
        try{
          const {task}=await post(path,payload);
          if(!valid())return;
          rows=[task,...rows.filter(r=>r.id!==task.id)];
          if(path==='/api/dispatch'){
            input.value='';context.hidden=true;replyTo=null;scope.disabled=false;
          }
          show(task.id);
          changed();
        }catch(e){notice(e.message);}
        finally{
          busy=stop.disabled=input.readOnly=false;
          if(valid()){render();refresh();}
        }
      }
      form.onsubmit=e=>{
        e.preventDefault();
        if(busy || active() || !input.value.trim())return;
        request('/api/dispatch',{message:input.value,project:scope.value || null,replyTo});
      };
      input.oninput=()=>{send.disabled=!!active() || !input.value.trim();};
      stop.onclick=()=>{
        if(!busy && selected() && confirm('Dừng lượt đang chạy? Các thay đổi đã thực hiện sẽ được giữ nguyên.'))
          request('/api/dispatch/cancel',{id:opened});
      };
      reply.onclick=()=>compose(selected());
      find('[data-chief]').onclick=()=>profile('orchestrator');
      context.querySelector('button').onclick=()=>compose(null);
      find('[data-pane=new]').onclick=()=>{select('new');input.focus();};
      tabs.onclick=()=>{show();refresh();};
      find('[data-back]').onclick=()=>show();
      list.onclick=e=>{
        const btn=e.target.closest('[data-job]');
        if(btn)show(btn.dataset.job);
      };
      if(recordId || (active() && !seed))show(recordId || active().id);
      else {select('new');render();}
      if(active())timer=setTimeout(refresh,1600);
    }catch(e){if(valid())body.textContent=e.message;}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-assign]');
    if(button)assign(button.dataset.assign,button.hasAttribute('data-tasks')?'list':null);
  });
  return {profile,assign,running};
}
