'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),key='jorger.draw.2026.v1';
const paths={play:'M8 4l12 8-12 8z',screen:'M3 4h18v13H3z M8 21h8 M12 17v4',expand:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',calendar:'M3 5h18v16H3z M3 10h18 M7 3v4 M17 3v4',trophy:'M7 3h10v5q0 7-5 7T7 8z M7 5H3q0 7 6 7 M17 5h4q0 7-6 7 M12 15v5 M8 21h8',spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',sound:'M3 9h4l5-5v16l-5-5H3z M15 8q5 4 0 8 M18 5q8 7 0 14'};
const icon=k=>'<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg></i>';document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const ph=s=>String(s).replace(/[\s().-]/g,'').replace(/^(\+84|0084|84)(?=\d{9}$)/,'0');
const mask=s=>s.slice(0,2)+'xx xxx '+s.slice(-3),time=s=>new Date(s).toLocaleString('vi-VN');
const headers=['Mã số','Họ tên','Số điện thoại','Địa chỉ'];
const prizes=[['ba','Giải Ba',3,'Quạt không khí không cánh','fan'],['nhi','Giải Nhì',2,'Máy pha cà phê / Robot lau nhà thông minh','coffee'],['nhat','Giải Nhất',1,'01 chỉ vàng SJC','gold'],['db','Giải Đặc Biệt',1,'iPhone 17 Pro Max 512GB','phone']];
function initial(demo){return {version:1,people:demo?Array.from({length:200},(_,i)=>({code:'JG'+String(i).padStart(3,'0'),name:['Nguyễn','Trần','Lê','Đỗ','Vũ'][i%5]+' '+['Hoàng','Minh','Thanh','Ngọc'][Math.floor(i/5)%4]+' '+['Anh','Linh','Hà','Tâm','Đức','Trang','Huy','Thảo','Phúc','Quân'][Math.floor(i/20)],phone:'090'+String(i+1).padStart(7,'0'),address:'',homeowner:i%2===0,dealer:i%2===1})):[],prizes:prizes.map(([id,name,qty,gift,img])=>({id,name,qty,gift,img:'assets/'+img+'.webp',notes:id==='nhi'?['Máy pha cà phê','Robot lau nhà thông minh']:[]})),log:[],settings:{seconds:7,sound:true,color:'#1e5bd8',logo:'',password:'JORGER2026'}}}
function readDraw(raw){
 const data=JSON.parse(raw);
 if(Array.isArray(data?.prizes))for(const p of data.prizes)if(p?.name==='Giải Đặc biệt')p.name='Giải Đặc Biệt';
 if(Array.isArray(data?.log))for(const r of data.log)if(r?.prize==='Giải Đặc biệt')r.prize='Giải Đặc Biệt';
 return data;
}
let state=readDraw(localStorage.getItem(key)||'null')||initial(true),page='stage',auth=false,rolling=false,ctx,search='',offset=0,tab='people';
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch(e){state=readDraw(localStorage.getItem(key)||'null')||initial(true);render();throw Error('Không thể lưu dữ liệu. Hãy giảm kích thước ảnh hoặc kiểm tra dung lượng trình duyệt.')}}
// Preserve issued numbers when upgrading old six-digit tickets. Ambiguous tickets
// remain available for review in administration and cannot enter a new draw.
function migrateTickets(s){
 const all=[...s.people,...s.log],aliases=new Map();
 for(const {code} of all){const m=/^(?:JG-?)?(0*\d{1,3})$/i.exec(code);if(!m)continue;
 const next='JG'+String(Number(m[1])).padStart(3,'0');if(!aliases.has(next))aliases.set(next,new Set());aliases.get(next).add(code)}
 let changed=false;for(const [next,old] of aliases){if(old.size!==1||old.has(next))continue;const prior=[...old][0];for(const x of all)if(x.code===prior){x.code=next;changed=true}}
 return changed
}
// Split old grouped awards once. Redraws stay on the same slot until confirmed.
function splitAwards(data){
 if(data.separateAwards)return false;
 const ids=new Set(data.prizes.map(p=>p.id));
 data.prizes=data.prizes.flatMap(p=>{
   if(p.qty===1)return [p];
   const slots=Array.from({length:p.qty},(_,i)=>{
     let id=p.id+'-'+(i+1);
     while(ids.has(id))id+='-';
     ids.add(id);
     const gift=p.notes[i]||p.gift;
     return {...p,id,name:p.name+' · '+(i+1),qty:1,gift,img:imageFor(p,gift),notes:[]};
   });
   let index=0;
   for(const entry of data.log.filter(item=>item.id===p.id)){
     const slot=slots[Math.min(index,slots.length-1)];
     entry.id=slot.id;
     if(entry.prize===p.name)entry.prize=slot.name;
     if(entry.status==='valid')index++;
   }
   if(data.selectedPrize===p.id)data.selectedPrize=slots[index]?.id||'';
   return slots;
 });
 data.separateAwards=true;
 return true;
}
const awardsChanged=splitAwards(state);
if(migrateTickets(state)||awardsChanged||!localStorage.getItem(key))save();const pending=()=>state.log.find(x=>x.status==='pending'),wins=id=>state.log.filter(x=>x.id===id&&x.status==='valid').length;
function current(){
 const available=state.prizes.filter(p=>p.qty>wins(p.id));
 const choice=pending()?.id||state.selectedPrize;
 return available.find(p=>p.id===choice)||available[0];
}
$('#defaultPrize').onclick=()=>{if(!rolling&&!pending()){state.selectedPrize='';save();render()}};
function showAwardWinners(prize){
 const entries=state.log.filter(x=>x.id===prize.id&&x.status==='valid');
 if(!entries.length)return;
 $('#winnerTitle').textContent='Chúc mừng khách hàng trúng '+stageTitle(prize.name);
 $('#winnerCards').innerHTML=entries.map(x=>`<article>
   <img src="${esc(x.giftImage||imageFor(prize,x.gift))}" alt="">
   <p>${esc(x.gift)}</p>
   <strong>${esc(x.code)}</strong>
   <h3>${esc(x.name)}</h3>
   <span>${esc(mask(x.phone))}</span>
 </article>`).join('');
 $('#winnerDetail').showModal();
}
$('#prizes').onclick=e=>{
 const card=e.target.closest('button[data-prize]');
 if(!card||card.disabled)return;
 if(rolling)return;
 const next=state.prizes.find(p=>p.id===card.dataset.prize);
 if(!next)return;
 if(wins(next.id)>=next.qty){
   showAwardWinners(next);
   return;
 }
 const r=pending();
 if(r){
   if(next.id===r.id)return;
   edit('Xác nhận kết quả và chuyển giải?',[],()=>{
     if(pending()!==r)throw Error('Lượt quay đã thay đổi. Hãy chọn lại giải.');
     r.status='valid';r.confirmed=new Date().toISOString();
     state.selectedPrize=next.id;save();render();
   });
   $('#fields').textContent='Chốt '+r.prize+' cho '+r.name+' ('+r.code+') rồi chuyển sang '+next.name+'? Nếu khách vắng mặt, hãy bấm Hủy và chọn Quay lại.';
   return;
 }
 state.selectedPrize=next.id;
 save();render();
};
function giftFor(p){return p?.notes[wins(p.id)]||p?.gift||''}
function imageFor(p,gift=giftFor(p)){return p.img==='assets/coffee.webp'&&/robot/i.test(gift)?'assets/robot.webp':p.img}
function randomIndex(n){const limit=4294967296-4294967296%n,b=new Uint32Array(1);do{crypto.getRandomValues(b)}while(b[0]>=limit);return b[0]%n}
function eligible(prize=current(),practice=false){
 if(practice)return state.people.filter(person=>/^JG\d{3}$/.test(person.code));
 if(!prize)return [];
 const group=prize.group||'all';
 const allowed=group==='codes'?new Set(prize.allowedCodes||[]):null;
 const usedCodes=new Set(state.log.map(entry=>entry.code));
 return state.people.filter(person=>/^JG\d{3}$/.test(person.code)&&!usedCodes.has(person.code)&&
   (allowed?allowed.has(person.code):group==='all'||(person[group]===true&&Boolean(person.homeowner)!==Boolean(person.dealer))));
}
function showSlots(code){const area=$('#slots');if(area.dataset.code===code)return;area.dataset.code=code;area.classList.toggle('long',code.length>9);const fixed=/^JG\d{3}$/.test(code);area.innerHTML=(fixed?'<strong class="prefix">JG</strong>':'')+Array.from(fixed?code.slice(2):code,c=>c==='-'?'<b class="dash">–</b>':'<div class="reelColumn"><div class="digit"><em>'+esc(c)+'</em></div><span class="reelTime" role="timer"></span></div>').join('')}
let winnersView=false;
function paginateRows(container,selector,size){
 const previous=container.querySelector('.pager');
 if(previous)previous.remove();
 const rows=[...container.querySelectorAll(selector)];
 if(rows.length<=size)return;
 let pageIndex=0;
 const pager=document.createElement('div');
 pager.className='pager';
 pager.innerHTML='<button>Trang trước</button><span></span><button>Trang sau</button>';
 const [prev,label,next]=pager.children;
 function showPage(){
   rows.forEach((row,i)=>row.classList.toggle('offPage',Math.floor(i/size)!==pageIndex));
   label.textContent=(pageIndex+1)+' / '+Math.ceil(rows.length/size);
   prev.disabled=pageIndex===0;
   next.disabled=(pageIndex+1)*size>=rows.length;
 }
 prev.onclick=()=>{pageIndex--;showPage()};
 next.onclick=()=>{pageIndex++;showPage()};
 container.append(pager);showPage();
}
function updateStageView(){
 const valid=state.log.filter(entry=>entry.status==='valid');
 $('#viewPrizes').setAttribute('aria-pressed',String(!winnersView));
 $('#viewWinners').setAttribute('aria-pressed',String(winnersView));
 $('#prizes').hidden=winnersView;
 $('#stageWinners').hidden=!winnersView;
 $('#defaultPrize').hidden=winnersView||!state.selectedPrize||rolling||!!pending();
 $('#total').textContent=winnersView?valid.length+' người':state.prizes.reduce((sum,p)=>sum+p.qty,0)+' giải';
 if(!winnersView)return;
 $('#stageWinners').innerHTML=valid.length?valid.slice().reverse().map(x=>{
   const prize=state.prizes.find(p=>p.id===x.id);
   const src=x.giftImage||(prize&&imageFor(prize,x.gift));
   const photo=src?'<img class="thumb" src="'+esc(src)+'" alt="">':'';
   return '<div class="winnerRow">'+photo+'<div class="winnerDetails"><strong>'+esc(x.name)+'</strong><small>'+esc(x.prize)+' · '+esc(mask(x.phone))+'</small><span class="winnerGift">'+esc(x.gift)+'</span></div><b>'+esc(x.code)+'</b></div>';
 }).join('') :'<p class="muted">Chưa có khách hàng được xác nhận trúng thưởng.</p>';

}
$('#viewPrizes').onclick=()=>{winnersView=false;updateStageView()};
$('#viewWinners').onclick=()=>{winnersView=true;updateStageView()};
let trialEntry=null,trialMode=false;
function stageTitle(name){
 return name.replace(/\s*·\s*\d+$/, '');
}
// The finale starts only after the last official winner is confirmed.
let closing=null;
function startFinale(entry){
 if(current() || !state.prizes.length)return;
 closing={entry,phase:'hold',timers:[]};
 for(const [delay,phase] of [[5000,'fade'],[6000,'show'],[10000,'end']]){
   closing.timers.push(setTimeout(()=>{
     if(closing?.entry!==entry)return;
     closing.phase=phase;
     render();
   },delay));
 }
}
function renderFinale(complete){
 const deck=$('.deck'),screen=$('#finale'),rain=$('#goldRain');
 if(closing && (!complete || !state.log.includes(closing.entry))){
   closing.timers.forEach(clearTimeout);
   closing=null;
 }
 const phase=complete?(closing?.phase||'end'):'';
 const show=phase==='show'||phase==='end';
 deck.dataset.finale=phase;
 screen.hidden=!show;
 $('#finalResults').disabled=phase!=='end';
 if(phase==='hold'||phase==='fade'){
   const r=closing.entry;
   $('#award').textContent=stageTitle(r.prize);
   $('#gift').textContent=r.gift;
   $('#giftPhoto').hidden=false;
   $('#giftPhoto').src=r.giftImage||imageFor(state.prizes.find(q=>q.id===r.id));
   $('#giftPhoto').alt=r.gift;
   showSlots(r.code);
   $('#winner').textContent=r.name+' · '+mask(r.phone);
 }
 if(phase==='show'&&!rain.childElementCount){
   for(let i=0;i<88;i++){
     const bit=document.createElement('i');
     bit.style.cssText='left:'+randomIndex(100)+'%;animation-delay:'+(randomIndex(1900)-600)+'ms;animation-duration:'+(1900+randomIndex(1200))+'ms;--drift:'+(randomIndex(100)-50)+'px';
     rain.append(bit);
   }
 }else if(phase!=='show'&&rain.childElementCount)rain.replaceChildren();
 if(phase==='end')closing=null;
}
$('#finalResults').onclick=()=>navigate('results');
function render(){
 document.querySelectorAll('.page').forEach(n=>n.hidden=n.id!==page);document.querySelectorAll('nav button').forEach(n=>n.classList.toggle('active',n.dataset.page===page));document.documentElement.style.setProperty('--blue',state.settings.color);
 $('#brand').innerHTML=state.settings.logo?'<img alt="JORGER" src="'+esc(state.settings.logo)+'">':'JORGER';
 const p=current(),r=pending(),all=state.prizes.reduce((s,p)=>s+p.qty,0),done=state.log.filter(x=>x.status==='valid').length;
 if(r||!p)trialMode=false;
 if(r||trialEntry?.id!==p?.id)trialEntry=null;
 const displayed=r||trialEntry;
 $('#trialNotice').hidden=!trialMode;
 $('#trial').hidden=rolling||!!r||!p;
 $('#trial').textContent=trialMode?'Kết thúc quay thử':'Quay thử';
 const photo=$('#giftPhoto');
 photo.hidden=!p;
 if(p){photo.src=imageFor(p);photo.alt=r?.gift||giftFor(p)}else{photo.removeAttribute('src');photo.alt=''}
 $('#award').textContent=stageTitle(r?.prize||p?.name||'Hoàn tất chương trình');
 $('#gift').textContent=r?.gift||giftFor(p);$('#status').textContent=rolling?'Đang quay':r?'Chờ xác nhận':p?'Sẵn sàng':'Hoàn tất';
 if(!rolling)showSlots(displayed?.code||'JG000');
 $('#winner').textContent=!rolling&&displayed?displayed.name+' · '+mask(displayed.phone):'';
 if(trialEntry)$('#status').textContent=rolling?'Đang quay thử':'Kết quả thử';
 $('#spin').hidden=rolling;
 $('#spin').innerHTML=trialMode?'QUAY THỬ LẠI':r?'XÁC NHẬN KẾT QUẢ':p?icon('play')+' &nbsp; BẮT ĐẦU QUAY':'XEM KẾT QUẢ';$('#reject').hidden=!r||rolling;
 $('#audio').innerHTML=icon('sound')+' Âm thanh '+(state.settings.sound?'bật':'tắt');$('#count').textContent=state.people.length.toLocaleString('vi-VN')+' mã tham gia   ·   '+done+'/'+all+' giải đã trao';
 $('#prizes').innerHTML=[...state.prizes].reverse().map(q=>{
   const left=q.qty-wins(q.id);
   return '<button type="button" class="prize '+(q===p?'current':'')+'" data-prize="'+esc(q.id)+'" aria-pressed="'+(q===p)+'" '+(rolling?'disabled ':'')+(left<=0?'aria-haspopup="dialog" title="Xem người trúng thưởng"':'')+'><img class="thumb" src="'+esc(imageFor(q))+'" alt=""><span class="prizeText"><strong>'+esc(stageTitle(q.name))+'</strong><span>'+esc(q.gift)+'</span></span><span class="tag">'+(left===0?'Đã trao':q.qty===1?'Chưa trao':left+' còn')+'</span></button>';
 }).join('');
 updateStageView();
 if(page==='stage'&&!winnersView){
   const list=$('#prizes'),active=list.querySelector('.current');
   if(active){
     const bounds=list.getBoundingClientRect(),row=active.getBoundingClientRect();
     if(row.top<bounds.top)list.scrollTop+=row.top-bounds.top;
     else if(row.bottom>bounds.bottom)list.scrollTop+=row.bottom-bounds.bottom;
   }
 }
 renderFinale(all>0&&done===all&&!r);
 if(page==='results')results();if(page==='admin')admin();
}
function routePage(){
 return location.hash==='#quan-tri'?'admin':location.hash==='#ket-qua'?'results':'stage';
}
function navigate(target){
 if(rolling)return;
 if(target!==routePage())history.replaceState(null,'',target==='admin'?'#quan-tri':target==='results'?'#ket-qua':'#stage');
 if(target!=='admin')auth=false;
 page=target;
 render();
}
window.addEventListener('hashchange',()=>{
 if(rolling){history.replaceState(null,'','#stage');return}
 navigate(routePage());
});
page=routePage();
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>navigate(b.dataset.page));$('.brand').onclick=e=>{e.preventDefault();navigate('stage')};
// Short mechanical clicks synthesized locally, independent of draw randomness.
let clickBuffer;
function enableAudio(){
 if(state.settings.sound)try{ctx=ctx||new AudioContext();ctx.resume().catch(()=>{})}catch{}
}
function reelClick(lock){
 if(!state.settings.sound||ctx?.state!=='running')return;
 try{
   if(!clickBuffer){
     const rate=ctx.sampleRate;
     const buf=ctx.createBuffer(1,Math.ceil(rate*.045),rate);
     const samples=buf.getChannelData(0);
     for(let i=0;i<samples.length;i++){
       const t=i/rate;
       samples[i]=Math.min(1,t*5000)*(.55*Math.sin(6900*t)*Math.exp(-128*t)
         +.32*Math.sin(15400*t)*Math.exp(-360*t)+.22*Math.sin(3070*t)*Math.exp(-170*t));
     }
     clickBuffer=buf;
   }
   const hit=ctx.createBufferSource(),gain=ctx.createGain();
   hit.buffer=clickBuffer;
   hit.playbackRate.value=lock ? .74:1;
   gain.gain.value=lock ? .28:.135;
   hit.connect(gain);gain.connect(ctx.destination);hit.start();
 }catch{} // Audio must never interrupt the draw.
}
// Original victory theme. Schedule all voices on one audio clock.
let musicBus;
function stopMusic(){
 if(!musicBus)return;
 const bus=musicBus;
 musicBus=null;
 bus.gain.setTargetAtTime(0,ctx.currentTime,.012);
 setTimeout(()=>bus.disconnect(),90);
}
function victoryMusic(){
 if(!ctx||!state.settings.sound)return;
 try{
   stopMusic();
   const bus=musicBus=ctx.createGain();
   bus.connect(ctx.destination);
   const start=ctx.currentTime+.025,beat=.375;
   function note(key,offset,length,volume,type='triangle'){
     const osc=ctx.createOscillator(),env=ctx.createGain();
     const at=start+offset*beat,end=at+length*beat;
     osc.type=type;
     osc.frequency.value=440*2**((key-69)/12);
     env.gain.setValueAtTime(0,at);
     env.gain.linearRampToValueAtTime(volume,at+.012);
     env.gain.exponentialRampToValueAtTime(.0001,end);
     osc.connect(env);env.connect(bus);
     osc.start(at);osc.stop(end+.01);
   }
   // Bright melody with a bell overtone, chords and bass.
   for(const [at,key,len] of [[0,67,1],[.5,72,1],[1,76,1],[1.5,79,2],[3,76,1],[3.5,77,1],
      [4,81,2],[5,79,1],[5.5,77,1],[6,74,1],[6.5,79,1],[7,83,1.5],[8,84,4.5]]){
     note(key,at,len,.105);
     note(key+12,at,len*.72,.037,'sine');
   }
   for(const [at,bass,...keys] of [[0,48,60,64,67],[2,52,60,67,72],[4,41,60,65,69],
       [6,43,59,62,67],[8,48,60,64,67,72]]){
     const len=at===8?5:2.4;
     note(bass,at,len,.125,'sine');
     keys.forEach(k=>note(k,at,len,.045));
   }
   [76,79,84,88,91].forEach((key,i)=>note(key,8.5+i*.25,3,.042,'sine'));
 }catch{ /* Audio is optional; keep the visual celebration running. */ }
}
function celebrate(){victoryMusic();const canvas=$('#fx'),c=canvas.getContext('2d'),w=canvas.width=innerWidth,h=canvas.height=innerHeight,start=performance.now();
 const bits=Array.from({length:160},(_,i)=>({x:i<80?randomIndex(w):(i%2?.2:.8)*w,y:i<80?-randomIndex(160):h*.35,vx:(randomIndex(140)-70)/8,vy:i<80?3+randomIndex(40)/10:(randomIndex(100)-65)/6,color:['#ffda76','#e69a37','#76aaff','#fff8cc','#e55858'][i%5]}));
 function frame(t){c.clearRect(0,0,w,h);const f=(t-start)/16.667;if(f>155)return;bits.forEach((b,i)=>{c.fillStyle=b.color;c.fillRect(b.x+b.vx*f,b.y+b.vy*f+.044*f*f,3+4*Math.abs(Math.cos(f/8+i)),i<80?9:3)});requestAnimationFrame(frame)}requestAnimationFrame(frame)}
// Persist a single pending draw before animating. A reload restores that exact result.
function spin(practice=trialMode){if(rolling)return;const r=pending();if(practice&&r)return;if(r){r.status='valid';if(state.selectedPrize===r.id&&wins(r.id)>=state.prizes.find(p=>p.id===r.id).qty)state.selectedPrize='';r.confirmed=new Date().toISOString();save();startFinale(r);render();return}const p=current();if(!p){if(!closing)navigate('results');return}const pool=eligible(p,practice);
 if(!pool.length){alert(practice?'Chưa có mã JG hợp lệ để quay thử.':'Không còn mã đủ điều kiện cho '+p.name+' · '+groupName(p)+'. Vui lòng kiểm tra danh sách khách hàng.');return}
 stopMusic();enableAudio();
 const person=pool[randomIndex(pool.length)],entry={...person,poolSize:pool.length,drawGroup:practice?'all':(p.group||'all'),id:p.id,prize:p.name,gift:giftFor(p),giftImage:imageFor(p),status:'pending',at:new Date().toISOString(),reason:''};
 // Trial draws exist only in memory. Both modes use the same reels.
 if(practice){trialMode=true;trialEntry=entry}
 else{state.log.push(entry);save()}
 rolling=true;showSlots('JG000');
 const start=performance.now(),duration=state.settings.seconds*1000;
 const area=$('#slots');
 delete area.dataset.code;
 const reels=[...area.querySelectorAll('.digit')].map((tile,i)=>{
   const digit=Number(entry.code[i+2]);
   const run=duration*(i+1)/3;
   const target=10*Math.max(1,Math.round(run/1000))+digit;
   // Repeat a single 0–9 strip, with an extra 0 for a seamless wrap.
   const strip=document.createElement('div');
   strip.className='reelStrip';
   for(let n=0;n<=10;n++){
     const cell=document.createElement('em');cell.textContent=String(n%10);strip.append(cell);
   }
   tile.replaceChildren(strip);
   return {strip,tile,digit,target,start,end:start+run,done:false};
 });
 let lastHit=-Infinity;
 const brakeDuration=2300;
 function position(reel,t){
   const span=reel.end-reel.start;
   const elapsed=Math.max(0,Math.min(span,t-reel.start));
   const brake=Math.min(brakeDuration,span);
   const slowing=Math.max(0,elapsed-(span-brake));
   const travelled=elapsed-slowing*slowing/(2*brake);
   return reel.target*travelled/(span-brake/2);
 }
 function updateClock(reel,t){
   const seconds=Math.ceil((reel.end-t)/1000);
   const label=seconds>0?seconds+'s':'';
   if(reel.clock.data!==label)reel.clock.data=label;
 }
 area.classList.add('timing');
 reels.forEach((reel,index)=>{
   const timer=reel.tile.nextElementSibling;
   timer.setAttribute('aria-label','Thời gian còn lại của ô '+(index+1));
   reel.clock=document.createTextNode('');
   timer.replaceChildren(reel.clock);
   if(index===0)updateClock(reel,start);
 });
 render();
 function frame(t){

   // Follow only the reel with the visible countdown. Skip missed frames.
   const active=reels.find(r=>!r.done);
   for(const reel of reels){
     if(reel.done)continue;

     const pos=position(reel,Math.max(t,reel.start));
     if(reel===active){
       const step=Math.floor(pos);
       if(t>=reel.end || (step!==reel.lastStep && t-lastHit>=58)){
         reelClick(t>=reel.end);
         lastHit=t;
       }
       reel.lastStep=step;
     }
     reel.strip.style.transform='translate3d(0,'+(-100*(pos%10))+'%,0)';
     if(t>=reel.end){
       const settled=reel.strip.children[reel.digit];
       reel.clock.data='';
       reel.tile.replaceChildren(settled);reel.done=true;
     }
   }
   const next=reels.find(reel=>!reel.done);
   if(next){
     updateClock(next,Math.max(t,next.start));
     requestAnimationFrame(frame);
     return;
   }
   area.classList.remove('timing');
   area.dataset.code=entry.code;rolling=false;render();celebrate();
 }
 requestAnimationFrame(frame)}
$('#trial').onclick=()=>{
 if(rolling||pending())return;
 if(trialMode){stopMusic();trialMode=false;trialEntry=null;render();return}
 spin(true);
};
$('#spin').onclick=()=>spin();$('#reject').onclick=()=>{const r=pending();if(!r)return;edit('Loại mã '+r.code,[['reason','Lý do vắng mặt / không hợp lệ','text','',true]],v=>{if(!v.reason.trim())throw Error('Cần nhập lý do.');r.reason=v.reason.trim();r.status='absent';r.confirmed=new Date().toISOString();state.selectedPrize=r.id;save();render()})};
function obs(){if(page==='admin')navigate('stage');document.body.classList.toggle('obsMode');$('#exitObs').hidden=!document.body.classList.contains('obsMode')}$('#exitObs').onclick=obs;
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{alert('Trình duyệt chưa cho phép toàn màn hình.')}}$('#full').onclick=full;$('#audio').onclick=()=>{state.settings.sound=!state.settings.sound;if(!state.settings.sound)stopMusic();enableAudio();save();render()};
document.addEventListener('keydown',e=>{if(e.repeat||$('#modal').open||$('#winnerDetail').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='f'){if(page==='results')toggleResultsScreen();else full()}if(k==='escape'&&$('#results').classList.contains('presenting')&&!document.fullscreenElement)closeResultsScreen();if(k==='o'||(k==='escape'&&document.body.classList.contains('obsMode')))obs();if(e.code==='Space'&&page==='stage'&&!e.target.closest?.('#prizes,#defaultPrize,#stageViews')){e.preventDefault();spin()}});
function syncResultsButton(){
 const button=$('#resultsFull');
 if(!button)return;
 const on=$('#results').classList.contains('presenting');
 button.textContent=on?'Thoát toàn màn hình':'Toàn màn hình';
 button.setAttribute('aria-pressed',String(on));
}
function closeResultsScreen(){
 $('#results').classList.remove('presenting');
 syncResultsButton();
}
async function toggleResultsScreen(){
 const panel=$('#results');
 if(panel.classList.contains('presenting')){
   closeResultsScreen();
   if(document.fullscreenElement===panel)await document.exitFullscreen().catch(()=>{});
   return;
 }
 panel.classList.add('presenting');panel.scrollTop=0;syncResultsButton();
 // The fixed layout also supports browsers that restrict native fullscreen.
 try{await panel.requestFullscreen()}catch{}
}
document.addEventListener('fullscreenchange',()=>{
 if(document.fullscreenElement!==$('#results'))closeResultsScreen();
});
function results(){
 const headers=['Giải thưởng','Mã trúng','Khách hàng','Điện thoại','Phần quà'];
 const winners=[...state.prizes].reverse().flatMap(p=>state.log
   .filter(x=>x.id===p.id&&x.status==='valid')
   .map(x=>({cells:[x.prize,x.code,x.name,mask(x.phone),x.gift],photo:x.giftImage||imageFor(p,x.gift)})));
 const body=winners.map(({cells,photo})=>'<tr>'+cells.slice(0,4).map(value=>'<td>'+esc(value)+'</td>').join('')+
   '<td><div class="resultGift"><img class="thumb" src="'+esc(photo)+'" alt=""><span>'+esc(cells[4])+'</span></div></td></tr>').join('');
 $('#results').innerHTML='<div class="resultsHeading"><h2>Danh sách trúng thưởng</h2><button id="resultsFull" type="button">Toàn màn hình</button></div><p class="muted">Tân Gia Vinh Hoa · JORGER · 21/12/2026</p>'+
   '<div class="toolbar"><button id="ex">Xuất Excel</button><button id="csv">Xuất CSV</button><button id="pdf">In / Lưu PDF</button></div>'+
   '<div class="scroll"><table class="resultTable"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
   (body||'<tr><td colspan="5">Chưa có khách hàng được xác nhận trúng thưởng.</td></tr>')+'</tbody></table></div>';
 paginateRows($('#results'),'tbody tr',7);
 const exportRows=[headers,...winners.map(x=>x.cells)];
 $('#ex').onclick=()=>excelExport(exportRows);
 $('#csv').onclick=()=>csvExport('Ket-qua-JORGER.csv',exportRows);
 $('#pdf').onclick=()=>print();
 $('#resultsFull').onclick=toggleResultsScreen;syncResultsButton();
}
function edit(title,fields,submit){$('#mt').textContent=title;$('#fields').innerHTML=fields.map(([id,label,type,value,required])=>'<label class="field">'+esc(label)+'<input name="'+id+'" type="'+type+'" '+(required?'required ':'')+'value="'+esc(value)+'"></label>').join('');$('#form').onsubmit=e=>{e.preventDefault();if(e.submitter?.value==='cancel'){$('#modal').close();return}try{const v=Object.fromEntries(new FormData(e.target));submit(v);$('#modal').close()}catch(err){alert(err.message)}};$('#modal').showModal()}
function admin(){const root=$('#admin');if(!auth){root.innerHTML='<h2>Đăng nhập quản trị</h2><form id="login" class="toolbar"><input type="password" required aria-label="Mật khẩu" placeholder="Mật khẩu quản trị" autocomplete="current-password"><button class="gold">Đăng nhập</button></form>';$('#login').onsubmit=e=>{e.preventDefault();if($('#login input').value!==state.settings.password){alert('Mật khẩu chưa đúng.');return}auth=true;admin()};return}
 root.innerHTML='<div class="panelTop"><h2>Quản trị chương trình</h2><button id="logout">Đăng xuất</button></div><div class="toolbar">'+[['people','Khách hàng'],['awards','Giải thưởng'],['winners','Kết quả'],['config','Cài đặt và sao lưu']].map(([k,v])=>'<button data-tab="'+k+'" class="'+(k===tab?'gold':'')+'">'+v+'</button>').join('')+'</div><div id="body"></div>';$('#logout').onclick=()=>{auth=false;admin()};root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;admin()});({people:peoplePage,awards:awardPage,winners:adminResults,config:configPage})[tab]()}
const customerTypes=[['homeowner','Chủ nhà'],['dealer','Xưởng sản xuất/Đại lý']];
function typeFlag(value){
 const v=String(value??'').trim().toLowerCase();
 if(['','0','false','không'].includes(v))return false;
 if(['1','true','x','có','on'].includes(v))return true;
 throw Error('Nhóm khách hàng cần ghi Có, Không hoặc để trống.');
}
function cleanPerson(x,requireGroup=false){const homeowner=typeFlag(x.homeowner),dealer=typeFlag(x.dealer);if(requireGroup&&homeowner===dealer)throw Error('Vui lòng chọn đúng một nhóm khách hàng.');const code=String(x.code??'').trim().toUpperCase(),phone=ph(x.phone??''),name=String(x.name??'').trim();if(!/^JG\d{3}$/.test(code))throw Error('Mã phải có dạng JG000 đến JG999, ví dụ JG007.');if(!name)throw Error('Thiếu họ tên.');if(!/^0\d{9,10}$/.test(phone))throw Error('Số điện thoại không hợp lệ.');return {code,name,phone,homeowner,dealer,address:String(x.address??'').trim(),...(x.project!==undefined?{project:String(x.project)}:{}),...(x.note!==undefined?{note:String(x.note)}:{})}}
const keys=['code','name','phone','address'];
const selectedCodes=new Set();
function adminResults(){
 const columns=['Giải thưởng','Phần quà','Mã số','Họ tên','Số điện thoại','Địa chỉ','Nhóm khách hàng','Thời gian quay'];
 const winners=state.log.filter(x=>x.status==='valid');
 const records=winners.map(x=>{
   const contact=state.people.find(p=>p.code===x.code&&p.phone===x.phone);
   const flags=x.homeowner!==undefined||x.dealer!==undefined?x:(contact||{});
   const groups=customerTypes.filter(([key])=>flags[key]);
   return [x.prize,x.gift,x.code,x.name,x.phone,x.address||contact?.address||'',groups.length===1?groups[0][1]:'Chưa xác định',time(x.at)];
 });
 const rows=records.map(([award,gift,code,name,phone,address,group],i)=>{
   const entry=winners[i];
   const prize=state.prizes.find(p=>p.id===entry.id);
   const photo=entry.giftImage||(prize&&imageFor(prize,entry.gift));
   const date=new Date(entry.at);
   return `<tr>
     <td><div class="awardCell">
       ${photo?'<img src="'+esc(photo)+'" alt="">':''}
       <div><strong>${esc(award)}</strong><small>${esc(gift)}</small></div>
     </div></td>
     <td><span class="winCode">${esc(code)}</span></td>
     <td><strong>${esc(name)}</strong><small>${esc(group)}</small></td>
     <td><span class="winPhone">${esc(phone)}</span><small>${esc(address||'Chưa có địa chỉ')}</small></td>
     <td><time>${date.toLocaleTimeString('vi-VN')}<small>${date.toLocaleDateString('vi-VN')}</small></time></td>
   </tr>`;
 }).join('');
 $('#body').innerHTML=`<section class="adminWinners">
   <div class="winnerTools">
     <h3>Kết quả trúng thưởng <span>${records.length} khách</span></h3>
     <button id="adminExcel" class="gold">Xuất Excel</button>
     <button id="adminCsv">Xuất CSV</button>
   </div>
   <div class="winScroll" tabindex="0" role="region" aria-label="Danh sách khách trúng thưởng">
     <table><thead><tr><th>Giải thưởng và quà</th><th>Mã trúng</th><th>Khách hàng</th><th>Điện thoại và địa chỉ</th><th>Thời gian quay</th></tr></thead>
     <tbody>${rows||'<tr><td colspan="5">Chưa có khách hàng được xác nhận trúng thưởng.</td></tr>'}</tbody></table>
   </div>
 </section>`;
 $('#adminExcel').onclick=()=>excelExport([columns,...records]);
 $('#adminCsv').onclick=()=>csvExport('Ket-qua-quan-tri-JORGER.csv',[columns,...records]);
}
function sampleCustomers(people,log){
 const used=[...people,...log],codes=new Set(used.map(x=>x.code)),phones=new Set(used.map(x=>x.phone));
 const available=Array.from({length:1000},(_,i)=>'JG'+String(i).padStart(3,'0')).filter(code=>!codes.has(code));
 if(available.length<50)throw Error('Chỉ còn '+available.length+' mã trống. Cần đủ 50 mã để thêm nhóm khách mẫu.');
 const pick=list=>list[randomIndex(list.length)];
 return Array.from({length:50},()=>{
   const code=available.splice(randomIndex(available.length),1)[0];
   const name=pick(['Nguyễn','Trần','Phạm','Lê','Võ','Đặng','Đỗ','Bùi'])+' '+pick(['Minh Anh','Đức Huy','Thanh Hà','Thu Trang','Hoàng Nam','Hải Yến','Ngọc Linh','Anh Tú','Gia Bảo','Quỳnh Chi','Thanh Tâm','Hữu Phúc']);
   let phone;do{phone='000'+String(randomIndex(10000000)).padStart(7,'0')}while(phones.has(phone));phones.add(phone);
   const homeowner=randomIndex(2)===0,address='Địa chỉ mẫu '+code.slice(2)+', '+pick(['Hà Nội','Đà Nẵng','Hải Phòng','Cần Thơ','TP. Hồ Chí Minh']);
   return {code,name,phone,address,homeowner,dealer:!homeowner};
 });
}
function peoplePage(){selectedCodes.clear();$('#body').innerHTML='<h3>Danh sách khách hàng · '+state.people.length+' mã</h3><p class="muted">Mã tham gia: JG000 – JG999.'+(state.people.some(x=>!/^JG\d{3}$/.test(x.code))?' Có mã cũ chưa thể quy đổi. Hãy rà soát trước khi quay.':'')+'</p><div class="toolbar"><button id="add">Thêm khách hàng</button><button id="demo50">Thêm 50 khách mẫu</button><button id="import">Nhập Excel / CSV</button><button id="sample">Tải mẫu CSV</button><input hidden type="file" id="file" accept=".csv,.xlsx"></div><input id="search" placeholder="Tìm mã, họ tên, điện thoại" aria-label="Tìm khách hàng"><div id="listing"></div>';$('#search').value=search;$('#search').oninput=e=>{search=e.target.value;offset=0;selectedCodes.clear();listing()};$('#add').onclick=()=>personForm();$('#demo50').onclick=()=>{try{state.people.unshift(...sampleCustomers(state.people,state.log));save();search='';offset=0;admin();alert('Đã thêm 50 khách mẫu.')}catch(err){alert(err.message)}};$('#sample').onclick=()=>csvExport('Mau-khach-hang.csv',[headers.concat(customerTypes.map(t=>t[1])),['JG123','Nguyễn Minh Anh','0900000123','12 Nguyễn Du, Hà Nội','Có','Không']]);$('#import').onclick=()=>$('#file').click();$('#file').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;const data=/\.xlsx$/i.test(file.name)?await workbookRows(file):csvRows(await file.text());importRows(data);save();admin()}catch(err){alert(err.message)}finally{e.target.value=''}};listing()}
function importRows(data){const norm=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d'),h=data[0]?.map(norm)||[],idx=headers.map(x=>h.indexOf(norm(x)));if(idx.slice(0,3).some(i=>i<0))throw Error('Thiếu cột. Dùng đúng tiêu đề trong tệp mẫu.');const seen=new Set(state.people.map(x=>x.code)),incoming=[],errors=[];data.slice(1).forEach((row,i)=>{if(!row.some(x=>String(x??'').trim()))return;try{const values=Object.fromEntries(keys.map((k,j)=>[k,row[idx[j]]]));
 for(const [field,title] of [...customerTypes,['project','Tên công trình'],['note','Ghi chú']]){const col=h.indexOf(norm(title));if(col>=0)values[field]=row[col]}
 const p=cleanPerson(values,true);if(seen.has(p.code))throw Error('Trùng mã '+p.code);incoming.push(p);seen.add(p.code)}catch(err){errors.push('Dòng '+(i+2)+': '+err.message)}});if(errors.length)throw Error('Chưa nhập dữ liệu. '+errors.length+' dòng lỗi.\n'+errors.slice(0,30).join('\n'));if(!incoming.length)throw Error('Tệp không có khách hàng.');state.people.push(...incoming);offset=0;search=''}
function listing(){const pageSize=matchMedia("(min-width:901px)").matches?6:50;const term=search.trim().toLocaleLowerCase('vi'),filtered=state.people.filter(p=>[p.code,p.name,p.phone].some(x=>x.toLocaleLowerCase('vi').includes(term)));offset=Math.min(Math.floor(offset/pageSize)*pageSize,Math.max(0,Math.floor((filtered.length-1)/pageSize)*pageSize));$('#listing').innerHTML='<div class="toolbar selectionBar"><label><input type="checkbox" id="pickAll"> Chọn tất cả ('+filtered.length+')</label><button id="deletePicked">Xóa đã chọn</button></div><div class="scroll"><table><tr><th scope="col">Chọn</th>'+headers.concat('Nhóm khách hàng','Thao tác').map(s=>'<th>'+s+'</th>').join('')+'</tr>'+filtered.slice(offset,offset+pageSize).map(x=>'<tr><td><input type="checkbox" data-pick="'+esc(x.code)+'" aria-label="Chọn '+esc(x.code)+'" '+(selectedCodes.has(x.code)?'checked':'')+'></td>'+keys.map(k=>'<td>'+esc(x[k])+'</td>').join('')+'<td>'+(x.homeowner===x.dealer?'Chưa xác định':customerTypes.find(([k])=>x[k])?.[1]||'Chưa xác định')+'</td><td><button data-edit="'+esc(x.code)+'">Sửa</button> <button data-del="'+esc(x.code)+'">Xóa</button></td></tr>').join('')+'</table></div><div class="toolbar"><button id="prev">Trang trước</button><span>'+ (filtered.length?offset+1:0)+'–'+Math.min(offset+pageSize,filtered.length)+' / '+filtered.length+'</span><button id="next">Trang sau</button></div>';
 const all=$('#pickAll'),remove=$('#deletePicked');
 function updateSelection(){
   const count=selectedCodes.size;
   all.disabled=!filtered.length;
   all.checked=count>0&&count===filtered.length;
   all.indeterminate=count>0&&count<filtered.length;
   remove.disabled=!count;remove.textContent='Xóa đã chọn ('+count+')';
 }
 all.onchange=()=>{
   selectedCodes.clear();
   if(all.checked)filtered.forEach(p=>selectedCodes.add(p.code));
   listing();
 };
 document.querySelectorAll('[data-pick]').forEach(box=>box.onchange=()=>{
   if(box.checked)selectedCodes.add(box.dataset.pick);else selectedCodes.delete(box.dataset.pick);
   updateSelection();
 });
 remove.onclick=()=>{
   if(!selectedCodes.size||!confirm('Xóa '+selectedCodes.size+' khách hàng đã chọn khỏi danh sách tham gia?'))return;
   state.people=state.people.filter(p=>!selectedCodes.has(p.code));
   save();admin();
 };
 updateSelection();
 $('#prev').disabled=offset===0;$('#next').disabled=offset+pageSize>=filtered.length;$('#next').onclick=()=>{offset+=pageSize;listing()};$('#prev').onclick=()=>{offset-=pageSize;listing()};document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>personForm(state.people.find(x=>x.code===b.dataset.edit)));document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{if(confirm('Xóa mã '+b.dataset.del+' khỏi danh sách?')){state.people=state.people.filter(x=>x.code!==b.dataset.del);save();admin()}})}
function personForm(old){edit(old?'Sửa khách hàng':'Thêm khách hàng',keys.map((k,i)=>[k,headers[i],'text',old?.[k]||'',i<3]),v=>{const p=cleanPerson({...v,homeowner:v.group==='homeowner',dealer:v.group==='dealer'},true);if(state.people.some(x=>x!==old&&x.code===p.code))throw Error('Mã đã tồn tại.');if(old&&state.log.some(x=>x.code===old.code)&&(p.code!==old.code||p.phone!==old.phone))throw Error('Mã đã có nhật ký. Giữ nguyên mã và điện thoại.');if(old)Object.assign(old,p);else state.people.push(p);save();admin()});
 $('#fields').insertAdjacentHTML('beforeend','<fieldset class="customerTypes"><legend>Nhóm khách hàng</legend>'+customerTypes.map(([key,label])=>'<label><input type="radio" required name="group" value="'+key+'" '+(old?.[key]&&!(old.homeowner&&old.dealer)?'checked':'')+'> '+label+'</label>').join('')+'</fieldset>');
}
async function picture(file){if(!file)return '';if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error('Chọn ảnh PNG, JPG hoặc WebP.');const img=await createImageBitmap(file),scale=Math.min(1,600/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,img.width*scale);c.height=Math.max(1,img.height*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();return c.toDataURL('image/webp',.84)}
const drawGroups=[['all','Tất cả khách hàng'],...customerTypes,['codes','Theo danh sách mã']];
function groupName(prize){
 return drawGroups.find(([key])=>key===(prize.group||'all'))?.[1]||'Chưa xác định';
}
function groupPicker(prize,index){
 const locked=pending()?'disabled':'';
 const option=([key,label])=>{
   const count=eligible({...prize,group:key}).length;
   const suffix=key==='codes'&&!prize.allowedCodes?'':' · '+count+' mã';
   return '<option value="'+key+'" '+(key===(prize.group||'all')?'selected':'')+'>'+label+suffix+'</option>';
 };
 const editList=prize.group==='codes'?'<button type="button" data-list="'+index+'" '+locked+'>Sửa danh sách mã</button>':'';
 return '<div class="drawGroup"><label for="group-'+index+'">Đối tượng quay</label><select id="group-'+index+'" data-group="'+index+'" '+locked+'>'+
   option(drawGroups[0])+'<optgroup label="Theo nhóm khách hàng">'+customerTypes.map(option).join('')+'</optgroup>'+option(drawGroups.at(-1))+'</select>'+editList+'</div>';
}
function parseCodeList(text){
 const codes=text.toUpperCase().split(/[\s,;]+/).filter(Boolean);
 const registered=new Set(state.people.map(person=>person.code));
 const unique=new Set();
 if(!codes.length)throw Error('Vui lòng nhập danh sách mã.');
 for(const code of codes){
   if(!/^JG\d{3}$/.test(code))throw Error('Sai định dạng mã: '+code);
   if(!registered.has(code))throw Error('Chưa có khách hàng mang mã '+code+'.');
   if(unique.has(code))throw Error('Trùng mã '+code+'.');
   unique.add(code);
 }
 return codes;
}
function editCodeList(prize){
 edit('Danh sách mã · '+prize.name,[],values=>{
   if(pending()||!state.prizes.includes(prize))throw Error('Dữ liệu đã thay đổi. Vui lòng mở lại danh sách.');
   const codes=parseCodeList(values.codes);
   if(!eligible({...prize,group:'codes',allowedCodes:codes}).length)throw Error('Danh sách đã hết mã đủ điều kiện.');
   prize.allowedCodes=codes;
   prize.group='codes';
   trialEntry=null;
   save();render();
 });
 $('#fields').innerHTML='<label class="field">Mã tham gia<textarea name="codes" rows="6" required placeholder="JG001, JG025, JG168"></textarea></label><p class="muted">Ngăn cách mã bằng dấu phẩy, khoảng trắng hoặc xuống dòng. Mã đã trúng hoặc bị loại sẽ được bỏ qua.</p><p id="codeCount" aria-live="polite"></p>';
 const input=$('#fields textarea');
 input.value=(prize.allowedCodes||[]).join(', ');
 input.oninput=()=>{
   try{
     const allowedCodes=parseCodeList(input.value);
     const count=eligible({...prize,group:'codes',allowedCodes}).length;
     $('#codeCount').textContent=count+' / '+allowedCodes.length+' mã đủ điều kiện';
   }catch(error){$('#codeCount').textContent=error.message}
 };
 input.oninput();input.focus();
}
function awardPage(){$('#body').innerHTML='<h3>Thứ tự quay và phần quà</h3><div class="awardList">'+state.prizes.map((p,i)=>'<div class="prize"><img class="thumb" src="'+esc(p.img)+'" alt=""><div><h4>'+esc(p.name)+'</h4><p>'+(p.qty===1?'':p.qty+' giải · ')+esc(p.gift)+'</p><button data-pr="'+i+'">Chỉnh sửa</button> <button data-up="'+i+'" '+(i?'':'disabled')+'>Lên trước</button></div>'+groupPicker(p,i)+'</div>').join('')+'</div>';
 const locked=()=>{if(pending()){alert('Hãy xử lý lượt đang chờ xác nhận trước khi sửa giải.');return true}return false};
 document.querySelectorAll('[data-group]').forEach(select=>{
   select.onchange=()=>{
     if(locked())return;
     const prize=state.prizes[Number(select.dataset.group)];
     if(select.value==='codes'){
       select.value=prize.group||'all';
       editCodeList(prize);
       return;
     }
     prize.group=select.value;
     trialEntry=null;
     save();render();
   };
 });
 document.querySelectorAll('[data-list]').forEach(button=>{
   button.onclick=()=>{if(!locked())editCodeList(state.prizes[Number(button.dataset.list)])};
 });
 document.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{if(locked())return;const i=+b.dataset.up;[state.prizes[i-1],state.prizes[i]]=[state.prizes[i],state.prizes[i-1]];save();render()});
 document.querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>{if(locked())return;const p=state.prizes[+b.dataset.pr];edit('Chỉnh sửa '+p.name,[['name','Tên giải','text',p.name,true],['qty','Số lượng','number',p.qty,true],['gift','Phần quà','text',p.gift,true]],v=>{const qty=Number(v.qty);if(!Number.isInteger(qty)||qty<Math.max(1,wins(p.id))||qty>999)throw Error('Số lượng phải từ 1 đến 999 và đủ cho các giải đã trao.');Object.assign(p,{name:v.name.trim(),qty,gift:v.gift.trim(),notes:$('#giftNotes').value.split('\n').map(s=>s.trim())});save();render()});
 $('#fields').insertAdjacentHTML('beforeend','<label class="field">Quà từng lượt (mỗi dòng một lượt)<textarea id="giftNotes" rows="3">'+esc(p.notes.join('\n'))+'</textarea></label><label class="field">Ảnh quà mới<input type="file" id="prPic" accept="image/jpeg,image/png,image/webp"></label>');
 let newPic='';$('#prPic').onchange=async e=>{const ok=$('#form button[value=ok]');ok.disabled=true;try{newPic=await picture(e.target.files[0])}catch(err){alert(err.message)}finally{ok.disabled=false}};
 const submit=$('#form').onsubmit;$('#form').onsubmit=e=>{const before=p.img;if(e.submitter?.value==='ok'&&newPic)p.img=newPic;submit(e);if($('#modal').open)p.img=before}
 })}
function validateBackup(s){const fail=()=>{throw Error('Bản sao lưu sai định dạng hoặc có dữ liệu mâu thuẫn.')};if(s?.version!==1||!Array.isArray(s.people)||!Array.isArray(s.prizes)||!s.prizes.length||!Array.isArray(s.log)||!s.settings)fail();migrateTickets(s);const seen=new Set();s.people=s.people.map(x=>{const p=cleanPerson(x);if(seen.has(p.code))fail();seen.add(p.code);return p});const ids=new Set(),codes=new Set();const img=x=>/^assets\/(fan|coffee|robot|gold|phone)\.webp$|^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(x);
 for(const p of s.prizes){
 if(p.allowedCodes!==undefined&&(!Array.isArray(p.allowedCodes)||p.allowedCodes.some(code=>typeof code!=='string'||!/^JG\d{3}$/.test(code))||new Set(p.allowedCodes).size!==p.allowedCodes.length))fail();
 if(p.group==='codes'&&!p.allowedCodes?.length)fail();
 if(p.group!==undefined&&!drawGroups.some(([key])=>key===p.group))fail();if(typeof p.id!=='string'||ids.has(p.id)||!p.name||!p.gift||!Array.isArray(p.notes)||p.notes.some(n=>typeof n!=='string')||!Number.isInteger(p.qty)||p.qty<1||!img(p.img))fail();ids.add(p.id)}
 for(const r of s.log){if(!ids.has(r.id)||!['pending','valid','absent'].includes(r.status)||codes.has(r.code)||!Number.isFinite(Date.parse(r.at))||!r.prize||!r.gift)fail();cleanPerson(r);codes.add(r.code)}const set=s.settings;if(s.log.filter(r=>r.status==='pending').length>1||s.prizes.some(p=>s.log.filter(r=>r.id===p.id&&r.status!=='absent').length>p.qty)||!validSeconds(set.seconds)||typeof set.password!=='string'||!set.password||typeof set.sound!=='boolean'||!/^#[0-9a-f]{6}$/i.test(set.color)||(set.logo&&!img(set.logo)))fail();splitAwards(s);return s}
function validSeconds(seconds){
 return Number.isSafeInteger(seconds*1000)&&Number.isInteger(seconds)&&seconds>=1;
}
function configPage(){const s=state.settings;$('#body').innerHTML='<h3>Cài đặt trình chiếu</h3><form id="cfg"><label class="field">Thời gian quay (giây)<input name="seconds" type="number" min="1" step="1" required value="'+s.seconds+'"></label><p>Mỗi mã JG chỉ được trúng một lần.</p><p><label><input name="sound" type="checkbox" '+(s.sound?'checked':'')+'> Bật âm thanh</label></p><label class="field">Màu ánh sáng sân khấu<input name="color" type="color" value="'+esc(s.color)+'"></label><label class="field">Logo thương hiệu<input name="logo" type="file" accept="image/png,image/jpeg,image/webp"></label><label class="field">Đổi mật khẩu<input name="password" type="password" placeholder="Để trống để giữ mật khẩu"></label><button class="gold">Lưu cài đặt</button></form><h3>Sao lưu và khôi phục</h3><div class="toolbar"><button id="backup">Sao lưu JSON</button><button id="restore">Khôi phục JSON</button><input id="restoreFile" hidden type="file" accept=".json"></div><h3>Đặt lại chương trình</h3><div class="toolbar"><button id="resetDraw">Đặt lại kết quả quay</button><button id="reset">Xóa khách hàng và kết quả</button></div>';
 $('#cfg').onsubmit=async e=>{e.preventDefault();const f=e.target.elements;try{
 const seconds=Number(f.seconds.value);
 if(!validSeconds(seconds))throw Error('Nhập số giây nguyên dương trong phạm vi hỗ trợ.');
 const logo=await picture(f.logo.files[0]);Object.assign(s,{seconds,sound:f.sound.checked,color:f.color.value,logo:logo||s.logo,password:f.password.value||s.password});save();render();alert('Đã lưu cài đặt.')}catch(err){alert(err.message)}};
 $('#backup').onclick=()=>download('JORGER-sao-luu-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(state,null,2),'application/json');$('#restore').onclick=()=>$('#restoreFile').click();$('#restoreFile').onchange=async e=>{try{const incoming=validateBackup(readDraw(await e.target.files[0].text()));if(confirm('Thay toàn bộ dữ liệu hiện tại bằng bản sao lưu?')){state=incoming;save();auth=false;render()}}catch(err){alert(err.message)}};
 $('#resetDraw').disabled=state.log.length===0;
 $('#resetDraw').onclick=()=>{
   if(!confirm('Xóa kết quả và nhật ký của tất cả lượt quay, kể cả mã vắng mặt và lượt chờ xác nhận? Các mã trong danh sách sẽ được tham gia lại.'))return;
   if(prompt('Nhập XÓA để xác nhận đặt lại kết quả quay.')!=='XÓA')return;
   state.log=[];state.selectedPrize='';
   save();
   render();
   alert('Đã đặt lại kết quả. Bạn có thể bắt đầu từ lượt quay đầu tiên.');
 };
 $('#reset').onclick=()=>{if(!confirm('Xóa toàn bộ khách hàng và lịch sử quay để bắt đầu buổi mới?'))return;if(prompt('Nhập XÓA để xác nhận lần hai.')!=='XÓA')return;state.people=[];state.log=[];state.selectedPrize='';save();render()}}
window.addEventListener('storage',e=>{if(e.key!==key||!e.newValue)return;state=readDraw(e.newValue);if(!rolling)render()});render();
