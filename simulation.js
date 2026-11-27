const radialOffsets = [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]];

export function pointIn(x,z,points) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j];
    if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}

export function blocked(zone,x,z,radius=.28,doorClosed=false) {
  const bounds=zone.bounds;
  if(x-radius<bounds.minX||x+radius>bounds.maxX||z-radius<bounds.minZ||z+radius>bounds.maxZ)return true;
  if(doorClosed && Math.abs(x)<2.95+radius && Math.abs(z-25.95)<.15+radius)return true;
  for(const wall of zone.walls) {
    const dx=Math.max(0,Math.abs(wall.x-x)-wall.w*.5);
    const dz=Math.max(0,Math.abs(wall.z-z)-wall.d*.5);
    if(dx*dx+dz*dz<radius*radius)return true;
  }
  for(const b of zone.polygons||[]) {
    if(x+radius<b.xmin||x-radius>b.xmax||z+radius<b.zmin||z-radius>b.zmax)continue;
    const hits=(x,z)=>pointIn(x,z,b.outline)&&!b.holes.some(h=>pointIn(x,z,h));
    if(hits(x,z)||radialOffsets.some(([dx,dz])=>hits(x+dx*radius,z+dz*radius)))return true;
  }
  return false;
}

export const duration=240;
export const stages=[
  {objective:'Reach the main entrance',label:'MAIN ENTRANCE',point:[0,27.25],height:3.9},
  {objective:'Go through to the inner courtyard',label:'INNER COURTYARD',point:[0,-45],height:1.45},
  {objective:'Cross the courtyard to the Audimax',label:'AUDIMAX ENTRANCE',point:[27.9,-68.2],height:2.35},
  {objective:'Find the lecture hall',label:'LECTURE HALL',point:[0,-21.5],height:2.35},
  {objective:'Head down the center aisle',label:'AUDIMAX',point:[0,-32],height:1.65}
];
