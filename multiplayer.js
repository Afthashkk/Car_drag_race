(()=>{
'use strict';
const cfg=window.VELOCITY_SUPABASE||{};
const $=id=>document.getElementById(id);
const state={client:null,channel:null,room:null,isHost:false,players:{},progress:{},name:localStorage.getItem('velocityPlayerName')||'',started:false};
const setStatus=(msg)=>{if($('mpStatus'))$('mpStatus').textContent=msg;};
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function client(){
 if(state.client)return state.client;
 if(!window.supabase?.createClient)throw new Error('Supabase client library did not load.');
 if(!cfg.url||cfg.url.includes('YOUR_PROJECT_ID')||!cfg.anonKey||cfg.anonKey.includes('YOUR_SUPABASE'))throw new Error('Add your Supabase Project URL and anon/publishable key in supabase-config.js first.');
 state.client=window.supabase.createClient(cfg.url,cfg.anonKey,{realtime:{params:{eventsPerSecond:10}}});
 return state.client;
}
function id(){return localStorage.velocityPlayerId||(localStorage.velocityPlayerId='p_'+Math.random().toString(36).slice(2,11));}
function code(){return Math.random().toString(36).slice(2,8).toUpperCase();}
function presencePlayers(){
 if(!state.channel)return [];
 const raw=state.channel.presenceState();
 const list=[];
 Object.entries(raw).forEach(([key,items])=>(items||[]).forEach(p=>list.push({...p,presenceKey:key})));
 const unique=new Map();list.forEach(p=>unique.set(p.id,p));
 return [...unique.values()];
}
function humanCount(){return Math.max(1,presencePlayers().length||1);}
function botCount(){return state.room?Math.max(0,5-humanCount()):4;}
window.VelocityMultiplayer={botCount,active:()=>!!state.channel,rankForPlayer(progress,aheadBots=0){const aheadHumans=Object.values(state.progress).filter(p=>p.id!==id()&&(p.progress||0)>progress).length;return 1+aheadHumans+aheadBots;}};
function renderTrack(players){
 const track=document.querySelector('.track');
 if(!track)return;
 let layer=document.getElementById('mpRemoteCars');
 if(!layer){layer=document.createElement('div');layer.id='mpRemoteCars';layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:3';track.appendChild(layer);}
 const others=players.filter(p=>p.id!==id());
 layer.innerHTML=others.map((p,i)=>{
  const v=state.progress[p.id]||{};
  const progress=Math.max(0,Math.min(100,Number(v.progress)||0));
  return '<div class="mp-remote-car" data-player="'+escapeHtml(p.id)+'" style="top:'+(30+i*11)+'%;left:'+(7+progress*.73)+'%"><span class="mp-remote-label">👤 '+escapeHtml(p.name||'Racer')+'</span><div class="car"><div class="car-body"></div><div class="wheel one"></div><div class="wheel two"></div></div></div>';
 }).join('');
 const bots=Math.max(0,5-players.length);
 for(let i=0;i<5;i++){
  const el=document.getElementById('bot'+i);
  if(el){el.style.top=(30+(others.length+i)*11)+'%';el.style.display=i<bots?'block':'none';}
 }
}
function render(){
 const players=presencePlayers();
 renderTrack(players);
 const bots=Math.max(0,5-players.length);
 $('mpRoster').innerHTML=players.map((p,i)=>'<span class="mp-player">👤 '+escapeHtml(p.name||'Racer')+(p.id===id()?' (YOU)':'')+'</span>').join('')+
  Array.from({length:bots},(_,i)=>'<span class="mp-player bot">🤖 AI BOT '+(i+1)+'</span>').join('');
 $('mpStart').disabled=!state.isHost||players.length<1;
 $('mpStart').textContent='START MATCH · '+players.length+' HUMAN + '+bots+' BOTS';
 $('mpLiveRoster').innerHTML=players.map(p=>{const v=state.progress[p.id]||{};return '<div class="mp-live-row"><span>'+escapeHtml(p.name||'Racer')+'</span><strong>'+Math.round(v.wpm||0)+' WPM · '+Math.round(v.progress||0)+'%</strong></div>';}).join('')+
  Array.from({length:bots},(_,i)=>'<div class="mp-live-row"><span>🤖 AI BOT '+(i+1)+'</span><strong>AI opponent</strong></div>').join('');
 $('mpLive').classList.toggle('open',state.started);
}
function showPanel(){ $('mpPanel').classList.toggle('open'); }
async function leave(){
 if(state.channel){try{await state.channel.untrack();await client().removeChannel(state.channel);}catch(e){}}
 state.channel=null;state.room=null;state.isHost=false;state.players={};state.progress={};state.started=false;
 $('mpLive').classList.remove('open');render();setStatus('You left the multiplayer room. Offline AI practice is ready.');
 if(window.VelocityGame)window.VelocityGame.resetRace();
}
async function connect(room,isHost){
 await leave();
 const c=client();state.room=room;state.isHost=isHost;state.started=false;
 const name=($('mpName').value||state.name||'Racer').trim().slice(0,18)||'Racer';
 state.name=name;localStorage.setItem('velocityPlayerName',name);$('mpName').value=name;
 setStatus('Connecting to room '+room+'…');
 const ch=c.channel('velocity-room-'+room,{config:{presence:{key:id()},broadcast:{self:false}}});
 state.channel=ch;
 ch.on('presence',{event:'sync'},()=>{render();if(!state.started&&window.VelocityGame)window.VelocityGame.resetRace();});
 ch.on('broadcast',{event:'progress'},({payload})=>{if(payload?.id!==id()){state.progress[payload.id]=payload;render();}});
 ch.on('broadcast',{event:'race_start'},({payload})=>{
  state.started=true;
  $('mpLive').classList.add('open');
  setStatus('Race starting! Get ready…');
  if(window.VelocityGame){window.VelocityGame.setPassage(payload.passage);window.VelocityGame.setRaceNumber(payload.raceNo||1);}
  render();
  setTimeout(()=>window.VelocityGame?.startNow(),3000);
 });
 ch.on('broadcast',{event:'race_finish'},({payload})=>{if(payload?.id!==id())setStatus((payload?.name||'A racer')+' finished the race!');});
 ch.subscribe(async status=>{
  if(status==='SUBSCRIBED'){
   await new Promise(resolve=>setTimeout(resolve,700));
   if(!isHost&&presencePlayers().length===0){setStatus('Room not found. Check the code or ask the host to create it.');await c.removeChannel(ch);state.channel=null;state.room=null;return;}
   if(presencePlayers().length>=5){setStatus('This room already has 5 racers. Join another room.');await c.removeChannel(ch);state.channel=null;state.room=null;return;}
   await ch.track({id:id(),name,joinedAt:Date.now()});
   setStatus('Connected · Room '+room+' · Share this code with friends. '+(isHost?'You are the host.':'Waiting for the host to start.'));
   render();
   if(window.VelocityGame)window.VelocityGame.resetRace();
  }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){setStatus('Connection failed. Check Supabase Realtime is enabled and verify your credentials.');}
 });
 $('mpCode').value=room;
}
function currentPassage(){
 const quote=$('quote');return quote?quote.textContent:'';
}
async function broadcast(event,payload){
 if(!state.channel)return;
 try{await state.channel.send({type:'broadcast',event,payload});}catch(e){setStatus('Could not send race update: '+e.message);}
}
$('mpToggle').addEventListener('click',showPanel);
$('mpCreate').addEventListener('click',async()=>{
 try{const room=code();await connect(room,true);showToast('Room created: '+room);}
 catch(e){setStatus(e.message);}
});
$('mpJoin').addEventListener('click',async()=>{
 try{const room=$('mpCode').value.trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(room))throw new Error('Enter a valid 6-character room code.');await connect(room,false);}
 catch(e){setStatus(e.message);}
});
$('mpLeave').addEventListener('click',leave);
$('mpStart').addEventListener('click',async()=>{
 if(!state.channel||!state.isHost)return;
 const humans=presencePlayers().length;if(humans<1)return;
 const passage=currentPassage();
 state.started=true;
 await broadcast('race_start',{passage,raceNo:Date.now()});
 setStatus('Race starting in 3 seconds · '+humans+' humans and '+(5-humans)+' AI bots.');
 $('mpLive').classList.add('open');render();
 setTimeout(()=>window.VelocityGame?.startNow(),3000);
});
window.addEventListener('velocity:progress',e=>{
 if(!state.channel||!state.started)return;
 const payload={id:id(),name:state.name,progress:e.detail.progress,wpm:e.detail.wpm,accuracy:e.detail.accuracy};
 state.progress[id()]=payload;broadcast('progress',payload);render();
});
window.addEventListener('velocity:finish',e=>{
 if(!state.channel||!state.started)return;
 broadcast('race_finish',{id:id(),name:state.name,...e.detail});
});
window.addEventListener('velocity:start',()=>{if(state.channel&&state.started)setStatus('Race live · Type fast and stay accurate!');});
$('mpName').value=state.name;
render();
})();