/* =====================================================================================
   [MODULE 4B] Board3DView (v3.0 ACES 電影級光影、微縮沙盤渲染、可動角色動畫與視角控制)
   ===================================================================================== */
let scene, camera, renderer, raycaster;
let tileCoords = [], tileMeshes = [], tileGroups = [], tileBounce = [], animatedProps = [];
let dieMesh, dieMesh2, activeRingMesh, skyDomeMesh, plazaRingMesh, chestMeshes = [];
let cloudGroups = [], ambientSparkles = [], lampBulbs = [], fountainObj = null, birdObjs = [], rainbowGroup = null, sunOrb = null;
let activeParticles = [], activeFloatSprites = [], activeShockwaves = [], activeBeams = [], activeProjectiles = [];
let camSpherical = { radius: 29, theta: Math.PI * 0.25, phi: 0.88 };
let camTarget = new THREE.Vector3(0, 0, 0);
let isCameraAutoLerping = false;
let cameraShakeMag = 0;

const SPACING = 3.15;
const TILE_SIZE = 2.58;

function initThreeScene() {
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0018);

  camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 175);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  raycaster = new THREE.Raycaster();

  // Crisp, Saturated Toy-Park Lighting (Zero milky washout!)
  scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x4ade80, 0.72));
  const sun = new THREE.DirectionalLight(0xfffbeb, 0.92);
  sun.position.set(16, 30, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.left = -23; sun.shadow.camera.right = 23;
  sun.shadow.camera.top = 23;  sun.shadow.camera.bottom = -23;
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.22);
  rimLight.position.set(-18, 14, -16);
  scene.add(rimLight);

  // Build Rich Diorama Environment via Models3D
  const env = Models3D.buildDioramaEnvironment(scene);
  skyDomeMesh = env.skyDomeMesh;
  cloudGroups = env.cloudGroups;
  plazaRingMesh = env.plazaRingMesh;
  lampBulbs = env.lampBulbs;
  ambientSparkles = env.ambientSparkles;
  fountainObj = env.fountain;
  birdObjs = env.birds;
  rainbowGroup = env.rainbowGroup;
  sunOrb = env.sunOrb;

  // Build 24 Unique Tiles + Bespoke Landmarks
  tileCoords = [];
  for (let i = 0; i < 24; i++) {
    let gx, gz;
    if (i <= 7)      { gx = 3.5 - i; gz = 2.5; }
    else if (i <= 12){ gx = -3.5;    gz = 2.5 - (i - 7); }
    else if (i <= 19){ gx = -3.5 + (i - 12); gz = -2.5; }
    else             { gx = 3.5;     gz = -2.5 + (i - 19); }
    const x = gx * SPACING, z = gz * SPACING;
    tileCoords.push({ x, z, gx, gz });
    buildTile3D(BOARD_TILES[i], x, z);
  }

  // Dual Center Floating 3D Dice above Fountain Pedestal (Supports 1-Die & 2-Dice Fast Mode!)
  dieMesh = Models3D.build3DDie();
  dieMesh2 = Models3D.build3DDie();
  dieMesh.scale.setScalar(0.92);
  dieMesh2.scale.setScalar(0.92);
  scene.add(dieMesh, dieMesh2);
  updateBoardDiceVisibility();

  activeRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.12, 36),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  activeRingMesh.rotation.x = -Math.PI / 2; activeRingMesh.position.y = 0.4; activeRingMesh.visible = false;
  scene.add(activeRingMesh);

  chestMeshes = [Models3D.buildGoldenChestMesh(), Models3D.buildGoldenChestMesh()];
  chestMeshes.forEach(cm => { cm.visible = false; scene.add(cm); });

  resetGodCamera(true);
  updateCameraFromSpherical();
  setupCanvasControls(renderer.domElement);
  window.addEventListener('resize', onWindowResize);
}

function updateSkyTheme(isDark) {
  if (!skyDomeMesh) return;
  skyDomeMesh.material.map = isDark ? skyDomeMesh.userData.nightTex : skyDomeMesh.userData.dayTex;
  skyDomeMesh.material.needsUpdate = true;
  scene.fog.color.setHex(isDark ? 0x0f172a : 0x7dd3fc);
  if (rainbowGroup) rainbowGroup.visible = !isDark;
  if (sunOrb) sunOrb.visible = !isDark;
  lampBulbs.forEach(b => b.material.emissiveIntensity = isDark ? 2.2 : 0.65);
}

function buildTile3D(tile, x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // High-res 384x384 vibrant party-game tile face
  const c = document.createElement('canvas'); c.width = 384; c.height = 384;
  const ctx = c.getContext('2d');
  const hexColor = '#' + tile.color.toString(16).padStart(6, '0');
  const softBgMap = {
    start: '#dcfce7', daily: '#e0e7ff', sport: '#e0f2fe',
    food: '#ffe4e6', veggie: '#dcfce7', clinic: '#f3e8ff', fate: '#fef3c7'
  };
  ctx.fillStyle = softBgMap[tile.type] || '#ffffff';
  ctx.fillRect(0, 0, 384, 384);

  // Inner crisp white center card
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, 90, 336, 270);

  // Vivid top header ribbon
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 384, 94);

  // Thick saturated frame
  ctx.strokeStyle = hexColor;
  ctx.lineWidth = 24; ctx.strokeRect(12, 12, 360, 360);

  // Crisp #id pill + type tag inside colored ribbon
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Noto Sans TC", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`#${tile.id}`, 32, 62);
  const typeTag = { start:'起點', daily:'補給', sport:'運動', food:'美食', veggie:'飲食', clinic:'診所', fate:'事件' }[tile.type] || '';
  ctx.textAlign = 'right';
  ctx.fillText(typeTag, 352, 62);

  // Big vivid icon + bold readable name
  ctx.textAlign = 'center';
  ctx.font = '106px sans-serif'; ctx.fillText(tile.icon, 192, 224);
  ctx.fillStyle = '#0f172a'; ctx.font = '900 40px "Noto Sans TC", sans-serif';
  ctx.fillText(tile.name.slice(0, 6), 192, 326);

  const topTex = new THREE.CanvasTexture(c);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE + 0.14, 0.14, TILE_SIZE + 0.14),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  plinth.position.y = 0.08; plinth.receiveShadow = true;
  group.add(plinth);

  const sideMat = new THREE.MeshStandardMaterial({ color: tile.color, roughness: 0.42, metalness: 0.05 });
  const topMat  = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.4 });
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(TILE_SIZE, 0.28, TILE_SIZE),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
  base.position.y = 0.24; base.receiveShadow = true; base.castShadow = true;
  base.userData = { tileId: tile.id };
  group.add(base);
  tileMeshes.push(base);
  tileGroups[tile.id] = group;
  tileBounce[tile.id] = 0;

  // Bespoke 3D miniature landmark placed cleanly on outer edge of tile
  const prop = Models3D.buildTileLandmark(tile, animatedProps);
  const dirX = Math.sign(x) || 0, dirZ = Math.sign(z) || 0;
  prop.position.set(dirX * 0.68, 0.38, dirZ * 0.68);
  // Orient landmark inward toward board center
  prop.rotation.y = Math.atan2(-x, -z);
  group.add(prop);
  scene.add(group);
}

function updateBoardDiceVisibility() {
  if (!dieMesh || !dieMesh2) return;
  const isDual = GameState.diceCount !== 1;
  dieMesh2.visible = isDual;
  if (isDual) {
    dieMesh.position.set(-0.88, 1.72, 0);
    dieMesh2.position.set(0.88, 1.72, 0);
    dieMesh.scale.setScalar(0.88);
    dieMesh2.scale.setScalar(0.88);
  } else {
    dieMesh.position.set(0, 1.72, 0);
    dieMesh.scale.setScalar(1.0);
  }
}

function createCharacterRig(colorHex, playerId, talent = 'coach', modelId = 'human') {
  const rig = Models3D.createStylizedCharacterRig(colorHex, playerId, talent, modelId);
  scene.add(rig.root);
  return rig;
}

function pulseTile(tileId, colorHex = null, fromRemote = false) {
  if (typeof tileId !== 'number' || !tileGroups[tileId]) return;
  tileBounce[tileId] = 1.0;
  const c = tileCoords[tileId];
  if (c && colorHex) {
    spawnShockwave(new THREE.Vector3(c.x, 0.4, c.z), colorHex);
  }
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('tilePulse', { tileId, colorHex });
  }
}

function triggerCharacterCelebrate(player, durSec = 1.4) {
  if (player && player.rig) {
    player.rig.celebrateUntil = clock.elapsedTime + durSec;
  }
}

function getPlayerOffsetOnTile(id) {
  const offsets = [[-0.52,-0.45],[0.52,-0.45],[-0.52,0.45],[0.52,0.45],[0,-0.62],[0,0.62]];
  const o = offsets[id % offsets.length];
  return { x: o[0], z: o[1] };
}

function syncChestMeshes(tileIds = [], highlightTile = -1) {
  GameState.chestTiles = [...tileIds];
  chestMeshes.forEach((cm, idx) => {
    const tid = GameState.chestTiles[idx];
    if (typeof tid === 'number' && tid >= 1 && tid < 24 && tileCoords[tid]) {
      const coord = tileCoords[tid];
      cm.position.set(coord.x, 0.42, coord.z);
      cm.visible = true;
      if (tid === highlightTile) {
        spawn3DParticles(new THREE.Vector3(coord.x, 0.55, coord.z), 0xfde047, 24, 0.14);
        spawnShockwave(new THREE.Vector3(coord.x, 0.42, coord.z), 0xfbbf24);
      }
    } else {
      cm.visible = false;
    }
  });
}

function spawnGoldenChest(excludeTile = -1, targetCount = null) {
  const desired = targetCount || (GameState.round >= GameState.maxRounds - 1 ? 2 : 1);
  const kept = GameState.chestTiles.filter(t => t !== excludeTile && t >= 1 && t < 24);
  let newlySpawned = -1;
  while (kept.length < desired) {
    const candidates = [];
    for (let i = 1; i < 24; i++) {
      if (i !== excludeTile && !kept.includes(i)) candidates.push(i);
    }
    if (!candidates.length) break;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    kept.push(picked);
    newlySpawned = picked;
    addBattleLog(`🎁 黃金寶箱空降於「#${picked} ${BOARD_TILES[picked].name}」！先踩先贏！`, 'warn');
  }
  syncChestMeshes(kept, newlySpawned);
  if (NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('chests', { chestTiles: kept, highlightTile: newlySpawned });
  }
}

function triggerCameraShake(intensity = 0.28, fromRemote = false) {
  cameraShakeMag = Math.max(cameraShakeMag, intensity);
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('shake', { intensity });
  }
}

function showPlayerEmoteBubble(playerId, emoteId) {
  const p = GameState.players[playerId];
  const em = EMOTES.find(e => e.id === emoteId);
  if (!p || !em) return;
  const layer = document.getElementById('nameplates-layer');
  if (!layer) return;

  const worldPos = p.rig.root.position.clone().add(new THREE.Vector3(0, 2.5, 0));
  worldPos.project(camera);
  if (worldPos.z >= 1) return;

  const el = document.createElement('div');
  el.className = 'emote-bubble';
  el.textContent = `${em.icon} ${em.text}`;
  el.style.left = ((worldPos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
  el.style.top  = ((-worldPos.y * 0.5 + 0.5) * window.innerHeight) + 'px';
  layer.appendChild(el);
  SoundFX.emote();
  setTimeout(() => el.remove(), 2450);
}

function spawn3DParticles(origin, colorHex, count = 20, speed = 0.11) {
  const geo = new THREE.SphereGeometry(0.085, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(origin).add(new THREE.Vector3(0, 0.9, 0));
    const v = new THREE.Vector3((Math.random()-0.5)*speed*2, Math.random()*speed*1.8 + 0.06, (Math.random()-0.5)*speed*2);
    scene.add(m);
    activeParticles.push({ mesh: m, vel: v, life: 1.0 });
  }
}

function spawnShockwave(origin, colorHex) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.54, 32),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  m.rotation.x = -Math.PI / 2; m.position.set(origin.x, 0.42, origin.z);
  scene.add(m); activeShockwaves.push({ mesh: m, life: 1.0 });
}

function spawnEnergyBeam(player, colorHex = 0xa855f7, fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('beam', { playerId: player.id, colorHex });
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.78, 5.5, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.62, side: THREE.DoubleSide })
  );
  m.position.set(player.rig.root.position.x, 2.8, player.rig.root.position.z);
  scene.add(m); activeBeams.push({ mesh: m, life: 1.0 });
}

function spawn3DFloatSprite(player, text, color = '#10b981', fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('float', { playerId: player.id, text, color });
  const c = document.createElement('canvas'); c.width = 512; c.height = 110;
  const ctx = c.getContext('2d');
  ctx.font = '900 38px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(15,23,42,0.92)'; ctx.strokeText(text, 256, 68);
  ctx.fillStyle = color; ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.position.copy(player.rig.root.position).add(new THREE.Vector3(0, 2.6, 0));
  sp.scale.set(3.8, 0.85, 1);
  scene.add(sp); activeFloatSprites.push({ sprite: sp, life: 1.0 });
}

function spawnProjectileVFX(fromPlayer, toPlayer, colorHex = 0xf43f5e, fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('projectile', { fromId: fromPlayer.id, toId: toPlayer.id, colorHex });
  }
  return new Promise(resolve => {
    const start = fromPlayer.rig.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const end   = toPlayer.rig.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.55, roughness: 0.2 })
    );
    orb.position.copy(start); scene.add(orb);
    activeProjectiles.push({ mesh: orb, start, end, t: 0, dur: 0.82, onDone: () => {
      spawn3DParticles(end, colorHex, 24, 0.14);
      spawnShockwave(toPlayer.rig.root.position, colorHex);
      resolve();
    }});
  });
}

function updateCameraFromSpherical() {
  camera.position.set(
    camTarget.x + camSpherical.radius * Math.sin(camSpherical.phi) * Math.sin(camSpherical.theta),
    camTarget.y + camSpherical.radius * Math.cos(camSpherical.phi),
    camTarget.z + camSpherical.radius * Math.sin(camSpherical.phi) * Math.cos(camSpherical.theta)
  );
  camera.lookAt(camTarget);
}

function panCameraByScreenDelta(dx, dy) {
  const panSpeed = camSpherical.radius * 0.0018;
  const forward = new THREE.Vector3(-Math.sin(camSpherical.theta), 0, -Math.cos(camSpherical.theta)).normalize();
  const right = new THREE.Vector3(Math.cos(camSpherical.theta), 0, -Math.sin(camSpherical.theta)).normalize();
  camTarget.addScaledVector(right, -dx * panSpeed);
  camTarget.addScaledVector(forward, dy * panSpeed);
  camTarget.x = Math.max(-24, Math.min(24, camTarget.x));
  camTarget.z = Math.max(-20, Math.min(20, camTarget.z));
  updateCameraFromSpherical();
}

function zoomCameraBy(deltaRadius) {
  camSpherical.radius = Math.max(7, Math.min(56, camSpherical.radius + deltaRadius));
  updateCameraFromSpherical();
}

function getOptimalGodRadius() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.72) return 44;
  if (aspect < 1.0)  return 37;
  if (aspect < 1.25) return 32;
  return 29;
}

function resetGodCamera(silent = false) {
  camSpherical = { radius: getOptimalGodRadius(), theta: Math.PI * 0.25, phi: 0.88 };
  camTarget.set(0, 0, 0);
  updateCameraFromSpherical();
  if (!silent) SoundFX.click();
}

function toggleCameraMode() {
  const order = ['GOD', 'FREE', 'FOLLOW'];
  GameState.cameraMode = order[(order.indexOf(GameState.cameraMode) + 1) % order.length];
  const labels = { GOD: '🦅 上帝視角', FREE: '🆓 自由視角', FOLLOW: '🎥 跟隨視角' };
  document.getElementById('btn-cam-mode').textContent = labels[GameState.cameraMode];
  document.getElementById('freecam-bar').classList.toggle('hidden', GameState.cameraMode !== 'FREE');
  if (GameState.cameraMode === 'GOD') { isCameraAutoLerping = false; resetGodCamera(); }
  else { if (GameState.cameraMode === 'FREE') isCameraAutoLerping = false; SoundFX.click(); }
}

function toggleFreeCamDragMode() {
  GameState.freeCamDragMode = GameState.freeCamDragMode === 'PAN' ? 'ORBIT' : 'PAN';
  const btn = document.getElementById('btn-freecam-drag');
  btn.textContent = GameState.freeCamDragMode === 'PAN' ? '🖐️ 單指平移' : '🔄 單指旋轉';
  btn.className = GameState.freeCamDragMode === 'PAN'
    ? 'btn-game px-2.5 py-1 rounded-xl bg-emerald-500 text-white font-black'
    : 'btn-game px-2.5 py-1 rounded-xl bg-sky-500 text-white font-black';
  SoundFX.click();
}

function setupCanvasControls(dom) {
  const activePointers = new Map();
  let dragging = false, moved = false, dragButton = 0, rightDragged = false;
  let startX = 0, startY = 0, prevX = 0, prevY = 0;
  let prevPinchDist = 0, prevPinchMid = null;
  let holdTimer = null, holdRAF = null, holdStart = 0;

  const cancelHold = () => {
    clearTimeout(holdTimer); cancelAnimationFrame(holdRAF);
    document.getElementById('hold-ring').style.display = 'none';
  };

  dom.addEventListener('pointerdown', (e) => {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      cancelHold(); dragging = false;
      const pts = [...activePointers.values()];
      prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      prevPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      return;
    }

    dragging = true; moved = false; dragButton = e.button;
    if (e.button === 2) rightDragged = false;
    startX = prevX = e.clientX; startY = prevY = e.clientY;

    if (e.button === 0 && GameState.phase !== 'TARGETING' && GameState.phase !== 'SETUP') {
      const ring = document.getElementById('hold-ring');
      const circle = document.getElementById('hold-ring-circle');
      ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
      holdStart = performance.now();
      const animHold = () => {
        const pct = Math.min(1, (performance.now() - holdStart) / 400);
        if (pct > 0.15) ring.style.display = 'block';
        circle.style.strokeDashoffset = 138 * (1 - pct);
        if (pct < 1) holdRAF = requestAnimationFrame(animHold);
      };
      holdRAF = requestAnimationFrame(animHold);
      holdTimer = setTimeout(() => {
        cancelHold();
        if (!moved && activePointers.size === 1) inspectTileAtScreen(e.clientX, e.clientY);
      }, 420);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (prevPinchDist > 0) zoomCameraBy((prevPinchDist - dist) * 0.08);
      if (prevPinchMid && GameState.cameraMode !== 'FOLLOW') panCameraByScreenDelta(mid.x - prevPinchMid.x, mid.y - prevPinchMid.y);
      prevPinchDist = dist; prevPinchMid = mid;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - prevX, dy = e.clientY - prevY;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
      moved = true; if (dragButton === 2) rightDragged = true; cancelHold();
    }
    prevX = e.clientX; prevY = e.clientY;
    const isSecondaryDrag = dragButton === 2 || dragButton === 1 || e.shiftKey;
    const shouldPan = GameState.cameraMode === 'FREE'
      ? (GameState.freeCamDragMode === 'PAN' ? !isSecondaryDrag : isSecondaryDrag)
      : (GameState.cameraMode === 'GOD' && isSecondaryDrag);
    if (shouldPan) panCameraByScreenDelta(dx, dy);
    else {
      camSpherical.theta -= dx * 0.006;
      camSpherical.phi = Math.max(0.18, Math.min(1.42, camSpherical.phi - dy * 0.006));
      updateCameraFromSpherical();
    }
  });

  const endPointer = (e) => {
    cancelHold();
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) { prevPinchDist = 0; prevPinchMid = null; }
    if (!dragging) return;
    dragging = false;
    if (!moved && dragButton === 0 && GameState.phase === 'TARGETING') handle3DTargetClick(e.clientX, e.clientY);
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);

  dom.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!rightDragged && GameState.phase !== 'SETUP') inspectTileAtScreen(e.clientX, e.clientY);
    rightDragged = false;
  });
  dom.addEventListener('wheel', (e) => { e.preventDefault(); zoomCameraBy(e.deltaY * 0.022); }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (GameState.cameraMode !== 'FREE' || GameState.phase === 'SETUP') return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    const step = 36;
    if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp')    panCameraByScreenDelta(0, step);
    if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown')  panCameraByScreenDelta(0, -step);
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft')  panCameraByScreenDelta(step, 0);
    if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') panCameraByScreenDelta(-step, 0);
    if (e.key === '+' || e.key === '=') zoomCameraBy(-3);
    if (e.key === '-' || e.key === '_') zoomCameraBy(3);
  });
}

function inspectTileAtScreen(cx, cy) {
  const dom = renderer.domElement;
  const r = dom.getBoundingClientRect();
  const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(tileMeshes);
  if (hits.length === 0) return;

  const tile = BOARD_TILES[hits[0].object.userData.tileId];
  const here = GameState.players.filter(p => p.tile === tile.id);
  const hereText = here.length
    ? `\n\n👥 目前停留玩家：${here.map(p => `${p.name} (${Math.round(p.obesity)}%)`).join('、')}`
    : '\n\n📍 目前此格無玩家停留。';
  const hasChest = GameState.chestTiles.includes(tile.id);
  const chestNote = hasChest ? '\n🎁 黃金寶箱正位於此格！最終落點停在此格即可開啟大獎！' : '';
  const typeLabel = { start:'起點健檢格', daily:'日常補給格', sport:'運動健身格', food:'美食誘惑格', veggie:'健康飲食格', clinic:'醫療診所格', fate:'生活事件格' }[tile.type] || '棋盤地塊';

  openInspector({
    icon: tile.icon, type: `地塊 #${tile.id}・${typeLabel}`, title: tile.name,
    chips: [{ text: `#${tile.id} 地塊`, tone: 'info' }, ...(hasChest ? [{ text: '🎁 黃金寶箱所在地', tone: 'warn' }] : [])],
    body: tile.desc + chestNote + hereText,
    tip: '💡 提示：長按（或桌機右鍵）任一地塊皆可隨時查看規則；黃金寶箱僅在「最終落點」停在該格時開啟。'
  });
}

function selectTargetIn3D(actor, title, desc) {
  return new Promise(resolve => {
    const valid = GameState.players.filter(p => p.id !== actor.id);
    if (valid.length === 0) { resolve(null); return; }
    if (actor && actor.isAI) {
      setTimeout(() => resolve(AIEngine.pickBestTarget(actor, title.includes('分享') || title.includes('SPA') ? 'ally' : 'prank')), 550);
      return;
    }

    GameState.phaseBeforeTarget = GameState.phase;
    GameState.phase = 'TARGETING';
    GameState.targetResolve = resolve;
    GameState.validTargetIds = valid.map(p => p.id);

    const canActLocally = NetworkAdapter.canControl(actor.id);
    const banner = document.getElementById('targeting-banner');
    const cancelBtn = document.getElementById('targeting-cancel-btn');

    if (canActLocally) {
      document.getElementById('targeting-title').textContent = `🎯 ${title} — 請在 3D 場上點選對象`;
      document.getElementById('targeting-desc').textContent = desc || '點擊發光角色或頭頂紅色名牌（同格重疊將開啟選擇盤）';
      if (cancelBtn) cancelBtn.classList.remove('hidden');
      GameState.players.forEach(p => {
        const isTarget = GameState.validTargetIds.includes(p.id);
        p.rig.targetHalo.visible = isTarget;
        p.nameplateEl.classList.toggle('targetable', isTarget);
      });
    } else {
      document.getElementById('targeting-title').textContent = `🎯 【${actor.name}】正在場上挑選對象…`;
      document.getElementById('targeting-desc').textContent = `${title}：請等待對方選擇`;
      if (cancelBtn) cancelBtn.classList.add('hidden');
    }
    banner.classList.remove('hidden');
    updateHUD();

    if (NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('targeting', {
        actorId: actor.id, actorName: actor.name, title,
        desc: desc || '點擊發光角色或頭頂紅色名牌（同格重疊將開啟選擇盤）',
        validTargetIds: GameState.validTargetIds
      });
      if (!canActLocally) {
        NetworkAdapter.registerPromptHandler(actor.id, (actionType, data) => {
          if (actionType === 'selectTarget') {
            const chosen = GameState.players.find(pl => pl.id === Number(data?.targetId));
            if (chosen && GameState.validTargetIds.includes(chosen.id)) {
              SoundFX.click();
              finishTargeting(chosen);
            }
          } else if (actionType === 'cancelTarget') {
            cancelTargeting(true);
          }
        });
      }
    }
  });
}

function startRemoteTargeting({ actorId, actorName, title, desc, validTargetIds }) {
  const isMyTarget = NetworkAdapter.canControl(actorId);
  const banner = document.getElementById('targeting-banner');
  const cancelBtn = document.getElementById('targeting-cancel-btn');

  if (isMyTarget) {
    GameState.phaseBeforeTarget = GameState.phase;
    GameState.phase = 'TARGETING';
    GameState.validTargetIds = validTargetIds || [];
    document.getElementById('targeting-title').textContent = `🎯 ${title} — 請在 3D 場上點選對象`;
    document.getElementById('targeting-desc').textContent = desc || '點擊發光角色或頭頂紅色名牌';
    if (cancelBtn) cancelBtn.classList.remove('hidden');
    GameState.players.forEach(p => {
      const isTarget = GameState.validTargetIds.includes(p.id);
      p.rig.targetHalo.visible = isTarget;
      p.nameplateEl.classList.toggle('targetable', isTarget);
    });
  } else {
    document.getElementById('targeting-title').textContent = `🎯 【${actorName}】正在場上挑選對象…`;
    document.getElementById('targeting-desc').textContent = `${title}：請等待對方選擇`;
    if (cancelBtn) cancelBtn.classList.add('hidden');
  }
  banner.classList.remove('hidden');
}

function endRemoteTargeting() {
  document.getElementById('targeting-banner').classList.add('hidden');
  document.getElementById('overlap-picker').classList.add('hidden');
  GameState.players.forEach(p => {
    p.rig.targetHalo.visible = false;
    p.nameplateEl.classList.remove('targetable');
  });
  GameState.validTargetIds = [];
  if (GameState.phase === 'TARGETING') GameState.phase = GameState.phaseBeforeTarget || 'AWAITING_ACTION';
}

function finishTargeting(target) {
  if (NetworkAdapter.isClient()) {
    endRemoteTargeting();
    if (target) NetworkAdapter.sendAction('selectTarget', { targetId: target.id });
    else NetworkAdapter.sendAction('cancelTarget');
    return;
  }

  NetworkAdapter.clearPromptHandler();
  if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('targetingClose');

  document.getElementById('targeting-banner').classList.add('hidden');
  document.getElementById('overlap-picker').classList.add('hidden');
  GameState.players.forEach(p => {
    p.rig.targetHalo.visible = false;
    p.nameplateEl.classList.remove('targetable');
  });
  const res = GameState.targetResolve;
  GameState.targetResolve = null;
  GameState.validTargetIds = [];
  if (GameState.phase === 'TARGETING') GameState.phase = GameState.phaseBeforeTarget || 'AWAITING_ACTION';
  updateHUD();
  if (res) res(target);
}

function cancelTargeting(fromRemote = false) {
  if (NetworkAdapter.isClient()) { finishTargeting(null); return; }
  if (!fromRemote && NetworkAdapter.isHost() && !NetworkAdapter.canControl(GameState.activeIdx)) return;
  finishTargeting(null);
}

function handle3DTargetClick(cx, cy) {
  if (!GameState.validTargetIds.length) return;
  const dom = renderer.domElement;
  const r = dom.getBoundingClientRect();
  const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const targetMeshes = [];
  GameState.players.forEach(p => {
    if (GameState.validTargetIds.includes(p.id)) targetMeshes.push(p.rig.body, p.rig.head);
  });
  const pHits = raycaster.intersectObjects(targetMeshes);
  let clickedTile = -1;
  if (pHits.length > 0) clickedTile = GameState.players[pHits[0].object.userData.playerId].tile;
  else {
    const tHits = raycaster.intersectObjects(tileMeshes);
    if (tHits.length > 0) clickedTile = tHits[0].object.userData.tileId;
  }
  if (clickedTile < 0) return;

  const candidates = GameState.players.filter(p => p.tile === clickedTile && GameState.validTargetIds.includes(p.id));
  if (candidates.length === 1) { SoundFX.click(); finishTargeting(candidates[0]); }
  else if (candidates.length > 1) showOverlapPicker(candidates, cx, cy);
}

function showOverlapPicker(candidates, cx, cy) {
  const box = document.getElementById('overlap-picker');
  const list = document.getElementById('overlap-picker-list');
  list.innerHTML = '';
  candidates.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'btn-game w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-card text-xs font-black text-main';
    btn.innerHTML = `<span class="flex items-center gap-2"><span class="w-3 h-3 rounded-full" style="background:${p.colorHex}"></span>${p.name}</span><span class="chip chip-bad">${Math.round(p.obesity)}%</span>`;
    btn.onclick = () => { SoundFX.click(); finishTargeting(p); };
    list.appendChild(btn);
  });
  box.style.left = Math.min(window.innerWidth - 230, Math.max(12, cx - 100)) + 'px';
  box.style.top  = Math.min(window.innerHeight - 180, Math.max(70, cy - 20)) + 'px';
  box.classList.remove('hidden');
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (GameState.cameraMode === 'GOD') {
    camSpherical.radius = getOptimalGodRadius();
    updateCameraFromSpherical();
  }
}

const clock = new THREE.Clock();
function animateLoop() {
  requestAnimationFrame(animateLoop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  cloudGroups.forEach(cg => {
    cg.userData.ang += cg.userData.speed * dt;
    cg.position.x = Math.cos(cg.userData.ang) * cg.userData.rad;
    cg.position.z = Math.sin(cg.userData.ang) * cg.userData.rad;
  });
  ambientSparkles.forEach(sp => {
    sp.position.y += sp.userData.speed * dt;
    if (sp.position.y > 5.8) sp.position.y = 0.5;
    sp.position.x += Math.sin(t * 2 + sp.userData.phase) * 0.004;
  });
  animatedProps.forEach(a => {
    if (a.spinZ) {
      a.mesh.rotation.y += dt * 6.5;
    } else {
      const amp = a.bobAmp || 0.1;
      a.mesh.position.y = a.baseY + Math.sin(t * 3) * amp;
      if (a.spin) a.mesh.rotation.y = t * 1.45;
    }
  });
  if (fountainObj) {
    fountainObj.droplets.forEach(d => {
      const cyc = (t * 1.15 + d.userData.phase) % 1;
      const r = 0.28 + cyc * 1.38;
      d.position.set(Math.cos(d.userData.ang) * r, 0.58 + Math.sin(cyc * Math.PI) * 0.72, Math.sin(d.userData.ang) * r);
    });
  }
  birdObjs.forEach(b => {
    const a = t * b.spd + b.phase;
    b.group.position.set(Math.cos(a) * b.rad, b.y + Math.sin(t * 2 + b.phase) * 0.35, Math.sin(a) * b.rad);
    b.group.rotation.y = -a + (b.spd > 0 ? 0 : Math.PI);
    const flap = Math.sin(t * 8 + b.phase) * 0.45;
    b.wingL.rotation.z = flap;
    b.wingR.rotation.z = -flap;
  });

  if (plazaRingMesh) plazaRingMesh.rotation.z = -t * 0.5;
  for (let i = 0; i < tileGroups.length; i++) {
    if (tileBounce[i] > 0.001) {
      tileBounce[i] = Math.max(0, tileBounce[i] - dt * 3.8);
      tileGroups[i].position.y = -Math.sin(tileBounce[i] * Math.PI) * 0.22;
    } else if (tileGroups[i]) {
      tileGroups[i].position.y = 0;
    }
  }
  chestMeshes.forEach((cm, idx) => {
    if (cm && cm.visible) {
      cm.rotation.y = t * 1.55 + idx * 1.2;
      cm.position.y = 0.44 + Math.sin(t * 3.4 + idx) * 0.15;
    }
  });
  if (dieMesh && GameState.phase !== 'ROLLING') {
    dieMesh.position.y = 1.72 + Math.sin(t * 2.5) * 0.12;
    dieMesh.rotation.y += dt * 0.48;
    if (dieMesh2 && dieMesh2.visible) {
      dieMesh2.position.y = 1.72 + Math.sin(t * 2.5 + 1.4) * 0.12;
      dieMesh2.rotation.y -= dt * 0.52;
    }
  }

  const activeP = GameState.players[GameState.activeIdx];
  if (activeP && activeRingMesh) {
    activeRingMesh.visible = GameState.phase !== 'SETUP';
    activeRingMesh.position.x = activeP.rig.root.position.x;
    activeRingMesh.position.z = activeP.rig.root.position.z;
    activeRingMesh.rotation.z = t * 2.1;
  }

  // Articulated Character Morphing & Expressive Idle / Celebrate Animation
  GameState.players.forEach(p => {
    p.visualObesity += (p.obesity - p.visualObesity) * Math.min(1, dt * 6);
    const fatRatio = Math.max(0, Math.min(1, (p.visualObesity - SharedGameConfig.WIN_OBESITY) / 70));
    const xzScale = 0.62 + fatRatio * 0.85;
    const breath = 1 + Math.sin(t * 3.1 + p.id) * 0.025;

    // Torso slims gracefully from plump round silhouette to athletic lean silhouette
    p.rig.torsoGroup.scale.set(xzScale * breath, 0.94 + (1 - fatRatio) * 0.16, xzScale * breath);
    p.rig.headGroup.scale.set(0.9 + fatRatio * 0.22, 0.93 + fatRatio * 0.12, 0.9 + fatRatio * 0.22);

    // Push arms cleanly outside torso width as belly grows/shrinks!
    const armX = 0.34 + xzScale * 0.28;
    p.rig.leftArm.position.x = -armX;
    p.rig.rightArm.position.x = armX;

    const celebrating = p.rig.celebrateUntil > t;
    const dizzy = p.weakTurns > 0 || p.weakActiveThisTurn || p.blurredTurns > 0;

    if (celebrating) {
      // Raise both arms happily and bounce!
      p.rig.leftArm.rotation.z = -2.45 + Math.sin(t * 18) * 0.25;
      p.rig.rightArm.rotation.z = 2.45 - Math.sin(t * 18) * 0.25;
      p.rig.headGroup.position.y = 1.48 + Math.abs(Math.sin(t * 12)) * 0.08;
    } else if (dizzy) {
      p.rig.leftArm.rotation.z = -0.35;
      p.rig.rightArm.rotation.z = 0.35;
      p.rig.headGroup.rotation.z = Math.sin(t * 5) * 0.16;
      p.rig.headGroup.position.y = 1.42;
    } else {
      const swing = Math.sin(t * 3.2 + p.id) * 0.14;
      p.rig.leftArm.rotation.z = -0.18 - fatRatio * 0.12;
      p.rig.rightArm.rotation.z = 0.18 + fatRatio * 0.12;
      p.rig.leftArm.rotation.x = swing;
      p.rig.rightArm.rotation.x = -swing;
      p.rig.headGroup.rotation.z = Math.sin(t * 1.8 + p.id) * 0.04;
      p.rig.headGroup.position.y = 1.44 + Math.sin(t * 3.1 + p.id) * 0.025;
    }

    if (p.rig.sweatDrop) {
      p.rig.sweatDrop.visible = p.visualObesity >= 65 && !celebrating;
      if (p.rig.sweatDrop.visible) p.rig.sweatDrop.position.y = 0.16 - ((t * 0.4 + p.id) % 0.14);
    }

    p.rig.dizzyGroup.visible = dizzy;
    if (dizzy) p.rig.dizzyGroup.rotation.y = t * 4.5;
    if (p.rig.targetHalo.visible) {
      const s = 1 + Math.sin(t * 8) * 0.14;
      p.rig.targetHalo.scale.set(s, s, 1);
    }
    if (p.rig.auraRing) {
      const showAura = p.health >= 4 || p.obesity <= 25;
      p.rig.auraRing.visible = showAura;
      if (showAura) {
        p.rig.auraRing.material.color.setHex(p.obesity <= 25 ? 0xfacc15 : 0x34d399);
        const as = 1 + Math.sin(t * 4.5 + p.id) * 0.12;
        p.rig.auraRing.scale.set(as, as, 1);
      }
    }
    if (p.rig.regiftBubble) {
      p.rig.regiftBubble.visible = Boolean(p.regiftShield);
      if (p.regiftShield) {
        p.rig.regiftBubble.rotation.y = t * 1.8;
        const bs = 1 + Math.sin(t * 4) * 0.04;
        p.rig.regiftBubble.scale.setScalar(bs);
      }
    }

    const sameTilePeers = GameState.players.filter(o => o.tile === p.tile);
    const peerRank = sameTilePeers.findIndex(o => o.id === p.id);
    const stackLiftPx = sameTilePeers.length > 1 ? peerRank * 24 : 0;

    p.nameplateEl.classList.toggle('active-turn', activeP && activeP.id === p.id && GameState.phase !== 'SETUP');
    const worldPos = p.rig.root.position.clone().add(new THREE.Vector3(0, 2.38, 0));
    worldPos.project(camera);
    if (worldPos.z < 1) {
      p.nameplateEl.style.left = ((worldPos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
      p.nameplateEl.style.top  = (((-worldPos.y * 0.5 + 0.5) * window.innerHeight) - stackLiftPx) + 'px';
      p.nameplateEl.style.display = 'flex';
    } else p.nameplateEl.style.display = 'none';
  });

  if (GameState.cameraMode === 'FOLLOW' && activeP && GameState.phase !== 'SETUP') {
    isCameraAutoLerping = true;
    camTarget.lerp(activeP.rig.root.position, dt * 4);
    updateCameraFromSpherical();
  } else isCameraAutoLerping = false;

  for (let i = activeParticles.length - 1; i >= 0; i--) {
    const pt = activeParticles[i];
    pt.mesh.position.add(pt.vel); pt.vel.y -= 0.008; pt.life -= dt * 1.4;
    pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
    if (pt.life <= 0) { scene.remove(pt.mesh); activeParticles.splice(i, 1); }
  }
  for (let i = activeShockwaves.length - 1; i >= 0; i--) {
    const sw = activeShockwaves[i];
    sw.life -= dt * 1.5;
    const s = 1 + (1 - sw.life) * 3.8;
    sw.mesh.scale.set(s, s, 1); sw.mesh.material.opacity = Math.max(0, sw.life);
    if (sw.life <= 0) { scene.remove(sw.mesh); activeShockwaves.splice(i, 1); }
  }
  for (let i = activeBeams.length - 1; i >= 0; i--) {
    const bm = activeBeams[i];
    bm.life -= dt * 0.95; bm.mesh.rotation.y += dt * 5;
    bm.mesh.material.opacity = Math.max(0, bm.life * 0.7);
    if (bm.life <= 0) { scene.remove(bm.mesh); activeBeams.splice(i, 1); }
  }
  for (let i = activeFloatSprites.length - 1; i >= 0; i--) {
    const fs = activeFloatSprites[i];
    fs.sprite.position.y += dt * 1.05; fs.life -= dt * 0.58;
    fs.sprite.material.opacity = Math.max(0, fs.life);
    if (fs.life <= 0) { scene.remove(fs.sprite); activeFloatSprites.splice(i, 1); }
  }
  for (let i = activeProjectiles.length - 1; i >= 0; i--) {
    const pr = activeProjectiles[i];
    pr.t += dt / pr.dur;
    if (pr.t >= 1) { scene.remove(pr.mesh); activeProjectiles.splice(i, 1); pr.onDone(); }
    else {
      pr.mesh.position.lerpVectors(pr.start, pr.end, pr.t);
      pr.mesh.position.y += Math.sin(pr.t * Math.PI) * 3.8;
      if (Math.random() < 0.6) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({ color: pr.mesh.material.color }));
        spark.position.copy(pr.mesh.position);
        scene.add(spark);
        activeParticles.push({ mesh: spark, vel: new THREE.Vector3((Math.random()-0.5)*0.05, 0.03, (Math.random()-0.5)*0.05), life: 0.65 });
      }
    }
  }
  if (cameraShakeMag > 0.005) {
    camera.position.x += (Math.random() - 0.5) * cameraShakeMag;
    camera.position.y += (Math.random() - 0.5) * cameraShakeMag;
    cameraShakeMag *= 0.86;
    if (cameraShakeMag <= 0.005) { cameraShakeMag = 0; updateCameraFromSpherical(); }
  }
  renderer.render(scene, camera);
}
