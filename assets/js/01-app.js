(function(){
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const store={get(k,d){try{const v=localStorage.getItem('hc_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('hc_'+k,JSON.stringify(v))}catch(e){}}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const rupee=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- AI judge ---------- */
let aiOn=false;
const samplePromise=(window.claude&&window.claude.use?window.claude.use('sample'):Promise.resolve(null)).catch(()=>null);
function setAI(on){aiOn=on;$('#aiPill').classList.toggle('on',on);$('#aiText').textContent=on?'AI judge online':'Offline judge mode';}
/* AI backend: Claude inside the artifact viewer, or /api/judge (Gemini) when hosted on Vercel */
const onWeb=/^https?:$/.test(location.protocol);
const aiReady=samplePromise.then(async s=>{
  if(s) return 'claude';
  if(!onWeb) return null;
  try{const r=await fetch('/api/judge');if(!r.ok)return null;const j=await r.json();return j&&j.configured?'api':null;}catch(e){return null;}
}).then(m=>{setAI(!!m);return m;});
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);
  img.onload=()=>{const k=Math.min(1,1024/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.82));};
  img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('bad image'));};img.src=u;});}
async function askJudge(prompt,{images,fresh}={}){
  const mode=await aiReady; if(!mode) return null;
  if(mode==='api'){
    try{const body={prompt};if(images)body.image=await shrink(images);
      const r=await fetch('/api/judge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(r.status===429){toast('Judge thak gaye 😮‍💨 thodi der baad try karo');return null;}
      if(!r.ok) throw new Error('api '+r.status); return await r.json();
    }catch(e){toast('Network ka jhol, offline judge se kaam chalate hain');return null;}
  }
  const s=await samplePromise; if(!s) return null;
  const opts={modelTier:'quick'}; if(fresh) opts.cache=false;
  if(images){const lim=await s.limits().catch(()=>null); if(lim&&lim.images) opts.images=images;}
  try{return await s.json(prompt,opts);}
  catch(e){
    const c=e&&e.code;
    if(c==='not_granted'||c==='sampling_disabled'||c==='not_declared'||c==='capability_disabled'){setAI(false);toast('AI judge chutti pe hai, offline judge faisla dega');}
    else if(c==='rate_limited') toast('Judge thak gaye 😮‍💨 thodi der baad try karo');
    else if(c==='refused') toast('Judge ne case reject kar diya, kuch aur likho');
    else if(c!=='cancelled') toast('Network ka jhol, offline judge se kaam chalate hain');
    return null;
  }
}
async function hasImageSupport(){if(await aiReady==='api')return true;const s=await samplePromise; if(!s) return false; const l=await s.limits().catch(()=>null); return !!(l&&l.images);}

/* ---------- sound / toast / confetti ---------- */
/* sound lab: packs are synthesized tone recipes [f1,f2,wave,vol,dur,delay]; custom uploads override a slot */
const snd=Object.assign({pack:'classic',vol:.8,names:{}},store.get('snd',{}));
let actx=null;const bufs={};
const PACKS={
  classic:{n:'🔔 Classic',d:'Clean pops',tap:[[500,900,'sine',.15,.08]],hit:[[150,45,'triangle',.4,.2]],win:[[392,1046,'square',.08,.4]]},
  vine:{n:'💥 Vine Boom',d:'Har click dramatic',tap:[[300,120,'sine',.25,.12]],hit:[[110,32,'sine',.9,.75],[55,30,'triangle',.5,.75]],win:[[110,32,'sine',.9,.6],[660,1320,'square',.06,.3,.15]]},
  horn:{n:'📯 Airhorn',d:'MLG energy',tap:[[880,880,'square',.06,.06]],hit:[[440,430,'sawtooth',.12,.5],[554,544,'sawtooth',.1,.5],[660,650,'sawtooth',.08,.5]],win:[[440,440,'sawtooth',.1,.18],[440,440,'sawtooth',.1,.18,.22],[660,660,'sawtooth',.1,.5,.44]]},
  arcade:{n:'👾 8-bit',d:'Retro game feels',tap:[[660,1320,'square',.08,.06]],hit:[[200,60,'square',.12,.25]],win:[[523,523,'square',.08,.1],[659,659,'square',.08,.1,.1],[784,784,'square',.08,.1,.2],[1046,1046,'square',.08,.3,.3]]},
  bruh:{n:'😐 Bruh',d:'Low effort sigh',tap:[[220,170,'triangle',.2,.1]],hit:[[160,80,'sawtooth',.25,.45]],win:[[180,90,'sawtooth',.2,.3],[180,260,'sawtooth',.2,.35,.3]]},
  silent:{n:'🤫 Silent',d:'Library mode',tap:[],hit:[],win:[]}
};
const SLOTS=[['tap','Tap / click','Har button'],['hit','Gavel + stamp','Verdict ka dhamaka'],['win','Jeet / confetti','Level up, achievements']];
function ctx(){actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();return actx;}
function tone(a,[f1,f2,ty,v,d,del=0]){const t=a.currentTime+del,o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.type=ty;
  o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);g.gain.setValueAtTime(Math.max(.0002,v*snd.vol),t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.05);}
function b64buf(u){const s=atob(u.split(',')[1]);const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer;}
async function loadSlot(slot,ab){try{bufs[slot]=await ctx().decodeAudioData(ab);return true;}catch(e){delete bufs[slot];return false;}}
let interacted=false;addEventListener('pointerdown',()=>{interacted=true;},{once:true,capture:true});addEventListener('keydown',()=>{interacted=true;},{once:true,capture:true});
function playSlot(slot,tick){
  if(!interacted||(snd.pack==='silent'&&!bufs[slot])) return;
  try{const a=ctx();
    if(bufs[slot]&&!tick){const s=a.createBufferSource(),g=a.createGain();s.buffer=bufs[slot];g.gain.value=snd.vol;s.connect(g);g.connect(a.destination);s.start();return;}
    (PACKS[snd.pack]||PACKS.classic)[slot].forEach(r=>tone(a,tick?[r[0],r[1],r[2],r[3]*.6,.03]:r));
  }catch(e){}
}
function sfx(kind){playSlot({pop:'tap',tick:'tap',thud:'hit',stamp:'hit',win:'win'}[kind]||'tap',kind==='tick');}
function saveSnd(){const keep={pack:snd.pack,vol:snd.vol,names:snd.names};SLOTS.forEach(([k])=>{if(snd['c_'+k])keep['c_'+k]=snd['c_'+k];});
  try{localStorage.setItem('hc_snd',JSON.stringify(keep));}catch(e){toast('Browser storage full, sound sirf is session mein chalega');}}
SLOTS.forEach(([k])=>{if(snd['c_'+k]){try{const ab=b64buf(snd['c_'+k]);const once=()=>{loadSlot(k,ab);removeEventListener('pointerdown',once);};addEventListener('pointerdown',once);}catch(e){}}});
function renderSound(){
  const P=$('#packs');P.textContent='';
  Object.entries(PACKS).forEach(([id,p])=>{const b=document.createElement('button');b.type='button';b.className='pack';b.setAttribute('aria-pressed',snd.pack===id?'true':'false');
    const t=document.createElement('span');t.textContent=p.n;const d=document.createElement('small');d.textContent=p.d;b.append(t,d);
    b.addEventListener('click',()=>{snd.pack=id;saveSnd();renderSound();playSlot('hit');});P.appendChild(b);});
  $('#vol').value=snd.vol;
  const S=$('#slots');S.textContent='';
  SLOTS.forEach(([k,name,desc])=>{
    const row=document.createElement('div');row.className='slot';
    const info=document.createElement('div');const b=document.createElement('b');b.textContent=name;const sm=document.createElement('small');sm.textContent=bufs[k]?('🎵 '+(snd.names[k]||'custom sound')):desc+' · pack wala sound';info.append(b,sm);
    const inp=document.createElement('input');inp.type='file';inp.accept='audio/*';inp.className='sr';inp.id='snd-'+k;
    const btns=document.createElement('div');btns.className='slot-btns';
    const up=document.createElement('label');up.className='btn sun sm';up.htmlFor=inp.id;up.textContent='⬆️ Upload';
    const test=document.createElement('button');test.type='button';test.className='btn white sm';test.textContent='▶️ Test';test.addEventListener('click',()=>playSlot(k));
    const rs=document.createElement('button');rs.type='button';rs.className='btn white sm';rs.textContent='↺ Reset';rs.hidden=!bufs[k];
    rs.addEventListener('click',()=>{delete bufs[k];delete snd['c_'+k];delete snd.names[k];saveSnd();renderSound();toast(name+' wapas pack sound pe');});
    inp.addEventListener('change',()=>{const f=inp.files[0];if(!f)return;if(!/^audio\//.test(f.type)){toast('Audio file daalo bhai 🎵');return;}
      const r1=new FileReader();r1.onload=async()=>{const ok=await loadSlot(k,r1.result);if(!ok){toast('Ye file play nahi hui, mp3 ya wav try karo');return;}
        snd.names[k]=f.name;
        if(f.size<=800*1024){const r2=new FileReader();r2.onload=()=>{snd['c_'+k]=r2.result;saveSnd();};r2.readAsDataURL(f);}
        else{delete snd['c_'+k];toast('File badi hai: is session mein chalegi, save nahi hogi');}
        playSlot(k);renderSound();toast('🎧 '+name+' set ho gaya');if(window.RC)RC.bump('sound');};
      r1.readAsArrayBuffer(f);});
    btns.append(up,test,rs);row.append(info,btns,inp);S.appendChild(row);
  });
}
$('#vol').addEventListener('input',e=>{snd.vol=Number(e.target.value);saveSnd();});
$('#vol').addEventListener('change',()=>playSlot('tap'));
function openDrawer(o){$('#drawer').hidden=!o;$('#backdrop').hidden=!o;if(o){renderSound();$('#closeDrawer').focus();}else $('#soundBtn').focus();}
$('#soundBtn').addEventListener('click',()=>openDrawer(true));$('#closeDrawer').addEventListener('click',()=>openDrawer(false));$('#backdrop').addEventListener('click',()=>openDrawer(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#drawer').hidden)openDrawer(false);});
function toast(msg){const el=document.createElement('div');el.className='toast';el.textContent=msg;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),2800);}
function confetti(){
  if(reduced) return;
  const box=document.createElement('div');box.className='confetti';
  const cols=['#FF3D8B','#C8F23A','#8CDBFF','#FFD84D','#FFFFFF'];
  for(let i=0;i<46;i++){const p=document.createElement('i');p.style.left=Math.random()*100+'%';p.style.background=pick(cols);
    p.style.setProperty('--x',(Math.random()*200-100)+'px');p.style.setProperty('--r',(Math.random()*900-450)+'deg');p.style.setProperty('--d',(1.4+Math.random()*1.4)+'s');
    p.style.animationDelay=(Math.random()*.3)+'s';box.appendChild(p);}
  document.body.appendChild(box);setTimeout(()=>box.remove(),3400);
}
async function copyText(txt,okMsg,fallbackEl){
  try{await navigator.clipboard.writeText(txt);toast(okMsg);sfx('pop');}
  catch(e){if(fallbackEl){const r=document.createRange();r.selectNodeContents(fallbackEl);const s=getSelection();s.removeAllRanges();s.addRange(r);}toast('Auto-copy nahi hua, text select kar diya hai, khud copy karo');}
}

/* ---------- routing ---------- */
const views=['home','mess','room','wheel','ranks','me'];
function route(){
  let h=(location.hash||'#home').slice(1); if(h==='docket')h='ranks'; const v=views.includes(h)?h:'home';
  $$('.view').forEach(s=>s.classList.toggle('show',s.id==='view-'+v));
  $$('.tab').forEach(t=>t.toggleAttribute('aria-current',false));
  const cur=$('.tab[data-tab="'+v+'"]'); if(cur){cur.setAttribute('aria-current','page');cur.scrollIntoView({block:'nearest',inline:'nearest'});}
  if(v==='ranks'){renderDocket();RC.renderLB();}
  if(v==='home'){renderMini();RC.paint();}
  if(v==='wheel'){RC.renderTasks();RC.drawWheel(RC.angle);}
  if(v==='me') RC.renderMe();
  window.scrollTo({top:0,behavior:'instant'in window?'instant':'auto'});
}
addEventListener('hashchange',route);

/* ---------- hero: stickers + gavel ---------- */
$$('.sticker').forEach(el=>{
  let sx,sy,ox,oy,drag=false;
  el.addEventListener('pointerdown',e=>{drag=true;el.setPointerCapture(e.pointerId);sx=e.clientX;sy=e.clientY;ox=el.offsetLeft;oy=el.offsetTop;el.classList.add('grab');sfx('pop');});
  el.addEventListener('pointermove',e=>{if(!drag)return;const p=el.parentElement.getBoundingClientRect();
    const nx=Math.max(0,Math.min(p.width-el.offsetWidth,ox+e.clientX-sx)),ny=Math.max(0,Math.min(p.height-el.offsetHeight,oy+e.clientY-sy));
    el.style.left=nx+'px';el.style.top=ny+'px';});
  const end=()=>{drag=false;el.classList.remove('grab');};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
});
let bangs=0;
const orderLines=['Order! 🔨','Order! Order! 🔨🔨','Silence in the mess!','Warden aa jayega bhai','Objection sustained 😤','Court ki izzat karo','Haath dukh jayega 😭'];
$('#gavel').addEventListener('click',()=>{
  bangs++;const g=$('#gavel');g.classList.remove('bang');void g.offsetWidth;g.classList.add('bang');sfx('thud');
  $('.hero').classList.remove('shake');void $('.hero').offsetWidth;$('.hero').classList.add('shake');
  $('#orderCount').textContent=orderLines[Math.min(bangs-1,orderLines.length-1)]+'  ×'+bangs;
  if(bangs%10===0){confetti();sfx('win');toast(bangs+' baar gavel?! Tum judge banne layak ho 👨‍⚖️');}
  RC.bump('gavel');
});

/* ---------- ticker + memes ---------- */
const heads=['Room 214 mein AC 16°C pe, case pending','Mess mein paneer dekha gaya, students shocked','Wi-Fi phir gaya, poora hostel terrace pe','Aman ne Maggi chori kabool ki, saza: 2 packet wapas','Sunday rajma ne mess ki izzat bachayi','Laundry ka pahaad ab Mount Everest se uncha','Roommate ne charger "bas 5 min" ke liye liya, 3 din ho gaye'];
const tk=$('#ticker');[...heads,...heads].forEach(h=>{const s=document.createElement('span');const b=document.createElement('b');b.textContent='BREAKING';s.append(b,h);tk.appendChild(s);});
/* GC leaks: fake hostel group-chat screenshots that type themselves out */
const leaks=[
  {t:'Wing 3 Official',av:'🚪',m:[['Aman','kisi ke paas extra Maggi hai?'],['Rahul','nahi bhai'],['Aman','toh mere drawer se 4 packet kaun le gaya 🤨'],['Rahul','seen ✓✓'],['You','Room Court mein milte hain ⚖️','r']]},
  {t:'Room 214 🛏️',av:'💡',m:[['Roomie','bhai light band kar de'],['You','2 min','r'],['Roomie','ye tune 1:15 pe bola tha'],['You','abhi 2:58 hua hai, 2 min hi toh hue','r'],['Roomie','wheel ghumega aaj 🎡']]},
  {t:'Mess Committee 🍛',av:'🥣',m:[['Mess Bhaiya','kal special hai'],['You','kya special?','r'],['Mess Bhaiya','dal'],['You','roz dal hi toh hoti hai','r'],['Mess Bhaiya','kal garam hogi 🔥']]},
  {t:'Hisaab Kitaab 💸',av:'💸',m:[['You','bhai ₹340 baaki hai Wi-Fi ka','r'],['Roomie','haan kal pakka'],['You','ye tune 14 Oct ko bhi bola tha','r'],['Roomie','maine kal pakka bola tha, date nahi boli 🧠']]},
  {t:'Hostel Fam 🏠',av:'🎂',m:[['Senior','aaj raat 12 baje terrace pe'],['You','kya hai bhaiya?','r'],['Senior','bday hai kisi ka'],['You','kiska?','r'],['Senior','pata nahi, cake dekh ke bataunga 🎂']]},
  {t:'Laundry Updates 👕',av:'👕',m:[['You','mere 3 t-shirt kisne pehne?','r'],['Roomie','kaunsi wali'],['You','jo tune abhi pehni hai','r'],['Roomie','ye toh mujhe gift mili thi'],['You','mere naam ke stitch ke saath?? 💀','r']]}
];
let li=-1,gcRun=0;
function playLeak(){
  li=(li+1)%leaks.length;const L=leaks[li],run=++gcRun,scr=$('#gcScreen');scr.textContent='';
  $('#gcTitle').textContent=L.t;$('#gcAv').textContent=L.av;$('#gcSub').textContent='GC leak #'+(li+1)+' · '+(20+li*7)+' members';
  $$('.gc-reacts .react span').forEach(s=>s.textContent=String(Math.floor(Math.random()*40)+3));
  let i=0;(function next(){
    if(run!==gcRun||i>=L.m.length)return;const [who,txt,side]=L.m[i++];
    const ty=el('div','typing');ty.innerHTML='<i></i><i></i><i></i>';if(side==='r')ty.style.alignSelf='flex-end';scr.appendChild(ty);
    setTimeout(()=>{if(run!==gcRun)return;ty.remove();const m=el('div','msg '+(side||'l'));if(side!=='r')m.appendChild(el('small',null,who));m.append(txt);scr.appendChild(m);sfx('tick');setTimeout(next,reduced?0:420);},reduced?0:650);
  })();
}
$('#gcNext').addEventListener('click',()=>{sfx('pop');playLeak();if(window.RC)RC.bump('leaks');});
$$('.gc-reacts .react').forEach(b=>b.addEventListener('click',()=>{const s=b.querySelector('span');s.textContent=String(Number(s.textContent)+1);sfx('pop');
  const r=b.getBoundingClientRect(),f=el('span','floaty',b.dataset.r);f.style.left=(r.left+r.width/2-14)+'px';f.style.top=(r.top-10)+'px';document.body.appendChild(f);setTimeout(()=>f.remove(),1000);}));
playLeak();

/* ---------- docket store ---------- */
const seed=[
  {id:'e1',type:'mess',head:'Paneer curry mein paneer missing',verdict:'GUILTY · 1.8/10',detail:'"Paneer ka sirf naam hai, kaam gravy ne kiya."',date:'Example',react:{skull:41,sob:18,fire:6},ex:true},
  {id:'e2',type:'room',head:'Room 214: AC 16°C ki jung',verdict:'Samjhauta · 50/50',detail:'"AC 24°C pe, kambal dono ka, jhagda khatam."',date:'Example',react:{skull:12,sob:9,fire:22},ex:true},
  {id:'e3',type:'mess',head:'Sunday rajma chawal',verdict:'INNOCENT · 8.4/10',detail:'"Mess ne aaj sabit kiya ki bhagwan hai."',date:'Example',react:{skull:2,sob:4,fire:57},ex:true}
];
let docket=store.get('docket',null)||seed.slice();
function saveDocket(){store.set('docket',docket);}
function addDocket(item){docket.unshift(Object.assign({id:'c'+Date.now(),date:new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short'}),react:{skull:0,sob:0,fire:0}},item));saveDocket();toast('Wall of Shame pe chipka diya 💀');sfx('stamp');RC.award(5,'Wall of Shame post');}
let filter='all';
$$('#filters .chip').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.f;$$('#filters .chip').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));renderDocket();sfx('pop');}));
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function renderDocket(){
  const g=$('#docketGrid');g.textContent='';
  const list=docket.filter(d=>filter==='all'||d.type===filter);
  if(!list.length){const c=el('div','card empty');c.append(el('div','v-head','Court khaali hai 🏟️'),el('p',null,'Pehla case file karo, record yahan aayega.'));g.appendChild(c);return;}
  list.forEach(d=>{
    const c=el('article','card d-card');
    const meta=el('div','d-meta');meta.append(el('span','badge '+d.type,d.type==='mess'?'MESS':'ROOM'),el('span',null,d.ex?'Example case':d.date));
    const reacts=el('div','reacts');
    [['skull','💀'],['sob','😭'],['fire','🔥']].forEach(([k,emo])=>{
      const b=el('button','react');b.type='button';b.setAttribute('aria-label',k+' reaction');
      const n=el('span',null,String(d.react[k]||0));b.append(emo,n);
      b.addEventListener('click',()=>{d.react[k]=(d.react[k]||0)+1;n.textContent=d.react[k];b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');saveDocket();sfx('pop');});
      reacts.appendChild(b);
    });
    c.append(meta,el('h3',null,d.head),el('div','label',d.verdict),el('p',null,d.detail),reacts);g.appendChild(c);
  });
}
function renderMini(){
  const m=$('#docketMini');m.textContent='';
  docket.slice(0,4).forEach(d=>{const r=el('div','row');const v=(d.verdict||'').split('·')[0].trim();
    const b=el('span','badge '+d.type,v||d.type);r.append(el('span',null,d.head),b);m.appendChild(r);});
}

/* ---------- MESS COURT ---------- */
const dishes=[['dal','🥣 Paani wali dal'],['paneer','🧀 Paneer-less paneer'],['rajma','🍛 Sunday rajma chawal'],['kaddu','🎃 Kaddu ki sabzi'],['poha','🍚 Poha + sev'],['egg','🥚 Raat ka anda curry']];
let dish='dal';
const dc=$('#dishChips');
dishes.forEach(([id,lab])=>{const b=el('button','chip pk',lab);b.type='button';b.setAttribute('aria-pressed',id===dish?'true':'false');
  b.addEventListener('click',()=>{dish=id;$$('#dishChips .chip').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));sfx('pop');});dc.appendChild(b);});
let messFile=null,previewURL=null;
function setPhoto(f){
  if(f&&!/^image\//.test(f.type)){toast('Sirf photo chalegi bhai');return;}
  messFile=f||null;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;
  const img=$('#messPreview');
  if(messFile){previewURL=URL.createObjectURL(messFile);img.src=previewURL;img.hidden=false;$('#clearPhoto').hidden=false;sfx('pop');
    hasImageSupport().then(ok=>{if(!ok&&aiOn)toast('Is view mein photo AI tak nahi jaayegi, dish + notes se faisla hoga');});}
  else{img.hidden=true;img.removeAttribute('src');$('#clearPhoto').hidden=true;$('#messFile').value='';}
}
$('#messFile').addEventListener('change',e=>setPhoto(e.target.files[0]));
$('#clearPhoto').addEventListener('click',()=>setPhoto(null));
const drop=$('#drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over');}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over');}));
drop.addEventListener('drop',e=>{const f=e.dataTransfer.files&&e.dataTransfer.files[0];if(f)setPhoto(f);});

const messLoading=['Judge dal mein paani naap rahe hain…','Roti ki strength test ho rahi hai…','Sabzi ki identity verify ho rahi hai…','Mess bhaiya ka bayaan liya ja raha hai…'];
const localRoasts={
  dal:['Is dal mein dal kam aur Ganga zyada hai. Isko soup bolke bhi bechoge toh refund maangenge.','Dal itni patli hai ki usme apna future saaf dikh raha hai, aur woh bhi bhookha hai.'],
  paneer:['Paneer ka sirf naam hai, kaam gravy kar rahi hai. Missing person report file karo.','Paneer dhoondhne mein Google Maps bhi fail ho gaya.'],
  rajma:['Aaj mess ne sabit kiya ki bhagwan hai. Rajma ne poore hafte ka paap dho diya.','Rajma chawal itna accha ki ghar ki yaad aa gayi, phir yaad aaya fees kitni hai.'],
  kaddu:['Kaddu ki sabzi dekh ke Maggi ne bhi aankh maari. Ye sabzi nahi, saza hai.','Kaddu ko plate pe dekh ke pet ne strike announce kar di.'],
  poha:['Poha theek hai, par sev ne akele poori team carry ki. MVP: sev.','Poha itna sookha ki paani ki bottle ne overtime kiya.'],
  egg:['Anda curry mein anda itna akela hai ki usko therapy chahiye.','Gravy mein anda nahi, anda mein ummeed dhoondh rahe hain.']
};
const dishName=()=>dishes.find(d=>d[0]===dish)[1].replace(/^\S+\s/,'');
function localMess(){
  const good=dish==='rajma';const score=good?+(7.5+Math.random()*2).toFixed(1):+(1+Math.random()*4).toFixed(1);
  const verdict=score>=7?'INNOCENT':score>=4.5?'BAIL':'GUILTY';
  const head=good?'Mess ne aaj dil jeet liya':pick(['Khaane ne court ka apmaan kiya','Ye thali nahi, saboot hai','Pet ne FIR likhwa di']);
  const charges=good?['Ghar jaisa swaad','Extra chawal','Zero complaints']:pick([['Swaad gayab','Namak ka ghotala','Thanda khaana'],['Rubber roti','Paani ki milawat','Identity crisis'],['Tel ka samundar','Mirchi attack','Portion chori']]);
  const complaint=good?`Respected Warden Sir/Ma'am,\n\nAaj ka ${dishName()} itna accha tha ki hum shikayat nahi, shukriya likh rahe hain. Mess bhaiya ko ek din ki chutti aur ek certificate diya jaaye. Kripya ye recipe roz follow karwayein.\n\nDhanyavaad,\nEk Khush Student`:`Respected Warden Sir/Ma'am,\n\nAaj ke ${dishName()} ne students ke dil aur pet dono tod diye. Swaad ka koi saboot nahi mila aur kai students ne Maggi ka sahara liya. Kripya mess committee ki emergency meeting bulayein aur khaane ki quality check karwayein.\n\nDhanyavaad,\nEk Bhookha Student`;
  return {score,verdict,headline:head,roast:pick(localRoasts[dish]),charges,complaint};
}
function cleanMess(r){
  if(!r||typeof r!=='object') return null;
  const score=Math.max(0,Math.min(10,Number(r.score)));if(!isFinite(score))return null;
  let v=String(r.verdict||'').toUpperCase();if(!['GUILTY','BAIL','INNOCENT'].includes(v))v=score>=7?'INNOCENT':score>=4.5?'BAIL':'GUILTY';
  const ch=Array.isArray(r.charges)?r.charges.slice(0,4).map(String):[];
  return {score:Math.round(score*10)/10,verdict:v,headline:String(r.headline||'Faisla aa gaya'),roast:String(r.roast||''),charges:ch,complaint:String(r.complaint||'')};
}
let lastMess=null,caseNo=48;
function countUp(node,to){
  if(reduced){node.textContent=to.toFixed(1);return;}
  const t0=performance.now(),dur=700;
  (function step(t){const k=Math.min(1,(t-t0)/dur);node.textContent=(to*(1-Math.pow(1-k,3))).toFixed(1);if(k<1)requestAnimationFrame(step);})(t0);
}
function stampIt(node,text,cls){node.className='stamp '+cls;node.textContent=text;void node.offsetWidth;node.classList.add('in');setTimeout(()=>sfx('stamp'),220);}
function renderMess(r,isAI){
  lastMess=r;$('#mvEx').textContent=isAI?'AI verdict':'Offline verdict';$('#mvCase').textContent='Case #0'+(caseNo++)+' · Verdict';
  countUp($('#mvScore'),r.score);$('#mvHead').textContent=r.headline;$('#mvRoast').textContent='"'+r.roast.replace(/^"|"$/g,'')+'"';
  const c=$('#mvCharges');c.textContent='';r.charges.forEach(x=>c.appendChild(el('span',null,x)));
  $('#mvLetter').textContent=r.complaint;
  stampIt($('#mvStamp'),r.verdict,r.verdict==='INNOCENT'?'g':r.verdict==='BAIL'?'b':'');
  if(r.verdict==='INNOCENT'){confetti();sfx('win');}
  RC.onMess(r);
}
async function runMess(fresh){
  const btns=[$('#messGo'),$('#messAgain')];btns.forEach(b=>b.disabled=true);
  const card=$('#messVerdict');card.classList.add('loading');let li=0;$('#messThinking').textContent=messLoading[0];
  const iv=setInterval(()=>{li++;$('#messThinking').textContent=messLoading[li%messLoading.length];},1400);
  if(innerWidth<900) card.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});
  const notes=$('#messNotes').value.trim().slice(0,300);
  const imgOK=messFile&&await hasImageSupport();
  const prompt=`You are "Justice Mess-ra", a savage but funny Gen-Z judge in an Indian college hostel who rates MESS FOOD. Write in Hinglish (Hindi words in Roman script mixed with English), short punchy meme-style lines. Roast only the food and the mess, never any real person, no slurs, keep it college-friendly.
Dish: ${dishName()}.
${imgOK?'A photo of the actual plate is attached; base the roast on what you see in it.':'No photo; judge from the dish name.'}
Student's extra testimony: ${notes||'none'}.
Be honest: if the food sounds/looks genuinely good, give a high score and an INNOCENT verdict.
Reply with only JSON: {"score": number 0-10 with one decimal, "verdict": "GUILTY" | "BAIL" | "INNOCENT", "headline": string (max 8 words, Hinglish), "roast": string (max 40 words, Hinglish), "charges": [3 strings, max 4 words each], "complaint": string (a formal-but-funny Hinglish complaint letter to the hostel warden, 60-90 words, starting "Respected Warden Sir/Ma'am," with blank lines between greeting, body and sign-off, signed "Ek Bhookha Student")}`;
  const raw=await askJudge(prompt,{images:imgOK?messFile:undefined,fresh});
  const r=cleanMess(raw);
  clearInterval(iv);card.classList.remove('loading');btns.forEach(b=>b.disabled=false);
  renderMess(r||localMess(),!!r);
}
$('#messForm').addEventListener('submit',e=>{e.preventDefault();sfx('thud');runMess(false);});
$('#messAgain').addEventListener('click',()=>{sfx('thud');runMess(true);});
$('#copyLetter').addEventListener('click',()=>copyText($('#mvLetter').textContent,'Letter copy ho gaya, warden ko bhejo 📨',$('#mvLetter')));
$('#messShame').addEventListener('click',()=>{const r=lastMess||{headline:$('#mvHead').textContent,verdict:'GUILTY',score:2.1,roast:$('#mvRoast').textContent.replace(/"/g,'')};
  addDocket({type:'mess',head:r.headline,verdict:r.verdict+' · '+r.score+'/10',detail:'"'+String(r.roast).replace(/^"|"$/g,'')+'"'});});

/* ---------- ROOM COURT ---------- */
const crimes=['💡 3AM tubelight','🍜 Maggi chori','😴 Kharrate','❄️ AC war (16°C)','🔌 Charger "bas 5 min"','👕 Kapdon ka pahaad','📞 2AM calls','🗑️ Room = kabaadkhana','⏰ 9 snooze alarm'];
let picked=new Set(['💡 3AM tubelight','⏰ 9 snooze alarm']);
const cc=$('#crimeChips');
crimes.forEach(c=>{const b=el('button','chip',c);b.type='button';b.setAttribute('aria-pressed',picked.has(c)?'true':'false');
  b.addEventListener('click',()=>{picked.has(c)?picked.delete(c):picked.add(c);b.setAttribute('aria-pressed',picked.has(c)?'true':'false');sfx('pop');});cc.appendChild(b);});
let mood='savage';
$$('#moodSeg button').forEach(b=>b.addEventListener('click',()=>{mood=b.dataset.mood;$$('#moodSeg button').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));sfx('pop');}));
const nm=()=>({a:$('#nameA').value.trim()||'Roomie A',b:$('#nameB').value.trim()||'Roomie B'});
function syncNames(){const n=nm();$('#labA').textContent=n.a;$('#labB').textContent=n.b;renderExp(false);settle();}
$('#nameA').addEventListener('input',syncNames);$('#nameB').addEventListener('input',syncNames);

let exps=[{item:'Maggi (12 packet)',amt:168,by:'A'},{item:'Wi-Fi recharge',amt:399,by:'B'},{item:'Doodh + bread',amt:96,by:'A'}];
function renderExp(focusLast){
  const L=$('#expList');L.textContent='';const n=nm();
  exps.forEach((x,i)=>{
    const row=el('div','exp');
    const it=el('input','input');it.value=x.item;it.placeholder='Kya liya?';it.id='exp-item-'+i;it.setAttribute('aria-label','Item');it.addEventListener('input',()=>{x.item=it.value;});
    const am=el('input','input');am.type='number';am.min='0';am.inputMode='numeric';am.value=x.amt;am.id='exp-amt-'+i;am.setAttribute('aria-label','Amount in rupees');am.addEventListener('input',()=>{x.amt=Math.max(0,Number(am.value)||0);settle();});
    const sel=el('select','input');sel.id='exp-by-'+i;sel.setAttribute('aria-label','Paid by');
    [['A',n.a],['B',n.b]].forEach(([v,l])=>{const o=el('option',null,l+' ne diya');o.value=v;if(x.by===v)o.selected=true;sel.appendChild(o);});
    sel.addEventListener('change',()=>{x.by=sel.value;settle();});
    const del=el('button','icon-btn','✕');del.type='button';del.setAttribute('aria-label','Remove expense');del.addEventListener('click',()=>{exps.splice(i,1);renderExp(false);settle();sfx('pop');});
    row.append(it,am,sel,del);L.appendChild(row);
  });
  if(focusLast){const f=$('#exp-item-'+(exps.length-1));if(f)f.focus();}
}
$('#addExp').addEventListener('click',()=>{exps.push({item:'',amt:0,by:'A'});renderExp(true);settle();sfx('pop');});
function calcSettle(){
  const n=nm();const total=exps.reduce((s,x)=>s+(Number(x.amt)||0),0);const paidA=exps.filter(x=>x.by==='A').reduce((s,x)=>s+(Number(x.amt)||0),0);
  const diff=paidA-total/2;
  if(Math.abs(diff)<1) return {text:'Hisaab barabar 🤝',amt:0,total};
  return diff>0?{text:`${n.b} → ${n.a} ko dega`,amt:diff,total}:{text:`${n.a} → ${n.b} ko dega`,amt:-diff,total};
}
function settle(){const s=calcSettle();$('#settleText').textContent=s.text+' · total '+rupee(s.total);$('#settleAmt').textContent=rupee(s.amt);}
renderExp(false);settle();(function(){const s=calcSettle();$('#rvSettleText').textContent=s.text;$('#rvSettleAmt').textContent=rupee(s.amt);})();

const roomLoading=['Judge dono ki chat history padh rahe hain…','Gawah (padosi room) ka bayaan liya ja raha hai…','CCTV footage (tumhari Insta story) check ho rahi hai…','Saza decide ho rahi hai… 😈'];
const moodText={warden:'a strict, dramatic hostel warden who loves rules and fines',senior:'a chill final-year senior who settles fights with bro-logic and chai',savage:'a savage Gen-Z roast judge who is brutally funny but fair'};
function localRoom(){
  const n=nm();const fa=Math.round(25+Math.random()*50);
  const crimeList=[...picked].map(c=>c.replace(/^\S+\s/,''));
  const sents=[`${fa>50?n.a:n.b} ek hafte tak room ki safai karega, roz subah.`,`Agla Maggi stock ${fa>50?n.a:n.b} kharidega, 12 packet minimum.`,`Raat 1 baje ke baad lights, calls aur reels band. Violation = ₹20 fine, chai fund mein.`];
  return {faultA:fa,headline:crimeList.length?`${crimeList[0]} case ka faisla`:'Roommate drama ka faisla',
    ruling:`Court ne dono ki baat suni. ${fa>50?n.a:n.b} zyada galat paaya gaya, par doosra bhi doodh ka dhula nahi hai. Room hostel ka hai, kisi ke baap ka nahi.`,
    sentences:sents,meme:pick(['"Bhai room hai, Instagram live nahi." 💀','"Roommate nahi, room-mate-ka-dushman." 😭','"Adjust karo ya Room Court mein milo." ⚖️'])};
}
function cleanRoom(r){
  if(!r||typeof r!=='object')return null;let fa=Number(r.faultA);if(!isFinite(fa))return null;fa=Math.max(0,Math.min(100,Math.round(fa)));
  const s=Array.isArray(r.sentences)?r.sentences.slice(0,4).map(String):[];if(!s.length)return null;
  return {faultA:fa,headline:String(r.headline||'Faisla aa gaya'),ruling:String(r.ruling||''),sentences:s,meme:String(r.meme||'')};
}
let lastRoom=null;
function renderRoom(r,isAI,appeal){
  const n=nm();lastRoom=r;$('#rvEx').textContent=appeal?'High Court':isAI?'AI verdict':'Offline verdict';
  $('#rvCase').textContent=`${n.a} vs ${n.b} · Verdict`;
  $('#rvHead').textContent=r.headline;
  const fa=r.faultA,fb=100-fa;$('#barA').style.width=fa+'%';$('#barB').style.width=fb+'%';
  $('#blameA').textContent=`${n.a} ${fa}% galat`;$('#blameB').textContent=`${n.b} ${fb}% galat`;
  $('#rvRuling').textContent='"'+r.ruling.replace(/^"|"$/g,'')+'"';
  const ol=$('#rvSent');ol.textContent='';r.sentences.forEach(s=>ol.appendChild(el('li',null,s)));
  const s=calcSettle();$('#rvSettleText').textContent=s.text;$('#rvSettleAmt').textContent=rupee(s.amt);
  $('#rvMeme').textContent=r.meme;
  let txt,cls;if(fa<45){txt=n.a.toUpperCase()+' JEETA';cls='g';}else if(fa>55){txt=n.b.toUpperCase()+' JEETA';cls='';}else{txt='SAMJHAUTA';cls='b';}
  stampIt($('#rvStamp'),txt,cls);confetti();setTimeout(()=>sfx('win'),300);
  RC.onRoom(r,appeal,txt);
}
async function runRoom(appeal){
  const btns=[$('#roomGo'),$('#appealBtn')];btns.forEach(b=>b.disabled=true);
  const card=$('#roomVerdict');card.classList.add('loading');let li=0;$('#roomThinking').textContent=appeal?'High Court ke judge chashma pehen rahe hain… 👓':roomLoading[0];
  const iv=setInterval(()=>{li++;$('#roomThinking').textContent=roomLoading[li%roomLoading.length];},1400);
  if(innerWidth<900) card.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});
  const n=nm();const s=calcSettle();
  const prompt=`You are the judge of "Room Court", settling a roommate fight in an Indian college hostel. Your personality: ${moodText[appeal?'savage':mood]}. Write in Hinglish (Hindi in Roman script + English), Gen-Z meme tone, funny but genuinely fair. No slurs, no body-shaming, punishments must be harmless and doable (chores, buying snacks, house rules).
${appeal?'This is an APPEAL to the High Court after a first verdict; be extra dramatic and you may change the blame split.':''}
Roommate A: ${n.a}. Roommate B: ${n.b}.
Charges filed: ${[...picked].join(', ')||'general roommate drama'}.
${n.a}'s side: """${$('#sideA').value.trim().slice(0,600)}"""
${n.b}'s side: """${$('#sideB').value.trim().slice(0,600)}"""
Shared expense status (already calculated, do not change numbers): ${s.text}, ${rupee(s.amt)}.
Reply with only JSON: {"faultA": integer 0-100 (how much ${n.a} is at fault; ${n.b} gets the rest), "headline": string (max 8 words), "ruling": string (max 45 words, address both by name), "sentences": [3 strings, each a specific funny-but-doable punishment or house rule naming who must do it, max 18 words], "meme": string (one savage one-liner, max 12 words, may end with one emoji)}`;
  const r=cleanRoom(await askJudge(prompt,{fresh:true}));
  clearInterval(iv);card.classList.remove('loading');btns.forEach(b=>b.disabled=false);
  renderRoom(r||localRoom(),!!r,appeal);
}
$('#roomForm').addEventListener('submit',e=>{e.preventDefault();sfx('thud');runRoom(false);});
$('#appealBtn').addEventListener('click',()=>{sfx('thud');runRoom(true);});
$('#copyVerdict').addEventListener('click',()=>{
  const n=nm();const items=$$('#rvSent li').map((li,i)=>`${i+1}. ${li.textContent}`).join('\n');
  const txt=`⚖️ ROOM COURT VERDICT\n${n.a} vs ${n.b}\n\n${$('#rvStamp').textContent} · ${$('#blameA').textContent} / ${$('#blameB').textContent}\n${$('#rvRuling').textContent}\n\nSaza:\n${items}\n\n💸 ${$('#rvSettleText').textContent}: ${$('#rvSettleAmt').textContent}\n${$('#rvMeme').textContent}`;
  copyText(txt,'Verdict copy ho gaya, hostel group pe daalo 📲',$('#rvRuling'));
});
$('#roomShame').addEventListener('click',()=>{const n=nm();
  addDocket({type:'room',head:`${n.a} vs ${n.b}: ${$('#rvHead').textContent}`,verdict:$('#rvStamp').textContent+' · '+$('#blameA').textContent.replace(n.a+' ','')+' / '+$('#blameB').textContent.replace(n.b+' ',''),detail:$('#rvMeme').textContent});});

/* ---------- RoomCo game layer: XP, streaks, challenges, achievements, history, sazas, wheel, shared leaderboard ---------- */
const RC=window.RC={};
function dstr(off=0){const d=new Date();d.setDate(d.getDate()+off);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function weekKey(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
const G=Object.assign({xp:0,weekXp:0,weekKey:'',streak:0,best:0,lastPeace:'',c:{},w:{},claimed:[],ach:[],hist:[],tasks:[],lastCase:0,room:{name:'Room 214',hostel:'Hostel H4'}},store.get('game',{}));
function ensureWeek(){const k=weekKey();if(G.weekKey!==k){G.weekKey=k;G.weekXp=0;G.w={};G.claimed=[];}}
ensureWeek();
if(G.streak&&G.lastPeace!==dstr()&&G.lastPeace!==dstr(-1)){G.streak=0;}
const save=()=>store.set('game',G);
const lvl=xp=>Math.floor(Math.sqrt(xp/50))+1;
const TITLES=['Fresher 🐣','Wing Ka Bachcha','Corridor Celebrity','Mess Ka Mafia','Hostel Ka Don','Warden Ka Baap','Campus Legend 👑'];
const title=l=>TITLES[Math.min(l-1,TITLES.length-1)];
const ACH=[
  ['first','🩸','First Blood','Pehla case file kiya',()=>(G.c.cases||0)>=1],
  ['critic','🍽️','Mess Critic','3 mess meals roast kiye',()=>(G.c.mess||0)>=3],
  ['judge','⚖️','Room Judge','3 room cases nipte',()=>(G.c.room||0)>=3],
  ['peace3','🕊️','Peace Era','3 din ki peace streak',()=>G.best>=3],
  ['peace7','🔥','Week of Peace','7 din ki streak',()=>G.best>=7],
  ['wheel','🎡','Wheel of Doom','Pehli baar wheel ghumaya',()=>(G.c.spins||0)>=1],
  ['appeal','📜','Appeal Pro','2 baar High Court gaye',()=>(G.c.appeals||0)>=2],
  ['survivor','💪','Saza Survivor','5 sazas poori ki',()=>(G.c.tasks||0)>=5],
  ['sound','🎧','Sound Designer','Apni custom sound daali',()=>(G.c.sound||0)>=1],
  ['leaks','📱','GC Detective','5 GC leaks padhe',()=>(G.c.leaks||0)>=5],
  ['gavel','🔨','Gavel Addict','25 baar gavel thoka',()=>(G.c.gavel||0)>=25],
  ['don','👑','Hostel Ka Don','Level 5 pahunche',()=>lvl(G.xp)>=5]
];
const CH=[['cases','File karo 3 cases',3,40],['mess','Roast karo 2 mess meals',2,30],['tasks','Poori karo 3 sazas',3,50],['peace','3 peace check-ins',3,40],['spins','Wheel ghumao 1 baar',1,20]];
function checkAch(){ACH.forEach(([id,e,n,,t])=>{if(!G.ach.includes(id)&&t()){G.ach.push(id);save();setTimeout(()=>{toast('🏆 Achievement unlocked: '+e+' '+n);confetti();sfx('win');},500);}});}
RC.bump=(k,n=1)=>{ensureWeek();G.c[k]=(G.c[k]||0)+n;G.w[k]=(G.w[k]||0)+n;save();checkAch();};
RC.award=(xp,why)=>{ensureWeek();const before=lvl(G.xp);G.xp+=xp;G.weekXp+=xp;save();toast('+'+xp+' XP · '+why);
  const after=lvl(G.xp);if(after>before)setTimeout(()=>{confetti();sfx('win');toast('⬆️ Level '+after+': '+title(after));},800);
  checkAch();RC.paint();pushRoom();};
RC.paint=()=>{const l=lvl(G.xp),lo=50*(l-1)**2,hi=50*l**2,rk=myRank();
  $('#stLevel').textContent=l;$('#stTitle').textContent=title(l);$('#stXp').textContent=G.xp.toLocaleString('en-IN');
  $('#stBar').style.width=Math.min(100,(G.xp-lo)/(hi-lo)*100)+'%';$('#stNext').textContent=(hi-G.xp)+' XP to level '+(l+1);
  $('#stStreak').textContent=G.streak;$('#stTasks').textContent=G.tasks.filter(t=>t.s==='pending'||t.s==='failed').length;
  $('#stRank').textContent=rk?'#'+rk:'#–';$('#peaceBtn').textContent=G.lastPeace===dstr()?'✅ Aaj ka check-in done':'🕊️ Aaj jhagda nahi hua';};
$('#peaceBtn').addEventListener('click',()=>{
  if(G.lastPeace===dstr()){toast('Aaj ka check-in ho gaya, kal aana 😌');sfx('pop');return;}
  G.streak=G.lastPeace===dstr(-1)?G.streak+1:1;G.best=Math.max(G.best,G.streak);G.lastPeace=dstr();
  RC.bump('peace');RC.award(10+Math.min(G.streak,10)*2,'Peace streak 🔥 '+G.streak);});
function addHist(type,t,v){G.hist.unshift({type,t,v,d:new Date().toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})});G.hist=G.hist.slice(0,60);save();}
RC.onMess=r=>{addHist('mess',r.headline,r.verdict+' · '+r.score+'/10');RC.bump('cases');RC.bump('mess');RC.award(20,'Mess case solved');};
RC.onRoom=(r,appeal,stampTxt)=>{
  const n=nm();addHist('room',n.a+' vs '+n.b+': '+r.headline,stampTxt);
  if(appeal){RC.bump('appeals');G.tasks=G.tasks.filter(t=>!(t.cid===G.lastCase&&t.s==='pending'));}else RC.bump('cases');
  RC.bump('room');
  const who=r.faultA>55?n.a:r.faultA<45?n.b:'Dono';const cid=Date.now();G.lastCase=cid;
  r.sentences.forEach((s,i)=>G.tasks.unshift({id:'t'+cid+i,cid,text:s,who,due:cid+48*3600e3,s:'pending'}));
  G.tasks=G.tasks.slice(0,24);save();
  RC.award(appeal?15:30,appeal?'High Court appeal':'Room case solved');setTimeout(()=>toast('📋 '+r.sentences.length+' sazas Saza Wheel tracker mein add hui'),1200);};
/* sazas (tasks from Room Court verdicts) */
let failTarget=null;
function fmtLeft(ms){if(ms<=0)return 'Deadline khatam';const h=Math.floor(ms/36e5),m=Math.floor(ms%36e5/6e4);return h+'h '+m+'m bache';}
RC.renderTasks=()=>{
  const now=Date.now();let ch=false;G.tasks.forEach(t=>{if(t.s==='pending'&&t.due<now){t.s='failed';ch=true;}});if(ch)save();
  const L=$('#taskList');L.textContent='';
  const open=G.tasks.filter(t=>t.s==='pending'||t.s==='failed').length;$('#taskCount').textContent=open+' pending · '+G.tasks.length+' total';
  if(!G.tasks.length){const p=el('p',null,'Abhi koi saza pending nahi. Room Court mein case file karo, judge ki saza yahan 48 ghante ke timer ke saath aayegi.');p.style.fontWeight='600';p.style.margin='0';
    const a=el('a','btn lime sm','🛏️ Room Court jao');a.href='#room';L.append(p,a);RC.paint();return;}
  const order={failed:0,pending:1,done:2,punished:3};
  G.tasks.slice().sort((a,b)=>order[a.s]-order[b.s]).forEach(t=>{
    const row=el('div','task '+t.s);
    const cb=el('input');cb.type='checkbox';cb.id='task-'+t.id;cb.checked=t.s==='done';cb.disabled=t.s!=='pending';cb.setAttribute('aria-label','Saza poori hui: '+t.text);
    cb.addEventListener('change',()=>{if(!cb.checked)return;t.s='done';save();sfx('win');RC.bump('tasks');RC.award(25,'Saza poori ki 💪');RC.renderTasks();});
    const body=el('div'),meta=el('div','meta');meta.append(el('span','badge room',String(t.who).toUpperCase()));
    if(t.s==='pending'){meta.append(el('span',null,'⏳ '+fmtLeft(t.due-now)));const f=el('button','btn white','🚩 Skip report karo');f.type='button';
      f.addEventListener('click',()=>{t.s='failed';save();sfx('stamp');toast(t.who+' ne saza skip ki 🚩 Wheel ka time');RC.renderTasks();});meta.append(f);}
    if(t.s==='failed'){meta.append(el('span',null,'💀 Saza fail'));const s=el('button','btn','🎡 Wheel ghumao');s.type='button';
      s.addEventListener('click',()=>{failTarget=t.id;spin();});meta.append(s);}
    if(t.s==='done')meta.append(el('span',null,'✅ Poori hui'));
    if(t.s==='punished')meta.append(el('span',null,'🎡 Nayi saza: '+t.pun));
    body.append(el('p',null,t.text),meta);row.append(cb,body);L.appendChild(row);
  });
  RC.paint();
};
setInterval(()=>{if(location.hash==='#wheel'&&!spinning)RC.renderTasks();},60000);

/* punishment wheel */
const PUN=[['Maggi duty','1 hafta roomie ko raat 12 baje Maggi bana ke do 🍜'],['Toxic story','24 ghante Insta story: "main toxic roommate hoon" 📸'],['Cringe reel','Corridor mein cringe reel dance, poore wing ke saamne 💃'],['Chai party','Poore wing ko chai + samosa party, tumhare kharche pe ☕'],['Clown DP','3 din tak roomie ki chuni hui pic tumhari DP 🤡'],['Sorry VN','Wing GC mein 30 sec ka emotional sorry voice note 🎙️'],['Laundry slave','1 hafta roomie ke kapde fold karo 👕'],['No-skip playlist','Poora din roomie ki playlist, skip allowed nahi 🎧']];
const COLS=['#FF3D8B','#C8F23A','#8CDBFF','#FFD84D'];
RC.angle=0;let spinning=false;
RC.drawWheel=a=>{const c=$('#wheel'),x=c.getContext('2d'),W=c.width,R=W/2-12,n=PUN.length,seg=2*Math.PI/n;
  x.clearRect(0,0,W,W);x.save();x.translate(W/2,W/2);x.rotate(a);x.strokeStyle='#1A1433';
  for(let i=0;i<n;i++){x.beginPath();x.moveTo(0,0);x.arc(0,0,R,i*seg,(i+1)*seg);x.closePath();x.fillStyle=COLS[i%4];x.fill();x.lineWidth=6;x.stroke();
    x.save();x.rotate(i*seg+seg/2);x.textAlign='right';x.textBaseline='middle';x.fillStyle='#1A1433';x.font='800 30px "Bricolage Grotesque","Arial Black",sans-serif';x.fillText(PUN[i][0],R-28,0);x.restore();}
  x.beginPath();x.arc(0,0,R,0,2*Math.PI);x.lineWidth=12;x.stroke();x.restore();};
function spin(){
  if(spinning)return;spinning=true;$('#spinBtn').disabled=true;$('#wheelResult').hidden=true;
  if(location.hash!=='#wheel')location.hash='#wheel';
  const n=PUN.length,seg=2*Math.PI/n,idx=Math.floor(Math.random()*n),start=RC.angle;
  let target=-Math.PI/2-(idx*seg+seg/2);while(target<start+12*Math.PI)target+=2*Math.PI;
  const dur=reduced?300:4200,t0=performance.now();let last=-1;
  (function f(t){const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,4);RC.angle=start+(target-start)*e;RC.drawWheel(RC.angle);
    const s=Math.floor((((-Math.PI/2-RC.angle)%(2*Math.PI))+4*Math.PI)%(2*Math.PI)/seg);if(s!==last){last=s;sfx('tick');}
    if(k<1)requestAnimationFrame(f);else landed(idx);})(t0);
}
function landed(idx){
  spinning=false;$('#spinBtn').disabled=false;const p=PUN[idx];let forWho='Saza mili 😈';
  const t=failTarget&&G.tasks.find(x=>x.id===failTarget);
  if(t){t.s='punished';t.pun=p[0];forWho=t.who+' ki nayi saza 😈';if(G.streak){G.streak=0;setTimeout(()=>toast('Saza skip = peace streak toot gaya 💔'),1600);}}
  failTarget=null;$('#wrFor').textContent=forWho;$('#wrText').textContent=p[1];$('#wheelResult').hidden=false;
  sfx('stamp');confetti();save();RC.bump('spins');RC.award(10,'Wheel ghumaya 🎡');RC.renderTasks();
}
$('#spinBtn').addEventListener('click',()=>spin());

/* shared hostel leaderboard (db: rooms/<hostel-room>) */
let db=null,lbDocs=[],lbMode='week';
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'room';
const roomId=()=>slug(G.room.hostel+'-'+G.room.name);
function myDoc(){return {name:G.room.name,hostel:G.room.hostel,xp:G.xp,weekXp:G.weekXp,week:G.weekKey,streak:G.streak,level:lvl(G.xp),updated:Date.now()};}
let pushT=null;
let apiRooms=false;
function pushRoom(){clearTimeout(pushT);pushT=setTimeout(()=>{if(!G.room.set)return;
  if(db)db.collection('rooms').doc(roomId()).set(myDoc()).catch(()=>{});
  else if(apiRooms)fetch('/api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({id:roomId()},myDoc()))}).catch(()=>{});
},1200);}
function rows(mode){
  const wk=weekKey(),map=new Map();lbDocs.forEach(d=>map.set(d.id,d));map.set(roomId(),Object.assign({id:roomId()},myDoc()));
  let list=[...map.values()].map(d=>({id:String(d.id),name:String(d.name||'Room').slice(0,24),hostel:String(d.hostel||'').slice(0,24),streak:Math.max(0,Number(d.streak)||0),xp:Math.max(0,Number(d.xp)||0),wxp:d.week===wk?Math.max(0,Number(d.weekXp)||0):0}));
  if(mode==='mine')list=list.filter(d=>d.hostel.toLowerCase()===G.room.hostel.toLowerCase());
  const key=mode==='all'?'xp':'wxp';list.sort((a,b)=>b[key]-a[key]||b.xp-a.xp);return {list,key};
}
function myRank(){const {list}=rows('week');const i=list.findIndex(d=>d.id===roomId());return i<0?0:i+1;}
RC.renderLB=()=>{
  const {list,key}=rows(lbMode),L=$('#lbList');L.textContent='';
  list.slice(0,30).forEach((d,i)=>{const me=d.id===roomId();const r=el('div','lb-row'+(me?' me':''));
    const mid=el('div');mid.style.minWidth='0';mid.append(el('b',null,d.name+(me?' (tum)':'')),el('small',null,d.hostel));
    r.append(el('div','lb-rank',['🥇','🥈','🥉'][i]||'#'+(i+1)),mid,el('small',null,'🔥 '+d.streak),el('div','lb-xp',d[key].toLocaleString('en-IN')+' XP'));L.appendChild(r);});
  $('#lbNote').textContent=!G.room.set?'Leaderboard pe aane ke liye "Mera Room" mein apni room ka naam save karo.':!(db||apiRooms)?'Shared leaderboard is view mein offline hai, abhi sirf tumhari room dikh rahi hai.':list.length<2?'Abhi sirf tumhari room hai. Link apne wing mein bhejo, rivals yahan dikhenge 👀':'Live · har room ka XP real-time update hota hai. Weekly rank har Monday reset.';
};
$$('[data-lb]').forEach(b=>b.addEventListener('click',()=>{lbMode=b.dataset.lb;$$('[data-lb]').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));RC.renderLB();sfx('pop');}));
(window.claude&&window.claude.use?window.claude.use('db'):Promise.resolve(null)).catch(()=>null).then(async d=>{
  if(d){db=d;pushRoom();
    try{db.collection('rooms').orderBy('xp','desc').limit(100).onSnapshot(s=>{lbDocs=s.docs.map(x=>Object.assign({},x.data()||{},{id:x.id}));RC.renderLB();RC.paint();},()=>{});}catch(e){}
    return;}
  if(!onWeb) return;
  try{const r=await fetch('/api/rooms');if(!r.ok)return;const j=await r.json();if(!j.configured)return;}catch(e){return;}
  apiRooms=true;pushRoom();
  const poll=async()=>{try{const r=await fetch('/api/rooms');const j=await r.json();lbDocs=Array.isArray(j.rooms)?j.rooms:[];RC.renderLB();RC.paint();}catch(e){}};
  poll();setInterval(poll,20000);
});

/* Mera Room: ID card, challenges, achievements, history */
RC.renderMe=()=>{
  $('#myRoom').value=G.room.name;$('#myHostel').value=G.room.hostel;
  const C=$('#chList');C.textContent='';
  CH.forEach(([k,label,goal,rw])=>{const v=Math.min(goal,G.w[k]||0),dn=v>=goal,cl=G.claimed.includes(k);
    const box=el('div','ch'),top=el('div','ch-top');top.append(el('span',null,label),el('span',null,v+'/'+goal));
    const bar=el('div','xpbar'),fill=el('i');fill.style.width=(v/goal*100)+'%';bar.appendChild(fill);box.append(top,bar);
    if(dn){const b=el('button','btn sm '+(cl?'white':'lime'),cl?'✅ Claimed':'🎁 Claim +'+rw+' XP');b.type='button';b.disabled=cl;
      if(!cl)b.addEventListener('click',()=>{G.claimed.push(k);save();RC.award(rw,'Challenge done: '+label);RC.renderMe();});box.appendChild(b);}
    else{const s=el('small',null,'Reward: +'+rw+' XP');s.style.fontWeight='700';s.style.color='var(--muted)';box.appendChild(s);}
    C.appendChild(box);});
  const A=$('#achList');A.textContent='';
  ACH.forEach(([id,e,n,d])=>{const on=G.ach.includes(id),t=el('div','bt'+(on?'':' locked'));t.append(el('span','e',e),el('b',null,n),el('small',null,on?d:'🔒 '+d));A.appendChild(t);});
  $('#achCount').textContent=G.ach.length+'/'+ACH.length+' unlocked';
  const H=$('#histList');H.textContent='';
  if(!G.hist.length){const p=el('p',null,'Abhi tak koi case nahi. Pehla case file karo, history yahan banegi.');p.style.margin='0';p.style.fontWeight='600';H.appendChild(p);}
  G.hist.forEach(h=>{const r=el('div','row'),l=el('span');l.append(el('span','badge '+h.type,h.type==='mess'?'MESS':'ROOM'),' '+h.t);const s=el('small',null,h.v+' · '+h.d);s.style.flexShrink='0';s.style.fontWeight='700';r.append(l,s);H.appendChild(r);});
};
$('#roomSetup').addEventListener('submit',e=>{e.preventDefault();const n=$('#myRoom').value.trim(),h=$('#myHostel').value.trim();
  if(!n||!h){toast('Room aur hostel dono bharo');return;}
  G.room={name:n,hostel:h,set:true};save();pushRoom();sfx('stamp');toast('🪪 Room ID card save ho gaya, ab leaderboard pe ho');RC.paint();});
/* ---------- gate pass login (local, per browser) ---------- */
const AVS=[['🦁','Sher-dil topper'],['😎','Back-bencher king'],['🐸','Meme lord'],['🤡','Class clown'],['🧃','Juice-wala innocent'],['👻','Ghost, attendance 12%'],['🦖','Gym bro'],['🍜','Maggi addict']];
let user=store.get('user',null),gAv='😎',gateNew=!user,unlocked=false;
try{unlocked=sessionStorage.getItem('rc_in')==='1';}catch(e){}
const phash=s=>{let h=5381;for(const ch of s)h=(h*33+ch.charCodeAt(0))>>>0;return h.toString(36);};
function say(t){const b=$('#guardSays');b.textContent=t;b.style.animation='none';void b.offsetWidth;b.style.animation='';}
function paintUser(){$('#meChip').hidden=!user;if(user){$('#meAv').textContent=user.av;$('#meName').textContent=user.name;}}
function showGate(){
  $('#gate').hidden=false;gateNew=!user;$('#newFields').hidden=!gateNew;$('#backFields').hidden=gateNew;$('#gateSwitch').hidden=gateNew;
  $('#gPin').value='';$('#pinMeter').textContent='Roomie se chhupa ke rakhna 🤫';$('#pinMeter').className='pin-meter';$('#passStamp').classList.remove('show');
  if(!gateNew){$('#backHello').textContent=user.av+' '+user.name+', wapas aa gaye?';$('#passNo').textContent='ROOM '+String(user.room).toUpperCase();say('Arre '+user.name+'! Itni der kahan the? Mess band hone wala hai 🏃');}
  else{$('#passNo').textContent='NO. '+(Math.floor(Math.random()*9000)+1000);say('Bina gate pass ke andar entry nahi. Warden ka order hai 🛑');}
  const A=$('#avs');A.textContent='';
  AVS.forEach(([e,line])=>{const b=el('button','av',e);b.type='button';b.setAttribute('aria-label',line);b.setAttribute('aria-pressed',e===gAv?'true':'false');
    b.addEventListener('click',()=>{gAv=e;$$('#avs .av').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));say(e+' '+line+'? Pehchaan liya maine 😏');sfx('pop');});A.appendChild(b);});
  setTimeout(()=>{const f=gateNew?$('#gName'):$('#gPin');if(f)f.focus();},60);
}
$('#gName').addEventListener('change',e=>{const v=e.target.value.trim();if(v)say(v+'… register mein naam likh liya ✍️ Ab room number bolo.');});
$('#gRoom').addEventListener('change',e=>{const v=e.target.value.trim();if(v)say('Room '+v+'? Wahi jahan raat 3 baje tak light jalti hai? 👀');});
$('#gHostel').addEventListener('change',e=>{const v=e.target.value.trim();if(v)say(v+' wale ho? Wahan ki dal famous hai… paani ke liye 😭');});
$('#gPin').addEventListener('input',e=>{
  const v=e.target.value.replace(/\D/g,'').slice(0,4);e.target.value=v;const m=$('#pinMeter');let t,ok=false;
  if(v.length<4)t=(4-v.length)+' digit aur daalo';
  else if(!gateNew)t='Check kar raha hoon… 🧐';
  else if(['1234','0000','1111','4321','6969','2580'].includes(v))t='Itna predictable? Mess ka menu bhi isse zyada surprising hai 💀';
  else if(v===$('#gRoom').value.replace(/\D/g,'').slice(-4))t='Room number hi PIN? Roomie 2 second mein crack karega 🤦';
  else if(/(\d)\1\1/.test(v))t='Thoda aur creative ho jao 🤏';
  else{t='Strong PIN. Warden bhi nahi tod payega 💪';ok=true;}
  m.textContent=t;m.className='pin-meter'+(v.length<4||!gateNew?'':ok?' ok':' bad');
});
$('#gateForm').addEventListener('submit',e=>{
  e.preventDefault();const pin=$('#gPin').value;
  const nope=t=>{say(t);sfx('stamp');const p=$('#gate .pass');p.classList.remove('shake');void p.offsetWidth;p.classList.add('shake');};
  if(gateNew){
    const n=$('#gName').value.trim(),r=$('#gRoom').value.trim(),h=$('#gHostel').value.trim();
    if(!n||!r||!h) return nope('Naam, room aur hostel teeno chahiye. Main bhi naukri karta hoon 😤');
    if(!/^\d{4}$/.test(pin)) return nope('PIN 4 digit ka hota hai bhai, 4 🙏');
    user={name:n,room:r,hostel:h,av:gAv,pin:phash(pin)};store.set('user',user);
    G.room={name:'Room '+r.replace(/^room\s*/i,''),hostel:h,set:true};save();pushRoom();
    $('#nameA').value=n;syncNames();
  }else if(phash(pin)!==user.pin) return nope(pick(['Galat PIN. Roomie ho kya? 🤨','Nahi chalega. Ek aur galti aur warden ko call 📞','PIN galat hai, gate band hi rahega 🔒']));
  $('#passStamp').classList.add('show');sfx('stamp');say('Approved ✅ Andar jao, aur jhagda mat karna!');
  setTimeout(openGate,750);
});
function openGate(){
  const d=el('div','doors');d.append(el('i'),el('i'));document.body.appendChild(d);
  $('#gate').hidden=true;try{sessionStorage.setItem('rc_in','1');}catch(e){}
  void d.offsetWidth;d.classList.add('open');setTimeout(()=>d.remove(),1000);
  paintUser();sfx('win');confetti();toast('Swagat hai '+user.av+' '+user.name+'! 🎉');RC.paint();if(location.hash==='#me')RC.renderMe();
}
$('#gateSwitch').addEventListener('click',()=>{user=null;store.set('user',null);paintUser();showGate();});
$('#logoutBtn').addEventListener('click',()=>{try{sessionStorage.removeItem('rc_in');}catch(e){}sfx('stamp');toast('Gate pass phaad diya ✂️');showGate();});
if(user){$('#nameA').value=user.name;syncNames();}
if(user&&unlocked)paintUser();else showGate();

route();
})();
