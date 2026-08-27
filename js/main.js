/* ============================================================
 * main.js —— 装机大冒险 · 闯关逻辑与交互
 * ============================================================ */

'use strict';

/* ---------- 状态管理（localStorage 保存进度） ---------- */
const STORE_KEY = 'pc-quest-progress-v1';
const SOUND_KEY = 'pc-quest-sound-v1';

const store = {
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return { completed: [], quizDone: {}, checks: {}, achievements: [], list: {} };
      const data = JSON.parse(raw);
      return {
        completed: Array.isArray(data.completed) ? data.completed : [],
        quizDone: data.quizDone || {},
        checks: data.checks || {},
        achievements: Array.isArray(data.achievements) ? data.achievements : [],
        list: data.list || {}
      };
    } catch (e) {
      return { completed: [], quizDone: {}, checks: {}, achievements: [], list: {} };
    }
  },
  save(state) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式忽略 */ }
  }
};

let state = store.load();

function saveState() { store.save(state); }

function isCompleted(id) { return state.completed.includes(id); }
function isUnlocked(level) {
  // 第一关永远解锁；其余需要前一关完成
  const idx = LEVELS.findIndex(l => l.id === level.id);
  if (idx <= 0) return true;
  return isCompleted(LEVELS[idx - 1].id);
}

/* ---------- 成就系统 ---------- */
let soundEnabled = true;
try { soundEnabled = localStorage.getItem(SOUND_KEY) !== 'off'; } catch (e) { /* ignore */ }

function saveSoundPref() {
  try { localStorage.setItem(SOUND_KEY, soundEnabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
}

/* Web Audio：合成 Steam 风格成就音效（无需音频文件） */
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    } catch (e) { return null; }
  }
  return audioCtx;
}
function playAchievementSound() {
  if (!soundEnabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    // 两个上行音符（模仿 Steam 成就音效的"叮——咚"）
    const notes = [659.25, 880]; // E5 → A5
    notes.forEach((freq, i) => {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
    // 高八度泛音，增加"清脆"感
    const oscH = ctx.createOscillator();
    const gainH = ctx.createGain();
    oscH.type = 'sine';
    oscH.frequency.value = 1760; // A6
    gainH.gain.setValueAtTime(0.0001, now + 0.26);
    gainH.gain.exponentialRampToValueAtTime(0.15, now + 0.28);
    gainH.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    oscH.connect(gainH).connect(ctx.destination);
    oscH.start(now + 0.26);
    oscH.stop(now + 0.6);
  } catch (e) { /* 静默失败 */ }
}

function isAchUnlocked(id) { return state.achievements.includes(id); }

function unlockAchievement(id) {
  if (isAchUnlocked(id)) return;
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return;
  state.achievements.push(id);
  saveState();
  showAchievementToast(ach);
  updateAchCount();
  if (achRoomOpen) renderAchRoom();
  // 全成就达成检测（除 ach_all 外的所有成就都解锁时触发）
  const others = ACHIEVEMENTS.filter(a => a.id !== 'ach_all');
  if (others.every(a => isAchUnlocked(a.id))) {
    unlockAchievement('ach_all');
  }
}

/* 成就弹窗队列（多个成就同时解锁时排队展示） */
const achToastQueue = [];
let achToastShowing = false;

function showAchievementToast(ach) {
  achToastQueue.push(ach);
  if (!achToastShowing) nextAchToast();
}

function nextAchToast() {
  if (!achToastQueue.length) { achToastShowing = false; return; }
  achToastShowing = true;
  const ach = achToastQueue.shift();
  const toast = $('#achToast');
  toast.hidden = false;
  toast.querySelector('.ach-toast-icon').textContent = ach.icon;
  $('#achToastName').textContent = ach.name;
  $('#achToastDesc').textContent = ach.desc;
  // 触发动画：重置再播放
  toast.classList.remove('show');
  void toast.offsetWidth;
  toast.classList.add('show');
  // 重置 "+1" 飘字动画
  const pop = $('#achToastPop');
  pop.classList.remove('anim');
  void pop.offsetWidth;
  pop.classList.add('anim');
  playAchievementSound();
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.hidden = true;
      achToastShowing = false;
      nextAchToast();
    }, 450);
  }, 3600);
}

/* 成就展览室 */
let achRoomOpen = false;

function renderAchRoom() {
  const unlocked = state.achievements.length;
  $('#achRoomSub').textContent = `已解锁 ${unlocked} / ${TOTAL_ACH}`;
  const grid = $('#achRoomGrid');
  grid.innerHTML = ACHIEVEMENTS.map(ach => {
    const got = isAchUnlocked(ach.id);
    return `
      <div class="ach-card ${got ? 'unlocked' : 'locked'}" data-ach="${ach.id}">
        <div class="ach-card-icon">${got ? ach.icon : '🔒'}</div>
        <div class="ach-card-name">${got ? esc(ach.name) : '？？？'}</div>
        <div class="ach-card-desc">${got ? esc(ach.desc) : '继续闯关解锁此成就'}</div>
      </div>`;
  }).join('');
}

function updateAchCount() {
  const badge = $('#achCountBadge');
  if (badge) badge.textContent = `${state.achievements.length}/${TOTAL_ACH}`;
  const roomSub = $('#achRoomSub');
  if (roomSub) roomSub.textContent = `已解锁 ${state.achievements.length} / ${TOTAL_ACH}`;
}

function openAchRoom() {
  achRoomOpen = true;
  renderAchRoom();
  updateAchCount();
  $('#achRoomOverlay').hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeAchRoom() {
  achRoomOpen = false;
  $('#achRoomOverlay').hidden = true;
  document.body.style.overflow = '';
}

/* ---------- DOM 引用 ---------- */
const $ = (sel) => document.querySelector(sel);
const heroView = $('#heroView');
const levelView = $('#levelView');
const modalOverlay = $('#modalOverlay');

/* ---------- 通用：转义 ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- 工具箱 ---------- */
let toolsOpen = false;
let budgetUse = 'game';
let budgetAmount = 8000;

function openTools(tab) {
  toolsOpen = true;
  $('#toolsOverlay').hidden = false;
  document.body.style.overflow = 'hidden';
  switchToolTab(tab || 'budget');
  renderBudgetTool();
  renderCheckTool();
  renderListTool();
}
function closeTools() {
  toolsOpen = false;
  $('#toolsOverlay').hidden = true;
  document.body.style.overflow = '';
}
function switchToolTab(tab) {
  document.querySelectorAll('.tool-tab').forEach(t => t.classList.toggle('active', t.dataset.tool === tab));
  ['budget', 'check', 'list'].forEach(id => {
    $('#pane-' + id).classList.toggle('active', id === tab);
  });
}

/* --- 预算分配计算器 --- */
function renderBudgetTool() {
  $('#pane-budget').innerHTML = `
    <div class="budget-tool">
      <div class="budget-row">
        <label for="budgetSlider">💰 总预算：</label>
        <input type="range" class="budget-slider" id="budgetSlider" min="3000" max="15000" step="500" value="${budgetAmount}">
        <span class="budget-val" id="budgetVal">¥${budgetAmount.toLocaleString('zh-CN')}</span>
      </div>
      <div class="budget-uses">
        ${Object.entries(BUDGET_PLANS).map(([key, p]) => `
          <button class="use-btn ${budgetUse === key ? 'active' : ''}" data-use="${key}">
            <span class="use-emoji">${p.emoji}</span>
            <span>
              <span class="use-name">${p.label}</span>
              <span class="use-desc">${p.desc}</span>
            </span>
          </button>`).join('')}
      </div>
      <div class="budget-out" id="budgetOut"></div>
    </div>`;
  const slider = $('#budgetSlider');
  slider.addEventListener('input', () => {
    budgetAmount = Number(slider.value);
    $('#budgetVal').textContent = '¥' + budgetAmount.toLocaleString('zh-CN');
    updateBudgetOut();
  });
  document.querySelectorAll('.use-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      budgetUse = btn.dataset.use;
      document.querySelectorAll('.use-btn').forEach(b => b.classList.toggle('active', b === btn));
      updateBudgetOut();
    });
  });
  updateBudgetOut();
}

function updateBudgetOut() {
  const plan = BUDGET_PLANS[budgetUse];
  if (!plan) return;
  const out = $('#budgetOut');
  if (!out) return;
  // 找出占比最高的配件（重点投入）
  const entries = Object.entries(plan.ratios);
  const maxRatio = Math.max(...entries.map(([, r]) => r));
  // 占比非零的配件
  const parts = entries.filter(([, r]) => r > 0);
  const totalRatio = parts.reduce((s, [, r]) => s + r, 0);
  // 按比例计算金额（最后一项取余数，保证总和 = 预算）
  let sum = 0;
  const rows = parts.map(([name, ratio], i) => {
    let amt;
    if (i === parts.length - 1) {
      amt = budgetAmount - sum;
    } else {
      amt = Math.round(budgetAmount * ratio / totalRatio / 10) * 10;
      sum += amt;
    }
    const pct = Math.round(ratio / totalRatio * 100);
    return { name, ratio, amt, pct, hot: ratio === maxRatio && ratio >= 30 };
  });
  out.innerHTML = `
    <div class="budget-tip"><strong>${plan.emoji} ${plan.label}方案：</strong>${plan.tip}</div>
    ${rows.map(r => `
      <div class="budget-item ${r.hot ? 'hot' : ''}">
        <span class="bi-name">${r.name}</span>
        <span class="bi-bar"><span class="bi-fill" style="width:${r.pct}%"></span></span>
        <span class="bi-amt">¥${r.amt.toLocaleString('zh-CN')}</span>
      </div>`).join('')}
    <div class="budget-tip">📌 说明：比例按"用途重要性"分配，仅供参考。预算越高，高端配件（显卡/CPU）占比可略上调；实际下单前用第 6 关的互动计算器选具体型号核对总价。</div>`;
}

/* --- 兼容性自查工具（与第 7 关共用勾选状态） --- */
function renderCheckTool() {
  const key = 'check_level7';
  const saved = state.checks[key] || [];
  $('#pane-check').innerHTML = `
    <div class="check-tool">
      <div class="check-tool-note">📋 下单付款前，逐项核对你的配置单。全部打勾 = 可以放心下单！勾选状态与第 7 关共享，会自动保存。</div>
      <div class="checklist">
        ${CHECKLIST_ITEMS.map((text, i) => `
          <div class="check-item ${saved.includes(i) ? 'checked' : ''}" data-check="${key}" data-idx="${i}">
            <span class="check-box">✓</span>
            <span class="check-text">${text}</span>
          </div>`).join('')}
      </div>
      <div class="check-progress">已确认 <span class="check-count">${saved.length}</span> / ${CHECKLIST_ITEMS.length} 项</div>
      <div class="check-done-box ${saved.length === CHECKLIST_ITEMS.length ? 'show' : ''}">🎉 全部通过！可以放心下单了，祝装机顺利！</div>
    </div>`;
  const wrap = $('#pane-check');
  wrap.querySelectorAll('.check-item').forEach(item => {
    item.addEventListener('click', () => {
      const idx = Number(item.dataset.idx);
      const saved2 = state.checks[key] || [];
      const pos = saved2.indexOf(idx);
      if (pos >= 0) saved2.splice(pos, 1); else saved2.push(idx);
      state.checks[key] = saved2;
      saveState();
      item.classList.toggle('checked', pos < 0);
      const box = wrap.querySelector('.check-count');
      const doneBox = wrap.querySelector('.check-done-box');
      if (box) box.textContent = saved2.length;
      if (doneBox) doneBox.classList.toggle('show', saved2.length === CHECKLIST_ITEMS.length);
      if (saved2.length === CHECKLIST_ITEMS.length) unlockAchievement('ach_check');
    });
  });
}

/* --- 我的装机清单 --- */
function renderListTool() {
  const list = state.list || {};
  $('#pane-list').innerHTML = `
    <div class="list-tool">
      <div class="check-tool-note">📝 边选边记！写下你选中的每个配件（名称 + 价格），自动计算总价，随时保存。全部定稿后点"导出 txt"下载到本地，购物时照着买就行。</div>
      <div class="list-rows">
        ${LIST_ITEMS.map(item => `
          <div class="list-row">
            <span class="lr-icon">${item.icon}</span>
            <span class="lr-label">${item.label}</span>
            <input class="lr-name" type="text" placeholder="型号名称…" value="${esc((list[item.key] && list[item.key].name) || '')}" data-list-name="${item.key}">
            <input class="lr-price" type="number" min="0" step="10" placeholder="价格(元)" value="${(list[item.key] && list[item.key].price) || ''}" data-list-price="${item.key}">
          </div>`).join('')}
      </div>
      <div class="list-total">💰 总价：<span class="lt-num" id="listTotal">¥0</span></div>
      <div class="list-actions">
        <button class="btn btn-primary" id="listSaveBtn">💾 保存清单</button>
        <button class="btn btn-gold" id="listExportBtn">📄 导出 txt 文件</button>
        <button class="btn btn-ghost" id="listClearBtn">🗑️ 清空</button>
      </div>
      <div class="list-save-hint" id="listHint"></div>
    </div>`;
  // 输入实时更新 total + 自动保存
  const calcTotal = () => {
    let total = 0;
    document.querySelectorAll('[data-list-price]').forEach(inp => {
      const v = Number(inp.value);
      if (!isNaN(v) && v > 0) total += v;
    });
    const el = $('#listTotal');
    if (el) el.textContent = '¥' + total.toLocaleString('zh-CN');
    return total;
  };
  const readList = () => {
    const data = {};
    LIST_ITEMS.forEach(item => {
      const nameEl = document.querySelector(`[data-list-name="${item.key}"]`);
      const priceEl = document.querySelector(`[data-list-price="${item.key}"]`);
      if (!nameEl || !priceEl) return;
      const name = nameEl.value.trim();
      const price = Number(priceEl.value) || 0;
      data[item.key] = { name, price };
    });
    return data;
  };
  const autoSave = () => {
    calcTotal();
    state.list = readList();
    saveState();
  };
  document.querySelectorAll('[data-list-name], [data-list-price]').forEach(inp => {
    inp.addEventListener('input', autoSave);
  });
  $('#listSaveBtn').addEventListener('click', () => {
    state.list = readList();
    saveState();
    const hint = $('#listHint');
    hint.textContent = '✅ 已保存到浏览器本地（其实每次输入都在自动保存，放心关页面！）。';
    hint.style.color = '#3e7d6a';
    setTimeout(() => { hint.textContent = ''; }, 3000);
  });
  $('#listExportBtn').addEventListener('click', () => {
    const data = readList();
    const lines = [];
    lines.push('══════════════════════════════');
    lines.push('    🖥️ 我的装机清单');
    lines.push('    导出时间：' + new Date().toLocaleString('zh-CN'));
    lines.push('══════════════════════════════');
    let total = 0;
    LIST_ITEMS.forEach(item => {
      const d = data[item.key];
      if (d && (d.name || d.price > 0)) {
        const priceStr = d.price > 0 ? '¥' + d.price.toLocaleString('zh-CN') : '待定';
        lines.push(`【${item.label}】${d.name || '（未填写）'}  ${priceStr}`);
        total += d.price || 0;
      }
    });
    lines.push('──────────────────────────────');
    lines.push('💰 合计：¥' + total.toLocaleString('zh-CN'));
    lines.push('──────────────────────────────');
    lines.push('提示：价格以电商实际售价为准。');
    const text = lines.join('\r\n');
    const blob = new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '我的装机清单.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    const hint = $('#listHint');
    hint.textContent = '📄 已导出 txt 文件（UTF-8，用记事本/任意文本编辑器打开）。';
    hint.style.color = '#a87f33';
    setTimeout(() => { hint.textContent = ''; }, 3000);
  });
  $('#listClearBtn').addEventListener('click', () => {
    if (!confirm('确定清空装机清单吗？')) return;
    LIST_ITEMS.forEach(item => {
      const n = document.querySelector(`[data-list-name="${item.key}"]`);
      const p = document.querySelector(`[data-list-price="${item.key}"]`);
      if (n) n.value = '';
      if (p) p.value = '';
    });
    state.list = {};
    saveState();
    calcTotal();
  });
  calcTotal();
}
/* ---------- 渲染：关卡地图 ---------- */
function renderMap() {
  const wrap = $('#mapLevels');
  wrap.innerHTML = LEVELS.map(lv => {
    const done = isCompleted(lv.id);
    const unlocked = isUnlocked(lv);
    const isCur = currentLevelId === lv.id;
    const status = done ? '✅' : (unlocked ? '🔓' : '🔒');
    return `
      <button class="map-level ${isCur ? 'current' : ''}" data-go="${lv.id}" ${unlocked ? '' : 'disabled'}>
        <span class="ml-icon">${lv.icon}</span>
        <span>
          <span class="ml-num">关卡 ${lv.num} ${done ? '· 已通关' : ''}</span><br>
          <span class="ml-title">${esc(lv.title)}</span><br>
          <span class="ml-desc">${esc(lv.shortDesc || '')}</span>
        </span>
        <span class="ml-status">${status}</span>
      </button>`;
  }).join('');
  const doneCount = state.completed.length;
  $('#mapProgressNote').textContent = `当前进度：${doneCount} / ${TOTAL_LEVELS} 关已通关`;
}

/* ---------- 渲染：区块 ---------- */
function renderSection(sec, levelId) {
  switch (sec.type) {
    case 'text':
      return `<div class="block">${sec.html}</div>`;
    case 'cards':
      return `<div class="block"><div class="card-grid">${sec.items.map(c => `
        <div class="part-card">
          <div class="pc-icon">${c.icon}</div>
          <div class="pc-title">${esc(c.title)}</div>
          ${c.role ? `<div class="pc-role">${esc(c.role)}</div>` : ''}
          ${c.desc ? `<div class="pc-desc">${c.desc}</div>` : ''}
          ${c.points ? `<ul class="pc-points">${c.points.map(p => `<li>${p}</li>`).join('')}</ul>` : ''}
        </div>`).join('')}</div></div>`;
    case 'table':
      return `<div class="block"><div class="tbl-wrap"><table class="data-table">
        <thead><tr>${sec.head.map(h => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${sec.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div></div>`;
    case 'tip':
      return `<div class="block tip-box"><span>${sec.html}</span></div>`;
    case 'warn':
      return `<div class="block warn-box">
        <div class="warn-title">⚠️ ${esc(sec.title || '注意')}</div>
        <div>${sec.html}</div>
      </div>`;
    case 'steps':
      return `<div class="block"><ol class="steps-list">${sec.items.map(s => `
        <li class="step-item">
          <div class="step-title">${esc(s.title)}</div>
          <div class="step-body">${s.html}</div>
          ${s.warn ? `<div class="step-warn"><strong>常见错误：</strong>${s.warn.replace(/^⚠️\s*/, '')}</div>` : ''}
        </li>`).join('')}</ol></div>`;
    case 'checklist':
      return renderChecklist(sec, levelId);
    case 'calculator':
      return renderCalculator();
    case 'faq':
      return `<div class="block"><div class="faq-list">${sec.items.map((f, i) => `
        <div class="faq-item">
          <button class="faq-q" data-faq="${i}">
            <span>${f.q}</span>
            <span class="faq-arrow">▼</span>
          </button>
          <div class="faq-a"><div class="faq-a-inner">${f.a}</div></div>
        </div>`).join('')}</div></div>`;
    default:
      return '';
  }
}

/* ---------- 渲染：兼容性清单 ---------- */
function renderChecklist(sec, levelId) {
  const key = 'check_' + levelId;
  const saved = state.checks[key] || [];
  return `<div class="block">
    <h3>📋 下单前必查清单</h3>
    <div class="checklist">${sec.items.map((item, i) => `
      <div class="check-item ${saved.includes(i) ? 'checked' : ''}" data-check="${key}" data-idx="${i}">
        <span class="check-box">✓</span>
        <span class="check-text">${item.text}</span>
      </div>`).join('')}</div>
    <div class="check-progress">已确认 <span class="check-count">${saved.length}</span> / ${sec.items.length} 项</div>
    <div class="check-done-box ${saved.length === sec.items.length ? 'show' : ''}">🎉 全部通过！可以放心下单了，祝装机顺利！</div>
  </div>`;
}

/* ---------- 渲染：预算计算器 ---------- */
function renderCalculator() {
  return `<div class="block">
    <div class="calc-wrap">
      <div class="calc-title">🧮 互动预算计算器</div>
      <div class="calc-sub">每类配件选一个（都是大众主流选项），实时计算总价与预算健康度。</div>
      <div class="calc-groups">${CALC_GROUPS.map(g => `
        <div class="calc-group">
          <div class="calc-group-label">${g.icon} ${esc(g.label)}</div>
          <select class="calc-select" data-calc="${g.key}">
            ${g.options.map((o, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${esc(o.name)}（¥${o.price}）</option>`).join('')}
          </select>
        </div>`).join('')}
      </div>
      <div class="calc-result">
        <div class="calc-total">预估总价：<span class="num" id="calcTotal">¥0</span></div>
        <div class="calc-health">预算档位：<span class="tag" id="calcTag">—</span></div>
        <div class="calc-advice" id="calcAdvice"></div>
      </div>
    </div>
  </div>`;
}

/* 计算器更新 */
function updateCalc() {
  const groups = {};
  CALC_GROUPS.forEach(g => {
    const sel = document.querySelector(`[data-calc="${g.key}"]`);
    if (sel) groups[g.key] = g.options[Number(sel.value)];
  });
  if (!groups.cpu) return;

  const total = CALC_GROUPS.reduce((sum, g) => {
    const sel = document.querySelector(`[data-calc="${g.key}"]`);
    return sum + (sel ? g.options[Number(sel.value)].price : 0);
  }, 0);

  $('#calcTotal').textContent = '¥' + total.toLocaleString('zh-CN');

  const tag = $('#calcTag');
  let tier, tierClass;
  if (total < 3000) { tier = '入门以下'; tierClass = 'tag-entry'; }
  else if (total <= 4500) { tier = '入门档'; tierClass = 'tag-entry'; }
  else if (total <= 8000) { tier = '中端档（大众主流）'; tierClass = 'tag-mid'; }
  else if (total <= 12000) { tier = '高端档'; tierClass = 'tag-high'; }
  else { tier = '旗舰档'; tierClass = 'tag-ultra'; }
  tag.textContent = tier;
  tag.className = 'tag ' + tierClass;

  // 健康度建议
  const advice = [];
  const gpuRatio = total > 0 ? groups.gpu.price / total : 0;
  if (groups.gpu.price > 0) {
    if (gpuRatio >= 0.30 && gpuRatio <= 0.42) {
      advice.push(`<span class="ok">✅ 显卡占比 ${(gpuRatio * 100).toFixed(0)}%，处于游戏机合理区间（30–42%）</span>`);
    } else if (gpuRatio < 0.30) {
      advice.push(`<span class="bad">⚠️ 显卡占比 ${(gpuRatio * 100).toFixed(0)}% 偏低——玩游戏的话，建议把预算向显卡倾斜（目标 30–42%）</span>`);
    } else {
      advice.push(`<span class="bad">⚠️ 显卡占比 ${(gpuRatio * 100).toFixed(0)}% 偏高——注意 CPU/主板别太丐，避免"小马拉大车"</span>`);
    }
  } else {
    advice.push(`<span class="ok">ℹ️ 当前未选显卡（核显方案），适合办公影音；想玩游戏记得加独显</span>`);
  }
  // 平台搭配提醒
  const cpu = groups.cpu, board = groups.board;
  if (cpu.plat === 'intel' && board.plat === 'amd') {
    advice.push(`<span class="bad">⚠️ 平台不匹配：Intel CPU 配了 AMD 主板！请换 B760/H610 等 Intel 主板</span>`);
  } else if (cpu.plat === 'amd' && board.plat === 'intel') {
    advice.push(`<span class="bad">⚠️ 平台不匹配：AMD CPU 配了 Intel 主板！请换 B650/A520 等 AMD 主板</span>`);
  } else if (cpu.plat === 'intel' && /Z\d/.test(board.name)) {
    const isK = /K/.test(cpu.name);
    advice.push(isK
      ? `<span class="ok">✅ Intel K 系配 Z 系列主板，可以超频，搭配合理</span>`
      : `<span class="bad">⚠️ 非 K 的 Intel CPU 配 Z 系列主板有点浪费，B760 更划算（K 系才需要 Z 板超频）</span>`);
  } else if (cpu.plat === 'amd' && /X\d/.test(board.name)) {
    const isX3D = /X3D/.test(cpu.name);
    advice.push(isX3D
      ? `<span class="ok">✅ X3D 配 X 系列主板（或 B 系列也够），搭配没问题</span>`
      : `<span class="bad">⚠️ R5/R7 非 X3D 配 X 系列主板略浪费，B650 就够用</span>`);
  }
  // 电源建议
  const gpuName = groups.gpu.name;
  const gpuMin = CALC_ADVICE.psuMinByGpu[gpuName] || 0;
  const psuWatt = groups.psu.watt || 400;
  if (groups.gpu.price > 0) {
    if (gpuMin && psuWatt < gpuMin) {
      advice.push(`<span class="bad">⚠️ 电源偏小：${gpuName} 建议 ${gpuMin}W 起步，当前 ${psuWatt}W，请升级电源</span>`);
    } else if (gpuMin) {
      advice.push(`<span class="ok">✅ 电源 ${psuWatt}W ≥ ${gpuName} 的建议 ${gpuMin}W，余量充足</span>`);
    }
  } else {
    advice.push(`<span class="ok">✅ 核显方案对电源要求低，${psuWatt}W 绰绰有余</span>`);
  }
  // 内存代数提醒（粗略）：选了 DDR5 内存但没选 CPU 时提示看主板
  const ramName = groups.ram.name;
  if (cpu.plat === 'intel' && /i3-12|i5-12/.test(cpu.name) && /DDR5/.test(ramName)) {
    advice.push(`<span class="bad">⚠️ 12 代 Intel 配 H610/B660 一般用 DDR4，选 DDR5 前请确认主板支持（B760 才有 DDR5 版）</span>`);
  }
  if (advice.length === 0) advice.push('<span class="ok">✅ 配置看起来合理，可以对照第 7 关清单做最终确认</span>');
  $('#calcAdvice').innerHTML = advice.join('<br>');
}

/* ---------- 渲染：测验 ---------- */
function renderQuiz(level) {
  if (!level.quiz || !level.quiz.length) return '';
  const done = state.quizDone[level.id];
  return `<div class="quiz-block">
    <div class="quiz-head">🎯 关卡测验</div>
    <div class="quiz-sub">答对全部题目即可通关解锁下一关（答案都在本关内容里哦）</div>
    ${level.quiz.map((q, qi) => `
      <div class="quiz-question ${done ? 'done' : ''}" data-quiz="${level.id}" data-qi="${qi}">
        <div class="q-text">${qi + 1}. ${esc(q.q)}</div>
        <div class="quiz-options">
          ${q.options.map((opt, oi) => `
            <button class="quiz-opt ${done && oi === q.answer ? 'correct' : ''}" data-oi="${oi}" ${done ? 'disabled' : ''}>${esc(opt)}</button>
          `).join('')}
        </div>
        <div class="quiz-explain">💡 ${esc(q.explain)}</div>
      </div>`).join('')}
    ${done ? `<div class="quiz-result pass">🏆 本关已通关！徽章已收入囊中。</div>` : `<div class="quiz-result" id="quizResult"></div>`}
  </div>`;
}

/* 测验点击 */
function handleQuizClick(btn) {
  const qEl = btn.closest('.quiz-question');
  if (!qEl || qEl.classList.contains('done')) return;
  const levelId = qEl.dataset.quiz;
  const qi = Number(qEl.dataset.qi);
  const level = LEVELS.find(l => l.id === levelId);
  const q = level.quiz[qi];
  const chosen = Number(btn.dataset.oi);

  [...qEl.querySelectorAll('.quiz-opt')].forEach(b => b.disabled = true);
  if (chosen === q.answer) {
    btn.classList.add('correct');
    qEl.dataset.passed = 'true';
  } else {
    btn.classList.add('wrong');
    qEl.querySelectorAll('.quiz-opt')[q.answer].classList.add('correct');
    qEl.dataset.passed = 'false';
  }
  qEl.classList.add('done');

  // 检查是否全部答对（只看用户实际作答结果，而非正确答案标色）
  const qEls = [...document.querySelectorAll(`[data-quiz="${levelId}"]`)];
  const allAnswered = qEls.every(el => el.classList.contains('done'));
  if (!allAnswered) return;
  const allPass = qEls.every(el => el.dataset.passed === 'true');

  if (allPass) {
    // 本关若曾答错过（重试过），解锁"永不言弃"成就
    if (state.quizDone[levelId + '_failed']) unlockAchievement('ach_retry');
    state.quizDone[levelId] = true;
    saveState();
    showQuizResult(true, level);
  } else {
    // 记录本关曾答错（用于"永不言弃"成就）
    state.quizDone[levelId + '_failed'] = true;
    saveState();
    showQuizResult(false, level);
  }
}

function showQuizResult(pass, level) {
  const box = $('#quizResult');
  if (pass) {
    box.className = 'quiz-result pass';
    box.innerHTML = `🏆 全部答对！本关通关！`;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    setTimeout(() => completeLevel(level), 900);
  } else {
    box.className = 'quiz-result fail';
    box.innerHTML = `😅 还有答错的题。别灰心，回去看看本关内容，点"重新挑战"再来一次！（答错的题会重置）`;
    const retry = document.createElement('button');
    retry.className = 'btn btn-primary';
    retry.style.marginTop = '12px';
    retry.textContent = '🔄 重新挑战测验';
    retry.onclick = () => {
      state.quizDone[level.id] = false;
      saveState();
      renderLevel(level);
    };
    box.appendChild(retry);
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

/* ---------- 通关 ---------- */
function completeLevel(level) {
  if (isCompleted(level.id)) return;
  state.completed.push(level.id);
  state.quizDone[level.id] = true;
  saveState();
  updateProgress();
  renderMap();

  const isLast = level.id === LEVELS[LEVELS.length - 1].id;
  // 解锁关卡成就（含 Steam 风格弹窗 + 音效）
  const levelAch = ACHIEVEMENTS.find(a => a.levelId === level.id);
  if (levelAch) unlockAchievement(levelAch.id);
  if (isLast) {
    showModal('🎓', '恭喜通关全部 11 关！', '你现在已经是一名合格的装机新手了！快去实践吧，有问题随时回来看教程。', '🏅 我毕业啦！', () => { goHome(); });
  } else {
    showModal(level.badge + ' 徽章 +1', '关卡 ' + level.num + ' 通关！', '下一关已解锁：' + LEVELS[LEVELS.findIndex(l => l.id === level.id) + 1].title, '🚀 前往下一关', () => {
      goLevel(LEVELS[LEVELS.findIndex(l => l.id === level.id) + 1].id);
    });
  }
}

/* ---------- 弹窗 ---------- */
function showModal(emoji, title, desc, btnText, onOk) {
  $('#modalEmoji').textContent = emoji;
  $('#modalTitle').textContent = title;
  $('#modalDesc').textContent = desc;
  $('#modalBtn').textContent = btnText;
  modalOverlay.hidden = false;
  modalOverlay.onclick = (e) => { if (e.target === modalOverlay) { modalOverlay.hidden = true; onOk && onOk(); } };
  $('#modalBtn').onclick = () => { modalOverlay.hidden = true; onOk && onOk(); };
}

/* ---------- 渲染：关卡 ---------- */
let currentLevelId = null;

function renderLevel(level) {
  currentLevelId = level.id;
  heroView.hidden = true;
  levelView.hidden = false;
  renderMap();

  const isLast = level.id === LEVELS[LEVELS.length - 1].id;
  const idx = LEVELS.findIndex(l => l.id === level.id);
  const prev = idx > 0 ? LEVELS[idx - 1] : null;
  const next = idx < LEVELS.length - 1 ? LEVELS[idx + 1] : null;
  const unlocked = isUnlocked(level);
  const done = isCompleted(level.id);

  levelView.innerHTML = `
    <div class="level-head">
      <span class="level-tag">关卡 ${level.num} / ${TOTAL_LEVELS}${done ? ' · ✅ 已通关' : ''}</span>
      <span class="level-head-icon">${level.icon}</span>
      <h2>${esc(level.title)}</h2>
      <div class="level-desc">${esc(level.shortDesc || '')}</div>
    </div>
    <div class="level-intro">${level.intro.map(p => `<p>${p}</p>`).join('')}</div>
    ${level.sections.map(sec => renderSection(sec, level.id)).join('')}
    ${renderQuiz(level)}
    ${isLast && done ? `<div class="graduation">
      <span class="grad-emoji">🎓</span>
      <h3>恭喜毕业！你已完成全部 ${TOTAL_LEVELS} 关</h3>
      <p>从认识配件到点亮开机，你全都学会了。现在就去装一台属于自己的电脑吧！<br>以后遇到问题，随时回到这本"闯关攻略"复习。</p>
    </div>` : ''}
    <div class="level-foot">
      <div class="level-nav-btns">
        ${prev ? `<button class="btn btn-ghost" data-nav="${prev.id}">← 上一关</button>` : ''}
        ${next ? `<button class="btn btn-ghost" data-nav="${next.id}" ${unlocked ? '' : 'disabled style="opacity:.45;cursor:not-allowed"'}>下一关 →</button>` : ''}
        <button class="btn btn-ghost" id="backToHome">🏠 回到首页</button>
      </div>
      ${isLast && !done ? `<button class="btn btn-gold" id="claimGrad">🎓 领取毕业徽章</button>` : ''}
    </div>`;

  // 事件绑定
  levelView.querySelectorAll('[data-nav]').forEach(b => {
    b.addEventListener('click', () => goLevel(b.dataset.nav));
  });
  $('#backToHome').addEventListener('click', goHome);

  const claimBtn = $('#claimGrad');
  if (claimBtn) {
    claimBtn.addEventListener('click', () => {
      if (!state.quizDone[level.id]) {
        showModal('📖', '先完成测验再领徽章', '毕业徽章要答完本关所有测验才能领取哦，认真看内容都能答对的！', '去答题', () => {
          const quiz = levelView.querySelector('.quiz-block');
          if (quiz) quiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        return;
      }
      completeLevel(level);
    });
  }

  // FAQ 折叠
  levelView.querySelectorAll('.faq-q').forEach(btn => {
    btn.addEventListener('click', () => btn.closest('.faq-item').classList.toggle('open'));
  });

  // 清单勾选
  levelView.querySelectorAll('.check-item').forEach(item => {
    item.addEventListener('click', () => {
      const key = item.dataset.check;
      const idx = Number(item.dataset.idx);
      const saved = state.checks[key] || [];
      const pos = saved.indexOf(idx);
      if (pos >= 0) saved.splice(pos, 1); else saved.push(idx);
      state.checks[key] = saved;
      saveState();
      item.classList.toggle('checked', pos < 0);
      const block = item.closest('.block');
      const sec = level.sections.find(s => s.type === 'checklist');
      const count = sec ? sec.items.length : 0;
      const box = block.querySelector('.check-count');
      const doneBox = block.querySelector('.check-done-box');
      if (box) box.textContent = saved.length;
      if (doneBox) doneBox.classList.toggle('show', saved.length === count);
      // 全部勾选 → 解锁"万无一失"成就
      if (saved.length === count && count > 0) unlockAchievement('ach_check');
    });
  });

  // 计算器
  levelView.querySelectorAll('.calc-select').forEach(sel => {
    sel.addEventListener('change', () => {
      updateCalc();
      unlockAchievement('ach_calc');
    });
  });
  if (levelView.querySelector('.calc-wrap')) updateCalc();

  // 测验
  levelView.querySelectorAll('.quiz-opt').forEach(btn => {
    btn.addEventListener('click', () => handleQuizClick(btn));
  });

  // 滚动到顶部
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---------- 导航 ---------- */
function goLevel(id) {
  const level = LEVELS.find(l => l.id === id);
  if (!level) return;
  if (!isUnlocked(level)) { showModal('🔒', '这关还没解锁', '需要先通关上一关才能进入。去完成上一关的测验吧！', '知道了', null); return; }
  renderLevel(level);
  closeMap();
}

function goHome() {
  currentLevelId = null;
  levelView.hidden = true;
  heroView.hidden = false;
  renderMap();
  updateProgress();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---------- 进度 ---------- */
function updateProgress() {
  const done = state.completed.length;
  const pct = Math.round(done / TOTAL_LEVELS * 100);
  $('#progressFill').style.width = pct + '%';
  $('#progressText').textContent = `${done} / ${TOTAL_LEVELS}`;
  $('#statDone').textContent = done;
  const resume = $('#resumeBtn');
  if (done > 0) {
    resume.hidden = false;
    resume.textContent = '▶️ 继续闯关';
  } else {
    resume.hidden = true;
  }
}

/* ---------- 地图开合 ---------- */
function openMap() {
  renderMap();
  $('#mapOverlay').hidden = false;
  $('#mapPanel').hidden = false;
}
function closeMap() {
  $('#mapOverlay').hidden = true;
  $('#mapPanel').hidden = true;
}

/* ---------- 重置 ---------- */
function resetAll() {
  if (!confirm('确定要重置全部闯关进度吗？所有徽章、成就和已通关记录都会清空（装机清单会保留）。')) return;
  state = { completed: [], quizDone: {}, checks: {}, achievements: [], list: state.list || {} };
  saveState();
  goHome();
  updateAchCount();
  if (achRoomOpen) renderAchRoom();
  showModal('🔄', '进度已重置', '闯关进度已清空，从零开始重新闯关吧！（装机清单保留）', '好的', null);
}

/* ---------- 初始化 ---------- */
function init() {
  updateProgress();
  renderMap();
  updateAchCount();

  // 首次用户交互时初始化音频（浏览器自动播放策略）
  const initAudioOnce = () => {
    const ctx = getAudioCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    document.removeEventListener('pointerdown', initAudioOnce);
  };
  document.addEventListener('pointerdown', initAudioOnce);

  $('#startBtn').addEventListener('click', () => goLevel(LEVELS[0].id));
  $('#resumeBtn').addEventListener('click', () => {
    // 找到第一个未通关且已解锁的关卡；全通关则回首页
    const next = LEVELS.find(l => !isCompleted(l.id) && isUnlocked(l));
    if (next) goLevel(next.id); else goHome();
  });
  $('#logoBtn').addEventListener('click', goHome);
  $('#mapToggle').addEventListener('click', openMap);
  $('#mapClose').addEventListener('click', closeMap);
  $('#mapOverlay').addEventListener('click', closeMap);
  $('#mapLevels').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-go]');
    if (btn) goLevel(btn.dataset.go);
  });
  $('#mapReset').addEventListener('click', resetAll);

  // 成就展览室
  $('#achToggle').addEventListener('click', openAchRoom);
  $('#achRoomClose').addEventListener('click', closeAchRoom);
  $('#achRoomOverlay').addEventListener('click', (e) => {
    if (e.target === $('#achRoomOverlay')) closeAchRoom();
  });
  $('#achSoundToggle').addEventListener('click', (e) => {
    soundEnabled = !soundEnabled;
    saveSoundPref();
    e.currentTarget.textContent = soundEnabled ? '🔊 音效：开' : '🔇 音效：关';
    if (soundEnabled) playAchievementSound();
  });
  // 同步音效按钮显示
  $('#achSoundToggle').textContent = soundEnabled ? '🔊 音效：开' : '🔇 音效：关';

  // 工具箱
  $('#toolsToggle').addEventListener('click', () => openTools());
  $('#toolsClose').addEventListener('click', closeTools);
  $('#toolsOverlay').addEventListener('click', (e) => {
    if (e.target === $('#toolsOverlay')) closeTools();
  });
  document.querySelectorAll('.tool-tab').forEach(tab => {
    tab.addEventListener('click', () => switchToolTab(tab.dataset.tool));
  });

  // 键盘：Esc 关闭地图/弹窗/成就室/工具箱
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMap();
      if (toolsOpen) closeTools();
      if (achRoomOpen) closeAchRoom();
      if (!modalOverlay.hidden) modalOverlay.hidden = true;
    }
  });
}

document.addEventListener('DOMContentLoaded', init);
