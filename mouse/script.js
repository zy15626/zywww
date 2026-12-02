// === 配置参数 ===
const GAME_TIME = 30; // 游戏时间 30 秒
const MOLE_TYPES = [
  { type: 'normal', score: 10, icon: '🐹', weight: 6 },
  { type: 'golden', score: 30, icon: '✨', weight: 2 },
  { type: 'bomb', score: -20, icon: '💣', weight: 2 }
];

// === DOM 元素 ===
const grid = document.getElementById('grid');
const holes = document.querySelectorAll('.hole');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time');
const startBtn = document.getElementById('start-btn');
const comboEl = document.getElementById('combo-text');

// === 状态变量 ===
let score = 0;
let timeLeft = GAME_TIME;
let isPlaying = false;
let combo = 1;
let lastHitTime = 0;
let timerId = null;
let spawnTimeout = null;

// === 音频合成 (不需要外部文件) ===
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

function playSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  
  const now = audioCtx.currentTime;
  
  if (type === 'hit') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.1);
    gainNode.gain.setValueAtTime(0.5, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'golden') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.setValueAtTime(800, now + 0.1);
    osc.frequency.setValueAtTime(1200, now + 0.2);
    gainNode.gain.setValueAtTime(0.5, now);
    gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === 'bomb') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
    gainNode.gain.setValueAtTime(0.8, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

// === 游戏逻辑 ===

// 随机获取地鼠种类（按权重）
function getRandomMole() {
  const totalWeight = MOLE_TYPES.reduce((sum, item) => sum + item.weight, 0);
  let random = Math.random() * totalWeight;
  for (const item of MOLE_TYPES) {
    if (random < item.weight) return item;
    random -= item.weight;
  }
  return MOLE_TYPES[0];
}

// 在随机洞里生成地鼠
function spawnMole() {
  if (!isPlaying) return;

  // 找到所有没钻出地鼠的洞
  const emptyHoles = Array.from(holes).filter(hole => !hole.classList.contains('up'));
  if (emptyHoles.length === 0) return;

  const hole = emptyHoles[Math.floor(Math.random() * emptyHoles.length)];
  const moleData = getRandomMole();
  
  // 创建地鼠元素
  const mole = document.createElement('div');
  mole.className = `mole ${moleData.type}`;
  mole.innerText = moleData.icon;
  
  // 绑定点击事件
  mole.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // 防止手机端双击放大
    if (!hole.classList.contains('up') || mole.classList.contains('hit')) return;

    handleHit(hole, mole, moleData);
  });

  hole.appendChild(mole);

  // 让地鼠钻出来
  setTimeout(() => hole.classList.add('up'), 10);

  // 地鼠停留时间 (金地鼠跑得快一点)
  const upTime = moleData.type === 'golden' ? 800 : 1200;

  // 自动缩回
  const hideTimeout = setTimeout(() => {
    if (hole.classList.contains('up')) {
      hole.classList.remove('up');
      setTimeout(() => mole.remove(), 200); // 等动画结束再移除
      // 如果没打中，连击中断
      resetCombo();
    }
  }, upTime);

  // 把定时器挂到元素上，以便打中时可以取消
  mole.dataset.timeoutId = hideTimeout;
}

// 处理敲击
function handleHit(hole, mole, data) {
  // 阻止多次敲击
  mole.classList.add('hit');
  
  // 清除隐藏定时器
  clearTimeout(mole.dataset.timeoutId);

  let actualScore = data.score;
  
  // 连击逻辑
  const now = Date.now();
  if (now - lastHitTime < 1000 && actualScore > 0) {
    combo++;
  } else if (actualScore > 0) {
    combo = 1;
  } else {
    // 打到炸弹，连击中断
    combo = 1; 
  }
  lastHitTime = now;

  // 应用连击倍率
  if (actualScore > 0 && combo > 1) {
    actualScore = actualScore * combo;
    showCombo(combo);
  } else {
    showCombo(combo, true);
  }

  // 更新分数
  score += actualScore;
  if (score < 0) score = 0; // 分数不低于 0
  scoreEl.innerText = score;

  // 播放音效
  if (data.type === 'golden') playSound('golden');
  else if (data.type === 'bomb') playSound('bomb');
  else playSound('hit');

  // 显示飘分
  showFloatingText(hole, actualScore, data.type);

  // 特效与收缩
  hole.classList.remove('up');
  if (data.type === 'bomb') {
    document.body.classList.add('shake');
    setTimeout(() => document.body.classList.remove('shake'), 200);
    mole.style.background = '#fff'; // 炸弹闪白
  } else {
    mole.style.transform = 'scale(1.2)';
  }

  setTimeout(() => {
    mole.remove();
  }, 150);
}

// 显示连击文字
function showCombo(c, reset = false) {
  if (reset || c <= 1) {
    comboEl.classList.remove('active');
  } else {
    comboEl.innerText = `连击 x${c}`;
    comboEl.classList.add('active');
  }
}

function resetCombo() {
  combo = 1;
  showCombo(1, true);
}

// 飘分特效
function showFloatingText(hole, points, type) {
  const el = document.createElement('div');
  el.className = 'float-text';
  
  if (points > 0) {
    el.innerText = `+${points}`;
    el.style.color = type === 'golden' ? '#feca57' : '#1dd1a1';
  } else {
    el.innerText = `${points}`;
    el.style.color = '#ff6b6b';
  }

  // 定位到洞的位置
  const rect = hole.getBoundingClientRect();
  el.style.left = `${rect.left + rect.width / 2 - 15}px`;
  el.style.top = `${rect.top + rect.height / 2 - 15}px`;
  el.style.position = 'fixed';

  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

// === 游戏流程控制 ===

function startGame() {
  if (isPlaying) return;
  
  // 初始化
  score = 0;
  timeLeft = GAME_TIME;
  isPlaying = true;
  combo = 1;
  scoreEl.innerText = score;
  timeEl.innerText = timeLeft;
  startBtn.disabled = true;
  startBtn.innerText = '游戏进行中...';
  resetCombo();

  // 清空所有地鼠
  holes.forEach(h => {
    h.classList.remove('up');
    h.innerHTML = '';
  });

  // 倒计时
  timerId = setInterval(() => {
    timeLeft--;
    timeEl.innerText = timeLeft;
    
    // 随着时间推移，地鼠出来得越来越快
    if (timeLeft === 10) playSound('golden'); // 最后10秒提示音

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);

  // 循环生成地鼠
  function loopSpawn() {
    if (!isPlaying) return;
    spawnMole();
    
    // 动态生成速度：越往后越快
    let baseSpeed = 700;
    if (timeLeft < 15) baseSpeed = 500;
    if (timeLeft < 5) baseSpeed = 350;
    
    spawnTimeout = setTimeout(loopSpawn, baseSpeed + Math.random() * 300);
  }
  
  loopSpawn();
}

function endGame() {
  isPlaying = false;
  clearInterval(timerId);
  clearTimeout(spawnTimeout);
  
  // 收缩所有地鼠
  holes.forEach(h => {
    h.classList.remove('up');
    setTimeout(() => h.innerHTML = '', 200);
  });

  startBtn.disabled = false;
  startBtn.innerText = '再玩一次';
  
  // 结算弹窗 (简单用 alert 代替，真实项目可做自定义弹窗)
  setTimeout(() => {
    alert(`游戏结束！\n你的最终得分是: ${score} 分`);
  }, 300);
}

// 绑定按钮事件
startBtn.addEventListener('click', () => {
  // 用户交互后启动音频上下文 (浏览器安全限制)
  if (audioCtx.state === 'suspended') audioCtx.resume();
  startGame();
});