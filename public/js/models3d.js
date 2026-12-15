/* =====================================================================================
   [MODULE 4A] Models3D (v3.0 精品微縮公園 3D 程序化建模工坊)
   - 純 Three.js r128 相容、零外部貼圖依賴、60fps 流暢渲染
   - 包含：
     1. 漸層日／夜天空穹頂（夜晚含星光與發光彎月）
     2. 健康公園雙層實木微縮沙盤、中央噴水池、雙種樹形、長椅、花圃、路燈、飛鳥
     3. 24 格「每格專屬」多部件精緻地標（珍奶珍珠杯、拉麵碗、炭火燒肉、酪梨、轉動飛輪、立體瘦瘦針…）
     4. Q 版可動關節角色骨架（雙腿球鞋、揮手雙臂、大眼高光腮紅、動態胖瘦肚肚、4 種天賦專屬 3D 頭飾）
     5. 精緻立體骰子與鑲寶石黃金寶箱
   ===================================================================================== */
const Models3D = (() => {
  const matCache = new Map();
  function stdMat(color, roughness = 0.55, metalness = 0.05, extra = {}) {
    const key = `${color}_${roughness}_${metalness}_${JSON.stringify(extra)}`;
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    matCache.set(key, m);
    return m;
  }

  function addShadow(mesh, cast = true, receive = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  /* ==================== 1. DAY / NIGHT GRADIENT SKY TEXTURES ==================== */
  function createSkyTexture(isDark) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    if (isDark) {
      g.addColorStop(0.0, '#020617');
      g.addColorStop(0.45, '#0f172a');
      g.addColorStop(0.75, '#1e1b4b');
      g.addColorStop(1.0, '#1e293b');
    } else {
      g.addColorStop(0.0, '#0284c7');
      g.addColorStop(0.38, '#38bdf8');
      g.addColorStop(0.70, '#7dd3fc');
      g.addColorStop(1.0, '#fef08a');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    if (isDark) {
      for (let i = 0; i < 160; i++) {
        const sx = Math.random() * 512;
        const sy = Math.random() * 310;
        const sr = 0.7 + Math.random() * 1.6;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      // Glowing crescent moon
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(380, 120, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b1229';
      ctx.beginPath(); ctx.arc(390, 114, 19, 0, Math.PI * 2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
        return tex;
  }

  /* ==================== 2. DIORAMA PARK ENVIRONMENT ==================== */
  function buildStylizedTree(variant = 0) {
    const g = new THREE.Group();
    const trunk = addShadow(new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 1.05, 8),
      stdMat(0x7c4a26, 0.88)
    ));
    trunk.position.y = 0.52;
    g.add(trunk);

    if (variant === 0) {
      // Layered puff tree
      const greens = [0x15803d, 0x16a34a, 0x22c55e];
      [[0, 1.35, 0, 0.78, greens[0]], [-0.36, 1.18, 0.22, 0.52, greens[1]], [0.38, 1.22, -0.18, 0.54, greens[1]], [0.05, 1.78, 0.05, 0.56, greens[2]]].forEach(([x, y, z, r, col]) => {
        const puff = addShadow(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), stdMat(col, 0.8)));
        puff.position.set(x, y, z);
        g.add(puff);
      });
    } else if (variant === 1) {
      // Stylized cypress pine
      [[1.1, 0.78, 0.95, 0x166534], [1.62, 0.62, 0.85, 0x15803d], [2.08, 0.42, 0.7, 0x22c55e]].forEach(([y, r, h, col]) => {
        const cone = addShadow(new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), stdMat(col, 0.82)));
        cone.position.y = y;
        g.add(cone);
      });
    } else {
      // Blossom sakura accent tree
      [[0, 1.38, 0, 0.75, 0xf472b6], [-0.35, 1.22, 0.24, 0.5, 0xf9a8d4], [0.35, 1.26, -0.2, 0.52, 0xec4899], [0, 1.78, 0, 0.5, 0xfbcfe8]].forEach(([x, y, z, r, col]) => {
        const puff = addShadow(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), stdMat(col, 0.75)));
        puff.position.set(x, y, z);
        g.add(puff);
      });
    }
    return g;
  }

  function buildParkBench() {
    const g = new THREE.Group();
    const wood = stdMat(0xb45309, 0.75);
    const iron = stdMat(0x334155, 0.5, 0.4);
    const seat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.42), wood));
    seat.position.y = 0.34;
    const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.07), wood));
    back.position.set(0, 0.56, -0.18); back.rotation.x = -0.15;
    [-0.46, 0.46].forEach(x => {
      const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.38), iron));
      leg.position.set(x, 0.17, 0);
      g.add(leg);
    });
    g.add(seat, back);
    return g;
  }

  function buildFlowerPatch() {
    const g = new THREE.Group();
    const bush = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), stdMat(0x22c55e, 0.85)));
    bush.scale.set(1.25, 0.58, 1.1); bush.position.y = 0.15;
    g.add(bush);
    const colors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xf472b6, 0xfb923c];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 7), stdMat(colors[i % colors.length], 0.5));
      fl.position.set(Math.cos(a) * 0.26, 0.32 + (i % 2) * 0.05, Math.sin(a) * 0.22);
      g.add(fl);
    }
    return g;
  }

  function buildWellnessFountain() {
    const g = new THREE.Group();
    const droplets = [];
    const stone = stdMat(0xe2e8f0, 0.72);
    const trim  = stdMat(0x10b981, 0.55);

    const outerRim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.45, 0.34, 16), stone));
    outerRim.position.y = 0.18;
    const innerWater = new THREE.Mesh(
      new THREE.CylinderGeometry(1.98, 1.98, 0.24, 24),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.12, metalness: 0.22, transparent: true, opacity: 0.88 })
    );
    innerWater.position.y = 0.26;
    const pedestal = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.55, 16), stone));
    pedestal.position.y = 0.38;
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.06, 8, 28), trim);
    pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.66;

    g.add(outerRim, innerWater, pedestal, pedRing);

    const dropGeo = new THREE.SphereGeometry(0.065, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.82 });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      const ang = (i / 12) * Math.PI * 2;
      m.userData = { ang, phase: (i % 3) * 0.33 };
      g.add(m);
      droplets.push(m);
    }
    return { group: g, droplets };
  }

  function buildOrigamiBird(color = 0xffffff) {
    const g = new THREE.Group();
    const mat = stdMat(color, 0.5);
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), mat);
    body.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.22), mat);
    wingL.position.set(-0.22, 0.02, 0);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.22), mat);
    wingR.position.set(0.22, 0.02, 0);
    g.add(body, wingL, wingR);
    return { group: g, wingL, wingR };
  }

  function buildDioramaEnvironment(scene) {
    const dayTex = createSkyTexture(false);
    const nightTex = createSkyTexture(true);
    const skyDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(98, 28, 20),
      new THREE.MeshBasicMaterial({ map: dayTex, side: THREE.BackSide })
    );
    skyDomeMesh.userData = { dayTex, nightTex };
    scene.add(skyDomeMesh);

    // Layered Fluffy Clouds
    const cloudGroups = [];
    const cloudMat = stdMat(0xffffff, 0.92, 0.0);
    for (let i = 0; i < 9; i++) {
      const cg = new THREE.Group();
      const s = 1.35 + Math.random() * 1.1;
      [[0,0,0,1.2],[1.15,-0.12,0.18,0.92],[-1.05,-0.12,-0.1,0.88],[0.38,0.48,0,0.82],[-0.45,0.38,0.12,0.72]].forEach(([x,y,z,r]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 10), cloudMat);
        m.position.set(x * s, y * s, z * s); cg.add(m);
      });
      const ang = (i / 9) * Math.PI * 2;
      const rad = 28 + Math.random() * 16;
      cg.position.set(Math.cos(ang) * rad, 13.5 + Math.random() * 6, Math.sin(ang) * rad);
      cg.userData = { ang, rad, speed: 0.014 + Math.random() * 0.01 };
      scene.add(cg);
      cloudGroups.push(cg);
    }

    // Two-tier warm oak wooden board plinth
    const woodBottom = addShadow(new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.85, 22.4), stdMat(0x78350f, 0.82)), false, true);
    woodBottom.position.y = -1.05;
    const woodTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.55, 21.6), stdMat(0xa16207, 0.72)), false, true);
    woodTop.position.y = -0.45;
    scene.add(woodBottom, woodTop);

    // Vibrant 2-Tone Checkered Lush Meadow Turf (Mario Party / Animal Crossing vibe!)
    const gCan = document.createElement('canvas'); gCan.width = 512; gCan.height = 512;
    const gCtx = gCan.getContext('2d');
    const step = 64;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        gCtx.fillStyle = (r + c) % 2 === 0 ? '#22c55e' : '#34d399';
        gCtx.fillRect(c * step, r * step, step, step);
      }
    }
    const grassTex = new THREE.CanvasTexture(gCan);
    grassTex.wrapS = THREE.RepeatWrapping; grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(3, 2.5);
    const grassSide = stdMat(0x16a34a, 0.8);
    const grassTop  = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.78 });
    const grass = addShadow(new THREE.Mesh(
      new THREE.BoxGeometry(26.8, 0.36, 20.8),
      [grassSide, grassSide, grassTop, grassSide, grassSide, grassSide]
    ), false, true);
    grass.position.y = -0.09;
    scene.add(grass);

    // Joyful 3D Rainbow Arch spanning the sunny background!
    const rainbowGroup = new THREE.Group();
    const rbColors = [0xf43f5e, 0xf97316, 0xfacc15, 0x22c55e, 0x0ea5e9, 0xa855f7];
    rbColors.forEach((col, i) => {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(19.5 - i * 0.52, 0.25, 8, 48, Math.PI),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82 })
      );
      rainbowGroup.add(arc);
    });
    rainbowGroup.position.set(0, -1.5, -24);
    rainbowGroup.rotation.y = 0.08;
    scene.add(rainbowGroup);

    // Warm Glowing Sun Orb in the sky
    const sunOrb = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    sunOrb.position.set(20, 22, -26);
    scene.add(sunOrb);

    // Cheerful Colorful Party Pennant Bunting around the inner plaza
    const buntingColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0xa855f7, 0x22c55e, 0xfb923c];
    const flagGeo = new THREE.ConeGeometry(0.18, 0.32, 3);
    const buntingPairs = [
      [[-4.4, 0], [0, -4.3]], [[0, -4.3], [4.4, 0]],
      [[4.4, 0], [0, 4.3]],   [[0, 4.3], [-4.4, 0]]
    ];
    buntingPairs.forEach(([a, b], pairIdx) => {
      const count = 7;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const fx = a[0] + (b[0] - a[0]) * t;
        const fz = a[1] + (b[1] - a[1]) * t;
        const sag = Math.sin(t * Math.PI) * 0.38;
        const flag = new THREE.Mesh(flagGeo, stdMat(buntingColors[(i + pairIdx * 2) % buntingColors.length], 0.4));
        flag.rotation.x = Math.PI;
        flag.position.set(fx, 2.28 - sag, fz);
        scene.add(flag);
      }
    });

    // Crisp 1024x1024 Central Wellness Park Plaza
    const plazaCanvas = document.createElement('canvas');
    plazaCanvas.width = 1024; plazaCanvas.height = 1024;
    const pctx = plazaCanvas.getContext('2d');
    const bgGrad = pctx.createRadialGradient(512, 512, 80, 512, 512, 560);
    bgGrad.addColorStop(0, '#fef9c3');
    bgGrad.addColorStop(0.55, '#d9f99d');
    bgGrad.addColorStop(1, '#86efac');
    pctx.fillStyle = bgGrad;
    pctx.fillRect(0, 0, 1024, 1024);

    // Subtle stone tiles pattern
    pctx.strokeStyle = 'rgba(16, 185, 129, 0.14)';
    pctx.lineWidth = 3;
    for (let g = 64; g < 1024; g += 64) {
      pctx.beginPath(); pctx.moveTo(g, 0); pctx.lineTo(g, 1024); pctx.stroke();
      pctx.beginPath(); pctx.moveTo(0, g); pctx.lineTo(1024, g); pctx.stroke();
    }

    // Jogging oval track
    pctx.strokeStyle = '#f97316'; pctx.lineWidth = 54;
    pctx.beginPath(); pctx.arc(512, 512, 395, 0, Math.PI * 2); pctx.stroke();
    pctx.strokeStyle = '#fed7aa'; pctx.lineWidth = 4;
    pctx.beginPath(); pctx.arc(512, 512, 422, 0, Math.PI * 2); pctx.stroke();
    pctx.beginPath(); pctx.arc(512, 512, 368, 0, Math.PI * 2); pctx.stroke();
    pctx.strokeStyle = '#ffffff'; pctx.lineWidth = 6; pctx.setLineDash([24, 18]);
    pctx.beginPath(); pctx.arc(512, 512, 395, 0, Math.PI * 2); pctx.stroke();
    pctx.setLineDash([]);

    // Typography emblem
    pctx.fillStyle = '#0f172a'; pctx.font = '900 66px "Noto Sans TC", sans-serif'; pctx.textAlign = 'center';
    pctx.fillText('瘦身大作戰', 512, 240);
    pctx.fillStyle = '#059669'; pctx.font = '900 44px "Noto Sans TC", sans-serif';
    pctx.fillText('健康複利 × 瘦瘦針博弈', 512, 302);
    pctx.fillStyle = '#0f766e'; pctx.font = '900 46px "Noto Sans TC", sans-serif';
    pctx.fillText('80% ➜ 10% 達標獲勝', 512, 795);

    const plazaTex = new THREE.CanvasTexture(plazaCanvas);
        const plaza = addShadow(new THREE.Mesh(
      new THREE.PlaneGeometry(15.6, 11.0),
      new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.82 })
    ), false, true);
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.1;
    scene.add(plaza);

    // Central Wellness Fountain
    const fountain = buildWellnessFountain();
    scene.add(fountain.group);

    // Plaza Rotating Accent Ring
    const plazaRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 2.75, 48),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    plazaRingMesh.rotation.x = -Math.PI / 2; plazaRingMesh.position.y = 0.12;
    scene.add(plazaRingMesh);

    // Trees with variety (puff, pine, sakura)
    const treeSpecs = [
      [-6.2, -3.7, 0], [6.2, -3.7, 2], [-6.2, 3.7, 2], [6.2, 3.7, 0],
      [-12.2, -9.2, 1], [12.2, -9.2, 0], [-12.2, 9.2, 0], [12.2, 9.2, 1],
      [-12.6, 0, 1], [12.6, 0, 1]
    ];
    treeSpecs.forEach(([x, z, v]) => {
      const t = buildStylizedTree(v);
      t.position.set(x, 0.08, z);
      t.rotation.y = Math.random() * Math.PI * 2;
      scene.add(t);
    });

    // Park Benches & Flower Beds
    [[-4.9, -2.5, 0.5], [4.9, 2.5, -2.6], [-4.9, 2.5, 2.6], [4.9, -2.5, -0.5]].forEach(([x, z, ry]) => {
      const b = buildParkBench();
      b.position.set(x, 0.1, z); b.rotation.y = ry;
      scene.add(b);
    });
    [[-6.8, 0], [6.8, 0], [-3.6, -4.4], [3.6, -4.4], [-3.6, 4.4], [3.6, 4.4]].forEach(([x, z]) => {
      const fp = buildFlowerPatch();
      fp.position.set(x, 0.08, z);
      scene.add(fp);
    });

    // Vintage Park Streetlamps
    const lampBulbs = [];
    [[-4.4, 0], [4.4, 0], [0, -4.3], [0, 4.3]].forEach(([x, z]) => {
      const lamp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.25, 8), stdMat(0x1e293b, 0.6, 0.3));
      base.position.y = 0.12;
      const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.25, 8), stdMat(0x334155, 0.5, 0.4)));
      pole.position.y = 1.22;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.2, 8), stdMat(0x1e293b, 0.6));
      cap.position.y = 2.52;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.75, roughness: 0.2 })
      );
      bulb.position.y = 2.34;
      lamp.add(base, pole, bulb, cap);
      lamp.position.set(x, 0.08, z);
      scene.add(lamp);
      lampBulbs.push(bulb);
    });

    // Ambient Floating Sparkles
    const ambientSparkles = [];
    const spGeo = new THREE.SphereGeometry(0.065, 6, 6);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfde047 : 0x6ee7b7, transparent: true, opacity: 0.72 }));
      m.position.set((Math.random() - 0.5) * 23, 0.6 + Math.random() * 4.8, (Math.random() - 0.5) * 17);
      m.userData = { speed: 0.32 + Math.random() * 0.4, phase: Math.random() * 6.28 };
      scene.add(m);
      ambientSparkles.push(m);
    }

    // Peaceful Origami Birds Circling High Above
    const birds = [];
    [[8.5, 6.2, 0.35, 0], [11.2, 7.6, -0.28, Math.PI]].forEach(([rad, y, spd, phase]) => {
      const b = buildOrigamiBird(0xffffff);
      b.rad = rad; b.y = y; b.spd = spd; b.phase = phase;
      scene.add(b.group);
      birds.push(b);
    });

    return { skyDomeMesh, cloudGroups, plazaRingMesh, lampBulbs, ambientSparkles, fountain, birds, rainbowGroup, sunOrb };
  }

  /* ==================== 3. 24 UNIQUE MINIATURE TILE LANDMARKS ==================== */
  function createMysteryBoxTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, '#fbbf24'); g.addColorStop(1, '#d97706');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, 118, 118);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 84px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 64, 68);
    const tex = new THREE.CanvasTexture(c);
        return tex;
  }
  let mysteryTex = null;

  function buildTileLandmark(tile, animatedProps) {
    const g = new THREE.Group();

    if (tile.type === 'start') {
      // #0: 2-story Health Checkup Center + Red Cross + Arch
      const b1 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.72), stdMat(0xf8fafc, 0.5)));
      b1.position.y = 0.36;
      const roof = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 0.8), stdMat(0x10b981, 0.45)));
      roof.position.y = 0.78;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.04), stdMat(0x38bdf8, 0.2, 0.3));
      door.position.set(0, 0.18, 0.36);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.06), stdMat(0xef4444, 0.4));
      crossV.position.set(0, 1.02, 0.1);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.06), stdMat(0xef4444, 0.4));
      crossH.position.set(0, 1.02, 0.1);
      g.add(b1, roof, door, crossV, crossH);
    } else if (tile.type === 'clinic') {
      // Modern Boutique Clinic + Floating Rotating Detailed GLP-1 Syringe Pen
      const accentMap = { c1: 0xa855f7, c2: 0xc084fc, c3: 0x8b5cf6, c4: 0x9333ea };
      const acc = accentMap[tile.variant] || 0xa855f7;
      const b = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.65, 0.68), stdMat(0xf8fafc, 0.45)));
      b.position.y = 0.33;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.7), stdMat(0xbae6fd, 0.15, 0.35));
      glass.position.y = 0.32;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.74), stdMat(acc, 0.4));
      trim.position.y = 0.68;

      const pen = new THREE.Group();
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.56, 12),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.78, roughness: 0.15 })
      );
      const serum = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.34, 10), stdMat(acc, 0.2, 0.1, { emissive: acc, emissiveIntensity: 0.45 }));
      serum.position.y = -0.04;
      const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), stdMat(0xffffff, 0.4));
      plunger.position.y = 0.36;
      const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), stdMat(acc, 0.4));
      topDisc.position.y = 0.48;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 8), stdMat(0xcbd5e1, 0.25, 0.8));
      tip.rotation.x = Math.PI; tip.position.y = -0.38;
      pen.add(barrel, serum, plunger, topDisc, tip);
      pen.position.y = 1.28; pen.rotation.z = 0.35;
      g.add(b, glass, trim, pen);
      animatedProps.push({ mesh: pen, baseY: 1.28, spin: true });
    } else if (tile.type === 'sport') {
      if (tile.variant === 'gym') {
        // Squat Rack + Barbell + Blue Plates
        const steel = stdMat(0x334155, 0.45, 0.6);
        [-0.38, 0.38].forEach(x => {
          const post = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), steel));
          post.position.set(x, 0.42, -0.1);
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.48), steel);
          foot.position.set(x, 0.03, 0);
          g.add(post, foot);
        });
        const bar = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.12, 8), stdMat(0xcbd5e1, 0.25, 0.85)));
        bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.64, -0.06);
        [-0.44, -0.37, 0.37, 0.44].forEach(x => {
          const plate = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.055, 14), stdMat(0x0284c7, 0.4)));
          plate.rotation.z = Math.PI / 2; plate.position.set(x, 0.64, -0.06);
          g.add(plate);
        });
        g.add(bar);
      } else if (tile.variant === 'spin') {
        // Stationary Spin Bike with Spinning Red Flywheel!
        const frame = stdMat(0x1e293b, 0.45, 0.5);
        const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.32), frame));
        base.position.y = 0.05;
        const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.58, 8), frame);
        post1.position.set(-0.24, 0.35, 0); post1.rotation.z = 0.22;
        const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.64, 8), frame);
        post2.position.set(0.26, 0.38, 0); post2.rotation.z = -0.22;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.14), stdMat(0x0f172a, 0.6));
        seat.position.set(-0.32, 0.64, 0);
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), stdMat(0x0ea5e9, 0.4));
        handle.rotation.x = Math.PI / 2; handle.position.set(0.32, 0.68, 0);
        const wheel = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16), stdMat(0xef4444, 0.35, 0.3)));
        wheel.rotation.x = Math.PI / 2; wheel.position.set(0.22, 0.32, 0);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.1), stdMat(0xffffff, 0.4));
        wheel.add(spoke);
        g.add(base, post1, post2, seat, handle, wheel);
        animatedProps.push({ mesh: wheel, baseY: 0.32, spinZ: true });
      } else if (tile.variant === 'swim') {
        // Swimming Pool + Diving Board + Lifebuoy
        const rim = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.82), stdMat(0xf1f5f9, 0.6)));
        rim.position.y = 0.11;
        const water = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.66), stdMat(0x38bdf8, 0.15, 0.2));
        water.position.y = 0.16;
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.18), stdMat(0x0284c7, 0.4));
        board.position.set(-0.34, 0.34, 0);
        const buoy = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.065, 10, 18), stdMat(0xf43f5e, 0.45)));
        buoy.rotation.x = Math.PI / 2; buoy.position.set(0.16, 0.26, 0.06);
        g.add(rim, water, board, buoy);
        animatedProps.push({ mesh: buoy, baseY: 0.26, bobAmp: 0.03 });
      } else {
        // Riverfront Running Track + Water Bottle
        const track = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.7), stdMat(0xf97316, 0.75)));
        track.position.y = 0.06;
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.06), stdMat(0xffffff, 0.6));
        line.position.y = 0.065;
        const bottle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.46, 12), stdMat(0x0ea5e9, 0.25, 0.1)));
        bottle.position.set(0.22, 0.34, -0.12);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), stdMat(0x0f172a, 0.4));
        cap.position.set(0.22, 0.6, -0.12);
        const post = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 8), stdMat(0x64748b, 0.5)));
        post.position.set(-0.28, 0.36, -0.14);
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.05), stdMat(0x10b981, 0.45));
        sign.position.set(-0.28, 0.62, -0.14);
        g.add(track, line, bottle, cap, post, sign);
      }
    } else if (tile.type === 'food') {
      if (tile.variant === 'boba') {
        // Translucent Milk Tea Cup + Tapioca Pearls + Ice + Straw
        const cup = addShadow(new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.2, 0.66, 16),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.22, transparent: true, opacity: 0.9 })
        ));
        cup.position.y = 0.34;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 7), stdMat(0x271c19, 0.25));
          pearl.position.set(Math.cos(a) * 0.11, 0.09 + (i % 2) * 0.05, Math.sin(a) * 0.11);
          g.add(pearl);
        }
        const lid = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), stdMat(0xffffff, 0.2, 0, { transparent: true, opacity: 0.65 }));
        lid.position.y = 0.66;
        const straw = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.52, 8), stdMat(0xe11d48, 0.4)));
        straw.position.set(0.06, 0.86, 0); straw.rotation.z = -0.22;
        g.add(cup, lid, straw);
      } else if (tile.variant === 'fry') {
        // Night-Market Fried Chicken Cart + Striped Awning + Warm Lantern
        const cart = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 0.56), stdMat(0xb91c1c, 0.6)));
        cart.position.y = 0.25;
        const awning = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.66), stdMat(0xf59e0b, 0.55)));
        awning.position.y = 0.92; awning.rotation.x = 0.14;
        [-0.4, 0.4].forEach(x => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 6), stdMat(0xfef3c7, 0.6));
          pole.position.set(x, 0.68, 0.2);
          g.add(pole);
        });
        const bucket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.22, 10), stdMat(0xfef08a, 0.6)));
        bucket.position.set(-0.12, 0.58, 0);
        const nugget = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15), stdMat(0xd97706, 0.75));
        nugget.position.set(-0.12, 0.72, 0);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), stdMat(0xfef08a, 0.3, 0, { emissive: 0xf97316, emissiveIntensity: 0.85 }));
        lantern.position.set(0.38, 0.74, 0.28);
        g.add(cart, awning, bucket, nugget, lantern);
      } else if (tile.variant === 'bbq') {
        // Yakiniku Charcoal Grill + Glowing Embers + Steak
        const grill = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.34, 14), stdMat(0x1e293b, 0.5, 0.4)));
        grill.position.y = 0.18;
        const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), stdMat(0xef4444, 0.4, 0, { emissive: 0xf97316, emissiveIntensity: 1.1 }));
        ember.position.y = 0.35;
        const steak = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.24), stdMat(0x9a3412, 0.55)));
        steak.position.set(-0.08, 0.42, 0.04); steak.rotation.y = 0.35;
        const meat2 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.18), stdMat(0xb91c1c, 0.5)));
        meat2.position.set(0.18, 0.41, -0.08);
        g.add(grill, ember, steak, meat2);
      } else {
        // Late-Night Tonkotsu Ramen Bowl + Egg + Chashu + Chopsticks + Steam
        const bowl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.24, 0.34, 16), stdMat(0x18181b, 0.35)));
        bowl.position.y = 0.18;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.035, 8, 20), stdMat(0xe11d48, 0.4));
        rim.rotation.x = Math.PI / 2; rim.position.y = 0.35;
        const broth = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), stdMat(0xfef3c7, 0.25));
        broth.rotation.x = -Math.PI / 2; broth.position.y = 0.33;
        const eggW = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), stdMat(0xffffff, 0.4));
        eggW.scale.set(1.1, 0.45, 0.9); eggW.position.set(-0.14, 0.35, 0.08);
        const eggY = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), stdMat(0xf59e0b, 0.35));
        eggY.position.set(-0.14, 0.38, 0.08);
        const nori = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.025), stdMat(0x14532d, 0.8));
        nori.position.set(0.18, 0.44, -0.16); nori.rotation.y = -0.4;
        const chop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.72, 6), stdMat(0xd97706, 0.6));
        chop.rotation.z = 1.35; chop.position.set(0.08, 0.42, 0.18);
        const steam = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
        steam.position.set(0, 0.65, 0);
        g.add(bowl, rim, broth, eggW, eggY, nori, chop, steam);
        animatedProps.push({ mesh: steam, baseY: 0.68, bobAmp: 0.14 });
      }
    } else if (tile.type === 'veggie') {
      if (tile.variant === 'bento') {
        // Wooden Bento Box with Rice, Chicken, Broccoli & Boiled Egg
        const box = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.66), stdMat(0xd97706, 0.7)));
        box.position.y = 0.11;
        const rice = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.52), stdMat(0xf8fafc, 0.7));
        rice.position.set(-0.2, 0.22, 0);
        const chicken = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.22), stdMat(0xf59e0b, 0.6));
        chicken.position.set(0.18, 0.22, -0.14);
        const broc = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14), stdMat(0x16a34a, 0.8));
        broc.position.set(0.14, 0.26, 0.14);
        const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), stdMat(0xfacc15, 0.4));
        yolk.position.set(-0.2, 0.29, 0.02);
        g.add(box, rice, chicken, broc, yolk);
      } else if (tile.variant === 'salad') {
        // Ceramic Salad Bowl + Layered Lettuce + Cherry Tomatoes
        const bowl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.24, 0.28, 16), stdMat(0xfef9c3, 0.45)));
        bowl.position.y = 0.15;
        [[0,0.33,0,0.22,0x22c55e],[-0.16,0.32,0.1,0.16,0x4ade80],[0.16,0.34,-0.08,0.17,0x16a34a]].forEach(([x,y,z,r,c]) => {
          const lf = addShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(r), stdMat(c, 0.75)));
          lf.position.set(x, y, z); g.add(lf);
        });
        [[-0.1, 0.46, -0.06], [0.14, 0.44, 0.12]].forEach(([x, y, z]) => {
          const tom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), stdMat(0xef4444, 0.3));
          tom.position.set(x, y, z); g.add(tom);
        });
        g.add(bowl);
      } else if (tile.variant === 'mom') {
        // Mom's Home-Cooked Broccoli Bowl + Carrot Coins
        const bowl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.3, 14), stdMat(0x38bdf8, 0.4)));
        bowl.position.y = 0.15;
        [[-0.14,0.34,0.06],[0.14,0.36,-0.06],[0,0.4,0.12]].forEach(([x,y,z]) => {
          const fl = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.15, 9, 8), stdMat(0x15803d, 0.8)));
          fl.position.set(x, y, z); g.add(fl);
        });
        const carrot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), stdMat(0xf97316, 0.5));
        carrot.position.set(0.02, 0.46, -0.04); carrot.rotation.x = 0.4;
        g.add(bowl, carrot);
      } else {
        // Sculpted Half Avocado + Olive Oil Bottle
        const skin = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), stdMat(0x14532d, 0.7)));
        skin.scale.set(0.92, 0.52, 1.25); skin.position.set(-0.1, 0.18, 0);
        const flesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), stdMat(0xbef264, 0.6));
        flesh.scale.set(0.88, 0.3, 1.18); flesh.position.set(-0.1, 0.24, 0);
        const pit = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), stdMat(0x78350f, 0.3)));
        pit.position.set(-0.1, 0.32, 0.08);
        const oil = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 10), stdMat(0xeab308, 0.2, 0.1)));
        oil.position.set(0.34, 0.22, -0.14);
        g.add(skin, flesh, pit, oil);
      }
    } else if (tile.type === 'fate') {
      if (tile.variant === 'phone') {
        // Upright Miniature Smartphone + Floating Pink Heart
        const phone = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.08), stdMat(0x0f172a, 0.3, 0.5)));
        phone.position.y = 0.52;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.64, 0.09), stdMat(0x38bdf8, 0.2, 0, { emissive: 0x0284c7, emissiveIntensity: 0.45 }));
        screen.position.y = 0.52;
        const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), stdMat(0xf43f5e, 0.3, 0, { emissive: 0xe11d48, emissiveIntensity: 0.5 }));
        heart.position.y = 1.14;
        g.add(phone, screen, heart);
        animatedProps.push({ mesh: heart, baseY: 1.14, spin: true });
      } else {
        // Golden Floating Question Cube
        if (!mysteryTex) mysteryTex = createMysteryBoxTexture();
        const q = addShadow(new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.54, 0.54),
          new THREE.MeshStandardMaterial({ map: mysteryTex, roughness: 0.3, metalness: 0.25 })
        ));
        q.position.y = 0.82;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 20), new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
        g.add(q, ring);
        animatedProps.push({ mesh: q, baseY: 0.82, spin: true });
      }
    } else if (tile.type === 'daily') {
      if (tile.variant === 'store') {
        // Convenience Store with Iconic 3-Color Stripe Sign
        const b = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.64), stdMat(0xf8fafc, 0.55)));
        b.position.y = 0.31;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.32, 0.66), stdMat(0xfef08a, 0.2, 0, { emissive: 0xfde047, emissiveIntensity: 0.35 }));
        win.position.y = 0.24;
        const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.7), stdMat(0x22c55e, 0.5)); s1.position.y = 0.66;
        const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.7), stdMat(0xf97316, 0.5)); s2.position.y = 0.59;
        const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.7), stdMat(0xef4444, 0.5)); s3.position.y = 0.52;
        g.add(b, win, s1, s2, s3);
      } else if (tile.variant === 'park') {
        const tree = buildStylizedTree(0);
        tree.scale.setScalar(0.42);
        const fp = buildFlowerPatch();
        fp.scale.setScalar(0.65); fp.position.set(0.32, 0, 0.2);
        g.add(tree, fp);
      } else if (tile.variant === 'clean') {
        const bucket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12), stdMat(0x38bdf8, 0.35)));
        bucket.position.set(-0.12, 0.18, 0);
        const stick = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 6), stdMat(0xd97706, 0.7)));
        stick.position.set(0.22, 0.42, 0); stick.rotation.z = -0.25;
        const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.24, 8), stdMat(0xfde047, 0.8));
        bristle.position.set(0.12, 0.12, 0);
        const bub = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75, roughness: 0.1 }));
        bub.position.set(-0.12, 0.56, 0.06);
        g.add(bucket, stick, bristle, bub);
        animatedProps.push({ mesh: bub, baseY: 0.56, bobAmp: 0.12 });
      } else {
        // Early Sleep Bed + Pillow + Floating Crescent
        const bed = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.56), stdMat(0xb45309, 0.75)));
        bed.position.y = 0.12;
        const duvet = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.52), stdMat(0x38bdf8, 0.7));
        duvet.position.set(0.1, 0.26, 0);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.38), stdMat(0xffffff, 0.7));
        pillow.position.set(-0.28, 0.27, 0);
        const moon = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 16, Math.PI * 1.35), stdMat(0xfacc15, 0.3, 0.2, { emissive: 0xf59e0b, emissiveIntensity: 0.5 }));
        moon.position.y = 0.78;
        g.add(bed, duvet, pillow, moon);
        animatedProps.push({ mesh: moon, baseY: 0.78, spin: true });
      }
    }

    return g;
  }

  /* ==================== 4. ARTICULATED STYLIZED CHARACTER RIG (6 SELECTABLE 3D MODELS!) ==================== */
  function createStylizedCharacterRig(colorHex, playerId, talent = 'coach', modelId = 'human') {
    const root = new THREE.Group();
    const isRobot = modelId === 'robot';
    const matTeam  = new THREE.MeshStandardMaterial({ color: colorHex, roughness: isRobot ? 0.28 : 0.42, metalness: isRobot ? 0.35 : 0.06 });
    const matSkin  = new THREE.MeshStandardMaterial({ color: 0xfde2c4, roughness: 0.65 });
    const matCream = stdMat(0xfef3c7, 0.7);
    const matPink  = stdMat(0xf472b6, 0.55);
    const matWhite = stdMat(0xffffff, 0.42);
    const matDark  = stdMat(0x1e293b, 0.52);
    const matCyan  = stdMat(0x22d3ee, 0.15, 0.2, { emissive: 0x06b6d4, emissiveIntensity: 0.85 });

    const markHit = (m) => { m.userData = { playerId }; return m; };

    // Left & Right Legs + Feet/Sneakers
    const buildLeg = (side) => {
      const piv = new THREE.Group();
      piv.position.set(side * 0.18, 0.36, 0);
      const legMat = isRobot ? stdMat(0x475569, 0.35, 0.5) : (modelId === 'human' ? matDark : matTeam);
      const leg = addShadow(markHit(new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.26, 10), legMat)));
      leg.position.y = -0.14;
      const shoe = addShadow(markHit(new THREE.Mesh(
        isRobot ? new THREE.BoxGeometry(0.2, 0.13, 0.3) : new THREE.BoxGeometry(0.18, 0.12, 0.28),
        isRobot ? stdMat(0x334155, 0.3, 0.5) : matTeam
      )));
      shoe.position.set(0, -0.28, 0.04);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.29), isRobot ? matCyan : matWhite);
      sole.position.set(0, -0.34, 0.04);
      piv.add(leg, shoe, sole);
      return piv;
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Dynamic Morphing Torso & Belly (Scales smoothly from plump 80% -> lean 10%!)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.76;
    let body;
    if (isRobot) {
      body = addShadow(markHit(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.66), matTeam)));
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), matCyan);
      core.rotation.x = Math.PI / 2; core.position.set(0, 0.06, 0.34);
      const coreRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 16), matWhite);
      coreRim.position.set(0, 0.06, 0.35);
      const pack = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.2), stdMat(0x334155, 0.4, 0.5)));
      pack.position.set(0, 0.06, -0.38);
      torsoGroup.add(body, core, coreRim, pack);
    } else {
      body = addShadow(markHit(new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 18), matTeam)));
      torsoGroup.add(body);
      if (modelId === 'human') {
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.038, 8, 22), matWhite);
        stripe.rotation.x = Math.PI / 2; stripe.position.y = 0.04;
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 16), matWhite);
        collar.rotation.x = Math.PI / 2; collar.position.y = 0.4;
        torsoGroup.add(stripe, collar);
      } else {
        // Cute Cream Belly Patch for Bear / Cat / Bunny / Dino!
        const belly = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 14), modelId === 'bunny' ? matWhite : matCream);
        belly.scale.set(0.88, 0.92, 0.55);
        belly.position.set(0, -0.04, 0.25);
        torsoGroup.add(belly);

        // Bespoke Tails & Back Features!
        if (modelId === 'bear') {
          const tail = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), matTeam));
          tail.position.set(0, -0.16, -0.45);
          torsoGroup.add(tail);
        } else if (modelId === 'bunny') {
          const tail = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), matWhite));
          tail.position.set(0, -0.14, -0.46);
          torsoGroup.add(tail);
        } else if (modelId === 'cat') {
          const tail1 = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.45, 8), matTeam));
          tail1.position.set(0, 0.02, -0.48); tail1.rotation.x = -0.85;
          const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), matWhite);
          tailTip.position.set(0, 0.2, -0.66);
          torsoGroup.add(tail1, tailTip);
        } else if (modelId === 'dino') {
          // Chubby Dino Tail + Colorful Dorsal Back Spikes!
          const dTail = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 8), matTeam));
          dTail.rotation.x = -Math.PI * 0.62; dTail.position.set(0, -0.14, -0.56);
          torsoGroup.add(dTail);
          [0.24, 0.02, -0.18].forEach((sy, idx) => {
            const sp = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 5), stdMat(idx % 2 ? 0xfacc15 : 0xfb923c, 0.45)));
            sp.rotation.x = -Math.PI * 0.45;
            sp.position.set(0, sy, -0.44 - idx * 0.02);
            torsoGroup.add(sp);
          });
        }
      }
    }

    // Independent Articulated Arms + Hands/Paws
    const buildArm = (side) => {
      const piv = new THREE.Group();
      piv.position.set(side * 0.44, 0.94, 0);
      const sleeve = addShadow(markHit(new THREE.Mesh(
        isRobot ? new THREE.BoxGeometry(0.15, 0.26, 0.15) : new THREE.CylinderGeometry(0.085, 0.075, 0.24, 10),
        matTeam
      )));
      sleeve.position.y = -0.12;
      const handMat = modelId === 'human' ? matSkin : (isRobot ? stdMat(0x334155, 0.3, 0.5) : matWhite);
      const hand = addShadow(markHit(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), handMat)));
      hand.position.y = -0.28;
      piv.add(sleeve, hand);
      return piv;
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Expressive Head Group (Bespoke per 3D Model!)
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.44;
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.62 });

    let head;
    if (isRobot) {
      head = addShadow(markHit(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.54, 0.56), matTeam)));
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.06), stdMat(0x0f172a, 0.15, 0.7));
      visor.position.set(0, 0.03, 0.27);
      // Glowing Cyan LED Eyes
      [-0.13, 0.13].forEach(x => {
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), matCyan);
        led.position.set(x, 0.04, 0.3);
        headGroup.add(led);
      });
      // Side Ear Pods + Antenna with Glowing Orb
      [-0.35, 0.35].forEach(x => {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10), stdMat(0x334155, 0.3, 0.6));
        pod.rotation.z = Math.PI / 2; pod.position.set(x, 0.02, 0);
        headGroup.add(pod);
      });
      const antStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.24, 8), stdMat(0x94a3b8, 0.3, 0.7));
      antStick.position.y = 0.38;
      const antOrb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), stdMat(0xfacc15, 0.2, 0.2, { emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
      antOrb.position.y = 0.52;
      headGroup.add(head, visor, antStick, antOrb);
    } else {
      const headMat = modelId === 'human' ? matSkin : matTeam;
      head = addShadow(markHit(new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), headMat)));
      headGroup.add(head);

      // Cute Eyes + Specular Catchlights
      const eyeY = modelId === 'dino' ? 0.08 : 0.04;
      const eyeZ = modelId === 'dino' ? 0.28 : 0.295;
      [-0.115, 0.115].forEach(x => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), eyeMat);
        eye.position.set(x, eyeY, eyeZ);
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), glintMat);
        glint.position.set(x + 0.018, eyeY + 0.02, eyeZ + 0.04);
        headGroup.add(eye, glint);
      });

      // Rosy Cheeks
      [-0.2, 0.2].forEach(x => {
        const b = new THREE.Mesh(new THREE.CircleGeometry(0.058, 12), blushMat);
        b.position.set(x, -0.05, 0.285); b.rotation.y = x > 0 ? 0.45 : -0.45;
        headGroup.add(b);
      });

      if (modelId === 'human') {
        [-0.32, 0.32].forEach(x => {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), matSkin);
          ear.position.set(x, 0, 0);
          headGroup.add(ear);
        });
        const smile = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12, Math.PI), eyeMat);
        smile.rotation.z = Math.PI; smile.position.set(0, -0.06, 0.315);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.048, 8, 22), matTeam);
        band.rotation.x = Math.PI / 2; band.position.y = 0.13;
        headGroup.add(smile, band);

        // Classic Human Talent Headgear!
        if (talent === 'coach') {
          const capCrown = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), matTeam));
          capCrown.position.y = 0.08;
          const visor = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.26), matTeam));
          visor.position.set(0, 0.16, 0.32); visor.rotation.x = 0.12;
          headGroup.add(capCrown, visor);
        } else if (talent === 'zen') {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.22, 6), stdMat(0x16a34a, 0.6));
          stem.position.y = 0.4;
          const lf1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stdMat(0x4ade80, 0.5));
          lf1.scale.set(1.5, 0.4, 0.8); lf1.position.set(-0.11, 0.48, 0); lf1.rotation.z = 0.35;
          const lf2 = lf1.clone(); lf2.position.x = 0.11; lf2.rotation.z = -0.35;
          headGroup.add(stem, lf1, lf2);
        } else if (talent === 'vip') {
          const gMat = stdMat(0x0f172a, 0.15, 0.8);
          const gl = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.04), gMat); gl.position.set(-0.11, 0.05, 0.34);
          const gr = gl.clone(); gr.position.x = 0.11;
          const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.04), stdMat(0xfacc15, 0.2, 0.8)); bridge.position.set(0, 0.06, 0.34);
          const crown = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.14, 6), stdMat(0xfacc15, 0.25, 0.75, { emissive: 0xd97706, emissiveIntensity: 0.2 })));
          crown.position.y = 0.38;
          headGroup.add(gl, gr, bridge, crown);
        } else if (talent === 'tycoon') {
          const brim = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 16), matDark));
          brim.position.y = 0.3;
          const hatTop = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.28, 14), matDark));
          hatTop.position.y = 0.45;
          const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 14), stdMat(0xfacc15, 0.3, 0.6));
          ribbon.position.y = 0.35;
          headGroup.add(brim, hatTop, ribbon);
        }
      } else if (modelId === 'bear') {
        // Round Bear Ears + Cream Snout + Cute Button Nose
        [-0.24, 0.24].forEach(x => {
          const ear = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), matTeam));
          ear.position.set(x, 0.28, 0);
          const inner = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), matCream);
          inner.position.set(x, 0.28, 0.065);
          headGroup.add(ear, inner);
        });
        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), matCream);
        snout.scale.set(1.15, 0.82, 0.8); snout.position.set(0, -0.05, 0.29);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), matDark);
        nose.position.set(0, -0.015, 0.395);
        headGroup.add(snout, nose);
      } else if (modelId === 'cat') {
        // Pointy Cat Ears + Pink Inner + Pink Nose + Whiskers
        [-0.2, 0.2].forEach(x => {
          const ear = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.24, 4), matTeam));
          ear.position.set(x, 0.32, 0); ear.rotation.z = x > 0 ? -0.22 : 0.22; ear.rotation.y = Math.PI / 4;
          const inner = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 4), matPink);
          inner.position.set(x, 0.31, 0.035); inner.rotation.z = x > 0 ? -0.22 : 0.22; inner.rotation.y = Math.PI / 4;
          headGroup.add(ear, inner);
        });
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), matPink);
        nose.position.set(0, -0.02, 0.34);
        [-1, 1].forEach(side => {
          [-0.03, 0.02].forEach(dy => {
            const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.014), matDark);
            w.position.set(side * 0.24, -0.04 + dy, 0.27);
            w.rotation.z = side * (dy > 0 ? 0.14 : -0.14);
            headGroup.add(w);
          });
        });
        headGroup.add(nose);
      } else if (modelId === 'bunny') {
        // Tall Bouncy Twin Rabbit Ears + Pink Inner + Cute Buck Tooth
        [-0.14, 0.14].forEach(x => {
          const ear = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.44, 10), matTeam));
          ear.position.set(x, 0.46, -0.02); ear.rotation.z = x > 0 ? -0.14 : 0.14;
          const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), matTeam);
          earTip.position.set(x * 1.22, 0.67, -0.02);
          const inner = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.03), matPink);
          inner.position.set(x * 1.04, 0.46, 0.045); inner.rotation.z = x > 0 ? -0.14 : 0.14;
          headGroup.add(ear, earTip, inner);
        });
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), matPink);
        nose.position.set(0, -0.02, 0.345);
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.025), matWhite);
        tooth.position.set(0, -0.09, 0.335);
        headGroup.add(nose, tooth);
      } else if (modelId === 'dino') {
        // Cute Protruding Dino Snout + Forehead Crest Spikes!
        const snout = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.26), matTeam));
        snout.position.set(0, -0.04, 0.28);
        [-0.08, 0.08].forEach(x => {
          const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), matDark);
          nostril.position.set(x, 0.02, 0.415);
          headGroup.add(nostril);
        });
        [0, 1].forEach(idx => {
          const crest = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 5), stdMat(0xfacc15, 0.45)));
          crest.position.set(0, 0.36 - idx * 0.06, -0.04 - idx * 0.16);
          crest.rotation.x = -0.35 - idx * 0.35;
          headGroup.add(crest);
        });
        headGroup.add(snout);
      }
    }

    // Coach Mini Barbell on Back (only for human so dino spikes/tails never collide)
    if (modelId === 'human' && talent === 'coach') {
      const miniBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), stdMat(0xcbd5e1, 0.3, 0.8));
      miniBar.rotation.z = 0.8; miniBar.position.set(0, 0.12, -0.46);
      [-0.26, 0.26].forEach(d => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), stdMat(0x0284c7, 0.4));
        w.position.set(0, d, 0); miniBar.add(w);
      });
      torsoGroup.add(miniBar);
    }

    // Cute Forehead Sweat Drop (visible when obesity >= 65%)
    const sweatDrop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), stdMat(0x38bdf8, 0.15, 0.1));
    sweatDrop.scale.set(0.8, 1.35, 0.8);
    sweatDrop.position.set(0.22, 0.16, 0.28);
    sweatDrop.visible = false;
    headGroup.add(sweatDrop);

    // 3D Target Halo, Dizzy Stars, Lean/Health Aura, Regift Protective Bubble
    const targetHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.98, 28),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    targetHalo.rotation.x = -Math.PI / 2; targetHalo.position.y = 0.06; targetHalo.visible = false;

    const dizzyGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.095), stdMat(0xfacc15, 0.25, 0.5, { emissive: 0xf59e0b, emissiveIntensity: 0.45 }));
      st.position.set(Math.cos(i * 2.1) * 0.42, 0, Math.sin(i * 2.1) * 0.42);
      dizzyGroup.add(st);
    }
    dizzyGroup.position.y = modelId === 'bunny' ? 2.28 : 2.02; dizzyGroup.visible = false;

    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.74, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.08; auraRing.visible = false;

    const regiftBubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.98, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x7e22ce, emissiveIntensity: 0.25, transparent: true, opacity: 0.24, roughness: 0.1, metalness: 0.2 })
    );
    regiftBubble.position.y = 0.98; regiftBubble.visible = false;

    root.add(leftLeg, rightLeg, torsoGroup, leftArm, rightArm, headGroup, targetHalo, dizzyGroup, auraRing, regiftBubble);
    return {
      root, body, head, torsoGroup, headGroup, leftLeg, rightLeg, leftArm, rightArm,
      sweatDrop, targetHalo, dizzyGroup, auraRing, regiftBubble,
      celebrateUntil: 0, walkPhase: 0
    };
  }

  /* ==================== 5. UPGRADED 3D DIE & ORNATE GOLDEN CHEST ==================== */
  function build3DDie() {
    const mats = [1,2,3,4,5,6].map(n => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const bg = ctx.createRadialGradient(128, 112, 20, 128, 128, 160);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, 242, 242);

      const pts = {
        1: [[128,128]], 2: [[72,72],[184,184]], 3: [[72,72],[128,128],[184,184]],
        4: [[72,72],[184,72],[72,184],[184,184]], 5: [[72,72],[184,72],[128,128],[72,184],[184,184]],
        6: [[72,64],[184,64],[72,128],[184,128],[72,192],[184,192]]
      }[n];
      const pipColor = (n === 1 || n === 4) ? '#e11d48' : '#0f172a';
      pts.forEach(([px, py]) => {
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.beginPath(); ctx.arc(px + 3, py + 4, n === 1 ? 30 : 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = pipColor;
        ctx.beginPath(); ctx.arc(px, py, n === 1 ? 28 : 21, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(px - 6, py - 6, n === 1 ? 8 : 6, 0, Math.PI * 2); ctx.fill();
      });
      const tex = new THREE.CanvasTexture(c);
            return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.08 });
    });
    const m = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 1.38), mats));
    return m;
  }

  function buildGoldenChestMesh() {
    const g = new THREE.Group();
    const goldMat = stdMat(0xf59e0b, 0.28, 0.65);
    const brightGold = stdMat(0xfef08a, 0.2, 0.75, { emissive: 0xd97706, emissiveIntensity: 0.35 });
    const woodTrim = stdMat(0x92400e, 0.65, 0.15);

    const cBase = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.54, 0.72), woodTrim));
    cBase.position.y = 0.28;
    const cLid = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.96, 12, 1, false, 0, Math.PI), goldMat));
    cLid.rotation.z = Math.PI / 2; cLid.rotation.x = Math.PI / 2; cLid.position.y = 0.55;
    [-0.34, 0.34].forEach(x => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.78), brightGold);
      strap.position.set(x, 0.34, 0);
      g.add(strap);
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), stdMat(0x10b981, 0.15, 0.4, { emissive: 0x059669, emissiveIntensity: 0.6 }));
    gem.position.set(0, 0.52, 0.4);
    const cHalo = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 28), new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    cHalo.rotation.x = -Math.PI / 2; cHalo.position.y = 0.04;

    g.add(cBase, cLid, gem, cHalo);
    return g;
  }

  return {
    buildDioramaEnvironment,
    buildTileLandmark,
    createStylizedCharacterRig,
    build3DDie,
    buildGoldenChestMesh
  };
})();
