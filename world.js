import * as T from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

const PI=Math.PI, v=(x,y,z)=>new T.Vector3(x,y,z);
let seed=8945;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const loader=new T.TextureLoader();
function mat(color,map=null) {return new T.MeshStandardMaterial({color,map,roughness:.89});}
const boxGeo=new T.BoxGeometry(), tubeGeo=new T.CylinderGeometry(1,1,1,12),ballGeo=new T.SphereGeometry(1,14,10);
function transform(x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
  const obj=new T.Object3D();obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.set(rx,ry,rz);obj.updateMatrix();return obj.matrix;
}
function batch(root) {
  const items=new Map();
  function part(g,m,matrix) {let key=g.uuid+m.uuid;if(!items.has(key))items.set(key,{g,m,ms:[]});items.get(key).ms.push(matrix);}
  const box=(m,x,y,z,w,h,d,ry=0)=>part(boxGeo,m,transform(x,y,z,w,h,d,0,ry));
  const ball=(m,x,y,z,w,h,d,rz=0)=>part(ballGeo,m,transform(x,y,z,w,h,d,0,0,rz));
  function tube(m,a,b,r) {const dir=b.clone().sub(a),len=dir.length();const o=new T.Object3D();o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());o.scale.set(r,len,r);o.updateMatrix();part(tubeGeo,m,o.matrix);}
  function flush() {for(const {g,m,ms} of items.values()){let mesh=new T.InstancedMesh(g,m,ms.length);ms.forEach((mx,i)=>mesh.setMatrixAt(i,mx));mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();root.add(mesh);}items.clear();}
  return {box,ball,tube,part,flush};
}
function quad(a,b,c,d,uv) {
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
  const u=uv||[[0,0],[1,0],[1,1],[0,1]];g.setAttribute('uv',new T.Float32BufferAttribute([...u[0],...u[1],...u[2],...u[0],...u[2],...u[3]],2));g.computeVertexNormals();return g;
}
function textPanel(root,{x,y,z,w,h,label,color='#222724',bg='',font='600',ry=0,secondary='',vertical=false}) {
  const cn=document.createElement('canvas');cn.width=1024;cn.height=Math.max(48,Math.min(1400,Math.round(1024*h/w)));
  const c=cn.getContext('2d');if(bg){c.fillStyle=bg;c.fillRect(0,0,cn.width,cn.height);}
  const fs=Math.min(cn.height*(secondary?.35:.73),cn.width/Math.max(1,label.length)*1.65);
  c.font=font+' '+fs+'px Arial';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(label,cn.width/2,cn.height*(secondary?.38:.5));
  if(secondary){c.font='500 '+Math.min(fs*.47,cn.width/(secondary.length*.52))+'px Arial';c.fillText(secondary,cn.width/2,cn.height*.69);}
  const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,color:bg?0xece9df:0xffffff,transparent:!bg,alphaTest:bg?0:.07,side:T.DoubleSide}));
  mesh.position.set(x,y,z);mesh.rotation.y=ry;root.add(mesh);return mesh;
}
const mainIDs=['r6758375','w10053349'];
export async function createCampus() {
  const resp=await fetch('./assets/campus.json');if(!resp.ok)throw Error('Campus map could not load.');
  const data=await resp.json(), group=new T.Group(), st=batch(group),{box,ball,tube}=st;
  const textures=[];
  function texture(file,repeat=true){
    let tex;
    textures.push(new Promise((resolve,reject)=>{
      tex=loader.load('./assets/'+file,resolve,undefined,()=>reject(Error('Could not load campus texture '+file+'.')));
    }));
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }
  const walls=[],polygons=[],patches=new Map();
  function surface(m,g){if(!patches.has(m))patches.set(m,[]);patches.get(m).push(g);}
  function ground(m,x,z,w,d,repeat=3,y=0) {
    surface(m,quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],[[0,0],[w/repeat,0],[w/repeat,d/repeat],[0,d/repeat]]));
  }
  const pav=mat(0xcfccc1,texture('concrete_pavement.jpg')),asphalt=mat(0xb9b8b4,texture('asphalt_04.jpg')),grass=mat(0xc4cd80,texture('grass_ground.jpg'));
  const plaster=mat(0xe8e6db),stone=mat(0xaaa99b),sand=mat(0xbcb4a2),trim=mat(0x777c79),dark=mat(0x343d3f),metal=mat(0x8a9090),bronze=mat(0x5b7066),white=mat(0xc9c5ae),wood=mat(0x947458),roof=mat(0x62615d),blue=mat(0x0067a0);
  const glasses=Array.from({length:4},(_,i)=>mat(0xffffff,texture('glass-'+i+'.jpg',false)));
  const facades=['ochre','stone','modern','brick'].map(id=>mat(0xffffff,texture('facade-'+id+'.jpg')));
  const coarse=mat(0xe4d9c7,texture('white_sandstone_blocks_02.jpg'));
  for(const m of [...facades,coarse,roof])m.side=T.DoubleSide;
  ground(pav,0,0,960,950,3.8,-.01);
  const sett=mat(0xbab3a1,texture('cobblestone_floor_04.jpg'));
  ground(sett,0,-21.35,5.65,42.7,2.75,.003);
  ground(sett,0,20.6,5.65,9.5,2.75,.004);
  ground(grass,0,146,240,187,4.8,.004);ground(grass,-88,89,66,69,4,.006);ground(grass,80,87,63,65,4,.008);
  const curb=mat(0xc1bcad),paint=mat(0xe7e2ce);
  for(const road of data.roads){
    const w=road.width||10;
    for(let i=1;i<road.path.length;i++){
      const [x,z]=road.path[i-1],[x2,z2]=road.path[i],dx=x2-x,dz=z2-z,l=Math.hypot(dx,dz);if(l<.01)continue;
      const ux=dx/l,uz=dz/l,nx=-uz,nz=ux;
      const at=(along,side,y)=>[x+ux*along+nx*side,y,z+uz*along+nz*side];
      surface(pav,quad(at(0,-w/2-3.2,.021),at(0,w/2+3.2,.021),at(l,w/2+3.2,.021),at(l,-w/2-3.2,.021),[[0,0],[(w+6.4)/3.8,0],[(w+6.4)/3.8,l/3.8],[0,l/3.8]]));
      surface(asphalt,quad(at(0,-w/2,.032),at(0,w/2,.032),at(l,w/2,.032),at(l,-w/2,.032),[[0,0],[w/5,0],[w/5,l/5],[0,l/5]]));
      for(const sign of [-1,1]) {
        const [cx,,cz]=at(l/2,sign*w/2,0);box(curb,cx,.067,cz,l,.1,.14,-Math.atan2(dz,dx));
      }
      if(w>8)for(let s=3;s<l-3;s+=10)surface(paint,quad(at(s,-.08,.044),at(s,.08,.044),at(s+3,.08,.044),at(s+3,-.08,.044)));
      if(road.name==='Arcisstraße'&&w>13)for(let s=2;s<l-2;s+=7) for(const side of [-1,1])surface(paint,quad(at(s,side*(w/2-1.6),.045),at(s,side*(w/2-1.6)+.1,.045),at(s+3,side*(w/2-1.6)+.1,.045),at(s+3,side*(w/2-1.6),.045)));
    }
  }
  function rectwall(x,z,w,d) {walls.push({x,z,w,d});}
  function body(x,y,z,w,h,d,m=plaster,solid=false){box(m,x,y,z,w,h,d);if(solid)rectwall(x,z,w,d);}
  const buildings=data.buildings;
  for(const b of buildings){
    const xs=b.outline.map(p=>p[0]),zs=b.outline.map(p=>p[1]);const bnds={xmin:Math.min(...xs),xmax:Math.max(...xs),zmin:Math.min(...zs),zmax:Math.max(...zs)};
    if(mainIDs.includes(b.id)||bnds.xmin>340||bnds.xmax< -340||bnds.zmin>350||bnds.zmax< -380)continue;
    if(b.kind==='roof'||b.kind==='carport')continue;
    const historic=['w31095009','w50300147','w61408163'].includes(b.id);
    const auditorium=b.id==='w50299848',museum=b.name==='Alte Pinakothek';
    const height=b.height||((b.levels||4)*3.45+(historic?2:.7));
    let material=facades[historic?0:museum?3:auditorium?2:Math.floor(random()*3)];
    for(const ring of [b.outline,...b.holes]){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],d=ring[(i+1)%ring.length],len=Math.hypot(d[0]-a[0],d[1]-a[1]);
        if(len<.05)continue;
        surface(material,quad([a[0],0,a[1]],[d[0],0,d[1]],[d[0],height,d[1]],[a[0],height,a[1]],[[0,0],[len/(historic?14:13),0],[len/(historic?14:13),1],[0,1]]));
        if(Math.abs(a[0])<155 && a[1]>-170 && a[1]<140 && len>2){
          const rot=-Math.atan2(d[1]-a[1],d[0]-a[0]);box(historic?sand:trim,(a[0]+d[0])/2,height-.12,(a[1]+d[1])/2,len+.25,.33,.53,rot);
          if(historic||museum)box(sand,(a[0]+d[0])/2,height*.25,(a[1]+d[1])/2,len+.08,.19,.29,rot);
        }
      }
    }
    const shape=new T.Shape(b.outline.map(p=>new T.Vector2(p[0],-p[1])));shape.holes=b.holes.map(r=>new T.Path(r.map(p=>new T.Vector2(p[0],-p[1]))));
    const g=new T.ShapeGeometry(shape).rotateX(-PI/2).translate(0,height,0);
    surface(roof,g.index?g.toNonIndexed():g);
    polygons.push({...bnds,outline:b.outline,holes:b.holes});
  }
  // The two glazed entrance portals frame a continuous public passage into the campus.
  for(const side of [-1,1]){
    body(side*12.6,5.1,20.4,19.4,10.2,12,plaster,true);
    body(side*14.45,5.4,7.2,15.6,10.8,14.4,plaster,true);
    body(side*35.9,10.35,-12.4,66,20.7,24.8,plaster,true);
    body(side*14.65,10,-33.55,23.5,20,17.5,plaster,true);
    body(side*62.4,9.7,-33.55,13.1,19.4,17.5,plaster,true);
    // Passage linings, travertine base and slim brass reveals.
    box(coarse,side*2.93,1.6,20.4,.13,3.2,12);
    box(sand,side*2.95,1.64,-21.35,.15,3.28,42.7);
    box(dark,side*2.84,.13,-5,.09,.26,61);
    for(let z=-39;z<27;z+=5.4)box(trim,side*2.84,1.65,z,.06,3.29,.045);
  }
  body(0,8.2,20.4,6.05,9.7,12,plaster);
  body(0,12.1,-21.4,6.1,17.5,42.8,plaster);
  box(sand,0,11.53,13.2,45.65,2.76,26.6);
  // The open court cuts through the low block at ground level. Upper bands shape the street façade.
  for(const end of [-1,1])for(let z=1;z<26;z+=2.15) {
    box(glasses[(Math.abs(Math.round(z)))%4],end*22.57,11.59,z,.22,2.25,1.8);
    box(trim,end*22.68,10.38,z,.37,.14,2.16);
  }
  for(let x=-21.7,i=0;x<22;x+=1.82,i++) {
    box(dark,x,11.58,26.57,1.58,2.45,.09);
    box(glasses[i%4],x,11.55,26.65,1.42,2.16,.12);
    box(sand,x-.87,11.55,26.78,.20,2.72,.62);
    box(trim,x,10.34,26.75,1.57,.11,.42);
  }
  box(stone,0,13.05,13.2,45.9,.22,27.0);box(dark,0,13.17,13.2,45.65,.11,26.8);
  for(let x=-20.2,i=0;x<22;x+=4.07,i++) {
    box(stone,x,6.79,26.413,1.63,3.53,.08);box(dark,x+.03,6.78,26.46,1.40,3.33,.08);
    box(glasses[(i+1)%4],x,6.77,26.52,1.26,3.02,.06);
    box(sand,x,5.15,26.58,1.67,.15,.34);
    if(Math.abs(x)>6)box(coarse,x,.39,26.43,4.05,.78,.09);
  }
  // Five-storey main block with continuous repeated office bays and a recessed roof storey.
  for(const [z,lower,upper] of [[.16,-68,68],[-42.82,-26,26],[-24.82,-54,-27],[-24.82,27.4,55],[-42.82,56,68],[-42.82,-68,-55.6]]){
    const sign=z>0?1:-1;
    for(let x=lower+.85,j=0;x<upper;x+=2.76,j++)for(let f=0;f<5;f++){
      const yy=2.26+f*3.88;if(Math.abs(x)<3.6&&f===0)continue;
      box(trim,x,yy,z,1.52,2.41,.09);
      box(glasses[(f+j)%4],x,yy,z+.065*sign,1.35,2.21,.08);
      box(sand,x,yy-1.23,z+.11*sign,1.64,.11,.29);
    }
  }
  box(trim,0,20.8,-12.4,138.5,.26,25.45);
  box(glasses[2],0,21.75,-13.5,113,1.8,16.9);
  for(let x=-56;x<57;x+=1.55)box(trim,x,21.8,-5.01,.085,1.8,.08);
  box(sand,0,22.83,-13.3,114.7,.23,18.42);
  box(coarse,0,3.48,26.78,11.3,.36,2.38);
  textPanel(group,{x:0,y:4.12,z:26.48,w:10.2,h:.85,label:'TECHNISCHE UNIVERSITÄT',font:'500'});
  textPanel(group,{x:0,y:3.85,z:-42.9,w:5.1,h:.75,label:'HAUPTGEBÄUDE',ry:PI,color:'#eeeeea',bg:'#29383c'});
  const doorGroup=new T.Group();group.add(doorGroup);const leaves=[];
  for(const side of [-1,1]){
    const leaf=new T.Group(),sb=batch(leaf);sb.box(dark,0,.07,0,2.8,.14,.11);sb.box(dark,0,3.07,0,2.8,.14,.11);
    sb.box(dark,-1.35,1.56,0,.1,3.03,.11);sb.box(dark,1.35,1.56,0,.1,3.03,.11);sb.box(metal,side*-.9,1.24,.1,.05,.52,.045);
    const glass=new T.Mesh(new T.BoxGeometry(2.6,2.9,.035),new T.MeshStandardMaterial({color:0x576970,transparent:true,opacity:.39,roughness:.22}));glass.position.y=1.55;leaf.add(glass);sb.flush();leaf.position.set(side*1.41,0,25.95);leaves.push(leaf);doorGroup.add(leaf);
  }
  const lightStrip=new T.MeshBasicMaterial({color:0xffebbc});
  const waymark=mat(0x989280);
  for(const z of [18,10,2,-6,-14,-22,-30,-38]){
    box(waymark,-.14,.007,z,.36,.006,.043,.58);
    box(waymark,.14,.007,z,.36,.006,.043,-.58);
  }
  for(let z=-39;z<=23;z+=7){if(z>1&&z<14)continue;box(lightStrip,0,3.27,z,1.62,.04,.26);box(trim,0,3.30,z,1.8,.06,.40);}
  for(const side of [-1,1]){
    box(metal,side*2.85,1.54,-11,.04,1.48,3.24);
    textPanel(group,{x:side*2.813,y:1.53,z:-11,w:3.21,h:1.43,label:'AUDIMAX',secondary:'Innenhof · Gebäude 0509',bg:'#0a385a',color:'white',ry:-side*PI/2});
  }
  for(const sg of [-1,1]){
    ground(grass,sg*36,13.8,24.5,22.8,4,.024);
    for(let k=0;k<3;k++){
      const x=sg*(24.6+k*3.8);const z=27.5+k*.15;
      tube(metal,v(x,0,z),v(x,8.5,z),.048);box(blue,x+sg*.72,6.38,z,1.42,3.98,.03);
      textPanel(group,{x:x+sg*.72,y:7.63,z:z+.027,w:1.16,h:.55,label:'TUM',font:'900',color:'#ffffff'});
    }
  }
  // Roof lantern and clock tower of the Thiersch wing.
  const tx=-64,tz=-78;box(sand,tx,20,tz,6.5,17,6.3);box(coarse,tx,29,tz,7.1,.67,6.95);
  const clock=document.createElement('canvas');clock.width=clock.height=192;const cc=clock.getContext('2d');cc.fillStyle='#d8caad';cc.fillRect(0,0,192,192);cc.translate(96,96);
  cc.strokeStyle='#333a35';cc.lineWidth=3;cc.beginPath();cc.arc(0,0,84,0,2*PI);cc.stroke();
  for(let i=0;i<12;i++){cc.rotate(PI/6);cc.fillStyle='#353a34';cc.fillRect(-2,-76,4,10);}
  cc.lineWidth=5;cc.beginPath();cc.moveTo(-29,10);cc.lineTo(0,0);cc.lineTo(-25,-49);cc.stroke();
  const clockTex=new T.CanvasTexture(clock);clockTex.colorSpace=T.SRGBColorSpace;const clockM=mat(0xffffff,clockTex);
  box(clockM,tx,25.3,tz+3.19,3.85,3.85,.06);box(clockM,tx+3.29,25.3,tz,.06,3.85,3.85);
  for(let i=0;i<4;i++){const a=i*PI/2;box(dark,tx+Math.cos(a)*2.1,30.2,tz+Math.sin(a)*2.1,1.1,2.1,1.1);}
  const top=new T.Mesh(new T.ConeGeometry(5.2,4,4),roof);top.rotation.y=PI/4;top.position.set(tx,33.1,tz);group.add(top);
  // Bicycle stands, benches and street furniture.
  const tyre=mat(0x282a29),spoke=mat(0xa3a7a3),bikeRed=mat(0x975849),bikeBlue=mat(0x466170);
  const ring=new T.TorusGeometry(1,.066,5,26);
  function parkedBike(x,z,a,scale=1){
    const geom=(lx,yy,lz)=>v(x+Math.cos(a)*lx+Math.sin(a)*lz,yy*scale,z-Math.sin(a)*lx+Math.cos(a)*lz);
    const wheels=[-.54,.54];for(const lz of wheels){const p=geom(0,.34,lz);
      st.part(ring,tyre,transform(p.x,p.y,p.z,.325,.325,.325,0,a+PI/2));for(let i=0;i<4;i++){const t=i*PI/4;tube(spoke,geom(0,.34-Math.sin(t)*.31,lz-Math.cos(t)*.31),geom(0,.34+Math.sin(t)*.31,lz+Math.cos(t)*.31),.006);}
    }
    const bm=random()>.5?bikeRed:bikeBlue;for(const [a1,a2] of [[[.34,.54],[.38,0]],[[.38,0],[.84,.19]],[[.84,.19],[.34,.54]],[[.84,.19],[.82,-.37]],[[.82,-.37],[.38,0]],[[.82,-.37],[.34,-.54]]])tube(bm,geom(0,...a1),geom(0,...a2),.025);
    tube(tyre,geom(0,.88,.08),geom(0,.89,.33),.047);tube(metal,geom(-.22,.99,-.39),geom(.22,.99,-.39),.019);
  }
  function rack(x,z,n,count=0){
    for(let i=0;i<n;i++){
      const px=x+i*.89;for(const pz of [z-.37,z+.37])tube(metal,v(px,.02,pz),v(px,.70,pz),.037);
      tube(metal,v(px,.71,z-.37),v(px,.71,z+.37),.038);if(i<count)parkedBike(px+.2,z+.06,(random()-.5)*.22);
    }
  }
  rack(-24.1,29.7,11,8);rack(10.2,29.5,11,8);rack(7,-48,7,5);rack(-35,51.4,6,4);rack(50,-52,6,4);
  function bench(x,z,a){
    const to=(d,e)=>[x+Math.cos(a)*d+Math.sin(a)*e,z-Math.sin(a)*d+Math.cos(a)*e];
    for(let i=-2;i<=2;i++){let [bx,bz]=to(0,i*.1);box(wood,bx,.47,bz,1.92,.074,.088,a);}
    for(let i=0;i<3;i++){let [bx,bz]=to(0,-.24);box(wood,bx,.63+i*.111,bz,1.92,.085,.055,a);}
    for(const xx of [-.71,.71]){let [bx,bz]=to(xx,0);box(dark,bx,.23,bz,.10,.43,.45,a);}
    rectwall(x,z,Math.abs(Math.cos(a))*1.9+.36,Math.abs(Math.sin(a))*1.9+.39);
  }
  [[-32,25,0],[31,27,0],[-36,51,0],[13,-52,.25],[-7,-60,PI],[4,-61,PI],[78,52,PI],[-76,52,PI]].forEach(args=>bench(...args));
  for(let x=-149;x<=149;x+=21)for(const sign of [-1,1]){
    const z=sign>0?48.3:30.04;if(Math.abs(x)<12&&sign<0)continue;
    tube(trim,v(x,0,z),v(x,6.7,z),.076);tube(metal,v(x,6.63,z),v(x,6.85,z-sign*1.25),.046);
    box(dark,x,6.83,z-sign*1.32,.34,.13,.85);box(white,x,6.75,z-sign*1.32,.29,.025,.76);rectwall(x,z,.16,.16);
  }
  function signpost(x,z,label){
    tube(trim,v(x,0,z),v(x,3.15,z),.046);box(dark,x,2.88,z,2.09,.4,.09);
    textPanel(group,{x,y:2.88,z:z+.055,w:2.08,h:.39,label,color:'#f7f5e6',bg:'#213c69'});
  }
  signpost(-29,48.4,'Arcisstraße');signpost(100,47.7,'Arcisstraße');
  // Entrance and lecture hall wayfinding.
  function pylon(x,z,angle,title,sub){
    box(dark,x,1.29,z,1.05,2.58,.16,angle);
    textPanel(group,{x:x+Math.sin(angle)*.09,y:1.38,z:z+Math.cos(angle)*.09,w:.94,h:1.98,label:title,secondary:sub,color:'#ffffff',bg:'#005b9c',ry:angle});
    rectwall(x,z,1.05,.21);
  }
  pylon(-6.1,28.7,0,'TUM','Haupteingang');pylon(11,-52,2.5,'AUDIMAX','Werner-von-Siemens');
  const archYaw=-.91,hallX=28.49,hallZ=-69.74;
  const arch=(m,x,y,z,w,h,d)=>box(m,hallX+x*Math.cos(archYaw)+z*Math.sin(archYaw),y,hallZ-x*Math.sin(archYaw)+z*Math.cos(archYaw),w,h,d,archYaw);
  arch(sand,0,1.66,.095,3.45,3.32,.28);
  arch(dark,0,1.47,.265,3.06,2.94,.11);
  for(const side of [-1,1]){
    arch(glasses[2],side*.74,1.52,.332,1.40,2.62,.035);
    arch(metal,side*.17,1.21,.387,.055,.38,.062);
  }
  arch(trim,0,1.93,.365,3.04,.08,.042);
  arch(coarse,0,3.28,.39,3.7,.20,1.2);
  textPanel(group,{x:hallX-.273,y:3.54,z:hallZ+.212,w:2.92,h:.38,label:'AUDIMAX  ·  0509',color:'#fffdf1',bg:'#234149',ry:archYaw});
  pylon(22.8,-70.3,-.65,'0509','Audimax');
  const treeSets=[[],[],[]];let ti=0;
  for(const [x,z] of data.trees){
    if(x< -255||x>252||z< -265||z>285 || (Math.abs(x)<3.3&&z<34&&z>-44))continue;
    const variant=ti++%3,h=8.6+random()*7.8, width=h*(1.03+random()*.28);treeSets[variant].push({x,z,h,width,flip:random()>.5?-1:1});rectwall(x,z,.49,.49);
  }
  const trees=treeSets.map((list,i)=>{
    const m=new T.MeshBasicMaterial({map:texture('tree-'+i+'.webp',false),color:0xe7e3c5,alphaTest:.35,side:T.DoubleSide});
    const geo=new T.PlaneGeometry(1,1);geo.translate(0,.5,0);const mesh=new T.InstancedMesh(geo,m,list.length);mesh.castShadow=true;
    list.forEach((tr,k)=>{mesh.setMatrixAt(k,transform(tr.x,0,tr.z,tr.width*tr.flip,tr.h,1));});mesh.computeBoundingSphere();group.add(mesh);return {mesh,list};
  });
  let treeAngle=-1000;
  function faceTrees(angle){
    if(Math.abs(angle-treeAngle)<.018)return;treeAngle=angle;
    const o=new T.Object3D();o.rotation.y=angle;
    for(const {mesh,list} of trees){list.forEach((tr,i)=>{o.position.set(tr.x,0,tr.z);o.scale.set(tr.width*tr.flip,tr.h,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});mesh.instanceMatrix.needsUpdate=true;}
  }
  for(const [m,gs] of patches){if(!gs.length)continue;const g=mergeGeometries(gs,false);const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=facades.includes(m)||m===roof;group.add(mesh);for(const part of gs)part.dispose();}
  st.flush();await Promise.all(textures);
  let openness=0;
  return {group,data,walls,polygons,trees,faceTrees,door:{x:0,z:27.25},back:{x:0,z:-45},hall:{x:27.9,z:-68.2},bounds:{minX:-151,maxX:151,minZ:-177,maxZ:106},
    update(dt,opened){openness=T.MathUtils.damp(openness,opened?1:0,9,dt);for(let i=0;i<2;i++)leaves[i].position.x=(i?1:-1)*(1.41+openness*2.65);}};
}
