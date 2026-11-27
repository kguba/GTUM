import * as THREE from 'three';

const TAU = 2 * Math.PI;
const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const palette = new Map();
let fabricMap, denimMap, logoMaterial;

function textile() {
  if (fabricMap) return fabricMap;
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  let seed = 1709;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const weave = ((x + Math.floor(y / 2)) % 4 === 0 ? -9 : 1) + (y % 3 === 0 ? -3 : 1);
      const value = 246 + weave + ((seed >>> 28) - 7) * .65;
      const i = 4 * (y * size + x);
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  fabricMap = new THREE.CanvasTexture(canvas);
  fabricMap.colorSpace = THREE.SRGBColorSpace;
  fabricMap.wrapS = fabricMap.wrapT = THREE.RepeatWrapping;
  fabricMap.repeat.set(2, 2);
  return fabricMap;
}

function denimTexture() {
  if (denimMap) return denimMap;
  const size=256, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const context=canvas.getContext('2d'), image=context.createImageData(size,size);
  let seed=75101;
  for (let y=0;y<size;y++) {
    const v=y/size;
    for (let x=0;x<size;x++) {
      const u=x/size, a=TAU*u;
      seed=(1664525*seed+1013904223)>>>0;
      const grain=((seed>>>24)/255-.5)*12;
      const twill=((x+Math.floor(y*.75))%5===0?-10:0) + (y%3===0?-3:0);
      const fading=10*Math.cos(2*a)*Math.sin(Math.PI*v)**2+3*Math.sin(9*a+v*8);
      const folds=(Math.sin(41*v+2*Math.sin(a)+.6*Math.sin(3*a))*.5+.5)**8;
      const seamShade=8*Math.exp(-((Math.cos(a)/.14)**2));
      const value=237+grain+twill+fading-folds*8-seamShade;
      const i=4*(y*size+x);
      image.data[i]=value; image.data[i+1]=value+1; image.data[i+2]=value+2; image.data[i+3]=255;
    }
  }
  context.putImageData(image,0,0);
  denimMap=new THREE.CanvasTexture(canvas);
  denimMap.colorSpace=THREE.SRGBColorSpace;
  denimMap.wrapS=denimMap.wrapT=THREE.RepeatWrapping;
  return denimMap;
}

function surface(kind) {
  if (palette.has(kind)) return palette.get(kind);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: kind === 'metal' ? .37 : kind === 'skin' ? .72 : .91,
    metalness: kind === 'metal' ? .65 : 0, map: kind === 'cloth' ? textile() : kind === 'denim' ? denimTexture() : null
  });
  palette.set(kind, material);
  return material;
}

function attach(parent, geo, color, kind = 'matte') {
  const mesh = new THREE.Mesh(geo, surface(kind));
  mesh.userData.tint = new THREE.Color(color);
  parent.add(mesh);
  return mesh;
}

function joint(parent, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  parent.add(group);
  group.position.set(x, y, z);
  return group;
}

function oval(parent, xyz, size, color, kind, seg = 16) {
  const shape = attach(parent, new THREE.SphereGeometry(1, seg, 10), color, kind);
  shape.scale.set(...size);
  shape.position.set(...xyz);
  return shape;
}

function rod(parent, a, b, r1, color, kind, r2 = r1, segments = 9) {
  const delta = vector(...b).sub(vector(...a));
  const shape = attach(parent, new THREE.CylinderGeometry(r2, r1, delta.length(), segments), color, kind);
  shape.position.copy(vector(...a)).addScaledVector(delta, .5);
  shape.quaternion.setFromUnitVectors(vector(0, 1, 0), delta.normalize());
  return shape;
}

// Cross sections are [height, lateral radius, fore-aft radius, fore-aft offset, lateral offset].
// Each ring follows the local bone. Asymmetric oblique creases break up the outlines of the cloth.
function contour(parent, rings, color, kind = 'cloth', wrinkles = 0, sections = 32) {
  const points = [], uvs = [], indices = [];
  rings.forEach(([y, rx, rz, oz = 0, ox = 0], j) => {
    for (let i = 0; i <= sections; i++) {
      const a = i * TAU / sections;
      const ripple = 1 + wrinkles * (.48 * Math.sin(5 * a + y * 8) + .3 * Math.cos(3 * a - y * 19) + .22 * Math.cos(8 * a + y * 5));
      const tilted = (j === 0 || j === rings.length - 1) ? 0 : wrinkles * .36 * Math.sin(2 * a + j * .45);
      points.push(ox + rx * Math.sin(a) * ripple, y + tilted, oz + rz * Math.cos(a) * ripple);
      uvs.push(i / sections, (y - rings[0][0]) / (rings[rings.length - 1][0] - rings[0][0] || 1));
      if (j < rings.length - 1 && i < sections) {
        const k = j * (sections + 1) + i;
        indices.push(k, k + 1, k + sections + 1, k + 1, k + sections + 2, k + sections + 1);
      }
    }
  });
  for (let i = 1; i < sections - 1; i++) {
    const top = (rings.length - 1) * (sections + 1);
    indices.push(0, i + 1, i, top, top + i, top + i + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let j = 0; j < rings.length; j++) {
    const k = j * (sections + 1), end = k + sections;
    const average = new THREE.Vector3().fromBufferAttribute(normal, k).add(new THREE.Vector3().fromBufferAttribute(normal, end)).normalize();
    normal.setXYZ(k, average.x, average.y, average.z);
    normal.setXYZ(end, average.x, average.y, average.z);
  }
  return attach(parent, geometry, color, kind);
}

function seam(parent, pts, radius, color, kind = 'cloth') {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => vector(...p)));
  return attach(parent, new THREE.TubeGeometry(curve, Math.max(6, pts.length * 2), radius, 5, false), color, kind);
}

// Combine fixed pieces in each bone so detailed stitching, spokes, and trim share draw calls.
function batch(group) {
  for (const child of group.children.slice()) if (child.isGroup) batch(child);
  const batches = new Map();
  for (const mesh of group.children.slice()) {
    if (!mesh.isMesh || !mesh.userData.tint) continue;
    const mat = mesh.material;
    if (!batches.has(mat)) batches.set(mat, {p: [], n: [], uv: [], c: [], i: []});
    const data = batches.get(mat), tint = mesh.userData.tint;
    mesh.updateMatrix();
    mesh.geometry.applyMatrix4(mesh.matrix);
    const {position, normal, uv, color} = mesh.geometry.attributes;
    const offset = data.p.length / 3;
    for (let i = 0; i < position.count; i++) {
      data.p.push(position.getX(i), position.getY(i), position.getZ(i));
      data.n.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      data.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      if (color) data.c.push(color.getX(i)*tint.r, color.getY(i)*tint.g, color.getZ(i)*tint.b);
      else data.c.push(tint.r, tint.g, tint.b);
    }
    const index = mesh.geometry.index;
    for (let i = 0; i < (index ? index.count : position.count); i++) data.i.push(offset + (index ? index.getX(i) : i));
    group.remove(mesh);
    mesh.geometry.dispose();
  }
  batches.forEach((data, material) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(data.c, 3));
    geo.setIndex(data.i);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
}

function backPrint(torso) {
  if (!logoMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = 320; canvas.height = 164;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2f4ed';
    ctx.beginPath();
    // Continuous angular TUM monogram.
    const points = [[26,30],[120,30],[120,98],[141,98],[141,30],[292,30],[292,117],[273,117],[273,49],[252,49],[252,117],[233,117],[233,49],[210,49],[210,117],[191,117],[191,49],[161,49],[161,117],[101,117],[101,49],[75,49],[75,117],[56,117],[56,49],[26,49]];
    points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y)); ctx.closePath(); ctx.fill();
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TECHNISCHE UNIVERSITÄT MÜNCHEN', 160, 141);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    logoMaterial = new THREE.MeshStandardMaterial({map: texture, transparent: true, depthWrite: false, roughness: .95});
  }
  const pos = [], uv = [], idx = [], nx = 16, ny = 6;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - .5) * .302, y = .26 + j / ny * .149;
    const rx = .226 + (y - .26) * .098, rz = .156 + (y - .26) * .048;
    pos.push(x, y, .010 + rz * Math.sqrt(Math.max(.01, 1 - (x / rx) ** 2)));
    uv.push(i / nx, j / ny);
    if (i < nx && j < ny) { const n = j * (nx + 1) + i; idx.push(n,n+1,n+nx+1,n+1,n+nx+2,n+nx+1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeVertexNormals();
  torso.add(new THREE.Mesh(geo,logoMaterial));
}

const skin = '#bd8c70', skinLight = '#cda084', hair = '#342d2a';
const blue = '#21558e', blueSeam = '#42699a', blueEdge = '#204a77';
const denim = '#60758b', denimSeam = '#74889a', denimDark = '#53687f';

function makeFace(torso) {
  const head = joint(torso, 0, .59, -.004);
  contour(head, [[-.06,.068,.069,0],[.025,.07,.07,0],[.077,.061,.065,0]], skin, 'skin');
  contour(head, [[.023,.038,.053,-.016],[.044,.060,.078,-.014],[.067,.074,.092,-.008],[.099,.084,.098,-.004],[.142,.088,.102,0],[.181,.089,.104,.002],[.213,.080,.096,.004],[.238,.062,.075,.005],[.251,.029,.043,.006]], skinLight, 'skin');
  // Buzzcut, tapered around the temples and lower at the nape.
  const scalp = contour(head, [[.125,.089,.104,.003],[.153,.091,.107,.003],[.186,.091,.106,.004],[.213,.083,.099,.006],[.236,.065,.08,.008],[.253,.037,.051,.009],[.259,.007,.012,.01]], '#ffffff', 'cloth');
  const p = scalp.geometry.attributes.position, colors = [];
  for (let i=0;i<p.count;i++) {
    const front = p.getZ(i) - .003, y = p.getY(i);
    if (y < .222) p.setY(i, y - front * .53 * Math.max(0,(.222-y) / .097));
    const fade = THREE.MathUtils.clamp((y-.125)/.043,0,1);
    const tone = new THREE.Color('#927461').lerp(new THREE.Color(hair), fade);
    colors.push(tone.r,tone.g,tone.b);
  }
  scalp.geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  scalp.geometry.computeVertexNormals();
  for (const s of [-1,1]) {
    oval(head,[s*.087,.115,.008],[.016,.031,.016], skin,'skin');
    oval(head,[s*.100,.115,.009],[.003,.017,.008], '#a36e55','skin');
    oval(head,[s*.039,.139,-.091],[.018,.006,.006], '#dfc7b7','skin');
    oval(head,[s*.04,.139,-.097],[.007,.005,.003], '#493c33','skin');
    seam(head,[[s*.019,.155,-.100],[s*.039,.158,-.096],[s*.059,.155,-.086]],.0035,hair,'matte');
  }
  oval(head,[0,.109,-.100],[.016,.027,.020],skin,'skin');
  seam(head,[[-.025,.078,-.093],[0,.076,-.097],[.025,.079,-.092]],.0022,'#955f54','skin');
  return head;
}

function makeBody(torso) {
  contour(torso, [[-.073,.192,.123,.004],[-.047,.205,.135,.004],[-.013,.205,.138,.004],[.014,.213,.145,.006],[.05,.221,.150,.006],[.088,.211,.14,.004],[.116,.219,.148,.004],[.177,.213,.148,.002],[.23,.217,.149,0],[.29,.228,.157,0],[.382,.23,.160,0],[.45,.237,.152,.004],[.503,.224,.136,.006],[.541,.189,.111,.002],[.558,.098,.092,0]],blue,'cloth',.024);
  contour(torso, [[-.074,.192,.124,.003],[-.067,.202,.133,.004],[-.038,.205,.137,.004],[-.032,.203,.135,.004]],blueEdge,'cloth',.01);
  for(const s of [-1,1]) {
    seam(torso,[[s*.198,.042,-.064],[s*.211,.154,-.034],[s*.215,.279,-.054],[s*.217,.39,-.061]],.0018,blueSeam);
    seam(torso,[[s*.17,.079,-.098],[s*.119,.128,-.129],[s*.095,.167,-.141]],.0032,blueSeam);
    seam(torso,[[s*.035,.526,-.113],[s*.044,.467,-.146],[s*.034,.393,-.160]],.0026,'#9ca9ba');
    rod(torso,[s*.034,.393,-.160],[s*.033,.383,-.160],.003,'#9da4a8','metal');
  }
  // The collapsed hood projects behind the shoulders, with a visibly open neck and a curved ridge.
  contour(torso, [[.372,.03,.023,.154],[.39,.084,.035,.153],[.416,.119,.046,.142],[.445,.149,.056,.122],[.475,.165,.072,.101],[.508,.16,.089,.076],[.544,.133,.094,.056],[.563,.09,.091,.03]],'#284f80','cloth',.024);
  seam(torso,[[-.066,.545,-.085],[-.126,.552,-.039],[-.144,.542,.055],[-.118,.51,.145],[0,.487,.186],[.118,.51,.145],[.144,.542,.055],[.126,.552,-.039],[.066,.545,-.085]],.014,'#315c8c');
  seam(torso,[[0,.385,.171],[.006,.414,.187],[0,.463,.185]],.002,blueSeam);
  backPrint(torso);
}

function makeArm(torso, side) {
  const upper = joint(torso, side*.220,.480,0);
  contour(upper,[[-.317,.069,.069],[-.294,.083,.08],[-.265,.078,.077],[-.229,.083,.084],[-.159,.085,.091],[-.071,.098,.098],[.001,.091,.091],[.045,.061,.065],[.062,.025,.031]],blue,'cloth',.035);
  seam(upper,[[side*.045,.042,-.051],[side*.086,.002,0],[side*.091,-.032,.03],[side*.064,-.079,.06]],.0028,blueSeam);
  const lower = joint(upper,0,-.288,0);
  contour(lower,[[-.264,.045,.047],[-.241,.048,.052],[-.217,.064,.065],[-.202,.072,.07],[-.176,.064,.062],[-.113,.073,.072],[-.069,.068,.069],[-.04,.079,.076],[.001,.074,.073],[.035,.057,.059]],blue,'cloth',.056);
  contour(lower,[[-.265,.045,.047],[-.260,.047,.048],[-.227,.052,.052],[-.221,.051,.053]],blueEdge,'cloth',.008);
  const hand = joint(lower,0,-.26,0);
  contour(hand,[[-.101,.022,.031,-.006],[-.082,.032,.042,-.003],[-.043,.032,.045],[-.008,.031,.029],[.015,.030,.031]],skinLight,'skin',.015,16);
  for(let d=0;d<4;d++) oval(hand,[side*.004,-.090 - (d===1 ? .009 : 0), (d-1.5)*.018], [.022,.030 - d*.002,.0105],skin,'skin',10);
  oval(hand,[-side*.025,-.054,-.035],[.013,.035,.017],skinLight,'skin',10).rotation.x=.32;
  return {upper,lower,hand};
}

function sneaker(ankle) {
  // Leather upper, raised heel counter, rubber cupsole and separate tread.
  const upper = '#dddeda', sole = '#e7e6df';
  contour(ankle,[[-.083,.060,.139,-.048],[-.072,.064,.144,-.050],[-.049,.063,.141,-.048],[-.030,.055,.129,-.040],[-.01,.048,.101,-.026],[.026,.046,.071,-.001],[.051,.044,.057,.008]],upper,'matte');
  contour(ankle,[[-.106,.057,.138,-.05],[-.100,.065,.147,-.05],[-.084,.066,.148,-.05],[-.078,.063,.145,-.05]],sole,'matte');
  contour(ankle,[[-.109,.058,.139,-.05],[-.105,.063,.144,-.05],[-.102,.063,.144,-.05]],'#a6a59e','matte');
  // Layered heel counter and a raised pull tab are visible above the cupsole.
  seam(ankle,[[-.052,-.055,.036],[-.048,-.053,.068],[0,-.053,.088],[.048,-.053,.068],[.052,-.055,.036]],.0028,'#c7c9c6','matte');
  oval(ankle,[0,-.014,.070],[.017,.034,.007],'#c7ccc9','matte',12);
  seam(ankle,[[-.011,.015,.066],[-.009,.042,.061],[.008,.044,.060],[.011,.015,.067]],.0032,'#e5e6e0','matte');
  for(let i=0;i<4;i++) {
    const z=-.128+i*.0205,y=-.040+i*.012;
    seam(ankle,[[-.038,y,z+.003],[0,y+.013,z],[.038,y,z-.004]],.0032,'#f0efe9','matte');
  }
  for(const s of [-1,1]) seam(ankle,[[s*.054,-.058,-.116],[s*.061,-.056,-.064],[s*.048,-.008,.027],[s*.039,.014,.039]],.002,'#adaeab','matte');
}

function makeLeg(hips, s) {
  const thigh=joint(hips,s*.104,0,0);
  contour(thigh,[[-.46,.091,.1],[-.43,.101,.111],[-.386,.102,.108],[-.35,.104,.105],[-.311,.101,.101],[-.232,.102,.108],[-.139,.108,.120],[-.052,.110,.129],[.015,.101,.114],[.05,.078,.092]],denim,'denim',.046);
  seam(thigh,[[s*.094,-.043,.050],[s*.102,-.17,.038],[s*.101,-.27,.019],[s*.098,-.377,.026]],.0023,denimSeam);
  const shin=joint(thigh,0,-.433,0);
  contour(shin,[[-.424,.078,.081,.007],[-.411,.089,.094,.007],[-.39,.093,.103,.005],[-.365,.082,.088,.002],[-.342,.089,.1,-.002],[-.318,.084,.095,-.004],[-.25,.088,.095,-.004],[-.171,.093,.1,-.005],[-.088,.093,.103],[-.053,.1,.104],[.001,.1,.11],[.046,.09,.099]],denim,'denim',.066);
  seam(shin,[[s*.091,.017,.023],[s*.089,-.105,.023],[s*.086,-.247,.019],[s*.081,-.34,.018],[s*.085,-.394,.022]],.0025,denimSeam);
  const ankle=joint(shin,0,-.417,0);
  sneaker(ankle);
  return {thigh,shin,ankle};
}

function inverseLimb(forward, down, upper, lower, bend) {
  const length = THREE.MathUtils.clamp(Math.hypot(forward,down),Math.abs(upper-lower)+.0001,upper+lower-.0001);
  const limit = n => Math.max(-1,Math.min(1,n));
  const a = Math.atan2(forward,down);
  const first = Math.acos(limit((upper*upper + length*length - lower*lower)/(2*upper*length)));
  const second = Math.acos(limit((length*length-upper*upper-lower*lower)/(2*upper*lower)));
  return [a - bend*first, bend*second];
}

export function createStudent() {
  const group=new THREE.Group();
  group.name='Student in TUM hoodie';
  const hips=joint(group,0,.938,0);
  contour(hips,[[-.136,.141,.082],[-.097,.177,.105],[-.055,.196,.133,.008],[.002,.191,.132,.006],[.054,.173,.112]],denimDark,'denim',.017);
  for(const s of [-1,1]) {
    seam(hips,[[s*.051,-.018,.13],[s*.056,-.091,.113],[s*.091,-.111,.102],[s*.127,-.091,.092],[s*.142,-.016,.091]],.0027,denimSeam);
  }
  const torso=joint(hips);
  makeBody(torso);
  const head=makeFace(torso);
  const arms=[makeArm(torso,-1),makeArm(torso,1)];
  const legs=[makeLeg(hips,-1), makeLeg(hips,1)];
  batch(group);
  let age=0,first=true;
  function update({gait='idle',phase=0,moving=false,dt=1/60}={}) {
    const elapsed=Number.isFinite(dt) ? Math.max(0,Math.min(dt,.12)) : 1/60;
    age+=elapsed;
    const factor=first ? 1 : 1-Math.exp(-elapsed*22);
    first=false;
    const ease=(old,v)=>old+(v-old)*factor;
    const walk=gait==='walk', jogging=gait==='run', sprint=gait==='sprint', cycle=gait==='cycle';
    const crouch=gait==='crouch',crawl=gait==='crawl',jump=gait==='jump';
    const travel=moving && (walk||jogging||sprint||crouch||crawl);
    const breathing=.0035*Math.sin(age*1.95);
    const bob=travel ? -Math.cos(phase*2)*(sprint||jogging ? .025 : .012) : breathing;
    let height=(crawl ? .293 : crouch ? .692 : cycle ? 1.005 : jump ? .902 : .938)+bob;
    const stride=sprint ? .46 : jogging ? .355 : crouch ? .175 : .247;
    if (travel && !crawl) height=Math.min(height,.110+Math.sqrt(.849**2-(stride*Math.cos(phase))**2));
    const shiftZ=cycle ? .180 : crouch ? .045 : 0;
    const lean=crawl ? -1.27 : cycle ? -.59 : crouch ? -.38 : sprint ? -.24 : jogging ? -.13 : -.025;
    const twist=travel ? Math.sin(phase) * (crawl ? .10 : .068) : 0;
    hips.position.y=ease(hips.position.y,height); hips.position.z=ease(hips.position.z,shiftZ);
    hips.position.x=ease(hips.position.x,travel ? Math.sin(phase)*.013 : 0);
    hips.rotation.y=ease(hips.rotation.y,twist*.55);
    hips.rotation.z=ease(hips.rotation.z,gait==='idle' ? -.018 : 0);
    torso.rotation.x=ease(torso.rotation.x,lean + breathing);
    torso.rotation.y=ease(torso.rotation.y,-twist*1.45);
    head.rotation.x=ease(head.rotation.x,-lean*(crawl ? .80 : .75)+breathing*.6);
    head.rotation.y=ease(head.rotation.y,twist*.4+.025*Math.sin(age*.6));
    for(let i=0;i<2;i++) {
      const side=i===0?-1:1, a=phase+Math.PI*i;
      const cv=Math.cos(a),lift=travel ? Math.max(0,-Math.sin(a)) : 0;
      let legA,legB,footAngle;
      if(crawl) {
        legA=-1.31+(moving ? .10*Math.sin(a) : .035*side);
        legB=-.48-(moving ? .43*lift : .025);
        footAngle=-1.04;
      } else {
        let ankleZ=travel ? -stride*cv : side*.028;
        let ankleY=.110 + lift*(sprint ? .263 : jogging ? .18 : crouch ? .069 : .081);
        footAngle=travel ? (.105*cv - .16*lift) : 0;
        if(cycle) {
          const pedalY=.337+.162*Math.sin(a), pedalZ=.012+.162*cv;
          ankleY=pedalY+.105;
          ankleZ=pedalZ+.084;
          footAngle=.08*Math.sin(a);
        } else if(jump) {
          ankleZ=side*.12+.03; ankleY=.27+(side+1)*.07; footAngle=-.13;
        }
        [legA,legB]=inverseLimb(shiftZ-ankleZ,height-ankleY,.433,.417,-1);
      }
      const {thigh,shin,ankle}=legs[i];
      thigh.rotation.x=ease(thigh.rotation.x,legA);
      shin.rotation.x=ease(shin.rotation.x,legB);
      ankle.rotation.x=ease(ankle.rotation.x,footAngle-(legA+legB));
      const {upper,lower,hand}=arms[i];
      let upperA=-.09,lowerA=.22+side*.05,upperZ=side*.07;
      upperA+=side*.075+breathing*2;
      if(cycle || crawl) {
        const shoulderY=height+.48*Math.cos(lean), shoulderZ=shiftZ+.48*Math.sin(lean);
        const targetZ=cycle ? -.471 : -.74+(moving ? .09*cv : side*.05);
        const targetY=cycle ? 1.082 : .076;
        const [a1,a2]=inverseLimb(shoulderZ-targetZ,shoulderY-targetY,.288,.320,1);
        upperA=a1-lean; lowerA=a2; upperZ=side*(cycle ? .045 : .18);
      } else if(jump) {
        upperA=.53+side*.22; lowerA=.96; upperZ=side*.19;
      } else if(travel) {
        upperA=-(sprint ? .83 : jogging ? .62 : .405)*cv-(sprint||jogging ? .32 : .1);
        lowerA=(sprint ? 1.31 : jogging ? .98 : .27)-.12*cv;
        upperZ=side*(crouch ? .16 : .09);
      } else if(crouch) { upperA=.21; lowerA=.47; }
      upper.rotation.x=ease(upper.rotation.x,upperA);
      upper.rotation.z=ease(upper.rotation.z,upperZ);
      lower.rotation.x=ease(lower.rotation.x,lowerA);
      hand.rotation.x=ease(hand.rotation.x,cycle ? -.43 : -.055);
    }
  }
  update();
  return {group,update};
}

function ring(parent, center, radius, thickness, color, kind, segments=48) {
  const mesh=attach(parent,new THREE.TorusGeometry(radius,thickness,8,segments),color,kind);
  mesh.position.set(...center); mesh.rotation.y=Math.PI*.5;
  return mesh;
}

export function createBicycle() {
  const group=new THREE.Group(); group.name='City bicycle';
  const frame='#344f55', highlight='#98a9a7', alloy='#a9aeb0', black='#292b2a';
  const wheelRadius=.343, rear=.562, front=-.562;
  const wheels=[];
  for(const wz of [rear,front]) {
    const wheel=joint(group,0,wheelRadius,wz);
    ring(wheel,[0,0,0],wheelRadius-.019,.019,'#272827','matte',64);
    ring(wheel,[0,0,0],wheelRadius-.040,.012,'#89918f','metal',64);
    for(const s of [-1,1]) ring(wheel,[s*.013,0,0],wheelRadius-.027,.0026,'#a9a497','matte',64);
    rod(wheel,[-.047,0,0],[.047,0,0],.017,alloy,'metal');
    for(let i=0;i<28;i++) {
      const a=i*TAU/28,side=i%2?1:-1,r=wheelRadius-.040;
      rod(wheel,[side*.034,.014*Math.sin(a+.8),.014*Math.cos(a+.8)],[0,r*Math.sin(a),r*Math.cos(a)],.0015,alloy,'metal',.0015,5);
    }
    oval(wheel,[.003,.176,.043],[.007,.045,.013],'#d69537','matte',10).rotation.x=-.15;
    wheels.push(wheel);
  }
  const rearAxle=[0,wheelRadius,rear], frontAxle=[0,wheelRadius,front], bottom=[0,.337,.012];
  const saddlePost=[0,.825,.172], headTop=[0,.89,-.402], headBase=[0,.746,-.439];
  rod(group,bottom,saddlePost,.022,frame,'metal',.023);
  rod(group,bottom,headBase,.028,frame,'metal',.026);
  rod(group,[0,.748,.148],[0,.866,-.410],.018,frame,'metal',.022);
  rod(group,headBase,headTop,.027,frame,'metal');
  rod(group,saddlePost,[0,.91,.193],.015,alloy,'metal');
  for(const side of [-1,1]) {
    rod(group,[side*.037,.777,.156],[side*.056,rearAxle[1],rear],.010,frame,'metal',.007);
    rod(group,[side*.040,bottom[1],bottom[2]],[side*.056,rearAxle[1],rear],.013,frame,'metal',.008);
    seam(group,[[side*.031,.754,-.438],[side*.051,.578,-.479],[side*.054,.397,-.525],[side*.054,frontAxle[1],front]],.012,frame,'metal');
    rod(group,[side*.037,.898,.153],[side*.042,.917,.222],.0045,alloy,'metal');
  }
  // Saddle, quill stem, brushed handlebars, grips, levers, and cable housings.
  contour(group,[[.896,.023,.082,.188],[.905,.056,.120,.174],[.920,.075,.137,.174],[.930,.067,.123,.19]],'#272b2d','matte',0,24);
  rod(group,headTop,[0,1.006,-.375],.016,alloy,'metal');
  rod(group,[0,1.006,-.375],[0,1.050,-.505],.014,alloy,'metal');
  seam(group,[[-.262,1.081,-.471],[-.14,1.074,-.492],[-.065,1.048,-.51],[.065,1.048,-.51],[.14,1.074,-.492],[.262,1.081,-.471]],.011,alloy,'metal');
  for(const s of [-1,1]) {
    rod(group,[s*.178,1.077,-.486],[s*.275,1.085,-.466],.016,black,'matte');
    rod(group,[s*.171,1.074,-.493],[s*.220,1.046,-.535],.0055,alloy,'metal');
    seam(group,[[s*.162,1.071,-.507],[s*.104,.991,-.563],[s*.049,.91,-.564],[s*.023,.823,-.461]],.003,'#393c3c','matte');
  }
  // Chain links are represented by a continuous narrow loop along the drive side.
  ring(group,[.055,.337,.012],.083,.006,'#858a87','metal',40);
  ring(group,[.056,wheelRadius,rear],.038,.005,'#7d8380','metal',32);
  for(const h of [-1,1]) rod(group,[.057,.337+h*.079,.012],[.057,wheelRadius+h*.035,rear],.0033,'#535651','metal');
  rod(group,[-.077,.337,.012],[.077,.337,.012],.018,alloy,'metal');
  const crank=joint(group,0,.337,.012);
  const pedals=[];
  for(let i=0;i<2;i++) {
    const s=i===0?-1:1, offset=i===0?.162:-.162;
    rod(crank,[s*.069,0,0],[s*.075,0,offset],.013,alloy,'metal',.010);
    const pedal=joint(crank,s*.108,0,offset);
    oval(pedal,[0,0,0],[.054,.010,.044],black,'matte',12);
    for(const z of [-.033,.033]) rod(pedal,[-.037,0,z],[.037,0,z],.005,'#ddaa51','matte');
    pedals.push(pedal);
  }
  // Urban road equipment, including mudguards, bell, headlamp and rear reflector.
  [rear,front].forEach((wz, i)=>{
    const pts=[],r=.366;
    for(let j=0;j<=17;j++) {
      const a=(i===0?-.84:-1.25)+j/17*(i===0?2.85:2.28);
      pts.push([0,wheelRadius+r*Math.cos(a),wz+r*Math.sin(a)]);
    }
    seam(group,pts,.011,'#596362','metal');
  });
  oval(group,[.11,1.088,-.495],[.024,.021,.023],highlight,'metal',12);
  oval(group,[0,.836,-.459],[.026,.025,.030],'#535650','matte',12);
  oval(group,[0,.836,-.483],[.022,.018,.007],'#d3daca','matte',12);
  oval(group,[0,.877,.198],[.021,.015,.013],'#a7392e','matte',12);
  batch(group);
  function update(phase=0) {
    crank.rotation.x=-phase;
    for (const pedal of pedals) pedal.rotation.x=phase;
    for (const wheel of wheels) wheel.rotation.x=-phase*2.8;
  }
  return {group,update};
}
