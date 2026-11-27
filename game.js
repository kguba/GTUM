import * as T from 'three';
import {createCampus} from './world.js';
import {createStudent,createBicycle} from './student.js';
import {createInterior} from './interior.js';
import {createPedestrians} from './pedestrians.js';
import {blocked,duration,stages} from './simulation.js';
import {createAudio} from './audio.js';
import {createMaps,drawCompass} from './map.js';

const byId=id=>document.getElementById(id);
const canvas=byId('world'), targetVec=new T.Vector3();
const damp=T.MathUtils.damp, clamp=T.MathUtils.clamp;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const formatTime=(time)=>[Math.floor(Math.ceil(time)/60),Math.ceil(time)%60].map(n=>String(n).padStart(2,'0')).join(':');
const options={low:{cap:1,scale:.84,shadow:0,far:225,crowd:58},balanced:{cap:1.35,scale:1,shadow:1024,far:330,crowd:88},high:{cap:1.8,scale:1,shadow:2048,far:460,crowd:115}};
const initial={x:-7.7,z:57.5,yaw:.21},bikeStart={x:-5.8,z:56.4,yaw:.05};
const relevant=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','KeyZ','KeyE','KeyF','KeyR','KeyB','KeyH','KeyM','Escape','ShiftLeft','ShiftRight','AltLeft','AltRight']);

function saved(key,fallback){
  try{return localStorage.getItem('campus-run-'+key)??fallback;}catch{return fallback;}
}
function save(key,value){try{localStorage.setItem('campus-run-'+key,value);}catch{/* Storage can be disabled. */}}

function lights(scene,inside=false){
  scene.add(new T.HemisphereLight(inside?0xfff1d9:0xd5e9ff,inside?0x61523e:0xc5bda4,inside?2.1:2.35));
  const sun=new T.DirectionalLight(inside?0xffecd2:0xffefd4,inside?1.35:2.35);
  sun.position.set(inside?-6:55,inside?12:78,inside?-7:42);
  if(!inside){
    sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-59,right:59,top:59,bottom:-59,near:1,far:180});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.00022;sun.shadow.normalBias=.065;sun.shadow.radius=2.4;
    sun.shadow.autoUpdate=false;
  }
  scene.add(sun,sun.target);return sun;
}

async function main(){
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
  catch {throw Error('WebGL 2 is unavailable. Open the local game in a current Safari, Chrome, or Firefox window with graphics acceleration enabled.');}
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const [campus,sky]=await Promise.all([
    createCampus(),
    new T.TextureLoader().loadAsync('./assets/sky.jpg')
  ]);
  sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
  const outside=new T.Scene(),inside=new T.Scene();
  outside.background=sky;outside.backgroundRotation.y=Math.PI*.58;outside.backgroundIntensity=.92;
  outside.fog=new T.Fog(0xbdc8c9,95,255);inside.background=new T.Color(0x1d2425);inside.fog=new T.Fog(0x776f60,37,95);
  outside.add(campus.group);const sun=lights(outside);lights(inside,true);
  const interior=createInterior();inside.add(interior.group);
  const student=createStudent(),bicycle=createBicycle();
  outside.add(student.group,bicycle.group);
  for(const model of [student.group,bicycle.group])model.traverse(node=>{if(node.isMesh)node.castShadow=false;});
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=64;
  const sctx=shadowCanvas.getContext('2d'),gradient=sctx.createRadialGradient(32,32,5,32,32,32);
  gradient.addColorStop(0,'#0007');gradient.addColorStop(1,'#0000');
  sctx.fillStyle=gradient;sctx.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(shadowCanvas),shadowGeo=new T.PlaneGeometry(1,1);
  const contact=new T.Mesh(shadowGeo,new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));
  contact.rotation.x=-Math.PI/2;contact.scale.set(1.37,1.38,1);
  const bikeContact=contact.clone();bikeContact.scale.set(1.17,2.6,1);outside.add(contact,bikeContact);
  const pedestrianShadow=contact.material.clone();
  const streetPedestrians=createPedestrians(campus,pedestrianShadow);
  const foyerPedestrians=createPedestrians(interior,pedestrianShadow,true);
  outside.add(streetPedestrians.group);inside.add(foyerPedestrians.group);
  const camera=new T.PerspectiveCamera(62,1,.075,350);
  const maps=createMaps(campus.data,interior),audio=createAudio(),game=byId('game');
  const p={...initial,y:0,vy:0,face:initial.yaw,phase:0,vx:0,vz:0,bikeSpeed:0,stamina:1,gait:'idle'};
  const bike={...bikeStart,occupied:false,phase:0};
  const keys=new Set(),seen=new Set();
  const clock={left:duration,started:false};
  let indoor=false,door=false,stage=0,outcome='',free=false,panel='',guide=0,guideMoved=0,lookAmount=0,walk=false,stance='',activePointer=null;
  let mapTick=0,last=performance.now(),cameraYaw=initial.yaw,returnYaw=initial.yaw,pitch=.26,pitchGoal=.26,camDistance=5.5,lookUntil=0,shadowX=Infinity,shadowZ=Infinity,hideToast;
  let preset=saved('graphics','balanced'),muted=saved('mute','false')==='true';
  const forward=new T.Vector3(),camTarget=new T.Vector3(),desired=new T.Vector3();
  const guideSteps=[
    {title:'Find your feet',keys:['W','A','S','D'],text:'Move around campus'},
    {title:'Look around',keys:['Drag'],text:'Rotate the camera with your trackpad'},
    {title:'Pick up the pace',keys:['Shift','Space'],text:'Sprint and jump'},
    {title:'Try a new stance',keys:['C','Z'],text:'Crouch and crawl, then stand up'}
  ];

  function resize() {
    const settings=options[preset]||options.balanced;
    const w=game.clientWidth,h=game.clientHeight;
    camera.aspect=w/h;camera.far=settings.far;camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,settings.cap)*settings.scale);
    renderer.setSize(w,h,false);
    const shadows=!!settings.shadow;
    renderer.shadowMap.enabled=shadows;sun.castShadow=shadows;
    if(shadows){
      if(sun.shadow.mapSize.x!==settings.shadow){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.setScalar(settings.shadow);}
      sun.shadow.needsUpdate=true;
    }
    outside.fog.near=95;outside.fog.far=settings.far*.79;
  }

  function toast(message){
    const node=byId('toast');node.textContent=message;node.classList.add('show');clearTimeout(hideToast);
    hideToast=setTimeout(()=>node.classList.remove('show'),2250);
  }

  function setMuted(on){
    muted=on;audio.setMuted(on);save('mute',on);
    const button=byId('soundBtn');
    byId('soundIcon').setAttribute('href',on?'#icon-mute':'#icon-sound');
    button.setAttribute('aria-label',on?'Unmute audio':'Mute audio');button.title=button.getAttribute('aria-label');
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(game.requestFullscreen)await game.requestFullscreen();
      else toast('Fullscreen is unavailable in this browser window.');
    }catch{toast('Fullscreen is unavailable in this browser window.');}
  }

  function showGuide(){
    byId('tutorial').hidden=guide>=guideSteps.length;
    if(guide>=guideSteps.length)return;
    const step=guideSteps[guide];
    byId('guideTitle').textContent=step.title;byId('guideCount').textContent=(guide+1)+' / '+guideSteps.length;
    byId('guideInstruction').innerHTML='<span class="keys">'+step.keys.map(k=>'<kbd>'+k+'</kbd>').join('')+'</span><span>'+step.text+'</span>';
    [...byId('guideProgress').children].forEach((el,i)=>el.classList.toggle('active',i<=guide));
  }
  function guideProgress(){
    if(guide===0&&guideMoved>2.4 || guide===1&&lookAmount>.35 ||
      guide===2&&seen.has('sprint')&&seen.has('jump') ||
      guide===3&&seen.has('crouch')&&seen.has('crawl')&&!stance){
      guide++;showGuide();if(guide===guideSteps.length)toast('Field guide complete');
    }
  }
  function playState(){
    const objective=byId('objective');
    byId('missionType').textContent=free?'FREE ROAM':outcome?'MISSION RESULT':'STORY MISSION';
    byId('missionName').textContent=free?'Explore the campus':'Late for the Lecture';
    objective.textContent=free?'Explore Arcisstraße and the Audimax':outcome==='success'?'You made it to the Audimax':outcome==='late'?'The lecture has started':stages[stage].objective;
    byId('timerRow').hidden=free||!!outcome;
  }
  function moveStage(next){if(!free&&!outcome&&next>stage){stage=next;playState();}}
  function finish(result){
    if(free||outcome)return;
    outcome=result;playState();if(result==='success')audio.finish();openPanel('result');
  }

  function focusWorld(){canvas.focus({preventScroll:true});}
  function openPanel(kind){
    panel=kind;keys.clear();activePointer=null;audio.setPaused(true);
    byId('overlay').hidden=false;
    const box=byId('panelContent'),dialog=byId('overlay').querySelector('.dialog');
    dialog.classList.toggle('wide',kind==='map');
    const titles={pause:'Paused',controls:'Controls',map:indoor?'Audimax floor plan':'Campus map',result:outcome==='success'?'You made it.':'Lecture started'};
    byId('panelTag').textContent=kind==='result'?'LATE FOR THE LECTURE':kind==='map'?'WAYFINDING':kind==='controls'?'FIELD GUIDE':'SESSION';
    byId('panelTitle').textContent=titles[kind];
    if(kind==='pause'){
      box.innerHTML='<div class="dialog-actions"><button class="primary" data-action="close">Resume</button><button class="secondary" data-action="restart">Restart mission</button><button class="secondary" data-action="free">Free roam</button></div><label class="setting">Graphics quality<select id="quality"><option value="low">Low</option><option value="balanced">Balanced</option><option value="high">High</option></select></label><label class="setting">Audio<select id="audioSettings"><option value="on">On</option><option value="off">Off</option></select></label>';
      byId('quality').value=preset;byId('audioSettings').value=muted?'off':'on';
      byId('quality').onchange=e=>{preset=e.target.value;save('graphics',preset);resize();};
      byId('audioSettings').onchange=e=>setMuted(e.target.value==='off');
    }
    if(kind==='controls'){
      const rows=[['Move / pedal / steer','W A S D'],['Look','Drag / ← →'],['Pitch camera','↑ ↓ / trackpad scroll'],['Walk / run toggle','R'],['Sprint / pedal harder','Shift'],['Jump / brake bicycle','Space'],['Crouch','C'],['Crawl','Z'],['Interact with doors','E'],['Mount / dismount bicycle','F'],['Ring bicycle bell','B'],['Map / pause','M / Esc']];
      box.innerHTML='<div class="controls-grid">'+rows.map(([label,key])=>'<div><span>'+label+'</span><kbd>'+key+'</kbd></div>').join('')+'</div><div class="dialog-actions"><button class="primary" data-action="close">Back to game</button><button class="secondary" data-action="guide">Restart field guide</button></div>';
    }
    if(kind==='map'){
      box.innerHTML='<canvas id="atlas" class="atlas" width="1024" height="620" aria-label="Campus map with player and destination"></canvas><div class="legend"><span><b>◆</b> Objective</span><span>▲ You</span><span>● Bicycle</span></div><div class="dialog-actions"><button class="primary" data-action="close">Back to game</button></div><p class="credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p>';
      drawMap(byId('atlas'),true);
    }
    if(kind==='result'){
      const description=outcome==='success'?'You reached the Audimax with '+formatTime(clock.left)+' to spare.':'The countdown expired. Try your route again or keep exploring.';
      box.innerHTML='<p>'+description+'</p><div class="dialog-actions"><button class="primary" data-action="free">Keep exploring</button><button class="secondary" data-action="restart">Restart mission</button></div>';
    }
    dialog.focus();
  }
  function closePanel(){panel='';byId('overlay').hidden=true;focusWorld();audio.setPaused(false);}
  function reset(){
    if(indoor)switchScene(false,initial.x,initial.z,initial.yaw);
    Object.assign(p,initial,{y:0,vy:0,phase:0,face:initial.yaw,vx:0,vz:0,bikeSpeed:0,stamina:1,gait:'idle'});
    Object.assign(bike,bikeStart,{occupied:false,phase:0});clock.left=duration;clock.started=false;
    door=false;stage=0;outcome='';free=false;stance='';walk=false;cameraYaw=p.yaw;pitch=pitchGoal=.26;
    playState();closePanel();updateHUD(1);
  }
  function roam(){free=true;outcome='';playState();closePanel();}
  function missionTarget() {
    if(stage===1 && p.z>1.0)return {point:[0,-1.25],height:1.3,label:'CAMPUS PASSAGE'};
    return stages[stage];
  }
  function drawMap(node,atlas=false){
    maps.draw(node,p,free||outcome?null:missionTarget().point,{indoors:indoor,atlas,bike:bike.occupied?null:bike});
  }
  byId('panelContent').onclick=e=>{
    const action=e.target.closest('[data-action]')?.dataset.action;
    if(action==='close')closePanel();if(action==='restart')reset();if(action==='free')roam();
    if(action==='guide'){guide=0;guideMoved=0;lookAmount=0;seen.clear();showGuide();closePanel();}
  };
  for(const id of ['mapBtn','atlasBtn'])byId(id).onclick=()=>openPanel('map');
  byId('pauseBtn').onclick=()=>openPanel('pause');byId('controlsBtn').onclick=()=>openPanel('controls');
  byId('closePanel').onclick=closePanel;byId('fullBtn').onclick=fullscreen;
  byId('soundBtn').onclick=()=>{audio.start();setMuted(!muted);};
  byId('skipGuide').onclick=()=>{guide=guideSteps.length;showGuide();focusWorld();};
  byId('overlay').addEventListener('pointerdown',e=>{if(e.target===byId('overlay'))closePanel();});
  document.addEventListener('visibilitychange',()=>{keys.clear();if(document.hidden&&clock.started&&!panel&&!outcome)openPanel('pause');});
  window.addEventListener('blur',()=>{keys.clear();activePointer=null;});

  function switchScene(goInside,x,z,yaw){
    indoor=goInside;
    (indoor?inside:outside).add(student.group,contact);
    Object.assign(p,{x,z,y:indoor?interior.floorAt(x,z):0,vy:0,vx:0,vz:0,face:yaw,yaw});
    cameraYaw=yaw;pitch=pitchGoal=.26;camDistance=indoor?3.8:5.5;
    audio.door();
  }
  function closeTo(point,range){return distance(p,point)<range;}
  function context(){
    if(indoor){
      if(closeTo(interior.exit,2))return ['E','Exit to the courtyard','leave'];
      return null;
    }
    if(closeTo(campus.hall,2.85))return ['E',bike.occupied?'Dismount to enter Audimax':'Enter Audimax','hall'];
    if(Math.abs(p.x)<3.5 && Math.abs(p.z-25.95)<3.3)return ['E',door?'Close main doors':'Open main doors','door'];
    if(!bike.occupied&&closeTo(bike,2.35))return ['F','Mount bicycle','bike'];
    if(bike.occupied&&Math.abs(p.bikeSpeed)<1.8)return ['F','Dismount bicycle','bike'];
    return null;
  }
  function use(){
    const action=context()?.[2];
    if(action==='door'){
      if(door&&Math.abs(p.z-25.95)<.77){toast('Step clear of the doorway');return;}
      door=!door;audio.door();
      if(door){
        moveStage(1);
        if(p.z>25.95 && Math.abs(angleDiff(p.yaw,0))<.48 && !bike.occupied){
          p.yaw=0;lookUntil=0;
        }
      }
    }
    if(action==='hall'){
      if(bike.occupied){toast('Press F to dismount first');return;}
      returnYaw=p.yaw;switchScene(true,0,0,0);moveStage(3);
    }
    if(action==='leave'){switchScene(false,campus.hall.x,campus.hall.z,returnYaw+Math.PI);}
  }
  function bicycleAction(){
    if(indoor)return;
    if(bike.occupied){
      const side=Math.PI*.5-p.face;
      const offsets=[1,-1].map(sign=>[p.x+Math.sin(side)*.83*sign,p.z+Math.cos(side)*.83*sign]);
      const spot=offsets.find(([x,z])=>!blocked(campus,x,z,.30,!door));
      if(!spot){toast('Move away from the wall to dismount');return;}
      bike.occupied=false;[p.x,p.z]=spot;p.y=0;p.bikeSpeed=0;p.vx=p.vz=0;return;
    }
    if(!closeTo(bike,2.35)||p.y>.24)return;
    bike.occupied=true;p.x=bike.x;p.z=bike.z;p.y=p.vy=0;p.face=bike.yaw;p.bikeSpeed=0;p.vx=p.vz=0;stance='';
    p.phase=bike.phase;toast('W pedal · A/D steer · Space brake');
  }

  window.addEventListener('keydown',e=>{
    if(!relevant.has(e.code)||e.metaKey||e.ctrlKey)return;
    if(e.target instanceof HTMLSelectElement && e.code!=='Escape')return;
    if(panel&&e.code==='Space'&&e.target.closest('button'))return;
    e.preventDefault();audio.start();
    if(e.code==='Escape'){if(e.repeat)return;panel?closePanel():openPanel('pause');return;}
    if(!e.repeat&&(e.code==='KeyM'||e.code==='KeyH')){
      const next=e.code==='KeyM'?'map':'controls';panel===next?closePanel():openPanel(next);return;
    }
    if(panel)return;
    keys.add(e.code);if(e.repeat)return;
    if(e.code==='KeyE')use();
    if(e.code==='KeyF')bicycleAction();
    if(e.code==='KeyR'&&!bike.occupied){walk=!walk;toast(walk?'Walking pace':'Running pace');}
    if(e.code==='KeyB'&&bike.occupied)audio.bell();
    if(!bike.occupied){
      if(e.code==='KeyC'){stance=stance==='crouch'?'':'crouch';seen.add('crouch');}
      if(e.code==='KeyZ'){stance=stance==='crawl'?'':'crawl';seen.add('crawl');}
      if(e.code==='Space'&&!stance&&p.y<=(indoor?interior.floorAt(p.x,p.z):0)+.045){p.vy=5.15;seen.add('jump');}
    }
    if(['KeyW','KeyS','KeyA','KeyD','Space','KeyF','KeyE'].includes(e.code))clock.started=true;
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('pointerdown',e=>{
    if(panel||e.button!==0)return;focusWorld();audio.start();activePointer=e.pointerId;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(panel||activePointer!==e.pointerId)return;
    p.yaw+=e.movementX*.006;pitchGoal=clamp(pitchGoal-e.movementY*.005,-.13,.70);lookUntil=performance.now()+900;
    lookAmount+=Math.hypot(e.movementX,e.movementY)*.006;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{activePointer=null;});
  canvas.addEventListener('wheel',e=>{
    if(panel||e.ctrlKey)return;
    e.preventDefault();p.yaw+=e.deltaX*.0027;pitchGoal=clamp(pitchGoal+e.deltaY*.0018,-.13,.70);
    lookUntil=performance.now()+900;lookAmount+=Math.hypot(e.deltaX,e.deltaY)*.002;
  },{passive:false});

  function step(dt,now){
    const has=(a,b)=>keys.has(a)||!!(b&&keys.has(b));
    const slide=Number(has('KeyD'))-Number(has('KeyA')), advance=Number(has('KeyW'))-Number(has('KeyS'));
    const yawInput=Number(has('ArrowRight'))-Number(has('ArrowLeft')), pitchInput=Number(has('ArrowDown'))-Number(has('ArrowUp'));
    if(yawInput||pitchInput){p.yaw+=yawInput*dt*1.72;pitchGoal=clamp(pitchGoal+pitchInput*dt*.95,-.13,.70);lookUntil=now+900;lookAmount+=dt*1.5;}
    const sprint=has('ShiftLeft','ShiftRight'), zone=indoor?interior:campus;
    const floor=(x,z)=>indoor?interior.floorAt(x,z):0;
    const yBefore=floor(p.x,p.z), grounded=p.y<=yBefore+.055&&p.vy<=0;
    if(bike.occupied){
      const brake=has('Space')||advance<0,max=sprint?10.7:7.7;
      p.bikeSpeed=damp(p.bikeSpeed,brake?0:advance>0?max:0,brake?5.8:advance?1.8:.63,dt);
      if(p.bikeSpeed<.065)p.bikeSpeed=0;
      p.face+=slide*dt*(p.bikeSpeed>0?clamp(1.75-p.bikeSpeed*.09,.64,1.7):1.1);
      p.vx=Math.sin(p.face)*p.bikeSpeed;p.vz=-Math.cos(p.face)*p.bikeSpeed;
      if(now>lookUntil&&activePointer===null)p.yaw+=angleDiff(p.yaw,p.face)*Math.min(1,dt*2.5);
      p.gait='cycle';
    }else{
      const norm=Math.max(1,Math.hypot(slide,advance));
      const x=(Math.sin(p.yaw)*advance+Math.cos(p.yaw)*slide)/norm;
      const z=(-Math.cos(p.yaw)*advance+Math.sin(p.yaw)*slide)/norm;
      const moving=!!(advance||slide), fast=sprint&&moving&&!stance&&p.stamina>.015;
      const walking=walk||has('AltLeft','AltRight');
      p.gait=!grounded?'jump':stance||(!moving?'idle':fast?'sprint':walking?'walk':'run');
      const speed=stance==='crawl'?1.0:stance==='crouch'?1.67:fast?6.7:walking?1.79:4.0;
      p.vx=damp(p.vx,x*speed,grounded?12:4,dt);p.vz=damp(p.vz,z*speed,grounded?12:4,dt);
      if(moving)p.face+=angleDiff(p.face,Math.atan2(x,-z))*Math.min(1,dt*13);
      p.stamina=clamp(p.stamina+(fast?-.117:.17)*dt,0,1);if(fast)seen.add('sprint');
    }
    const radius=bike.occupied?.50:.30,closed=!indoor&&!door;
    const prevX=p.x,prevZ=p.z;
    const nx=p.x+p.vx*dt,nz=p.z+p.vz*dt;
    if(!blocked(zone,nx,p.z,radius,closed))p.x=nx;else p.vx=0;
    if(!blocked(zone,p.x,nz,radius,closed))p.z=nz;else p.vz=0;
    const moved=Math.hypot(prevX-p.x,prevZ-p.z);
    if(bike.occupied&&moved<.2*p.bikeSpeed*dt)p.bikeSpeed*=.82;
    const elevation=floor(p.x,p.z);
    if(bike.occupied || grounded&&Math.abs(elevation-yBefore)<.24){p.y=elevation;p.vy=0;}
    else{
      p.vy-=14.5*dt;p.y+=p.vy*dt;
      if(p.y<elevation){if(p.vy<-3.25)audio.step(indoor,true);p.y=elevation;p.vy=0;}
    }
    if(bike.occupied){
      bike.x=p.x;bike.z=p.z;bike.yaw=p.face;bike.phase+=moved*2.33;p.phase=bike.phase;
    }else if(moved>0){
      const prior=Math.floor(p.phase/Math.PI);
      p.phase+=moved*(p.gait==='sprint'?2.7:p.gait==='run'?3.35:4.4);
      if(grounded&&prior!==Math.floor(p.phase/Math.PI)&&p.gait!=='crawl')audio.step(indoor,p.gait==='sprint');
      guideMoved+=moved;
    }
    if(!free&&!outcome){
      if(!indoor&&stage<=1&&p.z<-43&&Math.abs(p.x)<12)moveStage(2);
      if(indoor&&p.z<-22.2)moveStage(4);
      if(indoor&&closeTo(interior.goal,2.35))finish('success');
    }
    guideProgress();
  }

  function updateCamera(dt){
    cameraYaw+=angleDiff(cameraYaw,p.yaw)*Math.min(1,dt*14);
    pitch=damp(pitch,pitchGoal,10,dt);
    const zone=indoor?interior:campus;
    const base=indoor?3.9:5.55;
    const aimHeight=stance==='crawl'?.77:stance==='crouch'?1.04:1.31;
    forward.set(Math.sin(cameraYaw),0,-Math.cos(cameraYaw));
    camTarget.set(p.x,p.y+aimHeight,p.z);
    const deltaX=-forward.x*Math.cos(pitch),deltaZ=-forward.z*Math.cos(pitch);
    let available=base;
    for(let t=.17;t<=base;t+=.17){
      if(blocked(zone,p.x+t*deltaX,p.z+t*deltaZ,.17,!indoor&&!door)){
        available=Math.max(.12,t-.29);break;
      }
    }
    camDistance=available<camDistance?available:damp(camDistance,available,5,dt);
    const y=Math.max(p.y+.62,camTarget.y+Math.sin(pitch)*camDistance);
    desired.set(p.x+deltaX*camDistance,y,p.z+deltaZ*camDistance);
    if(indoor){
      desired.y=Math.min(desired.y,interior.floorAt(desired.x,desired.z)+3.02);
    }else if(Math.abs(desired.x)<3.25&&desired.z<26&&desired.z> -42.65){
      desired.y=Math.min(desired.y,3.14);
    }
    camera.position.copy(desired);
    camera.lookAt(camTarget.addScaledVector(forward,2.4));
    if(!indoor){
      campus.faceTrees(Math.atan2(camera.position.x-p.x,camera.position.z-p.z));
      if(Math.hypot(p.x-shadowX,p.z-shadowZ)>9||sun.shadow.needsUpdate){
        const x=Math.round(p.x/4)*4,z=Math.round(p.z/4)*4;
        sun.position.set(x+39,73,z+36);sun.target.position.set(x,0,z);
        sun.shadow.needsUpdate=true;shadowX=p.x;shadowZ=p.z;
      }
    }
  }
  function updateMarker(){
    const marker=byId('marker'),target=missionTarget();
    marker.hidden=!!outcome||free;
    if(marker.hidden)return;
    const [x,z]=target.point;
    targetVec.set(x,target.height+(indoor?interior.floorAt(x,z):0),z).project(camera);
    const inFront=(x-camera.position.x)*forward.x+(z-camera.position.z)*forward.z>0;
    const w=game.clientWidth,h=game.clientHeight;
    const horizontal=inFront?targetVec.x:targetVec.x>0?-1.3:1.3;
    const extent=Math.max(0,(w-168)/w);
    marker.style.left=(clamp(horizontal,-extent,extent)*.5+.5)*w+'px';
    marker.style.top=clamp((1-targetVec.y)*.5*h,Math.min(174,h*.48),h*.77)+'px';
    marker.style.opacity=inFront?'1':'.78';
    byId('markerLabel').textContent=target.label;
    byId('markerDistance').textContent=Math.round(Math.hypot(x-p.x,z-p.z))+' m';
  }
  function updateHUD(dt){
    if(!free&&!outcome){byId('timer').textContent=formatTime(clock.left);byId('timerRow').classList.toggle('urgent',clock.left<45);}
    const action=context(),hint=byId('context');hint.hidden=!action||!!panel;
    const message=action?action[0]+': '+action[1]:'';
    if(hint.dataset.message!==message){
      hint.dataset.message=message;hint.innerHTML=action?'<kbd>'+action[0]+'</kbd>'+action[1]:'';
    }
    const named=indoor?(p.z<-22?'Audimax':'Building 0509'):(p.z<-43&&p.z>-114&&p.x>-47&&p.x<78?'Inner courtyard':p.z<26&&p.z>-43&&Math.abs(p.x)<4?'Main building':'Arcisstraße');
    byId('district').textContent=indoor?'TUM MAIN CAMPUS':'MAXVORSTADT';byId('location').textContent=named;
    byId('mode').textContent=bike.occupied?(p.bikeSpeed>.3?Math.round(p.bikeSpeed*3.6)+' KM/H':'ON BICYCLE'):stance?stance.toUpperCase():p.gait==='sprint'?'SPRINT':'ON FOOT';
    byId('statusIcon').setAttribute('href',bike.occupied?'#icon-bike':'#icon-walk');
    byId('stamina').style.width=p.stamina*100+'%';
    updateMarker();mapTick+=dt;
    if(mapTick>1/15){drawMap(byId('minimap'));drawCompass(byId('compass'),cameraYaw,indoor);mapTick=0;}
  }
  let accumulator=0;
  function frame(now){
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(elapsed,.10);last=now;
    if(!panel){
      if(clock.started&&!free&&!outcome){
        clock.left=Math.max(0,clock.left-elapsed);
        if(clock.left===0)finish('late');
      }
      accumulator+=dt;
      while(accumulator>=1/90&&!panel){step(1/90,now);accumulator-=1/90;}
    } else accumulator=0;
    campus.update(dt,door);
    student.group.position.set(p.x,p.y,p.z);student.group.rotation.y=-p.face;
    student.update({gait:p.gait,phase:p.phase,moving:Math.hypot(p.vx,p.vz)>.16,dt:panel?0:dt});
    bicycle.group.position.set(bike.x,0,bike.z);bicycle.group.rotation.y=-bike.yaw;
    bicycle.update(bike.phase);
    const ground=indoor?interior.floorAt(p.x,p.z):.054;
    contact.position.set(p.x,ground+.017,p.z);contact.visible=!bike.occupied;
    contact.material.opacity=clamp(1-(p.y-ground)*.70,.28,1);
    bikeContact.position.set(bike.x,.056,bike.z);bikeContact.rotation.set(-Math.PI/2,0,-bike.yaw);
    const pedestrians=indoor?foyerPedestrians:streetPedestrians;
    pedestrians.update(panel?0:dt,p,indoor?null:bike,options[preset].crowd);
    audio.update(indoor);updateCamera(dt);
    renderer.render(indoor?inside:outside,camera);updateHUD(dt);
    requestAnimationFrame(frame);
  }
  if(!options[preset])preset='balanced';
  setMuted(muted);resize();addEventListener('resize',resize);
  showGuide();playState();focusWorld();updateCamera(1);
  updateHUD(1);
  requestAnimationFrame(now=>{frame(now);byId('load').hidden=true;});
}

main().catch(error=>{
  console.error(error);
  byId('loadTitle').textContent='The campus could not load';
  byId('loadMessage').textContent=error.message||'Refresh the local game to try again.';
});
