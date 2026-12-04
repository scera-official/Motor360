import * as THREE from 'three';

export interface MotorMaterialSet {
  castIronHousing: THREE.MeshStandardMaterial;
  coolingFinMetal: THREE.MeshStandardMaterial;
  brushedSteelShaft: THREE.MeshPhysicalMaterial;
  bearingRaceSteel: THREE.MeshStandardMaterial;
  bearingBallChrome: THREE.MeshPhysicalMaterial;
  copperWinding: THREE.MeshStandardMaterial;
  statorLamination: THREE.MeshStandardMaterial;
  fanCowlPaint: THREE.MeshStandardMaterial;
  impellerPolymer: THREE.MeshStandardMaterial;
  terminalBoxMetal: THREE.MeshStandardMaterial;
  brassTerminal: THREE.MeshStandardMaterial;
  mountingBaseIron: THREE.MeshStandardMaterial;
  floorConcrete: THREE.MeshStandardMaterial;
  factoryBeamSteel: THREE.MeshStandardMaterial;
  sensorPcb: THREE.MeshStandardMaterial;
  sensorChip: THREE.MeshStandardMaterial;
  sensorLens: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

function createBrushedMetalTexture(baseHex: string, streakAlpha = 0.08): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * streakAlpha})`;
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const w = 12 + Math.random() * 48;
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
      ctx.fillRect(x, y, w, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCastGrainRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5500; i++) {
      const g = 90 + Math.floor(Math.random() * 110);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createFactoryFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f141e';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle concrete grain
    for (let i = 0; i < 3800; i++) {
      const v = 16 + Math.floor(Math.random() * 16);
      ctx.fillStyle = `rgba(${v + 4},${v + 8},${v + 14},0.35)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Technical bay grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Sub-grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 32; i < 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0,0,0,0.85)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.42)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMotorMaterialSet(maxAnisotropy: number): MotorMaterialSet {
  const brushedShaftTex = createBrushedMetalTexture('#c8d2de', 0.14);
  brushedShaftTex.anisotropy = maxAnisotropy;

  const castRoughTex = createCastGrainRoughnessTexture();
  castRoughTex.anisotropy = maxAnisotropy;

  const floorTex = createFactoryFloorTexture();
  floorTex.anisotropy = maxAnisotropy;

  const castIronHousing = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.46,
    roughnessMap: castRoughTex,
    bumpMap: castRoughTex,
    bumpScale: 0.008,
  });

  const coolingFinMetal = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.78,
    roughness: 0.34,
  });

  const brushedSteelShaft = new THREE.MeshPhysicalMaterial({
    color: 0xdbe4ee,
    map: brushedShaftTex,
    metalness: 0.94,
    roughness: 0.16,
    anisotropy: 0.75,
    clearcoat: 0.25,
  });

  const bearingRaceSteel = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.22,
  });

  const bearingBallChrome = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.8,
  });

  const copperWinding = new THREE.MeshStandardMaterial({
    color: 0xc86d3b,
    metalness: 0.9,
    roughness: 0.26,
  });

  const statorLamination = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.82,
    roughness: 0.38,
  });

  const fanCowlPaint = new THREE.MeshStandardMaterial({
    color: 0x263244,
    metalness: 0.55,
    roughness: 0.52,
    roughnessMap: castRoughTex,
  });

  const impellerPolymer = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.12,
    roughness: 0.68,
  });

  const terminalBoxMetal = new THREE.MeshStandardMaterial({
    color: 0x2c3a4f,
    metalness: 0.68,
    roughness: 0.42,
  });

  const brassTerminal = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    metalness: 0.92,
    roughness: 0.2,
  });

  const mountingBaseIron = new THREE.MeshStandardMaterial({
    color: 0x1e2532,
    metalness: 0.62,
    roughness: 0.58,
    roughnessMap: castRoughTex,
  });

  const floorConcrete = new THREE.MeshStandardMaterial({
    map: floorTex,
    metalness: 0.18,
    roughness: 0.78,
  });

  const factoryBeamSteel = new THREE.MeshStandardMaterial({
    color: 0x171e2b,
    metalness: 0.55,
    roughness: 0.65,
  });

  const sensorPcb = new THREE.MeshStandardMaterial({
    color: 0x0e7490,
    metalness: 0.35,
    roughness: 0.45,
  });

  const sensorChip = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.5,
  });

  const sensorLens = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
  });

  const allMaterials = [
    castIronHousing,
    coolingFinMetal,
    brushedSteelShaft,
    bearingRaceSteel,
    bearingBallChrome,
    copperWinding,
    statorLamination,
    fanCowlPaint,
    impellerPolymer,
    terminalBoxMetal,
    brassTerminal,
    mountingBaseIron,
    floorConcrete,
    factoryBeamSteel,
    sensorPcb,
    sensorChip,
    sensorLens,
  ];

  const allTextures = [brushedShaftTex, castRoughTex, floorTex];

  return {
    castIronHousing,
    coolingFinMetal,
    brushedSteelShaft,
    bearingRaceSteel,
    bearingBallChrome,
    copperWinding,
    statorLamination,
    fanCowlPaint,
    impellerPolymer,
    terminalBoxMetal,
    brassTerminal,
    mountingBaseIron,
    floorConcrete,
    factoryBeamSteel,
    sensorPcb,
    sensorChip,
    sensorLens,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
