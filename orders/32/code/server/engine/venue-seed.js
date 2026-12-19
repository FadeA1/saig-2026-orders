export const RATE_SEED = [
  { id: 'backdrop', group: '搭建', name: '主背景板（桁架+喷绘）', unit: '㎡', price: 120, note: '含桁架、喷绘、安装，最小 10㎡' },
  { id: 'stage', group: '搭建', name: '舞台（雷亚架+台面）', unit: '㎡', price: 180, note: '高 400mm，含围裙' },
  { id: 'stageCarpet', group: '搭建', name: '舞台地毯', unit: '㎡', price: 35, note: '阻燃地毯' },
  { id: 'aisleCarpet', group: '搭建', name: '通道地毯', unit: '㎡', price: 12, note: '宽 1.2m 通道用' },
  { id: 'chair', group: '家具', name: '培训椅（白套）', unit: '把', price: 18, note: '500×450mm，含椅套' },
  { id: 'sofa', group: '家具', name: '贵宾沙发（单人）', unit: '组', price: 380, note: '含小茶几' },
  { id: 'desk', group: '家具', name: '签到台（含桌布）', unit: '张', price: 280, note: '1800×600mm' },
  { id: 'podium', group: '家具', name: '亚克力讲台', unit: '个', price: 260, note: '600×450mm' },
  { id: 'sign', group: '物料', name: '迎宾指引牌（KT板+架）', unit: '个', price: 160, note: '600×1600mm' },
  { id: 'flower', group: '物料', name: '前台花艺', unit: '组', price: 480, note: '直径约 600mm' },
  { id: 'photo', group: '物料', name: '摄影位围挡', unit: '个', price: 90, note: '1000×1000mm' },
  { id: 'truss', group: '设备', name: '灯光桁架（含配重）', unit: '套', price: 900, note: '跨度按舞台宽' },
  { id: 'light', group: '设备', name: 'LED 染色灯', unit: '台', price: 120, note: '54×3W，含线材' },
  { id: 'sound', group: '设备', name: '全频音响（含调音）', unit: '套', price: 800, note: '12 寸 ×2 + 调音台' },
  { id: 'labor', group: '执行', name: '搭建人工', unit: '人/天', price: 400, note: '含进场、撤场' },
  { id: 'truck', group: '执行', name: '运输（往返）', unit: '趟', price: 600, note: '市区内，含装卸' },
  { id: 'design', group: '执行', name: '方案与出图', unit: '场', price: 1200, note: '平面图、效果图、清单、报价' }
];

export const BRIEF_SEED = [
  {
    key: 'saig-hall',
    client: 'SAIG 数命SPU 大赛组委会',
    venueName: 'SAIG 会场 · 主厅',
    width: 20,
    depth: 14,
    ceiling: 6,
    doors: 2,
    attendees: 180,
    activity: '开幕式',
    style: '稳重红金，少发光多实物',
    budget: 60000,
    date: '2026-12-20 09:30',
    note: '领导讲话 8 分钟，需要合影区；现场有双开门，后场要留摄影位。'
  },
  {
    key: 'fengniao-atrium',
    client: '江岸区蜂鸟创意',
    venueName: '蜂鸟创意 · 中庭',
    width: 14,
    depth: 10,
    ceiling: 4.2,
    doors: 1,
    attendees: 70,
    activity: '品牌发布',
    style: '浅木加白，克制',
    budget: 30000,
    date: '2026-12-22 14:00',
    note: '层高只有 4.2m，背景板别做太高；入口窄，签到台要靠边。'
  }
];
