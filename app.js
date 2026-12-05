/**
 * PureFlow - UN SDG 6.3 Interactive Freshwater Simulation
 * Three.js 3D River Cross-Section, Interactive Items, & Live Bio-Telemetry
 */

(function () {
  'use strict';

  // =========================================================================
  // STATE MANAGEMENT
  // =========================================================================
  const state = {
    clarity: 95,          // 0 - 100%
    plastic: 5,           // 0 - 100%
    ecosystem: 92,        // 0 - 100%
    dissolvedOxygen: 8.6, // mg/L
    turbidity: 1.8,       // NTU
    debrisItemsCount: 0,  // active visible debris
    audioEnabled: true,
    lastAction: 'baseline',
    actionLog: []
  };

  // Water color states (R, G, B) based on condition
  const WATER_COLORS = {
    pristine: { r: 0.08, g: 0.65, b: 0.85 }, // Crystal azure turquoise
    murky:    { r: 0.28, g: 0.35, b: 0.22 }, // Turbid algae/sediment olive
    toxic:    { r: 0.22, g: 0.55, b: 0.30 }, // Neon chemical toxic tint
    oily:     { r: 0.42, g: 0.38, b: 0.20 }, // Greasy amber-brown
    deadZone: { r: 0.25, g: 0.20, b: 0.18 }  // Anoxic dark sludge
  };

  let currentWaterColor = { ...WATER_COLORS.pristine };
  let targetWaterColor = { ...WATER_COLORS.pristine };

  // =========================================================================
  // PROCEDURAL AUDIO SYNTHESIZER (Web Audio API)
  // No external audio files needed; generated dynamically on demand
  // =========================================================================
  class SoundFX {
    constructor() {
      this.ctx = null;
    }

    init() {
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    playSplash() {
      if (!state.audioEnabled) return;
      this.init();
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        // White noise burst with bandpass sweep
        const bufferSize = ctx.sampleRate * 0.35;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(250, now + 0.35);
        filter.Q.setValueAtTime(3, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        noise.start(now);
      } catch (e) {
        // Audio might be blocked by browser policy until interaction
      }
    }

    playBubble() {
      if (!state.audioEnabled) return;
      this.init();
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        const startFreq = 400 + Math.random() * 200;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 2.2, now + 0.12);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.13);
      } catch (e) {}
    }

    playGoodAlert() {
      if (!state.audioEnabled) return;
      this.init();
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);

          gain.gain.setValueAtTime(0.15, now + idx * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.4);
        });
      } catch (e) {}
    }

    playBadAlert() {
      if (!state.audioEnabled) return;
      this.init();
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.4);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(450, now);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.42);
      } catch (e) {}
    }

    playResetTone() {
      if (!state.audioEnabled) return;
      this.init();
      try {
        const ctx = this.ctx;
        const now = ctx.currentTime;
        [392.0, 523.25, 659.25, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + idx * 0.06);

          gain.gain.setValueAtTime(0.12, now + idx * 0.06);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.4);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 0.45);
        });
      } catch (e) {}
    }
  }

  const audioSynth = new SoundFX();

  // =========================================================================
  // THREE.JS 3D ENVIRONMENT SETUP
  // =========================================================================
  const container = document.getElementById('canvas-container');
  let scene, camera, renderer, controls;
  let waterSurfaceMesh, waterSurfaceGeometry;
  let riverBedMesh;
  let aquaticPlants = [];
  let fishSchool = [];
  let bubbleParticleGroup = [];
  let activeFloatingItems = [];
  let activePourStreams = [];
  let activeOilSlicks = [];
  let activeToxicClouds = [];
  let splashRings = [];

  // Dimensions of the cutaway tank
  const RIVER_WIDTH = 14;
  const RIVER_DEPTH = 6.5;
  const WATER_LEVEL = 1.0;
  const BED_LEVEL = -2.8;

  function initThreeScene() {
    // 1. Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x081324);
    scene.fog = new THREE.FogExp2(0x0c253f, 0.035);

    // 2. Camera & Viewport Sizing
    const width = container.clientWidth || Math.floor(window.innerWidth * 0.7);
    const height = container.clientHeight || Math.max(400, window.innerHeight - 64);
    const aspect = width / height;
    camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    camera.position.set(0, 1.8, 13.5);

    // 3. Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    // 4. OrbitControls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 22;
    controls.minDistance = 4;
    controls.maxPolarAngle = Math.PI / 2 + 0.08; // Prevent going directly underneath bedrock
    controls.target.set(0, -0.4, 0);

    // 5. Lighting
    setupLighting();

    // 6. River Cross-Section Elements
    buildRiverBed();
    buildWaterVolume();
    buildAquaticFlora();
    buildFishSchool();
    buildBubbleSystem();
    buildGlassCrossSectionFrame();

    // 7. Event Listeners for Resize & Controls
    window.addEventListener('resize', onWindowResize);
    setupCameraPresets();
  }

  // =========================================================================
  // LIGHTING
  // =========================================================================
  let sunLight, causticLight, underwaterAmbience;

  function setupLighting() {
    // Ambient light
    underwaterAmbience = new THREE.AmbientLight(0x285984, 1.2);
    scene.add(underwaterAmbience);

    // Directional sunlight shining from top-angle
    sunLight = new THREE.DirectionalLight(0xe8f7ff, 2.0);
    sunLight.position.set(6, 12, 6);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 30;
    sunLight.shadow.camera.left = -9;
    sunLight.shadow.camera.right = 9;
    sunLight.shadow.camera.top = 9;
    sunLight.shadow.camera.bottom = -9;
    scene.add(sunLight);

    // Subtle blue rim light from the back
    const rimLight = new THREE.DirectionalLight(0x00d2ff, 0.8);
    rimLight.position.set(-6, -2, -8);
    scene.add(rimLight);

    // Underwater Caustic Spotlight
    causticLight = new THREE.PointLight(0x66f0ff, 1.5, 12, 1.2);
    causticLight.position.set(0, WATER_LEVEL - 0.2, 0);
    scene.add(causticLight);
  }

  // =========================================================================
  // RIVERBED & GEOLOGICAL STRATA CROSS-SECTION
  // =========================================================================
  function buildRiverBed() {
    // 1. Riverbed terrain plane
    const bedGeo = new THREE.PlaneGeometry(RIVER_WIDTH, RIVER_DEPTH, 48, 28);
    bedGeo.rotateX(-Math.PI / 2);

    // Displace vertices to form natural riverbed contours & troughs
    const pos = bedGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Gentle valley shape in the center
      const valley = Math.cos((x / RIVER_WIDTH) * Math.PI) * 0.4;
      const ripple = Math.sin(x * 1.5) * Math.cos(z * 1.8) * 0.18;
      const gravelNoise = (Math.sin(x * 5) + Math.cos(z * 6)) * 0.05;
      pos.setY(i, BED_LEVEL + valley + ripple + gravelNoise);
    }
    bedGeo.computeVertexNormals();

    // Procedural Riverbed Material (Sand/Pebble/Silt look)
    const bedCanvas = createProceduralGravelTexture();
    const bedTexture = new THREE.CanvasTexture(bedCanvas);
    bedTexture.wrapS = THREE.RepeatWrapping;
    bedTexture.wrapT = THREE.RepeatWrapping;
    bedTexture.repeat.set(4, 2.5);

    const bedMat = new THREE.MeshStandardMaterial({
      map: bedTexture,
      roughness: 0.85,
      metalness: 0.1,
      color: 0x6e786b
    });

    riverBedMesh = new THREE.Mesh(bedGeo, bedMat);
    riverBedMesh.receiveShadow = true;
    scene.add(riverBedMesh);

    // 2. Add realistic River Rocks & Boulders on riverbed
    const rockGeo = new THREE.DodecahedronGeometry(0.35, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x47514a,
      roughness: 0.9,
      metalness: 0.05
    });

    const rockCoords = [
      { x: -4.5, z: 0.5, s: 1.1 },
      { x: -3.8, z: -1.2, s: 0.8 },
      { x: -1.5, z: 1.2, s: 1.3 },
      { x: 0.8, z: -0.8, s: 1.0 },
      { x: 2.2, z: 1.1, s: 0.7 },
      { x: 4.0, z: -0.5, s: 1.4 },
      { x: -0.2, z: -1.6, s: 0.9 },
      { x: 5.1, z: 0.8, s: 0.95 }
    ];

    rockCoords.forEach(coord => {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.scale.set(coord.s, coord.s * 0.65, coord.s * 0.85);
      rock.position.set(coord.x, BED_LEVEL + 0.35 * coord.s, coord.z);
      rock.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      scene.add(rock);
    });
  }

  // Helper: Procedural gravel canvas texture
  function createProceduralGravelTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base river mud tone
    ctx.fillStyle = '#4c5243';
    ctx.fillRect(0, 0, 512, 512);

    // Speckles and pebble spots
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = Math.random() * 4 + 1;
      const grey = Math.floor(Math.random() * 80 + 70);
      const tone = Math.random() > 0.4 ? `rgb(${grey+10}, ${grey+15}, ${grey-5})` : `rgb(${grey-20}, ${grey-15}, ${grey-30})`;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  // =========================================================================
  // WATER VOLUME & ANIMATED WATER SURFACE
  // =========================================================================
  let waterVolumeMesh;

  function buildWaterVolume() {
    // 1. Dynamic Animated Water Surface (Top Plane)
    waterSurfaceGeometry = new THREE.PlaneGeometry(RIVER_WIDTH, RIVER_DEPTH, 64, 32);
    waterSurfaceGeometry.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b),
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
      metalness: 0.25,
      side: THREE.DoubleSide
    });

    waterSurfaceMesh = new THREE.Mesh(waterSurfaceGeometry, waterMat);
    waterSurfaceMesh.position.y = WATER_LEVEL;
    waterSurfaceMesh.receiveShadow = true;
    scene.add(waterSurfaceMesh);

    // 2. Submerged Water Body (Semi-transparent volume block)
    const waterHeight = WATER_LEVEL - BED_LEVEL;
    const volGeo = new THREE.BoxGeometry(RIVER_WIDTH, waterHeight, RIVER_DEPTH);
    const volMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b),
      transparent: true,
      opacity: 0.35,
      roughness: 0.2,
      transmission: 0.65,
      ior: 1.333, // Index of refraction of fresh water
      depthWrite: false
    });

    waterVolumeMesh = new THREE.Mesh(volGeo, volMat);
    waterVolumeMesh.position.set(0, BED_LEVEL + waterHeight / 2, 0);
    scene.add(waterVolumeMesh);
  }

  // =========================================================================
  // GLASS CROSS-SECTION DISPLAY FRAME & GEOLOGICAL STRATA
  // =========================================================================
  function buildGlassCrossSectionFrame() {
    const frameGroup = new THREE.Group();

    // Glass cutaway front and sides
    const totalHeight = WATER_LEVEL - BED_LEVEL + 0.8;
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x99ddff,
      transparent: true,
      opacity: 0.18,
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.85,
      side: THREE.DoubleSide
    });

    // Front cutaway glass panel
    const frontGlassGeo = new THREE.PlaneGeometry(RIVER_WIDTH, totalHeight);
    const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
    frontGlass.position.set(0, BED_LEVEL + totalHeight / 2 - 0.2, RIVER_DEPTH / 2);
    frameGroup.add(frontGlass);

    // Back cutaway glass panel
    const backGlass = new THREE.Mesh(frontGlassGeo, glassMat);
    backGlass.position.set(0, BED_LEVEL + totalHeight / 2 - 0.2, -RIVER_DEPTH / 2);
    frameGroup.add(backGlass);

    // Left and Right Earth Cutaway Stratification Panels
    const strataGeo = new THREE.PlaneGeometry(RIVER_DEPTH, totalHeight);
    strataGeo.rotateY(Math.PI / 2);

    const strataCanvas = createStrataTexture();
    const strataTex = new THREE.CanvasTexture(strataCanvas);
    const strataMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      roughness: 0.9,
      side: THREE.DoubleSide
    });

    const leftStrata = new THREE.Mesh(strataGeo, strataMat);
    leftStrata.position.set(-RIVER_WIDTH / 2, BED_LEVEL + totalHeight / 2 - 0.2, 0);
    frameGroup.add(leftStrata);

    const rightStrata = new THREE.Mesh(strataGeo, strataMat);
    rightStrata.position.set(RIVER_WIDTH / 2, BED_LEVEL + totalHeight / 2 - 0.2, 0);
    rightStrata.rotation.y = Math.PI;
    frameGroup.add(rightStrata);

    // Sleek scientific border wireframe / frame bars
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x00d2ff,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0x004466,
      emissiveIntensity: 0.35
    });

    const barGeoH = new THREE.CylinderGeometry(0.04, 0.04, RIVER_WIDTH, 8);
    barGeoH.rotateZ(Math.PI / 2);

    // Top front rim
    const topBar = new THREE.Mesh(barGeoH, barMat);
    topBar.position.set(0, WATER_LEVEL, RIVER_DEPTH / 2);
    frameGroup.add(topBar);

    // Bottom front rim
    const botBar = new THREE.Mesh(barGeoH, barMat);
    botBar.position.set(0, BED_LEVEL - 0.1, RIVER_DEPTH / 2);
    frameGroup.add(botBar);

    scene.add(frameGroup);
  }

  function createStrataTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Geological layers: Topsoil, Silt, Sand/Gravel, Bedrock
    ctx.fillStyle = '#22381f'; // Top grass/humus
    ctx.fillRect(0, 0, 256, 80);

    ctx.fillStyle = '#4b382a'; // Clay silt layer
    ctx.fillRect(0, 80, 256, 140);

    ctx.fillStyle = '#6e5e49'; // Sandy gravel aquifer
    ctx.fillRect(0, 220, 256, 150);

    ctx.fillStyle = '#31373e'; // Dense bedrock
    ctx.fillRect(0, 370, 256, 142);

    // Add noise lines
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const y = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y + (Math.random() - 0.5) * 20);
      ctx.stroke();
    }
    return canvas;
  }

  // =========================================================================
  // AQUATIC FLORA (Submerged River Plants / Macrophytes)
  // =========================================================================
  function buildAquaticFlora() {
    const plantMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.5,
      metalness: 0.1,
      side: THREE.DoubleSide
    });

    const plantClusters = [
      { x: -5.0, z: -0.8, count: 7, height: 1.8 },
      { x: -4.2, z: 0.9, count: 6, height: 1.5 },
      { x: -2.2, z: -1.0, count: 5, height: 1.4 },
      { x: 1.8, z: 0.8, count: 8, height: 1.9 },
      { x: 3.2, z: -1.2, count: 6, height: 1.6 },
      { x: 4.8, z: 0.4, count: 7, height: 1.7 }
    ];

    plantClusters.forEach(cluster => {
      for (let i = 0; i < cluster.count; i++) {
        const bladeGeo = new THREE.ConeGeometry(0.08, cluster.height, 4);
        bladeGeo.translate(0, cluster.height / 2, 0);

        const blade = new THREE.Mesh(bladeGeo, plantMat.clone());
        const offsetX = (Math.random() - 0.5) * 0.7;
        const offsetZ = (Math.random() - 0.5) * 0.7;
        blade.position.set(cluster.x + offsetX, BED_LEVEL + 0.1, cluster.z + offsetZ);
        blade.rotation.y = Math.random() * Math.PI;
        blade.rotation.z = (Math.random() - 0.5) * 0.15;

        // Custom sway data
        blade.userData = {
          baseRotZ: blade.rotation.z,
          baseRotX: blade.rotation.x,
          phase: Math.random() * Math.PI * 2,
          speed: 1.2 + Math.random() * 0.8,
          originalColor: new THREE.Color(0x22c55e)
        };

        aquaticPlants.push(blade);
        scene.add(blade);
      }
    });
  }

  // =========================================================================
  // RIVER FISH (Indicator Species for UN SDG 6.3 Health)
  // =========================================================================
  function buildFishSchool() {
    // Shared streamlined fusiform body geometry (Lathe rotated to face +X)
    const bodyProfile = [
      new THREE.Vector2(0.001, -0.22),
      new THREE.Vector2(0.017, -0.19),
      new THREE.Vector2(0.032, -0.14),
      new THREE.Vector2(0.052, -0.07),
      new THREE.Vector2(0.070,  0.00),
      new THREE.Vector2(0.078,  0.06),
      new THREE.Vector2(0.070,  0.12),
      new THREE.Vector2(0.048,  0.17),
      new THREE.Vector2(0.022,  0.205),
      new THREE.Vector2(0.000,  0.215)
    ];
    const bodyGeo = new THREE.LatheGeometry(bodyProfile, 16);
    bodyGeo.rotateZ(-Math.PI / 2); // +Y snout becomes +X forward
    bodyGeo.scale(1.0, 1.08, 0.50); // Lateral compression for natural trout/dace profile
    bodyGeo.computeVertexNormals();

    // Bake natural counter-shading (dark dorsal back -> silver flank -> pale belly)
    const posAttr = bodyGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const dorsalCol = new THREE.Color(0x1d4f6e);
    const flankCol = new THREE.Color(0x93c5fd);
    const bellyCol = new THREE.Color(0xf1f5f9);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const py = posAttr.getY(i);
      const t = THREE.MathUtils.clamp((py + 0.08) / 0.16, 0, 1); // 0 = belly, 1 = dorsal ridge
      if (t < 0.52) {
        tmpCol.copy(bellyCol).lerp(flankCol, t / 0.52);
      } else {
        tmpCol.copy(flankCol).lerp(dorsalCol, (t - 0.52) / 0.48);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    bodyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Shared Forked Caudal (Tail) Fin Geometry
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0.016);
    tailShape.quadraticCurveTo(-0.07, 0.065, -0.155, 0.105);
    tailShape.quadraticCurveTo(-0.105, 0.035, -0.085, 0.0);
    tailShape.quadraticCurveTo(-0.105, -0.035, -0.155, -0.105);
    tailShape.quadraticCurveTo(-0.07, -0.065, 0, -0.016);
    tailShape.closePath();
    const tailGeo = new THREE.ShapeGeometry(tailShape);

    // Shared Dorsal (Top Body) Fin Geometry
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0.04, 0);
    dorsalShape.quadraticCurveTo(-0.01, 0.095, -0.075, 0.082);
    dorsalShape.quadraticCurveTo(-0.055, 0.04, -0.075, -0.01);
    dorsalShape.closePath();
    const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);

    // Shared Pectoral (Side Body) Fin Geometry
    const pectoralShape = new THREE.Shape();
    pectoralShape.moveTo(0, 0);
    pectoralShape.quadraticCurveTo(-0.045, 0.02, -0.095, -0.015);
    pectoralShape.quadraticCurveTo(-0.06, -0.045, -0.015, -0.025);
    pectoralShape.closePath();
    const pectoralGeo = new THREE.ShapeGeometry(pectoralShape);

    // Shared Anal (Underside Rear) Fin Geometry
    const analShape = new THREE.Shape();
    analShape.moveTo(0.025, 0);
    analShape.quadraticCurveTo(-0.01, -0.05, -0.055, -0.042);
    analShape.quadraticCurveTo(-0.035, -0.015, -0.045, 0.005);
    analShape.closePath();
    const analGeo = new THREE.ShapeGeometry(analShape);

    // Shared Eye Geometries & Materials
    const scleraGeo = new THREE.SphereGeometry(0.015, 10, 10);
    scleraGeo.scale(1.0, 1.0, 0.65);
    const pupilGeo = new THREE.SphereGeometry(0.009, 8, 8);
    const scleraMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.15
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.08,
      metalness: 0.2
    });

    // Species / Tonal Palette (reused across school for performance)
    const speciesPalettes = [
      {
        bodyMat: new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          vertexColors: true,
          metalness: 0.35,
          roughness: 0.28
        }),
        finMat: new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.78,
          roughness: 0.35,
          side: THREE.DoubleSide
        })
      },
      {
        bodyMat: new THREE.MeshStandardMaterial({
          color: 0xd9f99d,
          vertexColors: true,
          metalness: 0.30,
          roughness: 0.30
        }),
        finMat: new THREE.MeshStandardMaterial({
          color: 0xa3e635,
          transparent: true,
          opacity: 0.75,
          roughness: 0.35,
          side: THREE.DoubleSide
        })
      },
      {
        bodyMat: new THREE.MeshStandardMaterial({
          color: 0xfde68a,
          vertexColors: true,
          metalness: 0.35,
          roughness: 0.28
        }),
        finMat: new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.75,
          roughness: 0.35,
          side: THREE.DoubleSide
        })
      }
    ];

    const FISH_COUNT = 8;
    for (let i = 0; i < FISH_COUNT; i++) {
      const palette = speciesPalettes[i % speciesPalettes.length];
      const fish = new THREE.Group();
      fish.rotation.order = 'YZX'; // Yaw -> Pitch -> Roll

      // Main body mesh (pivots slightly for swimming S-curve)
      const bodyMesh = new THREE.Mesh(bodyGeo, palette.bodyMat);
      bodyMesh.castShadow = true;
      fish.add(bodyMesh);

      // Dorsal fin on top of body
      const dorsalFin = new THREE.Mesh(dorsalGeo, palette.finMat);
      dorsalFin.position.set(0.0, 0.064, 0);
      bodyMesh.add(dorsalFin);

      // Anal fin on underside rear
      const analFin = new THREE.Mesh(analGeo, palette.finMat);
      analFin.position.set(-0.095, -0.048, 0);
      bodyMesh.add(analFin);

      // Pectoral fins (left & right body flanks)
      const pectoralLeft = new THREE.Mesh(pectoralGeo, palette.finMat);
      pectoralLeft.position.set(0.055, -0.028, 0.032);
      pectoralLeft.rotation.set(-0.18, 0.42, 0);
      bodyMesh.add(pectoralLeft);

      const pectoralRight = new THREE.Mesh(pectoralGeo, palette.finMat);
      pectoralRight.position.set(0.055, -0.028, -0.032);
      pectoralRight.rotation.set(0.18, -0.42, 0);
      bodyMesh.add(pectoralRight);

      // Left & Right Eyes (sclera + dark pupil)
      const eyeLeft = new THREE.Mesh(scleraGeo, scleraMat);
      eyeLeft.position.set(0.142, 0.020, 0.024);
      const pupilLeft = new THREE.Mesh(pupilGeo, pupilMat);
      pupilLeft.position.set(0.002, 0, 0.005);
      eyeLeft.add(pupilLeft);
      bodyMesh.add(eyeLeft);

      const eyeRight = new THREE.Mesh(scleraGeo, scleraMat);
      eyeRight.position.set(0.142, 0.020, -0.024);
      const pupilRight = new THREE.Mesh(pupilGeo, pupilMat);
      pupilRight.position.set(0.002, 0, -0.005);
      eyeRight.add(pupilRight);
      bodyMesh.add(eyeRight);

      // Articulated Caudal (Tail) Fin Pivot at tail peduncle
      const tailPivot = new THREE.Group();
      tailPivot.position.set(-0.205, 0, 0);
      const tailFin = new THREE.Mesh(tailGeo, palette.finMat);
      tailPivot.add(tailFin);
      fish.add(tailPivot);

      // Position & scale variation
      const fishScale = 0.85 + Math.random() * 0.35;
      fish.scale.set(fishScale, fishScale, fishScale);

      const startX = (Math.random() - 0.5) * 9;
      const startY = BED_LEVEL + 0.7 + Math.random() * 1.9;
      const startZ = (Math.random() - 0.5) * 3.6;
      fish.position.set(startX, startY, startZ);

      const initialYaw = Math.random() > 0.5 ? (Math.random() - 0.5) * 0.6 : Math.PI + (Math.random() - 0.5) * 0.6;
      fish.rotation.y = initialYaw;

      fish.userData = {
        baseSpeed: 0.75 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        swimPhase: Math.random() * Math.PI * 2,
        yaw: initialYaw,
        targetYaw: initialYaw,
        yBase: startY,
        wanderTimer: 1.5 + Math.random() * 3.0,
        bodyMesh: bodyMesh,
        tailPivot: tailPivot,
        pectoralLeft: pectoralLeft,
        pectoralRight: pectoralRight
      };

      fishSchool.push(fish);
      scene.add(fish);
    }
  }

  // =========================================================================
  // OXYGEN BUBBLE PARTICLE SYSTEM
  // =========================================================================
  function buildBubbleSystem() {
    const BUBBLE_COUNT = 75;
    const bubbleGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      roughness: 0.05,
      metalness: 0.1,
      transmission: 0.9
    });

    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
      resetBubble(bubble, true);
      bubbleParticleGroup.push(bubble);
      scene.add(bubble);
    }
  }

  function resetBubble(bubble, initial = false) {
    // Spawn near plants or riverbed
    const randomPlant = aquaticPlants[Math.floor(Math.random() * aquaticPlants.length)];
    const px = randomPlant ? randomPlant.position.x + (Math.random() - 0.5) * 0.4 : (Math.random() - 0.5) * 10;
    const pz = randomPlant ? randomPlant.position.z + (Math.random() - 0.5) * 0.4 : (Math.random() - 0.5) * 4;

    bubble.position.x = px;
    bubble.position.z = pz;
    bubble.position.y = initial ? (BED_LEVEL + Math.random() * (WATER_LEVEL - BED_LEVEL)) : BED_LEVEL + 0.1;

    const scale = 0.5 + Math.random() * 0.9;
    bubble.scale.set(scale, scale, scale);

    bubble.userData = {
      riseSpeed: 0.015 + Math.random() * 0.02,
      wobbleSpeed: 2.0 + Math.random() * 3.0,
      wobbleOffset: Math.random() * Math.PI * 2
    };
  }

  // =========================================================================
  // 3D OBJECT SPAWNING & FALLING PHYSICS (Items)
  // =========================================================================

  // 1. Drop Plastic Straw (Bad)
  function spawnPlasticStraw() {
    // Model a striped cylinder
    const strawGroup = new THREE.Group();
    const length = 1.3;
    const radius = 0.045;

    const strawGeo = new THREE.CylinderGeometry(radius, radius, length, 12);
    // Red-and-white striped procedural look
    const stripeTex = createStripedTexture('#ffffff', '#ef4444');
    const strawMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      roughness: 0.25,
      metalness: 0.05
    });

    const strawMesh = new THREE.Mesh(strawGeo, strawMat);
    strawMesh.castShadow = true;
    strawGroup.add(strawMesh);

    // Initial position above water
    const startX = (Math.random() - 0.5) * 5;
    const startZ = (Math.random() - 0.5) * 2;
    strawGroup.position.set(startX, 4.5, startZ);
    strawGroup.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);

    strawGroup.userData = {
      type: 'plastic-straw',
      vy: -0.06,
      vx: (Math.random() - 0.5) * 0.015,
      vz: (Math.random() - 0.5) * 0.015,
      rotSpeedX: 0.03,
      rotSpeedZ: 0.025,
      isInWater: false,
      restY: WATER_LEVEL - 0.08 + (Math.random() - 0.5) * 0.05,
      bobPhase: Math.random() * Math.PI * 2,
      persists: true
    };

    scene.add(strawGroup);
    activeFloatingItems.push(strawGroup);
    state.debrisItemsCount++;

    audioSynth.playBadAlert();
    triggerNotification('Plastic Straw dropped: Synthetic non-biodegradable waste persists for centuries.');
    applyEnvironmentalImpact('plasticStraw');
  }

  // 2. Drop Paper Straw (Good)
  function spawnPaperStraw() {
    const strawGroup = new THREE.Group();
    const length = 1.25;
    const radius = 0.045;

    const strawGeo = new THREE.CylinderGeometry(radius, radius, length, 12);
    // Unbleached Kraft paper tone
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xd2b48c,
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0.95
    });

    const strawMesh = new THREE.Mesh(strawGeo, strawMat);
    strawMesh.castShadow = true;
    strawGroup.add(strawMesh);

    const startX = (Math.random() - 0.5) * 5;
    const startZ = (Math.random() - 0.5) * 2;
    strawGroup.position.set(startX, 4.5, startZ);
    strawGroup.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);

    strawGroup.userData = {
      type: 'paper-straw',
      vy: -0.06,
      vx: (Math.random() - 0.5) * 0.015,
      vz: (Math.random() - 0.5) * 0.015,
      rotSpeedX: 0.03,
      rotSpeedZ: 0.02,
      isInWater: false,
      restY: WATER_LEVEL - 0.1,
      bobPhase: Math.random() * Math.PI * 2,
      mesh: strawMesh,
      decomposeTimer: 0,
      decomposing: false
    };

    scene.add(strawGroup);
    activeFloatingItems.push(strawGroup);

    audioSynth.playGoodAlert();
    triggerNotification('Paper Straw dropped: Biodegradable cellulose decomposes naturally.');
    applyEnvironmentalImpact('paperStraw');
  }

  // 3. Pour Chemical Cleaner (Bad)
  function pourChemicalCleaner() {
    // Model a chemical bottle with hazard label that tilts and pours
    const bottleGroup = createBottleMesh(0x9333ea, 'toxic'); // Purple/hazmat bottle
    const pourX = (Math.random() - 0.5) * 4;
    const pourZ = (Math.random() - 0.5) * 1.5;
    bottleGroup.position.set(pourX, 3.2, pourZ);
    scene.add(bottleGroup);

    // Stream animation
    const stream = createPourStream(pourX, pourZ, 0x22c55e, 0x10b981); // Neon toxic plume
    activePourStreams.push({
      bottle: bottleGroup,
      stream: stream,
      timer: 0,
      duration: 3.5,
      type: 'chemical'
    });

    audioSynth.playBadAlert();
    triggerNotification('Chemical Cleaner poured: Surfactants & phosphates deplete dissolved oxygen.');
    applyEnvironmentalImpact('chemicalCleaner');
  }

  // 4. Pour Eco Cleaner (Good)
  function pourEcoCleaner() {
    // Model an eco bottle with green leaf accents
    const bottleGroup = createBottleMesh(0x10b981, 'eco');
    const pourX = (Math.random() - 0.5) * 4;
    const pourZ = (Math.random() - 0.5) * 1.5;
    bottleGroup.position.set(pourX, 3.2, pourZ);
    scene.add(bottleGroup);

    // Stream animation
    const stream = createPourStream(pourX, pourZ, 0x6ee7b7, 0x06b6d4); // Bright sparkling blue/green
    activePourStreams.push({
      bottle: bottleGroup,
      stream: stream,
      timer: 0,
      duration: 3.2,
      type: 'eco'
    });

    audioSynth.playGoodAlert();
    triggerNotification('Eco Cleaner applied: Probiotic bio-enzymes digest contaminants and restore clarity.');
    applyEnvironmentalImpact('ecoCleaner');
  }

  // 5. Pour Cooking Oil (Bad)
  function pourCookingOil() {
    const bottleGroup = createBottleMesh(0xf59e0b, 'oil'); // Amber oil jug
    const pourX = (Math.random() - 0.5) * 4;
    const pourZ = (Math.random() - 0.5) * 1.5;
    bottleGroup.position.set(pourX, 3.2, pourZ);
    scene.add(bottleGroup);

    const stream = createPourStream(pourX, pourZ, 0xf59e0b, 0xd97706);
    activePourStreams.push({
      bottle: bottleGroup,
      stream: stream,
      timer: 0,
      duration: 3.5,
      type: 'oil',
      oilPos: { x: pourX, z: pourZ }
    });

    audioSynth.playBadAlert();
    triggerNotification('Cooking Oil poured: Forms surface film blocking atmospheric oxygen diffusion.');
    applyEnvironmentalImpact('cookingOil');
  }

  // Helper: Striped Texture for Plastic Straw
  function createStripedTexture(color1, color2) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color1;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = color2;
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 32, 0);
      ctx.lineTo(i - 32, 128);
      ctx.lineTo(i - 64, 128);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4);
    return tex;
  }

  // Helper: 3D Bottle Model
  function createBottleMesh(mainColorHex, badgeType) {
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.9, 16);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: mainColorHex,
      roughness: 0.3,
      metalness: 0.1
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    group.add(body);

    // Neck
    const neckGeo = new THREE.CylinderGeometry(0.12, 0.18, 0.35, 16);
    const neck = new THREE.Mesh(neckGeo, bodyMat);
    neck.position.y = 0.55;
    group.add(neck);

    // Cap
    const capGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.15, 16);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.78;
    group.add(cap);

    // Tilting angle for pouring
    group.rotation.z = 0;
    return group;
  }

  // Helper: Pouring Particle Stream
  function createPourStream(x, z, c1, c2) {
    const group = new THREE.Group();
    const particleCount = 28;
    const dropletGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const dropletMat = new THREE.MeshBasicMaterial({
      color: c1,
      transparent: true,
      opacity: 0.85
    });

    for (let i = 0; i < particleCount; i++) {
      const drop = new THREE.Mesh(dropletGeo, dropletMat);
      drop.position.set(
        x + (Math.random() - 0.5) * 0.1,
        2.6 - (i / particleCount) * 1.6,
        z + (Math.random() - 0.5) * 0.1
      );
      drop.scale.set(0.6 + Math.random() * 0.5, 1.2, 0.6 + Math.random() * 0.5);
      drop.userData = { vy: -0.08 - Math.random() * 0.04, startY: drop.position.y };
      group.add(drop);
    }

    scene.add(group);
    return group;
  }

  // Helper: Create Spreading Oil Slick
  function createOilSlick(x, z) {
    const slickGeo = new THREE.CircleGeometry(0.5, 24);
    slickGeo.rotateX(-Math.PI / 2);

    const slickMat = new THREE.MeshStandardMaterial({
      color: 0x6e591e,
      roughness: 0.05,
      metalness: 0.75,
      transparent: true,
      opacity: 0.82,
      depthWrite: false
    });

    const slickMesh = new THREE.Mesh(slickGeo, slickMat);
    slickMesh.position.set(x, WATER_LEVEL + 0.008, z);
    scene.add(slickMesh);

    activeOilSlicks.push({
      mesh: slickMesh,
      radius: 0.5,
      maxRadius: 2.2 + Math.random() * 0.8,
      expandSpeed: 0.015
    });
  }

  // Helper: Create Submerged Toxic Cloud Plume
  function createToxicCloud(x, z) {
    const cloudGeo = new THREE.SphereGeometry(0.4, 12, 12);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.6,
      depthWrite: false
    });

    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.position.set(x, WATER_LEVEL - 0.5, z);
    scene.add(cloudMesh);

    activeToxicClouds.push({
      mesh: cloudMesh,
      scale: 0.4,
      maxScale: 2.8,
      driftY: -0.005,
      opacity: 0.6
    });
  }

  // Splash ring effect at water surface
  function createSplash(x, z) {
    audioSynth.playSplash();

    const ringGeo = new THREE.RingGeometry(0.08, 0.16, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(x, WATER_LEVEL + 0.01, z);
    scene.add(ring);

    splashRings.push({
      mesh: ring,
      scale: 1,
      maxScale: 6,
      opacity: 0.9
    });
  }

  // =========================================================================
  // RESET RIVER
  // =========================================================================
  function resetRiver() {
    audioSynth.playResetTone();

    // 1. Clear floating items
    activeFloatingItems.forEach(item => scene.remove(item));
    activeFloatingItems = [];

    // 2. Clear oil slicks
    activeOilSlicks.forEach(s => scene.remove(s.mesh));
    activeOilSlicks = [];

    // 3. Clear toxic clouds
    activeToxicClouds.forEach(c => scene.remove(c.mesh));
    activeToxicClouds = [];

    // 4. Clear pour streams
    activePourStreams.forEach(p => {
      scene.remove(p.bottle);
      scene.remove(p.stream);
    });
    activePourStreams = [];

    // 5. Reset states
    state.clarity = 95;
    state.plastic = 5;
    state.ecosystem = 92;
    state.dissolvedOxygen = 8.6;
    state.turbidity = 1.8;
    state.debrisItemsCount = 0;
    targetWaterColor = { ...WATER_COLORS.pristine };

    // Reset plant colors
    aquaticPlants.forEach(plant => {
      plant.material.color.setHex(0x22c55e);
    });

    // Reset fish visibility
    fishSchool.forEach(fish => {
      fish.visible = true;
    });

    triggerNotification('River system restored to pristine ecological baseline.');
    updateUIElements('reset');
  }

  // =========================================================================
  // ENVIRONMENTAL IMPACT LOGIC (UN SDG 6.3 Scientific Mechanics)
  // =========================================================================
  function applyEnvironmentalImpact(action) {
    state.lastAction = action;

    switch (action) {
      case 'plasticStraw':
        state.clarity = Math.max(10, state.clarity - 12);
        state.plastic = Math.min(100, state.plastic + 22);
        state.ecosystem = Math.max(10, state.ecosystem - 14);
        recalcSensors();
        updateWaterColorTarget();
        updateUIElements('plasticStraw');
        break;

      case 'paperStraw':
        // Positive intervention / replacement choice
        state.clarity = Math.min(100, state.clarity + 8);
        state.plastic = Math.max(0, state.plastic - 10);
        state.ecosystem = Math.min(100, state.ecosystem + 9);
        recalcSensors();
        updateWaterColorTarget();
        updateUIElements('paperStraw');
        break;

      case 'chemicalCleaner':
        state.clarity = Math.max(5, state.clarity - 26);
        state.ecosystem = Math.max(5, state.ecosystem - 32);
        recalcSensors();
        updateWaterColorTarget();
        updateUIElements('chemicalCleaner');
        break;

      case 'ecoCleaner':
        state.clarity = Math.min(100, state.clarity + 24);
        state.ecosystem = Math.min(100, state.ecosystem + 28);
        // Neutralize active toxic plumes
        activeToxicClouds.forEach(c => { c.opacity *= 0.3; });
        recalcSensors();
        updateWaterColorTarget();
        updateUIElements('ecoCleaner');
        break;

      case 'cookingOil':
        state.clarity = Math.max(8, state.clarity - 22);
        state.ecosystem = Math.max(8, state.ecosystem - 28);
        recalcSensors();
        updateWaterColorTarget();
        updateUIElements('cookingOil');
        break;
    }
  }

  function recalcSensors() {
    // Dissolved oxygen (DO) correlates with ecosystem health & oil blockade
    let baseDO = (state.ecosystem / 100) * 9.2;
    if (activeOilSlicks.length > 0) {
      baseDO *= 0.75; // Surface barrier reduces re-aeration
    }
    state.dissolvedOxygen = Math.max(1.1, parseFloat(baseDO.toFixed(1)));

    // Turbidity (NTU) inversely scales with clarity
    let baseNTU = 1.0 + ((100 - state.clarity) / 100) * 38;
    state.turbidity = parseFloat(baseNTU.toFixed(1));
  }

  function updateWaterColorTarget() {
    if (state.ecosystem < 30) {
      targetWaterColor = { ...WATER_COLORS.deadZone };
    } else if (activeOilSlicks.length > 0) {
      targetWaterColor = { ...WATER_COLORS.oily };
    } else if (state.clarity < 50) {
      targetWaterColor = { ...WATER_COLORS.toxic };
    } else if (state.clarity < 75) {
      targetWaterColor = { ...WATER_COLORS.murky };
    } else {
      targetWaterColor = { ...WATER_COLORS.pristine };
    }

    // Wilt / darken plants if ecosystem is critical
    aquaticPlants.forEach(plant => {
      if (state.ecosystem < 40) {
        plant.material.color.setHex(0x55502c); // Wilted brown
      } else if (state.ecosystem < 70) {
        plant.material.color.setHex(0x65a30d); // Stressed olive
      } else {
        plant.material.color.setHex(0x22c55e); // Lush green
      }
    });

    // Fish behavior: flee or hide when water is toxic/anoxic
    fishSchool.forEach(fish => {
      if (state.dissolvedOxygen < 3.5) {
        fish.visible = false; // Fish perished or fled
      } else {
        fish.visible = true;
      }
    });
  }

  // =========================================================================
  // UI & DASHBOARD UPDATES
  // =========================================================================
  const IMPACT_KNOWLEDGE_BASE = {
    baseline: {
      title: 'Pristine Baseline Equilibrium',
      name: 'Natural River Ecosystem Equilibrium',
      desc: 'The freshwater cross-section is currently in a healthy, biodiverse equilibrium. Submerged macrophytes actively generate dissolved oxygen through photosynthesis, supporting benthic macroinvertebrates and fish.',
      sdgDetail: 'Target 6.3 calls for improving water quality by eliminating dumping, halving untreated wastewater, and significantly increasing safe water recycling globally.',
      type: 'good',
      delta: 'Equilibrium'
    },
    plasticStraw: {
      title: 'Non-Biodegradable Synthetic Polymer',
      name: 'Plastic Straw (Polypropylene #5 Contamination)',
      desc: 'Single-use plastic straws take over 200–500 years to fragment. They never truly biodegrade, instead disintegrating into microplastics (<5mm). River organisms ingest these fragments, causing gastrointestinal blockage, starvation, and toxic endocrine disruption across the aquatic trophic pyramid.',
      sdgDetail: 'UN SDG 6.3 Target: "Eliminate dumping and minimize release of hazardous materials." Microplastics in rivers bioaccumulate into agricultural irrigation and drinking water reservoirs.',
      type: 'bad',
      delta: '-12% Clarity | +22% Plastic'
    },
    paperStraw: {
      title: 'Certified Compostable Alternative',
      name: 'Paper Straw (Renewable Plant Cellulose)',
      desc: 'Plant-derived cellulose straws decompose in freshwater within 6 to 12 weeks via natural microbial enzymatic activity. They leave no persistent synthetic microfibers or persistent bioaccumulative toxins (PBTs), safeguarding riverbed filter feeders.',
      sdgDetail: 'Transitioning to biodegradable consumer goods directly prevents waterway contamination at the source, an essential upstream intervention advocated by UN SDG 6.',
      type: 'good',
      delta: '+8% Clarity | -10% Plastic'
    },
    chemicalCleaner: {
      title: 'Surfactants & Synthetic Phosphates',
      name: 'Industrial Chemical Detergent Discharge',
      desc: 'Household cleaners containing phosphates trigger acute eutrophication—explosive algal blooms followed by rapid bacterial decomposition that strips the water of dissolved oxygen (DO). Surfactants disrupt the gill membranes of river fish, inducing respiratory asphyxiation.',
      sdgDetail: 'SDG 6.3 directly aims to "halve the proportion of untreated wastewater and substantially increase recycling." Untreated domestic detergent runoff is a primary driver of freshwater dead zones.',
      type: 'bad',
      delta: '-26% Clarity | -32% Health'
    },
    ecoCleaner: {
      title: 'Probiotic Bio-Enzymatic Neutralizer',
      name: 'Eco-Friendly Biodegradable Solution',
      desc: 'Plant-based surfactants and beneficial bacterial cultures digest lipid residues and break down organic pollutants into harmless water and carbon dioxide without depleting dissolved oxygen or altering aquatic pH.',
      sdgDetail: 'Encouraging green chemistry and non-toxic household formulations eliminates hazardous chemical pollution before water enters natural stormwater runoff and municipal drain basins.',
      type: 'good',
      delta: '+24% Clarity | +28% Health'
    },
    cookingOil: {
      title: 'Hydrophobic Lipid Barrier',
      name: 'Used Cooking Oil & Grease Plume',
      desc: 'Just one liter of poured cooking oil can contaminate up to 1,000,000 liters of freshwater. Oil forms an impermeable monomolecular film over the river surface, cutting off atmospheric gas exchange and starving benthic life of oxygen while coating bird feathers and aquatic vegetation.',
      sdgDetail: 'SDG 6.3 mandates the elimination of hazardous dumping into urban drains and rivers. Proper used cooking oil recovery and biofuel recycling prevents municipal sewer greasebergs and river contamination.',
      type: 'bad',
      delta: '-22% Clarity | -28% Health'
    },
    reset: {
      title: 'Ecological Restoration',
      name: 'River Natural Recovery & Re-Aeration',
      desc: 'Sediment flush, mechanical filtration, and continuous photosynthetic aeration have restored the freshwater basin to its pristine baseline water quality index.',
      sdgDetail: 'Active river restoration demonstrates the rapid resilience of freshwater habitats when anthropogenic dumping and chemical discharges cease.',
      type: 'good',
      delta: 'Restored to 95% WQI'
    }
  };

  function updateUIElements(actionKey) {
    const data = IMPACT_KNOWLEDGE_BASE[actionKey] || IMPACT_KNOWLEDGE_BASE.baseline;

    // 1. Overall Water Quality Index (WQI) Score
    const overallWQI = Math.round((state.clarity * 0.4) + ((100 - state.plastic) * 0.25) + (state.ecosystem * 0.35));
    const scoreText = document.getElementById('overallScoreText');
    const ringCircle = document.getElementById('healthRingCircle');
    if (scoreText) scoreText.textContent = overallWQI;

    // Circumference = 2 * PI * 40 = ~251.2
    const totalCircumference = 251.2;
    const offset = totalCircumference - (overallWQI / 100) * totalCircumference;
    if (ringCircle) {
      ringCircle.style.strokeDashoffset = offset;
      if (overallWQI >= 75) {
        ringCircle.style.stroke = '#10b981';
      } else if (overallWQI >= 45) {
        ringCircle.style.stroke = '#f59e0b';
      } else {
        ringCircle.style.stroke = '#f43f5e';
      }
    }

    // 2. Bar Graphs
    const valClarity = document.getElementById('valClarity');
    const barClarity = document.getElementById('barClarity');
    if (valClarity) valClarity.textContent = `${Math.round(state.clarity)}%`;
    if (barClarity) barClarity.style.width = `${Math.round(state.clarity)}%`;

    const valPlastic = document.getElementById('valPlastic');
    const barPlastic = document.getElementById('barPlastic');
    if (valPlastic) valPlastic.textContent = `${Math.round(state.plastic)}%`;
    if (barPlastic) barPlastic.style.width = `${Math.round(state.plastic)}%`;

    const valEcosystem = document.getElementById('valEcosystem');
    const barEcosystem = document.getElementById('barEcosystem');
    if (valEcosystem) valEcosystem.textContent = `${Math.round(state.ecosystem)}%`;
    if (barEcosystem) barEcosystem.style.width = `${Math.round(state.ecosystem)}%`;

    // 3. Telemetry sensors
    const valDO = document.getElementById('valDO');
    const statusDO = document.getElementById('statusDO');
    if (valDO) valDO.innerHTML = `${state.dissolvedOxygen} <small>mg/L</small>`;
    if (statusDO) {
      if (state.dissolvedOxygen >= 7.0) {
        statusDO.className = 'sensor-status status-good';
        statusDO.textContent = 'Saturated';
      } else if (state.dissolvedOxygen >= 4.0) {
        statusDO.className = 'sensor-status status-warning';
        statusDO.textContent = 'Hypoxic';
      } else {
        statusDO.className = 'sensor-status status-bad';
        statusDO.textContent = 'Anoxic';
      }
    }

    const valTurbidity = document.getElementById('valTurbidity');
    const statusTurbidity = document.getElementById('statusTurbidity');
    if (valTurbidity) valTurbidity.innerHTML = `${state.turbidity} <small>NTU</small>`;
    if (statusTurbidity) {
      if (state.turbidity <= 5) {
        statusTurbidity.className = 'sensor-status status-good';
        statusTurbidity.textContent = 'Clear';
      } else if (state.turbidity <= 15) {
        statusTurbidity.className = 'sensor-status status-warning';
        statusTurbidity.textContent = 'Murky';
      } else {
        statusTurbidity.className = 'sensor-status status-bad';
        statusTurbidity.textContent = 'Turbid';
      }
    }

    const valDebris = document.getElementById('valDebrisCount');
    const statusDebris = document.getElementById('statusDebris');
    if (valDebris) valDebris.innerHTML = `${state.debrisItemsCount} <small>items</small>`;
    if (statusDebris) {
      if (state.debrisItemsCount === 0) {
        statusDebris.className = 'sensor-status status-good';
        statusDebris.textContent = 'Pristine';
      } else if (state.debrisItemsCount <= 3) {
        statusDebris.className = 'sensor-status status-warning';
        statusDebris.textContent = 'Debris';
      } else {
        statusDebris.className = 'sensor-status status-bad';
        statusDebris.textContent = 'Saturated';
      }
    }

    // 4. Condition Banner in 3D Viewport
    const conditionBanner = document.getElementById('waterConditionBanner');
    const conditionVal = document.getElementById('conditionValue');
    if (conditionVal && conditionBanner) {
      if (overallWQI >= 75) {
        conditionVal.textContent = 'PRISTINE ECOSYSTEM';
        conditionBanner.className = 'water-condition-banner';
      } else if (overallWQI >= 45) {
        conditionVal.textContent = 'STRESSED / EUTROPHIC';
        conditionBanner.className = 'water-condition-banner warning';
      } else {
        conditionVal.textContent = 'CRITICAL ANOXIC DEAD ZONE';
        conditionBanner.className = 'water-condition-banner critical';
      }
    }

    // 5. Impact Explanation Card
    const impactCard = document.querySelector('.impact-card');
    const impactPill = document.getElementById('impactPill');
    const impactTypeTitle = document.getElementById('impactTypeTitle');
    const impactTimestamp = document.getElementById('impactTimestamp');
    const impactItemName = document.getElementById('impactItemName');
    const impactDesc = document.getElementById('impactDescription');
    const impactSdgDetail = document.getElementById('impactSdgDetail');

    if (impactCard) {
      impactCard.className = `impact-card impact-${data.type}`;
    }
    if (impactTypeTitle) impactTypeTitle.textContent = data.title;
    if (impactItemName) impactItemName.textContent = data.name;
    if (impactDesc) impactDesc.textContent = data.desc;
    if (impactSdgDetail) impactSdgDetail.textContent = data.sdgDetail;
    if (impactTimestamp) {
      const now = new Date();
      impactTimestamp.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    // 6. Append to Event History Log
    addHistoryItem(data.name, data.delta, data.type);
  }

  function addHistoryItem(name, delta, type) {
    const list = document.getElementById('historyList');
    const countBadge = document.getElementById('historyCount');
    if (!list) return;

    // Remove empty placeholder
    const emptyNotice = list.querySelector('.history-empty');
    if (emptyNotice) {
      emptyNotice.remove();
    }

    state.actionLog.push({ name, delta, type, time: new Date() });
    if (countBadge) {
      countBadge.textContent = `${state.actionLog.length} events`;
    }

    const li = document.createElement('li');
    li.className = `history-item ${type}`;

    const iconClass = type === 'good' ? 'fa-leaf text-green' : type === 'bad' ? 'fa-triangle-exclamation text-danger' : 'fa-rotate-left text-blue';
    const deltaClass = type === 'good' ? 'pos' : type === 'bad' ? 'neg' : '';

    li.innerHTML = `
      <div class="history-item-content">
        <i class="fa-solid ${iconClass}"></i>
        <span>${name}</span>
      </div>
      <span class="history-item-delta ${deltaClass}">${delta}</span>
    `;

    list.insertBefore(li, list.firstChild);

    // Keep history clean (max 8 visible items)
    if (list.children.length > 8) {
      list.removeChild(list.lastChild);
    }
  }

  function triggerNotification(msg) {
    const toast = document.getElementById('actionToast');
    const toastText = document.getElementById('actionToastText');
    if (!toast || !toastText) return;

    toastText.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 4500);
  }

  // =========================================================================
  // CAMERA PRESETS
  // =========================================================================
  function setupCameraPresets() {
    const buttons = document.querySelectorAll('.cam-btn');
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.getAttribute('data-cam');

        if (view === 'default') {
          animateCamera(0, 1.8, 13.5, 0, -0.4, 0);
        } else if (view === 'underwater') {
          animateCamera(0, -0.8, 5.5, 0, -1.0, 0);
        } else if (view === 'surface') {
          animateCamera(2.5, 3.2, 7.5, 0, 0.8, 0);
        }
      });
    });
  }

  let camAnimation = null;
  function animateCamera(targetX, targetY, targetZ, lookX, lookY, lookZ) {
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const endPos = new THREE.Vector3(targetX, targetY, targetZ);
    const endTarget = new THREE.Vector3(lookX, lookY, lookZ);

    let progress = 0;
    if (camAnimation) cancelAnimationFrame(camAnimation);

    function step() {
      progress += 0.04;
      if (progress >= 1) {
        camera.position.copy(endPos);
        controls.target.copy(endTarget);
        controls.update();
        return;
      }
      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      camera.position.lerpVectors(startPos, endPos, ease);
      controls.target.lerpVectors(startTarget, endTarget, ease);
      controls.update();
      camAnimation = requestAnimationFrame(step);
    }
    step();
  }

  // =========================================================================
  // BUTTONS & EVENT HANDLERS
  // =========================================================================
  function setupButtonListeners() {
    // Buttons
    document.getElementById('btnPlasticStraw')?.addEventListener('click', spawnPlasticStraw);
    document.getElementById('btnPaperStraw')?.addEventListener('click', spawnPaperStraw);
    document.getElementById('btnChemicalCleaner')?.addEventListener('click', pourChemicalCleaner);
    document.getElementById('btnEcoCleaner')?.addEventListener('click', pourEcoCleaner);
    document.getElementById('btnCookingOil')?.addEventListener('click', pourCookingOil);
    document.getElementById('btnResetRiver')?.addEventListener('click', resetRiver);

    // Audio toggle
    const soundToggle = document.getElementById('soundToggle');
    if (soundToggle) {
      soundToggle.addEventListener('click', () => {
        state.audioEnabled = !state.audioEnabled;
        if (state.audioEnabled) {
          soundToggle.classList.remove('muted');
          soundToggle.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Audio: ON</span>';
          audioSynth.playResetTone();
        } else {
          soundToggle.classList.add('muted');
          soundToggle.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> <span>Audio: OFF</span>';
        }
      });
    }
  }

  // Window Resize
  function onWindowResize() {
    if (!renderer || !camera || !container) return;
    const width = container.clientWidth || Math.floor(window.innerWidth * 0.7);
    const height = container.clientHeight || Math.max(400, window.innerHeight - 64);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  // =========================================================================
  // ANIMATION LOOP & PHYSICS
  // =========================================================================
  let clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsedTime = clock.getElapsedTime();

    // 1. Controls update
    controls.update();

    // 2. Animate Water Surface Ripples (Sine/Cosine displacement)
    if (waterSurfaceGeometry) {
      const pos = waterSurfaceGeometry.attributes.position;
      const waveSpeed = 2.2;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const v = pos.getZ(i);
        const wave = Math.sin(u * 1.5 + elapsedTime * waveSpeed) * 0.04 +
                     Math.cos(v * 2.0 + elapsedTime * (waveSpeed * 1.2)) * 0.035 +
                     Math.sin((u + v) * 2.5 + elapsedTime * 1.8) * 0.02;
        pos.setY(i, wave);
      }
      waterSurfaceGeometry.computeVertexNormals();
      waterSurfaceGeometry.attributes.position.needsUpdate = true;
    }

    // 3. Smooth Water Color Lerp
    currentWaterColor.r += (targetWaterColor.r - currentWaterColor.r) * 0.03;
    currentWaterColor.g += (targetWaterColor.g - currentWaterColor.g) * 0.03;
    currentWaterColor.b += (targetWaterColor.b - currentWaterColor.b) * 0.03;

    if (waterSurfaceMesh && waterVolumeMesh) {
      waterSurfaceMesh.material.color.setRGB(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b);
      waterVolumeMesh.material.color.setRGB(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b);
      scene.fog.color.setRGB(currentWaterColor.r * 0.7, currentWaterColor.g * 0.7, currentWaterColor.b * 0.85);
      underwaterAmbience.color.setRGB(currentWaterColor.r * 1.5, currentWaterColor.g * 1.5, currentWaterColor.b * 1.8);
    }

    // 4. Animate Aquatic Plant Sway
    aquaticPlants.forEach(plant => {
      const pData = plant.userData;
      const sway = Math.sin(elapsedTime * pData.speed + pData.phase) * 0.12;
      plant.rotation.z = pData.baseRotZ + sway;
      plant.rotation.x = pData.baseRotX + sway * 0.5;
    });

    // 5. Animate Fish Swimming (3D roaming, banking, articulated tail & pectoral fins)
    const fishBoundX = RIVER_WIDTH / 2 - 1.1;
    const fishBoundZ = RIVER_DEPTH / 2 - 0.7;
    const healthSpeedFactor = 0.55 + 0.45 * (state.ecosystem / 100);

    for (let i = 0; i < fishSchool.length; i++) {
      const fish = fishSchool[i];
      if (!fish.visible) continue;

      const fData = fish.userData;
      const surge = 1.0 + 0.18 * Math.sin(elapsedTime * 1.4 + fData.phase);
      const speed = fData.baseSpeed * healthSpeedFactor * surge;

      // Gentle random wandering
      fData.wanderTimer -= delta;
      if (fData.wanderTimer <= 0) {
        fData.targetYaw += (Math.random() - 0.5) * 0.85;
        fData.yBase = THREE.MathUtils.clamp(
          fData.yBase + (Math.random() - 0.5) * 0.6,
          BED_LEVEL + 0.6,
          WATER_LEVEL - 0.45
        );
        fData.wanderTimer = 1.8 + Math.random() * 2.8;
      }

      // Smooth boundary avoidance inside river cross-section
      if (Math.abs(fish.position.x) > fishBoundX || Math.abs(fish.position.z) > fishBoundZ) {
        const aimX = -fish.position.x * 0.4;
        const aimZ = -fish.position.z * 0.4;
        fData.targetYaw = Math.atan2(-(aimZ - fish.position.z), aimX - fish.position.x);
      }

      // Shortest-angle yaw interpolation
      let yawDiff = fData.targetYaw - fData.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      fData.yaw += yawDiff * Math.min(1, delta * 2.5);

      // Advance forward along local +X heading
      fish.position.x += Math.cos(fData.yaw) * speed * delta;
      fish.position.z += -Math.sin(fData.yaw) * speed * delta;
      fish.position.x = THREE.MathUtils.clamp(fish.position.x, -RIVER_WIDTH / 2 + 0.5, RIVER_WIDTH / 2 - 0.5);
      fish.position.z = THREE.MathUtils.clamp(fish.position.z, -RIVER_DEPTH / 2 + 0.4, RIVER_DEPTH / 2 - 0.4);

      // Smooth vertical undulation & pitch
      const targetY = fData.yBase + Math.sin(elapsedTime * 2.2 + fData.phase) * 0.11;
      const prevY = fish.position.y;
      fish.position.y += (targetY - fish.position.y) * Math.min(1, delta * 3.0);
      const vy = (fish.position.y - prevY) / Math.max(delta, 0.001);

      // Apply yaw, pitch, and inward turn banking (YZX Euler order)
      fish.rotation.y = fData.yaw;
      fish.rotation.z = THREE.MathUtils.clamp(vy * 0.32, -0.26, 0.26);
      fish.rotation.x = THREE.MathUtils.clamp(-yawDiff * 0.35, -0.35, 0.35);

      // Articulated tail sweep, subtle body counter-flex, and pectoral fin rowing
      fData.swimPhase += delta * (7.5 + speed * 5.0);
      const tailSweep = Math.sin(fData.swimPhase);
      const turnEffort = Math.min(0.28, Math.abs(yawDiff) * 0.4);
      fData.tailPivot.rotation.y = tailSweep * (0.36 + turnEffort);
      fData.bodyMesh.rotation.y = -tailSweep * 0.065;

      const pecFlutter = Math.sin(fData.swimPhase * 0.6) * 0.18;
      fData.pectoralLeft.rotation.y = 0.42 + pecFlutter;
      fData.pectoralRight.rotation.y = -0.42 - pecFlutter;
    }

    // 6. Animate Oxygen Bubbles
    // Bubble activity depends on ecosystem health & oil blockade
    let bubbleRate = state.ecosystem / 100;
    if (activeOilSlicks.length > 0) bubbleRate *= 0.3; // Choked by oil
    const activeBubbleLimit = Math.max(5, Math.floor(bubbleParticleGroup.length * bubbleRate));

    bubbleParticleGroup.forEach((bubble, idx) => {
      if (idx > activeBubbleLimit) {
        bubble.visible = false;
        return;
      }
      bubble.visible = true;

      const bData = bubble.userData;
      bubble.position.y += bData.riseSpeed;
      bubble.position.x += Math.sin(elapsedTime * bData.wobbleSpeed + bData.wobbleOffset) * 0.006;

      // Burst at water surface
      if (bubble.position.y >= WATER_LEVEL) {
        if (Math.random() < 0.15) {
          audioSynth.playBubble();
        }
        resetBubble(bubble);
      }
    });

    // 7. Update Falling & Floating Items
    for (let i = activeFloatingItems.length - 1; i >= 0; i--) {
      const item = activeFloatingItems[i];
      const iData = item.userData;

      if (!iData.isInWater) {
        // Falling above water
        item.position.y += iData.vy;
        item.position.x += iData.vx;
        item.position.z += iData.vz;
        item.rotation.x += iData.rotSpeedX;
        item.rotation.z += iData.rotSpeedZ;

        // Hit water surface
        if (item.position.y <= WATER_LEVEL) {
          iData.isInWater = true;
          createSplash(item.position.x, item.position.z);
          iData.vy *= 0.2; // Drag deceleration
        }
      } else {
        // Underwater / Floating behavior
        if (iData.type === 'plastic-straw') {
          // Bobbing slightly on surface
          iData.bobPhase += delta * 2;
          item.position.y = iData.restY + Math.sin(iData.bobPhase) * 0.03;
          item.rotation.z += 0.003;
          item.rotation.x += 0.002;
        } else if (iData.type === 'paperStraw' || iData.type === 'paper-straw') {
          // Biodegradable decomposition animation over ~10s
          iData.decomposeTimer += delta;
          iData.bobPhase += delta * 2;
          item.position.y = iData.restY + Math.sin(iData.bobPhase) * 0.025;

          if (iData.decomposeTimer > 3.0) {
            // Gradually fade and dissolve into organic matter
            const fade = Math.max(0, 1 - (iData.decomposeTimer - 3.0) / 7.0);
            if (iData.mesh) {
              iData.mesh.material.opacity = fade * 0.95;
              iData.mesh.scale.set(fade, fade, fade);
            }
            if (fade <= 0.02) {
              scene.remove(item);
              activeFloatingItems.splice(i, 1);
              continue;
            }
          }
        }
      }
    }

    // 8. Update Pouring Streams & Bottles
    for (let pIdx = activePourStreams.length - 1; pIdx >= 0; pIdx--) {
      const pour = activePourStreams[pIdx];
      pour.timer += delta;

      // Tilt bottle smoothly
      if (pour.timer < 0.6) {
        pour.bottle.rotation.z = (pour.timer / 0.6) * 1.1; // Tilt bottle to ~65 degrees
      }

      // Stream droplet motion
      if (pour.stream) {
        const drops = pour.stream.children;
        drops.forEach(d => {
          d.position.y += d.userData.vy;
          if (d.position.y <= WATER_LEVEL) {
            d.position.y = 2.6; // Cycle stream
          }
        });
      }

      // Spawn environmental reaction after pouring has run for 1s
      if (pour.timer > 1.0 && !pour._spawnedReaction) {
        pour._spawnedReaction = true;
        if (pour.type === 'oil') {
          createOilSlick(pour.oilPos.x, pour.oilPos.z);
        } else if (pour.type === 'chemical') {
          createToxicCloud(pour.bottle.position.x, pour.bottle.position.z);
        }
      }

      // End of pour animation
      if (pour.timer >= pour.duration) {
        // Fade bottle and remove stream
        scene.remove(pour.bottle);
        scene.remove(pour.stream);
        activePourStreams.splice(pIdx, 1);
      }
    }

    // 9. Update Spreading Oil Slicks
    activeOilSlicks.forEach(slick => {
      if (slick.radius < slick.maxRadius) {
        slick.radius += slick.expandSpeed;
        slick.mesh.scale.set(slick.radius, slick.radius, 1);
      }
      // Iridescent shimmering rotation
      slick.mesh.rotation.z += 0.002;
    });

    // 10. Update Toxic Clouds
    activeToxicClouds.forEach(cloud => {
      if (cloud.scale < cloud.maxScale) {
        cloud.scale += 0.015;
        cloud.mesh.scale.set(cloud.scale, cloud.scale * 0.7, cloud.scale);
      }
      cloud.mesh.position.y += cloud.driftY;
      cloud.mesh.material.opacity = cloud.opacity;
    });

    // 11. Update Splash Rings
    for (let sIdx = splashRings.length - 1; sIdx >= 0; sIdx--) {
      const s = splashRings[sIdx];
      s.scale += 0.15;
      s.opacity -= 0.025;
      s.mesh.scale.set(s.scale, s.scale, 1);
      s.mesh.material.opacity = s.opacity;
      if (s.opacity <= 0) {
        scene.remove(s.mesh);
        splashRings.splice(sIdx, 1);
      }
    }

    // 12. Render Three.js Scene
    renderer.render(scene, camera);
  }

  // =========================================================================
  // BOOTSTRAP APPLICATION
  // =========================================================================
  window.addEventListener('DOMContentLoaded', () => {
    initThreeScene();
    setupButtonListeners();
    updateUIElements('baseline');
    animate();
    console.log('PureFlow UN SDG 6.3 Freshwater Simulation initialized successfully.');
  });

})();
