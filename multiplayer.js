(()=>{
'use strict';
const cfg=window.VELOCITY_SUPABASE||{};
const $=id=>document.getElementById(id);
const state={client:null,channel:null,room:null,isHost:false,started:false,name:'',progress:{},botProgress:[],finishOrder:[],racers:[],raceId:null,lastPresenceAt:0,lastProgressAt:0};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const setStatus=s=>{if($('mpStatus'))$('mpStatus').textContent=s;};
const playerId=()=>localStorage.velocityPlayerId||(localStorage.velocityPlayerId='p_'+Math.random().toString(36).slice(2,11));
function client(){
 if(state.client)return state.client;
 if(!window.supabase?.createClient)throw Error('Supabase library did not load.');
 if(!cfg.url||!cfg.anonKey||cfg.url.includes('YOUR_PROJECT')||cfg.anonKey.includes('YOUR_SUPABASE'))throw Error('Configure Supabase URL and publishable key in supabase-config.js.');
 state.client=window.supabase.createClient(cfg.url,cfg.anonKey,{realtime:{params:{eventsPerSecond:10}}});
 return state.client;
}
function presencePlayers(){
 if(!state.channel)return [];
 const all=Object.values(state.channel.presenceState()).flat();
 const unique=new Map();
 all.forEach(p=>{if(p?.id)unique.set(p.id,p);});
 return [...unique.values()];
}
function humanCount(){return presencePlayers().length||1;}
function botCount(){return state.room?Math.max(0,5-humanCount()):4;}
function addFinish(key,entry){
 if(state.finishOrder.some(x=>x.key===key))return;
 state.finishOrder.push({key,...entry,sequence:state.finishOrder.length+1});
 renderLeaderboard();
}
function standings(){
 const players=(state.racers.length?state.racers:presencePlayers().map(p=>({key:p.id,id:p.id,name:p.name,type:'human'}))).filter(r=>r.type!=='bot');
 const rows=players.map(r=>{
  const p=state.progress[r.id]||presencePlayers().find(x=>x.id===r.id)||{};
  return {...r,progress:Math.max(0,Math.min(100,Number(p.progress)||0)),wpm:Number(p.wpm)||0,accuracy:Number(p.accuracy)||0};
 });
 const bots=state.racers.filter(r=>r.type==='bot');
 bots.forEach((b,i)=>{const p=state.botProgress[i]||{};const row={...b,progress:Number(p.progress)||0,wpm:Number(p.wpm)||b.wpm||0,accuracy:100};rows.push(row);});
 const finishIndex=new Map(state.finishOrder.map((x,i)=>[x.key,i]));
 rows.sort((a,b)=>{
  const af=finishIndex.has(a.key),bf=finishIndex.has(b.key);
  if(af&&bf)return finishIndex.get(a.key)-finishIndex.get(b.key);
  if(af)return -1;if(bf)return 1;
  return b.progress-a.progress;
 });
 return rows;
}
function rankForPlayer(progress){
 const rows=standings();const i=rows.findIndex(r=>r.key===playerId());
 return i<0?rows.length+1:i+1;
}
function renderLeaderboard(){
 const target=$('mpLeaderboard');if(!target)return;
 const rows=standings();
 target.innerHTML='<div class="mp-board-title">🏁 LIVE RACE LEADERBOARD</div>'+rows.map((r,i)=>{
  const done=state.finishOrder.some(x=>x.key===r.key);
  const mine=r.key===playerId();
  const pct=Math.round(r.progress||0);
  return '<div class="mp-board-row '+(mine?'mine':'')+'"><span class="mp-rank">'+(done?(i+1===1?'🥇':i+1===2?'🥈':i+1===3?'🥉':'#'+(i+1)):'#'+(i+1))+'</span><span class="mp-racer-name">'+(r.type==='bot'?'🤖 ':'👤 ')+esc(r.name)+(mine?' (YOU)':'')+'</span><span class="mp-racer-progress">'+(done?'FINISHED':pct+'%')+'</span><span class="mp-racer-wpm">'+Math.round(r.wpm||0)+' WPM</span></div>';
 }).join('');
}
function renderTrack(){
 const track=document.querySelector('.track');if(!track)return;
 let layer=$('mpRemoteCars');
 if(!layer){layer=document.createElement('div');layer.id='mpRemoteCars';layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:5';track.appendChild(layer);}
 const others=presencePlayers().filter(p=>p.id!==playerId());
 const existing=new Map([...layer.querySelectorAll('[data-player]')].map(el=>[el.dataset.player,el]));
 others.forEach((p,i)=>{
  let el=existing.get(p.id);
  if(!el){
   el=document.createElement('div');el.className='mp-remote-car';el.dataset.player=p.id;
   const label=document.createElement('span');label.className='mp-remote-label';el.appendChild(label);
   const car=document.createElement('div');car.className='car';car.innerHTML='<div class="car-body"></div><div class="wheel one"></div><div class="wheel two"></div>';el.appendChild(car);layer.appendChild(el);
  }
  const v={...p,...(state.progress[p.id]||{})};
  const pct=Math.max(0,Math.min(100,Number(v.progress)||0));
  el.style.top=(30+i*11)+'%';el.style.left=(7+pct*.73)+'%';
  el.querySelector('.mp-remote-label').textContent='👤 '+(p.name||'Racer');
  existing.delete(p.id);
 });
 existing.forEach(el=>el.remove());
 const humans=presencePlayers().length;
 const bots=Math.max(0,5-humans);
 for(let i=0;i<5;i++){
  const el=$('bot'+i);if(!el)continue;
  const v=state.botProgress[i]||{};
  if(!state.isHost&&state.started){el.style.left=(7+(Math.max(0,Math.min(100,Number(v.progress)||0))*.73))+'%';}
  el.style.top=(30+(others.length+i)*11)+'%';
  el.style.display=i<bots?'block':'none';
 }
}
function render(){
 const players=presencePlayers();renderTrack();
 const bots=Math.max(0,5-players.length);
 if($('mpRoster'))$('mpRoster').innerHTML=players.map(p=>'<span class="mp-player">👤 '+esc(p.name||'Racer')+(p.id===playerId()?' (YOU)':'')+'</span>').join('')+Array.from({length:bots},(_,i)=>'<span class="mp-player bot">🤖 AI BOT '+(i+1)+'</span>').join('');
 if($('mpStart')){$('mpStart').disabled=!state.isHost||players.length<1||state.started;$('mpStart').textContent=state.started?'RACE IN PROGRESS':'START MATCH · '+players.length+' HUMAN + '+bots+' BOTS';}
 if($('mpLiveRoster'))$('mpLiveRoster').innerHTML=players.map(p=>{const v=state.progress[p.id]||p;return '<div class="mp-live-row"><span>'+esc(p.name||'Racer')+'</span><strong>'+Math.round(v.wpm||0)+' WPM · '+Math.round(v.progress||0)+'%</strong></div>';}).join('')+Array.from({length:bots},(_,i)=>'<div class="mp-live-row"><span>🤖 AI BOT '+(i+1)+'</span><strong>'+Math.round(state.botProgress[i]?.progress||0)+'% · '+(state.botProgress[i]?.wpm||'AI')+' WPM</strong></div>').join('');
 if($('mpLive'))$('mpLive').classList.toggle('open',state.started);
 renderLeaderboard();
}
async function broadcast(event,payload){
 if(!state.channel)return;
 try{await state.channel.send({type:'broadcast',event,payload});}catch(e){setStatus('Realtime update failed: '+e.message);}
}
async function trackPresence(payload){
 if(!state.channel)return;
 try{await state.channel.track({id:playerId(),name:state.name,progress:payload.progress||0,wpm:payload.wpm||0,accuracy:payload.accuracy||100,finished:!!payload.finished,updatedAt:Date.now()});}catch(e){setStatus('Presence update failed: '+e.message);}
}
function refreshPresenceSnapshot(){
 if(!state.channel)return;
 const players=presencePlayers();
 players.forEach(p=>{if(p.id!==playerId())state.progress[p.id]={...(state.progress[p.id]||{}),...p};});
 renderTrack();renderLeaderboard();
}
function updateBotSnapshot(list){
 if(!Array.isArray(list))return;
 const previous=state.botProgress;
 state.botProgress=list.map((b,i)=>({...b}));
 list.forEach((b,i)=>{
  if(Number(b.progress)>=100&&Number(previous[i]?.progress||0)<100)addFinish('bot-'+(i+1),{name:b.name||'AI BOT '+(i+1),type:'bot',progress:100,wpm:b.wpm||0});
 });
 renderTrack();renderLeaderboard();
}
function beginRace(payload){
 state.started=true;state.raceId=payload.raceId||String(Date.now());state.progress={};state.botProgress=[];state.finishOrder=[];
 state.racers=presencePlayers().map(p=>({key:p.id,id:p.id,name:p.name||'Racer',type:'human'}));
 const count=Math.max(0,5-state.racers.length);
 const names=['NITRO','PIXEL','TURBO','BLAZE','GHOST'];
 const speeds=[25,30,35,40,45];
 for(let i=0;i<count;i++)state.racers.push({key:'bot-'+(i+1),name:names[i],type:'bot',wpm:speeds[i]});
 if($('mpLive'))$('mpLive').classList.add('open');
 if(window.VelocityGame){window.VelocityGame.setPassage(payload.passage);window.VelocityGame.setRaceNumber(payload.raceNo||1);}
 render();setStatus('Race starting in 3 seconds · '+state.racers.length+' racers.');
 setTimeout(()=>window.VelocityGame?.startNow(),Math.max(0,(Number(payload.startAt)||Date.now()+3000)-Date.now()));
}
function addStyles(){
 if($('mpRaceStyles'))return;
 const s=document.createElement('style');s.id='mpRaceStyles';s.textContent=`
 #mpLeaderboard{margin-top:12px;border-top:1px solid #ffffff20;padding-top:10px}
 .mp-board-title{font-size:12px;font-weight:900;letter-spacing:.08em;margin-bottom:7px;color:#9cecff}
 .mp-board-row{display:grid;grid-template-columns:34px minmax(90px,1fr) 62px 70px;gap:7px;align-items:center;padding:7px 5px;border-bottom:1px solid #ffffff12;font-size:11px}
 .mp-board-row.mine{background:#1e477055;border-radius:6px}
 .mp-rank{font-weight:900;color:#f5d77c}.mp-racer-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mp-racer-progress,.mp-racer-wpm{text-align:right;color:#c4d6e8;font-variant-numeric:tabular-nums}
 .mp-remote-car{position:absolute;width:78px;height:42px;transform:translateY(-50%) scale(.84);z-index:5;filter:drop-shadow(0 5px 5px #0008);transition:left .22s linear}
 .mp-remote-car .car-body{height:22px;top:11px;background:linear-gradient(180deg,#9ce7ff,#3187ca 55%,#19436f);border-color:#b9edff}
 .mp-remote-car .car-body:before{height:13px;top:-9px;background:#a9e5f5;border-color:#b9edff}
 .mp-remote-car .wheel{width:14px;height:14px;border-width:3px}
 .mp-remote-label{position:absolute;left:0;top:-17px;color:#e7f5ff;background:#081522dd;border:1px solid #54c7ed;border-radius:5px;padding:1px 5px;font-size:8px;font-weight:800;white-space:nowrap}
 @media(max-width:560px){.mp-board-row{grid-template-columns:28px minmax(70px,1fr) 48px 58px;font-size:10px}}
 `;
 document.head.appendChild(s);
}
function showPanel(){ $('mpPanel').classList.toggle('open'); }
async function leave(){
 if(state.channel){try{await state.channel.untrack();await client().removeChannel(state.channel);}catch(e){}}
 Object.assign(state,{channel:null,room:null,isHost:false,started:false,progress:{},botProgress:[],finishOrder:[],racers:[],raceId:null});
 if($('mpLeaderboard'))$('mpLeaderboard').innerHTML='';
 $('mpLive')?.classList.remove('open');render();setStatus('You left the multiplayer room. Offline AI practice is ready.');
 window.VelocityGame?.resetRace();
}
async function connect(room,isHost){
 await leave();const c=client();state.room=room;state.isHost=isHost;
 state.name=(($('mpName').value||'Racer').trim().slice(0,18)||'Racer');localStorage.setItem('velocityPlayerName',state.name);
 if($('mpName'))$('mpName').value=state.name;
 setStatus('Connecting to room '+room+'…');
 const ch=c.channel('velocity-room-'+room,{config:{presence:{key:playerId()},broadcast:{self:false}}});state.channel=ch;
 ch.on('presence',{event:'sync'},()=>{
  refreshPresenceSnapshot();
  render();
  if(!state.started)window.VelocityGame?.resetRace();
 });
 ch.on('broadcast',{event:'progress'},({payload})=>{
  if(!payload)return;
  if(payload.id!==playerId())state.progress[payload.id]=payload;
  if(payload.isHost&&Array.isArray(payload.bots))updateBotSnapshot(payload.bots);
  render();
 });
 ch.on('broadcast',{event:'race_start'},({payload})=>{if(payload)beginRace(payload);});
 ch.on('broadcast',{event:'race_finish'},({payload})=>{
  if(!payload)return;
  addFinish(payload.id,{name:payload.name||'Racer',type:'human',progress:100,wpm:payload.wpm||0,accuracy:payload.accuracy||0});
  setStatus((payload.name||'A racer')+' finished · position #'+state.finishOrder.length);
  if(window.VelocityGame?.isFinished?.())window.VelocityGame.refreshResult?.();
 });
 ch.subscribe(async status=>{
  if(status==='SUBSCRIBED'){
   await new Promise(r=>setTimeout(r,600));
   if(!isHost&&presencePlayers().length===0){setStatus('Room not found. Check the room code.');await c.removeChannel(ch);state.channel=null;state.room=null;return;}
   if(presencePlayers().length>=5){setStatus('This room already has five human racers.');await c.removeChannel(ch);state.channel=null;state.room=null;return;}
   await trackPresence({progress:0,wpm:0,accuracy:100});
   setStatus('Connected · Room '+room+' · '+(isHost?'You are the host.':'Waiting for host to start.'));
   render();window.VelocityGame?.resetRace();
  }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')setStatus('Connection failed. Check Supabase Realtime and project credentials.');
 });
 if($('mpCode'))$('mpCode').value=room;
}
function currentPassage(){return $('quote')?.textContent||'';}
$('mpToggle')?.addEventListener('click',showPanel);
$('mpCreate')?.addEventListener('click',async()=>{try{const room=Math.random().toString(36).slice(2,8).toUpperCase();await connect(room,true);if(window.showToast)showToast('Room created: '+room);}catch(e){setStatus(e.message);}});
$('mpJoin')?.addEventListener('click',async()=>{try{const room=$('mpCode').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(room))throw Error('Enter a valid six-character room code.');await connect(room,false);}catch(e){setStatus(e.message);}});
$('mpLeave')?.addEventListener('click',leave);
$('mpStart')?.addEventListener('click',async()=>{
 if(!state.channel||!state.isHost||state.started)return;
 const humans=presencePlayers().length;if(!humans)return;
 const now=Date.now();const payload={passage:currentPassage(),raceNo:now,raceId:String(now),startAt:now+3500};
 beginRace(payload);await broadcast('race_start',payload);
});
window.addEventListener('velocity:progress',e=>{
 if(!state.channel||!state.started)return;
 const d=e.detail||{},payload={id:playerId(),name:state.name,progress:Number(d.progress)||0,wpm:Number(d.wpm)||0,accuracy:Number(d.accuracy)||100,isHost:state.isHost,bots:state.isHost?(d.bots||[]):undefined};
 state.progress[playerId()]=payload;
 if(state.isHost&&Array.isArray(payload.bots))updateBotSnapshot(payload.bots);
 const now=Date.now();
 if(now-state.lastPresenceAt>200){state.lastPresenceAt=now;trackPresence(payload);}
 if(now-state.lastProgressAt>180){state.lastProgressAt=now;broadcast('progress',payload);}
 render();
});
window.addEventListener('velocity:finish',e=>{
 if(!state.channel||!state.started)return;
 const d=e.detail||{};
 addFinish(playerId(),{name:state.name,type:'human',progress:100,wpm:d.wpm||0,accuracy:d.accuracy||0});
 broadcast('race_finish',{id:playerId(),name:state.name,wpm:d.wpm||0,accuracy:d.accuracy||0,raceId:state.raceId});
 renderLeaderboard();
});
window.VelocityMultiplayer={
 botCount,active:()=>!!state.channel,isBotAuthority:()=>!state.channel||state.isHost,
 rankForPlayer,finishSelf:()=>rankForPlayer(),renderLeaderboard,
 applyBotsToTrack:()=>{renderTrack();},
 isRaceStarted:()=>state.started
};
addStyles();
// Presence metadata is the fallback transport for opponent movement if a broadcast is delayed.
setInterval(()=>{if(state.channel&&state.started)refreshPresenceSnapshot();},200);
if($('mpName'))$('mpName').value=localStorage.getItem('velocityPlayerName')||'';
const live=$('mpLive');if(live&&!$('mpLeaderboard')){const board=document.createElement('div');board.id='mpLeaderboard';live.appendChild(board);}
render();
})();