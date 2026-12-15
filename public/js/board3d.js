/* =====================================================================================
   [MODULE 4] Board3DView (Three.js 3D 微縮公園沙盤、VFX、視角控制與 3D 選角)
   ===================================================================================== */
let tileCoords = [], tileMeshes = [], animatedProps = [];
let dieMesh, activeRingMesh, skyDomeMesh, plazaRingMesh, chestMeshes = [];
let cameraShakeMag = 0;
let cloudGroups = [], ambientSparkles = [], lampBulbs = [];
let activeParticles = [], activeFloatSprites = [], activeShockwaves = [], activeBeams = [], activeProjectiles = [];
let camSpherical = { radius: 29, theta: Math.PI * 0.25, phi: 0.88 };
let camTarget = new THREE.Vector3(0, 0, 0);
let isCameraAutoLerping = false;

const SPACING = 3.15;
const TILE_SIZE = 2.55;

function initThreeScene() {
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xdbeafe, 0.0085);

  camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 160);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  raycaster = new THREE.Raycaster();

  scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x86efac, 0.92));
  const dir = new THREE.DirectionalLight(0xfffbeb, 1.05);
  dir.position.set(16, 28, 18);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.left = -22; dir.shadow.camera.right = 22;
  dir.shadow.camera.top = 22;  dir.shadow.camera.bottom = -22;
  scene.add(dir);

  skyDomeMesh = new THREE.Mesh(
    new THREE.SphereGeometry(95, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, side: THREE.BackSide })
  );
  scene.add(skyDomeMesh);

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const s = 1.4 + Math.random() * 1.1;
    [[0,0,0,1.2],[1.1,-0.1,0.2,0.9],[-1.0,-0.1,-0.1,0.85],[0.4,0.45,0,0.8]].forEach(([x,y,z,r]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * s, 10, 8), cloudMat);
      m.position.set(x * s, y * s, z * s); cg.add(m);
    });
    const ang = (i / 8) * Math.PI * 2;
    const rad = 28 + Math.random() * 16;
    cg.position.set(Math.cos(ang) * rad, 13 + Math.random() * 6, Math.sin(ang) * rad);
    cg.userData = { ang, rad, speed: 0.015 + Math.random() * 0.012 };
    scene.add(cg); cloudGroups.push(cg);
  }

  const wood = new THREE.Mesh(new THREE.BoxGeometry(27.5, 1.2, 21.5), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 }));
  wood.position.y = -0.82; wood.receiveShadow = true; scene.add(wood);

  const grass = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.4, 20.4), new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 }));
  grass.position.y = -0.15; grass.receiveShadow = true; scene.add(grass);

  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512; plazaCanvas.height = 512;
  const pctx = plazaCanvas.getContext('2d');
  pctx.fillStyle = '#dcfce7'; pctx.fillRect(0, 0, 512, 512);
  pctx.strokeStyle = '#fb923c'; pctx.lineWidth = 26;
  pctx.beginPath(); pctx.arc(256, 256, 200, 0, Math.PI * 2); pctx.stroke();
  pctx.strokeStyle = '#ffffff'; pctx.lineWidth = 4; pctx.setLineDash([14, 10]);
  pctx.beginPath(); pctx.arc(256, 256, 200, 0, Math.PI * 2); pctx.stroke();
  pctx.setLineDash([]);
  pctx.fillStyle = '#0f172a'; pctx.font = '900 34px "Noto Sans TC", sans-serif'; pctx.textAlign = 'center';
  pctx.fillText('瘦身大作戰', 256, 135);
  pctx.fillStyle = '#059669'; pctx.font = '900 28px "Noto Sans TC", sans-serif';
  pctx.fillText('80% ➜ 10% 勝利目標', 256, 395);

  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 10.6),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(plazaCanvas), roughness: 0.8 })
  );
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.08; plaza.receiveShadow = true;
  scene.add(plaza);

  plazaRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.38, 36),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  plazaRingMesh.rotation.x = -Math.PI / 2; plazaRingMesh.position.y = 0.1;
  scene.add(plazaRingMesh);

  const treePositions = [[-5.8,-3.5],[5.8,-3.5],[-5.8,3.5],[5.8,3.5],[-11.8,-8.8],[11.8,-8.8],[-11.8,8.8],[11.8,8.8]];
  treePositions.forEach(([x, z]) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    trunk.position.y = 0.5; trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 }));
    crown.position.y = 1.45; crown.castShadow = true;
    t.add(trunk, crown); t.position.set(x, 0.05, z); scene.add(t);
  });

  [[-4.2, 0], [4.2, 0]].forEach(([x, z]) => {
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    pole.position.y = 1.1;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 }));
    bulb.position.y = 2.25;
    lamp.add(pole, bulb); lamp.position.set(x, 0.05, z); scene.add(lamp); lampBulbs.push(bulb);
  });

  const spGeo = new THREE.SphereGeometry(0.07, 6, 6);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfde047 : 0x6ee7b7, transparent: true, opacity: 0.75 }));
    m.position.set((Math.random() - 0.5) * 22, 0.6 + Math.random() * 4.5, (Math.random() - 0.5) * 16);
    m.userData = { speed: 0.35 + Math.random() * 0.45, phase: Math.random() * 6.28 };
    scene.add(m); ambientSparkles.push(m);
  }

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

  dieMesh = build3DDie();
  dieMesh.position.set(0, 1.35, 0);
  scene.add(dieMesh);

  activeRingMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.15, 32),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  activeRingMesh.rotation.x = -Math.PI / 2; activeRingMesh.position.y = 0.36; activeRingMesh.visible = false;
  scene.add(activeRingMesh);

  chestMeshes = [buildGoldenChestMesh(), buildGoldenChestMesh()];
  chestMeshes.forEach(cm => { cm.visible = false; scene.add(cm); });

  resetGodCamera(true);
  updateCameraFromSpherical();
  setupCanvasControls(renderer.domElement);
  window.addEventListener('resize', onWindowResize);
}

function updateSkyTheme(isDark) {
  if (!skyDomeMesh) return;
  skyDomeMesh.material.color.setHex(isDark ? 0x0f172a : 0xbae6fd);
  scene.fog.color.setHex(isDark ? 0x0f172a : 0xdbeafe);
  lampBulbs.forEach(b => b.material.emissiveIntensity = isDark ? 1.8 : 0.6);
}

function buildTile3D(tile, x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#' + tile.color.toString(16).padStart(6, '0');
  ctx.lineWidth = 22; ctx.strokeRect(11, 11, 234, 234);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 28px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`#${tile.id}`, 48, 52);
  ctx.font = '72px sans-serif'; ctx.fillText(tile.icon, 128, 142);
  ctx.font = '900 28px "Noto Sans TC", sans-serif';
  ctx.fillText(tile.name.slice(0, 6), 128, 212);

  const topTex = new THREE.CanvasTexture(c);
  const sideMat = new THREE.MeshStandardMaterial({ color: tile.color, roughness: 0.6 });
  const topMat  = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.55 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.34, TILE_SIZE), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  base.position.y = 0.17; base.receiveShadow = true; base.castShadow = true;
  base.userData = { tileId: tile.id };
  group.add(base);
  tileMeshes.push(base);

  const prop = new THREE.Group();
  if (tile.type === 'clinic') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.65), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    b.position.y = 0.38;
    const syr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x7e22ce, emissiveIntensity: 0.4 }));
    syr.position.y = 1.25; syr.rotation.z = 0.4;
    prop.add(b, syr); animatedProps.push({ mesh: syr, baseY: 1.25, spin: true });
  } else if (tile.type === 'sport') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), new THREE.MeshStandardMaterial({ color: 0x475569 }));
    bar.rotation.z = Math.PI / 2; bar.position.y = 0.32;
    const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    w1.rotation.z = Math.PI / 2; w1.position.set(-0.36, 0.32, 0);
    const w2 = w1.clone(); w2.position.x = 0.36;
    prop.add(bar, w1, w2);
  } else if (tile.type === 'food') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.62, 12), new THREE.MeshStandardMaterial({ color: 0xfda4af }));
    cup.position.y = 0.32;
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0xe11d48 }));
    straw.position.set(0.06, 0.72, 0); straw.rotation.z = -0.2;
    prop.add(cup, straw);
  } else if (tile.type === 'veggie') {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.2, 0.28, 12), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
    bowl.position.y = 0.16;
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26), new THREE.MeshStandardMaterial({ color: 0x16a34a }));
    leaf.position.y = 0.36;
    prop.add(bowl, leaf);
  } else if (tile.type === 'fate') {
    const q = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35 }));
    q.position.y = 0.85;
    prop.add(q); animatedProps.push({ mesh: q, baseY: 0.85, spin: true });
  } else if (tile.type === 'start') {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), new THREE.MeshStandardMaterial({ color: 0x10b981 }));
    p1.position.set(-0.55, 0.65, 0);
    const p2 = p1.clone(); p2.position.x = 0.55;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: 0x059669 }));
    top.position.y = 1.32;
    prop.add(p1, p2, top);
  }
  const dirX = Math.sign(x) || 0, dirZ = Math.sign(z) || 0;
  prop.position.set(dirX * 0.65, 0.34, dirZ * 0.65);
  group.add(prop);
  scene.add(group);
}

function build3DDie() {
  const mats = [1,2,3,4,5,6].map(n => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 120, 120);
    ctx.fillStyle = (n === 1 || n === 4) ? '#e11d48' : '#0f172a';
    const pts = {
      1: [[64,64]], 2: [[36,36],[92,92]], 3: [[36,36],[64,64],[92,92]],
      4: [[36,36],[92,36],[36,92],[92,92]], 5: [[36,36],[92,36],[64,64],[36,92],[92,92]],
      6: [[36,32],[92,32],[36,64],[92,64],[36,96],[92,96]]
    }[n];
    pts.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2); ctx.fill(); });
    return new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), roughness: 0.3 });
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), mats);
  m.castShadow = true;
  return m;
}

function buildGoldenChestMesh() {
  const g = new THREE.Group();
  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.58, 0.72), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.3 }));
  cBase.position.y = 0.3; cBase.castShadow = true;
  const cLid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 0.78), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.55, roughness: 0.25 }));
  cLid.position.y = 0.68; cLid.castShadow = true;
  const cBand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.82), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.6 }));
  cBand.position.y = 0.44;
  const cHalo = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 24), new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
  cHalo.rotation.x = -Math.PI / 2; cHalo.position.y = 0.04;
  g.add(cBase, cLid, cBand, cHalo);
  return g;
}

function createCharacterRig(colorHex, playerId) {
  const root = new THREE.Group();
  const matBody = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 16), matBody);
  body.position.y = 0.72; body.castShadow = true; body.userData = { playerId };
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), matSkin);
  head.position.y = 1.38; head.castShadow = true; head.userData = { playerId };
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 20), matBody);
  band.rotation.x = Math.PI / 2; band.position.y = 1.48;

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat); e1.position.set(-0.1, 1.4, 0.28);
  const e2 = e1.clone(); e2.position.x = 0.1;

  const targetHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  targetHalo.rotation.x = -Math.PI / 2; targetHalo.position.y = 0.22; targetHalo.visible = false;

  const dizzyGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    st.position.set(Math.cos(i * 2.1) * 0.42, 0, Math.sin(i * 2.1) * 0.42);
    dizzyGroup.add(st);
  }
  dizzyGroup.position.y = 1.85; dizzyGroup.visible = false;

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.76, 24),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.26; auraRing.visible = false;

  const mirrorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.05, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.85 })
  );
  mirrorRing.rotation.x = Math.PI / 2; mirrorRing.position.y = 0.95; mirrorRing.visible = false;

  root.add(body, head, band, e1, e2, targetHalo, dizzyGroup, auraRing, mirrorRing);
  scene.add(root);
  return { root, body, head, targetHalo, dizzyGroup, auraRing, mirrorRing };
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
      cm.position.set(coord.x, 0.38, coord.z);
      cm.visible = true;
      if (tid === highlightTile) {
        spawn3DParticles(new THREE.Vector3(coord.x, 0.5, coord.z), 0xfde047, 22, 0.14);
        spawnShockwave(new THREE.Vector3(coord.x, 0.38, coord.z), 0xfbbf24);
      }
    } else {
      cm.visible = false;
    }
  });
}

function spawnGoldenChest(excludeTile = -1, targetCount = null) {
  const desired = targetCount || (GameState.round >= GameState.maxRounds - 1 ? 2 : 1);
  // Keep valid existing chests (excluding the one just opened)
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

function triggerCameraShake(intensity = 0.35, fromRemote = false) {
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

  const worldPos = p.rig.root.position.clone().add(new THREE.Vector3(0, 2.35, 0));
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

function spawn3DParticles(origin, colorHex, count = 18, speed = 0.11) {
  const geo = new THREE.SphereGeometry(0.09, 6, 6);
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(origin).add(new THREE.Vector3(0, 0.8, 0));
    const v = new THREE.Vector3((Math.random()-0.5)*speed*2, Math.random()*speed*1.8 + 0.05, (Math.random()-0.5)*speed*2);
    scene.add(m);
    activeParticles.push({ mesh: m, vel: v, life: 1.0 });
  }
}

function spawnShockwave(origin, colorHex) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.52, 28),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  m.rotation.x = -Math.PI / 2; m.position.set(origin.x, 0.38, origin.z);
  scene.add(m); activeShockwaves.push({ mesh: m, life: 1.0 });
}

function spawnEnergyBeam(player, colorHex = 0xa855f7, fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('beam', { playerId: player.id, colorHex });
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.75, 5.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  m.position.set(player.rig.root.position.x, 2.75, player.rig.root.position.z);
  scene.add(m); activeBeams.push({ mesh: m, life: 1.0 });
}

function spawn3DFloatSprite(player, text, color = '#10b981', fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) NetworkAdapter.emitFX('float', { playerId: player.id, text, color });
  const c = document.createElement('canvas'); c.width = 512; c.height = 110;
  const ctx = c.getContext('2d');
  ctx.font = '900 38px "Noto Sans TC", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(15,23,42,0.92)'; ctx.strokeText(text, 256, 68);
  ctx.fillStyle = color; ctx.fillText(text, 256, 68);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sp.position.copy(player.rig.root.position).add(new THREE.Vector3(0, 2.4, 0));
  sp.scale.set(3.8, 0.85, 1);
  scene.add(sp); activeFloatSprites.push({ sprite: sp, life: 1.0 });
}

function spawnProjectileVFX(fromPlayer, toPlayer, colorHex = 0xf43f5e, fromRemote = false) {
  if (!fromRemote && NetworkAdapter.isHost()) {
    NetworkAdapter.emitFX('projectile', { fromId: fromPlayer.id, toId: toPlayer.id, colorHex });
  }
  return new Promise(resolve => {
    const start = fromPlayer.rig.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    const end   = toPlayer.rig.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), new THREE.MeshBasicMaterial({ color: colorHex }));
    orb.position.copy(start); scene.add(orb);
    activeProjectiles.push({ mesh: orb, start, end, t: 0, dur: 0.85, onDone: () => {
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
  if (aspect < 0.72) return 44;      // Narrow mobile portrait
  if (aspect < 1.0)  return 37;      // Tablet portrait
  if (aspect < 1.25) return 32;
  return 29;                         // Desktop / landscape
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
  const typeLabel = { start:'起點健檢格', daily:'日常補給格', sport:'運動健身格', food:'美食誘惑格', veggie:'健康飲食格', clinic:'醫療診所格', fate:'命運事件格' }[tile.type] || '棋盤地塊';

  openInspector({
    icon: tile.icon, type: `地塊 #${tile.id}・${typeLabel}`, title: tile.name,
    chips: [{ text: `#${tile.id} 地塊`, tone: 'info' }, ...(hasChest ? [{ text: '🎁 黃金寶箱所在地', tone: 'warn' }] : [])],
    body: tile.desc + chestNote + hereText,
    tip: '💡 提示：長按（或桌機右鍵）任一地塊皆可隨時查看規則；黃金寶箱與同格 PK 僅在「最終落點」停在該格時觸發。'
  });
}

function selectTargetIn3D(actor, title, desc) {
  return new Promise(resolve => {
    const valid = GameState.players.filter(p => p.id !== actor.id);
    if (valid.length === 0) { resolve(null); return; }

    GameState.phaseBeforeTarget = GameState.phase;
    GameState.phase = 'TARGETING';
    GameState.targetResolve = resolve;
    GameState.validTargetIds = valid.map(p => p.id);

    const canActLocally = NetworkAdapter.canControl(actor.id);
    const banner = document.getElementById('targeting-banner');
    const cancelBtn = document.getElementById('targeting-cancel-btn');

    if (canActLocally) {
      document.getElementById('targeting-title').textContent = `🎯 ${title} — 請在 3D 場上點選目標角色`;
      document.getElementById('targeting-desc').textContent = desc || '點擊發光角色或頭頂紅色名牌（同格重疊將開啟選擇盤）';
      if (cancelBtn) cancelBtn.classList.remove('hidden');
      GameState.players.forEach(p => {
        const isTarget = GameState.validTargetIds.includes(p.id);
        p.rig.targetHalo.visible = isTarget;
        p.nameplateEl.classList.toggle('targetable', isTarget);
      });
    } else {
      document.getElementById('targeting-title').textContent = `🎯 【${actor.name}】正在 3D 場上選擇目標…`;
      document.getElementById('targeting-desc').textContent = `${title}：請等待對方選定目標`;
      if (cancelBtn) cancelBtn.classList.add('hidden');
    }
    banner.classList.remove('hidden');
    updateHUD();

    if (NetworkAdapter.isHost()) {
      NetworkAdapter.emitFX('targeting', {
        actorId: actor.id,
        actorName: actor.name,
        title,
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
    document.getElementById('targeting-title').textContent = `🎯 ${title} — 請在 3D 場上點選目標角色`;
    document.getElementById('targeting-desc').textContent = desc || '點擊發光角色或頭頂紅色名牌';
    if (cancelBtn) cancelBtn.classList.remove('hidden');
    GameState.players.forEach(p => {
      const isTarget = GameState.validTargetIds.includes(p.id);
      p.rig.targetHalo.visible = isTarget;
      p.nameplateEl.classList.toggle('targetable', isTarget);
    });
  } else {
    document.getElementById('targeting-title').textContent = `🎯 【${actorName}】正在 3D 場上選擇目標…`;
    document.getElementById('targeting-desc').textContent = `${title}：請等待對方選定目標`;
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
  if (NetworkAdapter.isClient()) {
    finishTargeting(null);
    return;
  }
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
  GameState.players.forEach(p => { if (GameState.validTargetIds.includes(p.id)) targetMeshes.push(p.rig.body, p.rig.head); });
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
    if (sp.position.y > 5.5) sp.position.y = 0.5;
    sp.position.x += Math.sin(t * 2 + sp.userData.phase) * 0.004;
  });
  animatedProps.forEach(a => {
    a.mesh.position.y = a.baseY + Math.sin(t * 3) * 0.12;
    if (a.spin) a.mesh.rotation.y = t * 1.4;
  });
  if (plazaRingMesh) plazaRingMesh.rotation.z = -t * 0.6;
  chestMeshes.forEach((cm, idx) => {
    if (cm && cm.visible) {
      cm.rotation.y = t * 1.6 + idx * 1.2;
      cm.position.y = 0.42 + Math.sin(t * 3.5 + idx) * 0.16;
    }
  });
  if (dieMesh && GameState.phase !== 'ROLLING') {
    dieMesh.position.y = 1.35 + Math.sin(t * 2.5) * 0.12;
    dieMesh.rotation.y += dt * 0.45;
  }

  const activeP = GameState.players[GameState.activeIdx];
  if (activeP && activeRingMesh) {
    activeRingMesh.visible = GameState.phase !== 'SETUP';
    activeRingMesh.position.x = activeP.rig.root.position.x;
    activeRingMesh.position.z = activeP.rig.root.position.z;
    activeRingMesh.rotation.z = t * 2.2;
  }

  GameState.players.forEach(p => {
    p.visualObesity += (p.obesity - p.visualObesity) * Math.min(1, dt * 6);
    const fatRatio = Math.max(0, Math.min(1, (p.visualObesity - SharedGameConfig.WIN_OBESITY) / 70));
    const xzScale = 0.58 + fatRatio * 0.88;
    const breath = 1 + Math.sin(t * 3.2 + p.id) * 0.03;
    p.rig.body.scale.set(xzScale * breath, 0.92 + (1 - fatRatio) * 0.2, xzScale * breath);
    p.rig.head.scale.set(0.88 + fatRatio * 0.26, 0.92 + fatRatio * 0.14, 0.88 + fatRatio * 0.26);

    const dizzy = p.weakTurns > 0 || p.weakActiveThisTurn || p.blurredTurns > 0;
    p.rig.dizzyGroup.visible = dizzy;
    if (dizzy) p.rig.dizzyGroup.rotation.y = t * 4.5;
    if (p.rig.targetHalo.visible) {
      const s = 1 + Math.sin(t * 8) * 0.15;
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
    if (p.rig.mirrorRing) {
      p.rig.mirrorRing.visible = Boolean(p.mirrorShield);
      if (p.mirrorShield) {
        p.rig.mirrorRing.rotation.z = t * 3.2;
        p.rig.mirrorRing.position.y = 0.92 + Math.sin(t * 4) * 0.12;
      }
    }

    const worldPos = p.rig.root.position.clone().add(new THREE.Vector3(0, 2.25, 0));
    worldPos.project(camera);
    if (worldPos.z < 1) {
      p.nameplateEl.style.left = ((worldPos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
      p.nameplateEl.style.top  = ((-worldPos.y * 0.5 + 0.5) * window.innerHeight) + 'px';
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
