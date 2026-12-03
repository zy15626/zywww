const sandbag = document.getElementById('sandbag');
const sandbagSystem = document.getElementById('sandbag-system');
const faceEl = document.getElementById('face');
const comboEl = document.getElementById('combo');
const totalDmgEl = document.getElementById('total-dmg');

// 状态变量
let combo = 0;
let totalDmg = 0;
let hitTimer = null;
let canSpeak = true;

// 音频上下文
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContext();

// 表情库
const facesNormal = ['😐', '😑', '🙄', '😶'];
const facesHurt = ['😵', '😫', '🤕', '😭'];
const facesAngry = ['😡', '🤬', '👿', '🤯'];
const facesDead = ['💀', '😵‍💫', '👻'];

// 语音台词库
const voiceLines = [
  "哎哟", "别打了", "痛痛痛", "大哥饶命", "我错了", 
  "再打我还手了", "轻点轻点", "啊！", "救命啊", "呜呜呜",
  "不讲武德", "别打脸", "我裂开了"
];

// 🥊 核心音效合成
function playSound(type) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  
  if (type === 'hit') {
    // 沉闷的击打声
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.1);
    gainNode.gain.setValueAtTime(0.6, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'miss') {
    // 打空的破空声
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.1);
    gainNode.gain.setValueAtTime(0.2, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

// 🗣️ 语音吐槽系统
function speak(text) {
  if (!canSpeak || !('speechSynthesis' in window)) return;
  canSpeak = false;
  
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 1.2;
  utterance.pitch = Math.random() > 0.5 ? 1.5 : 0.8; // 随机高音惨叫或低音哀嚎
  
  utterance.onend = () => {
    // 语音冷却时间，防止鬼畜重叠
    setTimeout(() => { canSpeak = true; }, 300);
  };
  
  window.speechSynthesis.speak(utterance);
}

// 飘字特效
function showFloatText(x, y, text, color, fontSize = '36px') {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.innerText = text;
  el.style.color = color;
  el.style.fontSize = fontSize;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 800);
}

// 打击特效
function showHitEffect(x, y, isCrit = false) {
  const effects = isCrit ? ['💥', '🌋', '⚡'] : ['💢', '✨', '💫', '🥊'];
  const el = document.createElement('div');
  el.className = 'hit-effect';
  el.innerText = effects[Math.floor(Math.random() * effects.length)];
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 400);
}

// 🥊 核心攻击逻辑
function attack(e) {
  const rect = sandbag.getBoundingClientRect();
  const clickX = e.clientX || (rect.left + rect.width / 2);
  const clickY = e.clientY || (rect.top + rect.height / 2);

  // 判断是否打中沙包
  const isHit = (
    e.clientX >= rect.left && e.clientX <= rect.right &&
    e.clientY >= rect.top && e.clientY <= rect.bottom
  );

  if (isHit) {
    // --- 打中了 ---
    combo++;
    const isCrit = Math.random() < 0.2; // 20%概率暴击
    const dmg = isCrit ? Math.floor(Math.random() * 2000) + 1000 : Math.floor(Math.random() * 200) + 100;
    
    totalDmg += dmg;
    comboEl.innerText = combo;
    totalDmgEl.innerText = totalDmg;

    playSound('hit');
    showFloatText(clickX, clickY, isCrit ? `暴击 -${dmg}` : `-${dmg}`, isCrit ? '#ff4757' : '#feca57', isCrit ? '48px' : '36px');
    showHitEffect(clickX, clickY, isCrit);

    // 屏幕震动 (暴击震得更猛)
    document.body.classList.add('screen-shake');
    if (isCrit) {
      setTimeout(() => document.body.classList.remove('screen-shake'), 300);
    } else {
      setTimeout(() => document.body.classList.remove('screen-shake'), 200);
    }

    // === 物理惯性倾斜 ===
    // 根据点击位置相对于沙包中心点的X轴偏差，决定往哪边歪
    const centerX = rect.left + rect.width / 2;
    const offsetX = clickX - centerX;
    // 算出倾斜角度 (最多倾斜 ±35度)
    let angle = (offsetX / (rect.width / 2)) * 35;
    
    // 如果连击超过10，给一个随机的混乱摇晃
    if (combo > 10) angle += (Math.random() - 0.5) * 30;

    // 沙包系统整体倾斜，产生荡秋千的感觉
    sandbagSystem.style.transform = `rotate(${angle}deg)`;
    // 绳子拉伸
    sandbagSystem.querySelector('.rope-container').style.transform = `scaleY(1.1)`;

    // 沙包本体受挤压变形 (暴力变形)
    sandbag.style.transform = `scale(${1 + Math.random() * 0.2}, ${0.7 + Math.random() * 0.1})`;
    sandbag.classList.add('hit');

    // 表情与语音逻辑
    if (combo > 30) {
      faceEl.innerText = facesDead[Math.floor(Math.random() * facesDead.length)];
    } else if (combo > 15) {
      faceEl.innerText = facesAngry[Math.floor(Math.random() * facesAngry.length)];
      if (Math.random() < 0.1) speak("我和你拼了");
    } else if (combo > 5) {
      faceEl.innerText = facesHurt[Math.floor(Math.random() * facesHurt.length)];
    } else {
      faceEl.innerText = facesHurt[Math.floor(Math.random() * facesHurt.length)];
    }

    // 随机触发语音惨叫
    if (Math.random() < 0.25 && combo <= 15) {
      speak(voiceLines[Math.floor(Math.random() * voiceLines.length)]);
    }

    // 连击重置计时器 (1.5秒不打，连击清零)
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => {
      combo = 0;
      comboEl.innerText = combo;
      if (combo <= 30) faceEl.innerText = facesNormal[Math.floor(Math.random() * facesNormal.length)];
    }, 1500);

  } else {
    // --- 打偏了 (点到了空白) ---
    playSound('miss');
    showFloatText(clickX, clickY, 'MISS', '#636e72', '24px');
    // 打偏了会打断连击
    combo = 0;
    comboEl.innerText = combo;
  }
}

// 恢复沙包的弹性动画
function recover() {
  // 松开后，利用 CSS 的 cubic-bezier 回弹回原状
  sandbag.classList.remove('hit');
  sandbag.style.transform = ``; // 清除内联形变，回到 CSS 默认值
  sandbagSystem.style.transform = `rotate(0deg)`;
  sandbagSystem.querySelector('.rope-container').style.transform = `scaleY(1)`;
  
  // 恢复表情
  if (combo <= 30) {
    setTimeout(() => {
      faceEl.innerText = facesNormal[Math.floor(Math.random() * facesNormal.length)];
    }, 150);
  }
}

// 事件绑定
sandbag.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  attack(e);
});

// 鼠标/手指抬起时恢复沙包形状
window.addEventListener('pointerup', recover);
// 鼠标/手指滑出窗口时也要恢复
window.addEventListener('pointerleave', recover);

// 点击屏幕空白区域（打空）
document.body.addEventListener('pointerdown', (e) => {
  if (e.target === sandbag || sandbag.contains(e.target)) return;
  attack(e); // attack 函数里会判断是不是打中，打不中就走 MISS 逻辑
});

// 初始化时随机一个表情
faceEl.innerText = facesNormal[Math.floor(Math.random() * facesNormal.length)];