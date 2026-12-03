const canvas = document.getElementById('fireworksCanvas');
const ctx = canvas.getContext('2d');
const autoBtn = document.getElementById('auto-btn');

// 设置画布尺寸
let width, height;
function resize() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// === 音频合成 ===
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx = new AudioContext();

function playSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === 'launch') {
    // 升空声 (咻~)
    osc.type = 'sine';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.5);
    gainNode.gain.setValueAtTime(0.05, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.5);
  } else if (type === 'explode') {
    // 爆炸声 (砰!)
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(20, now + 0.3);
    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

// === 全局变量 ===
const particles = []; // 爆炸后的粒子
const rockets = [];   // 升空中的火箭
const gravity = 0.05; // 重力
const friction = 0.98;// 空气阻力
const colors = ['#ff4757', '#feca57', '#1dd1a1', '#48dbfb', '#a29bfe', '#ff9ff3'];

// 随机数生成器
function rand(min, max) { return Math.random() * (max - min) + min; }
// 随机颜色
function randomColor() { return colors[Math.floor(Math.random() * colors.length)]; }

// === 火箭类 (升空阶段) ===
class Rocket {
  constructor(x, y, targetX, targetY) {
    this.x = x;
    this.y = y;
    this.targetX = targetX;
    this.targetY = targetY;
    
    // 计算速度
    const dx = targetX - x;
    const dy = targetY - y;
    const distance = Math.hypot(dx, dy);
    const speed = rand(8, 12);
    
    this.vx = (dx / distance) * speed;
    this.vy = (dy / distance) * speed;
    
    this.color = randomColor();
    this.trail = [];
    this.isDead = false;
  }

  update() {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 5) this.trail.shift();

    this.x += this.vx;
    this.y += this.vy;

    // 到达目标附近或者开始下落，就爆炸
    if (this.y <= this.targetY || this.vy >= 0) {
      this.isDead = true;
      createExplosion(this.x, this.y, this.color);
      playSound('explode');
      
      // 偶尔触发屏幕震动
      if (Math.random() < 0.3) {
        document.body.classList.add('shake');
        setTimeout(() => document.body.classList.remove('shake'), 150);
      }
    }
  }

  draw() {
    // 画拖尾
    ctx.beginPath();
    ctx.moveTo(this.trail[0].x, this.trail[0].y);
    for (let i = 1; i < this.trail.length; i++) {
      ctx.lineTo(this.trail[i].x, this.trail[i].y);
    }
    ctx.lineTo(this.x, this.y);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// === 爆炸粒子类 (散射阶段) ===
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    // 球面坐标系随机散开
    const angle = rand(0, Math.PI * 2);
    const speed = rand(2, 8);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    
    this.color = color;
    this.alpha = 1;
    this.decay = rand(0.01, 0.03); // 消亡速度
    this.gravity = gravity;
  }

  update() {
    this.vx *= friction;
    this.vy *= friction;
    this.vy += this.gravity;
    this.x += this.vx;
    this.y += this.vy;
    this.alpha -= this.decay;
  }

  draw() {
    ctx.beginPath();
    ctx.arc(this.x, this.y, rand(1, 3), 0, Math.PI * 2);
    // 使用 rgba 控制透明度
    ctx.fillStyle = this.color;
    ctx.globalAlpha = this.alpha;
    ctx.fill();
    // 开启发光效果 (核心视觉炸裂点)
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
  }
}

// === 生成爆炸 ===
function createExplosion(x, y, baseColor) {
  const particleCount = rand(50, 100); // 爆炸粒子数量
  const isMultiColor = Math.random() > 0.6; // 40%的概率是双色混合

  for (let i = 0; i < particleCount; i++) {
    const color = isMultiColor ? randomColor() : baseColor;
    particles.push(new Particle(x, y, color));
  }
}

// === 发射火箭 ===
function launchRocket(startX, startY) {
  // 目标是屏幕上半部分的随机位置
  const targetX = rand(width * 0.1, width * 0.9);
  const targetY = rand(height * 0.1, height * 0.5);
  
  rockets.push(new Rocket(startX, startY, targetX, targetY));
  playSound('launch');
}

// === 动画主循环 ===
function animate() {
  // 使用 rgba 制造拖影效果 (擦除时保留一点残影)
  ctx.fillStyle = 'rgba(5, 5, 16, 0.2)';
  ctx.fillRect(0, 0, width, height);
  
  // 重置阴影
  ctx.shadowBlur = 0;

  // 更新和绘制火箭
  for (let i = rockets.length - 1; i >= 0; i--) {
    rockets[i].update();
    rockets[i].draw();
    if (rockets[i].isDead) rockets.splice(i, 1);
  }

  // 更新和绘制粒子
  for (let i = particles.length - 1; i >= 0; i--) {
    particles[i].update();
    particles[i].draw();
    if (particles[i].alpha <= 0) particles.splice(i, 1);
  }

  requestAnimationFrame(animate);
}
animate();

// === 交互事件 ===

// 鼠标/手指点击发射
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  launchRocket(e.clientX, height); // 从底部发射
});

// 滑动连续发射（限制频率）
let lastMoveTime = 0;
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons !== 1 && e.pointerType === 'mouse') return; // 鼠标必须按住
  const now = Date.now();
  if (now - lastMoveTime > 100) { // 每 100ms 才能发射一发
    launchRocket(e.clientX, height);
    lastMoveTime = now;
  }
});

// === 自动放烟花模式 ===
let autoInterval = null;
autoBtn.addEventListener('click', () => {
  if (autoInterval) {
    clearInterval(autoInterval);
    autoInterval = null;
    autoBtn.innerText = '开启自动放烟花 🎇';
    autoBtn.classList.remove('active');
  } else {
    autoBtn.innerText = '停止自动播放 ⏸';
    autoBtn.classList.add('active');
    // 每 600 毫秒自动发射一发
    autoInterval = setInterval(() => {
      launchRocket(rand(width * 0.2, width * 0.8), height);
    }, 600);
  }
});

// 页面一打开先来一发惊喜
setTimeout(() => launchRocket(width / 2, height), 500);
