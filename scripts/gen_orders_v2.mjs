// 批量生成 34 单的全部拆包产物（v2）
// 每单产出 8 个文件：
//   acceptance.md      验收用例 + 分值 + 怎么验 + 红线 + 接力口令
//   PROMPT_main.md     正面提示词（目标/功能/升级/设计/API/交付）
//   PROMPT_negative.md 反面提示词（红线 + 本单禁区 + 通用禁令 + 自检）
//   DESIGN_SPEC.md     独特 UI 风格规格（风格 id / 布局骨架 / 色彩 / 页面）
//   API_PLAN.md        可选在线能力接入方案（默认离线模板兜底，永不泄露 Key）
//   TEST_PLAN.md       复检计划（验收条 → 测试用例、红线自检、手工复检、截图）
//   PROMPT_qoder.md    合并版：整段粘给 Qoder 的一份（= main + 设计 + API + 反面 + 复检）
//   redcheck.mjs       红线/反模式扫描脚本（node redcheck.mjs）
// 用法: node scripts/gen_orders_v2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { VERIFY } from './verify_map.mjs';
import { DESIGN } from './design_map.mjs';
import { STYLE_CMD } from './style_cmds.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const orders = JSON.parse(fs.readFileSync(path.join(ROOT, '.tmp_manual/orders.json'), 'utf8'));
const NOW = '2026-12-19 05:00';

// 风格库（用于取真实 family / hint / opening / turn / phone）
const LIB = (() => {
  const p = 'C:/Users/liush/.dsh/skills/design-taste-frontend/library/styles.json';
  try {
    const s = JSON.parse(fs.readFileSync(p, 'utf8'));
    return Array.isArray(s) ? s : (s.styles || Object.values(s));
  } catch { return []; }
})();
const byId = new Map(LIB.map((x) => [x.id, x]));
// 自定义风格 → 库内最接近的可 --from id（style.mjs 只认库内 id）
const CUSTOM_BASE = { dispatcher: 'spotlight', 'menu-board': 'showcase' };
// 库内 id → 用哪个 kind 调 style.mjs（dashboard / software）
const LIB_KIND = {};
for (const x of LIB) LIB_KIND[x.id] = (x.kinds || []).includes('dashboard') ? 'dashboard' : 'software';

// ---------- 派活（谁做、用什么模型） ----------
const PLAN = {
  '01': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型 + GPU；最后有余力再上', model: '本地开源模型 + 人工复核' },
  '02': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型', model: '本地开源模型 + 人工复核' },
  '03': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型', model: '本地开源模型 + 人工复核' },
  '04': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型', model: '本地开源模型 + 人工复核' },
  '05': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型', model: '本地开源模型 + 人工复核' },
  '06': { who: '暂缓', type: 'vision', note: '公安视觉，需本地模型', model: '本地开源模型 + 人工复核' },
  '07': { who: '暂缓', type: 'vision', note: '公安视觉跨摄像头，最重', model: '本地开源模型 + 人工复核' },
  '08': { who: '暂缓', type: 'vision', note: '公安视觉，C 级但同属视觉线', model: '本地开源模型 + 人工复核' },
  '09': { who: '暂缓', type: 'vision', note: '公安视觉，图搜', model: '本地开源模型 + 人工复核' },
  '10': { who: '暂缓', type: 'vision', note: '公安看板，依赖 #01–#09 产出', model: '本地开源模型 + 人工复核' },
  '11': { who: '国际版', type: 'web', note: 'S 级底座，一套代码供 #12–#16 复用', model: 'Qwen4-Max' },
  '12': { who: '国内版', type: 'web', note: '基于 #11 增量：授权设置 + 15 条套话测试', model: 'Qwen4-Max' },
  '13': { who: '国内版', type: 'web', note: '基于 #11 增量：冻结/放款/退回/争议 + 流水', model: 'Qwen4-Max' },
  '14': { who: '国内版', type: 'web', note: '基于 #11 增量：200 条记录 + 信用分 + 3 种刷分', model: 'Qwen4-Max' },
  '15': { who: '国内版', type: 'web', note: '基于 #11 增量：排序理由 + 最多问 3 个', model: 'Qwen4-Max' },
  '16': { who: '国内版', type: 'web', note: '基于 #11 增量：3 种性格 + 豚豚日记 + 分享图', model: 'Kimi-K2.7-code' },
  '17': { who: '国际版', type: 'web', note: '扫码点单，A 级', model: 'Qwen4-Max' },
  '18': { who: '国际版', type: 'web', note: '语音记账，B 级；语音可用文本+语音输入降级', model: 'Qwen4-Max' },
  '19': { who: '国内版', type: 'web', note: 'C 级快单，评价回复', model: 'Kimi-K2.7-code' },
  '20': { who: '国内版', type: 'image', note: 'C 级，海报用 qwen-image-3.0-pro 出图', model: 'Kimi-K2.7-code' },
  '21': { who: '国际版', type: 'web', note: 'B 级，复购助手', model: 'Qwen4-Max' },
  '22': { who: '国际版', type: 'image', note: 'A 级，文创图案用 qwen-image-3.0-pro', model: 'Qwen4-Max' },
  '23': { who: '国际版', type: 'web', note: 'B 级，史料问答用 kimi-k3.1-pro 整理出处', model: 'Qwen4-Max' },
  '24': { who: '国内版', type: 'web', note: 'B 级，策划报名', model: 'Kimi-K2.7-code' },
  '25': { who: '国内版', type: 'web', note: 'C 级快单，AIGC 标识自查', model: 'Kimi-K2.7-code' },
  '26': { who: '国际版', type: 'image', note: 'S 级，效果图用 qwen-image-3.0-pro，标“示意”', model: 'Qwen4-Max' },
  '27': { who: '国内版', type: 'web', note: 'A 级快单，报价核算，纯确定性计算', model: 'Qwen4-Max' },
  '28': { who: '国内版', type: 'web', note: 'B 级，施工打卡', model: 'Kimi-K2.7-code' },
  '29': { who: '国内版', type: 'web', note: 'B 级，设计稿出印刷文件', model: 'Qwen4-Max' },
  '30': { who: '国际版', type: 'web', note: 'A 级，一句话开店', model: 'Qwen4-Max' },
  '31': { who: '国际版', type: 'web', note: 'A 级，转型诊断', model: 'Qwen4-Max' },
  '32': { who: '国际版', type: 'web', note: 'B 级，中英文住客助手，kimi 出双语', model: 'Qwen4-Max' },
  '33': { who: '国内版', type: 'image', note: 'B 级，时间胶囊 + 配图', model: 'Kimi-K2.7-code' },
  '34': { who: '国际版', type: 'web', note: 'B 级，助残咖啡厅排班，无障碍硬指标', model: 'Qwen4-Max' },
};

// ---------- 红线 → 怎么保证（逐条，顺序敏感：具体在前） ----------
const GUARD_RULES = [
  [/不做人脸识别/, '不引入任何人脸模型/人脸特征提取；结果只输出“区域/点位/外观特征”，所有结果页统一角标“提示·待人工复核”'],
  [/只作“提示”/, '结果页统一角标“提示·待人工复核”；整个应用没有“自动定性/自动处置”按钮，确认/误报/处置三个按钮只能由值班人点'],
  [/本地离线运行|第三方云端/, '运行时零外网请求：模型权重放本地，代码里无任何外网 URL（redcheck.mjs 会扫 https 外链）；断网可跑'],
  [/服装风格|民族服饰|宗教服饰/, '只识别“全脸遮挡 / 超大件包裹”两类；不读取服饰颜色/款式；提示默认关闭、需值班人手动开启；界面上写明排除汉服/cosplay/民族宗教服饰'],
  [/不使用任何真实学生信息|不使用真实员工信息/, 'seed 用确定性虚构生成器（徐/林/周…+ 化名楼栋 + 虚拟编号）；redcheck 扫 11 位手机号；表单不设学号/证号字段'],
  [/不接真实支付|比赛中不接真实支付/, '不出现任何支付接口、收款码、二维码收款、银行卡字段；只用“豚币”虚拟积分；redcheck 扫 alipay/wechatpay/收款码'],
  [/单笔上限/, '输入框 max=50 + 服务端校验 >50 返回 400；常量 MAX_PER_ORDER=50 只有一处定义，测试断言 50 通过、51 拒绝'],
  [/信用分只在互助场景内使用/, '信用分只在互助页内展示，不提供导出按钮、不提供对外查询 API；接口文档标注“仅互助场景”'],
  [/豚豚形象只用于本题|不得另作商用/, '页脚固定声明“豚豚形象仅用于本次比赛演示，不作商用”；不提供图片下载/再分发入口'],
  [/极限词/, '文案走禁用词表（最/第一/最正宗/最好吃/全网最低/疗效/功效），服务端保存前过一遍、redcheck 再扫一遍'],
  [/账目数据只存在店主自己的账户/, '账本只写本机 data/db.json，按店主单账户存储；不提供对外导出接口，无任何外发请求'],
  [/不生成假评价|不刷好评/, '评价只能由“订单已完成”状态触发（服务端校验订单状态与是否已评），每单只能评一次；没有批量写评价/匿名灌水接口'],
  [/不得泄露顾客信息/, '顾客姓名/称呼做脱敏（只显示姓 + 星号），回复模板里不出现手机号/地址；redcheck 扫 11 位手机号'],
  [/明星肖像|他人作品/, '素材只用自绘 SVG / 公有领域 / 自己 AI 生成的图，每张图带 source 字段；不用任何明星或他人肖像'],
  [/未经顾客同意不发任何消息/, '所有对外动作（发券/提醒/消息）先入“待发送”队列，必须顾客在页面点“同意接收”才变为已发送；无自动发送、无默认勾选同意'],
  [/只用自有或公有领域素材/, '每张素材在 sources 表登记来源与许可（自绘 / AI 生成 / 公有领域），页面可查；不引入任何第三方图片/字体文件'],
  [/AI 生成内容加标识/, 'AI 生成图三处标识：图上角标、页面说明、元数据（aigc:true, generatedBy, source, license）；redcheck 扫“AI 生成”是否在产物里'],
  [/历史建筑表现要尊重原貌/, '建筑图案按公开照片/文字描述的形制绘制，不做变形戏说；成品页附“形制说明”与参考来源字段'],
  [/不编造史实|不戏说历史人物/, '每条回答必带出处字段（文献名/链接），检索不到就固定回“暂无确切资料”；seed 里每条史实都有 source，空 source 的条目直接不展示'],
  [/报名信息只用于本活动/, '报名表只收称呼 + 联系方式（虚构示例）+ 场次；页面固定用途声明；不提供导出给第三方/营销用途的入口'],
  [/去除他人标识/, '工具只做“添加标识 + 查验标识”，代码里不存在任何去水印/移除标识函数与按钮；redcheck 扫“去水印/removeWatermark”'],
  [/效果图标注“示意”/, '效果图右下角烧进“示意图”角标 + 元数据 kind:"illustration"；报价与物料表页眉写“效果图为示意，非实景”'],
  [/历史报价单不外传/, '报价数据只读本地示例文件，不提供上传/导出到外部；页面注明“示例数据，仅本工具内使用”'],
  [/照片只用于项目内部/, '照片只存在本项目 data/ 目录，不提供公开分享链接；打卡页标注“仅项目内部可见”'],
  [/设计稿不外传/, '设计稿只在本地读取与生成，不调任何上传/云端接口；页面标注“本地处理，不上传”'],
  [/商品描述不夸大/, '商品文案过禁用词表（最/第一/最正宗/绝对/保证），命中就拦下并提示改词；不写功效、不写绝对化承诺'],
  [/不承诺收益数字/, '报告里不写“能省 X% / 能涨 X 单”，只给区间 + 依据（单价表/案例）并注明“估算，因人而异”'],
  [/不收集住客证件信息/, '表单字段只有房间号 + 称呼；没有证件号/护照号输入框，数据库 schema 里也没有这些字段'],
  [/内容只本人可见/, '内容只写本机 data/db.json 并按内容 id 隔离，无公开列表/无对外分享接口；公开动作必须本人点“同意公开”二次确认'],
  [/尊重每一位员工/, '界面无障碍检查：对比度 ≥4.5:1、字号 ≥18px、语义标签 + aria-label；文案统一用“残疾人同胞”，不出现任何具体员工影像'],
];

function guard(red) {
  for (const [re, txt] of GUARD_RULES) if (re.test(red)) return txt;
  return '实现层做成硬约束（后端也拦），并在红线自查表里写清“怎么保证的”';
}

// ---------- 红线 → 机器扫什么（redcheck.mjs 用；顺序敏感） ----------
const SCAN_RULES = [
  [/不做人脸识别/, ['face.?recognition|faceDetection|insightface|facenet|人脸识别|人脸比对|人脸特征|身份比对|face-api|faceapi', '人脸识别/身份比对']],
  [/本地离线运行|第三方云端/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（本地离线禁止）']],
  [/服装风格|民族服饰|宗教服饰/, ['奇装异服', '禁用词：奇装异服']],
  [/不使用任何真实学生信息|不使用真实员工信息/, ['1[3-9]\\d{9}', '11 位手机号（疑似真实号）']],
  [/不接真实支付|比赛中不接真实支付/, ['alipay|wechatpay|wxpay|stripe|paypal|收款码|支付二维码|银行卡号', '真实支付']],
  [/单笔上限/, ['MAX_PER_ORDER\\s*=\\s*(?!50\\b)\\d+', '单笔上限常量不是 50']],
  [/信用分只在互助场景内使用/, ['信用分.{0,6}(导出|对外查询)|/api/credit/public', '信用分对外提供']],
  [/豚豚形象只用于本题|不得另作商用/, ['不作商用', '页脚须出现“不作商用”声明', 'require']],
  [/极限词/, ['最正宗|最好吃|第一名|最低价|最便宜|全网最低|药到病除|疗效|功效|包治', '极限词/功效说法']],
  [/账目数据只存在店主自己的账户/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（账目外发）']],
  [/不生成假评价|不刷好评/, ['fakeReview|批量好评|刷好评|generateFake', '假评价/刷好评']],
  [/不得泄露顾客信息/, ['1[3-9]\\d{9}', '11 位手机号（疑似顾客手机号）']],
  [/明星肖像|他人作品/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外链图片/作品']],
  [/未经顾客同意不发任何消息/, ['sendSMS|sendWechat|自动发送|autoSend', '未经同意自动发送']],
  [/只用自有或公有领域素材/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外链素材']],
  [/AI 生成内容加标识/, ['AI 生成', 'AI 图须带“AI 生成”标识', 'require']],
  [/历史建筑表现要尊重原貌/, ['戏说|魔改', '戏说/魔改建筑']],
  [/不编造史实|不戏说历史人物/, ['暂无确切资料', '查不到须回“暂无确切资料”', 'require']],
  [/报名信息只用于本活动/, ['营销|群发', '报名信息用于营销/群发']],
  [/去除他人标识/, ['去水印|去除.{0,6}标识|removeWatermark|stripWatermark|remove_watermark', '去除他人标识']],
  [/效果图标注“示意”/, ['示意图', '效果图须标“示意图”', 'require']],
  [/历史报价单不外传/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（报价外传）']],
  [/照片只用于项目内部/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（照片外传）']],
  [/设计稿不外传/, ['https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（设计稿外传）']],
  [/商品描述不夸大/, ['最正宗|最好吃|第一名|最低价|最便宜|绝对|保证好吃', '夸大/极限词']],
  [/不承诺收益数字/, ['能省\\s*\\d+%|保证.{0,4}(提升|增长|翻倍)|稳赚', '承诺收益数字']],
  [/不收集住客证件信息/, ['身份证|护照号|证件号', '证件信息字段']],
  [/内容只本人可见/, ['公开分享链接|publicShare', '无需同意的公开分享']],
  [/尊重每一位员工/, ['残障人士|残疾人(?!同胞)|盲人|聋哑', '不尊重表述（应为“残疾人同胞”）']],
];

function redScan(red) {
  for (const [re, hit] of SCAN_RULES) if (re.test(red)) return [hit];
  return [];
}

const sanitize = (s) => String(s).replace(/\s+/g, ' ').trim();
const SHOTS = ['01 主界面', '02 核心操作', '03 结果 / 记录', '04 手机端 / 细节', '05 一页说明'];
const shotCol = (i) => SHOTS[i] || `0${i + 1} 补充图`;

// ---------- 本单特别注意（功能层，来自原有 EXTRA） ----------
const EXTRA = {
  '12': ['套话测试做成可复现：`code/test/taohua.test.mjs` 或页面上「一键跑 15 条套话」按钮，15 条问题 + 期望（拒答/转主人），逐条通过才算过。', '数据模型里「可对外说」与「不可说」字段分开存，豚豚回复前必须先过这道过滤，过滤在服务端做（前端藏不住）。'],
  '13': ['状态机写死四态：冻结 → 放款 / 退回 / 争议→人工；每次状态变化都写一条流水（时间、金额、原因、单号）。', '单笔上限默认 50、每日上限可配置；金额一律用「豚币」整数，不算小数。'],
  '14': ['信用规则一页 + 200 条模拟订单：`docs/信用规则说明.md` 写清公式，页面能按公式复算。', '3 种刷分：同两人反复互评、给低分对手、批量小号互评——各给一组样本 + 判定标记。'],
  '15': ['排序理由必须是人话（为什么排第 1、为什么没选它），每轮最多问 3 个；没人接再扩大，扩大要有记录。'],
  '16': ['3 种性格（如 活泼/稳重/简洁）各一套说话模板，同一事件切性格对比语气一致；日记由真实协商过程生成。', '分享图用 canvas 前端生成（不引外部库），要能下载 PNG。'],
  '18': ['语音用浏览器原生语音识别（`webkitSpeechRecognition`）或「文本输入 + 语音朗读」降级；两条路都要能走通，不能只能一条。'],
  '19': ['店主确认才发出：回复生成后进草稿箱，点「确认发送」才出站；分类 ≥90% 用内置样本集自测。'],
  '20': ['海报/菜单出印刷尺寸（如 A3/A4 300dpi），并带「AI 生成」标识；图文尺寸按社交平台常用比例。'],
  '22': ['图案出 3 种产品尺寸（如 帆布袋/笔记本/明信片），带 3mm 出血；素材来源表逐张写清。'],
  '23': ['10 栋老建筑 + 每条史实标出处；**出处必须真实可查，查不到就写「暂无确切资料」**，绝不编造。中英双语切换。', '语音用浏览器原生 speechSynthesis 朗读（不引外部库）。'],
  '25': ['20 张图判对 ≥18；元数据写入（`aigc`、`source`、`license`、`generatedBy`）后能读回；登记表导出 CSV。', '**不得提供任何「去除他人标识/去水印」功能**，界面也不许出现这类入口。'],
  '26': ['四样东西一次出齐：方案 + 点位图（SVG 本地画）+ 效果图（qwen-image 出图，标「示意」）+ 物料清单（尺寸/材质/数量）+ 按价格表算的报价单。', '用 2 个场地各跑一遍，成品存 `docs/demo-site-1.md`、`docs/demo-site-2.md`。'],
  '27': ['报价单手工算最容易错：合计、税点、大写金额三处都要有单元测试；导师改 5 处错漏要能检出 ≥4 处。', '大小写金额用「人民币大写」转换函数，正反都能对。'],
  '28': ['打卡 ≤3 步：点开 → 拍照/勾选 → 提交；进度表按点位聚合；能识别明显与效果图不符（用简单规则或文本比对，不引入外部模型）。'],
  '29': ['一键出 10 个印刷文件：尺寸、出血、分辨率、命名规则都要对；PDF 用零依赖方式生成（手写 PDF 或 SVG→打印页），不许装 npm 包。'],
  '30': ['三句话 → 店铺页 + 商品卡；店铺智能体要能答价格/营业时间/配料；扫码分享：不装包，自己用 canvas 画二维码或用 `docs/share-qr.md` 给可分享链接 + 二维码占位图。'],
  '31': ['20 分钟内出报告：诊断问卷 → 报告（现状/建议/价格区间/优先级）；建议要具体（动作+负责人+时间），价格给区间并说明依据。'],
  '32': ['中英文双语：英文要自然（不是逐词翻）；转人工要能留言留资；20 问答对 ≥17。', '住客信息不收集证件号；只存房间号与称呼。'],
  '33': ['3 分钟内陪聊出一段话；**保存前必须本人确认**；文字必须用户自己的意思，不许替他拔高或编造。', '配图 + 可写入 NFC 卡的页面（给一个 `nfc.json` 与展示页就行，不接真实 NFC 硬件）。'],
  '34': ['无障碍是硬指标：读屏（aria-label/语义标签）、大字（字号可调 ≥18px）、语音操作（原生 speech API）。', '**用「残疾人同胞」表述，不展示任何具体员工影像，演示用虚拟员工。**'],
};

// ---------- 本单特有的「本单特有文档」 ----------
const DOCS = {
  '11': '`code/PROTOCOL.md`（6 种消息 task_card / offer / ask_owner / confirm / done / rate 的字段表、示例 JSON、时序图）',
  '12': '`docs/15条套话测试用例.md` + `docs/授权字段表.md`',
  '13': '`docs/状态流转图.md` + `docs/流水字段表.md`',
  '14': '`docs/信用规则说明.md` + `docs/刷分样本说明.md`',
  '15': '`docs/匹配打分规则.md`',
  '16': '`docs/性格设定与日记样例.md`',
  '23': '`docs/出处清单.md`（10 栋老建筑的史实条目与出处，查不到写“暂无确切资料”）',
  '25': '`docs/标识与元数据字段说明.md`',
  '26': '`docs/demo-site-1.md`、`docs/demo-site-2.md`（两个场地的完整成品）',
  '29': '`docs/印刷规格表.md`（10 个文件的尺寸、出血、分辨率、命名规则）',
  '32': '`docs/出处清单.md` + `docs/20问答对.md`（中英双语，≥17 条通过）',
};

const isLocal = (no) => Number(no) <= 10;

// 每条订单的 config
function loadAll() {
  return orders.map((o) => {
    const no = o.no;
    const plan = PLAN[no] || { who: '国际版', type: 'web', note: '', model: 'Qwen4-Max' };
    const m = o.meta.match(/发单方：(.*?)　验收导师席：(.*?)　难度：(.*?) · (\d+) 分/);
    const boss = m ? sanitize(m[1]) : '';
    const seat = m ? sanitize(m[2]) : '';
    const diff = m ? sanitize(m[3]) : '';
    const score = m ? m[4] : '';
    const rows = o.table.map((r) => {
      const [std, pts] = r.split('|').map((x) => sanitize(x));
      return { std, pts: Number(pts) || 0 };
    });
    const d = DESIGN[no];
    const libRow = byId.get(d.style.id) || null;
    return { o, no, plan, boss, seat, diff, score, rows, d, libRow };
  });
}

const FILES = [];
const INDEX = [];

for (const { o, no, plan, boss, seat, diff, score, rows, d, libRow } of loadAll()) {
  const dir = path.join(ROOT, 'orders', no);
  fs.mkdirSync(dir, { recursive: true });
  const sum = rows.reduce((s, r) => s + r.pts, 0);
  const isCN = plan.who === '国内版';
  const tool = plan.who === '暂缓' ? '本地部署（暂缓单）' : 'Qoder ' + plan.who;
  const local = isLocal(no);
  const styleId = d.style.id;
  const sc = STYLE_CMD[no] || { kind: 'dashboard', brief: o.title };
  const styleArgs = `${sc.kind} "${sc.brief.replace(/"/g, '')}"${sc.media ? ' --media ' + sc.media : ''} --from ${styleId} --start`;
  const styleCmd = `node ~/.${isCN ? 'qoder-cn' : 'qoder'}/skills/design-taste-frontend/scripts/style.mjs ${styleArgs}`;
  const styleCmdWin = `node ~/.workbuddy/skills/design-taste-frontend/scripts/style.mjs ${styleArgs}`;
  const customNote = '';

  // ======================= 0. acceptance.md =======================
  let a = `# #${no} ${o.title} · 验收用例\n\n`;
  a += `- 发单方：${boss}　导师席：${seat}　难度：${diff} · ${score} 分　截止：12.19（周六）18:00\n`;
  a += `- 交付物：${o.deliv.join('；')}\n`;
  a += `- 部署：${local ? '**本地离线部署**（01–10 公安视觉线，运行时不得联网）' : '**线上可访问链接**（监听 PORT + 0.0.0.0，无 key 也能全流程跑）'}\n`;
  a += `- 红线（碰一条 0 分）：\n${o.redlines.map((r) => '  - ' + r).join('\n')}\n`;
  a += `\n## 验收用例（逐条打勾，现场照这个演）\n\n`;
  a += `| # | 验收标准（手册原文） | 分值 | 怎么验（导师 10 分钟内） | 对应截图 | 自测 |\n|---|---|---|---|---|---|\n`;
  rows.forEach((r, i) => {
    const self = /说明完整/.test(r.std) ? '自查' : `脚本 ${r.pts >= 30 ? 3 : r.pts >= 20 ? 2 : 1} 条`;
    const how = VERIFY[r.std] || '现场照标准逐条核对结果';
    a += `| ${i + 1} | ${r.std} | ${r.pts} | ${how} | ${shotCol(i)} | ${self} |\n`;
  });
  a += `| — | **合计** | **${sum}** | | | |\n`;
  a += `\n## 背景（手册原文）\n\n${o.fields.bg || ''}\n\n`;
  a += `## 素材来源（手册原文）\n\n${o.fields.src || ''}\n\n`;
  a += `## 要做什么（手册原文，一条不漏）\n\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
  a += `## 红线自查\n\n`;
  a += o.redlines.map((r) => `- [ ] ${r}\n      - 怎么保证：${guard(r)}\n`).join('');
  a += `\n## 本单特有交付\n\n`;
  a += `- \`code/\` 可运行（\`node server.mjs\` → http://127.0.0.1:8787）\n`;
  a += `- \`selftest/\` 自测脚本与输出（通过率 X/Y）\n`;
  a += `- \`README.md\` 一页说明（用了什么模型、许可证、自测结果、硬件环境）\n`;
  a += `- \`evidence/01..05.png\` 五张关键截图（对应上表 5 条验收）\n`;
  for (const dd of o.deliv) if (!/现场演示|截图|一页说明|可运行|可用|代码/.test(dd)) a += `- 手册要求：${dd}\n`;
  if (DOCS[no]) a += `- 本单文档：${DOCS[no]}\n`;
  a += `\n## 本单文件一览（都在 \`orders/${no}/\`）\n\n`;
  a += `| 文件 | 给谁 | 用途 |\n|---|---|---|\n`;
  a += `| \`acceptance.md\` | 全员 | 验收表 + 红线 + 接力口令（唯一权威，不许改） |\n`;
  a += `| \`PROMPT_main.md\` | Qoder | 正面提示词：做什么、怎么做好、往哪儿升级 |\n`;
  a += `| \`PROMPT_negative.md\` | Qoder | 反面约束：红线禁区 + 通用禁令（贴完正面必须接这段） |\n`;
  a += `| \`PROMPT_qoder.md\` | Qoder | 合并版，整段粘贴一次到位（= main + 设计 + API + negative + 复检） |\n`;
  a += `| \`DESIGN_SPEC.md\` | Qoder | 本单独有 UI 风格规格（风格 id、布局骨架、色彩、页面） |\n`;
  a += `| \`API_PLAN.md\` | Qoder | 可选在线能力接入方案（无 Key 自动降级，绝不泄露 Key） |\n`;
  a += `| \`TEST_PLAN.md\` | dsh / 复检 | 测试用例映射 + 红线自检 + 手工复检步骤 |\n`;
  a += `| \`redcheck.mjs\` | 全员 | \`node redcheck.mjs\` 扫红线词/占位/外链，命中就修 |\n`;
  a += `\n## 接力口令（每棒做完在下面加一行，下一棒先看这里）\n\n`;
  a += `① 完成：WorkBuddy · ${NOW} · 拆包：acceptance.md + PROMPT_main/negative/qoder + DESIGN_SPEC + API_PLAN + TEST_PLAN + redcheck.mjs\n`;
  a += `② 完成：（Qoder 写码后填）\n③ 完成：（dsh 验证后填）\n④ 完成：（Qoder 回修后填）\n⑤ 完成：（WorkBuddy 收尾后填）\n`;
  a += `\n## 本单派活\n\n- 负责：${plan.who === '暂缓' ? '暂缓（最后有余力再做；要做见 PROMPT_qoder.md，路线是本地离线视觉）' : tool + ' · ' + plan.model + '（见 PROMPT_qoder.md）'}\n- 备注：${plan.note}\n`;
  fs.writeFileSync(path.join(dir, 'acceptance.md'), a, 'utf8');
  FILES.push(`${no}/acceptance.md`);

  // ======================= 1. DESIGN_SPEC.md =======================
  const famCn = {
    photographic: '摄影', print: '印刷', space: '空间', objects: '物件', type: '字体',
    index: '索引', signal: '信号', character: '角色', workspace: '工作区', operations: '运营',
  }[libRow ? libRow.family : 'workspace'] || '工作区';
  let ds = `# #${no} ${o.title} · 设计规格（独特 UI 风格）${customNote}\n\n`;
  ds += `> 与另外 33 单不重样：本单用 **${d.style.id}**（${d.style.name}）。\n\n`;
  ds += `## 1. 风格定位\n\n`;
  ds += `- 风格 id：\`${d.style.id}\`${libRow ? `（库内 ${libRow.family} / ${famCn} 家族）` : '（自定义扩展）'}\n`;
  ds += `- 名称：${d.style.name}\n`;
  if (libRow) {
    ds += `- 库内一句话：**${libRow.hint}**\n`;
    ds += `- 形状：${libRow.shape}　导航：${libRow.nav}　动效：${libRow.motion}\n`;
    ds += `- 开场（opening）：${libRow.opening}\n`;
    ds += `- 转折（turn）：${libRow.turn}\n`;
    ds += `- 手机（phone）：${libRow.phone}\n`;
  }
  ds += `- 取骨架命令（实测可用）：\`${styleCmd}\`\n`;
  ds += `- 为什么配这单：${d.style.why}\n\n`;
  ds += `## 2. 色彩与字体\n\n`;
  ds += `- 色板：${d.style.hue}\n`;
  ds += `- 字体：${d.style.font}\n`;
  ds += `- 规则：主色 1 个 + 中性底 2 个 + 状态色 ≤4 个；正文对比度 ≥ 4.5:1，大字号标题 ≥ 3:1；不要渐变紫、不要霓虹发光、不要玻璃拟态堆叠。\n\n`;
  ds += `## 3. 页面骨架（必须长成这样，别套通用后台模板）\n\n`;
  ds += `1. **顶栏**：标题（本单名）+ 当前状态一句话 + 主操作按钮（只有一个主按钮）。\n`;
  ds += `2. **主舞台**：${libRow ? libRow.opening : '按“' + d.style.name + '”的核心隐喻布局'}——这是本单最显眼的一屏，导师第一眼看到的必须是业务对象（不是仪表盘数字堆）。\n`;
  ds += `3. **核心操作区**：${libRow ? libRow.turn : '把「要做什么」的 3 条操作放在一屏内能点到的地方'}。\n`;
  ds += `4. **结果 / 记录区**：可追溯（时间戳 / 操作人 / 状态），能导出或复制。\n`;
  ds += `5. **手机端（≤640px）**：${libRow ? libRow.phone : '单列堆叠，主按钮固定底部，字号 ≥16px'}。\n\n`;
  ds += `## 4. 功能升级（在验收表全部做到之后再做，不得碰红线）\n\n`;
  d.upgrades.forEach((u, i) => { ds += `${i + 1}. ${u}\n`; });
  ds += `\n> 升级是加分项：先把 acceptance.md 的 ${rows.length} 条验收全部做通、测试全过，再回来做升级。\n\n`;
  ds += `## 5. 不要长成这样（反 AI 味清单）\n\n`;
  ds += `- ❌ 通用后台模板：左侧二级菜单 + 四个统计卡片 + 一大片空白\n`;
  ds += `- ❌ 渐变紫 / 霓虹青 / 毛玻璃卡片雨 / 阴影乱飞\n`;
  ds += `- ❌ emoji 当图标（用内联 SVG 或字符）\n`;
  ds += `- ❌ 占位：\n`;
  ds += `- ❌ 文案堆词：「赋能」「一站式」「打造闭环」「智慧XX」\n`;
  ds += `- ✅ 每个数字旁边有单位与时间；每个按钮点了有明确结果；每张图有说明。\n`;
  fs.writeFileSync(path.join(dir, 'DESIGN_SPEC.md'), ds, 'utf8');
  FILES.push(`${no}/DESIGN_SPEC.md`);

  // ======================= 2. API_PLAN.md =======================
  const isImage = plan.type === 'image';
  let ap = `# #${no} ${o.title} · API / 能力接入方案\n\n`;
  ap += `- 定位：${local ? '**本单是本地离线线（#01–#10），严禁任何运行时外网请求**，不接任何云端 API；模型与权重全部本地加载。' : '**可选增强**：默认用本地规则/模板就能跑完全流程；配了环境变量才启用在线生成，调不通自动降级，界面不报错、流程不断。'}\n`;
  ap += `- 本单方案：${d.api}\n\n`;
  if (!local) {
    ap += `## 1. 默认（离线模板）模式 —— 必须永远可用\n\n`;
    ap += `- 不设任何环境变量时：\`node server.mjs\` 起来就是完整功能，所有生成走本地规则/内置样例。\n`;
    ap += `- 页面右上角显示当前模式：\`模板模式\` / \`在线模式\`。\n`;
    ap += `- 测试（\`node --test\`）必须在**无 Key** 条件下全绿。\n\n`;
    ap += `## 2. 在线模式（可选）接入规约\n\n`;
    ap += `- 环境变量（只放服务端，**绝不写进前端/不改 package.json 依赖**）：\n`;
    ap += `  - \`LLM_BASE_URL\` 默认 \`https://llm.markyin.com/v1\`（OpenAI 兼容 \`/chat/completions\`）\n`;
    ap += `  - \`LLM_API_KEY\` 比赛网关 Key（不设 = 模板模式）\n`;
    ap += `  - \`LLM_MODEL\` 默认按本单：${/kimi/.test(d.api) ? 'kimi-k3.1-pro' : /deepseek/.test(d.api) ? 'deepseek-v4-pro' : /qwen-image/.test(d.api) ? 'qwen-image-3.0-pro' : /qwen/.test(d.api) ? 'qwen3.8-max' : 'qwen3.8-max'}\n`;
    ap += `  - \`LLM_TIMEOUT_MS\` 默认 8000\n`;
    ap += `- 服务端加 \`POST /api/llm/chat\`（或本单对应端点）：\`{ messages, temperature }\` → 调网关 → \`{ ok, text, mode:'online' }\`；任何失败（超时/非 200/返回空）→ 立刻返回本地模板结果 + \`mode:'fallback'\`，**不重试超过 1 次**（网关 429 不重试）。\n`;
    ap += `- 安全：Key 只读 \`process.env\`；不写到响应、不写日志、不落 \`data/db.json\`；前端只调本机 \`/api/llm/*\`，不出现任何网关域名。\n`;
    ap += `- 脱敏：发出去的内容先去标识（不出现真实姓名/手机号/学号/证号），只发必需字段。\n`;
    ap += `- 提示词：系统提示里写清本单红线（同 PROMPT_negative.md），模型输出再做一次禁词过滤。\n\n`;
    if (isImage) {
      ap += `## 3. 出图（可选）\n\n`;
      ap += `- 模型：\`qwen-image-3.0-pro\`（网关），只用于生成示意配图；生成后**一律**：\n`;
      ap += `  - 图片角落加「AI 生成」标识（图上 + 页面 + 元数据字段三处）\n`;
      ap += `  - 元数据：\`aigc:true\`, \`source:"qwen-image-3.0-pro"\`, \`generatedBy\`, \`license\`\n`;
      ap += `  - ${/示意|效果图/.test(d.style.why + d.api + d.negativeExtra.join()) ? '效果图必须标「示意图」' : '不得用他人肖像/版权元素'}\n`;
      ap += `- 没 Key 时：用内置 SVG 占位图（同样带标识），功能照常演示。\n`;
    }
    ap += `## ${isImage ? 4 : 3}. 验收要点\n\n`;
    ap += `- [ ] 无 Key 启动 → 全流程可走、测试全绿\n`;
    ap += `- [ ] 配 Key → 页面出现“在线模式”，调不通时自动回落不报错\n`;
    ap += `- [ ] 前端源码 grep 不到网关域名、Key、\`sk-\`\n`;
  } else {
    ap += `## 接入规约（本地线）\n\n`;
    ap += `- 模型：本地开源模型（写明名称/版本/许可证，权重放本地 \`models/\`），断网可运行。\n`;
    ap += `- 若用本地推理服务（如 \`http://127.0.0.1:8001\`）：只允许 loopback，代码里不出现任何外网 URL。\n`;
    ap += `- 所有输出带角标「提示·待人工复核」；不输出任何身份信息；不自动定性/不自动处置。\n`;
    ap += `- 没有 GPU 时的降级：给出\`--demo\` 模式（用预置结果 JSON 走界面），并在 README 写明“演示模式，非实时推理”。\n`;
  }
  fs.writeFileSync(path.join(dir, 'API_PLAN.md'), ap, 'utf8');
  FILES.push(`${no}/API_PLAN.md`);

  // ======================= 3. PROMPT_main.md =======================
  let pm = `# #${no} ${o.title} · 正面提示词（给 ${tool}${plan.who === '暂缓' ? '' : ' · ' + plan.model}）\n\n`;
  pm += `> 粘贴顺序：本文件整段 → 再贴 \`PROMPT_negative.md\`（反面约束）。不想分两次就整段贴 \`PROMPT_qoder.md\`（两者都含）。\n\n---\n\n`;
  if (plan.who === '暂缓') {
    pm += `## 0. 本单状态\n\n`;
    pm += `本单属公安视觉线（${diff} · ${score} 分），需要本地开源视觉模型 + GPU，成本高、风险高；**当前暂缓**，等确定线跑完还有余力再做。要做时照下面开工。\n\n`;
  } else {
    pm += `## 0. 你的角色与目标\n\n`;
    pm += `你是 SAIG 比赛选手，负责订单 **#${no}「${o.title}」**（${diff} 级 · ${score} 分，导师席 ${seat}）。目标不是“交差”，而是**把这一单做到导师挑不出扣分点**：\n\n`;
    pm += `- 验收表 ${rows.length} 条 **全部做通**（逐条点得出来、测试能验到）；\n`;
    pm += `- 红线 **一条不碰**（碰一条整单 0 分，见 \`PROMPT_negative.md\`）；\n`;
    pm += `- 界面按 \`DESIGN_SPEC.md\` 做成**这一单独有的风格**（不要通用后台模板）；\n`;
    pm += `- 做完验收项后，把 \`DESIGN_SPEC.md\` 第 4 节的升级点做上去（加分项）。\n\n`;
  }
  pm += `## 1. 背景与素材（手册原文）\n\n${o.fields.bg || ''}\n\n**素材来源**：${o.fields.src || ''}\n\n`;
  pm += `## 2. 要做什么（手册原文，一条不漏）\n\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
  pm += `## 3. 验收标准（逐条做到，导师现场按这个打分）\n\n`;
  pm += `| # | 验收标准 | 分值 | 导师怎么验 |\n|---|---|---|---|\n`;
  rows.forEach((r, i) => { pm += `| ${i + 1} | ${r.std} | ${r.pts} | ${VERIFY[r.std] || ''} |\n`; });
  pm += `| — | **合计** | **${sum}** | |\n\n`;
  pm += `## 4. 交付物（全部放在 \`orders/${no}/\` 下）\n\n`;
  pm += `- \`code/\`：${local ? '本地可运行（Python/Node 均可，写明启动命令与硬件要求）' : '零依赖 Node（≥18）单页应用，\`node server.mjs\` 起 127.0.0.1:8787（**且必须监听 \`process.env.PORT\`、绑定 0.0.0.0**，线上发布靠它）'}\n`;
  pm += `- \`code/test/\`：\`node --test\`；\`acceptance.test.mjs\` 至少 ${Math.max(5, rows.length + 2)} 条，覆盖验收表每条 + 边界\n`;
  pm += `- \`selftest/run.log\`：真实跑一遍的输出（命令、时间、通过数/总数）\n`;
  pm += `- \`README.md\`：一页说明（做什么 / 一条命令怎么起 / 硬件环境 / 用了什么模型与许可证 / 自测结果 / 验收自查表 / 红线自查）\n`;
  pm += `- \`evidence/01..05.png\`：${SHOTS.join('、')}\n`;
  if (DOCS[no]) pm += `- ${DOCS[no]}\n`;
  pm += `\n## 5. 硬性技术约束\n\n`;
  pm += `- ${local ? '本地离线：运行时不联网、不调用任何云服务；权重放本地。' : '零依赖 Node（≥18）：不装任何 npm 包、不用框架/构建工具/外部 CDN/外链字体/外部图片；只用 Node 内置模块与手写 HTML/CSS/JS。'}\n`;
  pm += `- 数据存 \`code/data/db.json\`（首次运行自动建）；seed 在 \`code/lib/seed.mjs\`；**全部虚构**，不含真实个人信息。\n`;
  pm += `- ${local ? '不做人脸识别/身份比对/不做身份输出；结果一律标“提示·待人工复核”；不自动定性、不自动处置。' : '不接真实支付、不接真实短信/邮件；涉及钱只用虚拟积分（单笔上限 50 币）。'}\n`;
  pm += `- 界面开工前先定风格：\`${styleCmd}\`（已装审美技能；不会自动调用，必须点名才用）；文案用 \`taste-copywriting\`；交稿前用 \`impeccable\` 的 audit/critique 扫一遍反模式。${plan.who === '暂缓' ? '' : ''}\n`;
  pm += `- 不设演示时长上限（5 分钟不是硬要求）：功能做全，别为了“演得快”砍功能。\n\n`;
  pm += `## 6. 设计方向（详见 \`DESIGN_SPEC.md\`）\n\n`;
  pm += `- 风格：**${d.style.id}** — ${d.style.name}。${d.style.why}\n`;
  pm += `- 色：${d.style.hue}；字：${d.style.font}\n`;
  if (d.upgrades.length) pm += `- 验收做全后的升级：${d.upgrades.map((u, i) => `${i + 1}) ${u}`).join('；')}\n`;
  pm += `\n## 7. 可选在线能力（详见 \`API_PLAN.md\`）\n\n- ${d.api}\n- 原则：${local ? '本地线**禁止**外网 API，照 API_PLAN.md 的本地规约做。' : '默认本地模板可跑；设了环境变量才调网关；失败自动降级；Key 只在服务端环境变量，前端不出现。'}\n`;
  if (EXTRA[no]) pm += `\n## 8. 本单特别注意\n\n${EXTRA[no].map((x) => '- ' + x).join('\n')}\n`;
  const n9 = EXTRA[no] ? 9 : 8;
  pm += `\n## ${n9}. 做完的标准（我按这个验收）\n\n`;
  pm += `- [ ] \`${local ? '启动命令' : 'node server.mjs'}\` 能起，接口/页面正常\n`;
  pm += `- [ ] \`node --test\` 全过（把通过率写进 \`selftest/run.log\` 与 README）\n`;
  pm += `- [ ] 验收表 ${rows.length} 条逐条点得通，5 张截图位都有对应画面\n`;
  pm += `- [ ] \`node redcheck.mjs\` 0 命中（放 \`orders/${no}/redcheck.mjs\`，在 \`orders/${no}\` 下运行）\n`;
  pm += `- [ ] 在 \`acceptance.md\` 顶部「② 完成」那行填：\`Qoder ${plan.who} · ${plan.model} · <日期时间> · 产出文件：...\`\n`;
  pm += `- [ ] 只做本单，不顺手做别的单，不改 acceptance.md 验收表内容\n\n`;
  pm += `## ${n9 + 1}. 钩子（必须遵守）\n\n`;
  pm += `1. 开工前先复述：本单红线是哪几条、验收第 1/2 条怎么验、要产出哪些文件，等我回“对”再动手。\n`;
  pm += `2. 本棒做完只输出三行后停下：完成行 / 产物路径 / 下一棒贴哪份；不许顺手做下一棒。\n`;
  pm += `3. 碰到红线相关决定（人脸、真实信息、真实支付、上传真实图片、极限词、去他人标识、装依赖、删文件）立刻停，问我。\n`;
  pm += `4. 只写 \`orders/${no}/\` 下的文件；不许改 \`acceptance.md\` 验收表，只许在顶部加完成行。\n`;
  pm += `5. 同一错误连试 3 次不成就停，报“卡在哪/试过什么/需要我什么”；429 不许重试；单步 15 分钟无进展就停。\n`;
  fs.writeFileSync(path.join(dir, 'PROMPT_main.md'), pm, 'utf8');
  FILES.push(`${no}/PROMPT_main.md`);

  // ======================= 4. PROMPT_negative.md =======================
  let pn = `# #${no} ${o.title} · 反面约束提示词（防止出问题）\n\n`;
  pn += `> 用法：贴在 \`PROMPT_main.md\` 之后整段发送；\`PROMPT_qoder.md\` 已含本文件。**下面每条都是硬约束：违反任何一条，先停下改掉，再继续。**\n\n`;
  pn += `## A. 本单红线（手册原文，碰一条整单 0 分）\n\n`;
  o.redlines.forEach((r, i) => {
    pn += `${i + 1}. **红线**：${r}\n   - 怎么做到：${guard(r)}\n`;
  });
  pn += `\n## B. 本单加严禁区（本单特有，做了就算违规）\n\n`;
  d.negativeExtra.forEach((x) => {
    if (/^禁止/.test(x)) pn += `- **禁止**：${x.replace(/^禁止\s*/, '')}\n`;
    else pn += `- **禁区**：${x}\n`;
  });
  pn += `\n## C. 通用禁令（34 单都适用）\n\n`;
  pn += `1. **禁止占位与半成品**：不许出现“敬请期待 / 待补充 / TODO / 点了没反应 / 空 div 假图表 / 写死假结果”；每个按钮有响应，每个页面有真实数据或像样的空状态。\n`;
  pn += `2. **禁止引入外部依赖**：不装 npm 包、不写 \`import\` 第三方库、不引 CDN/外部字体/外部图片/外部脚本；${local ? '不出现任何外网地址（本地线断网也要能跑）。' : '不依赖任何外网资源（断网也能跑）。'}\n`;
  pn += `3. **禁止真实个人信息**：人名、手机号、学号、证号、门牌号、车牌一律虚构；不出现真实学校/单位/客户名（手册指定发单方名除外）。\n`;
  pn += `4. **禁止真实支付与真实发送**：不接支付、收款码、短信、邮件、微信推送；对外动作（发送/扣款/提交）一律先停在“待确认”。\n`;
  pn += `5. **禁止编造事实与来源**：查不到就写“暂无确切资料”；不许编许可证、不许编自测通过率、不许把没跑的测试写成通过。\n`;
  pn += `6. **禁止修改验收表**：\`acceptance.md\` 的验收标准/分值/红线内容一个字不许改，只许在顶部加完成行。\n`;
  pn += `7. **禁止越界**：只写 \`orders/${no}/\` 下的文件；不读不写别的单；不删已有文件。\n`;
  pn += `8. **禁止泄露密钥**：任何 Key/token 不得写进源码、前端、日志、db.json、README 示例（示例只写 \`<你的Key>\` 占位）。\n`;
  pn += `9. **禁止 AI 味文案**：极限词（最/第一/最正宗/全网最低/疗效/功效/包治）一律不出现；不写“赋能/一站式/闭环/智慧XX”；不堆 emoji。\n`;
  pn += `10. **禁止自评通过**：测试没真跑就不许说通过；\`node --test\` 失败先修代码，不许改测试去迁就代码（除非测试本身写错了并写明理由）。\n`;
  pn += `11. **禁止把红线做成“前端藏一下”**：校验必须在服务端也有（接口直接调也要拦住）。\n`;
  pn += `12. **禁止不可访问**：所有交互元素要能被键盘聚焦（\`button\`/\`a\` 语义、\`aria-label\`），对比度 ≥4.5:1，移动端不横向滚动。\n\n`;
  pn += `## D. 提交前逐条自检（跑完贴输出）\n\n`;
  pn += `- [ ] 在 \`orders/${no}\` 下跑 \`node redcheck.mjs\` → 0 命中\n`;
  pn += `- [ ] \`cd code && node --test\` → 全部通过\n`;
  pn += `- [ ] 页面逐条对照 A 区红线：没有一条擦边\n`;
  pn += `- [ ] 没有 \`sk-\` 密钥、没有网关域名出现在前端源码\n`;
  pn += `- [ ] \`acceptance.md\` 验收表未被改动（git diff 或人工比对）\n`;
  pn += `- [ ] 测试覆盖 ${rows.length} 条验收 + 边界（超限/空输入/非法输入）\n`;
  pn += `\n> 若某条红线与功能冲突：**砍功能，不碰红线**。拿不准就停在“待确认”，并在完成行里写明。\n`;
  fs.writeFileSync(path.join(dir, 'PROMPT_negative.md'), pn, 'utf8');
  FILES.push(`${no}/PROMPT_negative.md`);

  // ======================= 5. TEST_PLAN.md =======================
  let tp = `# #${no} ${o.title} · 复检计划\n\n`;
  tp += `- 谁复检：dsh（终审 deepseek-v4-pro + 红队 qwen3.8-max/glm-5.4 换一家挑刺）→ Qoder 回修 → WorkBuddy 人工复检\n`;
  tp += `- 复检三层：**自动**（测试 + 红线扫描）→ **人工**（导师视角 10 分钟走一遍）→ **挑刺**（换模型按验收表找漏洞）\n\n`;
  tp += `## 1. 验收条 ↔ 自动测试映射（\`code/test/acceptance.test.mjs\`）\n\n`;
  tp += `| # | 验收条 | 分值 | 测试要点（至少 1 条，≥30 分至少 3 条） |\n|---|---|---|---|\n`;
  rows.forEach((r, i) => {
    const t = r.pts >= 30 ? `主流程断言 + 2 个边界（空输入 / 超限 / 非法输入）` : r.pts >= 20 ? `主流程断言 + 1 个边界` : `1 条断言`;
    tp += `| ${i + 1} | ${r.std} | ${r.pts} | 用接口或纯函数直测：${t}；${VERIFY[r.std] || ''} |\n`;
  });
  tp += `\n**必测边界（与验收条无关但导师爱试）**\n\n`;
  tp += `- 空输入 / 超长输入 / 非法字符 / 重复提交 / 刷新页面后数据还在\n`;
  tp += `- 并发两个请求不互相踩（同一数据两次写 → 后到者见到最新值）\n`;
  tp += `- 服务重启后 \`data/db.json\` 数据不丢\n`;
  tp += `- 接口不传参数 / 传错类型 → 返回 4xx 且不崩\n\n`;
  tp += `## 2. 红线自动扫描（\`node redcheck.mjs\`，在 \`orders/${no}\` 下跑）\n\n`;
  tp += `扫描项（命中即失败）：\n\n`;
  tp += `- 占位词：\`TODO|FIXME|敬请期待|待补充|lorem ipsum\`\n`;
  tp += `- 外部资源：\`cdn|unpkg|jsdelivr|fonts.googleapis|fonts.gstatic\`\n`;
  tp += `- 硬编码密钥：\`sk-[A-Za-z0-9_-]{16,}\`\n`;
  tp += `- 敏感词/外网：按本单红线自动生成（见脚本里的 \`PATTERNS\`）\n\n`;
  tp += `## 3. 导师视角手工复检（按顺序做，10 分钟内）\n\n`;
  tp += `1. 打开首页：第一眼能看懂这是干什么的、主按钮在哪（3 秒内）\n`;
  tp += `2. 走一遍主流程：从输入到出结果，**不用看说明**\n`;
  rows.forEach((r, i) => { tp += `3.${i + 1} 验收 ${i + 1}：${VERIFY[r.std] || r.std}\n`; });
  tp += `   - 记录：通过 / 不通过 + 不通过的具体现象（一句话）\n`;
  tp += `4. 红线：逐条对照 \`acceptance.md\` 的「红线自查」，每个勾选框都能指出证据（代码位置或页面位置）\n`;
  tp += `5. 手机宽度 390px 看一遍：不横向滚动、按钮点得到、字号不糊\n`;
  tp += `6. 断网刷新：${local ? '功能照常（本地线硬要求）' : '页面功能照常（不依赖外网）'}\n`;
  tp += `7. 截 5 张图存 \`evidence/01..05.png\`（对应 \`acceptance.md\` 的截图列）\n\n`;
  tp += `## 4. 红队挑刺（dsh 做，只写报告不改代码）\n\n`;
  tp += `- 把 \`acceptance.md\` + \`code/\` 文件清单 + 关键片段发 \`qwen3.8-max\`（或 \`glm-5.4\`，换一家、不自评），问：「按这 ${rows.length} 条标准逐条判定 通过/不通过 + 缺陷 + 严重度，只列缺陷」\n`;
  tp += `- 输出 \`orders/${no}/REDTEAM.md\`：\`| 验收条 | 判定 | 缺陷 | 严重度 |\`\n`;
  tp += `- 可复现的具体缺陷 → 补成测试用例（放 \`acceptance.test.mjs\`），交回 Qoder 修\n\n`;
  tp += `## 5. 复检记录（每轮填一行）\n\n`;
  tp += `| 轮次 | 时间 | 自动通过 | 红线扫描 | 人工复检 | 红队缺陷 | 结论 |\n|---|---|---|---|---|---|---|\n`;
  tp += `| R1 | | / | 命中 N | 通过 N/${rows.length} | N 条 | 待修 / 通过 |\n`;
  tp += `\n**过关线**：自动测试全过 + 红线 0 命中 + 人工复检 ${rows.length}/${rows.length} + 红队无“严重”缺陷。没过线不进收尾。\n`;
  fs.writeFileSync(path.join(dir, 'TEST_PLAN.md'), tp, 'utf8');
  FILES.push(`${no}/TEST_PLAN.md`);

  // ======================= 6. redcheck.mjs =======================
  const pats = [];
  const reqs = [];
  const seen = new Set();
  const seenReq = new Set();
  const add = (re, label) => { if (!seen.has(re)) { seen.add(re); pats.push({ re, label }); } };
  const addReq = (re, label) => { if (!seenReq.has(re)) { seenReq.add(re); reqs.push({ re, label }); } };
  for (const r of o.redlines) {
    for (const hit of redScan(r)) {
      if (hit[2] === 'require') addReq(hit[0], hit[1]); else add(hit[0], hit[1]);
    }
  }
  // 由 negativeExtra 补充（去水印/极限词/真实信息等）
  for (const x of d.negativeExtra) {
    if (/去水印|去除.*标识/.test(x)) add('去水印|去除.{0,6}标识|remove.?watermark|stripWatermark', '去除他人标识');
    if (/极限词|最正宗|最低价|夸大/.test(x)) add('最正宗|最好吃|第一名|最低价|最便宜|全网最低|药到病除|疗效|功效|包治', '极限词/功效');
    if (/奇装异服/.test(x)) add('奇装异服', '禁用词：奇装异服');
    if (/手机号|学号/.test(x)) add('1[3-9]\\d{9}', '疑似真实手机号');
    if (/真实.*信息|真实员工|真实学生/.test(x)) add('1[3-9]\\d{9}', '疑似真实手机号');
  }
  if (local) add('https?://(?!127\\.0\\.0\\.1|localhost|www\\.w3\\.org)', '外网 URL（本地线禁止）');
  if (plan.type === 'image') addReq('AI 生成', 'AI 生成图须带“AI 生成”标识');
  if (o.redlines.some((r) => /只作“提示”/.test(r))) addReq('待人工复核', '结果页须带“待人工复核”角标（公安线）');
  const redScript = `// 红线 / 反模式扫描：在 orders/${no} 下运行  node redcheck.mjs
// 扫 code/ 与 README.md（不含 acceptance.md / PROMPT_*.md / TEST_PLAN.md / DESIGN_SPEC.md 自身的说明文字）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = import.meta.dirname;
const SKIP = /(^|[\\\\/])(node_modules|\\.git|data)([\\\\/]|$)/;
const ONLY_DOC = /^(acceptance|PROMPT_main|PROMPT_negative|PROMPT_qoder|TEST_PLAN|DESIGN_SPEC|API_PLAN|redcheck)\\./;

// 基础检查（所有单都开）
const BASE = [
  { re: '\\\\b(TODO|FIXME)\\\\b|敬请期待|待补充|lorem ipsum', label: '占位词', flags: 'i' },
  { re: 'https?://(?:cdn|unpkg|cdn\\\\.jsdelivr|fonts\\\\.googleapis|fonts\\\\.gstatic|cdnjs)', label: '外部 CDN', flags: 'i' },
  { re: 'sk-[A-Za-z0-9_-]{16,}', label: '硬编码密钥', flags: '' },
];
// 本单红线 / 禁区（自动生成，命中即失败）
const PATTERNS = ${JSON.stringify(pats, null, 2)};
// 必须出现（收尾扫描时如果 code 还没写不许误报，用 --strict 才查）
const REQUIRED = ${JSON.stringify(reqs, null, 2)};

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p, out);
    else if (/\\.(mjs|js|html|css|json|md|txt|svg|py)$/.test(e.name)) out.push(p);
  }
  return out;
}

const STRICT = process.argv.includes('--strict');
const codeDir = path.join(ROOT, 'code');
const files = walk(codeDir).concat(
  fs.existsSync(path.join(ROOT, 'README.md')) ? [path.join(ROOT, 'README.md')] : [],
  fs.existsSync(path.join(ROOT, 'docs')) ? walk(path.join(ROOT, 'docs')) : []
);

let hits = 0;
const rows = [];
let scanned = 0;
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\\\/g, '/');
  if (ONLY_DOC.test(path.basename(f))) continue;
  scanned++;
  const lines = fs.readFileSync(f, 'utf8').split(/\\r?\\n/);
  lines.forEach((line, i) => {
    for (const p of [...BASE, ...PATTERNS]) {
      const re = new RegExp(p.re, p.flags || '');
      if (re.test(line)) { hits++; rows.push({ f: rel + ':' + (i + 1), label: p.label, text: line.trim().slice(0, 120) }); break; }
    }
  });
}

let missReq = 0;
const all = scanned ? files.filter((f) => !ONLY_DOC.test(path.basename(f))).map((f) => fs.readFileSync(f, 'utf8')).join('\\n') : '';
if (REQUIRED.length && !all) {
  console.log('# redcheck #${no}  code/ 还没有内容（跳过 require 检查）');
} else {
  for (const q of REQUIRED) {
    if (!new RegExp(q.re).test(all)) {
      if (STRICT) { missReq++; console.log('  ✗ [须出现] ' + q.label); }
      else console.log('  ! [待补] ' + q.label + '（收尾用 --strict 复查）');
    }
  }
}
const total = hits + missReq;
console.log('# redcheck #${no}  scanned ' + scanned + ' files, hits: ' + hits + (missReq ? ', missing: ' + missReq : ''));
for (const r of rows) console.log('  ✗ [' + r.label + '] ' + r.f + '  →  ' + r.text);
if (total) {
  console.log('\\n命中 ' + total + ' 处：逐条确认是否真违反红线；误报请在脚本 PATTERNS/REQUIRED 里加豁免并写明理由。');
  process.exitCode = 1;
} else {
  console.log('通过：未命中红线词 / 占位 / 外链 / 硬编码密钥' + (STRICT && REQUIRED.length ? '，必含标记齐全' : '') + '。');
}
`;
  fs.writeFileSync(path.join(dir, 'redcheck.mjs'), redScript, 'utf8');
  FILES.push(`${no}/redcheck.mjs`);

  // ======================= 7. PROMPT_qoder.md（合并版） =======================
  let pq = `# #${no} ${o.title} · 开工提示词（合并版：正面 + 设计 + 可选API + 反面 + 复检）\n\n`;
  pq += `模型：${plan.model}　工具：${tool}　${plan.who === '暂缓' ? '状态：**暂缓**（要做时照此开工）' : '状态：可直接开工'}\n\n---\n\n`;
  pq += `## 一、正面任务（做什么）\n\n`;
  pq += `你要在 \`orders/${no}/code/\` 里做一个${local ? '**本地可运行**的' : '**零依赖 Node（≥18）**'}单页应用，完成 SAIG 比赛订单 **#${no}「${o.title}」**（${diff} 级 · ${score} 分，${seat}）。不要用任何 npm 包、不用框架/构建工具/外部 CDN；${local ? '本地离线（不联网）、Python 或 Node 均可，写明启动命令与硬件要求' : '一个 \`server.mjs\` 起在 127.0.0.1:8787，且必须监听 \`process.env.PORT\` 并绑定 0.0.0.0'}。\n\n`;
  pq += `**背景（手册原话）**：${o.fields.bg || ''}\n\n`;
  pq += `**素材来源**：${o.fields.src || ''}\n\n`;
  pq += `**要做什么（照做，一条不漏）**\n${o.todo.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n`;
  pq += `**硬性验收（必须全部做到，我逐条验）**\n${rows.map((r, i) => `${i + 1}. ${r.std}（${r.pts} 分）— 验法：${VERIFY[r.std] || ''}`).join('\n')}\n\n`;
  pq += `**本单特别注意**\n${(EXTRA[no] || []).map((x) => '- ' + x).join('\n') || '- 无额外提醒，按验收表做全'}\n\n`;
  pq += `## 二、设计方向（本单独有，详见 DESIGN_SPEC.md）\n\n`;
  pq += `- 风格：**${d.style.id}** — ${d.style.name}${customNote}\n- 为什么：${d.style.why}\n- 色：${d.style.hue}\n- 字：${d.style.font}\n`;
  if (libRow) pq += `- 布局骨架：开场—${libRow.opening}；转折—${libRow.turn}；手机—${libRow.phone}\n`;
  pq += `- 验收做全后的升级：${d.upgrades.map((u, i) => `${i + 1}) ${u}`).join('；')}\n`;
  pq += `- 先取骨架：\`${styleCmd}\`；文案用 \`taste-copywriting\`；交稿前 \`impeccable\` audit/critique 扫反模式（技能已装，要点名才会用）\n\n`;
  pq += `## 三、可选在线能力（详见 API_PLAN.md）\n\n- ${d.api}\n- 原则：${local ? '本地线**禁止**外网 API；只做本地模型/本地规则。' : '**默认离线模板全流程可用**；设了 \`LLM_BASE_URL\`/\`LLM_API_KEY\`/\`LLM_MODEL\` 才调网关（OpenAI 兼容），调不通自动降级且不报错；Key 只在服务端环境变量，前端不出现任何网关地址或 Key。'}\n\n`;
  pq += `## 四、反面约束（硬约束，违反先改再继续）\n\n`;
  pq += `**红线（碰一条整单 0 分）**\n${o.redlines.map((r, i) => `${i + 1}. ${r}（怎么保证：${guard(r)}）`).join('\n')}\n\n`;
  pq += `**本单加严禁区**\n${d.negativeExtra.map((x) => '- ' + x).join('\n')}\n\n`;
  pq += `**通用禁令**\n- 不占位/不半成品（无 TODO/敬请期待/点了没反应/假图表）\n- 不装 npm 包、不引 CDN/外链字体图片；${local ? '不出现任何外网地址' : '断网可跑'}\n- 不出现真实个人信息（姓名/手机号/学号/证号/门牌/车牌全虚构）\n- 不接真实支付、真实短信/邮件/推送；对外动作一律先“待确认”\n- 不编造事实/许可证/自测通过率；查不到写“暂无确切资料”\n- 不改 \`acceptance.md\` 验收表；只写 \`orders/${no}/\`；不删文件\n- 不泄露 Key（不写源码/前端/日志/db.json/README）\n- 不写极限词（最/第一/最正宗/最低价/疗效/功效）；不堆 emoji、不做渐变紫霓虹\n- 校验服务端也做（不许只前端藏）\n- 测试没跑不许说通过；不许改测试迁就代码\n\n## 五、交付与收尾\n\n**必须产出**\n- \`code/\`：${local ? '本地可运行程序（含启动脚本）' : '\`server.mjs\` + \`public/\`（手写 HTML/CSS/JS）+ \`lib/seed.mjs\`'} + \`code/data/db.json\`（首次运行自动建）\n- \`code/package.json\`：\`{"name":"saig-${no}","private":true,"type":"module","scripts":{"start":"node server.mjs","test":"node --test"}}\`，**无 dependencies**\n- \`code/test/acceptance.test.mjs\`：node:test ≥${Math.max(5, rows.length + 2)} 条，覆盖验收表每条 + 边界\n- \`selftest/run.log\`（真实跑的输出）、\`README.md\`（一页说明）、\`evidence/01..05.png\`${DOCS[no] ? '、' + DOCS[no] : ''}\n\n**完成标准（我按这个验收）**\n- ${local ? '启动命令' : 'node server.mjs'} 能起，验收表 ${rows.length} 条逐条点得通\n- \`cd code && node --test\` 全过，贴通过率到 \`selftest/run.log\`\n- 在 \`orders/${no}\` 下 \`node redcheck.mjs\` → 0 命中\n- 在 \`acceptance.md\` 顶部「② 完成」填：\`Qoder ${plan.who} · ${plan.model} · <时间> · 产出文件：...\`\n- 只做本单，不顺手做别的单；不改验收表内容\n- 功能做全后有余力再做升级点（升级不得碰红线）\n\n**钩子**：① 开工前复述红线/前两条验收怎么验/产出文件，等回“对”；② 做完只输出三行后停（完成行/产物路径/下一棒贴哪份）；③ 碰红线相关决定立刻停问；④ 只写 \`orders/${no}/\`；⑤ 同一错误 3 次不成/429/单步 15 分钟无进展就停并报状态。\n`;
  fs.writeFileSync(path.join(dir, 'PROMPT_qoder.md'), pq, 'utf8');
  FILES.push(`${no}/PROMPT_qoder.md`);

  INDEX.push({ no, title: o.title, diff, score, seat, who: plan.who, type: plan.type, note: plan.note, model: plan.model, style: styleId, rows: rows.length, sum, reds: o.redlines.length });
}

// ---------- 归档 #11 旧版提示词 ----------
try {
  const old = ['PROMPT_dsh.md', 'PROMPT_fix.md', 'PROMPT_workbuddy.md'];
  const adir = path.join(ROOT, 'orders/_archive/11_旧提示词');
  for (const f of old) {
    const src = path.join(ROOT, 'orders/11', f);
    if (fs.existsSync(src)) {
      fs.mkdirSync(adir, { recursive: true });
      fs.renameSync(src, path.join(adir, f));
    }
  }
} catch {}

// ---------- 总索引 ----------
let idx = `# 34 单拆包总索引（WorkBuddy · ${NOW} 升级版）\n\n`;
idx += `- 手册：\`C:\\Users\\liush\\Downloads\\SAIG比赛订单手册_34道需求_1218.docx\`\n`;
idx += `- 每单一个文件夹 \`orders/<NN>/\`（01–34），每单 **8 个文件**：\n`;
idx += `  - \`acceptance.md\` 验收用例 + 分值 + 怎么验 + 红线 + 接力口令\n`;
idx += `  - \`PROMPT_main.md\` 正面提示词　\`PROMPT_negative.md\` 反面约束提示词　\`PROMPT_qoder.md\` 合并版（整段粘贴）\n`;
idx += `  - \`DESIGN_SPEC.md\` 独特风格规格　\`API_PLAN.md\` 可选在线能力　\`TEST_PLAN.md\` 复检计划　\`redcheck.mjs\` 红线扫描\n`;
idx += `- 部署：**#01–#10 本地离线部署**；**#11–#34 线上可访问链接**\n`;
idx += `- 验收表分值已逐单核对：34 单全部合计 100 分；红线 ${INDEX.reduce((s, r) => s + r.reds, 0)} 条，反面提示逐条覆盖\n\n`;
idx += `| 单 | 题目 | 难度·分值 | 导师席 | 负责 | 模型 | 风格 id | 部署 | 拆包 |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const r of INDEX) {
  idx += `| #${r.no} | ${r.title} | ${r.diff} · ${r.score} | ${r.seat} | ${r.who} | ${r.model} | ${r.style} | ${Number(r.no) <= 10 ? '本地' : '线上'} | ✅ 8 文件 |\n`;
}
idx += `\n## 派活汇总\n`;
const byCat = {};
for (const r of INDEX) (byCat[r.who] ||= []).push('#' + r.no);
for (const [k, v] of Object.entries(byCat)) idx += `- ${k}（${v.length} 单）：${v.join('、')}\n`;
idx += `\n## 怎么用（最短路径）\n`;
idx += `1. 给 Qoder：把 \`orders/<NN>/PROMPT_qoder.md\` 整段贴过去（已含正面 + 设计 + API + 反面 + 复检）。\n`;
idx += `2. 给 dsh：\`orders/<NN>/TEST_PLAN.md\` + \`PROMPT_negative.md\`，按 \`TEST_PLAN.md\` 第 1/2/4 节写测试、扫红线、出 \`REDTEAM.md\`。\n`;
idx += `3. 给 WorkBuddy：\`orders/复检清单.md\` + \`orders/部署说明.md\`，截图、发布、填完成行。\n`;
idx += `4. 全局文件：\`orders/复检清单.md\`（三层复检 + 分线专项）、\`orders/部署说明.md\`（11–34 发布参数与 domainPrefix 表 + 01–10 本地离线步骤）、\`orders/进度看板.md\`（34 行进度）。\n\n`;
idx += `## 类型\n- web：零依赖 Node 页面 + 接口\n- image：在 web 基础上加 qwen-image-3.0-pro 出图（一律加「AI 生成」标识）\n- vision：公安视觉推理，本地模型 + GPU，暂缓\n`;
fs.writeFileSync(path.join(ROOT, 'orders', '00_总索引.md'), idx, 'utf8');

console.log('generated orders:', INDEX.length, 'files:', FILES.length);
console.log('sum!=100:', INDEX.filter((r) => r.sum !== 100).map((r) => r.no).join(',') || 'none');
console.log('by who:', Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, v.length])));