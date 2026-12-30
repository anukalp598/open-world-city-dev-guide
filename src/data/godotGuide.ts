export interface GuideStep {
  id: string;
  number: string;
  title: string;
  summary: string;
  details: string[];
  pathHint?: string;
  tip?: string;
  table?: { label: string; value: string; note: string }[];
}

export interface FolderEntry {
  name: string;
  path: string;
  kind: 'folder' | 'file';
  status: 'Milestone 1' | 'Phase 3–4' | 'Phase 5–8' | 'Phase 9–12';
  purpose: string;
  depth: number;
}

export interface CodeAsset {
  id: string;
  title: string;
  path: string;
  language: string;
  description: string;
  code: string;
}

export const MILESTONE_STEPS: GuideStep[] = [
  {
    id: 'step-1',
    number: '01',
    title: 'Check hardware requirements & tool scope',
    summary:
      'Keep your PC fast and responsive with 4 GB RAM and AMD Radeon integrated graphics by installing only Godot 4 right now.',
    details: [
      'Skip Blender, Meshy AI, Tripo AI, and Mixamo until Phase 3–4. You need zero extra downloads to build Milestone 1.',
      'Always use the Standard GDScript build of Godot 4 (not the .NET / C# edition). It uses ~120 MB of storage and far less RAM.',
      'Choose the Compatibility renderer (OpenGL 3.3). It runs smoothly on AMD Radeon integrated graphics and exports cleanly to Android devices.',
      'Save all texture experiments and large HDR files for Phase 5 so Milestone 1 compiles and opens in under 2 seconds.',
    ],
    table: [
      { label: 'Target PC', value: '4 GB RAM · Radeon iGPU', note: 'Compatibility renderer avoids Vulkan overhead' },
      { label: 'Storage', value: '~120 MB installed', note: 'Leaves 250+ GB free on your SSD' },
      { label: 'Language', value: 'GDScript only', note: 'Fastest for beginners & Android export' },
      { label: 'Target Milestone', value: 'Walk · Run · Jump · Cam', note: 'One complete testable loop before Phase 3' },
    ],
  },
  {
    id: 'step-2',
    number: '02',
    title: 'Create the OpenWorldCity folder architecture',
    summary:
      'Inside Godot’s FileSystem dock (res://), create the modular folder structure now so later phases drop straight into place.',
    details: [
      'Open Project Manager → New Project, name it OpenWorldCity, and pick an easy folder path such as C:/Projects/OpenWorldCity.',
      'Right-click res:// in the bottom-left FileSystem dock and choose Create New → Folder to add each directory listed in the Architecture tab.',
      'Do not fill future folders yet. Empty folders keep the project lightweight while guaranteeing clean imports later.',
    ],
    pathHint: 'res://scenes/, res://scripts/, res://assets/, res://ui/, res://documentation/',
  },
  {
    id: 'step-3',
    number: '03',
    title: 'Install Godot 4 & configure Compatibility renderer',
    summary:
      'Download Godot 4.x Standard from godotengine.org, unzip it (no installer needed), and verify low-end graphics settings.',
    details: [
      'In the New Project wizard, select "Compatibility" under Renderer. This uses OpenGL ES 3.0 / WebGL 2 for both Windows and Android.',
      'Open Project → Project Settings → General → Rendering → Anti Aliasing and keep MSAA 3D disabled (or 2x on Medium/High).',
      'Under Rendering → Shadows, keep Directional Shadow Size at 1024 (Medium) or 512 (Low) so integrated graphics stays cool.',
      'Under Display → Window, set Viewport Width to 1280 and Height to 720 for comfortable testing on a 4 GB RAM laptop.',
    ],
    tip: 'If the Godot editor feels slightly warm or slow, open Editor → Editor Settings → Interface → Editor and set Update Continuously off.',
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Create the Main scene',
    summary:
      'Build the starting world container that holds lighting, sky, ground, and the instanced Player scene.',
    details: [
      'Click Scene → New Scene → 3D Scene. Rename the root Node3D to "Main".',
      'Add a child DirectionalLight3D named "SunLight". Rotate X to -48°, Y to 38°, enable Shadow → Enabled, and set Color to warm afternoon sunlight (#fff0d4).',
      'Add a child WorldEnvironment named "WorldEnvironment". In the Inspector create a new Environment resource → Background Mode: Sky → Sky Material: ProceduralSkyMaterial.',
      'Save the scene as res://scenes/world/main.tscn (Ctrl+S), then press F6 to verify it opens cleanly.',
    ],
    pathHint: 'res://scenes/world/main.tscn',
  },
  {
    id: 'step-5',
    number: '05',
    title: 'Create the Ground with collision',
    summary:
      'Give the player a solid 90×90 meter test ground plus a couple of simple step blocks to verify jumping and collisions.',
    details: [
      'Right-click Main → Add Child Node → StaticBody3D. Rename it "Ground".',
      'Add a child MeshInstance3D under Ground. Set Mesh to BoxMesh with Size: X=92, Y=0.2, Z=92.',
      'Add a StandardMaterial3D to the BoxMesh: Albedo Color #b9b1a3 (warm concrete) and Roughness 0.88.',
      'Add a child CollisionShape3D under Ground. Set Shape to BoxShape3D with Size: X=92, Y=0.2, Z=92.',
      'Move Ground Transform Position Y to -0.1 so the top walking surface sits at exactly Y = 0.0.',
    ],
    tip: 'Always match MeshInstance3D Size and CollisionShape3D Size identically so the player never sinks or floats.',
  },
  {
    id: 'step-6',
    number: '06',
    title: 'Create the third-person Player scene',
    summary:
      'Separate the Player into a reusable scene so you can drop it into any future neighbourhood or mission level.',
    details: [
      'Create a new scene with root node CharacterBody3D named "Player".',
      'Add a CollisionShape3D child → Shape: CapsuleShape3D (Radius 0.34, Height 1.76). Set Position Y to 0.88 so the bottom touches the floor.',
      'Add a Node3D child named "Visuals". Put your character mesh inside Visuals (start with a simple capsule or layered body blocks; swap in a Mixamo model in Phase 4).',
      'Add a Node3D child named "CameraPivot" positioned at Y = 1.45 (eye/shoulder height).',
      'Save as res://scenes/player/player.tscn, then instance it inside Main at Position (0, 0.05, 12).',
    ],
    pathHint: 'res://scenes/player/player.tscn',
  },
  {
    id: 'step-7',
    number: '07',
    title: 'Attach player movement script',
    summary:
      'Add smooth camera-relative walking, sprinting, jumping, gravity, and character turning with beginner-friendly GDScript.',
    details: [
      'Copy player.gd from the GDScript tab and save it at res://scripts/player/player.gd.',
      'Select the root Player (CharacterBody3D) node and attach player.gd via the Scroll/Attach Script icon.',
      'Notice the @export variables in the Inspector: walk_speed (4.2), run_speed (7.8), jump_velocity (6.9), gravity (18.0). You can tune game feel without editing code.',
    ],
    pathHint: 'res://scripts/player/player.gd',
  },
  {
    id: 'step-8',
    number: '08',
    title: 'Add the SpringArm3D following camera',
    summary:
      'Prevent the camera from clipping through walls later by mounting Camera3D on a SpringArm3D inside CameraPivot.',
    details: [
      'Under Player → CameraPivot, add a SpringArm3D named "SpringArm3D". Set Spring Length to 5.4 and Margin to 0.25.',
      'Under SpringArm3D, add a Camera3D named "Camera3D". Leave its transform at (0, 0, 0) so the spring arm pushes it smoothly behind the player.',
      'Copy camera_rig.gd from the GDScript tab, save to res://scripts/player/camera_rig.gd, and attach it to CameraPivot.',
      'Test mouse look, vertical pitch clamping, and scroll-wheel zoom (3.0m–11.0m).',
    ],
    pathHint: 'res://scripts/player/camera_rig.gd',
  },
  {
    id: 'step-9',
    number: '09',
    title: 'Configure PC keyboard Input Map actions',
    summary:
      'Bind named actions instead of hardcoding keys so Android touch buttons can trigger the exact same movement later.',
    details: [
      'Open Project → Project Settings → Input Map. Type each action name below, press Add, then click the + icon to bind keys.',
      'Press Esc during gameplay to release the mouse cursor while testing on Windows.',
    ],
    table: [
      { label: 'move_forward', value: 'W / Up Arrow', note: 'Forward relative to camera' },
      { label: 'move_backward', value: 'S / Down Arrow', note: 'Back toward camera' },
      { label: 'move_left', value: 'A / Left Arrow', note: 'Strafe left relative to camera' },
      { label: 'move_right', value: 'D / Right Arrow', note: 'Strafe right relative to camera' },
      { label: 'run', value: 'Shift', note: 'Sprint speed (7.8 m/s)' },
      { label: 'jump', value: 'Space', note: 'Jump when grounded' },
    ],
  },
  {
    id: 'step-10',
    number: '10',
    title: 'Run & verify Milestone 1 checklist',
    summary:
      'Press F5 in Godot (select main.tscn as the Main Scene when prompted) and verify every core mechanic before Phase 3.',
    details: [
      'Confirm the player stands cleanly on top of the ground with zero sinking or floating.',
      'Hold W/A/S/D and confirm movement always follows the direction the camera is facing.',
      'Hold Shift while moving and verify noticeably faster running speed.',
      'Press Space to jump, confirm smooth fall back to the floor, and verify you cannot double-jump mid-air.',
      'Drag the mouse / orbit camera and scroll the mouse wheel to zoom smoothly in and out.',
      'Once all 5 checks pass, Milestone 1 is complete — do not move ahead until any errors in Godot’s Debugger panel are zero.',
    ],
    tip: 'Next Phase (Phase 3): Build one small Indian residential neighbourhood block with modular concrete buildings, wide asphalt road, black-and-ochre kerbs, and streetlights.',
  },
];

export const FOLDER_TREE: FolderEntry[] = [
  { name: 'OpenWorldCity/', path: 'res://', kind: 'folder', status: 'Milestone 1', purpose: 'Godot 4 project root directory', depth: 0 },
  { name: 'project.godot', path: 'res://project.godot', kind: 'file', status: 'Milestone 1', purpose: 'Engine config, Compatibility renderer & Input Map', depth: 1 },
  { name: 'scenes/', path: 'res://scenes/', kind: 'folder', status: 'Milestone 1', purpose: 'Reusable Godot scene trees (.tscn)', depth: 1 },
  { name: 'player/', path: 'res://scenes/player/', kind: 'folder', status: 'Milestone 1', purpose: 'Player character & camera rig scene', depth: 2 },
  { name: 'player.tscn', path: 'res://scenes/player/player.tscn', kind: 'file', status: 'Milestone 1', purpose: 'CharacterBody3D + Capsule + Visuals + SpringArm3D', depth: 3 },
  { name: 'world/', path: 'res://scenes/world/', kind: 'folder', status: 'Milestone 1', purpose: 'Main world & future city district chunks', depth: 2 },
  { name: 'main.tscn', path: 'res://scenes/world/main.tscn', kind: 'file', status: 'Milestone 1', purpose: 'Milestone 1 test ground, sun, sky & instanced Player', depth: 3 },
  { name: 'vehicles/', path: 'res://scenes/vehicles/', kind: 'folder', status: 'Phase 5–8', purpose: 'Civilian car scenes (VehicleBody3D)', depth: 2 },
  { name: 'npc/', path: 'res://scenes/npc/', kind: 'folder', status: 'Phase 5–8', purpose: 'Pedestrians & traffic AI agents', depth: 2 },
  { name: 'missions/', path: 'res://scenes/missions/', kind: 'folder', status: 'Phase 9–12', purpose: 'Objective zones, checkpoints & triggers', depth: 2 },
  { name: 'ui/', path: 'res://scenes/ui/', kind: 'folder', status: 'Phase 9–12', purpose: 'HUD, minimap, pause, settings & Android touch controls', depth: 2 },
  { name: 'scripts/', path: 'res://scripts/', kind: 'folder', status: 'Milestone 1', purpose: 'Modular GDScript game logic', depth: 1 },
  { name: 'player/', path: 'res://scripts/player/', kind: 'folder', status: 'Milestone 1', purpose: 'Third-person movement & camera scripts', depth: 2 },
  { name: 'player.gd', path: 'res://scripts/player/player.gd', kind: 'file', status: 'Milestone 1', purpose: 'Walk, run, jump, gravity & smooth turning', depth: 3 },
  { name: 'camera_rig.gd', path: 'res://scripts/player/camera_rig.gd', kind: 'file', status: 'Milestone 1', purpose: 'Mouse/touch orbit camera & scroll zoom', depth: 3 },
  { name: 'systems/', path: 'res://scripts/systems/', kind: 'folder', status: 'Milestone 1', purpose: 'Graphics presets, save/load & input helpers', depth: 2 },
  { name: 'graphics_settings.gd', path: 'res://scripts/systems/graphics_settings.gd', kind: 'file', status: 'Milestone 1', purpose: 'LOW / MEDIUM / HIGH presets for PC & Android', depth: 3 },
  { name: 'vehicles/', path: 'res://scripts/vehicles/', kind: 'folder', status: 'Phase 5–8', purpose: 'Driving physics & enter/exit logic', depth: 2 },
  { name: 'npc/', path: 'res://scripts/npc/', kind: 'folder', status: 'Phase 5–8', purpose: 'State machines & road waypoint AI', depth: 2 },
  { name: 'world/', path: 'res://scripts/world/', kind: 'folder', status: 'Phase 5–8', purpose: 'Day-night cycle, weather & chunk streaming', depth: 2 },
  { name: 'missions/', path: 'res://scripts/missions/', kind: 'folder', status: 'Phase 9–12', purpose: 'Quest state, objectives & dialogue flow', depth: 2 },
  { name: 'assets/', path: 'res://assets/', kind: 'folder', status: 'Phase 3–4', purpose: 'Imported 3D models, PBR textures & audio', depth: 1 },
  { name: 'characters/', path: 'res://assets/characters/', kind: 'folder', status: 'Phase 3–4', purpose: 'Optimized low-poly player & NPC meshes', depth: 2 },
  { name: 'buildings/', path: 'res://assets/buildings/', kind: 'folder', status: 'Phase 3–4', purpose: 'Modular Indian apartments, shops & kiosks', depth: 2 },
  { name: 'vehicles/', path: 'res://assets/vehicles/', kind: 'folder', status: 'Phase 5–8', purpose: 'Sedan, hatchback & auto-rickshaw models', depth: 2 },
  { name: 'textures/', path: 'res://assets/textures/', kind: 'folder', status: 'Phase 3–4', purpose: '512–1024px concrete, asphalt, brick & grass maps', depth: 2 },
  { name: 'materials/', path: 'res://assets/materials/', kind: 'folder', status: 'Phase 5–8', purpose: 'Shared StandardMaterial3D presets', depth: 2 },
  { name: 'animations/', path: 'res://assets/animations/', kind: 'folder', status: 'Phase 3–4', purpose: 'Mixamo idle, walk, run & jump clips', depth: 2 },
  { name: 'audio/', path: 'res://assets/audio/', kind: 'folder', status: 'Phase 5–8', purpose: 'Footsteps, engine hum & city ambience', depth: 2 },
  { name: 'environment/', path: 'res://assets/environment/', kind: 'folder', status: 'Phase 3–4', purpose: 'Streetlights, bollards, neem trees & signs', depth: 2 },
  { name: 'ui/', path: 'res://ui/', kind: 'folder', status: 'Phase 9–12', purpose: 'Fonts, icons & touch joystick sprites', depth: 1 },
  { name: 'documentation/', path: 'res://documentation/', kind: 'folder', status: 'Milestone 1', purpose: 'Phase notes, budgets & testing checklists', depth: 1 },
];

export const CODE_ASSETS: CodeAsset[] = [
  {
    id: 'player-gd',
    title: 'player.gd',
    path: 'res://scripts/player/player.gd',
    language: 'GDScript',
    description:
      'Complete Milestone 1 CharacterBody3D controller with camera-relative movement, smooth character rotation, sprint, jump, gravity, and Android virtual joystick hooks.',
    code: `extends CharacterBody3D
## OpenWorldCity — Milestone 1 Third-Person Player Controller
## Attach this script to the root Player (CharacterBody3D) node in:
## res://scenes/player/player.tscn

@export_group("Movement")
@export var walk_speed: float = 4.2
@export var run_speed: float = 7.8
@export var acceleration: float = 14.0
@export var friction: float = 16.0
@export var turn_speed: float = 12.0

@export_group("Jumping & Gravity")
@export var jump_velocity: float = 6.9
@export var gravity: float = 18.0

# Node references (must match the names in player.tscn)
@onready var visuals: Node3D = $Visuals
@onready var camera_pivot: Node3D = $CameraPivot

# Optional inputs filled by Android touch controls in Phase 10
var touch_move_input: Vector2 = Vector2.ZERO
var touch_run: bool = false
var touch_jump_requested: bool = false


func _physics_process(delta: float) -> void:
	# 1. Apply gravity whenever the player is in the air
	if not is_on_floor():
		velocity.y -= gravity * delta

	# 2. Read jump from keyboard OR touch button
	var wants_jump := Input.is_action_just_pressed("jump") or touch_jump_requested
	touch_jump_requested = false
	if wants_jump and is_on_floor():
		velocity.y = jump_velocity

	# 3. Combine keyboard Input Map with optional Android joystick
	var input_dir: Vector2 = Input.get_vector(
		"move_left",
		"move_right",
		"move_forward",
		"move_backward"
	)
	if touch_move_input.length() > 0.05:
		input_dir = touch_move_input.limit_length(1.0)

	# 4. Build movement direction relative to the camera's Y rotation
	var cam_basis: Basis = camera_pivot.global_transform.basis
	var forward: Vector3 = Vector3(cam_basis.z.x, 0.0, cam_basis.z.z).normalized()
	var right: Vector3 = Vector3(cam_basis.x.x, 0.0, cam_basis.x.z).normalized()
	var direction: Vector3 = (right * input_dir.x + forward * input_dir.y)
	if direction.length() > 0.001:
		direction = direction.normalized()

	# 5. Choose walk or run speed
	var is_running: bool = Input.is_action_pressed("run") or touch_run
	var target_speed: float = run_speed if is_running else walk_speed

	# 6. Smoothly accelerate or slow down on the ground
	if direction.length() > 0.05:
		velocity.x = lerp(velocity.x, direction.x * target_speed, 1.0 - exp(-acceleration * delta))
		velocity.z = lerp(velocity.z, direction.z * target_speed, 1.0 - exp(-acceleration * delta))

		# Turn the character model smoothly toward movement direction
		var target_yaw: float = atan2(direction.x, direction.z)
		visuals.rotation.y = lerp_angle(visuals.rotation.y, target_yaw, 1.0 - exp(-turn_speed * delta))
	else:
		velocity.x = lerp(velocity.x, 0.0, 1.0 - exp(-friction * delta))
		velocity.z = lerp(velocity.z, 0.0, 1.0 - exp(-friction * delta))

	# 7. Move the body and slide along walls/ground
	move_and_slide()
`,
  },
  {
    id: 'camera-rig-gd',
    title: 'camera_rig.gd',
    path: 'res://scripts/player/camera_rig.gd',
    language: 'GDScript',
    description:
      'Smooth third-person orbit & zoom script attached to CameraPivot (parent of SpringArm3D -> Camera3D). Supports PC mouse look, scroll zoom, and Android swipe drag.',
    code: `extends Node3D
## OpenWorldCity — Milestone 1 Third-Person Camera Rig
## Attach to CameraPivot (Node3D) inside res://scenes/player/player.tscn
## Expected children: SpringArm3D -> Camera3D

@export_group("Orbit")
@export var mouse_sensitivity: float = 0.004
@export var touch_sensitivity: float = 0.0055
@export var min_pitch_deg: float = -12.0
@export var max_pitch_deg: float = 65.0

@export_group("Zoom")
@export var min_zoom: float = 3.0
@export var max_zoom: float = 11.0
@export var zoom_step: float = 0.65
@export var zoom_smooth: float = 10.0

@onready var spring_arm: SpringArm3D = $SpringArm3D

var _yaw: float = 0.0
var _pitch: float = deg_to_rad(-16.0)
var _target_zoom: float = 5.4
var _dragging: bool = false


func _ready() -> void:
	spring_arm.spring_length = _target_zoom
	_yaw = rotation.y
	_apply_rotation()


func _unhandled_input(event: InputEvent) -> void:
	# Hold mouse button on PC (or swipe on Android) to orbit the camera
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_LEFT or event.button_index == MOUSE_BUTTON_RIGHT:
			_dragging = event.pressed
		elif event.pressed and event.button_index == MOUSE_BUTTON_WHEEL_UP:
			_target_zoom = clamp(_target_zoom - zoom_step, min_zoom, max_zoom)
		elif event.pressed and event.button_index == MOUSE_BUTTON_WHEEL_DOWN:
			_target_zoom = clamp(_target_zoom + zoom_step, min_zoom, max_zoom)

	elif event is InputEventMouseMotion and _dragging:
		_yaw -= event.relative.x * mouse_sensitivity
		_pitch = clamp(
			_pitch - event.relative.y * mouse_sensitivity,
			deg_to_rad(max_pitch_deg) * -1.0,
			deg_to_rad(min_pitch_deg) * -1.0
		)
		_apply_rotation()

	elif event is InputEventScreenDrag:
		_yaw -= event.relative.x * touch_sensitivity
		_pitch = clamp(
			_pitch - event.relative.y * touch_sensitivity,
			deg_to_rad(max_pitch_deg) * -1.0,
			deg_to_rad(min_pitch_deg) * -1.0
		)
		_apply_rotation()


func _process(delta: float) -> void:
	spring_arm.spring_length = lerp(
		spring_arm.spring_length,
		_target_zoom,
		1.0 - exp(-zoom_smooth * delta)
	)


func _apply_rotation() -> void:
	rotation.y = _yaw
	spring_arm.rotation.x = _pitch
`,
  },
  {
    id: 'graphics-gd',
    title: 'graphics_settings.gd',
    path: 'res://scripts/systems/graphics_settings.gd',
    language: 'GDScript',
    description:
      'Reusable LOW / MEDIUM / HIGH preset switcher tuned for a 4 GB RAM AMD Radeon Windows PC and mid-range Android phones.',
    code: `extends Node
## OpenWorldCity — Low / Medium / High Graphics Presets
## Add as an Autoload (Project Settings -> Globals -> Autoload) when ready.

enum Preset { LOW, MEDIUM, HIGH }

var current_preset: Preset = Preset.LOW


func apply_preset(preset: Preset, sun: DirectionalLight3D, world_env: WorldEnvironment) -> void:
	current_preset = preset
	var vp := get_viewport()

	match preset:
		Preset.LOW:
			# Best for 4 GB RAM + Radeon integrated graphics & budget Android
			vp.scaling_3d_scale = 0.75
			vp.msaa_3d = Viewport.MSAA_DISABLED
			if sun:
				sun.shadow_enabled = false
			if world_env and world_env.environment:
				world_env.environment.fog_enabled = true
				world_env.environment.fog_density = 0.0085

		Preset.MEDIUM:
			# Balanced visual quality
			vp.scaling_3d_scale = 1.0
			vp.msaa_3d = Viewport.MSAA_2X
			if sun:
				sun.shadow_enabled = true
				sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
			if world_env and world_env.environment:
				world_env.environment.fog_enabled = true
				world_env.environment.fog_density = 0.0052

		Preset.HIGH:
			# For stronger PCs & flagship phones
			vp.scaling_3d_scale = 1.0
			vp.msaa_3d = Viewport.MSAA_4X
			if sun:
				sun.shadow_enabled = true
				sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
			if world_env and world_env.environment:
				world_env.environment.fog_enabled = true
				world_env.environment.fog_density = 0.004
`,
  },
  {
    id: 'scene-blueprint',
    title: 'Scene Node Trees',
    path: 'res://scenes/world/main.tscn & player.tscn',
    language: 'Node Tree',
    description:
      'Exact Godot 4 Scene dock hierarchies and Inspector values for both Milestone 1 scenes.',
    code: `# 1. res://scenes/world/main.tscn
Main (Node3D)
├── SunLight (DirectionalLight3D)
│   ├── Rotation: (-48, 38, 0)
│   ├── Color: #fff0d4 (Warm afternoon sunlight)
│   ├── Energy: 1.25
│   └── Shadow → Enabled: true (off on LOW preset)
├── WorldEnvironment (WorldEnvironment)
│   └── Environment → Background: Sky → ProceduralSkyMaterial
├── Ground (StaticBody3D)
│   ├── Position: (0, -0.1, 0)
│   ├── MeshInstance3D → BoxMesh (Size: 92, 0.2, 92)
│   └── CollisionShape3D → BoxShape3D (Size: 92, 0.2, 92)
├── TestStepLow (StaticBody3D)   # Optional jump check
│   └── Position: (9.5, 0.21, -10) · Size: (2.6, 0.42, 2.6)
└── Player (Instanced player.tscn)
    └── Position: (0, 0.05, 12)


# 2. res://scenes/player/player.tscn
Player (CharacterBody3D)          # Script: res://scripts/player/player.gd
├── CollisionShape3D
│   ├── Shape: CapsuleShape3D (Radius: 0.34, Height: 1.76)
│   └── Position: (0, 0.88, 0)
├── Visuals (Node3D)
│   └── BodyPlaceholder (MeshInstance3D)
│       ├── Mesh: CapsuleMesh (Radius: 0.32, Height: 1.74)
│       └── Position: (0, 0.87, 0)
    └── CameraPivot (Node3D)          # Script: res://scripts/player/camera_rig.gd
        ├── Position: (0, 1.45, 0)
        └── SpringArm3D
            ├── Spring Length: 5.4
            ├── Margin: 0.25
            └── Camera3D
                └── FOV: 56
`,
  },
  {
    id: 'vehicle-gd',
    title: 'vehicle_controller.gd',
    path: 'res://scripts/vehicles/vehicle_controller.gd',
    language: 'GDScript',
    description:
      'Civilian drivable sedan/auto-rickshaw controller using VehicleBody3D with acceleration, braking, reverse, steering, and enter/exit driver state.',
    code: `extends VehicleBody3D
## OpenWorldCity — Phase 6 Drivable Civilian Vehicle
## Attach to a VehicleBody3D with 4 VehicleWheel3D children.

@export var max_engine_force: float = 280.0
@export var max_brake_force: float = 42.0
@export var max_steer_angle: float = 0.45

var is_player_driving: bool = false
var driver_node: CharacterBody3D = null


func _physics_process(delta: float) -> void:
	if not is_player_driving:
		engine_force = 0.0
		brake = 10.0
		steering = move_toward(steering, 0.0, delta * 2.5)
		return

	var throttle: float = Input.get_axis("move_backward", "move_forward")
	var steer_input: float = Input.get_axis("move_right", "move_left")

	engine_force = throttle * max_engine_force
	steering = move_toward(steering, steer_input * max_steer_angle, delta * 3.0)
	brake = max_brake_force if Input.is_action_pressed("jump") else 0.0


func enter_vehicle(player: CharacterBody3D) -> void:
	driver_node = player
	is_player_driving = true
	player.visible = false
	player.set_physics_process(false)


func exit_vehicle() -> void:
	if driver_node == null:
		return
	is_player_driving = false
	driver_node.global_position = global_position + global_transform.basis.x * -2.0
	driver_node.visible = true
	driver_node.set_physics_process(true)
	driver_node = null
`,
  },
  {
    id: 'npc-gd',
    title: 'npc_walker.gd',
    path: 'res://scripts/npc/npc_walker.gd',
    language: 'GDScript',
    description:
      'Lightweight pedestrian NPC state machine (Walk ↔ Idle) following sidewalk waypoint paths.',
    code: `extends CharacterBody3D
## OpenWorldCity — Phase 7 Pedestrian NPC AI
## Assign Node3D sidewalk markers into waypoints in the Inspector.

@export var walk_speed: float = 1.65
@export var waypoints: Array[Node3D] = []
@export var greeting_text: String = "Welcome to Sector 4! Chai Corner is just ahead."

var _wp_index: int = 0
var _pause_timer: float = 0.0


func _physics_process(delta: float) -> void:
	if waypoints.is_empty():
		return

	if _pause_timer > 0.0:
		_pause_timer -= delta
		velocity = Vector3.ZERO
		move_and_slide()
		return

	var target: Vector3 = waypoints[_wp_index].global_position
	var to_target: Vector3 = target - global_position
	to_target.y = 0.0

	if to_target.length() < 0.7:
		_wp_index = (_wp_index + 1) % waypoints.size()
		_pause_timer = randf_range(1.2, 3.0)
		return

	var dir: Vector3 = to_target.normalized()
	velocity.x = dir.x * walk_speed
	velocity.z = dir.z * walk_speed
	velocity.y = -2.0
	rotation.y = lerp_angle(rotation.y, atan2(dir.x, dir.z), 1.0 - exp(-8.0 * delta))
	move_and_slide()
`,
  },
  {
    id: 'weather-gd',
    title: 'day_night_weather.gd',
    path: 'res://scripts/world/day_night_weather.gd',
    language: 'GDScript',
    description:
      'Dynamic Day-Night Cycle (Sunrise/Morning/Afternoon/Sunset/Night) and Weather presets (Sunny/Cloudy/Rain/Fog) optimized for Godot Compatibility Renderer.',
    code: `extends Node
## OpenWorldCity — Phase 8 Day-Night Cycle & Weather Manager

enum TimePreset { SUNRISE, MORNING, AFTERNOON, SUNSET, NIGHT }
enum Weather { SUNNY, CLOUDY, RAIN, FOG }

@export var sun_light: DirectionalLight3D
@export var world_env: WorldEnvironment
@export var rain_particles: GPUParticles3D


func apply_time(preset: TimePreset) -> void:
	if not sun_light:
		return
	match preset:
		TimePreset.SUNRISE:
			sun_light.rotation_degrees = Vector3(-16, 62, 0)
			sun_light.light_color = Color("#ffb36c")
			sun_light.light_energy = 1.0
		TimePreset.MORNING:
			sun_light.rotation_degrees = Vector3(-38, 42, 0)
			sun_light.light_color = Color("#fff3dd")
			sun_light.light_energy = 1.2
		TimePreset.AFTERNOON:
			sun_light.rotation_degrees = Vector3(-52, 32, 0)
			sun_light.light_color = Color("#ffe8c2")
			sun_light.light_energy = 1.3
		TimePreset.SUNSET:
			sun_light.rotation_degrees = Vector3(-14, -64, 0)
			sun_light.light_color = Color("#ff914d")
			sun_light.light_energy = 0.95
		TimePreset.NIGHT:
			sun_light.rotation_degrees = Vector3(-48, -32, 0)
			sun_light.light_color = Color("#7fa3d4")
			sun_light.light_energy = 0.35


func apply_weather(weather: Weather) -> void:
	if rain_particles:
		rain_particles.emitting = (weather == Weather.RAIN)
	if world_env and world_env.environment:
		world_env.environment.fog_enabled = true
		match weather:
			Weather.SUNNY: world_env.environment.fog_density = 0.0045
			Weather.CLOUDY: world_env.environment.fog_density = 0.007
			Weather.RAIN: world_env.environment.fog_density = 0.011
			Weather.FOG: world_env.environment.fog_density = 0.022
`,
  },
  {
    id: 'mission-gd',
    title: 'mission_manager.gd',
    path: 'res://scripts/missions/mission_manager.gd',
    language: 'GDScript',
    description:
      'Sequential objective tracker with reward payout and local save/load via ConfigFile.',
    code: `extends Node
## OpenWorldCity — Phase 9 & 10 Mission Tracker + Save/Load

signal mission_updated(title: String, cash: int)

var missions := [
	{"title": "Visit Bharat Fuel Station", "pos": Vector3(-14.5, 0, 18), "reward": 250},
	{"title": "Check in at City Hospital", "pos": Vector3(12.5, 0, -44), "reward": 400},
	{"title": "Relax at Lakeside Park", "pos": Vector3(-23.5, 0, 44), "reward": 500},
]

var current_index: int = 0
var cash: int = 0


func check_progress(player_pos: Vector3) -> void:
	if current_index >= missions.size():
		return
	var target: Vector3 = missions[current_index]["pos"]
	if player_pos.distance_to(target) < 4.2:
		cash += missions[current_index]["reward"]
		current_index += 1
		var next_title: String = (
			missions[current_index]["title"]
			if current_index < missions.size()
			else "All missions complete!"
		)
		emit_signal("mission_updated", next_title, cash)


func save_progress() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("game", "mission_index", current_index)
	cfg.set_value("game", "cash", cash)
	cfg.save("user://openworldcity_save.cfg")
`,
  },
  {
    id: 'asset-lod-gd',
    title: 'asset_lod_guide.gd',
    path: 'res://scripts/optimization/lod_helper.gd',
    language: 'GDScript',
    description:
      'Godot 4 LOD helper and Blender / Meshy / Tripo AI / Mixamo workflow for realistic 3D models on a 4 GB RAM PC.',
    code: `extends Node
## OpenWorldCity — Realistic Assets + LOD Pipeline (4 GB RAM PC)
## 1) Generate hero buildings/cars in Meshy AI or Tripo AI -> export .glb
## 2) Clean topology & bake Normal + Roughness maps (512px Low / 1024px Med-High) in Blender
## 3) Download character animations (Idle, Walk, Run, Jump) from Mixamo as .glb/.fbx
## 4) Drop files into res://assets/models/ and apply automatic distance LOD below:

@export var micro_detail_distance: float = 48.0   # AC units, trash bins, street signs
@export var building_fade_distance: float = 220.0 # Distant blocks fade cleanly

func apply_lod(mesh_node: GeometryInstance3D, is_micro_detail: bool) -> void:
	if is_micro_detail:
		mesh_node.visibility_range_end = micro_detail_distance
		mesh_node.visibility_range_end_margin = 8.0
		mesh_node.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
	else:
		mesh_node.visibility_range_end = building_fade_distance
		mesh_node.visibility_range_end_margin = 20.0
`,
  },
];

export const PHASE_ROADMAP = [
  { phase: 'Phase 1', label: 'Project & Renderer', status: 'Current Milestone' },
  { phase: 'Phase 2', label: 'Player & Camera', status: 'Current Milestone' },
  { phase: 'Phase 3', label: 'Small Neighbourhood', status: 'Next Phase' },
  { phase: 'Phase 4', label: 'Buildings, Roads & Lights', status: 'Planned' },
  { phase: 'Phase 5', label: 'Materials & Lighting', status: 'Planned' },
  { phase: 'Phase 6', label: 'Vehicle System', status: 'Planned' },
  { phase: 'Phase 7', label: 'NPCs & Traffic AI', status: 'Planned' },
  { phase: 'Phase 8', label: 'Weather & Day-Night', status: 'Planned' },
  { phase: 'Phase 9', label: 'Missions & Locations', status: 'Planned' },
  { phase: 'Phase 10', label: 'UI & Save System', status: 'Planned' },
  { phase: 'Phase 11', label: 'PC & Android Optimize', status: 'Planned' },
  { phase: 'Phase 12', label: 'Export & Device Test', status: 'Planned' },
];
