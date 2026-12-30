import * as THREE from 'three';

export interface ProceduralTextureSet {
  courtyardColor: THREE.CanvasTexture;
  courtyardRoughness: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  puddleAlpha: THREE.CanvasTexture;
  crosswalkColor: THREE.CanvasTexture;
  sidewalkColor: THREE.CanvasTexture;
  kerbColor: THREE.CanvasTexture;
  terrainColor: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  parkGrassColor: THREE.CanvasTexture;
  blockColor: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  brickColor: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  glassFacadeColor: THREE.CanvasTexture;
  glassFacadeEmissive: THREE.CanvasTexture;
  aptFacadeWarm: THREE.CanvasTexture;
  aptFacadeMint: THREE.CanvasTexture;
  aptFacadeEmissive: THREE.CanvasTexture;
  warehouseColor: THREE.CanvasTexture;
  waterColor: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  skyDomeTex: THREE.CanvasTexture;
  shutterColor: THREE.CanvasTexture;
  signageMap: Record<string, THREE.CanvasTexture>;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a tileable tangent-space normal map
 * using Sobel finite differences so flat meshes catch realistic directional light.
 */
function heightCanvasToNormal(
  src: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const w = src.width;
  const h = src.height;
  const sCtx = src.getContext('2d')!;
  const srcData = sCtx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const dst = oCtx.createImageData(w, h);
  const dd = dst.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dd[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      dd[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dd[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dd[idx + 3] = 255;
    }
  }
  oCtx.putImageData(dst, 0, 0);
  return configureTexture(new THREE.CanvasTexture(out), false, repeatX, repeatY, maxAniso);
}

function makeSignTexture(
  text: string,
  subtext: string,
  bg: string,
  fg: string,
  accent: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = fg;
  ctx.font = 'bold 46px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, subtext ? 50 : 66);
  if (subtext) {
    ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(subtext, 256, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function makeApartmentFacade(
  baseHex: string,
  trimHex: string,
  seed: number,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stucco grain & monsoon rain weathering streaks
  for (let i = 0; i < 4800; i++) {
    const shade = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(55,44,34,0.09)';
    ctx.fillStyle = shade;
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 2, 2 + rand() * 2);
  }
  for (let s = 0; s < 22; s++) {
    const sx = rand() * 512;
    const sw = 4 + rand() * 14;
    const sh = 60 + rand() * 180;
    const sg = ctx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, 'rgba(52,44,36,0.2)');
    sg.addColorStop(1, 'rgba(52,44,36,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, rand() * 200, sw, sh);
  }

  // Ground dirt grime along bottom band
  const grime = ctx.createLinearGradient(0, 420, 0, 512);
  grime.addColorStop(0, 'rgba(42,36,30,0)');
  grime.addColorStop(1, 'rgba(42,36,30,0.34)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 420, 512, 92);

  // Horizontal floor bands (4 floors)
  for (let r = 0; r < 4; r++) {
    const y = r * 128;
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, y, 512, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, y + 10, 512, 6);

    // 4 apartment windows per floor
    for (let col = 0; col < 4; col++) {
      const wx = col * 128 + 26;
      const wy = y + 32;
      ctx.fillStyle = 'rgba(35,30,28,0.38)';
      ctx.fillRect(wx - 4, wy - 4, 84, 72);
      const g = ctx.createLinearGradient(wx, wy, wx, wy + 64);
      g.addColorStop(0, '#3a5670');
      g.addColorStop(1, '#182530');
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, 76, 64);
      ctx.fillStyle = '#dcd5c7';
      ctx.fillRect(wx + 36, wy, 4, 64);
      ctx.fillRect(wx, wy + 30, 76, 4);
      // Security grille lines (authentic Indian window detail)
      ctx.fillStyle = 'rgba(20,24,28,0.45)';
      ctx.fillRect(wx + 18, wy, 2, 64);
      ctx.fillRect(wx + 56, wy, 2, 64);
      // Sunshade / chhajja ledge + drip stain
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 8, wy - 10, 92, 7);
    }
  }

  return configureTexture(new THREE.CanvasTexture(c), true, 1, 1, maxAniso);
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextureSet {
  const textures: THREE.CanvasTexture[] = [];
  const register = (t: THREE.CanvasTexture) => {
    textures.push(t);
    return t;
  };

  // 1. Concrete / Plaza tiles
  const courtCanvas = document.createElement('canvas');
  courtCanvas.width = 512;
  courtCanvas.height = 512;
  const cCtx = courtCanvas.getContext('2d')!;
  const rand1 = mulberry32(101);
  cCtx.fillStyle = '#bfb7a8';
  cCtx.fillRect(0, 0, 512, 512);
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const shade = Math.floor((rand1() - 0.5) * 18);
      cCtx.fillStyle = `rgb(${191 + shade},${183 + shade},${168 + shade})`;
      cCtx.fillRect(tx * 128 + 2, ty * 128 + 2, 124, 124);
    }
  }
  for (let i = 0; i < 6500; i++) {
    cCtx.fillStyle = rand1() > 0.5 ? 'rgba(255,250,240,0.14)' : 'rgba(85,78,66,0.14)';
    cCtx.fillRect(rand1() * 512, rand1() * 512, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(72, 66, 56, 0.36)';
  cCtx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = i * 128;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, 512);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(512, p);
    cCtx.stroke();
  }
  const courtyardColor = register(
    configureTexture(new THREE.CanvasTexture(courtCanvas), true, 16, 16, maxAnisotropy)
  );

  // 2. Courtyard roughness
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rCtx = roughCanvas.getContext('2d')!;
  const rand2 = mulberry32(202);
  rCtx.fillStyle = '#cfcfcf';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 172 + Math.floor(rand2() * 72);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rand2() * 256, rand2() * 256, 3, 3);
  }
  const courtyardRoughness = register(
    configureTexture(new THREE.CanvasTexture(roughCanvas), false, 16, 16, maxAnisotropy)
  );

  // 3. Rich Asphalt Road (cracks, tire wear, oil patches, faded lane paint) + Normal + Roughness
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const aCtx = roadCanvas.getContext('2d')!;
  const rand3 = mulberry32(303);
  aCtx.fillStyle = '#36393e';
  aCtx.fillRect(0, 0, 512, 512);

  // Tire wear tracks
  for (const cx of [145, 367]) {
    const grad = aCtx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    grad.addColorStop(0, 'rgba(18,20,24,0)');
    grad.addColorStop(0.5, 'rgba(16,18,22,0.44)');
    grad.addColorStop(1, 'rgba(18,20,24,0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(cx - 56, 0, 112, 512);
  }

  // Dark oil patches near lane centers
  for (let i = 0; i < 7; i++) {
    const ox = i % 2 === 0 ? 145 + (rand3() - 0.5) * 40 : 367 + (rand3() - 0.5) * 40;
    const oy = rand3() * 512;
    const og = aCtx.createRadialGradient(ox, oy, 2, ox, oy, 18 + rand3() * 24);
    og.addColorStop(0, 'rgba(14, 16, 19, 0.55)');
    og.addColorStop(1, 'rgba(14, 16, 19, 0)');
    aCtx.fillStyle = og;
    aCtx.beginPath();
    aCtx.ellipse(ox, oy, 18 + rand3() * 14, 34 + rand3() * 26, 0, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Asphalt aggregate speckle
  for (let i = 0; i < 14000; i++) {
    const v = 34 + Math.floor(rand3() * 68);
    aCtx.fillStyle = `rgba(${v},${v},${v + 2},0.4)`;
    aCtx.fillRect(rand3() * 512, rand3() * 512, 2, 2);
  }

  // Hairline branching asphalt cracks
  aCtx.strokeStyle = 'rgba(14, 15, 18, 0.65)';
  aCtx.lineWidth = 1.6;
  for (let c = 0; c < 11; c++) {
    let cx = 36 + rand3() * 440;
    let cy = rand3() * 512;
    aCtx.beginPath();
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (rand3() - 0.5) * 28;
      cy += (rand3() - 0.5) * 34;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

  // Slightly weathered edge & dashed amber divider lines
  aCtx.fillStyle = '#dcd7cb';
  aCtx.fillRect(20, 0, 10, 512);
  aCtx.fillRect(482, 0, 10, 512);
  aCtx.fillStyle = '#e0a028';
  for (let y = 18; y < 512; y += 128) {
    aCtx.fillRect(250, y, 12, 74);
  }
  // Scuff painted lines subtly with asphalt speckles
  for (let i = 0; i < 1400; i++) {
    const rx = rand3() > 0.5 ? 248 + rand3() * 16 : rand3() > 0.5 ? 18 + rand3() * 14 : 480 + rand3() * 14;
    aCtx.fillStyle = 'rgba(54,57,62,0.52)';
    aCtx.fillRect(rx, rand3() * 512, 2, 3);
  }
  const roadColor = register(
    configureTexture(new THREE.CanvasTexture(roadCanvas), true, 1, 10, maxAnisotropy)
  );

  // Asphalt heightfield for normal map + roughness map (256px for low memory!)
  const rbCanvas = document.createElement('canvas');
  rbCanvas.width = 256;
  rbCanvas.height = 256;
  const rbCtx = rbCanvas.getContext('2d')!;
  const randRb = mulberry32(1300);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9500; i++) {
    const v = 64 + Math.floor(randRb() * 130);
    rbCtx.fillStyle = `rgb(${v},${v},${v})`;
    rbCtx.fillRect(randRb() * 256, randRb() * 256, 2, 2);
  }
  rbCtx.strokeStyle = '#202020';
  rbCtx.lineWidth = 1.4;
  for (let c = 0; c < 8; c++) {
    let cx = randRb() * 256;
    let cy = randRb() * 256;
    rbCtx.beginPath();
    rbCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (randRb() - 0.5) * 18;
      cy += (randRb() - 0.5) * 22;
      rbCtx.lineTo(cx, cy);
    }
    rbCtx.stroke();
  }
  const roadBump = register(
    configureTexture(new THREE.CanvasTexture(rbCanvas), false, 1, 10, maxAnisotropy)
  );
  const roadNormal = register(heightCanvasToNormal(rbCanvas, 2.2, 1, 10, maxAnisotropy));

  // Road roughness map (darker = smoother/glossier tire tracks & oil spots)
  const rrCanvas = document.createElement('canvas');
  rrCanvas.width = 256;
  rrCanvas.height = 256;
  const rrCtx = rrCanvas.getContext('2d')!;
  rrCtx.fillStyle = '#dcdcdc';
  rrCtx.fillRect(0, 0, 256, 256);
  for (const cx of [72, 184]) {
    const g = rrCtx.createLinearGradient(cx - 26, 0, cx + 26, 0);
    g.addColorStop(0, 'rgba(130,130,130,0)');
    g.addColorStop(0.5, 'rgba(120,120,120,0.65)');
    g.addColorStop(1, 'rgba(130,130,130,0)');
    rrCtx.fillStyle = g;
    rrCtx.fillRect(cx - 26, 0, 52, 256);
  }
  for (let i = 0; i < 6; i++) {
    const ox = i % 2 === 0 ? 72 : 184;
    const oy = randRb() * 256;
    const og = rrCtx.createRadialGradient(ox, oy, 2, ox, oy, 16);
    og.addColorStop(0, 'rgba(65,65,65,0.85)');
    og.addColorStop(1, 'rgba(65,65,65,0)');
    rrCtx.fillStyle = og;
    rrCtx.beginPath();
    rrCtx.arc(ox, oy, 16, 0, Math.PI * 2);
    rrCtx.fill();
  }
  const roadRoughness = register(
    configureTexture(new THREE.CanvasTexture(rrCanvas), false, 1, 10, maxAnisotropy)
  );

  // Organic rain puddle alpha mask
  const pudCanvas = document.createElement('canvas');
  pudCanvas.width = 256;
  pudCanvas.height = 256;
  const pCtx = pudCanvas.getContext('2d')!;
  pCtx.fillStyle = '#000000';
  pCtx.fillRect(0, 0, 256, 256);
  const pGrad = pCtx.createRadialGradient(128, 128, 18, 128, 128, 106);
  pGrad.addColorStop(0, 'rgba(255,255,255,0.92)');
  pGrad.addColorStop(0.65, 'rgba(255,255,255,0.68)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pCtx.fillStyle = pGrad;
  pCtx.beginPath();
  pCtx.ellipse(122, 126, 98, 66, 0.2, 0, Math.PI * 2);
  pCtx.fill();
  pCtx.beginPath();
  pCtx.ellipse(158, 104, 52, 34, -0.35, 0, Math.PI * 2);
  pCtx.fill();
  const puddleAlpha = register(new THREE.CanvasTexture(pudCanvas));
  puddleAlpha.colorSpace = THREE.NoColorSpace;
  puddleAlpha.needsUpdate = true;

  // 4. Zebra Crosswalk
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 512;
  cwCanvas.height = 128;
  const cwCtx = cwCanvas.getContext('2d')!;
  cwCtx.fillStyle = '#36393e';
  cwCtx.fillRect(0, 0, 512, 128);
  cwCtx.fillStyle = '#e8e4da';
  for (let x = 28; x < 484; x += 62) {
    cwCtx.fillRect(x, 12, 34, 104);
  }
  const crosswalkColor = register(
    configureTexture(new THREE.CanvasTexture(cwCanvas), true, 1, 1, maxAnisotropy)
  );

  // 5. Sidewalk Interlocking Pavers
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const swCtx = swCanvas.getContext('2d')!;
  const randSw = mulberry32(414);
  swCtx.fillStyle = '#b4ab9d';
  swCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const tint = Math.floor((randSw() - 0.5) * 18);
      swCtx.fillStyle =
        (row + col) % 5 === 0
          ? `rgb(${168 + tint},${132 + tint},${114 + tint})`
          : `rgb(${182 + tint},${174 + tint},${162 + tint})`;
      swCtx.fillRect(col * 32 + offset + 1, row * 32 + 1, 30, 30);
    }
  }
  const sidewalkColor = register(
    configureTexture(new THREE.CanvasTexture(swCanvas), true, 12, 12, maxAnisotropy)
  );

  // 6. Indian Black & Yellow Kerb
  const kerbCanvas = document.createElement('canvas');
  kerbCanvas.width = 256;
  kerbCanvas.height = 64;
  const kCtx = kerbCanvas.getContext('2d')!;
  kCtx.fillStyle = '#e0a824';
  kCtx.fillRect(0, 0, 128, 64);
  kCtx.fillStyle = '#202327';
  kCtx.fillRect(128, 0, 128, 64);
  const kerbColor = register(
    configureTexture(new THREE.CanvasTexture(kerbCanvas), true, 10, 1, maxAnisotropy)
  );

  // 7. Outer Terrain (varied dry earth + olive grass)
  const terCanvas = document.createElement('canvas');
  terCanvas.width = 512;
  terCanvas.height = 512;
  const tCtx = terCanvas.getContext('2d')!;
  const rand5 = mulberry32(505);
  tCtx.fillStyle = '#7c8656';
  tCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = rand5() * 512;
    const y = rand5() * 512;
    const rad = 16 + rand5() * 56;
    const g = tCtx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, rand5() > 0.46 ? 'rgba(148,128,88,0.36)' : 'rgba(78,112,50,0.42)');
    g.addColorStop(1, 'rgba(124,134,86,0)');
    tCtx.fillStyle = g;
    tCtx.beginPath();
    tCtx.arc(x, y, rad, 0, Math.PI * 2);
    tCtx.fill();
  }
  const terrainColor = register(
    configureTexture(new THREE.CanvasTexture(terCanvas), true, 48, 48, maxAnisotropy)
  );

  // 8. Lush Park Grass
  const pgCanvas = document.createElement('canvas');
  pgCanvas.width = 256;
  pgCanvas.height = 256;
  const pgCtx = pgCanvas.getContext('2d')!;
  const randPg = mulberry32(707);
  pgCtx.fillStyle = '#5c7f43';
  pgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    pgCtx.fillStyle =
      randPg() > 0.55
        ? 'rgba(122,158,76,0.32)'
        : randPg() > 0.25
          ? 'rgba(46,72,32,0.32)'
          : 'rgba(162,154,88,0.22)';
    pgCtx.fillRect(randPg() * 256, randPg() * 256, 2, 3);
  }
  const parkGrassColor = register(
    configureTexture(new THREE.CanvasTexture(pgCanvas), true, 6, 6, maxAnisotropy)
  );

  // 9. Weathered Concrete (staining, vertical monsoon streaks, panel joints) + Normal
  const blockCanvas = document.createElement('canvas');
  blockCanvas.width = 512;
  blockCanvas.height = 512;
  const bCtx = blockCanvas.getContext('2d')!;
  const rand6 = mulberry32(606);
  bCtx.fillStyle = '#d1cac0';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4800; i++) {
    const shade = 178 + Math.floor(rand6() * 44);
    bCtx.fillStyle = `rgba(${shade},${shade - 5},${shade - 10},0.34)`;
    bCtx.fillRect(rand6() * 512, rand6() * 512, 2 + rand6() * 2, 2 + rand6() * 2);
  }
  for (let s = 0; s < 26; s++) {
    const sx = rand6() * 512;
    const sw = 6 + rand6() * 18;
    const sh = 90 + rand6() * 220;
    const sg = bCtx.createLinearGradient(0, 0, 0, sh);
    sg.addColorStop(0, 'rgba(62,56,48,0.24)');
    sg.addColorStop(1, 'rgba(62,56,48,0)');
    bCtx.fillStyle = sg;
    bCtx.fillRect(sx, rand6() * 160, sw, sh);
  }
  bCtx.strokeStyle = 'rgba(72,66,58,0.25)';
  bCtx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }
  const blockColor = register(
    configureTexture(new THREE.CanvasTexture(blockCanvas), true, 1, 1, maxAnisotropy)
  );

  const concH = document.createElement('canvas');
  concH.width = 256;
  concH.height = 256;
  const chCtx = concH.getContext('2d')!;
  chCtx.fillStyle = '#808080';
  chCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 96 + Math.floor(rand6() * 68);
    chCtx.fillStyle = `rgb(${v},${v},${v})`;
    chCtx.fillRect(rand6() * 256, rand6() * 256, 2, 2);
  }
  chCtx.strokeStyle = '#383838';
  chCtx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    chCtx.beginPath();
    chCtx.moveTo(0, y);
    chCtx.lineTo(256, y);
    chCtx.stroke();
  }
  const concreteNormal = register(heightCanvasToNormal(concH, 1.8, 1, 1, maxAnisotropy));

  // 9b. Indian Terracotta Brick Wall + Normal map
  const brCanvas = document.createElement('canvas');
  brCanvas.width = 256;
  brCanvas.height = 256;
  const brCtx = brCanvas.getContext('2d')!;
  const brH = document.createElement('canvas');
  brH.width = 256;
  brH.height = 256;
  const brhCtx = brH.getContext('2d')!;
  const randBr = mulberry32(616);

  brCtx.fillStyle = '#b9afa2'; // mortar
  brCtx.fillRect(0, 0, 256, 256);
  brhCtx.fillStyle = '#404040';
  brhCtx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    const xOff = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const x = col * 32 + xOff;
      const rShift = Math.floor((randBr() - 0.5) * 28);
      brCtx.fillStyle = `rgb(${158 + rShift},${86 + Math.floor(rShift * 0.6)},${62 + Math.floor(rShift * 0.4)})`;
      brCtx.fillRect(x + 2, y + 2, 28, 12);
      const hv = 185 + Math.floor(randBr() * 45);
      brhCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      brhCtx.fillRect(x + 2, y + 2, 28, 12);
    }
  }
  const brickColor = register(
    configureTexture(new THREE.CanvasTexture(brCanvas), true, 2, 2, maxAnisotropy)
  );
  const brickNormal = register(heightCanvasToNormal(brH, 2.5, 2, 2, maxAnisotropy));

  // 10. Modern Commercial Glass Curtain-Wall Facade (+ Night Emissive map)
  const glCanvas = document.createElement('canvas');
  glCanvas.width = 512;
  glCanvas.height = 512;
  const glCtx = glCanvas.getContext('2d')!;

  const glEmCanvas = document.createElement('canvas');
  glEmCanvas.width = 512;
  glEmCanvas.height = 512;
  const glEmCtx = glEmCanvas.getContext('2d')!;
  glEmCtx.fillStyle = '#000000';
  glEmCtx.fillRect(0, 0, 512, 512);

  const randGl = mulberry32(808);
  glCtx.fillStyle = '#2d3744';
  glCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 6; c++) {
      const x = c * 85 + 6;
      const y = r * 64 + 6;
      const grad = glCtx.createLinearGradient(x, y, x + 72, y + 52);
      grad.addColorStop(0, '#6290b5');
      grad.addColorStop(0.55, '#3b5e7a');
      grad.addColorStop(1, '#25384a');
      glCtx.fillStyle = grad;
      glCtx.fillRect(x, y, 73, 52);

      // Subtle sky reflection diagonal glint
      glCtx.fillStyle = 'rgba(255,255,255,0.08)';
      glCtx.fillRect(x + 6, y + 4, 18, 42);

      if (randGl() > 0.42) {
        glEmCtx.fillStyle = randGl() > 0.35 ? '#ffd48a' : '#bfe3ff';
        glEmCtx.fillRect(x + 2, y + 2, 69, 48);
      }
    }
  }
  const glassFacadeColor = register(
    configureTexture(new THREE.CanvasTexture(glCanvas), true, 1, 1, maxAnisotropy)
  );
  const glassFacadeEmissive = register(
    configureTexture(new THREE.CanvasTexture(glEmCanvas), true, 1, 1, maxAnisotropy)
  );

  // 11. Indian Residential Apartment Facades (+ Emissive window lights for night)
  const aptFacadeWarm = register(makeApartmentFacade('#e3c8a4', '#c9a67d', 901, maxAnisotropy));
  const aptFacadeMint = register(makeApartmentFacade('#c9d8cf', '#9cb2a6', 902, maxAnisotropy));

  const aeCanvas = document.createElement('canvas');
  aeCanvas.width = 512;
  aeCanvas.height = 512;
  const aeCtx = aeCanvas.getContext('2d')!;
  const randAe = mulberry32(903);
  aeCtx.fillStyle = '#000000';
  aeCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      if (randAe() > 0.46) {
        aeCtx.fillStyle = randAe() > 0.3 ? '#ffc76e' : '#ffe8b8';
        aeCtx.fillRect(col * 128 + 28, r * 128 + 34, 72, 60);
      }
    }
  }
  const aptFacadeEmissive = register(
    configureTexture(new THREE.CanvasTexture(aeCanvas), true, 1, 1, maxAnisotropy)
  );

  // 12. Corrugated Warehouse Metal
  const whCanvas = document.createElement('canvas');
  whCanvas.width = 256;
  whCanvas.height = 256;
  const whCtx = whCanvas.getContext('2d')!;
  whCtx.fillStyle = '#6f7c89';
  whCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    whCtx.fillStyle = '#5c6874';
    whCtx.fillRect(x, 0, 7, 256);
    whCtx.fillStyle = '#8593a1';
    whCtx.fillRect(x + 7, 0, 3, 256);
  }
  const warehouseColor = register(
    configureTexture(new THREE.CanvasTexture(whCanvas), true, 3, 1, maxAnisotropy)
  );

  // 13. Subtle Water Ripple Surface + Animated Normal Map
  const waCanvas = document.createElement('canvas');
  waCanvas.width = 256;
  waCanvas.height = 256;
  const waCtx = waCanvas.getContext('2d')!;
  const waH = document.createElement('canvas');
  waH.width = 256;
  waH.height = 256;
  const wahCtx = waH.getContext('2d')!;
  const randWa = mulberry32(950);
  waCtx.fillStyle = '#246684';
  waCtx.fillRect(0, 0, 256, 256);
  wahCtx.fillStyle = '#707070';
  wahCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 85; i++) {
    const x = randWa() * 256;
    const y = randWa() * 256;
    const rx = 14 + randWa() * 22;
    const ry = 3 + randWa() * 5;
    waCtx.strokeStyle = 'rgba(182, 232, 248, 0.25)';
    waCtx.lineWidth = 2;
    waCtx.beginPath();
    waCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    waCtx.stroke();

    const wg = wahCtx.createRadialGradient(x, y, 1, x, y, rx);
    wg.addColorStop(0, 'rgba(220,220,220,0.45)');
    wg.addColorStop(1, 'rgba(112,112,112,0)');
    wahCtx.fillStyle = wg;
    wahCtx.beginPath();
    wahCtx.ellipse(x, y, rx, ry * 1.4, 0, 0, Math.PI * 2);
    wahCtx.fill();
  }
  const waterColor = register(
    configureTexture(new THREE.CanvasTexture(waCanvas), true, 24, 24, maxAnisotropy)
  );
  const waterNormal = register(heightCanvasToNormal(waH, 2.4, 28, 28, maxAnisotropy));

  // 14. Authentic Bilingual Hindi + English Indian Street Signage & National Highway Boards
  const signageMap: Record<string, THREE.CanvasTexture> = {
    mall: register(makeSignTexture('SURYA PLAZA', 'सूर्या प्लाज़ा · SHOPPING & FOOD COURT', '#1f2b3a', '#f8fafc', '#f59e0b', maxAnisotropy)),
    chai: register(makeSignTexture('CHAI CORNER', 'चाय कॉर्नर · TEA & SNACKS', '#4b2819', '#fff7ed', '#fbbf24', maxAnisotropy)),
    hospital: register(makeSignTexture('CITY HOSPITAL', 'सिटी अस्पताल · 24×7 EMERGENCY', '#ffffff', '#0f172a', '#dc2626', maxAnisotropy)),
    police: register(makeSignTexture('POLICE STATION', 'पुलिस थाना · SECTOR 4 POST', '#172554', '#f8fafc', '#38bdf8', maxAnisotropy)),
    fuel: register(makeSignTexture('BHARAT FUEL', 'भारत पेट्रोल · DIESEL · AIR', '#0f3d3e', '#ffffff', '#f59e0b', maxAnisotropy)),
    warehouse: register(makeSignTexture('DECCAN LOGISTICS', 'डेक्कन लॉजिस्टिक्स · BAY 02', '#334155', '#f1f5f9', '#f59e0b', maxAnisotropy)),
    busstop: register(makeSignTexture('CITY BUS STOP', 'बस स्टॉप · ROUTE 14 CHOWK', '#1e293b', '#f8fafc', '#22c55e', maxAnisotropy)),
    grocery: register(makeSignTexture('FRESH MART', 'ताज़ा मार्ट · GROCERY & DAIRY', '#065f46', '#f8fafc', '#fbbf24', maxAnisotropy)),
    nhNorth: register(makeSignTexture('NH-44  DELHI ↑  AGRA ↗', 'JAIPUR ↖   ·   NAGPUR CHOWK', '#046c4e', '#ffffff', '#fef08a', maxAnisotropy)),
    nhSouth: register(makeSignTexture('NH-48  MUMBAI ←  KOLKATA →', 'BENGALURU ↓   ·   KANYAKUMARI', '#046c4e', '#ffffff', '#fef08a', maxAnisotropy)),
  };

  // 14b. Dusty Indian Rolling Metal Shop Shutter texture
  const shuCanvas = document.createElement('canvas');
  shuCanvas.width = 256;
  shuCanvas.height = 256;
  const shuCtx = shuCanvas.getContext('2d')!;
  shuCtx.fillStyle = '#4f6272';
  shuCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 12) {
    shuCtx.fillStyle = '#3b4a56';
    shuCtx.fillRect(0, y, 256, 4);
    shuCtx.fillStyle = '#687e91';
    shuCtx.fillRect(0, y + 4, 256, 2);
  }
  const shutterColor = register(
    configureTexture(new THREE.CanvasTexture(shuCanvas), true, 1, 1, maxAnisotropy)
  );

  // 15. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sCtx = shCanvas.getContext('2d')!;
  const shGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(14, 16, 20, 0.68)');
  shGrad.addColorStop(0.55, 'rgba(14, 16, 20, 0.30)');
  shGrad.addColorStop(1, 'rgba(14, 16, 20, 0)');
  sCtx.fillStyle = shGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = register(new THREE.CanvasTexture(shCanvas));
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 15b. Additive Glow Halo Sprite (zero-cost selective bloom for lamps, headlights, sirens)
  const glwCanvas = document.createElement('canvas');
  glwCanvas.width = 128;
  glwCanvas.height = 128;
  const glwCtx = glwCanvas.getContext('2d')!;
  const glwGrad = glwCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glwGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  glwGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.48)');
  glwGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  glwGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  glwCtx.fillStyle = glwGrad;
  glwCtx.fillRect(0, 0, 128, 128);
  const glowSprite = register(new THREE.CanvasTexture(glwCanvas));
  glowSprite.colorSpace = THREE.SRGBColorSpace;
  glowSprite.needsUpdate = true;

  // 16. Terrain Bump & Normal Maps
  const tbCanvas = document.createElement('canvas');
  tbCanvas.width = 256;
  tbCanvas.height = 256;
  const tbCtx = tbCanvas.getContext('2d')!;
  const randTb = mulberry32(1200);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 88 + Math.floor(randTb() * 92);
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(randTb() * 256, randTb() * 256, 2 + randTb() * 3, 2 + randTb() * 3);
  }
  const terrainBump = register(
    configureTexture(new THREE.CanvasTexture(tbCanvas), false, 36, 36, maxAnisotropy)
  );
  const terrainNormal = register(heightCanvasToNormal(tbCanvas, 1.9, 36, 36, maxAnisotropy));

  // 17. Atmospheric Sky Dome Gradient
  const skCanvas = document.createElement('canvas');
  skCanvas.width = 64;
  skCanvas.height = 512;
  const skCtx = skCanvas.getContext('2d')!;
  const skGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skGrad.addColorStop(0.0, '#1c4a84');
  skGrad.addColorStop(0.26, '#4682bf');
  skGrad.addColorStop(0.45, '#9bc1e2');
  skGrad.addColorStop(0.51, '#eadfce');
  skGrad.addColorStop(0.56, '#c7ced2');
  skGrad.addColorStop(1.0, '#5a6f7e');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 64, 512);
  const skyDomeTex = register(new THREE.CanvasTexture(skCanvas));
  skyDomeTex.colorSpace = THREE.SRGBColorSpace;
  skyDomeTex.needsUpdate = true;

  return {
    courtyardColor,
    courtyardRoughness,
    roadColor,
    roadNormal,
    roadRoughness,
    puddleAlpha,
    crosswalkColor,
    sidewalkColor,
    kerbColor,
    terrainColor,
    terrainNormal,
    parkGrassColor,
    blockColor,
    concreteNormal,
    brickColor,
    brickNormal,
    glassFacadeColor,
    glassFacadeEmissive,
    aptFacadeWarm,
    aptFacadeMint,
    aptFacadeEmissive,
    warehouseColor,
    waterColor,
    waterNormal,
    terrainBump,
    roadBump,
    skyDomeTex,
    shutterColor,
    signageMap,
    contactShadow,
    glowSprite,
    dispose: () => {
      textures.forEach((t) => t.dispose());
    },
  };
}
