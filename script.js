// script.js
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// --- DOM Elements ---
const energyBar = document.getElementById('energy-bar');
const energyLabel = document.getElementById('energy-label');
const scoreEl = document.getElementById('score');
const waveEl = document.getElementById('wave');
const baseHpEl = document.getElementById('base-hp');
const hpBar = document.getElementById('hp-bar');
const overlayContent = document.getElementById('overlay-content');
const startBtn = document.getElementById('start-btn');
// Hapus referensi ke streakTextElement

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener('resize', resize);

// --- Konstanta Fisika & Game ---
const MAX_VOLTAGE = 100;
const COIL_INNER = 70;
const COIL_OUTER = 130;
const BASE_FOLLOW_SPEED = 0.25;
const ENEMY_BASE_SPAWN = 2000;
const BULLET_SPEED = 6;
const BULLET_COST = 15;
const BULLET_RELOAD_TIME = 150;
const BASE_RADIUS = 30;
const TURRET_ROT_SPEED = 0.04;
const CAPACITANCE = 0.5;
const RESISTANCE = 0.8;
const BASE_HP = 100;

let centerX = canvas.width / 2;
let centerY = canvas.height / 2;

// --- State Fisika ---
let voltage = 0;
let current = 0;
let prevFlux = 0;
let lastFluxTime = 0;

let targetX = centerX + 200;
let targetY = centerY;
let magnetX = targetX;
let magnetY = targetY;
let magnetVX = 0;
let magnetVY = 0;

let enemies = [];
let bullets = [];
let sparks = [];
let explosions = [];
let lastSpawn = 0;
let spawnInterval = ENEMY_BASE_SPAWN;
let score = 0;
let wave = 1;
let baseHP = BASE_HP;

let turretAngle = -Math.PI / 2;

let lastTime = 0;
let gameRunning = false;
let gameOver = false;

let keyLeft = false;
let keyRight = false;
let fireReady = true;
let lastFireTime = 0;

// --- Input ---
window.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  targetX = e.clientX - rect.left;
  targetY = e.clientY - rect.top;
});

window.addEventListener('touchmove', (e) => {
  e.preventDefault();
  const t = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  targetX = t.clientX - rect.left;
  targetY = t.clientY - rect.top;
}, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keyLeft = true;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keyRight = true;
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!gameRunning) {
      startGame();
    } else {
      tryFire();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keyLeft = false;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keyRight = false;
  }
});

startBtn.addEventListener('click', startGame);

function startGame() {
  voltage = 0;
  current = 0;
  prevFlux = 0;
  score = 0;
  wave = 1;
  baseHP = BASE_HP;
  enemies = [];
  bullets = [];
  sparks = [];
  explosions = [];
  lastSpawn = performance.now();
  spawnInterval = ENEMY_BASE_SPAWN;
  gameRunning = true;
  gameOver = false;
  overlayContent.classList.remove('visible');
  lastTime = performance.now();
  centerX = canvas.width / 2;
  centerY = canvas.height / 2;
  magnetX = centerX + 200;
  magnetY = centerY;
  targetX = magnetX;
  targetY = magnetY;
  turretAngle = -Math.PI / 2;
  fireReady = true;
  lastFireTime = 0;
  magnetVX = 0;
  magnetVY = 0;
  requestAnimationFrame(loop);
}

function endGame() {
  gameRunning = false;
  gameOver = true;
  overlayContent.querySelector('h1').textContent = 'Benteng Runtuh!';
  overlayContent.querySelector('p').textContent =
    'Kornel gendut memakan snack kamu. Kamu menembak jatuh ' + score + ' musuh.';
  overlayContent.querySelector('.hint').textContent =
    'Coba gerakkan magnet lebih cepat dan stabil untuk mengisi kapasitor. Atur tembakanmu.';
  overlayContent.classList.add('visible');
}

// --- Fungsi Fisika ---
function computeFlux(x, y) {
  const dx = x - centerX;
  const dy = y - centerY;
  const r = Math.hypot(dx, dy);
  if (r < COIL_INNER || r > COIL_OUTER) {
    return 0;
  }
  const t = (r - COIL_INNER) / (COIL_OUTER - COIL_INNER);
  const profile = 1 - Math.pow(2 * t - 1, 2);
  return profile;
}

function updatePhysics(dt) {
  const currentTime = performance.now();
  const flux = computeFlux(magnetX, magnetY);

  if (lastFluxTime > 0) {
    const dFlux = flux - prevFlux;
    const deltaTimeMs = currentTime - lastFluxTime;
    const deltaTimeSec = deltaTimeMs / 1000;
    if (deltaTimeSec > 0) {
      const fluxRate = dFlux / deltaTimeSec;
      const emf = -50 * fluxRate;
      current = emf / RESISTANCE;

      const dV = (current / CAPACITANCE) * (dt / 60);
      voltage = Math.max(0, Math.min(MAX_VOLTAGE, voltage + dV));
    }
  }

  prevFlux = flux;
  lastFluxTime = currentTime;

  voltage *= (1 - 0.0005 * dt);
  voltage = Math.max(0, voltage);
}

// --- Musuh & Peluru ---
function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  let x, y;
  const speedBase = 0.8 + (wave * 0.15);
  const speed = speedBase + Math.random() * 0.2;

  if (side === 0) { x = Math.random() * canvas.width; y = -30; }
  else if (side === 1) { x = canvas.width + 30; y = Math.random() * canvas.height; }
  else if (side === 2) { x = Math.random() * canvas.width; y = canvas.height + 30; }
  else { x = -30; y = Math.random() * canvas.height; }

  const angle = Math.atan2(centerY - y, centerX - x);

  enemies.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: 14,
    hp: 1 + Math.floor(wave / 3)
  });
}

function tryFire() {
  const now = performance.now();
  if (voltage < BULLET_COST || !fireReady || (now - lastFireTime) < BULLET_RELOAD_TIME) return;

  const accuracyFactor = 1 - Math.min(0.3, (Math.abs(magnetVX) + Math.abs(magnetVY)) / 20);
  const shotAngle = turretAngle + (Math.random() - 0.5) * (1 - accuracyFactor) * 0.4;

  const startR = BASE_RADIUS + 8;
  const sx = centerX + Math.cos(shotAngle) * startR;
  const sy = centerY + Math.sin(shotAngle) * startR;

  bullets.push({
    x: sx,
    y: sy,
    vx: Math.cos(shotAngle) * BULLET_SPEED,
    vy: Math.sin(shotAngle) * BULLET_SPEED,
    r: 4
  });

  voltage = Math.max(0, voltage - BULLET_COST);
  lastFireTime = now;
  fireReady = false;
  setTimeout(() => fireReady = true, BULLET_RELOAD_TIME);

  for (let i = 0; i < 5; i++) {
    sparks.push({
      x: sx,
      y: sy,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      life: 10,
      r: Math.random() * 2 + 1
    });
  }
}

// --- Loop Utama ---
function loop(timestamp) {
  if (!gameRunning) return;
  const dt = (timestamp - lastTime) / 16.67;
  lastTime = timestamp;

  centerX = canvas.width / 2;
  centerY = canvas.height / 2;

  const oldMagnetVX = magnetVX;
  const oldMagnetVY = magnetVY;
  magnetVX = (targetX - magnetX) * 0.1 * dt;
  magnetVY = (targetY - magnetY) * 0.1 * dt;
  magnetVX = (magnetVX + oldMagnetVX) / 2;
  magnetVY = (magnetVY + oldMagnetVY) / 2;

  const heaviness = Math.abs(current) / 10;
  const effectiveSpeed = BASE_FOLLOW_SPEED * (0.2 + 0.8 * (1 / (1 + heaviness)));
  magnetX += (targetX - magnetX) * effectiveSpeed * dt;
  magnetY += (targetY - magnetY) * effectiveSpeed * dt;

  if (keyLeft) turretAngle -= TURRET_ROT_SPEED * dt;
  if (keyRight) turretAngle += TURRET_ROT_SPEED * dt;
  const twoPi = Math.PI * 2;
  if (turretAngle < 0) turretAngle += twoPi;
  if (turretAngle >= twoPi) turretAngle -= twoPi;

  updatePhysics(dt);

  enemies.forEach(e => {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  });

  if (timestamp - lastSpawn > spawnInterval) {
    spawnEnemy();
    lastSpawn = timestamp;
    spawnInterval = Math.max(600, ENEMY_BASE_SPAWN - wave * 50);
  }

  bullets.forEach(b => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  });

  sparks = sparks.filter(s => {
    s.x += s.vx;
    s.y += s.vy;
    s.life--;
    return s.life > 0;
  });
  explosions = explosions.filter(e => {
    e.life--;
    return e.life > 0;
  });

  bullets = bullets.filter(b => {
    let alive = true;
    enemies = enemies.filter(e => {
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < e.r + b.r) {
        alive = false;
        e.hp--;
        if (e.hp <= 0) {
          score++;
          if (score % 10 === 0) wave++;
          explosions.push({x: e.x, y: e.y, life: 20});
          // Hapus pemanggilan updateStreak()
        }
        return e.hp > 0;
      }
      return true;
    });
    return alive && b.x > -50 && b.x < canvas.width + 50 && b.y > -50 && b.y < canvas.height + 50;
  });

  for (const e of enemies) {
    const dx = e.x - centerX;
    const dy = e.y - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist < BASE_RADIUS + e.r) {
      baseHP -= 10;
      baseHpEl.textContent = baseHP;
      hpBar.style.width = (baseHP / BASE_HP * 100) + '%';
      enemies = enemies.filter(en => en !== e);
      if (baseHP <= 0) {
        endGame();
        break;
      }
    }
  }

  draw();

  if (!gameOver) {
    requestAnimationFrame(loop);
  }
}

// --- Render ---
function drawCoil() {
  const gradBg = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, COIL_OUTER * 2);
  gradBg.addColorStop(0, '#020617');
  gradBg.addColorStop(1, '#020617');
  ctx.fillStyle = gradBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.strokeStyle = 'rgba(59,130,246,0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 / 8) * i;
    const r1 = 20;
    const r2 = COIL_OUTER + 60;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
    ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(centerX, centerY, COIL_OUTER, 0, Math.PI * 2);
  ctx.arc(centerX, centerY, COIL_INNER, 0, Math.PI * 2, true);
  ctx.closePath();
  const coilGrad = ctx.createLinearGradient(
    centerX - COIL_OUTER, centerY - COIL_OUTER,
    centerX + COIL_OUTER, centerY + COIL_OUTER
  );
  coilGrad.addColorStop(0, 'rgba(59,130,246,0.95)');
  coilGrad.addColorStop(1, 'rgba(56,189,248,0.95)');
  ctx.fillStyle = coilGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(centerX, centerY, (COIL_INNER + COIL_OUTER) / 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(191,219,254,0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawBaseAndTurret() {
  ctx.beginPath();
  ctx.arc(centerX, centerY, BASE_RADIUS, 0, Math.PI * 2);
  const baseGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, BASE_RADIUS);
  baseGrad.addColorStop(0, '#0f172a');
  baseGrad.addColorStop(1, '#020617');
  ctx.fillStyle = baseGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,163,184,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const barrelLen = 30;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.lineTo(centerX + Math.cos(turretAngle) * barrelLen, centerY + Math.sin(turretAngle) * barrelLen);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.stroke();

  const lampRadius = 6;
  const lampX = centerX;
  const lampY = centerY - BASE_RADIUS - 16;
  ctx.beginPath();
  ctx.arc(lampX, lampY, lampRadius, 0, Math.PI * 2);
  const lampColor = voltage > 70 ? '#22c55e' : voltage > 30 ? '#eab308' : '#ef4444';
  ctx.fillStyle = lampColor;
  ctx.fill();
  ctx.shadowColor = lampColor;
  ctx.shadowBlur = 15;
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawMagnet() {
  const dx = magnetX - centerX;
  const dy = magnetY - centerY;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  const magLength = 40;
  const backX = magnetX - nx * magLength / 2;
  const backY = magnetY - ny * magLength / 2;
  const frontX = magnetX + nx * magLength / 2;
  const frontY = magnetY + ny * magLength / 2;

  ctx.lineWidth = 6;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(backX, backY);
  ctx.lineTo(magnetX, magnetY);
  ctx.strokeStyle = '#3b82f6';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(magnetX, magnetY);
  ctx.lineTo(frontX, frontY);
  ctx.strokeStyle = '#ef4444';
  ctx.stroke();

  const flux = computeFlux(magnetX, magnetY);
  if (flux > 0) {
    const aura = 10 + flux * 25;
    ctx.beginPath();
    ctx.arc(magnetX, magnetY, aura, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(96,165,250,0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawEnemies() {
  enemies.forEach(e => {
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fillStyle = '#f87171';
    ctx.fill();
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

function drawBullets() {
  bullets.forEach(b => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = '#a5b4fc';
    ctx.fill();
  });
}

function drawEffects() {
  sparks.forEach(s => {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(165, 180, 252, ${s.life / 10})`;
    ctx.fill();
  });

  explosions.forEach(e => {
    const radius = (20 - e.life) * 0.8;
    const alpha = e.life / 20;
    ctx.beginPath();
    ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, radius);
    grad.addColorStop(0, `rgba(251, 191, 36, ${alpha})`);
    grad.addColorStop(1, `rgba(239, 68, 68, 0)`);
    ctx.fillStyle = grad;
    ctx.fill();
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCoil();
  drawBaseAndTurret();
  drawEnemies();
  drawBullets();
  drawEffects();
  drawMagnet();

  const voltageRatio = voltage / MAX_VOLTAGE;
  energyBar.style.transform = 'scaleX(' + voltageRatio.toFixed(3) + ')';
  energyLabel.textContent = 'Tegangan: ' + voltage.toFixed(1) + 'V';
  scoreEl.textContent = score;
  waveEl.textContent = wave;
  baseHpEl.textContent = baseHP;
}

// Tampilkan overlay awal
overlayContent.classList.add('visible');