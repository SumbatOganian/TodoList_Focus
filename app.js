'use strict';
const $ = id => document.getElementById(id);
const STORAGE = 'focus.saas.tasks.v1';
const THEME = 'focus.saas.theme.v1';
let storageOK = true;
function read(key) { try { return localStorage.getItem(key); } catch { storageOK = false; return null; } }
function write(key, value) { try { localStorage.setItem(key, value); return true; } catch { return false; } }
function loadTasks() {
  try { const data = JSON.parse(read(STORAGE) || '[]'); if (!Array.isArray(data)) return [];
    const seen = new Set(); return data.filter(t => t && typeof t.id === 'string' && !seen.has(t.id) && typeof t.title === 'string' && t.title.trim() && typeof t.completed === 'boolean' && (seen.add(t.id), true)).map(t => ({id:t.id,title:t.title.trim().slice(0,160),completed:t.completed,createdAt:Number.isFinite(t.createdAt) ? t.createdAt : Date.now()}));
  } catch { return []; }
}
let tasks = loadTasks(), filter = 'all', search = '', editingId = null, undoAction = null, toastTimer;
const input = $('task-input'), list = $('task-list'), searchInput = $('search');
const dateFormatter = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long'});
function uid() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function makeTask(title, completed = false) { return {id:uid(),title,completed,createdAt:Date.now()}; }
function plural(n) { return `${n} ${n%100>=11 && n%100<=14 ? 'задач' : n%10===1 ? 'задача' : [2,3,4].includes(n%10) ? 'задачи' : 'задач'}`; }
function persist() { storageOK = write(STORAGE, JSON.stringify(tasks)); }
function commit() { persist(); render(); }
function setFilter(value) { filter = value; render(); }
function icon(name) { const svg = document.createElementNS('http://www.w3.org/2000/svg','svg'); const use = document.createElementNS(svg.namespaceURI,'use'); use.setAttribute('href',`#i-${name}`); svg.setAttribute('aria-hidden','true'); svg.append(use); return svg; }
function actionButton(name, label, action) { const button = document.createElement('button'); button.type='button'; button.className=`icon-button ${action}`; button.title=label; button.setAttribute('aria-label',label); button.dataset.action=action; button.append(icon(name)); return button; }
function taskRow(task) {
  const row = document.createElement('li'); row.className=`task-row${task.completed?' completed':''}`; row.dataset.id=task.id;
  const check = document.createElement('input'); check.type='checkbox'; check.className='task-toggle'; check.id=`task-${task.id}`; check.checked=task.completed; check.setAttribute('aria-label',`${task.completed?'Вернуть в работу':'Отметить выполненной'}: ${task.title}`);
  const info = document.createElement('div'); info.className='task-info';
  const title = document.createElement('label'); title.className='task-title'; title.htmlFor=check.id; title.textContent=task.title;
  const meta = document.createElement('span'); meta.className='task-meta'; meta.textContent=task.completed?'Выполнено':`Добавлено ${dateFormatter.format(new Date(task.createdAt))}`; info.append(title,meta);
  const actions=document.createElement('div'); actions.className='task-actions'; actions.append(actionButton('edit',`Редактировать: ${task.title}`,'edit'),actionButton('trash',`Удалить: ${task.title}`,'delete')); row.append(check,info,actions); return row;
}
function render() {
  const focus = document.activeElement; const focusRow=focus?.closest?.('.task-row'); const focusId=focusRow?.dataset.id; const focusSelector=focus?.dataset?.action ? `[data-action="${focus.dataset.action}"]` : focus?.classList?.contains('task-toggle') ? '.task-toggle' : null;
  const total=tasks.length, done=tasks.filter(t=>t.completed).length, active=total-done, pct=total?Math.round(done/total*100):0;
  for(const [key,value] of Object.entries({all:total,active,completed:done})) { $(`nav-${key}`).textContent=value; $(`stat-${key}`).textContent=value; }
  $('legend-done').textContent=done; $('legend-pending').textContent=active; $('progress-number').textContent=`${pct}%`; $('ring-value').setAttribute('stroke-dashoffset',String(376.99*(1-(total?done/total:0))));
  $('progress-message').textContent=!total?'Твой день только начинается.':!active?'Всё готово! Время отдохнуть.':!done?'Начни с одной небольшой задачи.':`Отличный темп. Продолжай в своём ритме.`;
  document.querySelectorAll('[data-filter]').forEach(button=>{ const selected=button.dataset.filter===filter; button.classList.toggle('active',selected); button.setAttribute('aria-pressed',String(selected)); });
  const visible=tasks.filter(t=>(filter==='all'||(filter==='completed'?t.completed:!t.completed))&&t.title.toLocaleLowerCase('ru').includes(search));
  list.replaceChildren(...visible.map(taskRow));
  $('list-count').textContent=plural(visible.length); $('list-description').textContent=search?'Результаты поиска':filter==='active'?'Незавершённые задачи':filter==='completed'?'Завершённые задачи':'Все задачи в одном месте';
  $('empty').hidden=visible.length>0; $('demo').hidden=total>0||!!search||filter!=='all';
  $('empty-title').textContent=search?'Ничего не найдено':filter==='completed'?'Пока нет выполненных задач':filter==='active'&&total?'Все задачи выполнены!':'Здесь пока тихо';
  $('empty-text').textContent=search?'Попробуй изменить поисковый запрос.':filter==='completed'?'Отметь задачу как готовую, и она появится здесь.':filter==='active'&&total?'Можно выдохнуть или добавить новую задачу.':'Добавь первую задачу и начни с малого.';
  $('clear-completed').hidden=!done; $('save-status').textContent=storageOK?'Сохранение на устройстве':'Хранилище недоступно — изменения могут пропасть';
  if(focusId&&focusSelector){ const newRow=[...list.children].find(r=>r.dataset.id===focusId); (newRow?.querySelector(focusSelector)||document.querySelector('.filter.active'))?.focus({preventScroll:true}); }
}
function showToast(message, undo=null) { clearTimeout(toastTimer); undoAction=undo; $('toast-text').textContent=message; $('undo').hidden=!undo; $('toast').hidden=false; toastTimer=setTimeout(hideToast,7000); }
function hideToast(){ clearTimeout(toastTimer); $('toast').hidden=true; undoAction=null; }
function restore(removed) { for(const {task,index} of removed) if(!tasks.some(t=>t.id===task.id)) tasks.splice(Math.min(index,tasks.length),0,task); commit(); }
function removeTasks(predicate) { const removed=tasks.map((task,index)=>({task,index})).filter(({task})=>predicate(task)); if(!removed.length)return; tasks=tasks.filter(t=>!predicate(t)); commit(); showToast(removed.length===1?'Задача удалена':'Выполненные задачи удалены',()=>restore(removed)); }
function focusAdd() { if(filter==='completed')setFilter('all'); input.scrollIntoView({block:'nearest',behavior:'instant'}); input.focus({preventScroll:true}); }
$('add-form').addEventListener('submit',event=>{event.preventDefault(); const title=input.value.trim(); if(!title){input.setCustomValidity('Введите название задачи.');input.reportValidity();return;} tasks.unshift(makeTask(title));input.value='';input.setCustomValidity('');filter='all';search='';searchInput.value='';commit();showToast('Задача добавлена');input.focus();});
input.addEventListener('input',()=>input.setCustomValidity(''));
$('new-task').addEventListener('click',focusAdd);
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>setFilter(button.dataset.filter)));
searchInput.addEventListener('input',()=>{search=searchInput.value.trim().toLocaleLowerCase('ru');render();});
list.addEventListener('change',event=>{if(!event.target.matches('.task-toggle'))return; const task=tasks.find(t=>t.id===event.target.closest('.task-row').dataset.id);if(!task)return;task.completed=event.target.checked;commit();if(task.completed)showToast('Задача выполнена');});
list.addEventListener('click',event=>{const button=event.target.closest('[data-action]');if(!button)return;const id=button.closest('.task-row').dataset.id; const task=tasks.find(t=>t.id===id);if(!task)return;if(button.dataset.action==='delete'){removeTasks(t=>t.id===id);}else{editingId=id;$('edit-input').value=task.title;$('edit-input').setCustomValidity('');$('edit-dialog').showModal();$('edit-input').focus();$('edit-input').select();}});
$('edit-form').addEventListener('submit',event=>{event.preventDefault();const title=$('edit-input').value.trim();if(!title){$('edit-input').setCustomValidity('Введите название задачи.');$('edit-input').reportValidity();return;}const task=tasks.find(t=>t.id===editingId);if(task){task.title=title;commit();showToast('Изменения сохранены');}$('edit-dialog').close(); const row=[...list.children].find(r=>r.dataset.id===editingId);row?.querySelector('[data-action="edit"]')?.focus();});
$('edit-input').addEventListener('input',()=>$('edit-input').setCustomValidity(''));
$('clear-completed').addEventListener('click',()=>removeTasks(t=>t.completed));
$('undo').addEventListener('click',()=>{const action=undoAction;hideToast();action?.();showToast('Удаление отменено');});$('toast-close').addEventListener('click',hideToast);
$('demo').addEventListener('click',()=>{if(tasks.length)return;tasks=[makeTask('Спланировать неделю'),makeTask('Подготовить дизайн главного экрана'),makeTask('Почитать 20 минут'),makeTask('Разобрать входящие сообщения',true),makeTask('Сделать утреннюю зарядку',true)];const demoIds=new Set(tasks.map(t=>t.id));commit();showToast('Добавлен пример списка',()=>{tasks=tasks.filter(t=>!demoIds.has(t.id));commit();});});
// Theme is stored separately so toggling it never changes tasks.
function applyTheme(theme, save=false){const dark=theme==='dark';document.documentElement.dataset.theme=dark?'dark':'light';$('theme').setAttribute('aria-pressed',String(dark));$('mobile-theme').setAttribute('aria-pressed',String(dark));$('theme-label').textContent=dark?'Светлая тема':'Тёмная тема';for(const id of ['theme-icon','mobile-theme-icon'])$(id).setAttribute('href',dark?'#i-sun':'#i-moon');document.querySelector('meta[name="theme-color"]').content=dark?'#181a24':'#f7f8fb';if(save)write(THEME,dark?'dark':'light');}
applyTheme(read(THEME)==='dark'?'dark':'light');
function toggleTheme(){applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true);}
$('theme').addEventListener('click',toggleTheme);$('mobile-theme').addEventListener('click',toggleTheme);
$('shortcuts').addEventListener('click',()=>$('keys-dialog').showModal());
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
for(const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
document.addEventListener('keydown',event=>{if(event.ctrlKey||event.metaKey||event.altKey||event.repeat||event.isComposing||document.querySelector('dialog[open]')||event.target.closest('input,textarea,select,[contenteditable=true]'))return; if(event.key.toLowerCase()==='n'||event.key.toLowerCase()==='т'){event.preventDefault();focusAdd();}else if(event.key==='/'){event.preventDefault();searchInput.focus();}else if(event.key==='?'){event.preventDefault();$('keys-dialog').showModal();}});
$('today').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
render();

// Load optional web fonts only after the application has initialized.
const fontStyles = document.createElement('link');
fontStyles.rel = 'stylesheet';
fontStyles.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Poppins:wght@500;600;700&display=swap';
document.head.append(fontStyles);
