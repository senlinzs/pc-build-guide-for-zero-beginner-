/* ============================================================
 * data.js —— 关卡汇总 + 预算计算器数据
 * ============================================================ */

/* ---------- 预算计算器数据 ---------- */
/* plat: 'intel' | 'amd' | 'any'（平台归属，用于兼容性提示） */
const CALC_GROUPS = [
  {
    key: 'cpu',
    label: 'CPU',
    icon: '🧠',
    options: [
      { name: 'i3-12100F（入门）', price: 450, plat: 'intel' },
      { name: 'i5-12400F（中端）', price: 650, plat: 'intel' },
      { name: 'i5-13400F / 14400F（中端主流）', price: 1100, plat: 'intel' },
      { name: 'i5-13600KF（中高端）', price: 1750, plat: 'intel' },
      { name: 'i7-14700KF（高端）', price: 2600, plat: 'intel' },
      { name: 'R5 5600 / 5600G（AMD 入门）', price: 650, plat: 'amd' },
      { name: 'R5 7500F / 7600（AMD 中端）', price: 1050, plat: 'amd' },
      { name: 'R7 7800X3D（游戏神 U）', price: 2500, plat: 'amd' }
    ]
  },
  {
    key: 'gpu',
    label: '显卡',
    icon: '🎨',
    options: [
      { name: '不买显卡（用核显）', price: 0 },
      { name: 'RTX 3050 / RX 6600（入门）', price: 1400 },
      { name: 'RTX 4060（中端主流）', price: 2200 },
      { name: 'RX 6750 GRE（A 卡性价比）', price: 1950 },
      { name: 'RTX 4060 Ti（中高端）', price: 3000 },
      { name: 'RTX 4070 Super（2K 玩家）', price: 4600 },
      { name: 'RTX 4080 Super（高端）', price: 8000 }
    ]
  },
  {
    key: 'board',
    label: '主板',
    icon: '🦴',
    options: [
      { name: 'H610M（Intel 入门）', price: 450, plat: 'intel' },
      { name: 'B760M（Intel 主流）', price: 800, plat: 'intel' },
      { name: 'Z790（Intel 高端）', price: 1800, plat: 'intel' },
      { name: 'A520M / B550M（AMD 入门）', price: 500, plat: 'amd' },
      { name: 'B650M（AMD 主流）', price: 850, plat: 'amd' },
      { name: 'X670（AMD 高端）', price: 1800, plat: 'amd' }
    ]
  },
  {
    key: 'ram',
    label: '内存',
    icon: '🗄️',
    options: [
      { name: '16G（8G×2）DDR4', price: 250 },
      { name: '32G（16G×2）DDR4', price: 450 },
      { name: '16G（8G×2）DDR5', price: 350 },
      { name: '32G（16G×2）DDR5', price: 550 },
      { name: '64G（32G×2）DDR5', price: 1100 }
    ]
  },
  {
    key: 'ssd',
    label: '硬盘',
    icon: '📦',
    options: [
      { name: '500G M.2 固态', price: 250 },
      { name: '1TB M.2 固态', price: 420 },
      { name: '2TB M.2 固态', price: 800 },
      { name: '1TB 固态 + 2TB 机械', price: 900 }
    ]
  },
  {
    key: 'psu',
    label: '电源',
    icon: '❤️',
    options: [
      { name: '400W 铜牌', price: 180, watt: 400 },
      { name: '550W 金牌', price: 300, watt: 550 },
      { name: '650W 金牌（主流）', price: 400, watt: 650 },
      { name: '750W 金牌', price: 500, watt: 750 },
      { name: '850W 金牌/铂金', price: 750, watt: 850 }
    ]
  },
  {
    key: 'case',
    label: '机箱',
    icon: '🏠',
    options: [
      { name: '百元机箱', price: 150 },
      { name: '200–300 元机箱', price: 250 },
      { name: '500 元+ 中高端机箱', price: 550 }
    ]
  },
  {
    key: 'cooler',
    label: '散热器',
    icon: '❄️',
    options: [
      { name: '原装散热器（0 元）', price: 0 },
      { name: '百元风冷', price: 100 },
      { name: '双塔风冷（200–400）', price: 300 },
      { name: '240/360 水冷', price: 500 }
    ]
  }
];

/* 显卡建议最低电源功率 */
const CALC_ADVICE = {
  psuMinByGpu: {
    'RTX 3050 / RX 6600（入门）': 450,
    'RTX 4060（中端主流）': 550,
    'RX 6750 GRE（A 卡性价比）': 550,
    'RTX 4060 Ti（中高端）': 650,
    'RTX 4070 Super（2K 玩家）': 650,
    'RTX 4080 Super（高端）': 850
  }
};

/* ---------- 成就数据 ---------- */
/* levelId：关卡成就（通关时解锁）；cond：特殊成就触发条件 */
const ACHIEVEMENTS = [
  { id: 'ach_lv1', icon: '🧩', name: '队伍集结', desc: '通过第 1 关：认识八大配件', levelId: 'level1' },
  { id: 'ach_lv2', icon: '🧠', name: '后缀侦探', desc: '通过第 2 关：CPU 后缀全解析', levelId: 'level2' },
  { id: 'ach_lv3', icon: '🦴', name: '户型专家', desc: '通过第 3 关：主板与内存', levelId: 'level3' },
  { id: 'ach_lv4', icon: '🎨', name: '画师之友', desc: '通过第 4 关：显卡与硬盘', levelId: 'level4' },
  { id: 'ach_lv5', icon: '❤️', name: '保障三杰', desc: '通过第 5 关：电源机箱散热', levelId: 'level5' },
  { id: 'ach_lv6', icon: '💰', name: '理财能手', desc: '通过第 6 关：预算分配三档方案', levelId: 'level6' },
  { id: 'ach_lv7', icon: '✅', name: '防坑大师', desc: '通过第 7 关：兼容性自查清单', levelId: 'level7' },
  { id: 'ach_lv8', icon: '🔧', name: '螺丝刀勇士', desc: '通过第 8 关：组装实战 12 步', levelId: 'level8' },
  { id: 'ach_lv9', icon: '💿', name: '系统工程师', desc: '通过第 9 关：系统安装与驱动', levelId: 'level9' },
  { id: 'ach_lv10', icon: '🩺', name: '电脑医生', desc: '通过第 10 关：常见故障排查', levelId: 'level10' },
  { id: 'ach_lv11', icon: '🎓', name: '装机大师', desc: '通过终章：全部 11 关毕业', levelId: 'levelfaq' },
  { id: 'ach_calc', icon: '🧮', name: '精打细算', desc: '使用一次预算计算器', cond: 'calc' },
  { id: 'ach_check', icon: '📋', name: '万无一失', desc: '兼容性清单全部勾选', cond: 'check' },
  { id: 'ach_retry', icon: '💪', name: '永不言弃', desc: '测验答错后重试并通过', cond: 'retry' },
  { id: 'ach_all', icon: '🌟', name: '全成就达成', desc: '解锁全部 15 个成就', cond: 'all' }
];

const TOTAL_ACH = ACHIEVEMENTS.length;

/* ---------- 关卡汇总 ---------- */
const LEVELS = [LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5, LEVEL6, LEVEL7, LEVEL8, LEVEL9, LEVEL10, LEVEL_FAQ];

const TOTAL_LEVELS = LEVELS.length;

/* 工具函数：给关卡补默认徽章 */
const BADGES = ['🥉', '🥉', '🥉', '🥈', '🥈', '🥈', '🥇', '🥇', '🏆', '🏆', '🎓'];
LEVELS.forEach((lv, i) => {
  if (!lv.badge) lv.badge = BADGES[i] || '🏅';
});
