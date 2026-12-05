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

        const startFreq = 540 + Math.random() * 280;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(startFreq * 1.9, now + 0.065);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.035, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.08);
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
  let riverBedMesh, causticOverlayMesh, causticTex1, surfaceBumpTex;
  let aquaticPlants = [];
  let plantMaterials = [];
  let fishSchool = [];
  let bubbleParticleGroup = [];
  let bubblePopPool = [];
  let lastBubbleSoundTime = 0;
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
  // LIGHTING & SHIMMER
  // =========================================================================
  let sunLight, causticLight, causticLight2, underwaterAmbience;

  function setupLighting() {
    // Soft sky-to-riverbed ambient bounce
    const hemiLight = new THREE.HemisphereLight(0x8be2ff, 0x2b3628, 0.55);
    scene.add(hemiLight);

    // Underwater ambient fill
    underwaterAmbience = new THREE.AmbientLight(0x285984, 1.0);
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

    // Subtle cool rim light from the back
    const rimLight = new THREE.DirectionalLight(0x00d2ff, 0.75);
    rimLight.position.set(-6, -1.5, -8);
    scene.add(rimLight);

    // Dual Underwater Caustic Lights (drift gently in animate() for floor & rock shimmer)
    causticLight = new THREE.PointLight(0x7af4ff, 1.6, 13, 1.3);
    causticLight.position.set(-2, WATER_LEVEL - 0.3, 0.5);
    scene.add(causticLight);

    causticLight2 = new THREE.PointLight(0x4be0d8, 1.1, 11, 1.4);
    causticLight2.position.set(2.5, WATER_LEVEL - 0.4, -0.5);
    scene.add(causticLight2);
  }

  // =========================================================================
  // SHARED TERRAIN & WAVE HEIGHT FUNCTIONS
  // =========================================================================
  function getRiverbedY(x, z) {
    const channelCenter = Math.sin(x * 0.35) * 0.85;
    const distFromChannel = Math.abs(z - channelCenter);
    const channelProfile = Math.min(0.45, distFromChannel * 0.14) - 0.12;
    const dunes = Math.sin(x * 0.85 + z * 0.55) * 0.14 + Math.cos(x * 1.65 - z * 1.2) * 0.07;
    const microRipple = Math.sin(x * 4.0 + Math.sin(z * 1.8)) * 0.025;
    return BED_LEVEL + channelProfile + dunes + microRipple;
  }

  function getWaveY(x, z, t) {
    return Math.sin(x * 1.35 - t * 2.1) * 0.036 +
           Math.cos(z * 1.9 + t * 2.4) * 0.028 +
           Math.sin((x - z) * 2.4 - t * 1.7) * 0.016;
  }

  function buildPerimeterRibbon(segX, segZ, width, depth, getTopY, getBottomY, material, topColor, botColor) {
    const halfW = width / 2;
    const halfD = depth / 2;
    const edges = [
      { count: segX, x0: -halfW, z0:  halfD, x1:  halfW, z1:  halfD }, // Front (+Z)
      { count: segZ, x0:  halfW, z0:  halfD, x1:  halfW, z1: -halfD }, // Right (+X)
      { count: segX, x0:  halfW, z0: -halfD, x1: -halfW, z1: -halfD }, // Back (-Z)
      { count: segZ, x0: -halfW, z0: -halfD, x1: -halfW, z1:  halfD }  // Left (-X)
    ];

    const positions = [];
    const colors = [];
    const indices = [];
    const topVertices = [];
    let vertexOffset = 0;

    edges.forEach(edge => {
      for (let j = 0; j <= edge.count; j++) {
        const u = j / edge.count;
        const x = edge.x0 + (edge.x1 - edge.x0) * u;
        const z = edge.z0 + (edge.z1 - edge.z0) * u;
        const topY = getTopY(x, z);
        const botY = getBottomY(x, z);

        const topIdx = positions.length / 3;
        positions.push(x, topY, z);
        positions.push(x, botY, z);
        topVertices.push({ index: topIdx, x, z });

        if (topColor && botColor) {
          colors.push(topColor.r, topColor.g, topColor.b);
          colors.push(botColor.r, botColor.g, botColor.b);
        }
      }

      for (let j = 0; j < edge.count; j++) {
        const top0 = vertexOffset + j * 2;
        const bot0 = top0 + 1;
        const top1 = vertexOffset + (j + 1) * 2;
        const bot1 = top1 + 1;
        indices.push(bot0, bot1, top1, bot0, top1, top0);
      }

      vertexOffset += (edge.count + 1) * 2;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (colors.length > 0) {
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, material);
    mesh.userData.topVertices = topVertices;
    return mesh;
  }

  // =========================================================================
  // RIVERBED, CAUSTIC SHIMMER & ORGANIC ROCKS / PEBBLES
  // =========================================================================
  function buildRiverBed() {
    // 1. Rich organic riverbed terrain plane with vertex-colored depth & shoal zones
    const bedGeo = new THREE.PlaneGeometry(RIVER_WIDTH, RIVER_DEPTH, 64, 32);
    bedGeo.rotateX(-Math.PI / 2);

    const pos = bedGeo.attributes.position;
    const bedColors = new Float32Array(pos.count * 3);
    const siltColor = new THREE.Color(0x4b5548);  // Deep channel silt
    const gravelColor = new THREE.Color(0x73765e); // Mid-depth gravel
    const sandColor = new THREE.Color(0xa69473);   // Raised sandy shoals
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getRiverbedY(x, z);
      pos.setY(i, y);

      const heightNorm = THREE.MathUtils.clamp((y - (BED_LEVEL - 0.3)) / 0.72, 0, 1);
      if (heightNorm < 0.5) {
        tmpCol.copy(siltColor).lerp(gravelColor, heightNorm * 2);
      } else {
        tmpCol.copy(gravelColor).lerp(sandColor, (heightNorm - 0.5) * 2);
      }
      bedColors[i * 3] = tmpCol.r;
      bedColors[i * 3 + 1] = tmpCol.g;
      bedColors[i * 3 + 2] = tmpCol.b;
    }
    bedGeo.setAttribute('color', new THREE.BufferAttribute(bedColors, 3));
    bedGeo.computeVertexNormals();

    const bedCanvas = createProceduralGravelTexture();
    const bedTexture = new THREE.CanvasTexture(bedCanvas);
    bedTexture.wrapS = THREE.RepeatWrapping;
    bedTexture.wrapT = THREE.RepeatWrapping;
    bedTexture.repeat.set(4.5, 2.5);

    const bedMat = new THREE.MeshStandardMaterial({
      map: bedTexture,
      bumpMap: bedTexture,
      bumpScale: 0.045,
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.06
    });

    riverBedMesh = new THREE.Mesh(bedGeo, bedMat);
    riverBedMesh.receiveShadow = true;
    scene.add(riverBedMesh);

    // 2. Lightweight animated underwater caustic shimmer overlay hugging the riverbed
    causticTex1 = new THREE.CanvasTexture(createCausticTexture());
    causticTex1.wrapS = THREE.RepeatWrapping;
    causticTex1.wrapT = THREE.RepeatWrapping;
    causticTex1.repeat.set(3.8, 2.0);

    const causticOverlayMat = new THREE.MeshBasicMaterial({
      map: causticTex1,
      color: 0x9ef7ff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    causticOverlayMesh = new THREE.Mesh(bedGeo, causticOverlayMat);
    causticOverlayMesh.position.y = 0.014;
    scene.add(causticOverlayMesh);

    // 3. Compact geological substrate plinth directly beneath riverbed (no stretched side walls)
    const plinthBottomY = BED_LEVEL - 0.52;
    const plinthMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    const plinthSkirt = buildPerimeterRibbon(
      64, 32, RIVER_WIDTH, RIVER_DEPTH,
      (x, z) => getRiverbedY(x, z),
      () => plinthBottomY,
      plinthMat,
      new THREE.Color(0x5b513e),
      new THREE.Color(0x23292e)
    );
    plinthSkirt.receiveShadow = true;
    scene.add(plinthSkirt);

    const baseCapGeo = new THREE.PlaneGeometry(RIVER_WIDTH, RIVER_DEPTH);
    baseCapGeo.rotateX(Math.PI / 2);
    const baseCapMat = new THREE.MeshStandardMaterial({ color: 0x1e2429, roughness: 0.95 });
    const baseCap = new THREE.Mesh(baseCapGeo, baseCapMat);
    baseCap.position.y = plinthBottomY;
    scene.add(baseCap);

    // 4. Instanced submerged river pebbles (110 organic pebbles in 1 draw call)
    const pebbleCount = 110;
    const pebbleGeo = new THREE.IcosahedronGeometry(0.065, 1);
    const pebbleMat = new THREE.MeshStandardMaterial({
      roughness: 0.45,
      metalness: 0.08
    });
    const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    pebbleInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const pebbleTones = [0x6b7280, 0x8c7a62, 0x57534e, 0x62705b, 0x9ca3af];
    const pCol = new THREE.Color();

    for (let i = 0; i < pebbleCount; i++) {
      const px = (Math.random() - 0.5) * (RIVER_WIDTH - 0.8);
      const pz = (Math.random() - 0.5) * (RIVER_DEPTH - 0.8);
      const py = getRiverbedY(px, pz) + 0.01;
      const sx = 0.65 + Math.random() * 1.1;
      const sy = 0.35 + Math.random() * 0.35;
      const sz = 0.65 + Math.random() * 1.0;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI * 2, Math.random() * 0.4);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      pebbleInst.setMatrixAt(i, dummy.matrix);

      pCol.setHex(pebbleTones[i % pebbleTones.length]);
      pebbleInst.setColorAt(i, pCol);
    }
    pebbleInst.instanceMatrix.needsUpdate = true;
    if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
    scene.add(pebbleInst);

    // 5. Sculpted Organic River Boulders & Natural Rock Clusters
    function createOrganicRockGeo(seed) {
      const geo = new THREE.DodecahedronGeometry(0.36, 2);
      const rPos = geo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const vx = rPos.getX(i);
        const vy = rPos.getY(i);
        const vz = rPos.getZ(i);
        const n = 1.0 +
          0.18 * Math.sin(vx * 6.5 + seed) * Math.cos(vz * 5.5 - seed) +
          0.10 * Math.cos(vy * 8.0 + vx * 4.0 + seed * 1.7);
        rPos.setXYZ(i, vx * n, vy * n, vz * n);
      }
      geo.computeVertexNormals();
      return geo;
    }

    const rockGeos = [
      createOrganicRockGeo(1.1),
      createOrganicRockGeo(3.4),
      createOrganicRockGeo(5.9)
    ];

    const stoneTex = new THREE.CanvasTexture(createWetStoneTexture());
    stoneTex.wrapS = THREE.RepeatWrapping;
    stoneTex.wrapT = THREE.RepeatWrapping;

    const rockMats = [
      new THREE.MeshStandardMaterial({ color: 0x56626a, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.035, roughness: 0.42, metalness: 0.08 }), // Wet slate
      new THREE.MeshStandardMaterial({ color: 0x6f6859, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.035, roughness: 0.48, metalness: 0.06 }), // River sandstone
      new THREE.MeshStandardMaterial({ color: 0x4f6152, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.035, roughness: 0.45, metalness: 0.06 }), // Mossy granite
      new THREE.MeshStandardMaterial({ color: 0x434a4d, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.035, roughness: 0.40, metalness: 0.10 })  // Dark basalt
    ];

    const rockClusters = [
      { cx: -4.8, cz:  0.6, count: 3, baseScale: 1.15 },
      { cx: -3.6, cz: -1.4, count: 3, baseScale: 0.85 },
      { cx: -1.6, cz:  1.3, count: 4, baseScale: 1.25 },
      { cx:  0.7, cz: -0.9, count: 3, baseScale: 1.05 },
      { cx:  2.4, cz:  1.2, count: 3, baseScale: 0.90 },
      { cx:  4.2, cz: -0.6, count: 4, baseScale: 1.35 },
      { cx:  5.3, cz:  1.0, count: 2, baseScale: 0.85 }
    ];

    rockClusters.forEach((cluster, cIdx) => {
      for (let i = 0; i < cluster.count; i++) {
        const isAnchor = i === 0;
        const angle = (i / cluster.count) * Math.PI * 2 + cIdx;
        const dist = isAnchor ? 0 : 0.38 + Math.random() * 0.35;
        const rx = THREE.MathUtils.clamp(cluster.cx + Math.cos(angle) * dist, -RIVER_WIDTH / 2 + 0.6, RIVER_WIDTH / 2 - 0.6);
        const rz = THREE.MathUtils.clamp(cluster.cz + Math.sin(angle) * dist, -RIVER_DEPTH / 2 + 0.6, RIVER_DEPTH / 2 - 0.6);
        const s = isAnchor ? cluster.baseScale : cluster.baseScale * (0.42 + Math.random() * 0.35);

        const geo = rockGeos[(cIdx + i) % rockGeos.length];
        const mat = rockMats[(cIdx + i) % rockMats.length];
        const rock = new THREE.Mesh(geo, mat);

        const sy = s * (0.55 + Math.random() * 0.25);
        rock.scale.set(s * (0.85 + Math.random() * 0.35), sy, s * (0.8 + Math.random() * 0.3));
        rock.position.set(rx, getRiverbedY(rx, rz) + 0.14 * sy, rz);
        rock.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.4);
        rock.castShadow = true;
        rock.receiveShadow = true;
        scene.add(rock);
      }
    });
  }

  // Helper: Procedural multi-layered gravel & sand texture
  function createProceduralGravelTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#5c6050';
    ctx.fillRect(0, 0, 512, 512);

    // Soft organic silt & sand streaks
    for (let i = 0; i < 65; i++) {
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(135, 122, 92, 0.12)' : 'rgba(48, 56, 46, 0.14)';
      ctx.fillRect(0, y, 512, 6 + Math.random() * 18);
    }

    // Fine sand and varied pebbles
    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = Math.random() * 3.5 + 0.8;
      const base = Math.floor(Math.random() * 85 + 75);
      const tone = Math.random() > 0.45
        ? `rgb(${base + 18}, ${base + 14}, ${base - 8})`
        : `rgb(${base - 20}, ${base - 14}, ${base - 24})`;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  // Helper: Procedural wet river-stone texture
  function createWetStoneTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#8b8f8c';
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 1 + Math.random() * 3;
      const v = Math.floor(95 + Math.random() * 115);
      ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v - 2}, 0.35)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return canvas;
  }

  // Helper: Procedural seamless caustic shimmer texture
  function createCausticTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 256);

    // Draw overlapping tiled luminous rings to create organic light-web caustics
    for (let i = 0; i < 42; i++) {
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      const rad = 18 + Math.random() * 34;

      for (let ox = -256; ox <= 256; ox += 256) {
        for (let oy = -256; oy <= 256; oy += 256) {
          const grad = ctx.createRadialGradient(cx + ox, cy + oy, rad * 0.45, cx + ox, cy + oy, rad);
          grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
          grad.addColorStop(0.72, 'rgba(130, 245, 255, 0.22)');
          grad.addColorStop(0.88, 'rgba(220, 255, 255, 0.42)');
          grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return canvas;
  }

  // =========================================================================
  // WATER VOLUME & ANIMATED WATER SURFACE (Seamless Perimeter, Zero Stretched Sides)
  // =========================================================================
  let waterVolumeMesh;

  function buildWaterVolume() {
    // 1. Dynamic Animated Water Surface (Top Plane with subtle shimmer bumpMap)
    waterSurfaceGeometry = new THREE.PlaneGeometry(RIVER_WIDTH, RIVER_DEPTH, 64, 32);
    waterSurfaceGeometry.rotateX(-Math.PI / 2);

    surfaceBumpTex = new THREE.CanvasTexture(createCausticTexture());
    surfaceBumpTex.wrapS = THREE.RepeatWrapping;
    surfaceBumpTex.wrapT = THREE.RepeatWrapping;
    surfaceBumpTex.repeat.set(4, 2);

    const waterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b),
      bumpMap: surfaceBumpTex,
      bumpScale: 0.018,
      transparent: true,
      opacity: 0.72,
      roughness: 0.09,
      metalness: 0.32,
      side: THREE.DoubleSide
    });

    waterSurfaceMesh = new THREE.Mesh(waterSurfaceGeometry, waterMat);
    waterSurfaceMesh.position.y = WATER_LEVEL;
    waterSurfaceMesh.receiveShadow = true;
    scene.add(waterSurfaceMesh);

    // 2. Seamless Water Cutaway Walls (top edge tracks wave height, bottom hugs riverbed)
    const volMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(currentWaterColor.r, currentWaterColor.g, currentWaterColor.b),
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    waterVolumeMesh = buildPerimeterRibbon(
      64, 32, RIVER_WIDTH - 0.02, RIVER_DEPTH - 0.02,
      (x, z) => WATER_LEVEL + getWaveY(x, z, 0),
      (x, z) => getRiverbedY(x, z),
      volMat
    );
    scene.add(waterVolumeMesh);
  }

  // =========================================================================
  // GLASS CROSS-SECTION DISPLAY FRAME (Clean 4-Sided Cutaway, No Stretched Walls)
  // =========================================================================
  function buildGlassCrossSectionFrame() {
    const frameGroup = new THREE.Group();
    const bottomY = BED_LEVEL - 0.52;
    const topY = WATER_LEVEL + 0.35;
    const totalHeight = topY - bottomY;
    const centerY = bottomY + totalHeight / 2;
    const glassW = RIVER_WIDTH + 0.03;
    const glassD = RIVER_DEPTH + 0.03;
    const halfW = glassW / 2;
    const halfD = glassD / 2;

    // Lightweight clear glass cutaway panels on all 4 sides
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x99ddff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.08,
      metalness: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const fbGlassGeo = new THREE.PlaneGeometry(glassW, totalHeight);
    const frontGlass = new THREE.Mesh(fbGlassGeo, glassMat);
    frontGlass.position.set(0, centerY, halfD);
    frameGroup.add(frontGlass);

    const backGlass = new THREE.Mesh(fbGlassGeo, glassMat);
    backGlass.position.set(0, centerY, -halfD);
    frameGroup.add(backGlass);

    const lrGlassGeo = new THREE.PlaneGeometry(glassD, totalHeight);
    const leftGlass = new THREE.Mesh(lrGlassGeo, glassMat);
    leftGlass.rotation.y = Math.PI / 2;
    leftGlass.position.set(-halfW, centerY, 0);
    frameGroup.add(leftGlass);

    const rightGlass = new THREE.Mesh(lrGlassGeo, glassMat);
    rightGlass.rotation.y = Math.PI / 2;
    rightGlass.position.set(halfW, centerY, 0);
    frameGroup.add(rightGlass);

    // Sleek scientific frame bars around perimeter
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x00d2ff,
      metalness: 0.75,
      roughness: 0.25,
      emissive: 0x004466,
      emissiveIntensity: 0.35
    });

    const barGeoX = new THREE.CylinderGeometry(0.025, 0.025, glassW, 8);
    barGeoX.rotateZ(Math.PI / 2);
    const barGeoZ = new THREE.CylinderGeometry(0.025, 0.025, glassD, 8);
    barGeoZ.rotateX(Math.PI / 2);
    const cornerGeoY = new THREE.CylinderGeometry(0.025, 0.025, totalHeight, 8);

    // Bottom plinth rim & top glass rim
    [bottomY, topY].forEach(y => {
      const fBar = new THREE.Mesh(barGeoX, barMat);
      fBar.position.set(0, y, halfD);
      frameGroup.add(fBar);

      const bBar = new THREE.Mesh(barGeoX, barMat);
      bBar.position.set(0, y, -halfD);
      frameGroup.add(bBar);

      const lBar = new THREE.Mesh(barGeoZ, barMat);
      lBar.position.set(-halfW, y, 0);
      frameGroup.add(lBar);

      const rBar = new THREE.Mesh(barGeoZ, barMat);
      rBar.position.set(halfW, y, 0);
      frameGroup.add(rBar);
    });

    // 4 subtle vertical corner posts
    [
      [-halfW,  halfD],
      [ halfW,  halfD],
      [-halfW, -halfD],
      [ halfW, -halfD]
    ].forEach(([cx, cz]) => {
      const post = new THREE.Mesh(cornerGeoY, barMat);
      post.position.set(cx, centerY, cz);
      frameGroup.add(post);
    });

    scene.add(frameGroup);
  }

  // =========================================================================
  // AQUATIC FLORA (Organic Multi-Species Submerged Macrophytes)
  // =========================================================================
  function createOrganicLeafGeo(width, segments, curveZ, twist) {
    const geo = new THREE.PlaneGeometry(width, 1.0, 2, segments);
    geo.translate(0, 0.5, 0); // Base at y = 0, tip at y = 1.0

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const rootCol = new THREE.Color(0x3a5a38);
    const tipCol = new THREE.Color(0xffffff);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i); // 0 .. 1

      // Organic leaf taper: widens slightly above base, tapers smoothly to pointed tip
      const taper = Math.sin(Math.pow(ly, 0.65) * Math.PI);
      const taperedX = lx * (0.28 + 0.95 * taper);

      // Natural arching curve and subtle twist
      const bendZ = Math.pow(ly, 1.7) * curveZ;
      const angle = ly * twist;
      const rotX = taperedX * Math.cos(angle);
      const rotZ = bendZ + taperedX * Math.sin(angle);

      pos.setXYZ(i, rotX, ly, rotZ);

      tmpCol.copy(rootCol).lerp(tipCol, Math.pow(ly, 0.7));
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function buildAquaticFlora() {
    // 3 distinct organic leaf geometries shared across all clusters
    const ribbonBladeGeo = createOrganicLeafGeo(0.11, 7, 0.14, 0.55); // Tall swaying Vallisneria
    const broadLeafGeo = createOrganicLeafGeo(0.19, 7, 0.22, 0.30);   // Pondweed broad leaf
    const narrowReedGeo = createOrganicLeafGeo(0.065, 6, 0.09, 0.70); // Slender river grass
    const leafGeos = [ribbonBladeGeo, broadLeafGeo, narrowReedGeo];

    // 4 shared natural plant materials with healthy/stressed/wilted color states
    const plantToneSpecs = [
      { healthy: 0x34d399, stressed: 0x84cc16, wilted: 0x6b5e35 },
      { healthy: 0x22c55e, stressed: 0x65a30d, wilted: 0x574c28 },
      { healthy: 0x10b981, stressed: 0x4d7c0f, wilted: 0x4a4526 },
      { healthy: 0x4ade80, stressed: 0xa3e635, wilted: 0x71643a }
    ];

    plantMaterials = plantToneSpecs.map(spec => {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.healthy,
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.05,
        side: THREE.DoubleSide
      });
      mat.userData = { ...spec };
      return mat;
    });

    const plantClusters = [
      { x: -5.4, z: -0.9, count: 8, height: 1.85, spread: 0.65 },
      { x: -4.1, z:  1.1, count: 7, height: 1.50, spread: 0.60 },
      { x: -2.4, z: -1.3, count: 6, height: 1.35, spread: 0.55 },
      { x: -0.9, z:  1.6, count: 6, height: 1.15, spread: 0.50 },
      { x:  0.9, z: -1.4, count: 7, height: 1.45, spread: 0.60 },
      { x:  1.9, z:  0.9, count: 9, height: 1.95, spread: 0.70 },
      { x:  3.3, z: -1.3, count: 7, height: 1.65, spread: 0.60 },
      { x:  4.9, z:  0.5, count: 8, height: 1.75, spread: 0.65 },
      { x:  5.5, z: -1.1, count: 5, height: 1.25, spread: 0.45 }
    ];

    plantClusters.forEach((cluster, cIdx) => {
      for (let i = 0; i < cluster.count; i++) {
        const px = THREE.MathUtils.clamp(cluster.x + (Math.random() - 0.5) * cluster.spread, -RIVER_WIDTH / 2 + 0.4, RIVER_WIDTH / 2 - 0.4);
        const pz = THREE.MathUtils.clamp(cluster.z + (Math.random() - 0.5) * cluster.spread, -RIVER_DEPTH / 2 + 0.4, RIVER_DEPTH / 2 - 0.4);
        const py = getRiverbedY(px, pz) - 0.02;

        const geo = leafGeos[(cIdx + i) % leafGeos.length];
        const mat = plantMaterials[(cIdx + i) % plantMaterials.length];
        const blade = new THREE.Mesh(geo, mat);

        const hScale = cluster.height * (0.65 + Math.random() * 0.55);
        const wScale = 0.8 + Math.random() * 0.45;
        blade.scale.set(wScale, hScale, wScale);
        blade.position.set(px, py, pz);
        blade.rotation.y = Math.random() * Math.PI * 2;
        blade.rotation.z = -0.06 - Math.random() * 0.14; // Gentle downstream lean
        blade.rotation.x = (Math.random() - 0.5) * 0.16;

        blade.userData = {
          baseRotZ: blade.rotation.z,
          baseRotX: blade.rotation.x,
          phase: Math.random() * Math.PI * 2,
          speed: 1.1 + Math.random() * 0.8
        };

        aquaticPlants.push(blade);
        scene.add(blade);
      }
    });
  }

  function updatePlantHealthColors(ecosystemScore) {
    plantMaterials.forEach(mat => {
      const { healthy, stressed, wilted } = mat.userData;
      if (ecosystemScore < 40) {
        mat.color.setHex(wilted);
      } else if (ecosystemScore < 70) {
        mat.color.setHex(stressed);
      } else {
        mat.color.setHex(healthy);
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
  // OXYGEN BUBBLE PARTICLE SYSTEM (Buoyant Rise & Pooled Surface Pop)
  // =========================================================================
  function buildBubbleSystem() {
    const BUBBLE_COUNT = 46;
    const bubbleGeo = new THREE.SphereGeometry(0.038, 10, 8);
    const bubbleMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.56,
      roughness: 0.06,
      metalness: 0.25,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.18,
      depthWrite: false
    });

    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
      resetBubble(bubble, true);
      bubbleParticleGroup.push(bubble);
      scene.add(bubble);
    }

    // Pre-allocated pool of surface pop meniscus ripples (zero runtime allocations)
    const POP_POOL_SIZE = 14;
    const popRingGeo = new THREE.RingGeometry(0.03, 0.052, 18);
    popRingGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < POP_POOL_SIZE; i++) {
      const popMat = new THREE.MeshBasicMaterial({
        color: 0xcffafe,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ripple = new THREE.Mesh(popRingGeo, popMat);
      ripple.visible = false;
      ripple.userData = { active: false, progress: 0, baseScale: 1 };
      bubblePopPool.push(ripple);
      scene.add(ripple);
    }
  }

  function spawnBubblePopRipple(x, y, z, bubbleScale) {
    let target = null;
    for (let i = 0; i < bubblePopPool.length; i++) {
      if (!bubblePopPool[i].userData.active) {
        target = bubblePopPool[i];
        break;
      }
    }
    // Reuse oldest active ripple if pool is saturated
    if (!target && bubblePopPool.length > 0) {
      target = bubblePopPool[0];
    }
    if (!target) return;

    target.position.set(x, y, z);
    target.userData.active = true;
    target.userData.progress = 0;
    target.userData.baseScale = 0.65 + bubbleScale * 0.65;
    target.scale.set(target.userData.baseScale, target.userData.baseScale, 1);
    target.material.opacity = 0.55;
    target.visible = true;
  }

  function resetBubble(bubble, initial = false) {
    // Spawn predominantly near aquatic plants, or occasionally from riverbed gravel
    const usePlant = aquaticPlants.length > 0 && Math.random() < 0.82;
    const randomPlant = usePlant ? aquaticPlants[Math.floor(Math.random() * aquaticPlants.length)] : null;
    const px = randomPlant ? randomPlant.position.x + (Math.random() - 0.5) * 0.45 : (Math.random() - 0.5) * (RIVER_WIDTH - 2.0);
    const pz = randomPlant ? randomPlant.position.z + (Math.random() - 0.5) * 0.45 : (Math.random() - 0.5) * (RIVER_DEPTH - 1.4);
    const floorY = getRiverbedY(px, pz) + 0.08;

    bubble.position.x = px;
    bubble.position.z = pz;
    bubble.position.y = initial ? (floorY + Math.random() * (WATER_LEVEL - floorY - 0.1)) : floorY;

    const sizeScale = 0.42 + Math.random() * 0.85;
    bubble.scale.set(sizeScale, sizeScale * 0.94, sizeScale);

    // Larger bubbles rise slightly faster via natural buoyancy (units/sec)
    bubble.userData = {
      baseScale: sizeScale,
      riseSpeed: 0.26 + sizeScale * 0.30,
      wobbleSpeed: 1.5 + Math.random() * 1.8,
      wobbleOffset: Math.random() * Math.PI * 2,
      driftX: 0.05 + Math.random() * 0.08,
      isPopping: false,
      popTimer: 0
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
    updatePlantHealthColors(state.ecosystem);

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
    updatePlantHealthColors(state.ecosystem);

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

    // 2. Animate Water Surface Ripples & Seamless Water Perimeter Skirt
    if (waterSurfaceGeometry) {
      const pos = waterSurfaceGeometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i);
        const v = pos.getZ(i);
        pos.setY(i, getWaveY(u, v, elapsedTime));
      }
      waterSurfaceGeometry.computeVertexNormals();
      waterSurfaceGeometry.attributes.position.needsUpdate = true;
    }

    if (waterVolumeMesh && waterVolumeMesh.userData.topVertices) {
      const sidePos = waterVolumeMesh.geometry.attributes.position;
      const topVerts = waterVolumeMesh.userData.topVertices;
      for (let i = 0; i < topVerts.length; i++) {
        const tv = topVerts[i];
        sidePos.setY(tv.index, WATER_LEVEL + getWaveY(tv.x, tv.z, elapsedTime));
      }
      sidePos.needsUpdate = true;
    }

    // Subtle surface & underwater caustic shimmer (scales smoothly with water clarity)
    const clarityFactor = Math.max(0.08, state.clarity / 100);
    if (surfaceBumpTex) {
      surfaceBumpTex.offset.x = (elapsedTime * 0.035) % 1;
      surfaceBumpTex.offset.y = Math.sin(elapsedTime * 0.4) * 0.04;
    }
    if (causticTex1) {
      causticTex1.offset.x = (elapsedTime * 0.028) % 1;
      causticTex1.offset.y = (Math.sin(elapsedTime * 0.35) * 0.06 + elapsedTime * 0.012) % 1;
    }
    if (causticOverlayMesh) {
      causticOverlayMesh.material.opacity = 0.24 * clarityFactor * (0.9 + 0.1 * Math.sin(elapsedTime * 2.2));
    }
    if (causticLight) {
      causticLight.position.x = Math.sin(elapsedTime * 0.55) * 3.2;
      causticLight.position.z = Math.cos(elapsedTime * 0.45) * 1.4;
      causticLight.intensity = (1.3 + 0.3 * Math.sin(elapsedTime * 2.6)) * clarityFactor;
    }
    if (causticLight2) {
      causticLight2.position.x = Math.cos(elapsedTime * 0.48) * 3.6;
      causticLight2.position.z = Math.sin(elapsedTime * 0.62) * 1.3;
      causticLight2.intensity = (0.95 + 0.25 * Math.cos(elapsedTime * 2.1)) * clarityFactor;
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

    // 4. Animate Aquatic Plant Sway (travelling downstream current wave)
    for (let i = 0; i < aquaticPlants.length; i++) {
      const plant = aquaticPlants[i];
      const pData = plant.userData;
      const currentWave = Math.sin(elapsedTime * pData.speed + pData.phase - plant.position.x * 0.35);
      const sway = currentWave * 0.14;
      plant.rotation.z = pData.baseRotZ + sway;
      plant.rotation.x = pData.baseRotX + Math.cos(elapsedTime * (pData.speed * 0.8) + pData.phase) * 0.06;
    }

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

    // 6. Animate Oxygen Bubbles & Slick Surface Pop Ripples
    // Bubble activity depends on ecosystem health & oil blockade
    let bubbleRate = state.ecosystem / 100;
    if (activeOilSlicks.length > 0) bubbleRate *= 0.3; // Choked by oil
    const activeBubbleLimit = Math.max(4, Math.floor(bubbleParticleGroup.length * bubbleRate));

    for (let idx = 0; idx < bubbleParticleGroup.length; idx++) {
      const bubble = bubbleParticleGroup[idx];
      if (idx > activeBubbleLimit) {
        bubble.visible = false;
        continue;
      }
      bubble.visible = true;

      const bData = bubble.userData;
      const surfaceY = WATER_LEVEL + getWaveY(bubble.position.x, bubble.position.z, elapsedTime);

      if (!bData.isPopping) {
        // Gentle buoyant rise, helical wobble, and downstream drift
        bubble.position.y += bData.riseSpeed * delta;
        bubble.position.x += (Math.sin(elapsedTime * bData.wobbleSpeed + bData.wobbleOffset) * 0.08 + bData.driftX) * delta;
        bubble.position.z += Math.cos(elapsedTime * bData.wobbleSpeed * 0.85 + bData.wobbleOffset) * 0.07 * delta;

        if (bubble.position.x > RIVER_WIDTH / 2 - 0.3) {
          bubble.position.x = -RIVER_WIDTH / 2 + 0.4;
        }

        // Subtle hydrostatic expansion as bubble nears surface
        const depthFrac = THREE.MathUtils.clamp((bubble.position.y - BED_LEVEL) / (WATER_LEVEL - BED_LEVEL), 0, 1);
        const s = bData.baseScale * (0.88 + depthFrac * 0.26);
        bubble.scale.set(s, s * 0.94, s);

        // Trigger slick surface pop when reaching the live wave surface
        if (bubble.position.y >= surfaceY - 0.01) {
          bubble.position.y = surfaceY;
          bData.isPopping = true;
          bData.popTimer = 0;
          spawnBubblePopRipple(bubble.position.x, surfaceY + 0.008, bubble.position.z, bData.baseScale);

          if (bData.baseScale > 0.72 && elapsedTime - lastBubbleSoundTime > 0.35 && Math.random() < 0.35) {
            lastBubbleSoundTime = elapsedTime;
            audioSynth.playBubble();
          }
        }
      } else {
        // Brief meniscus snap-open pop animation before respawning at bed
        bData.popTimer += delta;
        const p = Math.min(1, bData.popTimer / 0.11);
        bubble.position.y = surfaceY;
        const bs = bData.baseScale * 1.14;
        bubble.scale.set(bs * (1 + p * 0.65), bs * Math.max(0.05, 1 - p * 0.92), bs * (1 + p * 0.65));

        if (p >= 1) {
          resetBubble(bubble);
        }
      }
    }

    // Update pooled bubble surface pop ripples
    for (let rIdx = 0; rIdx < bubblePopPool.length; rIdx++) {
      const ripple = bubblePopPool[rIdx];
      const rData = ripple.userData;
      if (!rData.active) continue;

      rData.progress += delta * 2.4;
      if (rData.progress >= 1) {
        rData.active = false;
        ripple.visible = false;
        continue;
      }

      const ease = 1 - Math.pow(1 - rData.progress, 2.5);
      const rScale = rData.baseScale * (0.7 + ease * 2.4);
      ripple.scale.set(rScale, rScale, 1);
      ripple.material.opacity = 0.55 * (1 - rData.progress);
      ripple.position.y = WATER_LEVEL + getWaveY(ripple.position.x, ripple.position.z, elapsedTime) + 0.008;
    }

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
