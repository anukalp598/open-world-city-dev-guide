import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import {
  INDIA_HIGHWAYS,
  INDIA_OUTLINE,
  INDIA_WORLD_BOUNDS,
  SRI_LANKA_OUTLINE,
  isPointOnIndiaLand,
} from './indiaMapData';
import {
  createGatewayOfIndia,
  createHimalayas,
  createHowrahBridge,
  createIndiaGate,
  createJaipurPalace,
  createMetroTrain,
  createSouthTemple,
  createTajMahal,
} from './indiaLandmarks';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  bottomY: number;
}

export interface MinimapRect {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  label?: string;
}

export interface CityLandmark {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  promptText: string;
  description: string;
}

export interface TrafficLightGroup {
  nsRed: THREE.MeshStandardMaterial;
  nsAmber: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewAmber: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

export interface CityWorld {
  group: THREE.Group;
  boxColliders: BoxCollider[];
  minimapRects: MinimapRect[];
  landmarks: CityLandmark[];
  playableHalfSize: number;
  roadMats: THREE.MeshStandardMaterial[];
  puddleMats: THREE.MeshPhysicalMaterial[];
  windowEmissiveMats: THREE.MeshStandardMaterial[];
  streetLampBulbMats: THREE.MeshStandardMaterial[];
  streetLampGlowMats: THREE.SpriteMaterial[];
  streetPointLights: THREE.PointLight[];
  waterMesh: THREE.Mesh;
  waterTexture: THREE.CanvasTexture;
  waterNormalTexture: THREE.CanvasTexture;
  foamMat: THREE.MeshBasicMaterial;
  skyDomeMat: THREE.MeshBasicMaterial;
  cloudsGroup: THREE.Group;
  microDetailsGroup: THREE.Group;
  trafficLights: TrafficLightGroup;
  metroTrain: THREE.Group;
  fountainJet: THREE.Mesh;
  checkpointRing: THREE.Group;
  getFloorHeightAt: (x: number, z: number, currentFeetY: number) => number;
  dispose: () => void;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Paints a high-res geographic biome map directly onto the extruded India landmass UVs. */
function makeIndiaBiomeTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(4242);

  // Base fertile Indian plain green-ochre
  const latGrad = ctx.createLinearGradient(0, 0, 0, 1024);
  latGrad.addColorStop(0.0, '#dce5ee'); // Himalayan snow crown
  latGrad.addColorStop(0.14, '#8b997a'); // Northern foothills
  latGrad.addColorStop(0.32, '#8fa15c'); // Indo-Gangetic fertile belt
  latGrad.addColorStop(0.56, '#9c945c'); // Deccan plateau
  latGrad.addColorStop(0.82, '#5e8847'); // Lush South India
  latGrad.addColorStop(1.0, '#4c7a3f'); // Kerala/TN tropical tip
  ctx.fillStyle = latGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Rajasthan Thar Desert golden sand zone (west-northwest)
  const thar = ctx.createRadialGradient(240, 340, 18, 240, 340, 210);
  thar.addColorStop(0, 'rgba(218, 182, 114, 0.92)');
  thar.addColorStop(0.6, 'rgba(202, 166, 104, 0.52)');
  thar.addColorStop(1, 'rgba(202, 166, 104, 0)');
  ctx.fillStyle = thar;
  ctx.fillRect(0, 0, 520, 580);

  // Northeast lush emerald hills
  const ne = ctx.createRadialGradient(840, 320, 20, 840, 320, 180);
  ne.addColorStop(0, 'rgba(62, 116, 58, 0.72)');
  ne.addColorStop(1, 'rgba(62, 116, 58, 0)');
  ctx.fillStyle = ne;
  ctx.fillRect(620, 120, 404, 380);

  // Subtle organic earth grain speckles
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.08)' : 'rgba(40,48,32,0.08)';
    ctx.fillRect(rand() * 1024, rand() * 1024, 2 + rand() * 3, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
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

function buildExtrudedLandmass(
  outline: [number, number][],
  depth: number,
  mat: THREE.Material
): THREE.Mesh {
  // Shape uses (x, -z) so after rotating -PI/2 around X, local Y maps to -Z (North)!
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();

  // Normalize top UVs to [0..1] across INDIA_WORLD_BOUNDS for our painted biome texture
  const pos = geo.attributes.position;
  const uvs = geo.attributes.uv;
  const spanX = INDIA_WORLD_BOUNDS.maxX - INDIA_WORLD_BOUNDS.minX;
  const spanZ = INDIA_WORLD_BOUNDS.maxZ - INDIA_WORLD_BOUNDS.minZ;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    uvs.setXY(i, (px - INDIA_WORLD_BOUNDS.minX) / spanX, 1 - (pz - INDIA_WORLD_BOUNDS.minZ) / spanZ);
  }
  uvs.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, mat);
  // Guarantee exact top walking/driving surface sits mathematically at y = 0.000
  const maxY = geo.boundingBox ? geo.boundingBox.max.y : depth;
  mesh.position.y = -maxY;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCityWorld(textures: ProceduralTextureSet): CityWorld {
  const group = new THREE.Group();
  group.name = 'IndiaOpenWorldMap';

  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackCleanup = (fn: () => void) => disposables.push({ dispose: fn });

  const boxColliders: BoxCollider[] = [];
  const minimapRects: MinimapRect[] = [];
  const roadMats: THREE.MeshStandardMaterial[] = [];
  const puddleMats: THREE.MeshPhysicalMaterial[] = [];
  const windowEmissiveMats: THREE.MeshStandardMaterial[] = [];
  const streetLampBulbMats: THREE.MeshStandardMaterial[] = [];
  const streetLampGlowMats: THREE.SpriteMaterial[] = [];
  const streetPointLights: THREE.PointLight[] = [];
  const microDetailsGroup = new THREE.Group();
  microDetailsGroup.name = 'IndianStreetMicroDetails';
  group.add(microDetailsGroup);

  const registerBox = (x: number, z: number, w: number, h: number, d: number, color?: string, label?: string) => {
    boxColliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      bottomY: 0,
      topY: h,
    });
    if (color) minimapRects.push({ x, z, w, d, color, label });
  };

  // --- 0. Atmospheric Sky Dome & Soft Layered Clouds ---
  const skyDomeMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.skyDomeTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    })
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(680, 28, 18)), skyDomeMat);
  group.add(skyDome);

  const cloudsGroup = new THREE.Group();
  const cloudMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      fog: false,
    })
  );
  const cloudRand = seeded(7744);
  const cloudPuffGeo = trackGeo(new THREE.SphereGeometry(1, 10, 8));
  for (let i = 0; i < 22; i++) {
    const cg = new THREE.Group();
    const ang = (i / 22) * Math.PI * 2 + cloudRand() * 0.25;
    const dist = 160 + cloudRand() * 240;
    cg.position.set(Math.cos(ang) * dist, 118 + cloudRand() * 48, Math.sin(ang) * dist);
    const puffCount = 3 + Math.floor(cloudRand() * 3);
    for (let p = 0; p < puffCount; p++) {
      const m = new THREE.Mesh(cloudPuffGeo, cloudMat);
      m.position.set((p - puffCount / 2) * 14, (cloudRand() - 0.5) * 4, (cloudRand() - 0.5) * 8);
      m.scale.set(16 + cloudRand() * 12, 5 + cloudRand() * 3, 10 + cloudRand() * 8);
      cg.add(m);
    }
    cloudsGroup.add(cg);
  }
  group.add(cloudsGroup);

  // --- 1. Surrounding Arabian Sea / Bay of Bengal / Indian Ocean (with ripple normal map!) ---
  const oceanMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.waterColor,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0x1d759a,
      roughness: 0.14,
      metalness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    })
  );
  textures.waterColor.repeat.set(24, 24);
  const waterMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1400, 1400)), oceanMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -2.2;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // --- 2. Extruded India Landmass (exact top y = 0.000) + Coastal Beach Shelf + Shoreline Foam ---
  const biomeTex = makeIndiaBiomeTexture(8);
  trackCleanup(() => biomeTex.dispose());
  const landMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: biomeTex,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const indiaMesh = buildExtrudedLandmass(INDIA_OUTLINE, 2.5, landMat);
  trackCleanup(() => indiaMesh.geometry.dispose());
  group.add(indiaMesh);

  // Sandy coastal beach skirt sitting slightly below land & wrapping into ocean
  const sandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4be92,
      normalMap: textures.terrainNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.95,
      metalness: 0.0,
    })
  );
  const indiaBeach = buildExtrudedLandmass(INDIA_OUTLINE, 0.9, sandMat);
  indiaBeach.scale.set(1.036, 1.0, 1.036);
  indiaBeach.position.y = -2.35;
  trackCleanup(() => indiaBeach.geometry.dispose());
  group.add(indiaBeach);

  // Animated white shoreline foam hugging the Indian coast & Sri Lanka
  const foamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6f6fc,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const indiaFoam = buildExtrudedLandmass(INDIA_OUTLINE, 0.12, foamMat);
  indiaFoam.scale.set(1.058, 1.0, 1.058);
  indiaFoam.position.y = -2.14;
  trackCleanup(() => indiaFoam.geometry.dispose());
  group.add(indiaFoam);

  const sriLankaMesh = buildExtrudedLandmass(SRI_LANKA_OUTLINE, 2.5, landMat);
  trackCleanup(() => sriLankaMesh.geometry.dispose());
  group.add(sriLankaMesh);

  const slFoam = buildExtrudedLandmass(SRI_LANKA_OUTLINE, 0.12, foamMat);
  slFoam.scale.set(1.09, 1.0, 1.09);
  slFoam.position.y = -2.14;
  trackCleanup(() => slFoam.geometry.dispose());
  group.add(slFoam);

  // --- 3. Golden Quadrilateral Highway Network (PBR Albedo + Normal + Roughness) ---
  const hwyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadColor,
      normalMap: textures.roadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.roadRoughness,
      roughness: 0.88,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  roadMats.push(hwyMat);

  for (const hwy of INDIA_HIGHWAYS) {
    const dx = hwy.to[0] - hwy.from[0];
    const dz = hwy.to[1] - hwy.from[1];
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const seg = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(hwy.width, len)), hwyMat);
    seg.rotation.x = -Math.PI / 2;
    seg.rotation.z = -angle;
    seg.position.set((hwy.from[0] + hwy.to[0]) / 2, 0.04, (hwy.from[1] + hwy.to[1]) / 2);
    seg.receiveShadow = true;
    group.add(seg);
  }

  // Central paved plaza intersection patch (Nagpur Hub)
  const plazaPad = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(92, 92)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.sidewalkColor,
        roughness: 0.88,
        polygonOffset: true,
        polygonOffsetFactor: -0.5,
        polygonOffsetUnits: -1,
      })
    )
  );
  plazaPad.rotation.x = -Math.PI / 2;
  plazaPad.position.set(0, 0.018, 0);
  plazaPad.receiveShadow = true;
  group.add(plazaPad);

  const hubAsphalt = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(14, 14)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x35393f,
        normalMap: textures.roadNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    )
  );
  hubAsphalt.rotation.x = -Math.PI / 2;
  hubAsphalt.position.set(0, 0.048, 0);
  hubAsphalt.receiveShadow = true;
  roadMats.push(hubAsphalt.material as THREE.MeshStandardMaterial);
  group.add(hubAsphalt);

  // Shallow Reflective Rain Puddles on Nagpur Hub roads (low roughness, animated by weather!)
  const puddleCoords: [number, number, number, number, number][] = [
    [-2.5, 16, 4.2, 6.2, 0.15],
    [2.6, 26, 3.8, 5.4, -0.2],
    [-18, 2.4, 5.6, 3.6, 0.1],
    [18, -2.5, 5.0, 3.4, -0.15],
    [2.4, -18, 3.8, 5.5, 0.28],
    [-2.2, -32, 4.4, 5.8, -0.1],
  ];
  const puddleGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  for (const [px, pz, pw, pd, rot] of puddleCoords) {
    const pm = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x162432,
        alphaMap: textures.puddleAlpha,
        transparent: true,
        opacity: 0.16,
        roughness: 0.04,
        metalness: 0.55,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    puddleMats.push(pm);
    const mesh = new THREE.Mesh(puddleGeo, pm);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rot;
    mesh.position.set(px, 0.056, pz);
    mesh.scale.set(pw, pd, 1);
    group.add(mesh);
  }

  // --- 4. Iconic 3D Indian Landmarks placed geographically across the map ---
  const himalayas = createHimalayas();
  himalayas.group.position.set(-14, 0, -206);
  group.add(himalayas.group);
  trackCleanup(himalayas.dispose);

  const indiaGate = createIndiaGate();
  indiaGate.group.position.set(-10, 0, -110);
  group.add(indiaGate.group);
  trackCleanup(indiaGate.dispose);
  registerBox(-16.8, -110, 6.8, 16, 8.2, '#c99666', 'Delhi');
  registerBox(-3.2, -110, 6.8, 16, 8.2);

  const taj = createTajMahal();
  taj.group.position.set(34, 0, -88);
  group.add(taj.group);
  trackCleanup(taj.dispose);
  registerBox(34, -88, 15, 16, 15, '#f4efe6', 'Taj Mahal');

  const jaipur = createJaipurPalace();
  jaipur.group.position.set(-96, 0, -104);
  jaipur.group.rotation.y = Math.PI / 4;
  group.add(jaipur.group);
  trackCleanup(jaipur.dispose);
  registerBox(-96, -104, 18, 12, 12, '#d47d72', 'Jaipur');

  const gateway = createGatewayOfIndia();
  gateway.group.position.set(-85, 0, 18);
  gateway.group.rotation.y = Math.PI / 2;
  group.add(gateway.group);
  trackCleanup(gateway.dispose);
  registerBox(-85, 10.5, 9, 14, 7, '#c29e68', 'Mumbai');
  registerBox(-85, 25.5, 9, 14, 7);

  const howrah = createHowrahBridge();
  howrah.group.position.set(100, 0, -18);
  group.add(howrah.group);
  trackCleanup(howrah.dispose);
  minimapRects.push({ x: 100, z: -18, w: 54, d: 12, color: '#64748b', label: 'Howrah' });

  const temple = createSouthTemple();
  temple.group.position.set(-12, 0, 126);
  group.add(temple.group);
  trackCleanup(temple.dispose);
  registerBox(-12, 126, 14, 16, 10, '#d97706', 'Temple');

  // Kanyakumari Southern Ocean Tip Memorial Dome
  const kkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.65 }));
  const kkBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.5, 8.2, 2.2, 16)), kkMat);
  kkBase.position.set(-4, 1.1, 204);
  kkBase.castShadow = true;
  group.add(kkBase);
  const kkDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(5.0, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.52 }))
  );
  kkDome.position.set(-4, 2.2, 204);
  group.add(kkDome);
  registerBox(-4, 204, 14, 7, 14, '#b45309', 'Tip');

  // --- 5. Central Hub Modern Indian City (Nagpur / Central Plaza around 0,0) ---
  const cwMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.crosswalkColor,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  for (const [cx, cz, ry] of [
    [0, -9.2, 0],
    [0, 9.2, 0],
    [-9.2, 0, Math.PI / 2],
    [9.2, 0, Math.PI / 2],
  ] as [number, number, number][]) {
    const cw = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(12, 2.6)), cwMat);
    cw.rotation.x = -Math.PI / 2;
    cw.rotation.z = ry;
    cw.position.set(cx, 0.045, cz);
    group.add(cw);
  }

  const glassTowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.glassFacadeColor,
      emissive: 0xffffff,
      emissiveMap: textures.glassFacadeEmissive,
      emissiveIntensity: 0.05,
      roughness: 0.18,
      metalness: 0.65,
    })
  );
  windowEmissiveMats.push(glassTowerMat);

  const aptWarmMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.aptFacadeWarm,
      emissive: 0xffffff,
      emissiveMap: textures.aptFacadeEmissive,
      emissiveIntensity: 0.04,
      roughness: 0.84,
    })
  );
  windowEmissiveMats.push(aptWarmMat);

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.blockColor,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.86,
    })
  );
  const brickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.brickColor,
      normalMap: textures.brickNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.9,
    })
  );
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353e4a, roughness: 0.34, metalness: 0.85 }));
  const waterTankBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }));
  const waterTankBlack = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.55 }));
  const acUnitMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55, metalness: 0.25 }));
  const acVentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8 }));
  const railMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 }));

  const addSign = (tex: THREE.CanvasTexture, x: number, y: number, z: number, w: number, h: number, ry = 0) => {
    const m = trackMat(
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.14 })
    );
    windowEmissiveMats.push(m);
    const s = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), m);
    s.position.set(x, y, z);
    s.rotation.y = ry;
    group.add(s);
  };

  // Surya Plaza Glass Tower
  const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 28, 16)), glassTowerMat);
  tower.position.set(-28, 14, -26);
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);
  addSign(textures.signageMap.mall, -28, 5.2, -17.9, 10.5, 2.5, 0);
  registerBox(-28, -26, 18, 28, 16, '#475569', 'Plaza');

  // Mumbai Skyline Glass Towers near Gateway
  for (const [mx, mz, mh] of [
    [-64, -18, 30],
    [-46, -24, 24],
    [-66, 48, 22],
  ]) {
    const mt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12, mh, 12)), glassTowerMat);
    mt.position.set(mx, mh / 2, mz);
    mt.castShadow = true;
    group.add(mt);
    registerBox(mx, mz, 12, mh, 12, '#334155');
  }

  // Bengaluru IT Glass Park Towers
  for (const [bx, bz, bh] of [
    [16, 108, 26],
    [32, 118, 20],
  ]) {
    const bt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13, bh, 11)), glassTowerMat);
    bt.position.set(bx, bh / 2, bz);
    bt.castShadow = true;
    group.add(bt);
    registerBox(bx, bz, 13, bh, 11, '#0284c7');
  }

  // Indian Residential Apartment + rooftop blue Sintex tanks
  const apt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17, 14, 12)), aptWarmMat);
  apt.position.set(24, 7, -24);
  apt.castShadow = true;
  group.add(apt);
  for (const tx of [22.5, 25.5]) {
    const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 1.3, 12)), waterTankBlue);
    tank.position.set(tx, 14.65, -24);
    group.add(tank);
  }
  registerBox(24, -24, 17, 14, 12, '#b48a5e', 'Homes');

  // City Hospital with prominent 3D Red Cross emblem
  const hosp = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 11, 12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 }))
  );
  hosp.position.set(24, 5.5, 24);
  hosp.castShadow = true;
  group.add(hosp);
  const redCrossMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.25 }));
  const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 3.2, 0.35)), redCrossMat);
  crossV.position.set(24, 8.6, 17.85);
  group.add(crossV);
  const crossH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.95, 0.35)), redCrossMat);
  crossH.position.set(24, 8.6, 17.85);
  group.add(crossH);
  addSign(textures.signageMap.hospital, 24, 4.6, 17.9, 9.5, 2.0, Math.PI);
  registerBox(24, 24, 16, 11, 12, '#e2e8f0', 'Hospital');

  // Sector 4 Police Station (East side of central hub with flashing blue/red beacon strip)
  const policeBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14, 9, 11)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xdce7f5, roughness: 0.72 }))
  );
  policeBody.position.set(22, 4.5, -12);
  policeBody.castShadow = true;
  group.add(policeBody);
  const policeTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14.5, 0.9, 11.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.48 }))
  );
  policeTrim.position.set(22, 9.0, -12);
  group.add(policeTrim);
  const beaconRed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 0.45, 0.45)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 }))
  );
  beaconRed.position.set(19.5, 9.7, -12);
  group.add(beaconRed);
  const beaconBlue = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 0.45, 0.45)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.8 }))
  );
  beaconBlue.position.set(24.5, 9.7, -12);
  group.add(beaconBlue);
  addSign(textures.signageMap.police, 14.9, 4.8, -12, 8.8, 1.9, -Math.PI / 2);
  registerBox(22, -12, 14, 9, 11, '#1e40af', 'Police');

  // Fresh Mart Grocery Store (West avenue south of Bharat Fuel)
  const groceryBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12, 6.2, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.8 }))
  );
  groceryBody.position.set(-22, 3.1, 38);
  groceryBody.castShadow = true;
  group.add(groceryBody);
  const groceryRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12.6, 0.8, 10.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.52 }))
  );
  groceryRoof.position.set(-22, 6.4, 38);
  group.add(groceryRoof);
  const groceryAwning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 0.25, 9.6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.65 }))
  );
  groceryAwning.position.set(-14.9, 3.2, 38);
  groceryAwning.rotation.z = -0.22;
  group.add(groceryAwning);
  addSign(textures.signageMap.grocery, -15.9, 4.7, 38, 8.6, 1.8, Math.PI / 2);
  // Outdoor fruit / grocery display crates
  const crateColors = [0xea580c, 0x16a34a, 0xeab308];
  for (let i = 0; i < 3; i++) {
    const crate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.9, 1.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: crateColors[i], roughness: 0.78 }))
    );
    crate.position.set(-14.6, 0.45, 35.4 + i * 2.4);
    crate.castShadow = true;
    group.add(crate);
  }
  registerBox(-22, 38, 12, 6.2, 10, '#059669', 'Grocery');

  // Bharat Fuel Petrol Station
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(14, 0.8, 10)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f3d3e, roughness: 0.42 }))
  );
  canopy.position.set(-22, 4.9, 20);
  canopy.castShadow = true;
  group.add(canopy);
  addSign(textures.signageMap.fuel, -22, 5.2, 14.9, 9.2, 1.7, Math.PI);
  for (const px of [-27, -17]) {
    for (const pz of [16, 24]) {
      const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 4.8, 8)), concreteMat);
      col.position.set(px, 2.4, pz);
      group.add(col);
    }
  }
  minimapRects.push({ x: -22, z: 20, w: 14, d: 10, color: '#0f766e', label: 'Fuel' });

  // Chai Corner (with terracotta brick accents & striped awning!)
  const chai = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 4.8, 8)), brickMat);
  chai.position.set(-18, 2.4, -14);
  chai.castShadow = true;
  chai.receiveShadow = true;
  group.add(chai);
  const chaiAwning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.6, 0.18, 2.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 }))
  );
  chaiAwning.position.set(-18, 3.0, -9.2);
  chaiAwning.rotation.x = 0.24;
  microDetailsGroup.add(chaiAwning);
  addSign(textures.signageMap.chai, -18, 4.1, -9.9, 6.8, 1.4, 0);
  registerBox(-18, -14, 10, 4.8, 8, '#c2410c');

  // --- 5b. Indian City Micro-Details (LOD-managed microDetailsGroup) ---
  // Helper: mount outdoor AC unit + vent grille
  const addAcUnit = (x: number, y: number, z: number, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.62, 0.42)), acUnitMat));
    const vent = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 10)), acVentMat);
    vent.rotation.x = Math.PI / 2;
    vent.position.set(-0.18, 0, 0.22);
    g.add(vent);
    microDetailsGroup.add(g);
  };

  // Apartment balconies + railings + AC units
  for (let floor = 0; floor < 3; floor++) {
    const by = 4.2 + floor * 3.4;
    for (const bx of [19.2, 24.0, 28.8]) {
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.22, 1.35)), concreteMat);
      slab.position.set(bx, by, -17.35);
      slab.castShadow = true;
      microDetailsGroup.add(slab);
      const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.85, 0.12)), railMat);
      rail.position.set(bx, by + 0.52, -16.72);
      microDetailsGroup.add(rail);
    }
    addAcUnit(18.0, by + 1.2, -17.85, 0);
    addAcUnit(26.5, by + 1.2, -17.85, 0);
  }
  // Extra AC units on Hospital & Police Station
  for (const ax of [19.5, 28.5]) addAcUnit(ax, 3.6, 17.82, Math.PI);
  for (const az of [-15.2, -8.8]) addAcUnit(14.8, 3.4, az, -Math.PI / 2);

  // Rooftop Sintex water tanks & parapets on Hospital, Police Station & Fresh Mart
  const addRoofTank = (x: number, y: number, z: number, dark = false) => {
    const tank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 1.18, 12)),
      dark ? waterTankBlack : waterTankBlue
    );
    tank.position.set(x, y + 0.59, z);
    tank.castShadow = true;
    microDetailsGroup.add(tank);
  };
  addRoofTank(20.5, 11.0, 26.5, true);
  addRoofTank(22.2, 11.0, 26.5, false);
  addRoofTank(25.5, 9.45, -14.2, true);
  addRoofTank(-25.0, 6.8, 40.5, false);
  addRoofTank(-19.5, 4.8, -15.5, true);

  // Roadside black/yellow concrete dividers along N-S and E-W hub approaches
  const kerbMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.kerbColor, roughness: 0.82 }));
  for (const dz of [-48, -32, -20, 20, 32, 48]) {
    const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.55, 7.5)), kerbMat);
    div.position.set(0, 0.28, dz);
    div.castShadow = true;
    microDetailsGroup.add(div);
  }
  for (const dx of [-46, -28, 28, 46]) {
    const div = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.5, 0.55, 0.55)), kerbMat);
    div.position.set(dx, 0.28, 0);
    div.castShadow = true;
    microDetailsGroup.add(div);
  }

  // Street signs (speed limit / pedestrian crossing) at hub corners
  const signRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
  const signWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
  const signBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 }));
  for (const [sx, sz, isSpeed] of [
    [-9.2, 15.2, true],
    [9.2, -15.2, true],
    [-9.2, -15.2, false],
    [9.2, 15.2, false],
  ] as [number, number, boolean][]) {
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 6)), steelMat);
    pole.position.set(sx, 1.4, sz);
    microDetailsGroup.add(pole);
    const board = new THREE.Mesh(
      trackGeo(isSpeed ? new THREE.CylinderGeometry(0.38, 0.38, 0.06, 14) : new THREE.BoxGeometry(0.68, 0.68, 0.06)),
      isSpeed ? signRedMat : signBlueMat
    );
    if (isSpeed) board.rotation.x = Math.PI / 2;
    board.position.set(sx, 2.85, sz);
    microDetailsGroup.add(board);
    if (isSpeed) {
      const inner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 14)), signWhiteMat);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(sx, 2.85, sz);
      microDetailsGroup.add(inner);
    }
  }

  // Electricity poles + crossarms + sagging overhead power wires
  const wireMat = trackMat(new THREE.LineBasicMaterial({ color: 0x181c22, transparent: true, opacity: 0.65 }));
  const poleZs = [-36, -16, 16, 36, 56];
  for (const sideX of [-11.2, 11.2]) {
    for (let i = 0; i < poleZs.length; i++) {
      const pz = poleZs[i];
      const ep = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 7.6, 6)), concreteMat);
      ep.position.set(sideX, 3.8, pz);
      ep.castShadow = true;
      microDetailsGroup.add(ep);
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.1, 0.12)), steelMat);
      arm.position.set(sideX, 7.1, pz);
      microDetailsGroup.add(arm);

      if (i < poleZs.length - 1) {
        const nextZ = poleZs[i + 1];
        for (const ox of [-0.65, 0.65]) {
          const pts: THREE.Vector3[] = [];
          for (let s = 0; s <= 6; s++) {
            const t = s / 6;
            const z = THREE.MathUtils.lerp(pz, nextZ, t);
            const sag = Math.sin(t * Math.PI) * 0.72;
            pts.push(new THREE.Vector3(sideX + ox, 7.08 - sag, z));
          }
          const wg = trackGeo(new THREE.BufferGeometry().setFromPoints(pts));
          microDetailsGroup.add(new THREE.Line(wg, wireMat));
        }
      }
    }
  }

  // Parked Indian scooters/motorcycles near Chai Corner, Fresh Mart & Hospital
  const bikeBodyColors = [0x991b1b, 0x1e3a8a, 0x374151, 0x065f46];
  const bikeSpots: [number, number, number][] = [
    [-13.5, -10.5, 0.3],
    [-12.4, -10.6, 0.18],
    [-12.8, 34.0, Math.PI / 2],
    [-12.8, 36.2, Math.PI / 2 + 0.12],
    [16.2, 16.5, -0.4],
    [17.5, 16.8, -0.3],
  ];
  const tireDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9 }));
  bikeSpots.forEach(([bx, bz, ry], idx) => {
    const sc = new THREE.Group();
    sc.position.set(bx, 0, bz);
    sc.rotation.y = ry;
    const colMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bikeBodyColors[idx % bikeBodyColors.length], roughness: 0.35, metalness: 0.45 })
    );
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.56, 1.52)), colMat);
    frame.position.set(0, 0.56, 0);
    frame.castShadow = true;
    sc.add(frame);
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.65)), tireDark);
    seat.position.set(0, 0.88, -0.2);
    sc.add(seat);
    const stem = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.12)), steelMat);
    stem.position.set(0, 1.06, 0.52);
    sc.add(stem);
    for (const wz of [-0.52, 0.52]) {
      const w = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10)), tireDark);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.24, wz);
      sc.add(w);
    }
    microDetailsGroup.add(sc);
  });

  // Municipal twin trash bins (Swachh Bharat green/blue bins)
  const binGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.62 }));
  const binBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62 }));
  for (const [tx, tz] of [
    [-11.8, -8.5],
    [-13.0, 41.2],
    [13.4, 15.8],
    [13.4, -7.8],
  ]) {
    const b1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.19, 0.78, 8)), binGreen);
    b1.position.set(tx, 0.39, tz);
    b1.castShadow = true;
    microDetailsGroup.add(b1);
    const b2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.19, 0.78, 8)), binBlue);
    b2.position.set(tx + 0.52, 0.39, tz);
    b2.castShadow = true;
    microDetailsGroup.add(b2);
  }

  // --- 5c. Authentic Real-India Chowk, Market Thelas, Festival Lights & Regions ---
  // Central Indian Chowk Roundabout Fountain at (0, 0) (compact radius 1.55m keeps ±3.1m lanes completely clear!)
  const fountainRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.55, 1.65, 0.48, 20)),
    concreteMat
  );
  fountainRim.position.set(0, 0.24, 0);
  fountainRim.castShadow = true;
  fountainRim.receiveShadow = true;
  group.add(fountainRim);
  const fountainWater = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.32, 1.32, 0.08, 20)),
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0ea5e9,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
        roughness: 0.06,
        clearcoat: 1.0,
      })
    )
  );
  fountainWater.position.set(0, 0.48, 0);
  group.add(fountainWater);
  // Tricolor Ashoka-inspired central chowk pillar
  const pSaffron = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.75, 12)), trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })));
  pSaffron.position.set(0, 1.98, 0);
  group.add(pSaffron);
  const pWhite = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.3, 0.75, 12)), trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })));
  pWhite.position.set(0, 1.25, 0);
  group.add(pWhite);
  const pGreen = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.3, 0.36, 0.65, 12)), trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })));
  pGreen.position.set(0, 0.7, 0);
  group.add(pGreen);
  const fountainJet = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.42, 0.95, 10)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.78 }))
  );
  fountainJet.position.set(0, 2.75, 0);
  group.add(fountainJet);
  registerBox(0, 0, 2.2, 2.4, 2.2, '#0ea5e9', 'Chowk');

  // Overhead Green National Highway Direction Gantries (NH-44 & NH-48)
  const addHighwayGantry = (zPos: number, signTex: THREE.CanvasTexture, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(0, 0, zPos);
    for (const sx of [-7.4, 7.4]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 6.9, 8)), steelMat);
      post.position.set(sx, 3.45, 0);
      post.castShadow = true;
      g.add(post);
    }
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(15.2, 0.26, 0.26)), steelMat);
    beam.position.set(0, 6.5, 0);
    g.add(beam);
    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.14,
      })
    );
    windowEmissiveMats.push(boardMat);
    const board = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 1.85, 0.18)), boardMat);
    board.position.set(0, 6.65, 0);
    board.rotation.y = rotY;
    g.add(board);
    group.add(g);
  };
  addHighwayGantry(-24, textures.signageMap.nhNorth, 0);
  addHighwayGantry(24, textures.signageMap.nhSouth, Math.PI);

  // Market Thela Pushcarts with colorful umbrellas & fruit pyramids
  const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.9 }));
  const umbColors = [0xdc2626, 0xea580c, 0x0284c7, 0x16a34a];
  const thelaSpots: [number, number, number][] = [
    [-12.2, 30.8, Math.PI / 2],
    [-12.2, 43.2, Math.PI / 2],
    [-15.2, -7.8, 0],
    [13.8, 22.8, -Math.PI / 2],
  ];
  thelaSpots.forEach(([tx, tz, ry], idx) => {
    const cart = new THREE.Group();
    cart.position.set(tx, 0, tz);
    cart.rotation.y = ry;
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.22, 1.1)), woodMat);
    deck.position.set(0, 0.95, 0);
    deck.castShadow = true;
    cart.add(deck);
    for (const wx of [-0.72, 0.72]) {
      const wh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12)), woodMat);
      wh.rotation.x = Math.PI / 2;
      wh.position.set(wx, 0.32, 0.45);
      cart.add(wh);
      const wh2 = wh.clone();
      wh2.position.z = -0.45;
      cart.add(wh2);
    }
    const goods = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.55, 0.26, 0.85)),
      trackMat(new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xf97316 : 0x22c55e, roughness: 0.75 }))
    );
    goods.position.set(0, 1.18, 0);
    cart.add(goods);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6)), steelMat);
    pole.position.set(0, 1.9, 0);
    cart.add(pole);
    const umb = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.35, 0.48, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: umbColors[idx % umbColors.length], roughness: 0.72 }))
    );
    umb.position.set(0, 2.75, 0);
    umb.castShadow = true;
    cart.add(umb);
    microDetailsGroup.add(cart);
  });

  // Warm Marigold & Festival String Lights crisscrossing the central chowk
  const festBulbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9, roughness: 0.3 })
  );
  streetLampBulbMats.push(festBulbMat);
  const festSpans: [[number, number], [number, number]][] = [
    [[-11.2, -16], [11.2, -16]],
    [[-11.2, 16], [11.2, 16]],
    [[-11.2, -16], [11.2, 16]],
    [[11.2, -16], [-11.2, 16]],
  ];
  const festBulbGeo = trackGeo(new THREE.SphereGeometry(0.11, 6, 5));
  for (const [[ax, az], [bx, bz]] of festSpans) {
    for (let s = 1; s < 10; s++) {
      const t = s / 10;
      const x = THREE.MathUtils.lerp(ax, bx, t);
      const z = THREE.MathUtils.lerp(az, bz, t);
      const y = 6.95 - Math.sin(t * Math.PI) * 0.85;
      const bulb = new THREE.Mesh(festBulbGeo, festBulbMat);
      bulb.position.set(x, y, z);
      microDetailsGroup.add(bulb);
    }
  }

  // Painted Indian Speed Breakers across approach roads
  const sbMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.kerbColor, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  );
  for (const [sx, sz, ry] of [
    [0, -14.5, 0],
    [0, 14.5, 0],
    [-14.5, 0, Math.PI / 2],
    [14.5, 0, Math.PI / 2],
  ] as [number, number, number][]) {
    const sb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.12, 0.9)), sbMat);
    sb.position.set(sx, 0.06, sz);
    sb.rotation.y = ry;
    microDetailsGroup.add(sb);
  }

  // Dish TV Antennas on Indian rooftops
  const dishMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.3 }));
  for (const [dx, dy, dz] of [
    [26.8, 14.0, -21.5],
    [20.2, 14.0, -26.2],
    [-20.5, 6.8, 35.8],
    [18.8, 9.45, -14.2],
    [-15.2, 4.8, -12.0],
  ]) {
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6)), steelMat);
    mast.position.set(dx, dy + 0.45, dz);
    microDetailsGroup.add(mast);
    const dish = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.12, 0.22, 12)), dishMat);
    dish.position.set(dx, dy + 0.95, dz);
    dish.rotation.x = 0.72;
    dish.rotation.z = 0.4;
    microDetailsGroup.add(dish);
  }

  // Rolling Metal Shop Shutters on Chai Corner & Fresh Mart fronts
  const shutterMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.shutterColor, roughness: 0.65, metalness: 0.42 }));
  const sh1 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 2.5)), shutterMat);
  sh1.position.set(-20.4, 1.25, -9.94);
  microDetailsGroup.add(sh1);
  const sh2 = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 2.6)), shutterMat);
  sh2.position.set(-15.92, 1.3, 40.4);
  sh2.rotation.y = Math.PI / 2;
  microDetailsGroup.add(sh2);

  // Iconic Banyan Tree with circular stone Chabutra seating platform near Fresh Mart
  const chabutra = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.4, 0.58, 16)), concreteMat);
  chabutra.position.set(-19, 0.29, 52);
  chabutra.castShadow = true;
  chabutra.receiveShadow = true;
  group.add(chabutra);
  const banyanTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 1.05, 4.4, 8)), trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.94 })));
  banyanTrunk.position.set(-19, 2.4, 52);
  banyanTrunk.castShadow = true;
  group.add(banyanTrunk);
  const banyanCanopy = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(4.6, 1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.88, flatShading: true }))
  );
  banyanCanopy.position.set(-19, 5.4, 52);
  banyanCanopy.scale.set(1.25, 0.68, 1.25);
  banyanCanopy.castShadow = true;
  group.add(banyanCanopy);
  registerBox(-19, 52, 2.2, 4, 2.2, '#2f5a30', 'Banyan');

  // --- Regional Real-India Features ---
  // 1) Bright Yellow Mustard Fields (Sarson) near Delhi & Agra (North India)
  const mustardMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -1 }));
  for (const [fx, fz, fw, fd] of [
    [-40, -108, 22, 16],
    [16, -124, 20, 18],
    [54, -108, 18, 14],
  ]) {
    const field = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(fw, fd)), mustardMat);
    field.rotation.x = -Math.PI / 2;
    field.position.set(fx, 0.025, fz);
    field.receiveShadow = true;
    group.add(field);
  }

  // 2) Mumbai Marine Drive Sea-Wall Promenade & Concrete Tetrapods near Gateway of India
  const tetraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 }));
  const seaWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 1.2, 54)), concreteMat);
  seaWall.position.set(-92.5, 0.6, 18);
  seaWall.castShadow = true;
  group.add(seaWall);
  const tetraGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 0));
  for (let i = 0; i < 24; i++) {
    const tp = new THREE.Mesh(tetraGeo, tetraMat);
    tp.position.set(-95.8 - (i % 2) * 1.6, -1.2, -7 + i * 2.2);
    tp.rotation.set(i * 0.4, i * 0.7, 0.2);
    group.add(tp);
  }

  // 3) Tall South India / Kerala Coconut Palm Trees along Southern Coasts (z > 65)
  const palmTrunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6b533e, roughness: 0.92 }));
  const palmLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8, side: THREE.DoubleSide }));
  const palmSpots: [number, number][] = [
    [-30, 82], [-22, 108], [8, 92], [22, 128], [-24, 146], [10, 152],
    [-16, 174], [8, 178], [-2, 192], [-42, 68], [32, 74], [4, 138],
  ];
  for (const [px, pz] of palmSpots) {
    if (!isPointOnIndiaLand(px, pz)) continue;
    const palm = new THREE.Group();
    palm.position.set(px, 0, pz);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 7.6, 6)), palmTrunkMat);
    trunk.position.y = 3.8;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    palm.add(trunk);
    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.85, 3.8)), palmLeafMat);
      const ang = (f / 6) * Math.PI * 2;
      frond.position.set(Math.sin(ang) * 1.4 - 0.3, 7.35, Math.cos(ang) * 1.4);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = ang;
      frond.rotation.x = 1.18;
      palm.add(frond);
    }
    group.add(palm);
  }

  // Elevated Metro Viaduct Track running East-West across Central India!
  const viaduct = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(160, 1.1, 4.4)), concreteMat);
  viaduct.position.set(0, 10.5, -42);
  viaduct.castShadow = true;
  group.add(viaduct);
  for (let px = -70; px <= 70; px += 28) {
    const pillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.9, 10.5, 10)), concreteMat);
    pillar.position.set(px, 5.25, -42);
    pillar.castShadow = true;
    group.add(pillar);
    registerBox(px, -42, 1.8, 10.5, 1.8);
  }
  const metro = createMetroTrain();
  metro.group.rotation.y = Math.PI / 2;
  metro.group.position.set(-40, 11.1, -42);
  group.add(metro.group);
  trackCleanup(metro.dispose);

  // --- 6. Working 4-Way Traffic Lights at Central Hub (0,0) ---
  const makeTLMat = (hex: number) =>
    trackMat(new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.15, roughness: 0.3 }));
  const trafficLights: TrafficLightGroup = {
    nsRed: makeTLMat(0xef4444),
    nsAmber: makeTLMat(0xf59e0b),
    nsGreen: makeTLMat(0x22c55e),
    ewRed: makeTLMat(0xef4444),
    ewAmber: makeTLMat(0xf59e0b),
    ewGreen: makeTLMat(0x22c55e),
  };
  const buildSignalPole = (x: number, z: number, isNS: boolean, rotY: number) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    pg.rotation.y = rotY;
    pg.add(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8)), steelMat).translateY(2.7));
    pg.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.14, 0.14)), steelMat).translateX(1.2).translateY(5.2));
    pg.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 1.25, 0.38)), steelMat).translateX(2.2).translateY(4.9));
    const r = isNS ? trafficLights.nsRed : trafficLights.ewRed;
    const a = isNS ? trafficLights.nsAmber : trafficLights.ewAmber;
    const g = isNS ? trafficLights.nsGreen : trafficLights.ewGreen;
    for (const [by, mat] of [[5.28, r], [4.9, a], [4.52, g]] as [number, THREE.MeshStandardMaterial][]) {
      const b = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 6)), mat);
      b.position.set(2.2, by, 0.18);
      pg.add(b);
    }
    group.add(pg);
  };
  buildSignalPole(-7.8, -7.8, true, 0);
  buildSignalPole(7.8, 7.8, true, Math.PI);
  buildSignalPole(7.8, -7.8, false, -Math.PI / 2);
  buildSignalPole(-7.8, 7.8, false, Math.PI / 2);

  // Streetlamps lighting the central plaza & highways at night (+ additive bloom glow sprites!)
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffc870, emissiveIntensity: 0.15, roughness: 0.3 })
  );
  streetLampBulbMats.push(bulbMat);
  for (const z of [-62, -26, 26, 62]) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Group();
      lamp.position.set(side * 8.2, 0, z);
      lamp.add(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6)), steelMat).translateY(3.1));
      lamp.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.16, 0.3)), bulbMat).translateX(-side * 0.6).translateY(6.1));

      const gm = trackMat(
        new THREE.SpriteMaterial({
          map: textures.glowSprite,
          color: 0xffd080,
          transparent: true,
          opacity: 0.05,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const glow = new THREE.Sprite(gm);
      glow.position.set(-side * 0.6, 6.0, 0);
      glow.scale.set(3.2, 3.2, 1);
      lamp.add(glow);
      streetLampGlowMats.push(gm);

      group.add(lamp);
    }
  }
  for (const [lx, lz] of [[7, -26], [7, 26], [-26, 7], [26, -7]]) {
    const pl = new THREE.PointLight(0xffcf88, 0, 28, 1.7);
    pl.position.set(lx, 5.8, lz);
    group.add(pl);
    streetPointLights.push(pl);
  }

  // --- 7. Instanced Biome Trees across India (Pines North, Neem Central, Palms South) ---
  const rand = seeded(9911);
  const pineCoords: [number, number, number][] = [];
  const neemCoords: [number, number, number][] = [];

  for (let i = 0; i < 240; i++) {
    const x = -180 + rand() * 380;
    const z = -220 + rand() * 430;
    if (!isPointOnIndiaLand(x, z)) continue;
    // Keep clear of central highways & hub
    if (Math.abs(x) < 12 || Math.abs(z) < 12) continue;
    if (Math.hypot(x + 10, z + 102) < 26) continue; // Delhi
    if (Math.hypot(x - 34, z + 88) < 26) continue; // Agra
    if (Math.hypot(x + 85, z - 18) < 22) continue; // Mumbai
    if (Math.hypot(x - 100, z + 18) < 34) continue; // Kolkata

    const sc = 0.85 + rand() * 0.55;
    if (z < -130) pineCoords.push([x, z, sc]);
    else neemCoords.push([x, z, sc]);
  }

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4635, roughness: 0.94 }));
  const pineGeo = trackGeo(new THREE.ConeGeometry(2.1, 7.2, 6));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f5a41, roughness: 0.9, flatShading: true }));
  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, Math.max(1, pineCoords.length));
  const dummy = new THREE.Object3D();
  pineCoords.forEach(([x, z, sc], i) => {
    dummy.position.set(x, 3.4 * sc, z);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
  });
  pineInst.count = pineCoords.length;
  pineInst.instanceMatrix.needsUpdate = true;
  pineInst.computeBoundingSphere();
  group.add(pineInst);

  const neemTrunk = new THREE.InstancedMesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 3.6, 6)), trunkMat, Math.max(1, neemCoords.length));
  const neemCrown = new THREE.InstancedMesh(
    trackGeo(new THREE.DodecahedronGeometry(2.3, 1)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true })),
    Math.max(1, neemCoords.length)
  );
  const tint = new THREE.Color();
  const greens = [0x4c6e37, 0x5a7c3d, 0x456032, 0x678844, 0x3f6e40];
  neemCoords.forEach(([x, z, sc], i) => {
    dummy.position.set(x, 1.75 * sc, z);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.updateMatrix();
    neemTrunk.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 4.1 * sc, z);
    dummy.scale.set(sc * 1.15, sc * 0.82, sc * 1.1);
    dummy.updateMatrix();
    neemCrown.setMatrixAt(i, dummy.matrix);
    tint.setHex(greens[Math.floor(rand() * greens.length)]);
    neemCrown.setColorAt(i, tint);
  });
  neemTrunk.count = neemCoords.length;
  neemCrown.count = neemCoords.length;
  neemTrunk.instanceMatrix.needsUpdate = true;
  neemCrown.instanceMatrix.needsUpdate = true;
  if (neemCrown.instanceColor) neemCrown.instanceColor.needsUpdate = true;
  neemTrunk.computeBoundingSphere();
  neemCrown.computeBoundingSphere();
  group.add(neemTrunk);
  group.add(neemCrown);

  // Soft Ground Contact Shadows under all Pines & Neem trees (grounding even on Low preset!)
  const allTreeShadows = [...pineCoords, ...neemCoords];
  const treeShMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const treeShInst = new THREE.InstancedMesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 5.6)),
    treeShMat,
    Math.max(1, allTreeShadows.length)
  );
  allTreeShadows.forEach(([x, z, sc], i) => {
    dummy.position.set(x, 0.03, z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(sc, sc, 1);
    dummy.updateMatrix();
    treeShInst.setMatrixAt(i, dummy.matrix);
  });
  treeShInst.count = allTreeShadows.length;
  treeShInst.instanceMatrix.needsUpdate = true;
  treeShInst.computeBoundingSphere();
  group.add(treeShInst);

  // --- 8. Active Mission Checkpoint Ring ---
  const checkpointRing = new THREE.Group();
  const ringMesh = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.2, 0.22, 10, 32)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 }))
  );
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.35;
  checkpointRing.add(ringMesh);
  const beacon = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.8, 2.8, 12, 20, 1, true)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  beacon.position.y = 6;
  checkpointRing.add(beacon);
  group.add(checkpointRing);

  const landmarks: CityLandmark[] = [
    { id: 'delhi', name: 'India Gate · New Delhi', x: -10, z: -96, radius: 9, promptText: 'Visit India Gate', description: 'Salute the Amar Jawan Jyoti flame at the heart of New Delhi.' },
    { id: 'agra', name: 'Taj Mahal · Agra', x: 34, z: -60, radius: 9, promptText: 'Admire the Taj Mahal', description: 'White marble dome and reflecting pool glowing under the Indian sky.' },
    { id: 'mumbai', name: 'Gateway of India · Mumbai', x: -72, z: 18, radius: 9, promptText: 'Explore Gateway of India', description: 'Fresh sea breeze from the Arabian Sea along Mumbai harbour.' },
    { id: 'kolkata', name: 'Howrah Bridge · Kolkata', x: 76, z: -18, radius: 9, promptText: 'Inspect Howrah Bridge', description: 'Riveted steel cantilever landmark spanning the eastern river.' },
    { id: 'kanyakumari', name: 'Kanyakumari Tip', x: -4, z: 186, radius: 9, promptText: 'Reach Kanyakumari Tip', description: 'You made it all the way across India to the southern ocean!' },
    { id: 'fuel', name: 'Bharat Fuel Station', x: -16, z: 20, radius: 6, promptText: 'Refuel at Bharat Fuel', description: 'Tank topped up for your cross-India highway drive.' },
    { id: 'hospital', name: 'City Hospital', x: 24, z: 15, radius: 6, promptText: 'Emergency heal at Hospital', description: '24×7 Emergency Care — Health restored to 100%!' },
    { id: 'grocery', name: 'Fresh Mart Grocery', x: -14, z: 38, radius: 6, promptText: 'Open Fresh Mart Grocery', description: 'Stock up on chai, energy drinks, and first-aid packs!' },
    { id: 'police', name: 'Sector 4 Police Station', x: 14, z: -12, radius: 6, promptText: 'Report to Police Station', description: 'Wanted stars cleared! Sector 4 roads are under patrol.' },
    { id: 'chai', name: 'Chai Corner', x: -16, z: -8, radius: 5, promptText: 'Grab cutting chai', description: 'Hot masala chai! Health and stamina topped up.' },
  ];

  return {
    group,
    boxColliders,
    minimapRects,
    landmarks,
    playableHalfSize: 235,
    roadMats,
    puddleMats,
    windowEmissiveMats,
    streetLampBulbMats,
    streetLampGlowMats,
    streetPointLights,
    waterMesh,
    waterTexture: textures.waterColor,
    waterNormalTexture: textures.waterNormal,
    foamMat,
    skyDomeMat,
    cloudsGroup,
    microDetailsGroup,
    trafficLights,
    metroTrain: metro.group,
    fountainJet,
    checkpointRing,
    getFloorHeightAt: () => 0,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
