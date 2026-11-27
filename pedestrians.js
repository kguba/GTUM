import * as T from 'three';
import {blocked} from './simulation.js';

const outsideRoutes = [
  {
    points:[[-108,47.35],[106,47.35],[108,48.15],[107,49.55],[-108,49.55],[-110,48.18]],
    starts:[12,71,100,117,171,220,270,321,340,355,408]
  },
  {
    points:[[-40,31.05],[44,31.05],[46,30.52],[44,28.48],[31,28.48],[22,27.8],[9,27.95],[2,28.35],[-2.2,29.5],[-8,30.1],[-11,28.1],[-31,28.3],[-39,28.8],[-41,29.8]],
    starts:[16,34,51,76,111,142,157]
  },
  {
    points:[[-26,53.9],[35,53.9],[36,55.4],[34,60.2],[-26,60.2],[-29,57.3]],
    starts:[33,52,77,100]
  },
  {
    points:[[-27,-48.6],[-18,-51],[2,-48.6],[15,-50],[22,-55],[19,-62],[15,-70],[5,-81],[-24,-82],[-26,-74],[-20,-63],[-26,-56]],
    starts:[13,36,55,80,115]
  },
  {
    points:[[-16,-56],[-3,-56],[-1,-66],[9,-74],[4,-88],[-20,-88],[-25,-76],[-16,-70]],
    starts:[3,29,50,77]
  }
];

const foyerRoutes = [
  {points:[[-2,-1.55],[-1.05,-2.8],[-1.05,-18.8],[0,-20.15],[1.15,-18.8],[1.15,-3.5],[.45,-1.8]],starts:[2.5,14,26]}
];

const jackets = [0x7a463e,0x536451,0xb2a083,0x454b65,0x356b74,0x793f53,0x837247,0x3e484b,0x818ba1,0x8b776b,0xc1beb1,0x5e4660];
const trousers = [0x313c46,0x595756,0x53697c,0x34363c,0x6c6657,0x4b595a];
const skinTones = [0xc68d6a,0x9b6346,0xe1ae8c,0xbe8060,0x714631,0xe6b99c,0xa9745b];
const hairTones = [0x302821,0x252322,0x704d31,0x524039,0x8a613b,0x493027];

function loop(points) {
  const corners = points.flatMap(([x,z],i)=>{
    const last=points[(i+points.length-1)%points.length], next=points[(i+1)%points.length];
    const inLength=Math.hypot(last[0]-x,last[1]-z), outLength=Math.hypot(next[0]-x,next[1]-z);
    const cut=Math.min(.72,inLength*.28,outLength*.28);
    const entry=[x+(last[0]-x)*cut/inLength,z+(last[1]-z)*cut/inLength];
    const exit=[x+(next[0]-x)*cut/outLength,z+(next[1]-z)*cut/outLength];
    return [0,1/3,2/3,1].map(t=>[
      (1-t)**2*entry[0]+2*t*(1-t)*x+t*t*exit[0],
      (1-t)**2*entry[1]+2*t*(1-t)*z+t*t*exit[1]
    ]);
  });
  let total=0;
  const segments=corners.map(([x,z],i)=>{
    const [nx,nz]=corners[(i+1)%corners.length],length=Math.hypot(nx-x,nz-z);
    const start=total;total+=length;
    return {x,z,dx:(nx-x)/length,dz:(nz-z)/length,start,end:total};
  });
  return {
    sample(distance,target) {
      const d=distance%total;
      const part=segments.find(segment=>d<segment.end);
      const along=d-part.start;
      target.x=part.x+part.dx*along;target.z=part.z+part.dz*along;
      target.dx=part.dx;target.dz=part.dz;
      return target;
    }
  };
}

function createMesh(geometry,material,count){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return mesh;
}

export function createPedestrians(zone,contactMaterial,indoors=false){
  const layout=indoors?foyerRoutes:outsideRoutes, people=[];
  const group=new T.Group();group.name=indoors?'Audimax pedestrians':'Campus pedestrians';
  for(const {points,starts} of layout){
    const route=loop(points);
    for(const distance of starts){
      const i=people.length+(indoors?5:0);
      const person={route,distance,offset:0,phase:i*2.38,stride:1,pace:1.02+((i*7)%13)*.034,
        height:.88+((i*9)%17)*.012,width:.87+((i*5)%11)*.027,
        skin:skinTones[(i*5+1)%skinTones.length], hair:hairTones[(i*5)%hairTones.length],
        jacket:jackets[(i*7+2)%jackets.length],pants:trousers[(i*5+2)%trousers.length],
        bag:i%5!==3, hairStyle:i%6,shoe:i%3===0?0xc5c0b2:0x333737};
      route.sample(distance,person);person.yaw=Math.atan2(-person.dx,-person.dz);
      people.push(person);
    }
  }

  const cloth=new T.MeshStandardMaterial({roughness:.9});
  const bodyGeometry=new T.LatheGeometry([
    [.01,-.49],[.40,-.49],[.49,-.42],[.48,-.20],[.46,0],[.50,.29],[.48,.40],[.35,.49],[.01,.49]
  ].map(([x,y])=>new T.Vector2(x,y)),12);
  const bodies=createMesh(bodyGeometry,cloth,people.length);
  const details=createMesh(new T.SphereGeometry(1,10,8),cloth,people.length*20);
  const limbs=createMesh(new T.CapsuleGeometry(.5,1,3,8),cloth,people.length*8);
  const shoes=createMesh(new T.BoxGeometry(1,1,1),cloth,people.length*2);
  const contacts=createMesh(new T.PlaneGeometry(1,1),contactMaterial,people.length);
  const batches=[bodies,details,limbs,shoes,contacts];
  batches.forEach(mesh=>{mesh.receiveShadow=mesh!==contacts;group.add(mesh);});
  const cursors=new Map();
  const actor=new T.Object3D(),part=new T.Object3D(),color=new T.Color();
  const direction=new T.Vector3(),axis=new T.Vector3(0,1,0);
  function stamp(mesh,tint){
    const slot=cursors.get(mesh)||0;
    part.updateMatrix();part.matrix.premultiply(actor.matrix);
    mesh.setMatrixAt(slot,part.matrix);
    if(tint!==undefined)mesh.setColorAt(slot,color.setHex(tint));
    cursors.set(mesh,slot+1);
  }
  function shape(mesh,tint,x,y,z,w,h,d,rx=0,rz=0){
    part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,0,rz);stamp(mesh,tint);
  }
  function armOrLeg(tint,ax,ay,az,bx,by,bz,width,depth){
    direction.set(bx-ax,by-ay,bz-az);
    const length=direction.length();
    part.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2);
    part.quaternion.setFromUnitVectors(axis,direction.normalize());
    part.scale.set(width,(length+.075)*.5,depth);stamp(limbs,tint);
  }
  const look={};
  function isApproaching(nx,nz,person,other,gap,y=0){
    if(y>.95)return false;
    const after=(nx-other.x)**2+(nz-other.z)**2;
    return after<gap*gap && after<(person.x-other.x)**2+(person.z-other.z)**2;
  }

  function walk(person,dt,player,bike){
    const {route}=person;
    const previousX=person.x,previousZ=person.z;
    let lateralGoal=0,nearest=2.25;
    function avoid(other,gap){
      const x=other.x-person.x,z=other.z-person.z;
      const front=x*person.dx+z*person.dz,side=-x*person.dz+z*person.dx;
      if(front<-.22||front>nearest||Math.abs(side)>gap)return;
      lateralGoal=T.MathUtils.clamp(person.offset+(side<-.12?1:-1)*(gap-Math.abs(side)+.22),-.86,.86);
      nearest=front;
    }
    for(const other of people)if(other!==person)avoid(other,.63);
    if(player.y<.95)avoid(player,bike?.occupied?.92:.72);
    if(bike&&!bike.occupied)avoid(bike,.73);
    if(lateralGoal){
      route.sample(person.distance+.8,look);
      if(blocked(zone,look.x-look.dz*lateralGoal,look.z+look.dx*lateralGoal,.35,!indoors))lateralGoal=0;
    }
    const shift=T.MathUtils.damp(person.offset,lateralGoal,5,dt);
    const lateralLimit=dt*1.15;
    const attemptedOffset=person.offset+T.MathUtils.clamp(shift-person.offset,-lateralLimit,lateralLimit);
    const rejoin=person.offset-T.MathUtils.clamp(person.offset,-lateralLimit,lateralLimit);
    const forward=dt*person.pace;
    let moved=0;
    function move(advance,offset){
      route.sample(person.distance+advance,look);
      const x=look.x-look.dz*offset,z=look.z+look.dx*offset;
      const displacement=Math.hypot(x-person.x,z-person.z);
      if(displacement>.12 || blocked(zone,x,z,.28,!indoors))return false;
      if(isApproaching(x,z,person,player,bike?.occupied?.75:.56,player.y))return false;
      if(bike&&!bike.occupied&&isApproaching(x,z,person,bike,.57))return false;
      if(people.some(other=>other!==person&&isApproaching(x,z,person,other,.51)))return false;
      person.distance+=advance;person.offset=offset;person.x=x;person.z=z;
      person.dx=look.dx;person.dz=look.dz;moved=displacement;
      return true;
    }
    move(forward,attemptedOffset) || move(forward,rejoin) || move(0,attemptedOffset) || move(0,rejoin);
    if(moved>.001)person.phase+=moved*5.1;
    person.stride=T.MathUtils.damp(person.stride,Math.min(1,moved/(dt*person.pace)),9,dt);
    route.sample(person.distance+.45,look);
    const aimX=look.x-look.dz*person.offset,aimZ=look.z+look.dx*person.offset;
    const yaw=Math.atan2(previousX-aimX,previousZ-aimZ);
    const change=Math.atan2(Math.sin(yaw-person.yaw),Math.cos(yaw-person.yaw));
    if(moved>.001)person.yaw+=change*Math.min(1,dt*8);
  }

  function draw(person){
    const {phase,stride,jacket,pants,skin,hair,shoe,hairStyle}=person;
    const hip=.923+Math.cos(phase*2)*.023*stride,lean=Math.sin(phase)*.022*stride;
    const floor=indoors?zone.floorAt(person.x,person.z):.047;
    actor.position.set(person.x,floor,person.z);actor.rotation.y=person.yaw;
    actor.scale.set(person.width,person.height,person.width);actor.updateMatrix();

    shape(contacts,undefined,0,.010,0,.95,1.03,1,-Math.PI/2);
    shape(details,pants,0,hip-.032,.002,.177,.104,.099);
    shape(bodies,jacket,lean,hip+.27,-.01,.47,.52,.267,-.035);
    shape(details,skin,lean,hip+.548,-.014,.057,.082,.058);
    shape(details,jacket,lean,hip+.478,-.012,.127,.059,.110);
    shape(details,skin,lean,hip+.686,-.016,.089,.119,.097);
    shape(details,skin,lean,hip+.663,-.11,.024,.027,.028);
    shape(details,hair,lean,hip+.752,.001,.093,.068,.101);
    if(hairStyle===1||hairStyle===4)shape(details,hair,lean,hip+.642,.038,.096,.103,.067);
    if(hairStyle===4)shape(details,hair,lean,hip+.537,.076,.064,.095,.058);
    if(hairStyle===2)shape(details,jacket,lean,hip+.767,-.020,.101,.060,.103);
    for(const side of [-1,1]){
      shape(details,skin,lean+side*.089,hip+.677,-.019,.016,.031,.019);
      shape(details,0x393330,lean+side*.031,hip+.706,-.102,.011,.005,.008);
    }
    if(person.bag){
      shape(details,0x343e3e,lean,hip+.250,.150,.154,.214,.105,.13);
      shape(details,0x46514f,lean,hip+.166,.230,.124,.100,.040,.10);
      for(const side of [-1,1])shape(details,0x343e3e,lean+side*.125,hip+.321,-.116,.025,.150,.018,-.24,side*.12);
    }
    for(const side of [-1,1]){
      const swing=phase+(side===1?Math.PI:0), wave=Math.sin(swing)*stride;
      const hipX=side*.092, ankleX=side*.104;
      const ankleY=.075+Math.max(0,Math.cos(swing))*.151*stride, ankleZ=-wave*.276;
      const kneeY=(hip+ankleY)*.505,kneeZ=ankleZ*.50-.05-Math.max(0,ankleY-.075)*.2;
      armOrLeg(pants,hipX,hip,0,hipX,kneeY,kneeZ,.151,.170);
      armOrLeg(pants,hipX,kneeY,kneeZ,ankleX,ankleY,ankleZ,.132,.139);
      shape(details,shoe,ankleX,ankleY-.026,ankleZ-.054,.072,.046,.128,.031+wave*.065);
      shape(shoes,0xb0ae9e,ankleX,ankleY-.056,ankleZ-.057,.129,.022,.217,.03+wave*.065);
      const shoulderX=lean+side*.193, elbowZ=wave*.108;
      armOrLeg(jacket,shoulderX,hip+.432,0,shoulderX+side*.049,hip+.213,elbowZ,.128,.130);
      armOrLeg(jacket,shoulderX+side*.049,hip+.213,elbowZ,shoulderX+side*.043,hip+.009,wave*.211-.022,.106,.107);
      shape(details,skin,shoulderX+side*.043,hip-.032,wave*.211-.025,.048,.061,.044,.16);
    }
  }

  function update(dt,player,bike,radius){
    cursors.clear();
    if(dt>0){
      const steps=Math.ceil(dt/.06);
      for(let step=0;step<steps;step++)for(const person of people)walk(person,dt/steps,player,bike);
    }
    for(const person of people)if((person.x-player.x)**2+(person.z-player.z)**2<radius**2)draw(person);
    for(const mesh of batches){
      mesh.count=cursors.get(mesh)||0;
      if(!mesh.count)continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  return {group,update};
}
