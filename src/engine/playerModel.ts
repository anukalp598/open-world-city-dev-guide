import * as THREE from 'three';

export interface CharacterPalette {
  skinHex: number;
  hairHex: number;
  topHex: number;
  innerHex?: number;
  bottomHex: number;
  shoeHex?: number;
  hasJacket?: boolean;
  hasBackpack?: boolean;
  hasSunglasses?: boolean;
  hasBeard?: boolean;
  isLongKurta?: boolean;
  scale?: number;
}

export interface PlayerRig {
  root: THREE.Group;
  model: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  contactShadowMesh?: THREE.Mesh;
  height: number;
  radius: number;
  dispose: () => void;
}

export const DEFAULT_PLAYER_PALETTE: CharacterPalette = {
  skinHex: 0xb9825c,
  hairHex: 0x1a1614,
  topHex: 0xc26d22,
  innerHex: 0xebe6dc,
  bottomHex: 0x243242,
  shoeHex: 0x1d232b,
  hasJacket: true,
  hasBackpack: true,
  hasSunglasses: true,
  hasBeard: true,
  scale: 1.0,
};

/**
 * Builds a rounded, anatomically proportioned articulated human character pivoted bottom-center (y = 0).
 * Forward direction is +Z. Used for both the Player and diverse pedestrian NPCs.
 */
export function createCharacterRig(
  palette: CharacterPalette,
  contactShadowTexture?: THREE.Texture
): PlayerRig {
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.skinHex, roughness: 0.62, metalness: 0.0 })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.hairHex, roughness: 0.84, metalness: 0.04 })
  );
  const topMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.topHex, roughness: 0.82, metalness: 0.0 })
  );
  const innerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.innerHex ?? 0xebe6dc, roughness: 0.88, metalness: 0.0 })
  );
  const bottomMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.bottomHex, roughness: 0.86, metalness: 0.0 })
  );
  const beltMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.48, metalness: 0.08 })
  );
  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.28, metalness: 0.9 })
  );
  const bagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2e343c, roughness: 0.78, metalness: 0.05 })
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.shoeHex ?? 0x22262e, roughness: 0.58, metalness: 0.06 })
  );
  const soleMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.86, metalness: 0.0 })
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.25, metalness: 0.0 })
  );
  const eyeDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.15, metalness: 0.1 })
  );
  const glassesMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x111820,
      roughness: 0.1,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );

  const root = new THREE.Group();
  const model = new THREE.Group();
  const sc = palette.scale ?? 1.0;
  model.scale.set(sc, sc, sc);
  root.add(model);

  const sh = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  let contactShadowMesh: THREE.Mesh | undefined;
  if (contactShadowTexture) {
    const contactShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.54,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    contactShadowMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.12, 1.12)),
      contactShadowMat
    );
    contactShadowMesh.rotation.x = -Math.PI / 2;
    contactShadowMesh.position.y = 0.02;
  }

  // Hips / pelvis (y = 0.90)
  const hips = new THREE.Group();
  hips.position.set(0, 0.90, 0);
  model.add(hips);

  const pelvis = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 14, 12)), bottomMat));
  pelvis.scale.set(1.12, 0.65, 0.78);
  pelvis.position.y = 0.02;
  hips.add(pelvis);

  const belt = sh(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.172, 0.175, 0.048, 16)), beltMat));
  belt.scale.set(1.06, 1.0, 0.74);
  belt.position.y = 0.07;
  hips.add(belt);

  const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.05, 0.025)), metalMat);
  buckle.position.set(0, 0.07, 0.128);
  hips.add(buckle);

  // Torso (anatomical tapered upper body)
  const torso = new THREE.Group();
  torso.position.set(0, 0.09, 0);
  hips.add(torso);

  const torsoCore = sh(
    new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.44, 16)),
      palette.hasJacket ? innerMat : topMat
    )
  );
  torsoCore.scale.set(1.08, 1.0, 0.72);
  torsoCore.position.y = 0.22;
  torso.add(torsoCore);

  // Rounded chest / shoulder bridge
  const chest = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.20, 14, 12)), palette.hasJacket ? topMat : topMat));
  chest.scale.set(1.14, 0.62, 0.74);
  chest.position.set(0, 0.36, -0.01);
  torso.add(chest);

  if (palette.hasJacket) {
    // Open jacket left/right sculpted panels
    const panelGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.088, 0.44, 12));
    for (const sx of [-0.11, 0.11]) {
      const p = sh(new THREE.Mesh(panelGeo, topMat));
      p.scale.set(1.0, 1.0, 1.15);
      p.position.set(sx, 0.22, -0.006);
      torso.add(p);
    }
    const backJacket = sh(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.156, 0.44, 14, 1, false, Math.PI * 0.55, Math.PI * 0.9)), topMat));
    backJacket.scale.set(1.12, 1.0, 0.78);
    backJacket.position.set(0, 0.22, 0);
    torso.add(backJacket);
  } else if (palette.isLongKurta) {
    // Lower flowing kurta tunic skirt over trousers
    const kurtaTail = sh(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.32, 16)), topMat));
    kurtaTail.scale.set(1.08, 1.0, 0.76);
    kurtaTail.position.set(0, -0.1, 0);
    torso.add(kurtaTail);
  }

  // Collar ring
  const collar = sh(new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.082, 0.022, 8, 16)), topMat));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.455, -0.004);
  torso.add(collar);

  // Commuter backpack (player + some NPCs)
  if (palette.hasBackpack) {
    const pack = sh(new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.11, 0.20, 6, 12)), bagMat));
    pack.scale.set(1.18, 1.0, 0.62);
    pack.position.set(0, 0.25, -0.16);
    torso.add(pack);

    const pocket = sh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.20, 0.13, 0.045)), bagMat));
    pocket.position.set(0, 0.16, -0.22);
    torso.add(pocket);

    const zipTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.015, 0.05)), metalMat);
    zipTrim.position.set(0, 0.215, -0.222);
    torso.add(zipTrim);

    for (const sx of [-0.11, 0.11]) {
      const strap = sh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.38, 0.24)), bagMat));
      strap.position.set(sx, 0.24, -0.01);
      torso.add(strap);
    }
  }

  // Head (sculpted rounded cranium + facial features)
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0);
  torso.add(head);

  const neck = sh(new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.062, 0.095, 12)), skinMat));
  neck.position.y = 0.045;
  head.add(neck);

  const skull = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 18, 16)), skinMat));
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.set(0, 0.195, 0);
  head.add(skull);

  // Subtle jaw rounding
  const jaw = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.088, 14, 12)), skinMat));
  jaw.scale.set(0.94, 0.92, 0.98);
  jaw.position.set(0, 0.142, 0.02);
  head.add(jaw);

  // Hair cap (rounded dome + back hair)
  const hairCap = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.121, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)), hairMat));
  hairCap.scale.set(0.96, 1.02, 1.03);
  hairCap.position.set(0, 0.215, -0.012);
  head.add(hairCap);

  const hairBack = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.105, 12, 10)), hairMat));
  hairBack.scale.set(0.95, 0.95, 0.65);
  hairBack.position.set(0, 0.185, -0.065);
  head.add(hairBack);

  const hairFront = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 8)), hairMat));
  hairFront.scale.set(1.38, 0.52, 0.85);
  hairFront.position.set(0, 0.285, 0.065);
  hairFront.rotation.x = -0.22;
  head.add(hairFront);

  // Ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.028, 8, 8));
  for (const ex of [-0.105, 0.105]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.52, 1.15, 0.78);
    ear.position.set(ex, 0.185, 0);
    head.add(ear);
  }

  // Nose
  const nose = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 8, 8)), skinMat);
  nose.scale.set(0.75, 1.2, 1.15);
  nose.position.set(0, 0.172, 0.114);
  head.add(nose);

  // Eyes & Eyebrows (or sunglasses)
  if (palette.hasSunglasses) {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.168, 0.044, 0.024)), glassesMat);
    frame.position.set(0, 0.202, 0.104);
    head.add(frame);
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.012, 0.022)), metalMat);
    bridge.position.set(0, 0.214, 0.112);
    head.add(bridge);
  } else {
    for (const ex of [-0.036, 0.036]) {
      const ew = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.015, 8, 8)), eyeWhiteMat);
      ew.position.set(ex, 0.205, 0.101);
      head.add(ew);
      const pupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.008, 8, 8)), eyeDarkMat);
      pupil.position.set(ex, 0.205, 0.112);
      head.add(pupil);
      const brow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.008, 0.01)), hairMat);
      brow.position.set(ex, 0.228, 0.104);
      head.add(brow);
    }
  }

  // Subtle trimmed beard/stubble
  if (palette.hasBeard) {
    const beard = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.09, 12, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44)),
      hairMat
    );
    beard.scale.set(0.95, 0.96, 1.0);
    beard.position.set(0, 0.15, 0.024);
    head.add(beard);
  }

  // Rounded Articulated Arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.225, 0.39, 0);
    torso.add(shoulder);

    const shoulderBall = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.062, 12, 10)), topMat));
    shoulder.add(shoulderBall);

    const upperArm = sh(new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.19, 6, 10)), topMat));
    upperArm.position.y = -0.125;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.255, 0);
    shoulder.add(elbow);

    const forearmSleeve = sh(
      new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.039, 0.12, 10)), topMat)
    );
    forearmSleeve.position.y = -0.06;
    elbow.add(forearmSleeve);

    const forearmSkin = sh(
      new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.035, 0.12, 6, 10)), skinMat)
    );
    forearmSkin.position.y = -0.175;
    elbow.add(forearmSkin);

    // Subtle wristwatch on left arm
    if (side === -1 && palette.hasSunglasses) {
      const watch = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.036, 0.008, 6, 12)), metalMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.y = -0.22;
      elbow.add(watch);
    }

    const hand = sh(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.038, 10, 8)), skinMat));
    hand.scale.set(0.75, 1.18, 0.92);
    hand.position.y = -0.275;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Rounded Articulated Legs (bottom of sole flush at y = 0)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, 0.0, 0);
    hips.add(hip);

    const thigh = sh(new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.07, 0.29, 6, 12)), bottomMat));
    thigh.position.y = -0.21;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = sh(new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.30, 6, 12)), bottomMat));
    shin.position.y = -0.195;
    knee.add(shin);

    // Rounded sneaker
    const upper = sh(new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.13, 6, 10)), shoeMat));
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.0, 1.0, 0.68);
    upper.position.set(0, -0.42, 0.045);
    knee.add(upper);

    const sole = sh(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.118, 0.028, 0.24)), soleMat));
    sole.position.set(0, -0.466, 0.042);
    knee.add(sole);

    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    model,
    hips,
    torso,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    contactShadowMesh,
    height: 1.78 * sc,
    radius: 0.34 * sc,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/** Backwards-compatible convenience helper for the main player character. */
export function createPlayerRig(contactShadowTexture: THREE.Texture): PlayerRig {
  return createCharacterRig(DEFAULT_PLAYER_PALETTE, contactShadowTexture);
}

export interface AnimationInput {
  horizontalSpeed: number;
  maxWalkSpeed: number;
  maxRunSpeed: number;
  isGrounded: boolean;
  verticalVelocity: number;
  landingImpulse: number;
  dt: number;
}

export function updatePlayerAnimation(
  rig: PlayerRig,
  input: AnimationInput,
  phaseRef: { gaitPhase: number; idlePhase: number }
): 'Idle' | 'Walking' | 'Running' | 'Jumping' | 'Falling' {
  const { horizontalSpeed, maxWalkSpeed, maxRunSpeed, isGrounded, verticalVelocity, landingImpulse, dt } =
    input;

  const smooth = 1 - Math.exp(-12 * dt);
  phaseRef.idlePhase += dt * 2.1;

  if (!isGrounded) {
    const state = verticalVelocity > 0.2 ? 'Jumping' : 'Falling';
    const jumpFactor = THREE.MathUtils.clamp(verticalVelocity / 6.5, -1, 1);

    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -0.45 - jumpFactor * 0.15, smooth);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.72, smooth);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, 0.28 - jumpFactor * 0.1, smooth);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.42, smooth);

    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.55, smooth);
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, -0.22, smooth);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.65, smooth);

    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.35, smooth);
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, 0.22, smooth);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.55, smooth);

    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.14, smooth);
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.90, smooth);
    return state;
  }

  if (horizontalSpeed > 0.22) {
    const runBlend = THREE.MathUtils.clamp(
      (horizontalSpeed - maxWalkSpeed * 0.85) / (maxRunSpeed - maxWalkSpeed * 0.85),
      0,
      1
    );
    const state = runBlend > 0.35 ? 'Running' : 'Walking';

    const strideFreq = THREE.MathUtils.lerp(7.6, 12.2, runBlend);
    phaseRef.gaitPhase += dt * strideFreq * THREE.MathUtils.clamp(horizontalSpeed / maxWalkSpeed, 0.4, 1.35);

    const p = phaseRef.gaitPhase;
    const legSwing = THREE.MathUtils.lerp(0.56, 0.96, runBlend);
    const armSwing = THREE.MathUtils.lerp(0.46, 0.86, runBlend);
    const bob = Math.abs(Math.sin(p)) * THREE.MathUtils.lerp(0.032, 0.068, runBlend);

    rig.leftHip.rotation.x = -Math.sin(p) * legSwing;
    rig.rightHip.rotation.x = Math.sin(p) * legSwing;
    rig.leftKnee.rotation.x = Math.max(0.04, Math.cos(p) * THREE.MathUtils.lerp(0.55, 0.95, runBlend));
    rig.rightKnee.rotation.x = Math.max(0.04, -Math.cos(p) * THREE.MathUtils.lerp(0.55, 0.95, runBlend));

    rig.leftShoulder.rotation.x = Math.sin(p) * armSwing;
    rig.rightShoulder.rotation.x = -Math.sin(p) * armSwing;
    rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, -0.06, smooth);
    rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, 0.06, smooth);

    const elbowBend = THREE.MathUtils.lerp(-0.32, -1.05, runBlend);
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, elbowBend, smooth);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, elbowBend, smooth);

    const lean = THREE.MathUtils.lerp(0.04, 0.22, runBlend);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, lean, smooth);
    rig.torso.rotation.y = Math.sin(p) * THREE.MathUtils.lerp(0.06, 0.13, runBlend);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -lean * 0.6, smooth);
    rig.hips.position.y = 0.90 + bob - landingImpulse * 0.09;
    return state;
  }

  // Idle breathing
  const breath = Math.sin(phaseRef.idlePhase);
  rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, 0, smooth);
  rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, 0, smooth);
  rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.03, smooth);
  rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.03, smooth);
  rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, breath * 0.025, smooth);
  rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -breath * 0.025, smooth);
  rig.leftShoulder.rotation.z = THREE.MathUtils.lerp(rig.leftShoulder.rotation.z, -0.07, smooth);
  rig.rightShoulder.rotation.z = THREE.MathUtils.lerp(rig.rightShoulder.rotation.z, 0.07, smooth);
  rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.14, smooth);
  rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.14, smooth);
  rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, breath * 0.015, smooth);
  rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, smooth);
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, -breath * 0.01, smooth);
  rig.hips.position.y = THREE.MathUtils.lerp(
    rig.hips.position.y,
    0.90 + breath * 0.008 - landingImpulse * 0.11,
    smooth
  );
  return 'Idle';
}
