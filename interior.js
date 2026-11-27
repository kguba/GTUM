import * as THREE from 'three';

// A compact interpretation of the Stammgelände foyer and Werner-von-Siemens-Hörsaal.
// All surfaces, signage and furnishings are drawn or modelled here.
const REAR = -24;
const ROW_PITCH = 1.5;
const ROWS = 13;
const ROW_DROP = 0.255;
const FRONT = REAR - ROWS * ROW_PITCH;
const FRONT_FLOOR = -ROW_DROP * ROWS;

function floorAt(x, z) {
  if (z >= REAR) return 0;
  if (z >= FRONT) return -Math.floor((REAR - z) / (ROW_PITCH / 2)) * ROW_DROP / 2;
  if (Math.abs(x) < 10.8 && z < -47.3) {
    return FRONT_FLOOR + Math.min(3, Math.floor((-47.3 - z) / 0.38) + 1) * 0.14;
  }
  return FRONT_FLOOR;
}

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createSurfaceTextures() {
  let seed = 94721;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tile = canvasTexture(256, 256, (ctx, width, height) => {
    ctx.fillStyle = '#bfbcb2';
    ctx.fillRect(0, 0, width, height);
    const chips = ['#827f75', '#dfded1', '#a9a599', '#d4d1c7', '#efeee7', '#979589'];
    for (let i = 0; i < 4700; i++) {
      const x = random() * width, y = random() * height, r = 0.5 + random() ** 3 * 2.6;
      ctx.fillStyle = chips[i % chips.length];
      ctx.globalAlpha = 0.26 + random() * 0.58;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + r, y - r * 0.35);
      ctx.lineTo(x + r * 1.5, y + r * 0.36);
      ctx.lineTo(x + r * 0.26, y + r * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#938f86';
    ctx.fillRect(0, 0, 1, height);
    ctx.fillRect(0, 0, width, 1);
  });
  const timber = canvasTexture(512, 128, (ctx, width, height) => {
    ctx.fillStyle = '#b78153';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 440; i++) {
      const sy = random() * height;
      ctx.strokeStyle = i % 4 ? 'rgba(83,43,21,0.12)' : 'rgba(255,224,168,0.24)';
      ctx.lineWidth = 0.25 + random();
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(width * .35, sy + Math.sin(sy * .07)*3, width * .7, sy - Math.cos(sy*.08)*2, width, sy);
      ctx.stroke();
    }
  });
  const acoustic = canvasTexture(128, 128, ctx => {
    ctx.fillStyle = '#b6b5ac';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 3; y < 128; y += 8) {
      for (let x = 3; x < 128; x += 8) {
        ctx.fillStyle = '#716f65';
        ctx.fillRect(x + (y % 16 === 3 ? 0 : 3), y, 1.6, 1.6);
      }
    }
  });
  const glazing = canvasTexture(512, 384, (ctx,w,h) => {
    // The courtyard is seen through acid-etched glass and a regular metal mullion grid.
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#a4c4d0'); sky.addColorStop(.55, '#e6e4d6'); sky.addColorStop(1, '#a6a99c');
    ctx.fillStyle = sky; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#c4bbae'; ctx.fillRect(0,132,w,210);
    ctx.fillStyle = '#aaa097'; ctx.fillRect(0,128,w,6);
    for (let y = 151; y < 335; y += 51) {
      ctx.fillStyle = '#d9d2c6'; ctx.fillRect(0,y-5,w,3);
      for (let x = 9; x < w; x += 37) {
        ctx.fillStyle = '#d6d0c4'; ctx.fillRect(x-3,y-3,23,38);
        ctx.fillStyle = '#838c8b'; ctx.fillRect(x,y,17,31);
        ctx.fillStyle = '#bcc2ba'; ctx.fillRect(x+8,y,1.5,31);
      }
    }
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = ['#889382','#939d87','#a2ab91','#849485'][i%4];
      const x = random()*w, y = 316 - Math.sin(x*.03)*15 + random()*26;
      ctx.beginPath(); ctx.arc(x,y,8+random()*10,0,Math.PI*2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(217,232,227,0.34)'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = 'rgba(255,255,245,0.13)';
    ctx.beginPath(); ctx.moveTo(290,0); ctx.lineTo(425,0); ctx.lineTo(150,h); ctx.lineTo(40,h); ctx.fill();
  });
  return {tile, timber, acoustic, glazing};
}

function directoryArtwork(ctx, width, height) {
  ctx.fillStyle = '#f2f1e9'; ctx.fillRect(0,0,width,height);
  ctx.fillStyle = '#07518b'; ctx.fillRect(0,0,width,69);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 29px Arial'; ctx.fillText('TUM',24,45);
  ctx.font = '17px Arial'; ctx.fillText('CAMPUS INNENSTADT',104,43);
  ctx.fillStyle = '#242c30'; ctx.font = 'bold 36px Arial'; ctx.fillText('Orientierung',25,122);
  ctx.font = '17px Arial'; ctx.fillText('Stammgelände  /  Erdgeschoss',26,153);
  ctx.save(); ctx.translate(25,194);
  ctx.fillStyle = '#ddddd1'; ctx.fillRect(0,0,334,246);
  ctx.lineWidth = 15; ctx.strokeStyle = '#a5aaa5';
  ctx.strokeRect(33,31,257,159);
  ctx.strokeRect(78,71,125,89);
  ctx.strokeRect(225,62,50,64);
  ctx.fillStyle = '#8ea78d'; ctx.fillRect(108,91,65,42);
  ctx.strokeStyle = '#26699b'; ctx.lineWidth = 4; ctx.setLineDash([7,5]);
  ctx.beginPath(); ctx.moveTo(35,198); ctx.lineTo(74,198); ctx.lineTo(74,163); ctx.lineTo(202,163); ctx.lineTo(202,112); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#145787'; ctx.beginPath(); ctx.arc(202,112,6,0,2*Math.PI); ctx.fill();
  ctx.fillStyle = '#bf5d40'; ctx.beginPath(); ctx.arc(35,198,7,0,2*Math.PI); ctx.fill();
  ctx.restore();
  ctx.font = '18px Arial'; ctx.fillStyle = '#293638'; ctx.fillText('●  Ihr Standort',26,488);
  ctx.fillStyle = '#07518b'; ctx.fillText('■  Audimax',26,523);
}

function lectureArtwork(ctx, w, h) {
  ctx.fillStyle = '#fdfcf8'; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#075696'; ctx.font = 'bold 62px Arial'; ctx.fillText('TUM',48,83);
  ctx.fillStyle = '#344753'; ctx.font = '25px Arial'; ctx.fillText('Technische Universität München',181,76);
  ctx.fillStyle = '#115990'; ctx.font = 'bold 58px Arial'; ctx.fillText('Technische Mechanik',45,206);
  ctx.fillStyle = '#344753'; ctx.font = '31px Arial'; ctx.fillText('Grundlagen der Statik',48,261);
  ctx.strokeStyle = '#bfced7'; ctx.beginPath(); ctx.moveTo(46,303); ctx.lineTo(w-46,303); ctx.stroke();
  ctx.fillStyle = '#4c626a'; ctx.font = '23px Arial'; ctx.fillText('Vorlesung 01',47,354);
  ctx.font = '19px Arial'; ctx.fillText('Werner-von-Siemens-Hörsaal',48,h-45);
  ctx.strokeStyle = '#46779a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(622,440); ctx.lineTo(952,440); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(652,440); ctx.lineTo(640,460); ctx.lineTo(664,460); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(925,440); ctx.lineTo(913,460); ctx.lineTo(937,460); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#bb6248'; ctx.beginPath(); ctx.moveTo(790,343); ctx.lineTo(790,431); ctx.lineTo(782,419); ctx.moveTo(790,431); ctx.lineTo(799,419); ctx.stroke();
  ctx.fillStyle = '#95523e'; ctx.font = 'italic 26px Georgia'; ctx.fillText('F',804,372);
}

export function createInterior() {
  const group = new THREE.Group();
  group.name = 'Hauptgebäude and Audimax';
  const walls = [];
  const source = createSurfaceTextures();
  const matte = (color, options={}) => new THREE.MeshStandardMaterial({color, roughness:0.88, ...options});
  const flame = (color, intensity=.35) => matte(color,{emissive:color,emissiveIntensity:intensity});
  const m = {
    stucco: matte('#e6e3d8'), concrete: matte('#b7b8af'), darkConcrete: matte('#94948c'),
    sandstone: matte('#d3cbbc'), tile: matte('#ffffff',{map:source.tile,roughness:.59}),
    terrazzoGrout: matte('#95968d'), trim: matte('#444c4c',{metalness:.31,roughness:.44}),
    black: matte('#262d30'), steel: matte('#a3aaa8',{metalness:.55,roughness:.34}),
    light: flame('#fff3d8',1.3), oak: matte('#faf7ee',{map:source.timber,roughness:.55}),
    oakEdge: matte('#996941'), wood: matte('#966748'), acoustic: matte('#eee8d8',{map:source.acoustic}),
    plasterShadow: matte('#c5c2b7'), carpet: matte('#66655f'), upholstery: matte('#7c4c39'),
    blue: matte('#13598b'), glazing: matte('#f1f8f7',{map:source.glazing,emissive:'#c9d8d2',emissiveIntensity:.16}),
    frost: matte('#c7d4cf',{metalness:.18,roughness:.3}), chalk: matte('#314a43'),
    brass: matte('#bba47b',{metalness:.3}), cork: matte('#99734e'), paper: matte('#f7f4e9'),
    emergency: flame('#489060',.25), tread: matte('#aba796')
  };
  const boxShape = new THREE.BoxGeometry(1,1,1);
  const cylinder = new THREE.CylinderGeometry(.5,.5,1,12);
  const seatOutline = new THREE.Shape();
  seatOutline.moveTo(-.46,-.50);
  seatOutline.quadraticCurveTo(-.50,-.50,-.5,-.42);
  seatOutline.lineTo(-.5,.33);
  seatOutline.quadraticCurveTo(-.5,.48,-.35,.48);
  seatOutline.quadraticCurveTo(0,.52,.35,.48);
  seatOutline.quadraticCurveTo(.5,.48,.5,.33);
  seatOutline.lineTo(.5,-.43);
  seatOutline.quadraticCurveTo(.5,-.50,.43,-.50); seatOutline.closePath();
  const curvedBack = new THREE.ExtrudeGeometry(seatOutline,{depth:1,bevelEnabled:false,curveSegments:3});
  curvedBack.translate(0,0,-.5);

  const batch = new Map(), transform = new THREE.Object3D();
  function part(geometry, material,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    transform.position.set(x,y,z); transform.rotation.set(rx,ry,rz); transform.scale.set(w,h,d); transform.updateMatrix();
    const id = geometry.uuid+material.uuid;
    if (!batch.has(id)) batch.set(id,{geometry,material,instances:[]});
    batch.get(id).instances.push(transform.matrix.clone());
  }
  function box(material,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    part(boxShape,material,x,y,z,w,h,d,rx,ry,rz);
  }
  function obstacle(x,z,w,d) { walls.push({x,z,w,d}); }
  function partition(x,z,w,d,bottom,top,material=m.stucco) {
    box(material,x,(top+bottom)/2,z,w,top-bottom,d);
    obstacle(x,z,w,d);
  }
  function labelTexture(w,h,draw) {
    return new THREE.MeshBasicMaterial({map:canvasTexture(w,h,draw),color:0xffffff});
  }
  function panel(material,x,y,z,w,h,ry=0) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    mesh.position.set(x,y,z); mesh.rotation.y=ry; group.add(mesh);
  }
  function textSign(title, subtitle, bg='#1f343e',fg='#f5f4e8',width=1024) {
    const h = 156;
    return labelTexture(width,h,(ctx,w) => {
      ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
      ctx.fillStyle=fg; ctx.font='bold 60px Arial'; ctx.fillText(title,30,75);
      ctx.fillStyle=fg; ctx.font='28px Arial'; ctx.fillText(subtitle,32,123);
      ctx.fillStyle='#64a2bb'; ctx.fillRect(0,0,8,h);
    });
  }
  const audimaxSign=textSign('Audimax  ↑','Werner-von-Siemens-Hörsaal');
  const entranceSign=textSign('Hauptausgang','Arcisstraße 21  ·  München');
  const hallSign=textSign('AUDIMAX','0509.EG.980   /   Eingang Mitte');
  const exitSign=labelTexture(256,80,(ctx,w,h)=>{
    ctx.fillStyle='#33754e'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#f3faed'; ctx.font='bold 36px Arial'; ctx.fillText('AUSGANG',31,53);
  });
  const mapSign=labelTexture(384,565,directoryArtwork);
  const screen=labelTexture(1024,576,lectureArtwork);
  const wingDoor=labelTexture(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#bdc9c6'; ctx.fillRect(0,0,w,h);
    const g=ctx.createLinearGradient(0,0,w,h); g.addColorStop(0,'rgba(243,239,222,.34)'); g.addColorStop(.55,'rgba(62,95,100,.08)'); g.addColorStop(1,'rgba(57,80,77,.22)');
    ctx.fillStyle=g; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='rgba(245,246,235,.36)'; for(let i=0; i<h; i+=8)ctx.fillRect(0,i,w,3);
  });

  // Terrazzo slabs and window bands in the entrance lounge.
  function tiledFloor(x,z,w,d) {
    box(m.terrazzoGrout,x,-.095,z,w,.17,d);
    const columns=Math.ceil(w/1.16), rows=Math.ceil(d/1.16);
    const cw=w/columns, cd=d/rows;
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      box(m.tile,x-w/2+(i+.5)*cw,-.025,z-d/2+(j+.5)*cd,cw-.007,.05,cd-.007);
    }
  }
  tiledFloor(0,-3,13.2,12.4);
  tiledFloor(0,-15.35,6.5,12.7);
  partition(0,3.18,13.4,.24,0,5.05);
  partition(-6.62,-3,.24,12.55,0,5.05);
  partition(6.62,-3,.24,12.55,0,5.05);
  for (const s of [-1,1]) partition(s*4.96,-9.18,3.42,.24,0,5.05);
  box(m.stucco,0,4.58,-9.18,6.52,.94,.24);
  box(m.plasterShadow,0,5.09,-3,13.5,.2,12.7);
  for (const s of [-1,1]) {
    box(m.sandstone,s*6.47,.35,-3,.1,.7,12.42);
    box(m.darkConcrete,s*6.39,.74,-3,.27,.07,12.42);
    box(m.trim,s*6.425,.095,-3,.1,.19,12.42);
    for(let i=0;i<3;i++){
      const z=.20-i*3.08;
      box(m.trim,s*6.444,2.69,z,.1,3.56,2.95);
      // Each window includes both a clerestory transom and a painted deep reveal.
      panel(m.glazing,s*6.382,2.69,z,2.83,3.42,-s*Math.PI/2);
      box(m.trim,s*6.363,3.84,z,.08,.042,2.85);
      box(m.trim,s*6.362,2.69,z,.075,3.44,.045);
      box(m.steel,s*6.30,.96,z,.27,.085,3.05);
    }
    box(m.sandstone,s*4.65,2.49,-8.99,3.16,4.98,.1);
    box(m.trim,s*3.25,1.94,-9.04,.10,3.88,.26);
    // Slatted oak benches with visible tubular supports.
    const bx=s*5.50,bz=-3.3;
    for(let q=0;q<4;q++) box(m.oak,bx+(.18-q*.12)*s,.46,bz,.112,.078,3.52);
    for(let q=0;q<3;q++) box(m.oak,bx+s*.29,.62+q*.132,bz,.082,.114,3.52,.0,.0,-s*.08);
    for(const dz of [-1.37,1.37]) {
      box(m.trim,bx,.233,bz+dz,.067,.43,.067);
      box(m.trim,bx+s*.14,.42,bz+dz,.41,.065,.068);
      box(m.steel,bx,.045,bz+dz,.36,.07,.14);
    }
    obstacle(bx,bz,.70,3.6);
    for(const z of [1.6,-3,-7.6]){
      box(m.darkConcrete,s*6.22,2.5,z,.4,5,.35);
      box(m.concrete,s*6.18,2.53,z,.4,4.95,.31);
    }
  }
  // Grounded signage and physical exit door at the rear of the foyer.
  box(m.trim,0,1.44,3.025,3.06,2.87,.14);
  for (const s of [-1,1]) {
    box(m.trim,s*.731,1.4,2.913,1.39,2.67,.09);
    panel(wingDoor,s*.731,1.41,2.858,1.26,2.49,Math.PI);
    box(m.steel,s*.22,1.07,2.793,.04,.56,.075);
    box(m.steel,s*.72,.17,2.824,1.33,.22,.08);
  }
  panel(entranceSign,0,3.32,3.025,2.94,.448,Math.PI);
  box(m.trim,0,4.28,-8.98,4.12,.68,.16);
  panel(audimaxSign,0,4.28,-8.888,4.02,.613);
  box(m.trim,-4.75,2.11,-8.885,1.57,2.27,.115);
  panel(mapSign,-4.75,2.11,-8.814,1.48,2.18);
  // Suspended linear lighting gives a rhythm to the approach through the corridor.
  for(const z of [1.05,-3.25,-7.3]) {
    box(m.concrete,0,4.84,z,13.16,.31,.26);
    for(const s of [-1,1]){
      box(m.trim,s*2.65,4.62,z,3.15,.13,.22);
      box(m.light,s*2.65,4.543,z,3.03,.035,.134);
    }
  }

  for(const s of [-1,1]){
    partition(s*3.33,-15.35,.25,12.64,0,4.16);
    box(m.sandstone,s*3.17,.46,-15.34,.1,.92,12.38);
    box(m.wood,s*3.089,.94,-15.34,.115,.07,12.45);
    box(m.trim,s*3.16,.09,-15.34,.1,.17,12.38);
    for(let i=0;i<2;i++){
      const z=-11.74-i*5.32;
      box(m.trim,s*3.144,1.25,z,.12,2.5,1.19);
      box(m.oak,s*3.066,1.21,z,.085,2.39,1.085);
      box(m.trim,s*3.014,1.77,z-.15,.044,.79,.33);
      box(m.frost,s*2.982,1.77,z-.15,.036,.70,.25);
      box(m.steel,s*2.966,1.075,z+.32,.109,.039,.165);
      box(m.blue,s*3.056,1.68,z+.82,.057,.245,.31);
    }
  }
  box(m.concrete,0,4.22,-15.35,6.75,.19,12.65);
  for(let z=-10;z>=-20;z-=2.46){
    box(m.acoustic,0,4.092,z,5.97,.083,2.33);
    box(m.trim,0,4.031,z,1.22,.061,.29);
    box(m.light,0,3.993,z,1.14,.022,.22);
  }

  // Rear auditorium wall, generously sized open doorway and room identification.
  for(const s of [-1,1]) {
    partition(s*7.62,-21.58,11.66,.28,FRONT_FLOOR,6.4,m.concrete);
    box(m.oak,s*2.54,1.46,-21.389,1.47,2.92,.10);
    box(m.trim,s*1.76,1.44,-21.55,.095,2.88,.36);
    box(m.black,s*1.708,1.44,-21.55,.035,2.83,.13);
  }
  box(m.concrete,0,4.64,-21.58,3.63,3.52,.29);
  box(m.trim,0,2.94,-21.57,3.61,.12,.38);
  box(m.blue,0,3.51,-21.40,3.17,.75,.12);
  panel(hallSign,0,3.51,-21.329,3.13,.48);
  panel(exitSign,0,3.18,-21.735,.91,.285,Math.PI);
  // Rear cross aisle and continuous stair runs. floorAt matches the tread tops.
  box(m.carpet,0,-.10,(REAR-21.65)/2,26.64,.20,2.35);
  const treads=ROWS*2;
  for(let i=0;i<treads;i++) {
    const y=-i*ROW_DROP/2, z=REAR-(i+.5)*ROW_PITCH/2;
    box(m.carpet,0,y-.11,z,26.62,.22,ROW_PITCH/2+.001);
    box(m.tread,0,y+.002,z-ROW_PITCH/4+.038,3.0,.014,.074);
    for(const s of [-1,1]) {
      box(m.tread,s*12.19,y+.002,z-ROW_PITCH/4+.038,1.74,.014,.074);
      if(i%2===1) box(m.light,s*11.33,y-.053,z-.371,.12,.029,.014);
    }
  }
  box(m.carpet,0,FRONT_FLOOR-.12,(FRONT-52.0)/2,26.68,.24,Math.abs(-52.0-FRONT));
  // A broad low teaching stage with three steps across its front.
  for(let i=0;i<3;i++){
    const near=-47.3-i*.38, far=-51.94, top=FRONT_FLOOR+(i+1)*.14;
    box(m.oak,0,top-.073,(near+far)/2,21.6,.146,near-far);
    box(m.brass,0,top-.008,near-.018,21.58,.021,.032);
  }
  for(const s of [-1,1]){
    partition(s*13.43,-36.79,.26,30.64,FRONT_FLOOR-.2,6.42,m.concrete);
    for(let i=0;i<10;i++){
      const z=-23.18-i*2.91;
      // Panel joints retain their dark shadow gap even at the lowest graphics level.
      box(m.acoustic,s*13.27,1.95,z,.14,5.02,2.85);
      box(m.wood,s*13.21,-.87,z,.11,.50,2.85);
      box(m.darkConcrete,s*13.23,5.49,z,.13,1.8,2.86);
      if(i%2===0){
        box(m.trim,s*13.17,3.05,z,.16,.48,.36);
        box(m.light,s*13.07,3.15,z,.034,.17,.26);
      }
    }
  }
  partition(0,-52.06,26.98,.26,FRONT_FLOOR-.2,6.43,m.stucco);
  box(m.concrete,0,6.49,-36.78,27,.18,30.9);
  // Original seat shell geometry. A shallow fan orients the outer seats toward the lectern.
  for(let i=0;i<ROWS;i++) {
    const z=REAR-(i+.52)*ROW_PITCH, y=floorAt(0,z);
    for(const s of [-1,1]){
      const count=14;
      const inner=1.83, outer=11.02;
      for(let j=0;j<count;j++){
        const x=s*(inner+(outer-inner)*j/(count-1));
        const turn=s*(.018+.09*j/(count-1));
        const offset=.10*Math.pow(j/(count-1),2);
        const seatZ=z+offset;
        part(curvedBack,m.oak,x,y+.74,seatZ+.17,.597,.53,.056,.13,turn,0);
        box(m.upholstery,x,y+.47,seatZ-.043,.57,.099,.40,-.035,turn);
        box(m.trim,x,y+.23,seatZ,.057,.43,.073,0,turn);
        box(m.black,x,y+.053,seatZ,.21,.043,.168,0,turn);
      }
      if (i !== ROWS-1) {
        box(m.oak,s*6.43,y+.77,z-.466,9.83,.061,.265);
        box(m.oakEdge,s*6.43,y+.721,z-.466,9.84,.046,.25);
        for(const x of [2.04,6.42,10.74]){
          box(m.trim,s*x,y+.373,z-.49,.039,.731,.047);
        }
      }
      obstacle(s*6.43,z,9.85,1.08);
    }
  }
  // Gallery over the rear cross aisle, with fine steel uprights and a timber rail.
  box(m.concrete,0,2.83,-22.83,26.7,.29,2.20);
  box(m.acoustic,0,2.67,-22.82,26.56,.035,2.05);
  box(m.oak,0,3.91,-23.91,26.62,.085,.117);
  box(m.steel,0,3.42,-23.88,26.6,.038,.043);
  for(let x=-13;x<13.15;x+=1.18)box(m.trim,x,3.39,-23.87,.05,.99,.053);
  // Floating angled acoustic reflectors and slim luminaires.
  for(let r=0;r<5;r++){
    const z=-25.7-r*5.29;
    box(m.darkConcrete,0,6.075,z,26.68,.46,.23);
    for(let c=-2;c<=2;c++){
      const x=c*4.9, y=5.64-.13*Math.abs(c);
      box(m.acoustic,x,y,z,4.60,.115,3.66,.06+Math.abs(c)*.02,0,c*.062);
      box(m.light,x,y-.135,z+1.42,3.35,.043,.123,0,0,c*.062);
    }
  }
  // Wall-mounted projection and sliding chalkboard system, then the demonstration desk.
  const back=-51.84;
  box(m.trim,0,1.54,back,12.25,6.96,.18);
  panel(screen,0,1.54,back+.106,11.93,6.71);
  for(const s of [-1,1]){
    box(m.trim,s*8.89,-.45,back+.02,5.05,2.92,.19);
    box(m.chalk,s*8.89,-.42,back+.145,4.88,2.73,.052);
    box(m.steel,s*8.89,-1.82,back+.25,5.01,.055,.22);
    box(m.black,s*11.93,2.29,back+.43,.74,1.3,.68,.10);
    for(let i=0;i<9;i++)box(m.trim,s*11.93,1.80+i*.116,back+.79,.62,.032,.023);
  }
  const stageTop=FRONT_FLOOR+.42;
  box(m.trim,-4.05,stageTop+.55,-49.92,2.13,1.10,.74);
  box(m.oak,-4.05,stageTop+.58,-49.51,2.02,.95,.047);
  box(m.oak,-4.05,stageTop+1.12,-49.9,2.33,.084,.94);
  box(m.black,-3.63,stageTop+1.42,-50.04,.69,.42,.071,-.12);
  box(m.steel,-3.63,stageTop+1.23,-50.03,.043,.19,.049);
  part(cylinder,m.trim,-4.75,stageTop+1.37,-49.81,.027,.42,.027,0,0,-.19);
  part(cylinder,m.black,-4.70,stageTop+1.59,-49.81,.055,.115,.055,0,0,-.47);
  obstacle(-4.05,-49.9,2.33,.94);
  box(m.oak,2.15,stageTop+.84,-49.78,3.46,.078,1.08);
  for(const x of [.62,3.66]) for(const z of [-50.17,-49.39]){
    box(m.trim,x,stageTop+.41,z,.068,.82,.068);
  }
  obstacle(2.15,-49.78,3.46,1.08);

  // Restrict every static assembly to one instanced submission per material/shape.
  for(const {geometry,material,instances} of batch.values()){
    const mesh=new THREE.InstancedMesh(geometry,material,instances.length);
    instances.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix));
    mesh.receiveShadow=true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return {
    group,walls,floorAt,
    entry:{x:0,z:0}, exit:{x:0,z:1.8}, hallDoor:{x:0,z:-21.5}, goal:{x:0,z:-32},
    bounds:{minX:-13.4,maxX:13.4,minZ:-52,maxZ:3.2}
  };
}
