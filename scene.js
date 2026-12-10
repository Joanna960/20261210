// ==================== 全域狀態與集章題庫資料 ====================
let playerState = null;
let remotePlayers = {};
let townNPCs = [];
let floatingClouds = [];
let waterMesh = null;
let actionBeam = null;

// 5 個猜謎集章點座標與題目
const quizSpotsData = [
  {
    id: 1,
    name: '雙葉幼稚園廣場',
    x: -10,
    z: 6,
    solved: false,
    question: '小新最喜歡的餅乾點心是什麼？',
    options: ['巧克比星星餅乾', '洋芋片', '草莓蛋糕', '海苔仙貝'],
    answerIndex: 0
  },
  {
    id: 2,
    name: '動感超人雕像前',
    x: 10,
    z: 5,
    solved: false,
    question: '動感超人最經典的必殺技名稱是什麼？',
    options: ['動感光波', '龜派氣功', '閃電十萬伏特', '螺旋丸'],
    answerIndex: 0
  },
  {
    id: 3,
    name: '小鎮咖啡廳露台',
    x: -9,
    z: -9,
    solved: false,
    question: '野原家養的白色小狗叫什麼名字？',
    options: ['小白', '小黑', '阿福', '來福'],
    answerIndex: 0
  },
  {
    id: 4,
    name: '彩虹雙橋觀景台',
    x: 18,
    z: 0,
    solved: false,
    question: '在 Three.js 中，用來將 3D 世界座標轉換為螢幕 2D 座標的方法是？',
    options: ['vector.project(camera)', 'vector.unproject()', 'camera.lookAt()', 'scene.add()'],
    answerIndex: 0
  },
  {
    id: 5,
    name: '熱帶度假小島椰林',
    x: 33,
    z: 2,
    solved: false,
    question: '本專案多人連線是透過哪一個函式將玩家座標傳送給伺服器？',
    options: ['MP.move(x, y, z)', 'MP.jump()', 'MP.walk()', 'MP.teleport()'],
    answerIndex: 0
  }
];

// ==================== 建立完整 3D 小鎮與度假小島場景 ====================
function buildScene(scene) {
  scene.background = new THREE.Color(0xbae6fd);
  scene.fog = new THREE.FogExp2(0xbae6fd, 0.0055);

  // 環境光與太陽光
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x86efac, 0.85);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.95);
  dirLight.position.set(28, 45, 25);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 140;
  const d = 52;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  // 1. 海洋水面
  const waterGeo = new THREE.PlaneGeometry(260, 260, 32, 32);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.25,
    metalness: 0.1,
    flatShading: true
  });
  waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.2;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // 2. 主小鎮平台（頂面高度 y = 1.5）
  buildMainTownIsland(scene);

  // 3. 右側度假小島（頂面高度 y = 1.5）
  buildResortIsland(scene);

  // 4. 連接主小鎮與度假小島的雙木橋
  buildConnectingBridge(scene, 20.5, -3.5);
  buildConnectingBridge(scene, 20.5, 3.5);

  // 5. 小鎮建築群
  buildKindergarten(scene, -11, 1.5, 10);
  buildCafeShop(scene, -11, 1.5, -11);
  buildConvenienceStore(scene, 9, 1.5, -11);
  buildCuteHouse(scene, 11, 1.5, 10, 0xfef08a, 0xf97316);
  buildCuteHouse(scene, 0, 1.5, -12, 0xe0e7ff, 0x6366f1);
  buildCentralFountain(scene, 0, 1.5, 0);
  buildActionMaskStatue(scene, 10, 1.5, 2.5);

  // 6. 5 個集章點底座標記
  quizSpotsData.forEach(spot => {
    const padGeo = new THREE.CylinderGeometry(1.1, 1.25, 0.12, 24);
    const padMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.5 });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(spot.x, 1.54, spot.z);
    pad.receiveShadow = true;
    scene.add(pad);
  });

  // 7. 樹木與雲朵
  buildTownVegetationAndProps(scene);
  buildClouds(scene);

  // 8. 場景自主活動的 NPC 行人
  initTownNPCs(scene);
}

// 建立主小鎮島嶼與道路
function buildMainTownIsland(scene) {
  const sandGeo = new THREE.BoxGeometry(36, 1.4, 34);
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 });
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(0, 0.5, 0);
  sand.receiveShadow = true;
  scene.add(sand);

  const grassGeo = new THREE.BoxGeometry(34, 0.6, 32);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x86efac, roughness: 0.8 });
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.position.set(0, 1.2, 0);
  grass.receiveShadow = true;
  scene.add(grass);

  const roadMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 });
  const roadEW = new THREE.Mesh(new THREE.BoxGeometry(33.6, 0.04, 4.2), roadMat);
  roadEW.position.set(0, 1.51, 0);
  roadEW.receiveShadow = true;
  scene.add(roadEW);

  const roadNS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.04, 31.6), roadMat);
  roadNS.position.set(0, 1.51, 0);
  roadNS.receiveShadow = true;
  scene.add(roadNS);

  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  [-4.5, 4.5].forEach(offset => {
    for (let i = -1.4; i <= 1.4; i += 0.7) {
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.35), stripeMat);
      s1.position.set(offset, 1.52, i);
      scene.add(s1);

      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.9), stripeMat);
      s2.position.set(i, 1.52, offset);
      scene.add(s2);
    }
  });
}

// 建立右側度假小島
function buildResortIsland(scene) {
  const sandGeo = new THREE.CylinderGeometry(11.5, 12.8, 1.4, 24);
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 });
  const sand = new THREE.Mesh(sandGeo, sandMat);
  sand.position.set(33, 0.5, 0);
  sand.receiveShadow = true;
  scene.add(sand);

  const grassGeo = new THREE.CylinderGeometry(9.8, 10.6, 0.6, 24);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8 });
  const grass = new THREE.Mesh(grassGeo, grassMat);
  grass.position.set(33, 1.2, 0);
  grass.receiveShadow = true;
  scene.add(grass);

  const gazeboBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.8, 0.25, 16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
  );
  gazeboBase.position.set(34, 1.6, -2.5);
  gazeboBase.receiveShadow = true;
  scene.add(gazeboBase);

  for (let a = 0; a < 4; a++) {
    const angle = (a * Math.PI) / 2 + Math.PI / 4;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.6, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706 })
    );
    pillar.position.set(34 + Math.cos(angle) * 2.0, 2.9, -2.5 + Math.sin(angle) * 2.0);
    pillar.castShadow = true;
    scene.add(pillar);
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 1.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, flatShading: true })
  );
  roof.position.set(34, 4.9, -2.5);
  roof.castShadow = true;
  scene.add(roof);

  buildPalmTree(scene, 29, 1.5, -5.5);
  buildPalmTree(scene, 37.5, 1.5, 4.5);
  buildPalmTree(scene, 30, 1.5, 6.2);
  buildBeachUmbrella(scene, 35.5, 1.5, 2.8, 0xef4444);
  buildBeachUmbrella(scene, 31.5, 1.5, 3.8, 0x3b82f6);
}

// 建立連接木橋
function buildConnectingBridge(scene, centerX, centerZ) {
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(centerX, 1.55, centerZ);

  const plankMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
  for (let x = -3.8; x <= 3.8; x += 0.65) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 2.2), plankMat);
    plank.position.set(x, 0, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
  }

  const railMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
  [-1.0, 1.0].forEach(zOff => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.12, 0.12), railMat);
    rail.position.set(0, 0.75, zOff);
    bridgeGroup.add(rail);

    [-3.5, 0, 3.5].forEach(xOff => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.8, 0.16), railMat);
      post.position.set(xOff, 0.1, zOff);
      bridgeGroup.add(post);
    });
  });

  scene.add(bridgeGroup);
}

// 雙葉幼稚園建築
function buildKindergarten(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 3.2, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xfef08a })
  );
  wall.position.y = 1.6;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(5.2, 2.0, 4),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, flatShading: true })
  );
  roof.position.y = 4.2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.9, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
  );
  door.position.set(0, 0.95, -2.62);
  g.add(door);

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.65, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  sign.position.set(0, 2.5, -2.65);
  g.add(sign);

  scene.add(g);
}

// 小鎮咖啡廳
function buildCafeShop(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 3.4, 4.8),
    new THREE.MeshStandardMaterial({ color: 0xffedd5 })
  );
  body.position.y = 1.7;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const topRoof = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 0.6, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x9a3412 })
  );
  topRoof.position.y = 3.6;
  topRoof.castShadow = true;
  g.add(topRoof);

  for (let i = -2.2; i <= 2.2; i += 0.73) {
    const isRed = Math.round(i * 10) % 2 === 0;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(0.73, 0.25, 1.3),
      new THREE.MeshStandardMaterial({ color: isRed ? 0xef4444 : 0xffffff })
    );
    awning.position.set(i, 2.2, 2.9);
    awning.rotation.x = 0.25;
    g.add(awning);
  }

  scene.add(g);
}

// 便利商店
function buildConvenienceStore(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 3.2, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc })
  );
  body.position.y = 1.6;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const stripeColors = [0xf97316, 0x22c55e, 0xef4444];
  stripeColors.forEach((c, idx) => {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.26, 4.8),
      new THREE.MeshStandardMaterial({ color: c })
    );
    strip.position.y = 2.8 + idx * 0.26;
    g.add(strip);
  });

  scene.add(g);
}

// 一般可愛小鎮民宅
function buildCuteHouse(scene, x, y, z, wallColor, roofColor) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 3.0, 4.4),
    new THREE.MeshStandardMaterial({ color: wallColor })
  );
  body.position.y = 1.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.9, 1.9, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, flatShading: true })
  );
  roof.position.y = 3.95;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  scene.add(g);
}

// 中央噴水池
function buildCentralFountain(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.8, 0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1 })
  );
  rim.position.y = 0.27;
  rim.receiveShadow = true;
  g.add(rim);

  const poolWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.35, 0.45, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
  );
  poolWater.position.y = 0.32;
  g.add(poolWater);

  const spout = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.55, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8 })
  );
  spout.position.y = 0.85;
  g.add(spout);

  scene.add(g);
}

// 動感超人雕像與動感光波光環
function buildActionMaskStatue(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.5, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x64748b })
  );
  pedestal.position.y = 0.4;
  pedestal.castShadow = true;
  g.add(pedestal);

  const hero = buildCuteCharacter({
    shirtColor: 0x2563eb,
    hairColor: 0x1e293b,
    hasHat: true,
    hatColor: 0xef4444,
    hasBackpack: false
  });
  hero.person.position.y = 0.8;
  hero.person.scale.set(1.25, 1.25, 1.25);
  hero.rightShoulder.rotation.x = -Math.PI * 0.65;
  g.add(hero.person);

  const beamGeo = new THREE.TorusGeometry(1.3, 0.08, 10, 28);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  actionBeam = new THREE.Mesh(beamGeo, beamMat);
  actionBeam.position.set(0, 2.8, 0.8);
  g.add(actionBeam);

  scene.add(g);
}

// 樹木裝飾
function buildTownVegetationAndProps(scene) {
  const treeCoords = [
    [-14.5, 14], [-14.5, 2.5], [-14.5, -5], [-14.5, -14],
    [-4.5, 14], [5.5, 14], [14.5, 14], [14.5, -6], [14.5, -14],
    [-4.5, -14], [4.5, -6.5], [-5.2, 4.5]
  ];

  treeCoords.forEach(([tx, tz]) => {
    buildLowPolyTree(scene, tx, 1.5, tz);
  });
}

function buildLowPolyTree(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.32, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, flatShading: true });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), foliageMat);
  c1.position.y = 1.95;
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), foliageMat);
  c2.position.set(0.4, 2.6, 0.2);
  c2.castShadow = true;
  g.add(c2);

  scene.add(g);
}

function buildPalmTree(scene, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 3.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xb45309 })
  );
  trunk.position.y = 1.8;
  trunk.rotation.z = -0.12;
  trunk.castShadow = true;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, flatShading: true });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 5), leafMat);
    const angle = (i * Math.PI * 2) / 5;
    leaf.position.set(Math.cos(angle) * 0.9 + 0.2, 3.6, Math.sin(angle) * 0.9);
    leaf.rotation.z = -Math.cos(angle) * 1.1;
    leaf.rotation.x = Math.sin(angle) * 1.1;
    leaf.castShadow = true;
    g.add(leaf);
  }

  scene.add(g);
}

function buildBeachUmbrella(scene, x, y, z, colorHex) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  pole.position.y = 1.2;
  g.add(pole);

  const top = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 0.7, 12),
    new THREE.MeshStandardMaterial({ color: colorHex, flatShading: true })
  );
  top.position.y = 2.35;
  top.castShadow = true;
  g.add(top);

  scene.add(g);
}

function buildClouds(scene) {
  const cloudPositions = [
    [-18, 22, -14], [12, 25, -18], [32, 23, -10],
    [-22, 24, 15], [18, 26, 18]
  ];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });

  cloudPositions.forEach(([cx, cy, cz], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), cloudMat);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), cloudMat);
    b2.position.set(1.8, -0.3, 0.3);
    const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), cloudMat);
    b3.position.set(-1.7, -0.4, -0.2);
    cg.add(b1, b2, b3);
    scene.add(cg);
    floatingClouds.push({ mesh: cg, baseX: cx, speed: 0.35 + idx * 0.07 });
  });
}

// ==================== 可愛 Q 版角色與小寵物建構器 ====================
function buildCuteCharacter(opts = {}) {
  const shirtColor = opts.shirtColor ?? 0xef4444;
  const hairColor = opts.hairColor ?? 0x1e293b;
  const hasHat = Boolean(opts.hasHat);
  const hatColor = opts.hatColor ?? 0xfacc15;
  const hasBackpack = Boolean(opts.hasBackpack);
  const backpackColor = opts.backpackColor ?? 0xf97316;

  const person = new THREE.Group();

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 0.68, 14),
    new THREE.MeshStandardMaterial({ color: shirtColor })
  );
  torso.position.y = 0.72;
  torso.castShadow = true;
  person.add(torso);

  const shorts = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  shorts.position.y = 0.36;
  person.add(shorts);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 18, 18),
    new THREE.MeshStandardMaterial({ color: 0xfed7aa })
  );
  head.position.y = 1.42;
  head.castShadow = true;
  person.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshStandardMaterial({ color: hairColor })
  );
  hair.position.y = 1.45;
  person.add(hair);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  leftEye.position.set(-0.14, 1.42, 0.39);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
  rightEye.position.set(0.14, 1.42, 0.39);
  person.add(leftEye, rightEye);

  if (hasHat) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.45, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: hatColor })
    );
    cap.position.y = 1.82;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.05, 16),
      new THREE.MeshStandardMaterial({ color: hatColor })
    );
    brim.position.y = 1.72;
    person.add(cap, brim);
  }

  if (hasBackpack) {
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.26),
      new THREE.MeshStandardMaterial({ color: backpackColor })
    );
    bag.position.set(0, 0.78, -0.38);
    bag.castShadow = true;
    person.add(bag);
  }

  const armMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa });
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.42, 0.98, 0);
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.46, 10), armMat);
  leftArm.position.y = -0.2;
  leftShoulder.add(leftArm);
  person.add(leftShoulder);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.42, 0.98, 0);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.46, 10), armMat);
  rightArm.position.y = -0.2;
  rightShoulder.add(rightArm);
  person.add(rightShoulder);

  const legMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const leftHip = new THREE.Group();
  leftHip.position.set(-0.16, 0.3, 0);
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.3, 10), legMat);
  leftLeg.position.y = -0.15;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.28), shoeMat);
  leftShoe.position.set(0, -0.28, 0.04);
  leftHip.add(leftLeg, leftShoe);
  person.add(leftHip);

  const rightHip = new THREE.Group();
  rightHip.position.set(0.16, 0.3, 0);
  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.3, 10), legMat);
  rightLeg.position.y = -0.15;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.28), shoeMat);
  rightShoe.position.set(0, -0.28, 0.04);
  rightHip.add(rightLeg, rightShoe);
  person.add(rightHip);

  return {
    person,
    leftShoulder,
    rightShoulder,
    leftHip,
    rightHip
  };
}

// 建立小白造型隨行小寵物
function createPetGroup(scene, petColor = 0xf8fafc, startPos = new THREE.Vector3()) {
  const pet = new THREE.Group();
  pet.position.set(startPos.x + 0.65, startPos.y, startPos.z - 0.75);

  const furMat = new THREE.MeshStandardMaterial({ color: petColor });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), furMat);
  body.scale.set(1, 0.85, 1.25);
  body.position.y = 0.24;
  body.castShadow = true;
  pet.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), furMat);
  head.position.set(0, 0.42, 0.24);
  head.castShadow = true;
  pet.add(head);

  const earGeo = new THREE.SphereGeometry(0.08, 10, 10);
  const earL = new THREE.Mesh(earGeo, furMat);
  earL.scale.set(0.7, 1.5, 0.8);
  earL.position.set(-0.2, 0.38, 0.22);
  const earR = new THREE.Mesh(earGeo, furMat);
  earR.scale.set(0.7, 1.5, 0.8);
  earR.position.set(0.2, 0.38, 0.22);
  pet.add(earL, earR);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.03, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0x2563eb })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.33, 0.16);
  pet.add(collar);

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  nose.position.set(0, 0.42, 0.45);
  pet.add(nose);

  scene.add(pet);
  return pet;
}

// ==================== 自主散步 NPC ====================
function initTownNPCs(scene) {
  const npcConfigs = [
    { shirt: 0xec4899, hair: 0x451a03, waypoints: [[-6, 6], [6, 6], [6, -5], [-6, -5]] },
    { shirt: 0x10b981, hair: 0x1e293b, waypoints: [[12, -2], [28, -2], [35, 3], [28, 3], [12, 3]] }
  ];

  npcConfigs.forEach(cfg => {
    const parts = buildCuteCharacter({
      shirtColor: cfg.shirt,
      hairColor: cfg.hair,
      hasHat: true,
      hatColor: 0xffffff
    });
    const start = cfg.waypoints[0];
    parts.person.position.set(start[0], 1.5, start[1]);
    scene.add(parts.person);

    townNPCs.push({
      ...parts,
      waypoints: cfg.waypoints,
      wpIndex: 1,
      walkPhase: 0
    });
  });
}

// ==================== 本機玩家生成與可行走範圍檢查 ====================
function spawnPlayer(scene, config) {
  if (!scene || !config) return;

  if (playerState && playerState.mesh) {
    scene.remove(playerState.mesh);
  }
  if (playerState && playerState.petGroup) {
    scene.remove(playerState.petGroup);
  }

  const startPos = new THREE.Vector3(
    typeof config.x === 'number' ? config.x : 0,
    typeof config.y === 'number' ? config.y : 1.5,
    typeof config.z === 'number' ? config.z : 7
  );

  const charParts = buildCuteCharacter({
    shirtColor: config.shirtColor,
    hairColor: config.hairColor,
    hasHat: config.hasHat,
    hatColor: config.hatColor,
    hasBackpack: config.hasBackpack,
    backpackColor: config.backpackColor
  });

  charParts.person.position.copy(startPos);
  scene.add(charParts.person);

  let petGroup = null;
  if (config.hasPet) {
    petGroup = createPetGroup(scene, config.petColor, startPos);
  }

  playerState = {
    nickname: config.nickname || '小新旅人',
    mesh: charParts.person,
    leftShoulder: charParts.leftShoulder,
    rightShoulder: charParts.rightShoulder,
    leftHip: charParts.leftHip,
    rightHip: charParts.rightHip,
    petGroup: petGroup,
    targetPos: null,
    walkPhase: 0
  };
}

function isWalkablePosition(x, z) {
  const onMainIsland = x >= -16.2 && x <= 16.2 && z >= -15.2 && z <= 15.2;
  const onNorthBridge = x >= 16.0 && x <= 25.0 && Math.abs(z - (-3.5)) <= 1.25;
  const onSouthBridge = x >= 16.0 && x <= 25.0 && Math.abs(z - 3.5) <= 1.25;
  const onResortIsland = Math.hypot(x - 33, z - 0) <= 9.5;

  return onMainIsland || onNorthBridge || onSouthBridge || onResortIsland;
}

function setPlayerMoveTarget(x, z) {
  if (!playerState || !playerState.mesh) {
    return { ok: false, reason: '角色尚未建立完成' };
  }

  if (!isWalkablePosition(x, z)) {
    return { ok: false, reason: '那裡是海面喔！請點擊小鎮陸地、木橋或度假小島移動。' };
  }

  playerState.targetPos = new THREE.Vector3(x, 1.5, z);
  return { ok: true };
}

// ==================== 每幀場景與角色動畫更新 ====================
function updateScene(time, dt) {
  if (actionBeam) {
    actionBeam.rotation.z = time * 2.5;
    actionBeam.scale.setScalar(1 + Math.sin(time * 5) * 0.08);
  }

  floatingClouds.forEach(c => {
    c.mesh.position.x = c.baseX + Math.sin(time * c.speed) * 2.5;
  });

  townNPCs.forEach(npc => {
    const wp = npc.waypoints[npc.wpIndex];
    const pos = npc.person.position;
    const dx = wp[0] - pos.x;
    const dz = wp[1] - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.25) {
      npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
    } else {
      const speed = 2.2;
      pos.x += (dx / dist) * speed * dt;
      pos.z += (dz / dist) * speed * dt;
      npc.person.lookAt(pos.x + dx, pos.y, pos.z + dz);

      npc.walkPhase += dt * 9;
      const swing = Math.sin(npc.walkPhase) * 0.5;
      npc.leftHip.rotation.x = swing;
      npc.rightHip.rotation.x = -swing;
      npc.leftShoulder.rotation.x = -swing * 0.8;
      npc.rightShoulder.rotation.x = swing * 0.8;
    }
  });

  if (playerState && playerState.mesh) {
    const pos = playerState.mesh.position;

    if (playerState.targetPos) {
      const dx = playerState.targetPos.x - pos.x;
      const dz = playerState.targetPos.z - pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.12) {
        const moveSpeed = 6.2;
        const step = Math.min(dist, moveSpeed * dt);
        const nextX = pos.x + (dx / dist) * step;
        const nextZ = pos.z + (dz / dist) * step;

        if (isWalkablePosition(nextX, nextZ)) {
          pos.x = nextX;
          pos.z = nextZ;
          playerState.mesh.lookAt(pos.x + dx, pos.y, pos.z + dz);

          playerState.walkPhase += dt * 12;
          const swing = Math.sin(playerState.walkPhase) * 0.6;
          playerState.leftHip.rotation.x = swing;
          playerState.rightHip.rotation.x = -swing;
          playerState.leftShoulder.rotation.x = -swing * 0.85;
          playerState.rightShoulder.rotation.x = swing * 0.85;
        } else {
          playerState.targetPos = null;
        }
      } else {
        pos.x = playerState.targetPos.x;
        pos.z = playerState.targetPos.z;
        playerState.targetPos = null;
      }
    } else {
      playerState.leftHip.rotation.x *= 0.8;
      playerState.rightHip.rotation.x *= 0.8;
      playerState.leftShoulder.rotation.x *= 0.8;
      playerState.rightShoulder.rotation.x *= 0.8;
    }

    if (playerState.petGroup) {
      const backOffset = new THREE.Vector3(0.65, 0, -0.75);
      backOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), playerState.mesh.rotation.y);
      playerState.petGroup.position.x = THREE.MathUtils.lerp(
        playerState.petGroup.position.x,
        pos.x + backOffset.x,
        0.15
      );
      playerState.petGroup.position.z = THREE.MathUtils.lerp(
        playerState.petGroup.position.z,
        pos.z + backOffset.z,
        0.15
      );
      playerState.petGroup.position.y = pos.y + Math.abs(Math.sin(time * 8)) * 0.05;
      playerState.petGroup.rotation.y = playerState.mesh.rotation.y;
    }
  }

  updateRemotePlayers(time, dt);
}

// ==================== 多人連線遠端玩家管理 ====================
function upsertRemotePlayer(scene, id, data) {
  if (!scene || !data) return;

  if (remotePlayers[id]) {
    const existing = remotePlayers[id];
    const sameAppearance =
      existing.shirtColor === data.shirtColor &&
      existing.hairColor === data.hairColor &&
      existing.hasHat === Boolean(data.hasHat) &&
      existing.hasBackpack === Boolean(data.hasBackpack) &&
      existing.hasPet === Boolean(data.hasPet);

    if (sameAppearance) {
      existing.nickname = data.nickname || existing.nickname;
      existing.progress = data.progress ?? existing.progress;
      if (typeof data.x === 'number' && typeof data.z === 'number') {
        existing.targetPos.set(data.x, data.y || 1.5, data.z);
      }
      return;
    } else {
      removeRemotePlayer(scene, id);
    }
  }

  const startPos = new THREE.Vector3(
    typeof data.x === 'number' ? data.x : 0,
    typeof data.y === 'number' ? data.y : 1.5,
    typeof data.z === 'number' ? data.z : 7
  );

  const charParts = buildCuteCharacter({
    shirtColor: data.shirtColor || 0x3b82f6,
    hairColor: data.hairColor || 0x1e293b,
    hasHat: Boolean(data.hasHat),
    hatColor: 0xfacc15,
    hasBackpack: Boolean(data.hasBackpack),
    backpackColor: 0xf97316
  });

  charParts.person.position.copy(startPos);
  scene.add(charParts.person);

  let petGroup = null;
  if (data.hasPet) {
    petGroup = createPetGroup(scene, data.petColor || 0xf8fafc, startPos);
  }

  remotePlayers[id] = {
    id: id,
    nickname: data.nickname || '線上旅人',
    shirtColor: data.shirtColor || 0x3b82f6,
    hairColor: data.hairColor || 0x1e293b,
    hasHat: Boolean(data.hasHat),
    hasBackpack: Boolean(data.hasBackpack),
    hasPet: Boolean(data.hasPet),
    progress: data.progress || 0,
    mesh: charParts.person,
    leftShoulder: charParts.leftShoulder,
    rightShoulder: charParts.rightShoulder,
    leftHip: charParts.leftHip,
    rightHip: charParts.rightHip,
    petGroup: petGroup,
    targetPos: startPos.clone(),
    walkPhase: 0,
    chatText: '',
    chatTimer: 0
  };
}

function removeRemotePlayer(scene, id) {
  const rp = remotePlayers[id];
  if (!rp) return;
  if (rp.mesh) scene.remove(rp.mesh);
  if (rp.petGroup) scene.remove(rp.petGroup);
  delete remotePlayers[id];
}

function setRemotePlayerChat(id, text) {
  const rp = remotePlayers[id];
  if (!rp) return;
  rp.chatText = text;
  rp.chatTimer = 5.0;
}

function updateRemotePlayers(time, dt) {
  Object.keys(remotePlayers).forEach(id => {
    const rp = remotePlayers[id];
    if (!rp || !rp.mesh) return;

    const curPos = rp.mesh.position;
    const dx = rp.targetPos.x - curPos.x;
    const dz = rp.targetPos.z - curPos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.05) {
      curPos.x = THREE.MathUtils.lerp(curPos.x, rp.targetPos.x, 0.2);
      curPos.z = THREE.MathUtils.lerp(curPos.z, rp.targetPos.z, 0.2);

      const lookTarget = new THREE.Vector3(
        curPos.x + dx,
        curPos.y,
        curPos.z + dz
      );
      rp.mesh.lookAt(lookTarget);

      rp.walkPhase += dt * 10;
      const swing = Math.sin(rp.walkPhase) * 0.55;
      rp.leftHip.rotation.x = swing;
      rp.rightHip.rotation.x = -swing;
      rp.leftShoulder.rotation.x = -swing * 0.85;
      rp.rightShoulder.rotation.x = swing * 0.85;
    } else {
      rp.leftHip.rotation.x *= 0.8;
      rp.rightHip.rotation.x *= 0.8;
      rp.leftShoulder.rotation.x *= 0.8;
      rp.rightShoulder.rotation.x *= 0.8;
    }

    if (rp.petGroup) {
      const backOffset = new THREE.Vector3(0.65, 0, -0.75);
      backOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), rp.mesh.rotation.y);
      rp.petGroup.position.x = THREE.MathUtils.lerp(rp.petGroup.position.x, curPos.x + backOffset.x, 0.15);
      rp.petGroup.position.z = THREE.MathUtils.lerp(rp.petGroup.position.z, curPos.z + backOffset.z, 0.15);
      rp.petGroup.position.y = curPos.y + Math.abs(Math.sin(time * 8)) * 0.04;
      rp.petGroup.rotation.y = rp.mesh.rotation.y;
    }

    if (rp.chatTimer > 0) {
      rp.chatTimer -= dt;
      if (rp.chatTimer <= 0) {
        rp.chatText = '';
      }
    }
  });
}