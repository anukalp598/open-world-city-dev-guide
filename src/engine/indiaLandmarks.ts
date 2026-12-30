import * as THREE from 'three';

/**
 * Composite procedural 3D models for iconic Indian monuments, architecture,
 * Himalayan snow peaks, elevated Metro train, and street props.
 * Every model is pivoted at bottom-center (y = 0) with realistic PBR material contrast.
 */

function addShadow(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function trackHelper() {
  const disposables: { dispose: () => void }[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  return { geo, mat, dispose: () => disposables.forEach((d) => d.dispose()) };
}

/** 1. TAJ MAHAL (Agra) — Marble plinth, onion dome via LatheGeometry, 4 minarets, reflecting pool */
export function createTajMahal(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'TajMahal';

  const marbleMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.42, metalness: 0.04 }));
  const shadeMarbleMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xe3dbd0, roughness: 0.56, metalness: 0.02 }));
  const archVoidMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.9 }));
  const goldMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xd9a426, roughness: 0.25, metalness: 0.92 }));
  const poolMat = t.mat(
    new THREE.MeshPhysicalMaterial({ color: 0x2b7fa0, roughness: 0.1, metalness: 0.2, clearcoat: 0.9 })
  );

  // Raised red-sandstone terrace & inner white marble plinth
  const outerTerrace = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(34, 1.2, 34)), shadeMarbleMat));
  outerTerrace.position.y = 0.6;
  group.add(outerTerrace);

  const plinth = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(24, 1.8, 24)), marbleMat));
  plinth.position.y = 2.1;
  group.add(plinth);

  // Main mausoleum block
  const mainBody = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(14, 10.5, 14)), marbleMat));
  mainBody.position.y = 8.25;
  group.add(mainBody);

  // Recessed grand arched iwans on all 4 facades
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;
    const arch = new THREE.Mesh(t.geo(new THREE.BoxGeometry(5.2, 7.2, 0.5)), archVoidMat);
    arch.position.set(0, 7.1, 6.95);
    face.add(arch);
    // Flanking small double-story niche recesses
    for (const sx of [-4.6, 4.6]) {
      for (const sy of [5.4, 9.6]) {
        const niche = new THREE.Mesh(t.geo(new THREE.BoxGeometry(1.9, 2.6, 0.4)), archVoidMat);
        niche.position.set(sx, sy, 6.96);
        face.add(niche);
      }
    }
    group.add(face);
  }

  // Drum neck supporting grand onion dome
  const drum = addShadow(new THREE.Mesh(t.geo(new THREE.CylinderGeometry(4.1, 4.3, 3.2, 24)), marbleMat));
  drum.position.y = 15.0;
  group.add(drum);

  // Sculpted Onion Dome profile (LatheGeometry)
  const domePts = [
    new THREE.Vector2(0.0, 6.4),
    new THREE.Vector2(0.3, 6.0),
    new THREE.Vector2(1.4, 5.1),
    new THREE.Vector2(3.1, 3.9),
    new THREE.Vector2(4.5, 2.3),
    new THREE.Vector2(4.65, 1.0),
    new THREE.Vector2(4.1, 0.0),
  ];
  const dome = addShadow(new THREE.Mesh(t.geo(new THREE.LatheGeometry(domePts, 28)), marbleMat));
  dome.position.y = 16.4;
  group.add(dome);

  // Golden Kalasha spire
  const spire = new THREE.Mesh(t.geo(new THREE.CylinderGeometry(0.08, 0.24, 3.2, 10)), goldMat);
  spire.position.y = 24.0;
  group.add(spire);
  const orb = new THREE.Mesh(t.geo(new THREE.SphereGeometry(0.42, 12, 10)), goldMat);
  orb.position.y = 23.2;
  group.add(orb);

  // 4 smaller domed chhatris around central dome
  for (const cx of [-4.6, 4.6]) {
    for (const cz of [-4.6, 4.6]) {
      const ch = addShadow(new THREE.Mesh(t.geo(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12)), marbleMat));
      ch.position.set(cx, 14.5, cz);
      group.add(ch);
      const chDome = addShadow(new THREE.Mesh(t.geo(new THREE.SphereGeometry(1.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), marbleMat));
      chDome.position.set(cx, 15.6, cz);
      group.add(chDome);
      const pin = new THREE.Mesh(t.geo(new THREE.ConeGeometry(0.16, 1.0, 8)), goldMat);
      pin.position.set(cx, 17.5, cz);
      group.add(pin);
    }
  }

  // 4 tall corner Minarets with balconies
  for (const mx of [-13.5, 13.5]) {
    for (const mz of [-13.5, 13.5]) {
      const shaft = addShadow(new THREE.Mesh(t.geo(new THREE.CylinderGeometry(0.68, 1.12, 17.5, 14)), marbleMat));
      shaft.position.set(mx, 10.0, mz);
      group.add(shaft);
      for (const by of [6.5, 11.5, 16.5]) {
        const ring = new THREE.Mesh(t.geo(new THREE.CylinderGeometry(1.18, 1.18, 0.45, 14)), shadeMarbleMat);
        ring.position.set(mx, by, mz);
        group.add(ring);
      }
      const cap = addShadow(new THREE.Mesh(t.geo(new THREE.SphereGeometry(0.86, 12, 10)), marbleMat));
      cap.position.set(mx, 19.2, mz);
      group.add(cap);
      const tip = new THREE.Mesh(t.geo(new THREE.ConeGeometry(0.12, 1.1, 8)), goldMat);
      tip.position.set(mx, 20.4, mz);
      group.add(tip);
    }
  }

  // Iconic straight Reflecting Pool out front (+Z)
  const poolRim = new THREE.Mesh(t.geo(new THREE.BoxGeometry(5.6, 0.35, 22)), marbleMat);
  poolRim.position.set(0, 0.17, 28);
  group.add(poolRim);
  const poolWater = new THREE.Mesh(t.geo(new THREE.BoxGeometry(4.4, 0.38, 20.8)), poolMat);
  poolWater.position.set(0, 0.18, 28);
  group.add(poolWater);

  return { group, dispose: t.dispose };
}

/** 2. INDIA GATE (New Delhi) — Sandstone triumphal arch + memorial canopy */
export function createIndiaGate(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'IndiaGate';

  const stoneMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xc99666, roughness: 0.76, metalness: 0.02 }));
  const darkStoneMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x9b6b43, roughness: 0.82 }));
  const flameMat = t.mat(
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff6b00, emissiveIntensity: 2.0 })
  );

  // Base stepped plaza
  const base = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(24, 0.8, 12)), darkStoneMat));
  base.position.y = 0.4;
  group.add(base);

  // Two massive left & right arch piers
  for (const sx of [-6.8, 6.8]) {
    const pier = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(6.8, 16.5, 8.2)), stoneMat));
    pier.position.set(sx, 8.6, 0);
    group.add(pier);
  }

  // Arch lintel crown & stepped attic entablature
  const archSpan = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(20.6, 5.8, 8.4)), stoneMat));
  archSpan.position.set(0, 17.6, 0);
  group.add(archSpan);

  const cornice = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(22.2, 1.3, 9.4)), darkStoneMat));
  cornice.position.set(0, 21.0, 0);
  group.add(cornice);

  const attic = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(17.8, 3.0, 7.2)), stoneMat));
  attic.position.set(0, 23.0, 0);
  group.add(attic);

  const topCap = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(14.5, 1.2, 6.2)), darkStoneMat));
  topCap.position.set(0, 25.0, 0);
  group.add(topCap);

  // Central rounded arch soffit ribs
  const archRing = new THREE.Mesh(
    t.geo(new THREE.TorusGeometry(3.6, 0.65, 8, 24, Math.PI)),
    darkStoneMat
  );
  archRing.position.set(0, 11.4, 3.9);
  group.add(archRing);
  const archRingB = archRing.clone();
  archRingB.position.z = -3.9;
  group.add(archRingB);

  // Eternal flame memorial pedestal inside arch
  const plinth = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(2.6, 1.3, 2.6)), darkStoneMat));
  plinth.position.set(0, 1.45, 0);
  group.add(plinth);
  const flame = new THREE.Mesh(t.geo(new THREE.ConeGeometry(0.42, 1.15, 8)), flameMat);
  flame.position.set(0, 2.6, 0);
  group.add(flame);

  return { group, dispose: t.dispose };
}

/** 3. GATEWAY OF INDIA (Mumbai) — Yellow basalt Indo-Saracenic seafront arch */
export function createGatewayOfIndia(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'GatewayOfIndia';

  const basaltMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xc29e68, roughness: 0.72 }));
  const trimMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x8d6e41, roughness: 0.8 }));

  const deck = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(26, 1.0, 13)), trimMat));
  deck.position.y = 0.5;
  group.add(deck);

  for (const sx of [-7.5, 7.5]) {
    const hall = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(7.2, 13.5, 9.2)), basaltMat));
    hall.position.set(sx, 7.5, 0);
    group.add(hall);
  }
  const bridge = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(22.2, 5.2, 9.2)), basaltMat));
  bridge.position.set(0, 14.5, 0);
  group.add(bridge);

  // Central dome + 4 corner domed turrets
  const mainDome = addShadow(
    new THREE.Mesh(t.geo(new THREE.SphereGeometry(4.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)), trimMat)
  );
  mainDome.position.set(0, 17.2, 0);
  group.add(mainDome);

  for (const tx of [-10.8, 10.8]) {
    for (const tz of [-4.2, 4.2]) {
      const turret = addShadow(new THREE.Mesh(t.geo(new THREE.CylinderGeometry(1.15, 1.25, 19.5, 8)), basaltMat));
      turret.position.set(tx, 10.2, tz);
      group.add(turret);
      const tDome = addShadow(
        new THREE.Mesh(t.geo(new THREE.SphereGeometry(1.35, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), trimMat)
      );
      tDome.position.set(tx, 20.0, tz);
      group.add(tDome);
    }
  }

  return { group, dispose: t.dispose };
}

/** 4. HOWRAH BRIDGE (Kolkata) — Iconic riveted steel cantilever truss bridge */
export function createHowrahBridge(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'HowrahBridge';

  const steelMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.42, metalness: 0.78 }));
  const roadMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x35393f, roughness: 0.88 }));

  // Suspended road deck spanning 62m
  const deck = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(62, 1.4, 11.5)), roadMat));
  deck.position.set(0, 2.2, 0);
  group.add(deck);

  // Two tall steel A-frame towers
  for (const tx of [-18, 18]) {
    for (const tz of [-5.6, 5.6]) {
      const leg = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(1.9, 26, 1.8)), steelMat));
      leg.position.set(tx, 13.0, tz);
      group.add(leg);
    }
    const crossTop = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(2.1, 2.0, 12.6)), steelMat));
    crossTop.position.set(tx, 24.8, 0);
    group.add(crossTop);
    const crossMid = new THREE.Mesh(t.geo(new THREE.BoxGeometry(1.4, 1.2, 12.2)), steelMat);
    crossMid.position.set(tx, 14.5, 0);
    group.add(crossMid);
  }

  // Sweeping upper truss chords & vertical hangers along both sides
  for (const tz of [-5.4, 5.4]) {
    const midChord = new THREE.Mesh(t.geo(new THREE.BoxGeometry(36, 1.1, 0.8)), steelMat);
    midChord.position.set(0, 17.5, tz);
    group.add(midChord);

    for (const sx of [-1, 1]) {
      const diag = new THREE.Mesh(t.geo(new THREE.BoxGeometry(16, 1.0, 0.8)), steelMat);
      diag.position.set(sx * 25, 13.5, tz);
      diag.rotation.z = sx * -0.78;
      group.add(diag);
    }

    for (let x = -28; x <= 28; x += 7) {
      const h = Math.abs(x) <= 18 ? 15.5 : 8.5;
      const hanger = new THREE.Mesh(t.geo(new THREE.BoxGeometry(0.42, h, 0.42)), steelMat);
      hanger.position.set(x, 2.8 + h / 2, tz);
      group.add(hanger);
    }
  }

  return { group, dispose: t.dispose };
}

/** 5. SOUTH INDIAN GOPURAM TEMPLE (Bengaluru / Tamil Nadu) */
export function createSouthTemple(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'SouthTemple';

  const colors = [0xd97706, 0xbe123c, 0x0f766e, 0xeab308, 0xc2410c, 0xf59e0b];
  const baseMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xddd4c6, roughness: 0.78 }));
  const goldMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.92 }));

  const court = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(18, 1.2, 16)), baseMat));
  court.position.y = 0.6;
  group.add(court);

  // 6 stepped colourful gopuram tiers tapering upwards
  for (let i = 0; i < 6; i++) {
    const w = 12 - i * 1.45;
    const d = 8.4 - i * 0.95;
    const h = 2.6 - i * 0.14;
    const tierMat = t.mat(new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.62 }));
    const tier = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(w, h, d)), tierMat));
    tier.position.y = 2.4 + i * 2.25;
    group.add(tier);
  }

  // Barrel roof + golden kalasha finials
  const crest = addShadow(
    new THREE.Mesh(
      t.geo(new THREE.CylinderGeometry(1.1, 1.1, 4.8, 10)),
      t.mat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 }))
    )
  );
  crest.rotation.z = Math.PI / 2;
  crest.position.y = 15.6;
  group.add(crest);

  for (const fx of [-1.6, 0, 1.6]) {
    const finial = new THREE.Mesh(t.geo(new THREE.ConeGeometry(0.28, 1.5, 8)), goldMat);
    finial.position.set(fx, 17.2, 0);
    group.add(finial);
  }

  return { group, dispose: t.dispose };
}

/** 6. JAIPUR PINK SANDSTONE PALACE (Hawa Mahal inspired facade) */
export function createJaipurPalace(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'JaipurPalace';

  const pinkMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xd47d72, roughness: 0.72 }));
  const creamMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xf5e8da, roughness: 0.62 }));

  const body = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(20, 12, 12)), pinkMat));
  body.position.y = 6;
  group.add(body);

  // Decorative stepped jharokha bays & trim bands
  for (let row = 0; row < 3; row++) {
    const band = new THREE.Mesh(t.geo(new THREE.BoxGeometry(20.5, 0.45, 12.5)), creamMat);
    band.position.y = 3.6 + row * 3.6;
    group.add(band);
  }
  for (const dx of [-6.2, 0, 6.2]) {
    const dome = addShadow(
      new THREE.Mesh(t.geo(new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), creamMat)
    );
    dome.position.set(dx, 12.2, 0);
    group.add(dome);
  }
  return { group, dispose: t.dispose };
}

/** 7. HIMALAYAN SNOW-CAPPED MOUNTAIN RANGE (Northern crown) */
export function createHimalayas(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'Himalayas';

  const rockMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.94, flatShading: true }));
  const snowMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78, flatShading: true }));

  const peaks: [number, number, number, number][] = [
    [-42, -14, 24, 38],
    [-16, -24, 28, 52],
    [14, -18, 25, 44],
    [42, -10, 22, 34],
    [-68, 4, 20, 28],
    [66, 8, 20, 30],
  ];
  for (const [px, pz, r, h] of peaks) {
    const base = addShadow(new THREE.Mesh(t.geo(new THREE.ConeGeometry(r, h, 7)), rockMat));
    base.position.set(px, h / 2 - 2, pz);
    base.rotation.y = px * 0.1;
    group.add(base);

    const snow = new THREE.Mesh(t.geo(new THREE.ConeGeometry(r * 0.44, h * 0.44, 7)), snowMat);
    snow.position.set(px, h * 0.78 - 2, pz);
    snow.rotation.y = px * 0.1;
    group.add(snow);
  }
  return { group, dispose: t.dispose };
}

/** 8. SLEEK MODERN INDIAN METRO TRAIN (runs along elevated viaduct) */
export function createMetroTrain(): { group: THREE.Group; dispose: () => void } {
  const t = trackHelper();
  const group = new THREE.Group();
  group.name = 'MetroTrain';

  const bodyMat = t.mat(new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.55, clearcoat: 0.7 }));
  const stripeMat = t.mat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4 }));
  const winMat = t.mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.75 }));

  for (let c = -1; c <= 1; c++) {
    const car = new THREE.Group();
    car.position.z = c * 10.6;
    const shell = addShadow(new THREE.Mesh(t.geo(new THREE.BoxGeometry(2.6, 2.8, 9.8)), bodyMat));
    shell.position.y = 1.6;
    car.add(shell);
    const stripe = new THREE.Mesh(t.geo(new THREE.BoxGeometry(2.66, 0.45, 9.84)), stripeMat);
    stripe.position.y = 1.1;
    car.add(stripe);
    const windows = new THREE.Mesh(t.geo(new THREE.BoxGeometry(2.64, 0.85, 8.8)), winMat);
    windows.position.y = 2.05;
    car.add(windows);
    group.add(car);
  }
  return { group, dispose: t.dispose };
}
