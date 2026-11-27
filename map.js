const gold='#ffd076';
function poly(ctx,ring){if(!ring.length)return;ctx.moveTo(...ring[0]);for(let i=1;i<ring.length;i++)ctx.lineTo(...ring[i]);ctx.closePath();}
function dot(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();}
function diamond(ctx,x,y,size){ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillRect(-size/2,-size/2,size,size);ctx.restore();}
function pupil(ctx,x,y,yaw,size,rotation){
  ctx.save();ctx.translate(x,y);ctx.rotate(yaw+rotation);ctx.fillStyle='#f9fff9';ctx.strokeStyle='#172322';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.72,size*.63);ctx.lineTo(0,size*.33);ctx.lineTo(-size*.72,size*.63);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
}
export function createMaps(data,interior) {
  const world=document.createElement('canvas');world.width=world.height=1650;
  const ctx=world.getContext('2d'),scale=2,offset=825;
  ctx.fillStyle='#4f5a50';ctx.fillRect(0,0,1650,1650);ctx.translate(offset,offset);ctx.scale(scale,scale);
  ctx.fillStyle='#596b52';ctx.fillRect(-131,50,263,192);
  ctx.fillStyle='#647163';ctx.fillRect(-120,-158,237,186);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const r of data.roads){
    ctx.beginPath();ctx.moveTo(...r.path[0]);for(const p of r.path.slice(1))ctx.lineTo(...p);
    ctx.lineWidth=(r.width||10)+3.8;ctx.strokeStyle='#899285';ctx.stroke();
    ctx.lineWidth=(r.width||10);ctx.strokeStyle='#a5a998';ctx.stroke();
  }
  for(const b of data.buildings){
    ctx.fillStyle=b.ref?'#6d7c77':'#758077';ctx.strokeStyle='#a3aa96';ctx.lineWidth=.65;
    ctx.beginPath();poly(ctx,b.outline);for(const h of b.holes)poly(ctx,h);ctx.fill('evenodd');ctx.stroke();
  }
  ctx.fillStyle='#3a5548';for(const [x,z] of data.trees)dot(ctx,x,z,1.8);
  const inside=document.createElement('canvas');inside.width=300;inside.height=430;
  const room=inside.getContext('2d');room.translate(150,382);room.scale(6.6,6.6);
  room.fillStyle='#667b76';room.fillRect(-13,-51,26,30);room.fillRect(-3.6,-23,7.2,24);room.fillRect(-9,-9,18,12);
  room.fillStyle='#2b423c';for(const p of interior.walls)room.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d);
  room.fillStyle='#88968c';room.fillRect(-10,-51,20,4.4);
  function draw(canvas,player,target,{indoors=false,atlas=false,bike=null}={}){
    const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
    const rotation=indoors?0:-(Math.PI/2-Math.atan2(.39474,.91879));
    const zoom=atlas?(indoors?Math.min(w*.025,h*.014):Math.min(w/350,h/350)):(indoors?5.7:2.6);
    const center=atlas?(indoors?[0,-25]:[0,-35]):[player.x,player.z];
    const positions=(x,z)=>{const dx=x-center[0],dz=z-center[1];return [w/2+(Math.cos(rotation)*dx-Math.sin(rotation)*dz)*zoom,h/2+(Math.sin(rotation)*dx+Math.cos(rotation)*dz)*zoom];};
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#35453f';ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(w/2,h/2);ctx.rotate(rotation);ctx.scale(zoom,zoom);ctx.translate(-center[0],-center[1]);
    if(indoors)ctx.drawImage(inside,-150/6.6,-382/6.6,300/6.6,430/6.6);else ctx.drawImage(world,-offset/scale,-offset/scale,world.width/scale,world.height/scale);
    ctx.restore();
    if(atlas){
      const labels=indoors?[[0,-5,'FOYER'],[0,-44,'AUDIMAX']]:[[45,39,'ARCISSTRASSE'],[5,79,'ALTE PINAKOTHEK'],[-32,-18,'HAUPTGEBÄUDE'],[23,-62,'INNENHOF'],[54,-88,'AUDIMAX'],[-130,-56,'GABELSBERGERSTRASSE'],[129,-42,'THERESIENSTRASSE']];
      ctx.font='700 13px monospace';ctx.textAlign='center';ctx.lineWidth=3;
      for(const [x,z,label] of labels){const [a,b]=positions(x,z);ctx.strokeStyle='#354139';ctx.strokeText(label,a,b);ctx.fillStyle='#f3f0dc';ctx.fillText(label,a,b);}
    }
    if(target){
      const [x,y]=positions(...target);const tx=Math.max(19,Math.min(w-20,x)),ty=Math.max(19,Math.min(h-20,y));
      ctx.strokeStyle='#ffce7399';ctx.lineWidth=2.7;ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(...positions(player.x,player.z));ctx.lineTo(tx,ty);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#292d26';diamond(ctx,tx,ty,20);ctx.fillStyle=gold;diamond(ctx,tx,ty,13);
    }
    if(bike&&!indoors){const [x,y]=positions(bike.x,bike.z);ctx.fillStyle='#172322';dot(ctx,x,y,7);ctx.fillStyle='#b9def1';dot(ctx,x,y,4.2);}
    pupil(ctx,...positions(player.x,player.z),player.yaw,atlas?10:14,rotation);
  }
  return {draw};
}
export function drawCompass(canvas,yaw,indoors) {
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const heading=((indoors?yaw*180/Math.PI:293.25+yaw*180/Math.PI)%360+360)%360;
  const names=['N','NE','E','SE','S','SW','W','NW'];ctx.textAlign='center';ctx.textBaseline='middle';
  const first=Math.floor((heading-56)/5)*5;
  for(let d=first;d<=heading+57;d+=5){
    const x=w/2+(d-heading)*5.75,f=1-Math.abs(x-w/2)/(w/2);if(f<=0)continue;
    ctx.globalAlpha=Math.min(1,f*2.3);const normalized=(d+360)%360;
    ctx.fillStyle='#eceee3';
    if(normalized%45===0){ctx.font='700 22px monospace';ctx.fillText(names[normalized/45],x,25);ctx.fillRect(x-1,43,2,11);}
    else ctx.fillRect(x-1,normalized%15===0?35:41,2,normalized%15===0?14:7);
  }
  ctx.globalAlpha=1;ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(w/2-6,57);ctx.lineTo(w/2+6,57);ctx.lineTo(w/2,67);ctx.fill();
}
