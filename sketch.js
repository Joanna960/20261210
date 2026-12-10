// ==================== 多人連線伺服器設定 ====================
const SERVER_URL = 'https://cfchen58.synology.me:3443';
let myPlayerId = null;
let lastSyncTime = 0;
let myPlayerConfig = null;
let myChatBubbleText = '';
let myChatBubbleTimer = 0;

// 宣告 Three.js 的場景、透視攝影機與 WebGL 渲染器變數
let scene, camera, renderer;

// 宣告攝影機觀察的目標中心點
let target = new THREE.Vector3(0, 1.5, 2);

// 宣告控制縮放距離的 viewSize 變數
let viewSize = 62;

// 宣告攝影機水平旋轉方位角與垂直俯視仰角
let camYaw = Math.PI / 4;
let camPitch = Math.PI / 4;

// 宣告滑鼠拖曳與點擊移動狀態變數
let isDragging = false;
let hasDragged = false;
let prevMouseX = 0;
let prevMouseY = 0;
let pressStartX = 0;
let pressStartY = 0;

// 宣告遊戲是否已開始
let gameStarted = false;

// 宣告射線投射器與正規化滑鼠座標向量
let raycaster = new THREE.Raycaster();
let pointerNDC = new THREE.Vector2();

// 宣告畫面提示訊息、作答符號與猜謎視窗狀態
let statusToastText = '';
let statusToastTimer = 0;
let answerMarkText = '';
let answerMarkColor = null;
let answerMarkTimer = 0;
let activeQuizSpot = null;
let pendingQuizSpot = null;

// p5.js 初始化函式
function setup() {
  let cnv = createCanvas(windowWidth, windowHeight);
  cnv.position(0, 0);
  cnv.style('position', 'fixed');
  cnv.style('top', '0');
  cnv.style('left', '0');
  cnv.style('pointer-events', 'none');
  cnv.style('z-index', '5');

  if (typeof THREE === 'undefined') {
    console.error('找不到 THREE 物件，請檢查 index.html 是否正確載入 three.min.js');
    return;
  }

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, windowWidth / windowHeight, 0.1, 1000);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(windowWidth, windowHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.position = 'fixed';
  renderer.domElement.style.top = '0';
  renderer.domElement.style.left = '0';
  renderer.domElement.style.zIndex = '0';
  document.body.appendChild(renderer.domElement);

  buildScene(scene);

  createPlayerSetupUI();
  createQuizModalUI();
  createChatBarUI();

  updateCamera();
}

// 連線至老師的全班共用伺服器並註冊 MP 事件監聽
function initMultiplayer(playerInfo) {
  if (typeof MP === 'undefined') {
    console.warn('找不到 MP 物件，請確認 https://cfchen58.synology.me:3443/mp.js 是否成功載入');
    showToast('無法連線至多人伺服器，目前以單機模式遊玩');
    return;
  }

  MP.connect(SERVER_URL, playerInfo);

  MP.on('players', (players) => {
    if (!players || typeof players !== 'object') return;

    const activeIds = new Set(Object.keys(players));

    if (MP.id) {
      myPlayerId = MP.id;
    }

    Object.entries(players).forEach(([id, pData]) => {
      if (id === myPlayerId || (pData && pData.nickname === playerInfo.nickname && !myPlayerId)) {
        myPlayerId = id;
        return;
      }
      if (typeof upsertRemotePlayer === 'function') {
        upsertRemotePlayer(scene, id, pData);
      }
    });

    if (typeof remotePlayers !== 'undefined') {
      Object.keys(remotePlayers).forEach((id) => {
        if (!activeIds.has(id) && typeof removeRemotePlayer === 'function') {
          removeRemotePlayer(scene, id);
        }
      });
    }
  });

  MP.on('chat', (msg) => {
    if (!msg) return;
    const senderId = msg.id || msg.playerId;
    const text = msg.text || msg.message || '';
    if (!text) return;

    if (senderId === myPlayerId) {
      myChatBubbleText = text;
      myChatBubbleTimer = 5.0;
    } else if (typeof setRemotePlayerChat === 'function') {
      setRemotePlayerChat(senderId, text);
    }
  });

  if (typeof MP.onMessage === 'function') {
    MP.onMessage((data) => {
      if (!data) return;
      if (data.type === 'chat' && data.id && data.text) {
        if (data.id === myPlayerId) {
          myChatBubbleText = data.text;
          myChatBubbleTimer = 5.0;
        } else if (typeof setRemotePlayerChat === 'function') {
          setRemotePlayerChat(data.id, data.text);
        }
      }
    });
  }
}

// 建立左下角聊天輸入列
function createChatBarUI() {
  const bar = document.createElement('div');
  bar.id = 'mp-chat-bar';
  bar.style.cssText = [
    'position: fixed',
    'left: 16px',
    'bottom: 16px',
    'display: none',
    'align-items: center',
    'gap: 8px',
    'z-index: 15',
    'font-family: sans-serif'
  ].join(';');

  bar.innerHTML = `
    <input id="mp-chat-input" type="text" maxlength="40" placeholder="按 Enter 說話..."
      style="padding:8px 12px;width:210px;border-radius:10px;border:1.5px solid #cbd5e1;background:rgba(255,255,255,0.92);font-size:13px;outline:none;" />
    <button id="mp-chat-send" type="button"
      style="padding:8px 12px;border:none;border-radius:10px;background:#2563eb;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">
      發送
    </button>
  `;

  document.body.appendChild(bar);

  const inputEl = document.getElementById('mp-chat-input');
  const sendBtn = document.getElementById('mp-chat-send');

  const sendChat = () => {
    const txt = inputEl.value.trim();
    if (!txt) return;
    inputEl.value = '';
    myChatBubbleText = txt;
    myChatBubbleTimer = 5.0;
    if (typeof MP !== 'undefined' && typeof MP.chat === 'function') {
      MP.chat(txt);
    }
  };

  sendBtn.addEventListener('click', sendChat);
  inputEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      sendChat();
    }
  });
}

// 建立開局設定面板
function createPlayerSetupUI() {
  const overlay = document.createElement('div');
  overlay.id = 'player-setup-overlay';
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'background: rgba(15, 23, 42, 0.45)',
    'backdrop-filter: blur(4px)',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'z-index: 20',
    'font-family: sans-serif'
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'background: #ffffff',
    'color: #0f172a',
    'width: 340px',
    'max-width: 92vw',
    'border-radius: 16px',
    'padding: 22px 24px',
    'box-shadow: 0 20px 45px rgba(0, 0, 0, 0.25)',
    'display: flex',
    'flex-direction: column',
    'gap: 14px'
  ].join(';');

  card.innerHTML = `
    <h2 style="margin:0;font-size:20px;text-align:center;">建立你的冒險角色</h2>
    <label style="display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;">
      玩家暱稱
      <input id="cfg-nickname" type="text" maxlength="12" value="小新旅人" placeholder="請輸入暱稱"
        style="padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" />
    </label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <label style="display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;">
        上衣顏色
        <input id="cfg-shirt" type="color" value="#ef4444"
          style="width:100%;height:36px;border:none;background:none;cursor:pointer;" />
      </label>
      <label style="display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600;">
        頭髮顏色
        <input id="cfg-hair" type="color" value="#1e293b"
          style="width:100%;height:36px;border:none;background:none;cursor:pointer;" />
      </label>
    </div>
    <label style="display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer;">
      <input id="cfg-hat" type="checkbox" checked />
      戴帽子
    </label>
    <label style="display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer;">
      <input id="cfg-backpack" type="checkbox" checked />
      背背包
    </label>
    <label style="display:flex;align-items:center;gap:8px;font-size:14px;cursor:pointer;">
      <input id="cfg-pet" type="checkbox" checked />
      帶著小寵物
    </label>
    <button id="cfg-start-btn" type="button"
      style="margin-top:4px;padding:10px 14px;border:none;border-radius:10px;background:#2563eb;color:#fff;font-size:15px;font-weight:700;cursor:pointer;">
      連線並開始遊戲
    </button>
  `;

  overlay.appendChild(card);
  document.body.appendChild(overlay);

  document.getElementById('cfg-start-btn').addEventListener('click', () => {
    const nickInput = document.getElementById('cfg-nickname').value.trim();
    const nickname = nickInput || '小新旅人';
    const shirtHex = parseInt(document.getElementById('cfg-shirt').value.slice(1), 16);
    const hairHex = parseInt(document.getElementById('cfg-hair').value.slice(1), 16);
    const hasHat = document.getElementById('cfg-hat').checked;
    const hasBackpack = document.getElementById('cfg-backpack').checked;
    const hasPet = document.getElementById('cfg-pet').checked;

    myPlayerConfig = {
      nickname: nickname,
      shirtColor: shirtHex,
      hairColor: hairHex,
      hasHat: hasHat,
      hatColor: 0xfacc15,
      hasBackpack: hasBackpack,
      backpackColor: 0xf97316,
      hasPet: hasPet,
      petColor: 0xf8fafc,
      x: 0,
      y: 1.5,
      z: 7,
      progress: 0
    };

    spawnPlayer(scene, myPlayerConfig);
    initMultiplayer(myPlayerConfig);

    gameStarted = true;
    overlay.remove();

    const chatBar = document.getElementById('mp-chat-bar');
    if (chatBar) chatBar.style.display = 'flex';

    showToast('已連線至全班伺服器！點擊地面移動，走到橘色集章點附近即可猜謎！');
  });
}

// 建立四選一猜謎集章視窗
function createQuizModalUI() {
  const modal = document.createElement('div');
  modal.id = 'quiz-modal-overlay';
  modal.style.cssText = [
    'position: fixed',
    'inset: 0',
    'background: rgba(15, 23, 42, 0.45)',
    'display: none',
    'align-items: center',
    'justify-content: center',
    'z-index: 25',
    'font-family: sans-serif'
  ].join(';');

  const box = document.createElement('div');
  box.style.cssText = [
    'background: #fff7ed',
    'border: 3px solid #f97316',
    'color: #1e293b',
    'width: 390px',
    'max-width: 92vw',
    'border-radius: 16px',
    'padding: 20px',
    'box-shadow: 0 18px 40px rgba(0, 0, 0, 0.25)',
    'display: flex',
    'flex-direction: column',
    'gap: 12px'
  ].join(';');

  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <span id="quiz-spot-title" style="font-weight:700;color:#ea580c;font-size:15px;">集章猜謎</span>
      <button id="quiz-close-btn" type="button"
        style="border:none;background:#e2e8f0;color:#334155;border-radius:8px;padding:4px 10px;cursor:pointer;font-weight:600;">關閉</button>
    </div>
    <p id="quiz-question-text" style="margin:0;font-size:16px;font-weight:700;line-height:1.5;"></p>
    <div id="quiz-options-list" style="display:flex;flex-direction:column;gap:8px;"></div>
  `;

  modal.appendChild(box);
  document.body.appendChild(modal);

  document.getElementById('quiz-close-btn').addEventListener('click', closeQuizModal);
}

function openQuizModal(spot) {
  if (activeQuizSpot && activeQuizSpot.id === spot.id) return;
  activeQuizSpot = spot;
  pendingQuizSpot = null;

  const modal = document.getElementById('quiz-modal-overlay');
  const titleEl = document.getElementById('quiz-spot-title');
  const qEl = document.getElementById('quiz-question-text');
  const optListEl = document.getElementById('quiz-options-list');

  titleEl.textContent = `集章點 #${spot.id} - ${spot.name}（${spot.solved ? '已蓋章' : '待挑戰'}）`;
  qEl.textContent = spot.question;
  optListEl.innerHTML = '';

  spot.options.forEach((optText, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `${['A', 'B', 'C', 'D'][idx]}. ${optText}`;
    btn.style.cssText = [
      'text-align: left',
      'padding: 10px 12px',
      'border-radius: 10px',
      'border: 1.5px solid #fdba74',
      'background: #ffffff',
      'color: #0f172a',
      'font-size: 14px',
      'font-weight: 600',
      'cursor: pointer'
    ].join(';');

    btn.addEventListener('click', () => {
      if (idx === spot.answerIndex) {
        if (!spot.solved) {
          spot.solved = true;
          if (typeof MP !== 'undefined' && typeof MP.progress === 'function' && Array.isArray(quizSpotsData)) {
            const solvedCount = quizSpotsData.filter(s => s.solved).length;
            MP.progress(solvedCount);
            if (typeof MP.send === 'function') {
              MP.send({ type: 'stamp', spotId: spot.id, progress: solvedCount });
            }
          }
        }
        answerMarkText = '✓';
        answerMarkColor = color(22, 163, 74);
        answerMarkTimer = 1.6;
        showToast(`答對了！「${spot.name}」蓋上實心橘色印章！`);
        closeQuizModal();
      } else {
        answerMarkText = '✗';
        answerMarkColor = color(220, 38, 38);
        answerMarkTimer = 1.6;
        showToast('答錯囉！再想一想，重新選一個選項吧！');
      }
    });

    optListEl.appendChild(btn);
  });

  modal.style.display = 'flex';
}

function closeQuizModal() {
  activeQuizSpot = null;
  const modal = document.getElementById('quiz-modal-overlay');
  if (modal) modal.style.display = 'none';
}

function showToast(msg) {
  statusToastText = msg;
  statusToastTimer = 3.0;
}

function checkPendingQuizArrival() {
  if (!pendingQuizSpot || activeQuizSpot) return;
  if (typeof playerState === 'undefined' || !playerState || !playerState.mesh) return;

  const dist = Math.hypot(
    playerState.mesh.position.x - pendingQuizSpot.x,
    playerState.mesh.position.z - pendingQuizSpot.z
  );

  if (dist <= 2.3) {
    const arrivedSpot = pendingQuizSpot;
    playerState.targetPos = null;
    openQuizModal(arrivedSpot);
  }
}

function draw() {
  clear();

  if (!renderer || !scene || !camera) return;

  let elapsedTime = millis() * 0.001;
  let dt = Math.min(deltaTime * 0.001 || 0.016, 0.05);

  updateScene(elapsedTime, dt);
  checkPendingQuizArrival();
  updateCamera();

  if (gameStarted && typeof playerState !== 'undefined' && playerState && playerState.mesh) {
    if (elapsedTime - lastSyncTime > 0.1) {
      lastSyncTime = elapsedTime;
      if (typeof MP !== 'undefined' && typeof MP.move === 'function') {
        MP.move(
          Number(playerState.mesh.position.x.toFixed(2)),
          Number(playerState.mesh.position.y.toFixed(2)),
          Number(playerState.mesh.position.z.toFixed(2))
        );
      }
    }
  }

  renderer.render(scene, camera);

  if (gameStarted) {
    drawQuizStampCircles();
    drawTopLeftQuizProgress();

    if (typeof playerState !== 'undefined' && playerState && playerState.mesh) {
      if (myChatBubbleTimer > 0) {
        myChatBubbleTimer -= dt;
        if (myChatBubbleTimer <= 0) myChatBubbleText = '';
      }
      drawCharacterOverheadLabel(
        playerState.mesh.position,
        playerState.nickname,
        myChatBubbleText,
        true
      );
    }

    if (typeof remotePlayers !== 'undefined') {
      Object.values(remotePlayers).forEach((rp) => {
        if (rp && rp.mesh) {
          drawCharacterOverheadLabel(
            rp.mesh.position,
            rp.nickname,
            rp.chatText,
            false
          );
        }
      });
    }

    if (answerMarkTimer > 0 && answerMarkText) {
      answerMarkTimer -= dt;
      push();
      textSize(64);
      textStyle(BOLD);
      textAlign(CENTER, CENTER);
      fill(answerMarkColor || color(22, 163, 74));
      stroke(255);
      strokeWeight(5);
      text(answerMarkText, width / 2, height * 0.22);
      pop();
    }
  }

  if (statusToastTimer > 0) {
    statusToastTimer -= dt;
    push();
    textSize(14);
    const boxW = textWidth(statusToastText) + 28;
    fill(15, 23, 42, 200);
    noStroke();
    rect(16, height - 96, boxW, 34, 8);
    fill(255);
    textAlign(LEFT, CENTER);
    text(statusToastText, 30, height - 79);
    pop();
  }
}

function drawQuizStampCircles() {
  if (typeof quizSpotsData === 'undefined' || !Array.isArray(quizSpotsData)) return;

  quizSpotsData.forEach(spot => {
    const worldPos = new THREE.Vector3(spot.x, 1.56, spot.z);
    const projected = worldPos.clone().project(camera);
    if (projected.z > 1) return;

    const sx = (projected.x * 0.5 + 0.5) * width;
    const sy = (-projected.y * 0.5 + 0.5) * height;
    const r = 13;

    push();
    stroke(249, 115, 22);
    strokeWeight(3.5);
    if (spot.solved) {
      fill(249, 115, 22);
    } else {
      noFill();
    }
    ellipse(sx, sy, r * 2, r * 2);

    noStroke();
    fill(spot.solved ? 255 : color(194, 65, 12));
    textSize(11);
    textStyle(BOLD);
    textAlign(CENTER, CENTER);
    text(String(spot.id), sx, sy + 0.5);
    pop();
  });
}

function drawTopLeftQuizProgress() {
  if (typeof quizSpotsData === 'undefined' || !Array.isArray(quizSpotsData)) return;

  const solvedCount = quizSpotsData.filter(s => s.solved).length;
  const totalCount = quizSpotsData.length;
  const allDone = solvedCount === totalCount;
  const onlineCount = (typeof remotePlayers !== 'undefined' ? Object.keys(remotePlayers).length : 0) + 1;

  push();
  fill(255, 255, 255, 235);
  stroke(249, 115, 22);
  strokeWeight(2);
  rect(16, 16, allDone ? 285 : 240, allDone ? 88 : 64, 12);

  noStroke();
  fill(15, 23, 42);
  textSize(14);
  textStyle(BOLD);
  textAlign(LEFT, CENTER);

  let marks = '';
  for (let i = 0; i < totalCount; i++) {
    marks += quizSpotsData[i].solved ? '✓ ' : '○ ';
  }
  text(`集章進度 ${solvedCount}/${totalCount}：${marks}`, 28, 36);

  fill(37, 99, 235);
  textSize(12);
  text(`🌐 全班伺服器在線人數：${onlineCount} 人`, 28, 58);

  if (allDone) {
    fill(22, 163, 74);
    textSize(13);
    text('🎉 恭喜全部 5 題猜謎答對，集章完成！', 28, 82);
  }
  pop();
}

function drawCharacterOverheadLabel(pos, nickname, chatText, isSelf) {
  const topWorldPos = new THREE.Vector3(pos.x, pos.y + 2.25, pos.z);
  topWorldPos.project(camera);

  if (topWorldPos.z > 1) return;

  const sx = (topWorldPos.x * 0.5 + 0.5) * width;
  const sy = (-topWorldPos.y * 0.5 + 0.5) * height;

  push();
  textSize(13);
  textStyle(BOLD);
  const labelW = textWidth(nickname) + 18;
  const labelH = 22;

  fill(isSelf ? color(15, 23, 42, 210) : color(30, 58, 138, 210));
  noStroke();
  rectMode(CENTER);
  rect(sx, sy, labelW, labelH, 11);

  fill(255);
  textAlign(CENTER, CENTER);
  text(nickname, sx, sy + 1);

  if (chatText) {
    textSize(12);
    textStyle(NORMAL);
    const chatW = textWidth(chatText) + 16;
    const chatH = 22;
    fill(255, 255, 255, 240);
    stroke(148, 163, 184);
    strokeWeight(1.5);
    rect(sx, sy - 26, chatW, chatH, 8);

    noStroke();
    fill(15, 23, 42);
    text(chatText, sx, sy - 25);
  }
  pop();
}

function updateCamera() {
  let clampedY = Math.max(0, Math.min(height, mouseY || 0));
  let currentFov = THREE.MathUtils.mapLinear(clampedY, 0, height || 1, 50, 20);
  camera.fov = currentFov;
  camera.updateProjectionMatrix();

  let fovRad = THREE.MathUtils.degToRad(camera.fov);
  let distance = viewSize / (2 * Math.tan(fovRad / 2));

  let offsetX = distance * Math.cos(camPitch) * Math.sin(camYaw);
  let offsetY = distance * Math.sin(camPitch);
  let offsetZ = distance * Math.cos(camPitch) * Math.cos(camYaw);

  camera.position.set(
    target.x + offsetX,
    target.y + offsetY,
    target.z + offsetZ
  );

  camera.lookAt(target);
}

function handlePlayerClickMove(clickX, clickY) {
  if (!gameStarted) return;

  if (typeof quizSpotsData !== 'undefined' && Array.isArray(quizSpotsData)) {
    for (let i = 0; i < quizSpotsData.length; i++) {
      const spot = quizSpotsData[i];
      const worldPos = new THREE.Vector3(spot.x, 1.56, spot.z).project(camera);
      if (worldPos.z <= 1) {
        const sx = (worldPos.x * 0.5 + 0.5) * width;
        const sy = (-worldPos.y * 0.5 + 0.5) * height;
        if (Math.hypot(clickX - sx, clickY - sy) <= 20) {
          if (typeof playerState !== 'undefined' && playerState && playerState.mesh) {
            const dist = Math.hypot(
              playerState.mesh.position.x - spot.x,
              playerState.mesh.position.z - spot.z
            );
            if (dist <= 2.3) {
              openQuizModal(spot);
              return;
            }
            const moveRes = setPlayerMoveTarget(spot.x, spot.z);
            if (moveRes.ok) {
              pendingQuizSpot = spot;
              showToast(`正在前往集章點 #${spot.id}（${spot.name}），抵達後即可猜謎！`);
            } else {
              showToast('請先走近該集章點附近才能進行猜謎！');
            }
          }
          return;
        }
      }
    }
  }

  pendingQuizSpot = null;

  if (typeof setPlayerMoveTarget !== 'function') return;

  pointerNDC.x = (clickX / windowWidth) * 2 - 1;
  pointerNDC.y = -(clickY / windowHeight) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);

  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
  const hitPoint = new THREE.Vector3();
  const intersected = raycaster.ray.intersectPlane(groundPlane, hitPoint);

  if (intersected) {
    const result = setPlayerMoveTarget(hitPoint.x, hitPoint.z);
    if (!result.ok && result.reason) {
      showToast(result.reason);
    }
  }
}

function mousePressed(event) {
  if (!gameStarted || activeQuizSpot) return;
  if (event && event.target && event.target.tagName !== 'CANVAS') return;

  if (mouseButton === LEFT) {
    isDragging = true;
    hasDragged = false;
    prevMouseX = mouseX;
    prevMouseY = mouseY;
    pressStartX = mouseX;
    pressStartY = mouseY;
  }
}

function mouseDragged() {
  if (!gameStarted || activeQuizSpot) return;

  if (isDragging) {
    let deltaX = mouseX - prevMouseX;
    let deltaY = mouseY - prevMouseY;

    if (Math.hypot(mouseX - pressStartX, mouseY - pressStartY) > 5) {
      hasDragged = true;
    }

    camYaw -= deltaX * 0.008;
    camPitch += deltaY * 0.008;

    let minPitch = THREE.MathUtils.degToRad(15);
    let maxPitch = THREE.MathUtils.degToRad(85);
    camPitch = Math.max(minPitch, Math.min(maxPitch, camPitch));

    prevMouseX = mouseX;
    prevMouseY = mouseY;
  }
}

function mouseReleased() {
  if (!gameStarted || activeQuizSpot) return;

  if (isDragging && mouseButton === LEFT && !hasDragged) {
    handlePlayerClickMove(mouseX, mouseY);
  }

  isDragging = false;
  hasDragged = false;
}

function mouseWheel(event) {
  if (!gameStarted || activeQuizSpot) return true;

  viewSize += event.delta * 0.03;
  viewSize = Math.max(20, Math.min(135, viewSize));
  return false;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (camera && renderer) {
    camera.aspect = windowWidth / windowHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(windowWidth, windowHeight);
  }
}