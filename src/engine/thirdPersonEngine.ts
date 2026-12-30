import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures } from './textures';
import {
  createCharacterRig,
  createPlayerRig,
  updatePlayerAnimation,
  type CharacterPalette,
  type PlayerRig,
} from './playerModel';
import { createVehicleRig, type VehicleKind, type VehicleRig } from './vehicleModel';
import { buildCityWorld, type MinimapRect } from './cityWorldBuilder';
import { getRegionLabel, isPointOnIndiaLand } from './indiaMapData';
import { SoundEngine } from './soundEffects';
import {
  ALL_MISSIONS,
  GROCERY_ITEMS,
  getRankForLevel,
  getXpForNextLevel,
  type LevelMission,
} from '../data/missions100';

export type GraphicsPreset = 'low' | 'medium' | 'high';
export type TimeOfDay = 'sunrise' | 'morning' | 'afternoon' | 'sunset' | 'night';
export type WeatherMode = 'sunny' | 'cloudy' | 'rain' | 'fog';
export type PlayerAnimState = 'Idle' | 'Walking' | 'Running' | 'Jumping' | 'Falling' | 'Driving';

export interface VirtualInputState {
  moveX: number;
  moveY: number;
  run: boolean;
  jumpPressed: boolean;
}

export interface MinimapSnapshot {
  rects: MinimapRect[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  carX: number;
  carZ: number;
  npcs: { x: number; z: number }[];
  traffic: { x: number; z: number }[];
  police: { x: number; z: number; chasing: boolean }[];
  missionX: number | null;
  missionZ: number | null;
}

export interface InteractionPrompt {
  kind: 'vehicle' | 'npc' | 'landmark';
  label: string;
  id?: string;
}

export interface TelemetrySnapshot {
  speed: number;
  speedKmh: number;
  state: PlayerAnimState;
  isGrounded: boolean;
  isDriving: boolean;
  posX: number;
  posY: number;
  posZ: number;
  health: number;
  stamina: number;
  cash: number;
  level: number;
  xp: number;
  xpToNext: number;
  rankName: string;
  rankColor: string;
  wantedStars: number;
  activeMission: LevelMission;
  missionTimeLeft: number;
  missionDistanceM: number;
  underAttack: boolean;
  completedCount: number;
  completedLevels: number[];
  homeMode: boolean;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  regionName: string;
  signalLabel: string;
  prompt: InteractionPrompt | null;
  minimap: MinimapSnapshot;
}

export interface SavePayload {
  posX: number;
  posZ: number;
  carX: number;
  carZ: number;
  carYaw: number;
  health: number;
  cash: number;
  level: number;
  xp: number;
  completedLevels: number[];
  activeMissionLevel: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  preset: GraphicsPreset;
}

export interface EngineCallbacks {
  onTelemetry?: (snapshot: TelemetrySnapshot) => void;
  onDialogue?: (speaker: string, message: string) => void;
  onOpenGrocery?: () => void;
  onLevelUp?: (level: number, rank: string) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

interface NpcActor {
  name: string;
  greeting: string;
  rig: PlayerRig;
  waypoints: [number, number][];
  wpIndex: number;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  pauseTimer: number;
  phaseRef: { gaitPhase: number; idlePhase: number };
}

interface TrafficCar {
  rig: VehicleRig;
  axis: 'ns' | 'ew';
  dir: 1 | -1; // +1 moves +Z or +X; -1 moves -Z or -X
  laneOffset: number;
  pos: THREE.Vector3;
  speed: number;
  cruiseSpeed: number;
}

interface PoliceCar {
  rig: VehicleRig;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  homeX: number;
  homeZ: number;
  active: boolean;
}

const SAVE_KEY = 'openworldcity_save_v3';

// Pre-allocated math helpers (zero GC inside animation loop)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _rainDummy = new THREE.Object3D();

const WALK_SPEED = 4.3;
const RUN_SPEED = 8.2;
const JUMP_VELOCITY = 6.9;
const GRAVITY = 18.0;
const TURN_SPEED = 12.0;

const TIME_CONFIGS: Record<
  TimeOfDay,
  {
    bg: number;
    fog: number;
    sunColor: number;
    sunInt: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    envInt: number;
    nightFactor: number;
  }
> = {
  sunrise: {
    bg: 0xe3a87b,
    fog: 0xdca785,
    sunColor: 0xffb36c,
    sunInt: 1.55,
    sunPos: [60, 14, 24],
    hemiSky: 0x99a5cc,
    hemiGround: 0x7d6552,
    hemiInt: 0.62,
    envInt: 0.45,
    nightFactor: 0.35,
  },
  morning: {
    bg: 0xb7d4ec,
    fog: 0xc5d8e5,
    sunColor: 0xfff3dd,
    sunInt: 2.0,
    sunPos: [44, 34, 28],
    hemiSky: 0xaad0f0,
    hemiGround: 0x8a7d68,
    hemiInt: 0.78,
    envInt: 0.58,
    nightFactor: 0.0,
  },
  afternoon: {
    bg: 0xc9d6e0,
    fog: 0xd2d7d6,
    sunColor: 0xffe8c2,
    sunInt: 2.15,
    sunPos: [28, 46, 22],
    hemiSky: 0x9bc4e8,
    hemiGround: 0x8c7b63,
    hemiInt: 0.74,
    envInt: 0.58,
    nightFactor: 0.0,
  },
  sunset: {
    bg: 0xd47d58,
    fog: 0xc87a60,
    sunColor: 0xff914d,
    sunInt: 1.65,
    sunPos: [-62, 12, 18],
    hemiSky: 0x8273a8,
    hemiGround: 0x6b4b3e,
    hemiInt: 0.55,
    envInt: 0.42,
    nightFactor: 0.55,
  },
  night: {
    bg: 0x0f1826,
    fog: 0x131d2e,
    sunColor: 0x7fa3d4,
    sunInt: 0.55,
    sunPos: [-25, 42, -18],
    hemiSky: 0x2c4268,
    hemiGround: 0x181c22,
    hemiInt: 0.36,
    envInt: 0.25,
    nightFactor: 1.0,
  },
};

const NPC_ROSTER: {
  name: string;
  greeting: string;
  palette: CharacterPalette;
  waypoints: [number, number][];
}[] = [
  {
    name: 'Aarav',
    greeting: 'Busy afternoon near Surya Plaza! Chai Corner serves the best ginger tea.',
    palette: { skinHex: 0xb9825c, hairHex: 0x181512, topHex: 0x1d4ed8, bottomHex: 0x1f2937, hasBeard: true },
    waypoints: [[-9.2, -12], [-9.2, -36], [-9.2, -12], [-34, -9.2]],
  },
  {
    name: 'Priya',
    greeting: 'Heading to the bus stop — Route 14 is usually right on time.',
    palette: { skinHex: 0xc6916a, hairHex: 0x191412, topHex: 0xbe123c, bottomHex: 0x27272a, isLongKurta: true, scale: 0.94 },
    waypoints: [[9.2, -10], [9.2, -34], [9.2, -18]],
  },
  {
    name: 'Rohan',
    greeting: 'Watch the traffic signal at the main crossing. Autos move fast!',
    palette: { skinHex: 0xa66f4a, hairHex: 0x1b1714, topHex: 0x0f766e, bottomHex: 0x334155, hasBackpack: true },
    waypoints: [[9.2, 10], [9.2, 38], [28, 9.2], [9.2, 9.2]],
  },
  {
    name: 'Meera',
    greeting: 'Lakeside Park is so peaceful before sunset. Take a walk around the water!',
    palette: { skinHex: 0xc89570, hairHex: 0x161210, topHex: 0xd97706, bottomHex: 0x1e293b, isLongKurta: true, scale: 0.95 },
    waypoints: [[-18, 34], [-18, 52], [-48, 56], [-22, 34]],
  },
  {
    name: 'Vikram',
    greeting: 'Fuel prices are steady at Bharat Fuel today. Drive safe!',
    palette: { skinHex: 0x9b6643, hairHex: 0x1b1a19, topHex: 0x4b5563, bottomHex: 0x1e293b, hasBeard: true },
    waypoints: [[-9.2, 10], [-9.2, 30], [-28, 9.2]],
  },
  {
    name: 'Ananya',
    greeting: 'City Hospital is just north of the apartments if you need to rest.',
    palette: { skinHex: 0xbe8963, hairHex: 0x171310, topHex: 0x7c3aed, bottomHex: 0x1e293b, isLongKurta: true, scale: 0.93 },
    waypoints: [[18, -9.2], [44, -9.2], [44, -36], [18, -9.2]],
  },
  {
    name: 'Kabir',
    greeting: 'Big shipment arriving at Deccan Logistics warehouse later.',
    palette: { skinHex: 0xae7650, hairHex: 0x1a1715, topHex: 0x365314, bottomHex: 0x262626, hasJacket: true, innerHex: 0xd4d4d8 },
    waypoints: [[16, 9.2], [42, 9.2], [28, 28], [16, 9.2]],
  },
  {
    name: 'Sana',
    greeting: 'Try switching the weather to Rain — the asphalt glows beautifully!',
    palette: { skinHex: 0xc28d68, hairHex: 0x1a1412, topHex: 0x0284c7, bottomHex: 0x1f2937, hasBackpack: true, scale: 0.94 },
    waypoints: [[-10, -9.2], [-34, -9.2], [-34, -20], [-10, -9.2]],
  },
];

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ThirdPersonEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private textures: ReturnType<typeof createProceduralTextures>;
  private world: ReturnType<typeof buildCityWorld>;
  private player: PlayerRig;
  private envTarget: THREE.WebGLRenderTarget;
  private sound = new SoundEngine();

  // Drivable player vehicle
  private playerCar: VehicleRig;
  private carPos = new THREE.Vector3(3.2, 0, 15.5);
  private carYaw = Math.PI; // Facing North (-Z)
  private carSpeed = 0;
  private carSteerAngle = 0;
  private isDriving = false;

  // NPCs, Traffic AI & Police Cruisers
  private npcs: NpcActor[] = [];
  private traffic: TrafficCar[] = [];
  private policeCars: PoliceCar[] = [];
  private sirenTimer = 0;
  private signalTimer = 0;
  private signalPhase: 'ns-green' | 'ns-amber' | 'ew-green' | 'ew-amber' = 'ns-green';
  private metroX = -65;
  private metroDir = 1;

  // Rain particle system (InstancedMesh)
  private rainMesh: THREE.InstancedMesh;
  private rainDrops: { x: number; y: number; z: number; speed: number }[] = [];

  // Player state & stats
  private playerPos = new THREE.Vector3(0, 0, 18);
  private velocity = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI;
  private isGrounded = true;
  private landingImpulse = 0;
  private phaseRef = { gaitPhase: 0, idlePhase: 0 };
  private currentState: PlayerAnimState = 'Idle';
  private health = 100;
  private stamina = 100;
  private cash = 200;
  private level = 1;
  private xp = 0;
  private completedLevels = new Set<number>();
  private activeMissionLevel = 1;
  private missionTimeLeft = ALL_MISSIONS[0].timeLimitSec;
  private wantedStars = 0;
  private underAttack = false;
  private footstepTimer = 0;
  private savedExists = false;

  // Camera orbit
  private camYaw = Math.PI;
  private camPitch = 0.25;
  private targetCamDistance = 5.6;
  private currentCamDistance = 5.6;
  private currentCamPos = new THREE.Vector3(0, 3.4, 24);
  private homeOrbitAngle = 0;

  // Environment settings
  private activePreset: GraphicsPreset = 'medium';
  private timeOfDay: TimeOfDay = 'afternoon';
  private weather: WeatherMode = 'sunny';
  private paused = false;
  private homeMode = true;

  // Input state
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = { moveX: 0, moveY: 0, run: false, jumpPressed: false };
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lookTouchId: number | null = null;
  private currentPrompt: InteractionPrompt | null = null;

  // Loop & lifecycle
  private frameId = 0;
  private lastTimestamp = 0;
  private lastTelemetryTime = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks = {}, initialPreset: GraphicsPreset = 'medium') {
    this.container = container;
    this.callbacks = callbacks;
    this.activePreset = initialPreset;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height, false);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9d6e0);
    this.fog = new THREE.FogExp2(0xd2d7d6, 0.0048);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 1100);

    this.hemiLight = new THREE.HemisphereLight(0x9bc4e8, 0x8c7b63, 0.74);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8c2, 2.15);
    this.sunLight.position.set(28, 46, 22);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xb3d1f0, 0.45);
    this.rimLight.position.set(-28, 22, -30);
    this.scene.add(this.rimLight);

    // Build textures & Indian city district
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildCityWorld(this.textures);
    this.scene.add(this.world.group);

    // Player character
    this.player = createPlayerRig(this.textures.contactShadow);
    this.player.root.position.copy(this.playerPos);
    this.player.model.rotation.y = this.playerYaw;
    this.scene.add(this.player.root);
    if (this.player.contactShadowMesh) this.scene.add(this.player.contactShadowMesh);

    // Drivable player car parked right ahead on the main road
    this.playerCar = createVehicleRig('sedan', 0xd97706, false, this.textures.contactShadow, this.textures.glowSprite); // metallic saffron-amber sedan
    this.playerCar.root.position.copy(this.carPos);
    this.playerCar.root.rotation.y = this.carYaw;
    this.scene.add(this.playerCar.root);

    // Spawn roaming Pedestrian NPCs
    this.spawnNpcs();

    // Spawn Traffic AI cars (including iconic Auto-Rickshaws!)
    this.spawnTraffic();

    // Spawn Police Cruiser AI units stationed near Sector 4 Police Station
    this.spawnPoliceCars();

    // Create Instanced Rain Streaks (hidden unless weather === 'rain')
    const rainCount = 380;
    const rainGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.95, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 24,
        z: (Math.random() - 0.5) * 44,
        speed: 18 + Math.random() * 10,
      });
    }
    this.scene.add(this.rainMesh);

    // Load saved state if present
    this.tryLoadSave();
    this.applyGraphicsPreset(this.activePreset);
    this.applyAtmosphere();
    this.updateCheckpointVisual();
    this.snapCamera();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private spawnNpcs(): void {
    for (const def of NPC_ROSTER) {
      const rig = createCharacterRig(def.palette, this.textures.contactShadow);
      const start = def.waypoints[0];
      const pos = new THREE.Vector3(start[0], 0.0, start[1]);
      rig.root.position.copy(pos);
      this.scene.add(rig.root);
      if (rig.contactShadowMesh) {
        rig.contactShadowMesh.position.set(pos.x, 0.028, pos.z);
        this.scene.add(rig.contactShadowMesh);
      }
      this.npcs.push({
        name: def.name,
        greeting: def.greeting,
        rig,
        waypoints: def.waypoints,
        wpIndex: 1 % def.waypoints.length,
        pos,
        yaw: 0,
        speed: 1.45 + Math.random() * 0.45,
        pauseTimer: Math.random() * 1.5,
        phaseRef: { gaitPhase: Math.random() * Math.PI * 2, idlePhase: Math.random() * 5 },
      });
    }
  }

  private spawnTraffic(): void {
    const specs: { kind: VehicleKind; color: number; axis: 'ns' | 'ew'; dir: 1 | -1; lane: number; start: number; speed: number }[] = [
      { kind: 'auto', color: 0x15803d, axis: 'ns', dir: -1, lane: 3.1, start: -24, speed: 6.8 },
      { kind: 'bus', color: 0xb91c1c, axis: 'ns', dir: 1, lane: -3.1, start: -46, speed: 6.2 },
      { kind: 'taxi', color: 0x18181b, axis: 'ew', dir: 1, lane: 3.1, start: -34, speed: 8.4 },
      { kind: 'auto', color: 0x15803d, axis: 'ew', dir: -1, lane: -3.1, start: 32, speed: 6.5 },
      { kind: 'hatchback', color: 0x991b1b, axis: 'ew', dir: 1, lane: 3.1, start: 26, speed: 7.9 },
      { kind: 'taxi', color: 0x18181b, axis: 'ns', dir: -1, lane: 3.1, start: 40, speed: 8.0 },
    ];
    for (const s of specs) {
      const rig = createVehicleRig(s.kind, s.color, false, this.textures.contactShadow, this.textures.glowSprite);
      const pos =
        s.axis === 'ns'
          ? new THREE.Vector3(s.lane, 0, s.start)
          : new THREE.Vector3(s.start, 0, s.lane);
      rig.root.position.copy(pos);
      if (s.axis === 'ns') rig.root.rotation.y = s.dir === 1 ? 0 : Math.PI;
      else rig.root.rotation.y = s.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.scene.add(rig.root);
      this.traffic.push({
        rig,
        axis: s.axis,
        dir: s.dir,
        laneOffset: s.lane,
        pos,
        speed: s.speed,
        cruiseSpeed: s.speed,
      });
    }
  }

  private spawnPoliceCars(): void {
    const homes: [number, number][] = [
      [13.5, -18],
      [13.5, -5.5],
      [28, -4.5],
      [-14, -42],
    ];
    for (const [hx, hz] of homes) {
      const rig = createVehicleRig('sedan', 0xf8fafc, true, this.textures.contactShadow, this.textures.glowSprite);
      const pos = new THREE.Vector3(hx, 0, hz);
      rig.root.position.copy(pos);
      rig.root.rotation.y = Math.PI;
      this.scene.add(rig.root);
      this.policeCars.push({
        rig,
        pos,
        yaw: Math.PI,
        speed: 0,
        homeX: hx,
        homeZ: hz,
        active: false,
      });
    }
  }

  public applyGraphicsPreset(preset: GraphicsPreset): void {
    this.activePreset = preset;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (preset === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (preset === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.applyAtmosphere();
    this.resize();
  }

  public setTimeOfDay(time: TimeOfDay): void {
    this.timeOfDay = time;
    this.applyAtmosphere();
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.rainMesh.visible = weather === 'rain';
    this.applyAtmosphere();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setHomeMode(active: boolean): void {
    this.homeMode = active;
    if (!active) {
      this.paused = false;
      this.snapCamera();
      this.emitTelemetryNow();
    }
  }

  public hasSavedGame(): boolean {
    return this.savedExists;
  }

  public startMission(level: number): void {
    const clamped = THREE.MathUtils.clamp(Math.round(level), 1, 100);
    const m = ALL_MISSIONS[clamped - 1];
    this.activeMissionLevel = clamped;
    this.missionTimeLeft = m.timeLimitSec;
    this.wantedStars = m.wantedStars;
    this.homeMode = false;
    this.paused = false;
    this.updateCheckpointVisual();
    this.callbacks.onDialogue?.(
      `Lv.${m.level} · ${m.difficulty}`,
      `${m.title}: ${m.description}`
    );
    this.emitTelemetryNow();
  }

  public buyGroceryItem(itemId: string): boolean {
    const item = GROCERY_ITEMS.find((g) => g.id === itemId);
    if (!item) return false;
    if (this.cash < item.price) {
      this.callbacks.onDialogue?.('Fresh Mart Grocery', `Not enough cash for ${item.name} (needs ₹${item.price}).`);
      return false;
    }
    this.cash -= item.price;
    this.health = Math.min(100, this.health + item.healHp);
    this.stamina = Math.min(100, this.stamina + item.restoreStamina);
    this.sound.playCash();
    this.saveGameQuiet();
    this.callbacks.onDialogue?.('Fresh Mart Grocery', `Bought ${item.name}! ${item.note}.`);
    this.emitTelemetryNow();
    return true;
  }

  public triggerHorn(): void {
    this.sound.unlock();
    this.sound.playHorn();
  }

  public setMuted(muted: boolean): void {
    this.sound.unlock();
    this.sound.setMuted(muted);
  }

  private applyAtmosphere(): void {
    const cfg = TIME_CONFIGS[this.timeOfDay];
    const bgCol = new THREE.Color(cfg.bg);
    const fogCol = new THREE.Color(cfg.fog);
    let sunIntensity = cfg.sunInt;
    let fogDensity = this.activePreset === 'low' ? 0.0068 : 0.0044;

    if (this.weather === 'cloudy') {
      bgCol.lerp(new THREE.Color(0x94a3b8), 0.45);
      fogCol.lerp(new THREE.Color(0x94a3b8), 0.45);
      sunIntensity *= 0.62;
      fogDensity += 0.002;
    } else if (this.weather === 'rain') {
      bgCol.lerp(new THREE.Color(0x475569), 0.58);
      fogCol.lerp(new THREE.Color(0x475569), 0.58);
      sunIntensity *= 0.45;
      fogDensity += 0.0048;
    } else if (this.weather === 'fog') {
      bgCol.lerp(new THREE.Color(0xcbd5e1), 0.62);
      fogCol.lerp(new THREE.Color(0xcbd5e1), 0.72);
      sunIntensity *= 0.55;
      fogDensity = 0.022;
    }

    this.scene.background = bgCol;
    this.fog.color.copy(fogCol);
    this.fog.density = fogDensity;

    // Tint the atmospheric sky dome smoothly to match time of day & weather
    if (this.timeOfDay === 'afternoon' || this.timeOfDay === 'morning') {
      this.world.skyDomeMat.color.setHex(
        this.weather === 'rain' ? 0x6b7c8f : this.weather === 'cloudy' ? 0xaebbc8 : 0xffffff
      );
    } else if (this.timeOfDay === 'sunrise') {
      this.world.skyDomeMat.color.setHex(0xffc9a3);
    } else if (this.timeOfDay === 'sunset') {
      this.world.skyDomeMat.color.setHex(0xf29f79);
    } else {
      this.world.skyDomeMat.color.setHex(0x1a2840);
    }
    this.world.cloudsGroup.visible = this.weather !== 'fog' && this.timeOfDay !== 'night';

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = sunIntensity;
    this.sunLight.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiInt;
    this.scene.environmentIntensity = cfg.envInt;

    // Night lighting + subtle additive bloom glow halos on lamps, headlights & taillights
    const night = Math.max(cfg.nightFactor, this.weather === 'rain' ? 0.35 : 0);
    // Warm/cool cinematic exposure tuning per time of day
    this.renderer.toneMappingExposure =
      this.timeOfDay === 'sunset' || this.timeOfDay === 'sunrise'
        ? 1.18
        : this.timeOfDay === 'night'
          ? 1.04
          : 1.1;

    for (const m of this.world.windowEmissiveMats) {
      m.emissiveIntensity = 0.06 + night * 1.15;
    }
    for (const m of this.world.streetLampBulbMats) {
      m.emissiveIntensity = 0.12 + night * 1.85;
    }
    for (const gm of this.world.streetLampGlowMats) {
      gm.opacity = night > 0.1 ? Math.min(0.88, 0.12 + night * 0.72) : 0.02;
    }
    for (const pl of this.world.streetPointLights) {
      pl.intensity = night > 0.25 ? night * 18 : 0;
    }
    const allVehicles = [
      this.playerCar,
      ...this.traffic.map((t) => t.rig),
      ...this.policeCars.map((p) => p.rig),
    ];
    for (const v of allVehicles) {
      for (const hl of v.headlightMats) hl.emissiveIntensity = 0.25 + night * 2.2;
      for (const tl of v.taillightMats) tl.emissiveIntensity = 0.25 + night * 1.4;
      for (const hlg of v.headlightGlows) hlg.opacity = 0.06 + night * 0.68;
      for (const tlg of v.taillightGlows) tlg.opacity = 0.06 + night * 0.56;
    }

    // Wet reflective asphalt sheen & shallow rain puddles
    const isRain = this.weather === 'rain';
    const isCloudy = this.weather === 'cloudy';
    for (const rm of this.world.roadMats) {
      rm.roughness = isRain ? 0.24 : isCloudy ? 0.68 : 0.88;
      rm.metalness = isRain ? 0.36 : 0.08;
    }
    for (const pm of this.world.puddleMats) {
      pm.opacity = isRain ? 0.78 : isCloudy ? 0.28 : 0.08;
    }
  }

  public setVirtualInput(next: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...next };
  }

  public triggerJump(): void {
    this.sound.unlock();
    this.virtualInput.jumpPressed = true;
  }

  public triggerInteract(): void {
    this.sound.unlock();
    if (this.isDriving) {
      // Exit car onto the left side door
      this.isDriving = false;
      this.carSpeed = 0;
      const sideX = Math.cos(this.carYaw) * -1.95;
      const sideZ = -Math.sin(this.carYaw) * -1.95;
      this.playerPos.set(
        THREE.MathUtils.clamp(this.carPos.x + sideX, -66, 66),
        0,
        THREE.MathUtils.clamp(this.carPos.z + sideZ, -66, 66)
      );
      this.player.root.visible = true;
      if (this.player.contactShadowMesh) this.player.contactShadowMesh.visible = true;
      this.targetCamDistance = 5.6;
      return;
    }

    if (!this.currentPrompt) return;

    if (this.currentPrompt.kind === 'vehicle') {
      this.isDriving = true;
      this.player.root.visible = false;
      if (this.player.contactShadowMesh) this.player.contactShadowMesh.visible = false;
      this.camYaw = this.carYaw + Math.PI;
      this.targetCamDistance = 7.4;
      this.callbacks.onDialogue?.('Vehicle', 'Press W/S to drive, A/D to steer, Space to brake, E to exit.');
    } else if (this.currentPrompt.kind === 'npc') {
      const npc = this.npcs.find((n) => n.name === this.currentPrompt?.id);
      if (npc) this.callbacks.onDialogue?.(npc.name, npc.greeting);
    } else if (this.currentPrompt.kind === 'landmark') {
      const lm = this.world.landmarks.find((l) => l.id === this.currentPrompt?.id);
      if (lm) {
        if (lm.id === 'grocery') {
          this.callbacks.onOpenGrocery?.();
          return;
        }
        if (lm.id === 'police') {
          this.wantedStars = 0;
          this.callbacks.onDialogue?.(lm.name, 'Wanted stars cleared! Sector 4 roads are under patrol.');
          this.emitTelemetryNow();
          return;
        }
        if (lm.id === 'hospital' || lm.id === 'chai') this.health = 100;
        if (lm.id === 'lake' || lm.id === 'chai') this.stamina = 100;
        this.callbacks.onDialogue?.(lm.name, lm.description);
      }
    }
  }

  private buildSavePayload(): SavePayload {
    return {
      posX: this.playerPos.x,
      posZ: this.playerPos.z,
      carX: this.carPos.x,
      carZ: this.carPos.z,
      carYaw: this.carYaw,
      health: this.health,
      cash: this.cash,
      level: this.level,
      xp: this.xp,
      completedLevels: Array.from(this.completedLevels),
      activeMissionLevel: this.activeMissionLevel,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      preset: this.activePreset,
    };
  }

  private saveGameQuiet(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.buildSavePayload()));
      this.savedExists = true;
    } catch {
      // ignore storage errors
    }
  }

  public saveGame(): void {
    this.saveGameQuiet();
    this.callbacks.onDialogue?.('Game Saved', 'Level, rank, cash, location, time and weather saved locally.');
  }

  private tryLoadSave(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        this.savedExists = false;
        return;
      }
      const p = JSON.parse(raw) as Partial<SavePayload>;
      this.savedExists = true;
      if (typeof p.posX === 'number' && typeof p.posZ === 'number') {
        this.playerPos.set(p.posX, 0, p.posZ);
      }
      if (typeof p.carX === 'number' && typeof p.carZ === 'number') {
        this.carPos.set(p.carX, 0, p.carZ);
        this.playerCar.root.position.copy(this.carPos);
      }
      if (typeof p.carYaw === 'number') {
        this.carYaw = p.carYaw;
        this.playerCar.root.rotation.y = this.carYaw;
      }
      if (typeof p.health === 'number') this.health = THREE.MathUtils.clamp(p.health, 1, 100);
      if (typeof p.cash === 'number') this.cash = Math.max(0, p.cash);
      if (typeof p.level === 'number') this.level = THREE.MathUtils.clamp(Math.round(p.level), 1, 100);
      if (typeof p.xp === 'number') this.xp = Math.max(0, p.xp);
      if (Array.isArray(p.completedLevels)) {
        this.completedLevels = new Set(
          p.completedLevels.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 100)
        );
      }
      if (typeof p.activeMissionLevel === 'number') {
        this.activeMissionLevel = THREE.MathUtils.clamp(Math.round(p.activeMissionLevel), 1, 100);
      }
      this.missionTimeLeft = this.getActiveMission().timeLimitSec;
      if (p.timeOfDay && TIME_CONFIGS[p.timeOfDay]) this.timeOfDay = p.timeOfDay;
      if (p.weather) this.weather = p.weather;
      if (p.preset) this.activePreset = p.preset;
      this.rainMesh.visible = this.weather === 'rain';
    } catch {
      this.savedExists = false;
    }
  }

  public fastTravelTo(x: number, z: number, cityName: string): void {
    this.sound.unlock();
    if (this.isDriving) {
      this.carPos.set(x, 0, z);
      this.carSpeed = 0;
      this.playerCar.root.position.copy(this.carPos);
      this.playerPos.copy(this.carPos);
    } else {
      this.playerPos.set(x, 0, z);
      this.velocity.set(0, 0, 0);
      this.carPos.set(x + 3.4, 0, z);
      this.carSpeed = 0;
      this.playerCar.root.position.copy(this.carPos);
      this.player.root.position.copy(this.playerPos);
    }
    this.snapCamera();
    this.callbacks.onDialogue?.(cityName, `Fast traveled to ${cityName}. Explore the landmarks or drive along the highway!`);
  }

  public resetPlayer(): void {
    this.isDriving = false;
    this.player.root.visible = true;
    if (this.player.contactShadowMesh) this.player.contactShadowMesh.visible = true;
    this.playerPos.set(0, 0, 18);
    this.velocity.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.carPos.set(3.2, 0, 15.5);
    this.carYaw = Math.PI;
    this.carSpeed = 0;
    this.playerCar.root.position.copy(this.carPos);
    this.playerCar.root.rotation.y = this.carYaw;
    this.camYaw = Math.PI;
    this.camPitch = 0.25;
    this.targetCamDistance = 5.6;
    this.health = 100;
    this.stamina = 100;
    this.snapCamera();
  }

  public resetMissions(): void {
    this.level = 1;
    this.xp = 0;
    this.completedLevels.clear();
    this.activeMissionLevel = 1;
    this.missionTimeLeft = ALL_MISSIONS[0].timeLimitSec;
    this.wantedStars = 0;
    this.cash = 200;
    this.savedExists = false;
    this.updateCheckpointVisual();
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.resetPlayer();
    this.emitTelemetryNow();
  }

  private getActiveMission(): LevelMission {
    return ALL_MISSIONS[THREE.MathUtils.clamp(this.activeMissionLevel - 1, 0, ALL_MISSIONS.length - 1)];
  }

  private updateCheckpointVisual(): void {
    const m = this.getActiveMission();
    this.world.checkpointRing.visible = true;
    this.world.checkpointRing.position.set(m.x, 0, m.z);
  }

  private snapCamera(): void {
    this.currentCamDistance = this.targetCamDistance;
    const target = this.isDriving ? this.carPos : this.playerPos;
    const lookY = this.isDriving ? 1.55 : 1.38;
    _lookTarget.set(target.x, target.y + lookY, target.z);
    const horiz = Math.cos(this.camPitch) * this.currentCamDistance;
    const vert = Math.sin(this.camPitch) * this.currentCamDistance;
    this.currentCamPos.set(
      _lookTarget.x - Math.sin(this.camYaw) * horiz,
      Math.max(0.5, _lookTarget.y + vert),
      _lookTarget.z - Math.cos(this.camYaw) * horiz
    );
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(_lookTarget);
  }

  private resize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.homeMode || this.paused) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.sound.unlock();
    this.keys.add(e.code);
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyG') this.triggerHorn();
    if (e.code === 'KeyR') this.resetPlayer();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.isDragging = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (e.pointerType === 'touch') {
      if (this.lookTouchId === null) {
        this.lookTouchId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      return;
    }
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.setPointerCapture?.(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.pointerId !== this.lookTouchId) return;
    } else if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = e.pointerType === 'touch' ? 0.0055 : 0.0046;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.15, 1.12);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (e.pointerId === this.lookTouchId) this.lookTouchId = null;
      return;
    }
    this.isDragging = false;
    this.renderer.domElement.releasePointerCapture?.(e.pointerId);
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targetCamDistance = THREE.MathUtils.clamp(this.targetCamDistance + e.deltaY * 0.004, 3.2, 13.5);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private onContextRestored = (): void => {
    this.callbacks.onContextRestored?.();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
  }

  private collidesWithBuildings(x: number, z: number, radius: number): boolean {
    if (!isPointOnIndiaLand(x, z)) return true;
    for (let i = 0; i < this.world.boxColliders.length; i++) {
      const b = this.world.boxColliders[i];
      if (x + radius > b.minX && x - radius < b.maxX && z + radius > b.minZ && z - radius < b.maxZ) {
        return true;
      }
    }
    return false;
  }

  private stepTrafficLights(dt: number): void {
    this.signalTimer += dt;
    const cycle = this.signalTimer % 18;
    if (cycle < 7) this.signalPhase = 'ns-green';
    else if (cycle < 9) this.signalPhase = 'ns-amber';
    else if (cycle < 16) this.signalPhase = 'ew-green';
    else this.signalPhase = 'ew-amber';

    const tl = this.world.trafficLights;
    tl.nsGreen.emissiveIntensity = this.signalPhase === 'ns-green' ? 2.4 : 0.08;
    tl.nsAmber.emissiveIntensity = this.signalPhase === 'ns-amber' ? 2.4 : 0.08;
    tl.nsRed.emissiveIntensity =
      this.signalPhase === 'ew-green' || this.signalPhase === 'ew-amber' ? 2.4 : 0.08;

    tl.ewGreen.emissiveIntensity = this.signalPhase === 'ew-green' ? 2.4 : 0.08;
    tl.ewAmber.emissiveIntensity = this.signalPhase === 'ew-amber' ? 2.4 : 0.08;
    tl.ewRed.emissiveIntensity =
      this.signalPhase === 'ns-green' || this.signalPhase === 'ns-amber' ? 2.4 : 0.08;
  }

  private stepTraffic(dt: number): void {
    const activePos = this.isDriving ? this.carPos : this.playerPos;

    for (let i = 0; i < this.traffic.length; i++) {
      const car = this.traffic[i];
      const coord = car.axis === 'ns' ? car.pos.z : car.pos.x;
      const redForAxis =
        car.axis === 'ns'
          ? this.signalPhase !== 'ns-green'
          : this.signalPhase !== 'ew-green';

      let shouldStop = false;
      // Stop line just before the crosswalk (~10m..15m before intersection)
      if (redForAxis) {
        if (car.dir === 1 && coord > -15.5 && coord < -10.2) shouldStop = true;
        if (car.dir === -1 && coord < 15.5 && coord > 10.2) shouldStop = true;
      }

      // Yield if player or player's car is right ahead in lane
      const dxP = activePos.x - car.pos.x;
      const dzP = activePos.z - car.pos.z;
      const forwardDot =
        car.axis === 'ns' ? dzP * car.dir : dxP * car.dir;
      const lateralDist = car.axis === 'ns' ? Math.abs(dxP) : Math.abs(dzP);
      if (forwardDot > 1.2 && forwardDot < 8.0 && lateralDist < 2.1) {
        shouldStop = true;
      }

      const targetSpd = shouldStop ? 0 : car.cruiseSpeed;
      car.speed = THREE.MathUtils.lerp(car.speed, targetSpd, 1 - Math.exp(-5.0 * dt));

      if (car.axis === 'ns') {
        car.pos.z += car.speed * car.dir * dt;
        if (car.pos.z > 70) car.pos.z = -70;
        if (car.pos.z < -70) car.pos.z = 70;
      } else {
        car.pos.x += car.speed * car.dir * dt;
        if (car.pos.x > 70) car.pos.x = -70;
        if (car.pos.x < -70) car.pos.x = 70;
      }

      car.rig.root.position.copy(car.pos);
      for (const w of car.rig.wheels) w.rotation.x += (car.speed * dt) / 0.34;
    }
  }

  private stepPoliceCars(dt: number): void {
    this.sirenTimer += dt;
    this.underAttack = false;
    const redOn = Math.floor(this.sirenTimer * 6) % 2 === 0;
    const m = this.getActiveMission();
    const pursuing = !this.homeMode && this.wantedStars > 0;
    const maxChasers = pursuing
      ? Math.min(this.policeCars.length, Math.max(1, this.wantedStars >= 5 ? 4 : this.wantedStars >= 4 ? 3 : this.wantedStars >= 2 ? 2 : 1))
      : 0;

    const chaseSpeed =
      m.difficulty === 'Extreme'
        ? 16.5
        : m.difficulty === 'Hard'
          ? 14.0
          : m.difficulty === 'Medium'
            ? 11.8
            : 9.5;
    const drainRate =
      m.difficulty === 'Extreme' ? 14 : m.difficulty === 'Hard' ? 11 : m.difficulty === 'Medium' ? 8 : 6;

    const targetPos = this.isDriving ? this.carPos : this.playerPos;

    for (let i = 0; i < this.policeCars.length; i++) {
      const pc = this.policeCars[i];
      const shouldChase = i < maxChasers;
      pc.active = shouldChase;

      // Toggle rooftop lightbar red/blue flashers + additive siren bloom halos
      if (pc.rig.policeRedMat && pc.rig.policeBlueMat) {
        if (shouldChase) {
          pc.rig.policeRedMat.emissiveIntensity = redOn ? 2.8 : 0.15;
          pc.rig.policeBlueMat.emissiveIntensity = redOn ? 0.15 : 2.8;
          if (pc.rig.policeRedGlow) pc.rig.policeRedGlow.opacity = redOn ? 0.88 : 0.06;
          if (pc.rig.policeBlueGlow) pc.rig.policeBlueGlow.opacity = redOn ? 0.06 : 0.88;
        } else {
          pc.rig.policeRedMat.emissiveIntensity = 0.25;
          pc.rig.policeBlueMat.emissiveIntensity = 0.25;
          if (pc.rig.policeRedGlow) pc.rig.policeRedGlow.opacity = 0.12;
          if (pc.rig.policeBlueGlow) pc.rig.policeBlueGlow.opacity = 0.12;
        }
      }

      const goalX = shouldChase ? targetPos.x : pc.homeX;
      const goalZ = shouldChase ? targetPos.z : pc.homeZ;
      const dx = goalX - pc.pos.x;
      const dz = goalZ - pc.pos.z;
      const dist = Math.hypot(dx, dz);

      if (shouldChase && dist > 2.6) {
        // Keep cruisers spread nicely instead of stacking
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - pc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pc.yaw += diff * (1 - Math.exp(-3.8 * dt));

        // Teleport closer if very far away so pursuit feels lively across India
        if (dist > 90) {
          const ang = (i / Math.max(1, maxChasers)) * Math.PI * 2;
          const sx = targetPos.x + Math.cos(ang) * 42;
          const sz = targetPos.z + Math.sin(ang) * 42;
          if (isPointOnIndiaLand(sx, sz)) pc.pos.set(sx, 0, sz);
        }

        pc.speed = THREE.MathUtils.lerp(pc.speed, chaseSpeed, 1 - Math.exp(-3.2 * dt));
        const nx = pc.pos.x + Math.sin(pc.yaw) * pc.speed * dt;
        const nz = pc.pos.z + Math.cos(pc.yaw) * pc.speed * dt;
        if (!this.collidesWithBuildings(nx, nz, 1.45)) {
          pc.pos.set(nx, 0, nz);
        } else {
          pc.yaw += dt * 2.4;
          pc.speed *= 0.45;
        }
      } else if (!shouldChase && dist > 1.2) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - pc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        pc.yaw += diff * (1 - Math.exp(-3.0 * dt));
        pc.speed = THREE.MathUtils.lerp(pc.speed, 6.0, 1 - Math.exp(-3.0 * dt));
        const nx = pc.pos.x + Math.sin(pc.yaw) * pc.speed * dt;
        const nz = pc.pos.z + Math.cos(pc.yaw) * pc.speed * dt;
        if (isPointOnIndiaLand(nx, nz)) pc.pos.set(nx, 0, nz);
      } else {
        pc.speed = THREE.MathUtils.lerp(pc.speed, 0, 1 - Math.exp(-5.0 * dt));
      }

      pc.rig.root.position.copy(pc.pos);
      pc.rig.root.rotation.y = pc.yaw;
      for (const w of pc.rig.wheels) w.rotation.x += (pc.speed * dt) / 0.34;

      // Gentle arrest/collision damage when chasing cruiser gets close
      if (shouldChase && dist < 3.4) {
        this.health = Math.max(0, this.health - drainRate * dt);
        this.underAttack = true;
      }
    }

    // Respawn at City Hospital if HP hits 0
    if (this.health <= 0 && !this.homeMode) {
      this.health = 100;
      this.stamina = 100;
      this.wantedStars = 0;
      this.isDriving = false;
      this.carSpeed = 0;
      this.player.root.visible = true;
      if (this.player.contactShadowMesh) this.player.contactShadowMesh.visible = true;
      this.playerPos.set(24, 0, 15);
      this.velocity.set(0, 0, 0);
      this.carPos.set(28, 0, 15);
      this.playerCar.root.position.copy(this.carPos);
      this.missionTimeLeft = m.timeLimitSec;
      this.snapCamera();
      this.callbacks.onDialogue?.(
        'City Hospital',
        'Treated at 24×7 Emergency Care. Wanted stars cleared and timer reset!'
      );
      this.emitTelemetryNow();
    }
  }

  private stepNpcs(dt: number): void {
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      if (npc.pauseTimer > 0) {
        npc.pauseTimer -= dt;
        updatePlayerAnimation(
          npc.rig,
          { horizontalSpeed: 0, maxWalkSpeed: 4, maxRunSpeed: 8, isGrounded: true, verticalVelocity: 0, landingImpulse: 0, dt },
          npc.phaseRef
        );
        continue;
      }
      const target = npc.waypoints[npc.wpIndex];
      const dx = target[0] - npc.pos.x;
      const dz = target[1] - npc.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.7) {
        npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
        npc.pauseTimer = 1.1 + Math.random() * 2.2;
      } else {
        const vx = (dx / dist) * npc.speed;
        const vz = (dz / dist) * npc.speed;
        npc.pos.x += vx * dt;
        npc.pos.z += vz * dt;
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - npc.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        npc.yaw += diff * (1 - Math.exp(-8 * dt));
      }

      npc.rig.root.position.copy(npc.pos);
      npc.rig.model.rotation.y = npc.yaw;
      if (npc.rig.contactShadowMesh) {
        npc.rig.contactShadowMesh.position.set(npc.pos.x, 0.028, npc.pos.z);
      }
      updatePlayerAnimation(
        npc.rig,
        { horizontalSpeed: npc.speed, maxWalkSpeed: 3.6, maxRunSpeed: 7.2, isGrounded: true, verticalVelocity: 0, landingImpulse: 0, dt },
        npc.phaseRef
      );
    }
  }

  private stepPhysics(dt: number): void {
    // Ambient water ripple + normal drift, shoreline foam pulse, cloud drift & Metro Train glide
    this.world.waterTexture.offset.x += dt * 0.03;
    this.world.waterTexture.offset.y += dt * 0.015;
    this.world.waterNormalTexture.offset.x -= dt * 0.025;
    this.world.waterNormalTexture.offset.y += dt * 0.02;
    this.world.foamMat.opacity = 0.30 + Math.sin(this.sirenTimer * 1.4) * 0.14;
    this.world.fountainJet.scale.y = 0.85 + Math.sin(this.sirenTimer * 6.5) * 0.22;
    this.world.cloudsGroup.rotation.y += dt * 0.008;
    this.world.checkpointRing.rotation.y += dt * 0.9;
    this.metroX += this.metroDir * 16.5 * dt;
    if (this.metroX > 62) this.metroDir = -1;
    if (this.metroX < -62) this.metroDir = 1;
    this.world.metroTrain.position.x = this.metroX;

    // Distance-based LOD culling for Indian street micro-details on Low preset (4 GB RAM PC friendly)
    const distFromHub = Math.hypot(this.playerPos.x, this.playerPos.z);
    this.world.microDetailsGroup.visible =
      this.activePreset === 'low' ? distFromHub < 65 : distFromHub < 155;

    // Animated falling rain streaks around camera
    if (this.weather === 'rain') {
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const rd = this.rainDrops[i];
        rd.y -= rd.speed * dt;
        if (rd.y < 0) {
          rd.y = 20 + Math.random() * 6;
          rd.x = cx + (Math.random() - 0.5) * 44;
          rd.z = cz + (Math.random() - 0.5) * 44;
        }
        _rainDummy.position.set(rd.x, rd.y, rd.z);
        _rainDummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _rainDummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Gather inputs
    let inputX = this.virtualInput.moveX;
    let inputZ = this.virtualInput.moveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ -= 1;
    const inputLen = Math.hypot(inputX, inputZ);
    if (inputLen > 1) {
      inputX /= inputLen;
      inputZ /= inputLen;
    }

    let horizSpeed = 0;

    if (this.isDriving) {
      // --- Drivable Vehicle Physics ---
      const brake = this.keys.has('Space');
      const maxFwd = 19.5;
      const maxRev = -7.5;
      if (brake) {
        this.carSpeed = THREE.MathUtils.lerp(this.carSpeed, 0, 1 - Math.exp(-9 * dt));
      } else if (Math.abs(inputZ) > 0.05) {
        const accel = inputZ > 0 ? 12.5 : 10.0;
        this.carSpeed = THREE.MathUtils.clamp(this.carSpeed + inputZ * accel * dt, maxRev, maxFwd);
      } else {
        this.carSpeed = THREE.MathUtils.lerp(this.carSpeed, 0, 1 - Math.exp(-2.8 * dt));
      }

      const steerTarget = -inputX * 0.48;
      this.carSteerAngle = THREE.MathUtils.lerp(this.carSteerAngle, steerTarget, 1 - Math.exp(-10 * dt));
      for (const fp of this.playerCar.frontWheelPivots) fp.rotation.y = this.carSteerAngle;

      if (Math.abs(this.carSpeed) > 0.2) {
        const turnSign = this.carSpeed >= 0 ? 1 : -1;
        this.carYaw += this.carSteerAngle * 3.1 * turnSign * Math.min(1, Math.abs(this.carSpeed) / 6) * dt;
      }

      const nextX = this.carPos.x + Math.sin(this.carYaw) * this.carSpeed * dt;
      const nextZ = this.carPos.z + Math.cos(this.carYaw) * this.carSpeed * dt;
      if (!this.collidesWithBuildings(nextX, nextZ, 1.35)) {
        this.carPos.set(nextX, 0, nextZ);
      } else {
        this.carSpeed *= -0.18;
      }

      this.playerCar.root.position.copy(this.carPos);
      this.playerCar.root.rotation.y = this.carYaw;
      for (const w of this.playerCar.wheels) w.rotation.x += (this.carSpeed * dt) / 0.34;
      const braking = brake || inputZ < -0.1;
      const nightGlow = TIME_CONFIGS[this.timeOfDay].nightFactor > 0.2 ? 0.58 : 0.08;
      for (const tl of this.playerCar.taillightMats) {
        tl.emissiveIntensity = braking ? 2.8 : TIME_CONFIGS[this.timeOfDay].nightFactor > 0.2 ? 1.5 : 0.25;
      }
      for (const tlg of this.playerCar.taillightGlows) {
        tlg.opacity = braking ? 0.78 : nightGlow;
      }

      // Sync hidden player pos to car for minimap & checkpoints
      this.playerPos.copy(this.carPos);
      this.playerYaw = this.carYaw;
      horizSpeed = Math.abs(this.carSpeed);
      this.currentState = 'Driving';

      // Gentle auto-follow camera behind moving vehicle unless user drags
      if (!this.isDragging && Math.abs(this.carSpeed) > 1.2) {
        const targetCamYaw = this.carYaw;
        let diff = targetCamYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * (1 - Math.exp(-3.8 * dt));
      }
      this.stamina = Math.min(100, this.stamina + 20 * dt);
    } else {
      // --- Third-Person On-Foot Movement ---
      const wantsRun = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.run;
      const isRunning = wantsRun && inputLen > 0.05 && this.stamina > 3;
      if (isRunning) this.stamina = Math.max(0, this.stamina - 18 * dt);
      else this.stamina = Math.min(100, this.stamina + 14 * dt);

      const wantsJump = this.keys.has('Space') || this.virtualInput.jumpPressed;
      this.virtualInput.jumpPressed = false;

      _camForward.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw)).normalize();
      _camRight.crossVectors(_camForward, _upVec).normalize();
      _moveDir.set(0, 0, 0).addScaledVector(_camForward, inputZ).addScaledVector(_camRight, inputX);
      if (_moveDir.lengthSq() > 0.0001) _moveDir.normalize();

      const targetSpeed = (isRunning ? RUN_SPEED : WALK_SPEED) * Math.min(1, inputLen);
      const blend = 1 - Math.exp(-(inputLen > 0.05 ? 14 : 16) * dt);
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, _moveDir.x * targetSpeed, blend);
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, _moveDir.z * targetSpeed, blend);

      horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (inputLen > 0.05) {
        const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-TURN_SPEED * dt));
      }

      if (wantsJump && this.isGrounded) {
        this.velocity.y = JUMP_VELOCITY;
        this.isGrounded = false;
      }
      this.velocity.y -= GRAVITY * dt;

      const r = this.player.radius;
      let nextX = this.playerPos.x + this.velocity.x * dt;
      let nextZ = this.playerPos.z + this.velocity.z * dt;
      if (this.collidesWithBuildings(nextX, this.playerPos.z, r)) nextX = this.playerPos.x;
      if (this.collidesWithBuildings(nextX, nextZ, r)) nextZ = this.playerPos.z;
      this.playerPos.x = nextX;
      this.playerPos.z = nextZ;

      const wasGrounded = this.isGrounded;
      const floorY = this.world.getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
      this.playerPos.y += this.velocity.y * dt;
      if (this.playerPos.y <= floorY) {
        if (!wasGrounded && this.velocity.y < -3.2) {
          this.landingImpulse = THREE.MathUtils.clamp(-this.velocity.y / 12, 0.25, 0.9);
        }
        this.playerPos.y = floorY;
        this.velocity.y = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
      this.landingImpulse = Math.max(0, this.landingImpulse - dt * 4.5);

      this.player.root.position.copy(this.playerPos);
      this.player.model.rotation.y = this.playerYaw;
      this.currentState = updatePlayerAnimation(
        this.player,
        {
          horizontalSpeed: horizSpeed,
          maxWalkSpeed: WALK_SPEED,
          maxRunSpeed: RUN_SPEED,
          isGrounded: this.isGrounded,
          verticalVelocity: this.velocity.y,
          landingImpulse: this.landingImpulse,
          dt,
        },
        this.phaseRef
      );

      if (this.player.contactShadowMesh) {
        const hAbove = Math.max(0, this.playerPos.y - floorY);
        this.player.contactShadowMesh.position.set(this.playerPos.x, floorY + 0.02, this.playerPos.z);
        const s = THREE.MathUtils.clamp(1 - hAbove * 0.14, 0.52, 1.0);
        this.player.contactShadowMesh.scale.set(s, s, 1);
      }
    }

    // Active Mission Countdown Timer & Checkpoint Completion
    if (!this.homeMode) {
      const m = this.getActiveMission();
      this.missionTimeLeft = Math.max(0, this.missionTimeLeft - dt);
      if (this.missionTimeLeft <= 0) {
        this.missionTimeLeft = m.timeLimitSec;
        this.wantedStars = m.wantedStars;
        this.callbacks.onDialogue?.(
          'Mission Failed',
          `Time ran out on Lv.${m.level} (${m.title}). Timer reset — try again!`
        );
      } else {
        const distM = Math.hypot(this.playerPos.x - m.x, this.playerPos.z - m.z);
        if (distM < 5.0) {
          this.cash += m.cashReward;
          this.xp += m.xpReward;
          this.completedLevels.add(m.level);

          let leveledUp = false;
          while (this.level < 100) {
            const need = getXpForNextLevel(this.level);
            if (need <= 0 || this.xp < need) break;
            this.xp -= need;
            this.level += 1;
            leveledUp = true;
          }
          this.sound.playLevelComplete();
          if (leveledUp) {
            const rank = getRankForLevel(this.level);
            this.callbacks.onLevelUp?.(this.level, rank.name);
          }

          this.wantedStars = 0;
          const nextLevel = m.level < 100 ? m.level + 1 : 100;
          this.activeMissionLevel = nextLevel;
          const nextM = this.getActiveMission();
          this.missionTimeLeft = nextM.timeLimitSec;
          this.updateCheckpointVisual();
          this.saveGameQuiet();

          this.callbacks.onDialogue?.(
            `Level ${m.level} Complete!`,
            `+₹${m.cashReward} · +${m.xpReward} XP. Next: Lv.${nextM.level} ${nextM.title}`
          );
          this.emitTelemetryNow();
        }
      }
    }

    // Compute contextual `E` interaction prompt
    if (this.isDriving) {
      this.currentPrompt = { kind: 'vehicle', label: 'Exit vehicle' };
    } else {
      const distCar = Math.hypot(this.playerPos.x - this.carPos.x, this.playerPos.z - this.carPos.z);
      if (distCar < 3.6) {
        this.currentPrompt = { kind: 'vehicle', label: 'Drive sedan' };
      } else {
        let found: InteractionPrompt | null = null;
        for (const npc of this.npcs) {
          if (Math.hypot(this.playerPos.x - npc.pos.x, this.playerPos.z - npc.pos.z) < 2.8) {
            found = { kind: 'npc', label: `Talk to ${npc.name}`, id: npc.name };
            break;
          }
        }
        if (!found) {
          for (const lm of this.world.landmarks) {
            if (Math.hypot(this.playerPos.x - lm.x, this.playerPos.z - lm.z) < lm.radius) {
              found = { kind: 'landmark', label: lm.promptText, id: lm.id };
              break;
            }
          }
        }
        this.currentPrompt = found;
      }
    }

    // Soft footsteps while walking/running on foot
    if (!this.isDriving && this.isGrounded && horizSpeed > 1.4) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.sound.playFootstep();
        this.footstepTimer = horizSpeed > 5.8 ? 0.30 : 0.44;
      }
    } else {
      this.footstepTimer = 0.1;
    }

    // Update sound effects (including live distance-scaled police siren!)
    let nearestPoliceDist = 999;
    let policeChasing = false;
    for (const pc of this.policeCars) {
      if (pc.active) {
        policeChasing = true;
        const d = Math.hypot(pc.pos.x - this.playerPos.x, pc.pos.z - this.playerPos.z);
        if (d < nearestPoliceDist) nearestPoliceDist = d;
      }
    }
    this.sound.update(
      this.isDriving,
      Math.abs(this.carSpeed),
      this.weather === 'rain',
      policeChasing,
      nearestPoliceDist
    );

    // Follow camera damping
    const focus = this.isDriving ? this.carPos : this.playerPos;
    const camSmooth = 1 - Math.exp(-9.5 * dt);
    this.currentCamDistance = THREE.MathUtils.lerp(this.currentCamDistance, this.targetCamDistance, camSmooth);
    const horiz = Math.cos(this.camPitch) * this.currentCamDistance;
    const vert = Math.sin(this.camPitch) * this.currentCamDistance;
    _lookTarget.set(focus.x, focus.y + (this.isDriving ? 1.55 : 1.38), focus.z);
    _targetCamPos.set(
      _lookTarget.x - Math.sin(this.camYaw) * horiz,
      Math.max(0.55, _lookTarget.y + vert),
      _lookTarget.z - Math.cos(this.camYaw) * horiz
    );
    this.currentCamPos.lerp(_targetCamPos, camSmooth);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(_lookTarget);

    // Dynamic FOV cue for speed
    const targetFov = this.isDriving ? 56 + Math.min(horizSpeed * 0.75, 13) : horizSpeed > 5.5 ? 61 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Keep directional sun shadow frustum near focus
    const cfg = TIME_CONFIGS[this.timeOfDay];
    this.sunLight.position.set(focus.x + cfg.sunPos[0] * 0.55, cfg.sunPos[1], focus.z + cfg.sunPos[2] * 0.55);
    this.sunLight.target.position.set(focus.x, 0, focus.z);
    this.sunLight.target.updateMatrixWorld();

    // Push throttled telemetry (~10 Hz)
    const now = performance.now();
    if (this.callbacks.onTelemetry && now - this.lastTelemetryTime > 100) {
      this.lastTelemetryTime = now;
      this.emitTelemetry(horizSpeed);
    }
  }

  private emitTelemetryNow(): void {
    if (!this.callbacks.onTelemetry) return;
    this.lastTelemetryTime = performance.now();
    const speed = this.isDriving ? Math.abs(this.carSpeed) : Math.hypot(this.velocity.x, this.velocity.z);
    this.emitTelemetry(speed);
  }

  private emitTelemetry(horizSpeed: number): void {
    if (!this.callbacks.onTelemetry) return;
    const m = this.getActiveMission();
    const rank = getRankForLevel(this.level);
    this.callbacks.onTelemetry({
      speed: horizSpeed,
      speedKmh: Math.round(horizSpeed * 3.6),
      state: this.currentState,
      isGrounded: this.isGrounded,
      isDriving: this.isDriving,
      posX: this.playerPos.x,
      posY: this.playerPos.y,
      posZ: this.playerPos.z,
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      cash: Math.round(this.cash),
      level: this.level,
      xp: Math.round(this.xp),
      xpToNext: getXpForNextLevel(this.level),
      rankName: rank.name,
      rankColor: rank.color,
      wantedStars: this.wantedStars,
      activeMission: m,
      missionTimeLeft: Math.ceil(this.missionTimeLeft),
      missionDistanceM: Math.round(Math.hypot(this.playerPos.x - m.x, this.playerPos.z - m.z)),
      underAttack: this.underAttack,
      completedCount: this.completedLevels.size,
      completedLevels: Array.from(this.completedLevels),
      homeMode: this.homeMode,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      regionName: getRegionLabel(this.playerPos.x, this.playerPos.z),
      signalLabel:
        this.signalPhase === 'ns-green'
          ? 'N-S Green'
          : this.signalPhase === 'ns-amber'
            ? 'N-S Amber'
            : this.signalPhase === 'ew-green'
              ? 'E-W Green'
              : 'E-W Amber',
      prompt: this.homeMode ? null : this.currentPrompt,
      minimap: {
        rects: this.world.minimapRects,
        playerX: this.playerPos.x,
        playerZ: this.playerPos.z,
        playerYaw: this.playerYaw,
        carX: this.carPos.x,
        carZ: this.carPos.z,
        npcs: this.npcs.map((n) => ({ x: n.pos.x, z: n.pos.z })),
        traffic: this.traffic.map((t) => ({ x: t.pos.x, z: t.pos.z })),
        police: this.policeCars.map((p) => ({ x: p.pos.x, z: p.pos.z, chasing: p.active })),
        missionX: m.x,
        missionZ: m.z,
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = now;

    if (!this.paused) {
      this.stepTrafficLights(dt);
      this.stepTraffic(dt);
      this.stepNpcs(dt);
      if (this.homeMode) {
        this.world.waterTexture.offset.x += dt * 0.03;
        this.world.waterTexture.offset.y += dt * 0.015;
        this.world.waterNormalTexture.offset.x -= dt * 0.025;
        this.world.waterNormalTexture.offset.y += dt * 0.02;
        this.world.foamMat.opacity = 0.30 + Math.sin(this.sirenTimer * 1.4) * 0.14;
        this.world.fountainJet.scale.y = 0.85 + Math.sin(this.sirenTimer * 6.5) * 0.22;
        this.world.microDetailsGroup.visible = true;
        this.world.cloudsGroup.rotation.y += dt * 0.008;
        this.world.checkpointRing.rotation.y += dt * 0.9;
        this.metroX += this.metroDir * 16.5 * dt;
        if (this.metroX > 62) this.metroDir = -1;
        if (this.metroX < -62) this.metroDir = 1;
        this.world.metroTrain.position.x = this.metroX;
        this.homeOrbitAngle += dt * 0.14;
        const r = 40;
        this.camera.position.set(
          Math.sin(this.homeOrbitAngle) * r,
          17 + Math.sin(this.homeOrbitAngle * 0.6) * 2.5,
          Math.cos(this.homeOrbitAngle) * r + 4
        );
        this.camera.lookAt(0, 3.2, 6);
        this.stepPoliceCars(dt);
        if (this.callbacks.onTelemetry && now - this.lastTelemetryTime > 250) {
          this.lastTelemetryTime = now;
          this.emitTelemetry(0);
        }
      } else {
        this.stepPoliceCars(dt);
        this.stepPhysics(dt);
      }
    }
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = window.requestAnimationFrame(this.tick);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.unbindEvents();
    this.sound.dispose();
    this.player.dispose();
    this.playerCar.dispose();
    this.npcs.forEach((n) => n.rig.dispose());
    this.traffic.forEach((t) => t.rig.dispose());
    this.policeCars.forEach((p) => p.rig.dispose());
    this.rainMesh.geometry.dispose();
    (this.rainMesh.material as THREE.Material).dispose();
    this.world.dispose();
    this.textures.dispose();
    this.envTarget.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
