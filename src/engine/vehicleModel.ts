import * as THREE from 'three';

export type VehicleKind = 'sedan' | 'hatchback' | 'auto' | 'taxi' | 'bus';

export interface VehicleRig {
  root: THREE.Group;
  kind: VehicleKind;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  headlightMats: THREE.MeshStandardMaterial[];
  taillightMats: THREE.MeshStandardMaterial[];
  headlightGlows: THREE.SpriteMaterial[];
  taillightGlows: THREE.SpriteMaterial[];
  policeRedMat?: THREE.MeshStandardMaterial;
  policeBlueMat?: THREE.MeshStandardMaterial;
  policeRedGlow?: THREE.SpriteMaterial;
  policeBlueGlow?: THREE.SpriteMaterial;
  length: number;
  width: number;
  dispose: () => void;
}

/**
 * Builds composite multi-part Indian city vehicles pivoted bottom-center (y = 0).
 * Forward direction is +Z.
 */
export function createVehicleRig(
  kind: VehicleKind,
  bodyHex: number,
  isPolice = false,
  contactShadowTex?: THREE.Texture,
  glowSpriteTex?: THREE.Texture
): VehicleRig {
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const root = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const headlightMats: THREE.MeshStandardMaterial[] = [];
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const headlightGlows: THREE.SpriteMaterial[] = [];
  const taillightGlows: THREE.SpriteMaterial[] = [];

  const addGlow = (
    colorHex: number,
    x: number,
    y: number,
    z: number,
    scale: number,
    opacity: number,
    bucket?: THREE.SpriteMaterial[]
  ): THREE.SpriteMaterial | undefined => {
    if (!glowSpriteTex) return undefined;
    const sm = trackMat(
      new THREE.SpriteMaterial({
        map: glowSpriteTex,
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    root.add(sp);
    if (bucket) bucket.push(sm);
    return sm;
  };

  const addGroundShadow = (w: number, l: number) => {
    if (!contactShadowTex) return;
    const sm = trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    const sh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, l)), sm);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.032;
    root.add(sh);
  };

  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: bodyHex,
      roughness: 0.24,
      metalness: 0.34,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
    })
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.72, metalness: 0.1 })
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1d2d3d,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.9, metalness: 0.0 })
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.28, metalness: 0.88 })
  );
  const hlMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfff0b8,
      emissiveIntensity: 0.25,
      roughness: 0.18,
      metalness: 0.1,
    })
  );
  headlightMats.push(hlMat);

  const tlMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.1,
    })
  );
  taillightMats.push(tlMat);

  const addShadow = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const makeWheel = (radius: number, width: number, x: number, y: number, z: number, isFront: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    root.add(pivot);

    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);

    const tire = addShadow(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(radius, radius, width, 16)), tireMat)
    );
    tire.rotation.z = Math.PI / 2;
    spinGroup.add(tire);

    const rim = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 10)),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(rim);

    // Subtle spoke bar so spinning motion reads clearly
    const spoke = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(width + 0.03, radius * 0.95, 0.055)),
      darkTrimMat
    );
    spinGroup.add(spoke);

    wheels.push(spinGroup);
    if (isFront) frontWheelPivots.push(pivot);
  };

  if (kind === 'auto') {
    // Iconic Indian green & yellow 3-wheeler auto-rickshaw
    const greenMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.34,
        metalness: 0.35,
        clearcoat: 0.6,
      })
    );
    const yellowMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        roughness: 0.38,
        metalness: 0.12,
        clearcoat: 0.45,
      })
    );
    const canopyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.88, metalness: 0.0 })
    );

    const chassis = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.24, 2.55)), darkTrimMat));
    chassis.position.set(0, 0.34, 0);
    root.add(chassis);

    // Lower green body shell
    const lowerRear = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 0.58, 1.55)), greenMat));
    lowerRear.position.set(0, 0.72, -0.45);
    root.add(lowerRear);

    // Front yellow nose fairing
    const nose = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.68, 0.95)), yellowMat));
    nose.position.set(0, 0.72, 0.72);
    root.add(nose);

    // Windshield frame & glass
    const windshield = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.52, 0.08)), glassMat));
    windshield.position.set(0, 1.28, 0.96);
    windshield.rotation.x = -0.18;
    root.add(windshield);

    // Roof canopy posts + canvas roof
    for (const sx of [-0.62, 0.62]) {
      for (const sz of [-1.15, 0.2, 0.92]) {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6)), darkTrimMat);
        post.position.set(sx, 1.32, sz);
        root.add(post);
      }
    }
    const roof = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.16, 2.38)), canopyMat));
    roof.position.set(0, 1.68, -0.05);
    root.add(roof);

    // Headlight & taillights + subtle additive glow halos
    const hl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12)), hlMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.72, 1.2);
    root.add(hl);
    addGlow(0xfff0b8, 0, 0.72, 1.32, 0.85, 0.08, headlightGlows);

    for (const sx of [-0.48, 0.48]) {
      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.06)), tlMat);
      tl.position.set(sx, 0.68, -1.24);
      root.add(tl);
      addGlow(0xef4444, sx, 0.68, -1.34, 0.55, 0.08, taillightGlows);
    }

    // 3 small wheels (1 front centered, 2 rear)
    makeWheel(0.24, 0.16, 0, 0.24, 1.0, true);
    makeWheel(0.24, 0.16, -0.66, 0.24, -0.78, false);
    makeWheel(0.24, 0.16, 0.66, 0.24, -0.78, false);

    addGroundShadow(2.15, 3.35);

    return {
      root,
      kind,
      wheels,
      frontWheelPivots,
      headlightMats,
      taillightMats,
      headlightGlows,
      taillightGlows,
      length: 2.65,
      width: 1.44,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // Iconic Indian Red BEST-style City Bus
  if (kind === 'bus') {
    const busLen = 7.8;
    const busW = 2.32;
    const busRed = trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.3, metalness: 0.25, clearcoat: 0.72 })
    );
    const busStripe = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));
    const destMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.55, roughness: 0.4 })
    );

    const chassis = addShadow(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(busW, 2.32, busLen)), busRed));
    chassis.position.set(0, 1.56, 0);
    root.add(chassis);

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(busW + 0.04, 0.22, busLen + 0.02)), busStripe);
    stripe.position.set(0, 1.15, 0);
    root.add(stripe);

    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(busW - 0.14, 0.14, busLen - 0.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }))
    );
    roof.position.set(0, 2.78, 0);
    root.add(roof);

    // Panoramic side window strip & front/rear windshields
    const sideGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(busW + 0.04, 0.78, busLen - 0.9)), glassMat);
    sideGlass.position.set(0, 1.98, 0);
    root.add(sideGlass);
    const frontGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(busW - 0.18, 0.9, 0.08)), glassMat);
    frontGlass.position.set(0, 1.96, busLen / 2 + 0.02);
    root.add(frontGlass);

    // Illuminated Route Destination Board
    const destBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.22, 0.08)), destMat);
    destBoard.position.set(0, 2.52, busLen / 2 + 0.03);
    root.add(destBoard);

    for (const sx of [-0.82, 0.82]) {
      const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.18, 0.08)), hlMat);
      hl.position.set(sx, 0.72, busLen / 2 + 0.02);
      root.add(hl);
      addGlow(0xfff0b8, sx, 0.72, busLen / 2 + 0.2, 1.35, 0.14, headlightGlows);

      const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.08)), tlMat);
      tl.position.set(sx, 0.82, -busLen / 2 - 0.02);
      root.add(tl);
      addGlow(0xef4444, sx, 0.82, -busLen / 2 - 0.18, 0.95, 0.14, taillightGlows);
    }

    makeWheel(0.46, 0.28, -busW / 2 + 0.08, 0.46, 2.55, true);
    makeWheel(0.46, 0.28, busW / 2 - 0.08, 0.46, 2.55, true);
    makeWheel(0.46, 0.28, -busW / 2 + 0.08, 0.46, -2.45, false);
    makeWheel(0.46, 0.28, busW / 2 - 0.08, 0.46, -2.45, false);
    addGroundShadow(busW + 1.0, busLen + 1.2);

    return {
      root,
      kind,
      wheels,
      frontWheelPivots,
      headlightMats,
      taillightMats,
      headlightGlows,
      taillightGlows,
      length: busLen,
      width: busW,
      dispose: () => disposables.forEach((d) => d.dispose()),
    };
  }

  // Sedan, Hatchback, or Mumbai Kaali-Peeli Taxi
  const isHatch = kind === 'hatchback';
  const isTaxi = kind === 'taxi';
  const length = isHatch ? 3.85 : 4.35;
  const width = 1.82;

  // Lower body sill
  const body = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.56, length)), bodyMat)
  );
  body.position.set(0, 0.60, 0);
  root.add(body);

  // Subtle rounded hood slope
  const hood = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width - 0.12, 0.12, 1.25)), bodyMat)
  );
  hood.position.set(0, 0.89, length * 0.27);
  hood.rotation.x = 0.08;
  root.add(hood);

  // Cabin greenhouse
  const cabinLen = isHatch ? 2.25 : 2.1;
  const cabinZ = isHatch ? -0.35 : -0.18;
  const cabin = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width - 0.22, 0.52, cabinLen)), glassMat)
  );
  cabin.position.set(0, 1.12, cabinZ);
  root.add(cabin);

  // Painted roof cap over glass cabin (yellow roof & sign for Kaali-Peeli taxi!)
  const taxiYellowMat = isTaxi
    ? trackMat(new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.15, clearcoat: 0.78 }))
    : bodyMat;
  const roof = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width - 0.28, 0.09, cabinLen - 0.28)), taxiYellowMat)
  );
  roof.position.set(0, 1.41, cabinZ - 0.04);
  root.add(roof);
  if (isTaxi) {
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.85, roughness: 0.3 })
    );
    const taxiSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.18, 0.22)), signMat);
    taxiSign.position.set(0, 1.54, cabinZ);
    root.add(taxiSign);
  }

  // Front & rear bumpers
  const frontBumper = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.04, 0.24, 0.24)), darkTrimMat)
  );
  frontBumper.position.set(0, 0.38, length / 2 - 0.04);
  root.add(frontBumper);

  const rearBumper = addShadow(
    new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.04, 0.24, 0.24)), darkTrimMat)
  );
  rearBumper.position.set(0, 0.38, -length / 2 + 0.04);
  root.add(rearBumper);

  // Grille & Indian-style white license plates
  const grille = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.84, 0.22, 0.08)),
    darkTrimMat
  );
  grille.position.set(0, 0.56, length / 2 + 0.01);
  root.add(grille);

  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0.05 })
  );
  for (const pz of [length / 2 + 0.09, -length / 2 - 0.09]) {
    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.11, 0.03)), plateMat);
    plate.position.set(0, 0.39, pz);
    root.add(plate);
  }

  // Side mirrors
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.14)), bodyMat);
    mirror.position.set(sx * (width / 2 + 0.02), 0.96, 0.62);
    root.add(mirror);
  }

  // Headlights & Taillights (+ selective additive bloom glow sprites)
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.16, 0.08)), hlMat);
    hl.position.set(sx, 0.68, length / 2 + 0.01);
    root.add(hl);
    addGlow(0xfff0b8, sx, 0.68, length / 2 + 0.18, 1.15, 0.1, headlightGlows);

    const tl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.16, 0.08)), tlMat);
    tl.position.set(sx, 0.70, -length / 2 - 0.01);
    root.add(tl);
    addGlow(0xef4444, sx, 0.70, -length / 2 - 0.16, 0.8, 0.1, taillightGlows);
  }

  // 4 wheels
  const wheelZFront = isHatch ? 1.22 : 1.38;
  const wheelZRear = isHatch ? -1.22 : -1.38;
  const wheelX = width / 2 - 0.06;
  makeWheel(0.34, 0.24, -wheelX, 0.34, wheelZFront, true);
  makeWheel(0.34, 0.24, wheelX, 0.34, wheelZFront, true);
  makeWheel(0.34, 0.24, -wheelX, 0.34, wheelZRear, false);
  makeWheel(0.34, 0.24, wheelX, 0.34, wheelZRear, false);

  addGroundShadow(width + 0.9, length + 0.95);

  // Optional Police Rooftop Siren Lightbar, navy stripe & bloom halos
  let policeRedMat: THREE.MeshStandardMaterial | undefined;
  let policeBlueMat: THREE.MeshStandardMaterial | undefined;
  let policeRedGlow: THREE.SpriteMaterial | undefined;
  let policeBlueGlow: THREE.SpriteMaterial | undefined;
  if (isPolice) {
    const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35 }));
    const sideStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width + 0.04, 0.16, length * 0.72)), stripeMat);
    sideStripe.position.set(0, 0.62, 0);
    root.add(sideStripe);

    const barBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.08, 0.32)), darkTrimMat);
    barBase.position.set(0, 1.49, cabinZ);
    root.add(barBase);

    policeRedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.2 })
    );
    policeBlueMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.2 })
    );
    const redLens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.26)), policeRedMat);
    redLens.position.set(-0.28, 1.56, cabinZ);
    root.add(redLens);

    const blueLens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.26)), policeBlueMat);
    blueLens.position.set(0.28, 1.56, cabinZ);
    root.add(blueLens);

    policeRedGlow = addGlow(0xff3b30, -0.28, 1.62, cabinZ, 2.0, 0.75);
    policeBlueGlow = addGlow(0x3b82f6, 0.28, 1.62, cabinZ, 2.0, 0.12);
  }

  return {
    root,
    kind,
    wheels,
    frontWheelPivots,
    headlightMats,
    taillightMats,
    headlightGlows,
    taillightGlows,
    policeRedMat,
    policeBlueMat,
    policeRedGlow,
    policeBlueGlow,
    length,
    width,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
