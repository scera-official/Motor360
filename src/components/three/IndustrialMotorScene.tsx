import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMotorMaterialSet, createRadialShadowTexture } from './motorMaterials';
import type { MotorComponentSpec } from '../../types/motorguard';

export type CameraPreset = 'isometric' | 'front' | 'side' | 'reset';
export type ComponentId = MotorComponentSpec['id'];
export type SensorMarkerId = 'mpu6050' | 'dht11' | 'ov2640' | 'mq2-node';

export interface IndustrialMotorSceneProps {
  motorRunning: boolean;
  vibrationLevel?: number; // m/s^2 RMS for subtle visual vibration cue when high
  selectedComponent: ComponentId | null;
  onSelectComponent: (id: ComponentId | null) => void;
  selectedSensorMarker?: SensorMarkerId | null;
  onSelectSensorMarker?: (id: SensorMarkerId | null) => void;
  explodedAmount: number; // 0 (assembled) to 1 (fully exploded)
  hiddenComponents?: Partial<Record<ComponentId, boolean>>;
  showSensorMarkers?: boolean;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  compactMode?: boolean;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  isometric: { pos: [4.2, 2.55, 4.4], target: [0, 1.05, 0] },
  reset: { pos: [4.2, 2.55, 4.4], target: [0, 1.05, 0] },
  front: { pos: [4.8, 1.35, 0.05], target: [0, 1.05, 0] },
  side: { pos: [0.05, 1.45, 4.9], target: [0, 1.05, 0] },
};

// Module-scope reusable math objects (zero GC inside animation loop)
const _pointerNdc = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyQuat = new THREE.Quaternion();
const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3(1, 1, 1);
const _euler = new THREE.Euler();

export function IndustrialMotorScene({
  motorRunning,
  vibrationLevel = 0.7,
  selectedComponent,
  onSelectComponent,
  selectedSensorMarker = null,
  onSelectSensorMarker,
  explodedAmount,
  hiddenComponents = {},
  showSensorMarkers = true,
  cameraPreset,
  presetTrigger,
  compactMode = false,
}: IndustrialMotorSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  // Refs synced to latest React props so WebGL loop never tears down
  const propsRef = useRef({
    motorRunning,
    vibrationLevel,
    selectedComponent,
    selectedSensorMarker,
    explodedAmount,
    hiddenComponents,
    showSensorMarkers,
    onSelectComponent,
    onSelectSensorMarker,
  });
  propsRef.current = {
    motorRunning,
    vibrationLevel,
    selectedComponent,
    selectedSensorMarker,
    explodedAmount,
    hiddenComponents,
    showSensorMarkers,
    onSelectComponent,
    onSelectSensorMarker,
  };

  const presetAnimRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.isometric.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.isometric.target),
  });

  const requestWakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cfg = CAMERA_PRESETS[cameraPreset] ?? CAMERA_PRESETS.isometric;
    presetAnimRef.current.pos.set(...cfg.pos);
    presetAnimRef.current.target.set(...cfg.target);
    presetAnimRef.current.active = true;
    requestWakeRef.current?.();
  }, [cameraPreset, presetTrigger]);

  useEffect(() => {
    requestWakeRef.current?.();
  }, [explodedAmount, motorRunning, selectedComponent, selectedSensorMarker, showSensorMarkers, hiddenComponents]);

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    // Detect software WebGL via renderer string
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL rendering context could not be initialized on this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(mountEl.clientWidth, 320);
    const height = Math.max(mountEl.clientHeight, 260);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0e14);
    scene.fog = new THREE.FogExp2(0x0b0e14, 0.048);

    const camera = new THREE.PerspectiveCamera(compactMode ? 42 : 40, width / height, 0.1, 65);
    camera.position.set(...CAMERA_PRESETS.isometric.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.isometric.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.enablePan = true;

    controls.addEventListener('start', () => {
      presetAnimRef.current.active = false;
    });

    // Studio Environment Reflection (mandatory RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced 3-point Industrial Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.35);
    keyLight.position.set(5.5, 8.0, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.95);
    rimLight.position.set(-5.0, 3.2, -4.5);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const mats = createMotorMaterialSet(maxAnisotropy);
    const shadowTex = createRadialShadowTexture();
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const extraMaterialsToDispose: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometriesToDispose.push(g);
      return g;
    };

    // ==================== FACTORY ENVIRONMENT ====================
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    const floorPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(46, 46)),
      mats.floorConcrete,
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.receiveShadow = true;
    envGroup.add(floorPlane);

    // Contact shadow plane directly beneath motor pedestal
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    extraMaterialsToDispose.push(contactShadowMat);
    const contactShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.4, 3.4)),
      contactShadowMat,
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    envGroup.add(contactShadow);

    // Raised industrial test bedplate (sits flush at y=0)
    const testPlinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.22, 1.9)),
      mats.factoryBeamSteel,
    );
    testPlinth.position.set(0, 0.11, 0);
    testPlinth.receiveShadow = true;
    testPlinth.castShadow = true;
    envGroup.add(testPlinth);

    // Bedplate machined T-slot top plate
    const topDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.0, 0.06, 1.72)),
      mats.bearingRaceSteel,
    );
    topDeck.position.set(0, 0.25, 0);
    topDeck.receiveShadow = true;
    envGroup.add(topDeck);

    // Background factory structural H-columns & overhead truss beams
    const colGeo = trackGeo(new THREE.BoxGeometry(0.32, 7.5, 0.32));
    const colPositions: [number, number][] = [
      [-7.5, -6.5],
      [0, -6.5],
      [7.5, -6.5],
      [-7.5, 6.5],
      [7.5, 6.5],
    ];
    const colInstances = new THREE.InstancedMesh(colGeo, mats.factoryBeamSteel, colPositions.length);
    colPositions.forEach(([x, z], i) => {
      _dummyPos.set(x, 3.75, z);
      _dummyMatrix.compose(_dummyPos, _dummyQuat.identity(), _dummyScale);
      colInstances.setMatrixAt(i, _dummyMatrix);
    });
    colInstances.computeBoundingSphere();
    envGroup.add(colInstances);

    const beamGeo = trackGeo(new THREE.BoxGeometry(16, 0.35, 0.28));
    const rearBeam = new THREE.Mesh(beamGeo, mats.factoryBeamSteel);
    rearBeam.position.set(0, 6.2, -6.5);
    envGroup.add(rearBeam);

    // Background machinery silhouettes
    const cabinetGeo = trackGeo(new THREE.BoxGeometry(1.6, 2.3, 0.9));
    const cabinet1 = new THREE.Mesh(cabinetGeo, mats.factoryBeamSteel);
    cabinet1.position.set(-5.2, 1.15, -4.8);
    envGroup.add(cabinet1);
    const cabinet2 = new THREE.Mesh(cabinetGeo, mats.factoryBeamSteel);
    cabinet2.position.set(5.4, 1.15, -5.0);
    envGroup.add(cabinet2);

    // ==================== MOTOR ASSEMBLY (BOTTOM-CENTER ON TOP DECK Y=0.28) ====================
    const motorRoot = new THREE.Group();
    motorRoot.position.set(0, 0.28, 0);
    scene.add(motorRoot);

    const motorShakeGroup = new THREE.Group();
    motorRoot.add(motorShakeGroup);

    const MOTOR_CENTER_Y = 0.78;
    const clickableMeshes: THREE.Object3D[] = [];
    const componentGroups: Record<ComponentId, THREE.Group> = {
      housing: new THREE.Group(),
      'cooling-fins': new THREE.Group(),
      shaft: new THREE.Group(),
      bearings: new THREE.Group(),
      'fan-cover': new THREE.Group(),
      'terminal-box': new THREE.Group(),
      'mounting-base': new THREE.Group(),
    };

    Object.entries(componentGroups).forEach(([id, grp]) => {
      grp.userData.componentId = id;
      motorShakeGroup.add(grp);
    });

    // Helper to clone component material cleanly for per-part highlight
    const partHighlightMaterials: Partial<Record<ComponentId, THREE.MeshStandardMaterial[]>> = {};
    const registerPartMesh = (id: ComponentId, mesh: THREE.Mesh | THREE.InstancedMesh, label: string) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.componentId = id;
      mesh.userData.label = label;
      clickableMeshes.push(mesh);
      if (mesh.material instanceof THREE.MeshStandardMaterial) {
        const cloned = mesh.material.clone();
        extraMaterialsToDispose.push(cloned);
        mesh.material = cloned;
        partHighlightMaterials[id] = partHighlightMaterials[id] ?? [];
        partHighlightMaterials[id]!.push(cloned);
      }
    };

    // 1. MOUNTING BASE (Feet + Hold-down Bolts)
    const footGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.12, 0.28));
    const frontFoot = new THREE.Mesh(footGeo, mats.mountingBaseIron);
    frontFoot.position.set(0, 0.06, 0.48);
    registerPartMesh('mounting-base', frontFoot, 'Mounting Base');
    const rearFoot = new THREE.Mesh(footGeo, mats.mountingBaseIron);
    rearFoot.position.set(0, 0.06, -0.48);
    registerPartMesh('mounting-base', rearFoot, 'Mounting Base');

    const webGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.24, 0.14));
    const frontWeb = new THREE.Mesh(webGeo, mats.mountingBaseIron);
    frontWeb.position.set(0, 0.22, 0.44);
    registerPartMesh('mounting-base', frontWeb, 'Mounting Base');
    const rearWeb = new THREE.Mesh(webGeo, mats.mountingBaseIron);
    rearWeb.position.set(0, 0.22, -0.44);
    registerPartMesh('mounting-base', rearWeb, 'Mounting Base');

    const boltGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 6));
    [
      [-0.56, 0.14, 0.48],
      [0.56, 0.14, 0.48],
      [-0.56, 0.14, -0.48],
      [0.56, 0.14, -0.48],
    ].forEach(([bx, by, bz]) => {
      const bolt = new THREE.Mesh(boltGeo, mats.bearingRaceSteel);
      bolt.position.set(bx, by, bz);
      registerPartMesh('mounting-base', bolt, 'Mounting Base');
      componentGroups['mounting-base'].add(bolt);
    });
    componentGroups['mounting-base'].add(frontFoot, rearFoot, frontWeb, rearWeb);

    // 2. MOTOR HOUSING (Outer Cast Shell + Drive-End Bell + Internal Stator Core & Copper End-Windings)
    const outerShellGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.32, 36, 1, true));
    outerShellGeo.rotateZ(Math.PI / 2);
    const outerShell = new THREE.Mesh(outerShellGeo, mats.castIronHousing);
    outerShell.position.set(0, MOTOR_CENTER_Y, 0);
    registerPartMesh('housing', outerShell, 'Motor Housing');

    // End shields (drive end + non-drive end)
    const driveBellGroup = new THREE.Group();
    driveBellGroup.position.set(0.68, MOTOR_CENTER_Y, 0);
    const bellGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.16, 32));
    bellGeo.rotateZ(Math.PI / 2);
    const driveBell = new THREE.Mesh(bellGeo, mats.castIronHousing);
    registerPartMesh('housing', driveBell, 'Motor Housing');
    driveBellGroup.add(driveBell);

    const rearBellGroup = new THREE.Group();
    rearBellGroup.position.set(-0.68, MOTOR_CENTER_Y, 0);
    const rearBellGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.46, 0.16, 32));
    rearBellGeo.rotateZ(Math.PI / 2);
    const rearBell = new THREE.Mesh(rearBellGeo, mats.castIronHousing);
    registerPartMesh('housing', rearBell, 'Motor Housing');
    rearBellGroup.add(rearBell);

    // Internal Stator Core & Copper Windings (visible inside when exploded!)
    const statorCoreGroup = new THREE.Group();
    statorCoreGroup.position.set(0, MOTOR_CENTER_Y, 0);
    const statorCoreGeo = trackGeo(new THREE.CylinderGeometry(0.51, 0.51, 1.04, 32, 1, false));
    statorCoreGeo.rotateZ(Math.PI / 2);
    const statorCore = new THREE.Mesh(statorCoreGeo, mats.statorLamination);
    registerPartMesh('housing', statorCore, 'Stator Core');

    const copperRingGeo = trackGeo(new THREE.TorusGeometry(0.39, 0.068, 14, 32));
    copperRingGeo.rotateY(Math.PI / 2);
    const copperFront = new THREE.Mesh(copperRingGeo, mats.copperWinding);
    copperFront.position.set(0.53, 0, 0);
    registerPartMesh('housing', copperFront, 'Copper Stator End-Winding');
    const copperRear = new THREE.Mesh(copperRingGeo, mats.copperWinding);
    copperRear.position.set(-0.53, 0, 0);
    registerPartMesh('housing', copperRear, 'Copper Stator End-Winding');

    statorCoreGroup.add(statorCore, copperFront, copperRear);
    componentGroups.housing.add(outerShell, driveBellGroup, rearBellGroup, statorCoreGroup);

    // 3. COOLING FINS (24 Instanced Axial Fins around Stator Shell that expand radially in exploded view!)
    const FIN_COUNT = 24;
    const finGeo = trackGeo(new THREE.BoxGeometry(1.24, 0.022, 0.095));
    const finMesh = new THREE.InstancedMesh(finGeo, mats.coolingFinMetal, FIN_COUNT);
    registerPartMesh('cooling-fins', finMesh, 'Cooling Fins');
    componentGroups['cooling-fins'].add(finMesh);

    const updateFins = (explode: number) => {
      const radialOffset = 0.585 + explode * 0.38;
      for (let i = 0; i < FIN_COUNT; i++) {
        const angle = (i / FIN_COUNT) * Math.PI * 2;
        // Leave slight clearance directly under top terminal box & bottom mounting feet
        const y = MOTOR_CENTER_Y + Math.sin(angle) * radialOffset;
        const z = Math.cos(angle) * radialOffset;
        _dummyPos.set(0, y, z);
        _euler.set(-angle, 0, 0);
        _dummyQuat.setFromEuler(_euler);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        finMesh.setMatrixAt(i, _dummyMatrix);
      }
      finMesh.instanceMatrix.needsUpdate = true;
      finMesh.computeBoundingSphere();
    };
    updateFins(0);

    // 4. ROTOR & SHAFT (Rotates when motorRunning = true; slides forward +X in exploded view)
    const shaftSpinGroup = new THREE.Group();
    shaftSpinGroup.position.set(0, MOTOR_CENTER_Y, 0);

    const mainShaftGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 2.38, 28));
    mainShaftGeo.rotateZ(Math.PI / 2);
    const mainShaft = new THREE.Mesh(mainShaftGeo, mats.brushedSteelShaft);
    mainShaft.position.set(0.26, 0, 0);
    registerPartMesh('shaft', mainShaft, 'Rotor Shaft');

    // Machined drive-end keyway slot bar
    const keyGeo = trackGeo(new THREE.BoxGeometry(0.46, 0.032, 0.035));
    const keyBar = new THREE.Mesh(keyGeo, mats.bearingRaceSteel);
    keyBar.position.set(1.16, 0.115, 0);
    registerPartMesh('shaft', keyBar, 'Shaft Keyway');

    // Internal Squirrel-Cage Rotor Stack (revealed when exploded!)
    const rotorStackGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.96, 28));
    rotorStackGeo.rotateZ(Math.PI / 2);
    const rotorStack = new THREE.Mesh(rotorStackGeo, mats.statorLamination);
    registerPartMesh('shaft', rotorStack, 'Squirrel-Cage Rotor');

    // Rotor short-circuit end rings
    const endRingGeo = trackGeo(new THREE.CylinderGeometry(0.325, 0.325, 0.055, 28));
    endRingGeo.rotateZ(Math.PI / 2);
    const rotorRingFront = new THREE.Mesh(endRingGeo, mats.bearingRaceSteel);
    rotorRingFront.position.set(0.5, 0, 0);
    registerPartMesh('shaft', rotorRingFront, 'Rotor End Ring');
    const rotorRingRear = new THREE.Mesh(endRingGeo, mats.bearingRaceSteel);
    rotorRingRear.position.set(-0.5, 0, 0);
    registerPartMesh('shaft', rotorRingRear, 'Rotor End Ring');

    shaftSpinGroup.add(mainShaft, keyBar, rotorStack, rotorRingFront, rotorRingRear);
    componentGroups.shaft.add(shaftSpinGroup);

    // 5. BEARINGS (Drive-End + Non-Drive-End Ball Bearings with Outer Race, Inner Race, and Balls)
    const buildBearingAssembly = (xPos: number): THREE.Group => {
      const bGroup = new THREE.Group();
      bGroup.position.set(xPos, MOTOR_CENTER_Y, 0);

      const outerRaceGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.035, 14, 28));
      outerRaceGeo.rotateY(Math.PI / 2);
      const outerRace = new THREE.Mesh(outerRaceGeo, mats.bearingRaceSteel);
      registerPartMesh('bearings', outerRace, 'Ball Bearing Assembly');

      const innerRaceGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.025, 12, 24));
      innerRaceGeo.rotateY(Math.PI / 2);
      const innerRace = new THREE.Mesh(innerRaceGeo, mats.bearingRaceSteel);
      registerPartMesh('bearings', innerRace, 'Ball Bearing Assembly');

      const ballGeo = trackGeo(new THREE.SphereGeometry(0.028, 12, 12));
      const ballCount = 10;
      const balls = new THREE.InstancedMesh(ballGeo, mats.bearingBallChrome, ballCount);
      for (let i = 0; i < ballCount; i++) {
        const a = (i / ballCount) * Math.PI * 2;
        _dummyPos.set(0, Math.sin(a) * 0.182, Math.cos(a) * 0.182);
        _dummyMatrix.compose(_dummyPos, _dummyQuat.identity(), _dummyScale);
        balls.setMatrixAt(i, _dummyMatrix);
      }
      balls.computeBoundingSphere();
      registerPartMesh('bearings', balls, 'Bearing Rolling Elements');

      bGroup.add(outerRace, innerRace, balls);
      return bGroup;
    };

    const driveBearing = buildBearingAssembly(0.68);
    const rearBearing = buildBearingAssembly(-0.68);
    componentGroups.bearings.add(driveBearing, rearBearing);

    // 6. REAR FAN COVER (TEFC Cowl + Internal Cooling Impeller)
    const fanCoverOuterGroup = new THREE.Group();
    fanCoverOuterGroup.position.set(-0.98, MOTOR_CENTER_Y, 0);

    const cowlCylinderGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.52, 0.44, 32, 1, true));
    cowlCylinderGeo.rotateZ(Math.PI / 2);
    const cowlCylinder = new THREE.Mesh(cowlCylinderGeo, mats.fanCowlPaint);
    registerPartMesh('fan-cover', cowlCylinder, 'TEFC Fan Cover');

    // Rear perforated end cap
    const cowlBackGeo = trackGeo(new THREE.RingGeometry(0.16, 0.52, 28));
    cowlBackGeo.rotateY(-Math.PI / 2);
    const cowlBack = new THREE.Mesh(cowlBackGeo, mats.fanCowlPaint);
    cowlBack.position.set(-0.22, 0, 0);
    registerPartMesh('fan-cover', cowlBack, 'TEFC Intake Grille');

    // Grille louver bars
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.02, 0.022, 0.84)),
        mats.bearingRaceSteel,
      );
      bar.position.set(-0.225, i * 0.11, 0);
      registerPartMesh('fan-cover', bar, 'TEFC Intake Grille');
      fanCoverOuterGroup.add(bar);
    }
    fanCoverOuterGroup.add(cowlCylinder, cowlBack);

    // Internal Impeller Fan Blades (spins with motor!)
    const impellerGroup = new THREE.Group();
    impellerGroup.position.set(-0.88, MOTOR_CENTER_Y, 0);
    const hubGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 20));
    hubGeo.rotateZ(Math.PI / 2);
    const impellerHub = new THREE.Mesh(hubGeo, mats.impellerPolymer);
    registerPartMesh('fan-cover', impellerHub, 'Cooling Fan Impeller');
    impellerGroup.add(impellerHub);

    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.28, 0.02));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, mats.impellerPolymer);
      blade.position.set(0, Math.sin(a) * 0.28, Math.cos(a) * 0.28);
      blade.rotation.x = -a;
      blade.rotation.y = 0.28;
      registerPartMesh('fan-cover', blade, 'Cooling Fan Impeller');
      impellerGroup.add(blade);
    }

    componentGroups['fan-cover'].add(fanCoverOuterGroup, impellerGroup);

    // 7. TERMINAL BOX (Top Stator Junction Box + Brass Terminal Block + Cable Gland)
    const tBoxGroup = new THREE.Group();
    tBoxGroup.position.set(0.12, MOTOR_CENTER_Y + 0.66, 0);

    const tBoxBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.42)),
      mats.terminalBoxMetal,
    );
    registerPartMesh('terminal-box', tBoxBase, 'Terminal Box');

    const tBoxLid = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.48, 0.05, 0.44)),
      mats.coolingFinMetal,
    );
    tBoxLid.position.set(0, 0.135, 0);
    registerPartMesh('terminal-box', tBoxLid, 'Terminal Box Cover');

    const gland = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 16)),
      mats.impellerPolymer,
    );
    gland.rotation.x = Math.PI / 2;
    gland.position.set(0.1, 0, 0.26);
    registerPartMesh('terminal-box', gland, 'Cable Gland');

    // Internal Terminal Studs (revealed as lid lifts in exploded view!)
    const blockBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.22)),
      mats.impellerPolymer,
    );
    blockBase.position.set(0, -0.05, 0);
    registerPartMesh('terminal-box', blockBase, 'Terminal Block');
    tBoxGroup.add(tBoxBase, tBoxLid, gland, blockBase);

    const studGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.09, 12));
    [-0.08, 0, 0.08].forEach((sx) => {
      [-0.05, 0.05].forEach((sz) => {
        const stud = new THREE.Mesh(studGeo, mats.brassTerminal);
        stud.position.set(sx, -0.01, sz);
        registerPartMesh('terminal-box', stud, 'U1/V1/W1 Brass Studs');
        tBoxGroup.add(stud);
      });
    });

    componentGroups['terminal-box'].add(tBoxGroup);

    // ==================== SENSOR POSITION MARKERS (ESP32 PROTOTYPE) ====================
    const sensorMarkersGroup = new THREE.Group();
    motorRoot.add(sensorMarkersGroup);

    const markerHighlightRingMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    extraMaterialsToDispose.push(markerHighlightRingMat);

    const sensorClickableMeshes: THREE.Object3D[] = [];

    const createSensorPod = (
      id: SensorMarkerId,
      label: string,
      pos: [number, number, number],
      accentColor: number,
      hasLens = false,
    ) => {
      const pod = new THREE.Group();
      pod.position.set(...pos);

      const pcb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.03, 0.11)), mats.sensorPcb);
      pcb.userData.sensorMarkerId = id;
      pcb.userData.label = label;
      sensorClickableMeshes.push(pcb);

      const chip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, 0.035, 0.06)),
        hasLens ? mats.sensorLens : mats.sensorChip,
      );
      chip.position.y = 0.03;
      chip.userData.sensorMarkerId = id;
      chip.userData.label = label;
      sensorClickableMeshes.push(chip);

      const beaconMat = new THREE.MeshBasicMaterial({ color: accentColor });
      extraMaterialsToDispose.push(beaconMat);
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.025, 12, 12)), beaconMat);
      beacon.position.y = 0.09;
      beacon.userData.sensorMarkerId = id;
      beacon.userData.label = label;
      sensorClickableMeshes.push(beacon);

      const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.075, 0.095, 24)), markerHighlightRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;

      pod.add(pcb, chip, beacon, ring);
      sensorMarkersGroup.add(pod);
      return pod;
    };

    // MPU6050 physically coupled to stator housing rib (Board 1)
    createSensorPod('mpu6050', 'MPU6050 Vibration Node (Board 1)', [-0.18, MOTOR_CENTER_Y + 0.56, 0.25], 0x22d3ee);
    // DHT11 positioned on ambient mast AWAY from motor casing (no surface contact!)
    const dhtMast = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.85, 8)),
      mats.bearingRaceSteel,
    );
    dhtMast.position.set(-0.9, 0.42, 0.72);
    sensorMarkersGroup.add(dhtMast);
    createSensorPod('dht11', 'DHT11 Ambient Temp/RH (Board 1 — Ambient Air)', [-0.9, 0.86, 0.72], 0x10b981);
    // OV2640 Camera Tripod positioned at 45-degree inspection viewpoint
    const camStand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.95, 10)),
      mats.factoryBeamSteel,
    );
    camStand.position.set(1.15, 0.47, 0.82);
    sensorMarkersGroup.add(camStand);
    const camPod = createSensorPod('ov2640', 'OV2640 Inspection Camera (Board 2)', [1.15, 0.98, 0.82], 0x38bdf8, true);
    camPod.lookAt(0, MOTOR_CENTER_Y, 0);
    // Board 3 Environmental Hazard Node (MQ-2 + Flame + PIR) beside test plinth
    createSensorPod('mq2-node', 'MQ-2 / Flame / PIR Hazard Node (Board 3)', [0.45, 0.08, -0.78], 0xf59e0b);

    // ==================== RAYCASTING & INTERACTION ====================
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let lastMoveRaycast = 0;

    const getNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Dragged camera, not a click

      getNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);

      if (propsRef.current.showSensorMarkers) {
        const sensorHits = raycaster.intersectObjects(sensorClickableMeshes, false);
        if (sensorHits.length > 0) {
          const sId = sensorHits[0].object.userData.sensorMarkerId as SensorMarkerId;
          propsRef.current.onSelectSensorMarker?.(sId);
          return;
        }
      }

      const visibleTargets = clickableMeshes.filter((m) => {
        const cid = m.userData.componentId as ComponentId;
        return !propsRef.current.hiddenComponents?.[cid];
      });
      const hits = raycaster.intersectObjects(visibleTargets, false);
      if (hits.length > 0) {
        const cId = hits[0].object.userData.componentId as ComponentId;
        propsRef.current.onSelectComponent(
          propsRef.current.selectedComponent === cId ? null : cId,
        );
      } else {
        propsRef.current.onSelectComponent(null);
        propsRef.current.onSelectSensorMarker?.(null);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycast < 45) return;
      lastMoveRaycast = now;

      getNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(_pointerNdc, camera);

      if (propsRef.current.showSensorMarkers) {
        const sHits = raycaster.intersectObjects(sensorClickableMeshes, false);
        if (sHits.length > 0) {
          renderer.domElement.style.cursor = 'pointer';
          setHoveredLabel(String(sHits[0].object.userData.label ?? 'Sensor Node'));
          return;
        }
      }

      const visibleTargets = clickableMeshes.filter((m) => {
        const cid = m.userData.componentId as ComponentId;
        return !propsRef.current.hiddenComponents?.[cid];
      });
      const hits = raycaster.intersectObjects(visibleTargets, false);
      if (hits.length > 0) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredLabel(String(hits[0].object.userData.label ?? 'Component'));
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredLabel(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    // Pre-compile shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ==================== ANIMATION LOOP WITH DAMPED EXPLODED VIEW ====================
    let currentExplode = 0;
    let currentShaftSpeed = 0;
    let frameId = 0;
    let disposed = false;
    let idleFrames = 0;
    let loopRunning = false;
    let lastTime = performance.now();

    const applyExplodedTransforms = (e: number) => {
      // Expand sub-assemblies cleanly along their local engineering axes
      driveBellGroup.position.x = 0.68 + e * 0.62;
      rearBellGroup.position.x = -0.68 - e * 0.56;
      outerShell.position.y = MOTOR_CENTER_Y + e * 0.24;
      statorCoreGroup.position.y = MOTOR_CENTER_Y;

      updateFins(e);

      shaftSpinGroup.position.x = e * 1.15;
      driveBearing.position.x = 0.68 + e * 0.92;
      rearBearing.position.x = -0.68 - e * 0.82;

      fanCoverOuterGroup.position.x = -0.98 - e * 1.25;
      impellerGroup.position.x = -0.88 - e * 0.94;

      tBoxGroup.position.y = MOTOR_CENTER_Y + 0.66 + e * 0.62;
      tBoxLid.position.y = 0.135 + e * 0.28;

      componentGroups['mounting-base'].position.y = -e * 0.34;
    };

    const updateSelectionHighlights = () => {
      const selected = propsRef.current.selectedComponent;
      (Object.keys(partHighlightMaterials) as ComponentId[]).forEach((cid) => {
        const list = partHighlightMaterials[cid] ?? [];
        const isSel = selected === cid;
        list.forEach((mat) => {
          mat.emissive.setHex(isSel ? 0x0891b2 : 0x000000);
          mat.emissiveIntensity = isSel ? 0.52 : 0;
        });
      });

      (Object.keys(componentGroups) as ComponentId[]).forEach((cid) => {
        componentGroups[cid].visible = !propsRef.current.hiddenComponents?.[cid];
      });
      sensorMarkersGroup.visible = propsRef.current.showSensorMarkers;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const { motorRunning: running, vibrationLevel: vib, explodedAmount: targetExplode } = propsRef.current;

      // Smooth exponential damping for Exploded View
      if (Math.abs(currentExplode - targetExplode) > 0.0008) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 7.5, dt);
        applyExplodedTransforms(currentExplode);
        idleFrames = 0;
      } else if (currentExplode !== targetExplode) {
        currentExplode = targetExplode;
        applyExplodedTransforms(currentExplode);
      }

      // Smooth spin-up / spin-down for shaft & cooling impeller
      const targetSpeed = running ? 11.5 : 0;
      if (Math.abs(currentShaftSpeed - targetSpeed) > 0.01) {
        currentShaftSpeed = THREE.MathUtils.damp(currentShaftSpeed, targetSpeed, 4.5, dt);
        idleFrames = 0;
      } else {
        currentShaftSpeed = targetSpeed;
      }

      if (currentShaftSpeed > 0.01) {
        const deltaAngle = currentShaftSpeed * dt;
        shaftSpinGroup.rotation.x += deltaAngle;
        impellerGroup.rotation.x += deltaAngle;
        idleFrames = 0;
      }

      // Subtle micro-vibration visual feedback only when commanded ON and vibration is elevated
      if (running && vib > 1.8) {
        const amp = Math.min((vib - 1.5) * 0.0045, 0.014);
        motorShakeGroup.position.y = Math.sin(now * 0.085) * amp;
        motorShakeGroup.position.z = Math.cos(now * 0.11) * amp;
        idleFrames = 0;
      } else {
        motorShakeGroup.position.set(0, 0, 0);
      }

      // Smooth camera preset transition
      if (presetAnimRef.current.active) {
        _targetCamPos.copy(presetAnimRef.current.pos);
        _targetLook.copy(presetAnimRef.current.target);
        const alpha = 1 - Math.exp(-7.0 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetLook, alpha);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.025 &&
          controls.target.distanceTo(_targetLook) < 0.025
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetLook);
          presetAnimRef.current.active = false;
        }
        idleFrames = 0;
      }

      updateSelectionHighlights();
      const controlsMoved = controls.update();
      if (controlsMoved) idleFrames = 0;

      renderer.render(scene, camera);

      // Pause loop after settling when motor is stopped and no transitions are active
      if (!running && currentShaftSpeed === 0 && !presetAnimRef.current.active && Math.abs(currentExplode - targetExplode) < 0.001) {
        idleFrames++;
        if (idleFrames > 18) {
          loopRunning = false;
          return;
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const wakeLoop = () => {
      idleFrames = 0;
      if (!loopRunning && !disposed) {
        loopRunning = true;
        lastTime = performance.now();
        if (isSoftwareGl) {
          frameId = window.setTimeout(tick, 0);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      }
    };
    requestWakeRef.current = wakeLoop;

    controls.addEventListener('change', wakeLoop);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || !entries[0]) return;
      const { width: w, height: h } = entries[0].contentRect;
      if (w < 10 || h < 10) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      wakeLoop();
    });
    resizeObserver.observe(mountEl);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      loopRunning = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    wakeLoop();

    return () => {
      disposed = true;
      requestWakeRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      geometriesToDispose.forEach((g) => g.dispose());
      extraMaterialsToDispose.forEach((m) => m.dispose());
      shadowTex.dispose();
      mats.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [compactMode]);

  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b0e14] p-6 text-center">
        <p className="text-sm font-medium text-slate-200">{webglError}</p>
        <p className="mt-2 text-xs text-slate-400">
          Telemetry charts, AI diagnostics, and hardware documentation remain fully operational.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <div ref={containerRef} className="h-full w-full" />
      {hoveredLabel && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded border border-cyan-500/40 bg-[#0b0e14]/90 px-3 py-1 text-xs font-medium text-cyan-200">
          {hoveredLabel}
        </div>
      )}
    </div>
  );
}
