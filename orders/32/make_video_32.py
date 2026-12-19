# -*- coding: utf-8 -*-
# 订单#32 精装版视频：sightline 纸感主题 + 章节进度条 + 淡入 + 代码/数据/链路展示 + 桌面 32.mp4 实机录像 + 片头片尾
import os
import subprocess
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\liush\Desktop'
OUT = os.path.join(ROOT, '订单32-完整演示.mp4')
OP_VIDEO = os.path.join(ROOT, '32.mp4')
THIS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_CANDIDATES = [
    os.path.abspath(os.path.join(THIS_DIR, '..', '..')),
    r'C:\Users\liush\tools\saig-repo',
    THIS_DIR,
]

W, H, FPS = 1280, 720, 24
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
MONO = r'C:\Windows\Fonts\consola.ttf'
if not os.path.exists(FONTB):
    FONTB = FONT


def font(sz, bold=False):
    return ImageFont.truetype(FONTB if bold else FONT, sz)


def mono(sz):
    return ImageFont.truetype(MONO, sz)


def has_cjk(s):
    return any('\u4e00' <= ch <= '\u9fff' or ch in '（）：，、·→—…“”‘’；' for ch in s)


def codefont(sz, text):
    # 含中文的代码行用雅黑（Consolas 无中文字形会乱码），纯英文代码用 Consolas
    return font(sz, False) if has_cjk(text) else mono(sz)


def latest_commit():
    for repo in REPO_CANDIDATES:
        if not os.path.isdir(os.path.join(repo, '.git')):
            continue
        try:
            r = subprocess.run(
                ['git', '-C', repo, 'log', '-1', '--format=%h %cs', '--', 'orders/32'],
                capture_output=True, text=True, timeout=10
            )
            line = (r.stdout or '').strip().splitlines()[0].strip() if (r.stdout or '').strip() else ''
            if r.returncode == 0 and line:
                return line
        except Exception:
            pass
    return 'main'


def clip(s, n=64):
    s = str(s or '').strip()
    return s if len(s) <= n else s[:n - 1] + '…'


def recent_log(n=3):
    for repo in REPO_CANDIDATES:
        if not os.path.isdir(os.path.join(repo, '.git')):
            continue
        try:
            r = subprocess.run(
                ['git', '-C', repo, 'log', f'-{n}', '--format=%h %cs %s', '--', 'orders/32'],
                capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=10
            )
            lines = [x.strip() for x in (r.stdout or '').splitlines() if x.strip()]
            if r.returncode == 0 and lines:
                return lines
        except Exception:
            pass
    return [latest_commit()]


# sightline 主题（呼应 #32 砖红 + 米白 + 墨绿）
C_BG1 = (251, 247, 239)
C_BG2 = (240, 231, 216)
C_FG = (35, 38, 43)
C_SUB = (112, 100, 88)
C_ACC = (164, 59, 47)
C_GOLD = (160, 112, 42)
C_GREEN = (45, 106, 90)
C_CODE = (27, 88, 82)
C_INK = (38, 34, 30)


def gradient_bg():
    top = np.array(C_BG1, dtype=np.float32)
    bot = np.array(C_BG2, dtype=np.float32)
    t = np.linspace(0, 1, H)[:, None, None]
    grad = (top[None, None, :] * (1 - t) + bot[None, None, :] * t).astype(np.uint8)
    return np.repeat(grad, W, axis=1)


def draw_center(d, y, text, f, fill):
    w = d.textlength(text, font=f)
    d.text(((W - w) / 2, y), text, font=f, fill=fill)


def draw_card(lines, title, idx, total, accent=C_ACC, subtitle=None):
    bg = gradient_bg()
    pil = Image.fromarray(cv2.cvtColor(bg, cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)

    seg_w = W / total
    for i in range(total):
        if i < idx - 1:
            col = accent + (255,)
        elif i == idx - 1:
            col = C_GOLD + (255,)
        else:
            col = (35, 38, 43, 42)
        d.rectangle([int(i * seg_w) + 3, 0, int((i + 1) * seg_w) - 3, 7], fill=col)

    d.text((60, 22), f'{idx:02d} / {total:02d}', font=font(18, True), fill=C_SUB + (255,))
    y = 72
    if title:
        d.text((60, y), title, font=font(36, True), fill=accent + (255,))
        y += 56
        d.rectangle([60, y, 180, y + 4], fill=C_GOLD + (255,))
        y += 16
    if subtitle:
        d.text((60, y), subtitle, font=font(19), fill=C_SUB + (255,))
        y += 48

    content_y = y
    tmp = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(tmp)
    cy = y
    rendered = []
    for text, sz, color, bold, gap, iscode in lines:
        f = codefont(sz, text) if iscode else font(sz, bold)
        maxw = W - 150
        cur = ''
        for ch in text:
            if td.textlength(cur + ch, font=f) > maxw:
                rendered.append((cur, cy, sz, color, bold, iscode))
                cy += sz + 7
                cur = ch
            else:
                cur += ch
        if cur:
            rendered.append((cur, cy, sz, color, bold, iscode))
            cy += sz + 7
        cy += gap

    d.rounded_rectangle([48, content_y - 14, W - 48, min(cy + 8, H - 48)], radius=16,
                        fill=(255, 255, 255, 150), outline=(35, 38, 43, 42), width=1)
    d.rectangle([48, content_y - 14, 54, min(cy + 8, H - 48)], fill=accent + (255,))
    for txt, ty, sz, color, bold, iscode in rendered:
        f = codefont(sz, txt) if iscode else font(sz, bold)
        d.text((74, ty), txt, font=f, fill=color + (255,))
    if cy > H - 54:
        print(f'[warn] card {idx} text bottom={cy:.0f} exceeds safe area {H - 54}')

    d.text((60, H - 34), 'SAIG 数命SPU 大赛 · 订单 #32 巴公房子中英文住客助手', font=font(15), fill=C_SUB + (220,))
    right = 'GitHub: FadeA1/saig-2026-orders'
    rw = d.textlength(right, font=font(14))
    d.text((W - 60 - rw, H - 33), right, font=font(14), fill=C_SUB + (180,))
    out = Image.alpha_composite(pil, ov).convert('RGB')
    return cv2.cvtColor(np.array(out), cv2.COLOR_RGB2BGR)


def fade(frames, n=8):
    if not frames:
        return frames
    base = frames[0]
    out = []
    for i in range(min(n, len(frames))):
        out.append((base.astype(np.float32) * ((i + 1) / n)).astype(np.uint8))
    out.extend(frames[n:])
    return out


def card_seg(lines, dur, title, idx, total, accent=C_ACC, subtitle=None):
    fr = draw_card(lines, title, idx, total, accent, subtitle)
    return fade([fr] * int(dur * FPS))


def write_seg(frames, path):
    w = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
    for f in frames:
        w.write(f)
    w.release()


# 行格式: (text, size, color, bold, gap, iscode)
def L(t, sz=24, c=C_FG, b=False, g=6, code=False):
    return (t, sz, c, b, g, code)


segs = []


# 片头
def title_seg():
    bg = gradient_bg()
    pil = Image.fromarray(cv2.cvtColor(bg, cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    # 顶部细进度条
    d.rectangle([0, 0, W, 7], fill=(164, 59, 47, 210))
    d.text((60, 78), 'SAIG 数命SPU 2026 · T06 社区与本地服务', font=font(21, True), fill=C_ACC + (255,))
    d.text((W - 60 - d.textlength('订单 #32', font=font(21, True)), 78), '订单 #32', font=font(21, True), fill=C_SUB + (255,))

    draw_center(d, 200, '巴公房子住客问询值班台', font(52, True), C_ACC + (255,))
    draw_center(d, 284, '中英文住客助手 · 订单 #32', font(28, True), C_FG + (255,))
    d.rectangle([W // 2 - 70, 340, W // 2 + 70, 344], fill=C_GOLD + (255,))
    draw_center(d, 368, '55 组双语知识库 · 8 条公开出处 · 一键转前台 · 14/14 自测', font(22), C_FG + (230,))
    draw_center(d, 410, '住客页 + 独立前台值班台 · 零依赖 Node · 无 Key 也能全流程运行', font(20), C_SUB + (255,))
    d.rounded_rectangle([W // 2 - 310, 520, W // 2 + 310, 566], radius=10,
                        fill=(255, 255, 255, 140), outline=(164, 59, 47, 90), width=1)
    draw_center(d, 530, '线上：guest-guide-67079.app.workbuddy.host', font(19, True), C_CODE + (255,))
    draw_center(d, 618, '源码：github.com/FadeA1/saig-2026-orders/tree/main/orders/32', font(18), C_SUB + (230,))
    out = Image.alpha_composite(pil, ov).convert('RGB')
    fr = cv2.cvtColor(np.array(out), cv2.COLOR_RGB2BGR)
    frames = [fr] * int(3 * FPS)
    return fade(frames, 8)


segs.append(title_seg())

# ① 产品介绍
segs.append(card_seg([
    L('外宾和选手住巴公房子，想知道入住、早餐、设施、周边、交通和这栋楼的历史。', 24, C_FG, False, 10),
    L('中英文一键切换：中文问中文答，英文问英文答，用词自然不生硬。', 24, C_FG, False, 6),
    L('55 组双语问答覆盖 7 类问题；历史题逐条标公开出处 [S1]–[S8]。', 24, C_FG, False, 6),
    L('答不上来不猜：停下来给换问法提示，并引导一键转前台。', 24, C_FG, False, 6),
    L('一键转前台：生成交接单，独立前台值班台实时接起并可与住客对话。', 24, C_FG, False, 6),
    L('不收集住客证件信息：只留可选房号；无 Key 也能全流程运行。', 24, C_GOLD, True, 10),
    L('（运营类信息为演示自拟，以酒店前台当日告知为准；资料均来自公开出处）', 18, C_SUB, False, 0),
], 18, '① 产品介绍', 1, 8, subtitle='Product Introduction · 中英文住客问询值班台'))

# ② 项目结构与数据
segs.append(card_seg([
    L('orders/32/code/          启动：node server/server.js（默认 :4173）', 21, C_ACC, True, 3, True),
    L('public/orders/32/         前端：原生 JS + CSS，无构建、无外链', 21, C_CODE, False, 2, True),
    L('  index.html + app.js      住客问询页 + 问答/转前台/模型设置', 20, C_FG, False, 2, True),
    L('  desk.html + desk-page.js 独立前台值班台（storage + 1s 轮询同步）', 20, C_FG, False, 2, True),
    L('  desk.js + kb.js          匹配/交接单 + 55 组双语问答 + 8 出处', 20, C_FG, False, 2, True),
    L('  stay.css                 sightline：砖红 #a43b2f + 米白 + 墨绿', 20, C_FG, False, 2, True),
    L('server/                   后端：零依赖 Node ≥20 原生 http', 21, C_CODE, False, 2, True),
    L('  server.js               静态托管 + 路由 + /api/source.zip 源码包', 20, C_FG, False, 2, True),
    L('  stay-api.js             /api/stay/status · /api/stay/chat', 20, C_FG, False, 2, True),
    L('  engine/ + 其它 *-api.js  工作台其它模块与纯函数（本单不依赖）', 20, C_FG, False, 2, True),
    L('test/stay.test.js         14 项自测（node:test）；data/ 运行期数据不入库', 20, C_FG, False, 8, True),
    L('数据：本项目不依赖数据库；转接单存 localStorage（bg32_handoffs，同源共享，最多 50 条）。', 20, C_GOLD, True, 3),
    L('Key 只存本机/环境变量/内存，不落盘、不回显；工作台其它模块运行期数据落 data/*.json（不入库）。', 20, C_FG, False, 0),
], 23, '② 项目结构与数据', 2, 8, subtitle='Local Folder · 前端 public/orders/32 与后端 server/ 分离'))

# ③ 后端代码与接口
segs.append(card_seg([
    L('server/server.js — HTTP 服务与路由', 23, C_ACC, True, 4),
    L('  GET / 与 /orders/32  → 直接 200 返回住客页（不 302，线上不丢 sharecode 口令）', 20, C_FG, False, 3),
    L('  /api/stay/* → stayHandler；GET /api/source.zip → 源码包（不含 data/）', 20, C_FG, False, 3),
    L('  其余 /api/shop、/api/venue、/api/opc、/api/llm、/api/pricemenu 为工作台接口', 20, C_FG, False, 10),
    L('server/stay-api.js — createStayHandler()', 23, C_ACC, True, 4),
    L("  GET  /api/stay/status → { configured, mode: 'online' | 'template', model }", 19, C_CODE, False, 3, True),
    L("  POST /api/stay/chat   → 校验 messages（≤12 条、单条 ≤4000 字）", 19, C_CODE, False, 3, True),
    L("  无 Key 且页面未填 → 503 { ok:false, mode:'fallback' }，页面回落本地知识库", 20, C_FG, False, 3),
    L("  有 Key → fetch(`${baseUrl}/chat/completions`)，Bearer 仅放请求头，AbortSignal 8s 超时", 19, C_CODE, False, 3, True),
    L('  上游超时 / 失败 / 空内容 → 504/502 fallback，只试 1 次不重试', 20, C_FG, False, 3),
    L('安全：Key 只在内存使用，不回显、不落盘、不写日志；源码无硬编码 Key', 21, C_GOLD, True, 0),
], 25, '③ 后端代码与接口', 3, 8, subtitle='Backend & API Routes · server/server.js + server/stay-api.js'))

# ④ 前端关键逻辑与请求链路
segs.append(card_seg([
    L('public/orders/32/app.js（匹配/交接单纯函数在 desk.js、kb.js）', 22, C_ACC, True, 4, True),
    L('  sendQuestion(raw) → answerQuery()：先查本地知识库（关键词 + 英文词干 + 寒暄）', 20, C_FG, False, 3),
    L('  命中 → 直接渲染回答与 [S1]–[S8] 出处卡片，不调用模型', 20, C_FG, False, 3),
    L('  未命中 → askModel()：POST /api/stay/chat（可带页面模型设置 llmKey / llmModel）', 20, C_FG, False, 3),
    L('  回复过 checkAiReply() 守门；空话/UNSURE/无效 → 回落「不知道就停下」+ 转前台', 20, C_FG, False, 3),
    L('  openHandoff() → buildHandoffTicket() → localStorage[bg32_handoffs] → 交接单弹窗', 20, C_FG, False, 3),
    L('  desk-page.js：storage 事件 + setInterval(tick, 1000) 实时同步接起/回复/归档', 20, C_FG, False, 10),
    L('请求链路（前端不直连数据库/上游）', 22, C_ACC, True, 4),
    L("  浏览器 app.js → fetch('/api/stay/chat') → server.js → stay-api.js → 上游 /chat/completions", 19, C_CODE, False, 3, True),
    L('  知识库命中在浏览器本地完成；转接单 localStorage 同源共享；Key 仅随请求经本站转发', 20, C_FG, False, 10),
    L('运行：cd orders/32/code && node server/server.js → 打开 http://127.0.0.1:4173/orders/32/', 20, C_GOLD, True, 0, True),
], 23, '④ 前端关键逻辑与请求链路', 4, 8, subtitle='Frontend Logic & Request Chain · 知识库优先、模型只兜底'))

# ⑤ Git 与线上链接
ref = latest_commit()
logs = recent_log(3)
segs.append(card_seg([
    L('公开 GitHub 仓库：https://github.com/FadeA1/saig-2026-orders/tree/main/orders/32', 21, C_ACC, True, 5),
    L(f'本地 git log -3 -- orders/32（最新 commit 与 GitHub main 一致：{ref}）', 19, C_FG, True, 3),
    *[L('  ' + clip(x, 64), 18, C_CODE, False, 2, True) for x in logs],
    L('线上体验（分享口令已带上，点开即用）', 21, C_ACC, True, 4),
    L('  住客页：https://guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7', 18, C_CODE, False, 3),
    L('  前台值班台：https://guest-guide-67079.app.workbuddy.host/orders/32/desk.html?sharecode=2CHMLCJXU7', 17, C_CODE, False, 3),
    L('  源码包：https://guest-guide-67079.app.workbuddy.host/api/source.zip?sharecode=2CHMLCJXU7', 17, C_CODE, False, 5),
    L('本地自测：cd code && node --test test/stay.test.js → 14 / 14 通过（0 失败）', 20, C_FG, False, 4),
    L('源码包由 GET /api/source.zip 下载；重新打包：node orders/32/make_source_zip.mjs', 20, C_GOLD, True, 0),
], 21, '⑤ Git 与线上链接', 5, 8, subtitle='Git & GitHub · 公开仓库 / 本地 git log / 最新提交 / 已部署链接'))

# ⑥ 演示标题卡
segs.append(card_seg([
    L('接下来是完整产品演示（桌面实机操作录像，约 47 秒）：', 27, C_FG, True, 12),
    L('中文问入住/未成年人规则 → 答不上来不猜、提示转前台', 24, C_FG, False, 6),
    L('一键转前台 → 独立值班台出现交接单 → 接起并直接对话', 24, C_FG, False, 6),
    L('English 切换 → 自然英文答疑 → 回中文问历史并展开资料出处', 24, C_FG, False, 6),
    L('页面右上「模型设置」：本地库优先，可选在线模型只做兜底', 24, C_FG, False, 12),
    L('（实际操作录像 · 配底部步骤字幕）', 21, C_SUB, False, 0),
], 4, '⑥ 完整产品演示', 6, 8, subtitle='Complete Demo · 实际操作录像'))

# ⑦ 亮点
segs.append(card_seg([
    L('知识库优先、模型只兜底：命中问题零延迟零费用，55 组中英问答 + 8 条出处可追溯。', 23, C_FG, False, 8),
    L('不知道就停下：无关或需确认的问题不编造，提示换问法并给出转前台入口。', 23, C_FG, False, 8),
    L('一键转前台 + 独立值班台：交接单/接起/对话/归档，住客页与前台 1 秒内同步。', 23, C_FG, False, 8),
    L('页面可直接填模型 Key：只存本机 localStorage，经本站内存转发，不落盘不回显。', 23, C_FG, False, 8),
    L('零依赖 Node + 原生前端：无 npm 包、无构建、无外链 CDN/字体，自带源码下载。', 23, C_FG, False, 8),
    L('适配线上分享口令与手机：根路径直接 200 返回页面，390px 宽无横向溢出。', 23, C_FG, False, 8),
    L('红线：不收集住客证件信息，房号可不填；运营信息标明演示自拟、以前台当日告知为准。', 22, C_GOLD, True, 0),
], 18, '⑦ 突出亮点', 7, 8, accent=C_GREEN, subtitle='Highlight'))

# ⑧ AI 使用与引用
segs.append(card_seg([
    L('模型与用途', 23, C_ACC, True, 4),
    L('  本地知识库优先（55 组双语问答 + 8 条出处）；未命中才调可选在线模型', 21, C_FG, False, 3),
    L('  在线兜底：kimi-k3.1-pro · OpenAI 兼容网关 llm.markyin.com/v1（可换模型名）', 21, C_FG, False, 3),
    L('  无 Key / 超时 / 上游失败 / 空内容：自动回落本地兜底话术，不重试、不编造', 21, C_FG, False, 9),
    L('参考出处（8 条，页面右侧「资料出处」与 kb.js 可逐条展开原文链接）', 23, C_ACC, True, 4),
    L('  中国新闻网、武汉市人民政府门户网站、长江云、黎黄陂路街头博物馆说明牌', 20, C_FG, False, 2),
    L('  360 百科、携程攻略、搜狐视频简介页、美篇（公开资料，含发布日期与链接）', 20, C_FG, False, 9),
    L('AI 辅助开发声明', 23, C_ACC, True, 4),
    L('  初版由 Qoder（Qwen4-Max）编写；WorkBuddy 迭代在线接口、页面模型设置与根路径适配；人工审核与自测', 19, C_FG, False, 9),
    L('许可证：MIT；Key 只在本机/环境变量/内存，不写源码、不落盘、不回显、不进日志。', 20, C_GOLD, True, 0),
], 20, '⑧ AI 使用与引用', 8, 8, accent=C_GREEN, subtitle='AI Usage & References · 模型 / 出处 / 声明 / 许可证'))


# 片尾
def end_seg():
    bg = gradient_bg()
    pil = Image.fromarray(cv2.cvtColor(bg, cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.rectangle([0, 0, W, 7], fill=(164, 59, 47, 210))
    draw_center(d, 220, '谢谢观看', font(52, True), C_ACC + (255,))
    d.rectangle([W // 2 - 55, 306, W // 2 + 55, 310], fill=C_GOLD + (255,))
    draw_center(d, 340, '订单 #32 · 巴公房子中英文住客问询值班台 · 已外网部署', font(24), C_FG + (255,))
    draw_center(d, 386, 'github.com/FadeA1/saig-2026-orders/tree/main/orders/32', font(20), C_SUB + (255,))
    draw_center(d, 424, 'guest-guide-67079.app.workbuddy.host/?sharecode=2CHMLCJXU7', font(19), C_CODE + (230,))
    draw_center(d, 590, 'SAIG 数命SPU 2026 · T06 社区与本地服务', font(18), C_SUB + (210,))
    out = Image.alpha_composite(pil, ov).convert('RGB')
    fr = cv2.cvtColor(np.array(out), cv2.COLOR_RGB2BGR)
    frames = [fr] * int(3 * FPS)
    for i in range(8):
        frames.append((fr.astype(np.float32) * (1 - (i + 1) / 8)).astype(np.uint8))
    return frames


segs.append(end_seg())

# 操作录像 + 进度条 + 底部步骤字幕
CAPTIONS = [
    (0.0, 4.0, '住客问询页（中文）：问询目录 · 常问快捷键 · 本台说明 · 资料出处'),
    (4.0, 11.0, '中文多轮问答：入住 / 未成年人等常见问题，本地知识库直接命中'),
    (11.0, 14.5, '「房型有什么」答不上来不猜：提示换问法并引导一键转前台'),
    (14.5, 18.0, '一键转前台：生成交接单（编号 / 房号 / 语言 / 问题 / 对话摘要）'),
    (18.0, 22.0, '前台值班台实时出现转接单 R-190436-01，可接起处理'),
    (22.0, 27.5, '值班台接起并回复住客，对话与状态实时同步'),
    (27.5, 31.0, '独立前台值班台 desk.html 切换 English / 中文，再切回住客页'),
    (31.0, 39.5, '住客页切换 English：英文欢迎与英文问答，出处面板同步英文'),
    (39.5, 42.5, '切回中文：历史题「巴公房子是谁建的？什么时候建成的？」命中'),
    (42.5, 47.4, '答案逐条带 [S1][S4][S5] 出处，右侧「资料出处」展开可核对原文'),
]


def caption_strip(text):
    img = Image.new('RGBA', (W, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([40, 2, W - 40, 58], radius=14, fill=(32, 35, 40, 205), outline=(164, 59, 47, 230), width=1)
    f = font(22, True)
    tw = d.textlength(text, font=f)
    d.text(((W - tw) / 2, 15), text, font=f, fill=(250, 247, 240, 255))
    arr = np.array(img)
    # RGBA -> BGRA
    return arr[:, :, [2, 1, 0, 3]].astype(np.float32)


CAP_FRAMES = {}
for a, b, txt in CAPTIONS:
    CAP_FRAMES[(a, b)] = caption_strip(txt)


def pick_caption(t):
    for a, b, _ in CAPTIONS:
        if a <= t < b:
            return CAP_FRAMES[(a, b)]
    return None


paths = []
for i, frames in enumerate(segs):
    p = os.path.join(ROOT, f'_saig32_seg{i}.mp4')
    write_seg(frames, p)
    paths.append(p)
    print(f'seg{i}: {len(frames)} frames')

op = cv2.VideoCapture(OP_VIDEO)
op_fps = op.get(cv2.CAP_PROP_FPS) or 30.0
op_path = os.path.join(ROOT, '_saig32_op.mp4')
ow = cv2.VideoWriter(op_path, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
ratio = (op_fps / FPS) if op_fps > 0 else 1.0
src_i = -1
written = 0
BAR_BG = (46, 42, 38)
SEG_DONE = (47, 59, 164)   # brick red BGR
SEG_NOW = (46, 120, 170)   # ochre BGR
SEG_TODO = (128, 124, 118)
while True:
    ok, fr = op.read()
    if not ok:
        break
    src_i += 1
    if src_i != int(written * ratio):
        continue
    if fr.shape[:2] != (H, W):
        fr = cv2.resize(fr, (W, H))
    cache = fr.copy()
    # 顶部 8 段进度条：前 5 段已完成（①–⑤），第 6 段为当前演示，其余待播
    cv2.rectangle(cache, (0, 0), (W, 9), BAR_BG, -1)
    seg_w = W // 8
    for k in range(8):
        if k < 5:
            col = SEG_DONE
        elif k == 5:
            col = SEG_NOW
        else:
            col = SEG_TODO
        cv2.rectangle(cache, (k * seg_w + 4, 0), ((k + 1) * seg_w - 4, 7), col, -1)
    # 底部步骤字幕
    cap = pick_caption(src_i / op_fps)
    if cap is not None:
        y0 = H - 64
        roi = cache[y0:H].astype(np.float32)
        a = cap[:, :, 3:4] / 255.0
        rgb = cap[:, :, :3]
        cache[y0:H] = (roi * (1 - a) + rgb * a).astype(np.uint8)
    ow.write(cache)
    written += 1
op.release()
ow.release()
duration_op = written / FPS
print(f'op: {written} frames ({duration_op:.1f}s) src={src_i + 1}@{op_fps:.1f}fps')

# 片头 ①–⑥标题 [操作录像] ⑦⑧ 片尾
order = [paths[0], paths[1], paths[2], paths[3], paths[4], paths[5], paths[6], op_path, paths[7], paths[8], paths[9]]
final = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
total = 0
for p in order:
    v = cv2.VideoCapture(p)
    while True:
        ok, fr = v.read()
        if not ok:
            break
        final.write(fr)
        total += 1
    v.release()
final.release()
print(f'FINAL: {total / FPS:.1f}s, {os.path.getsize(OUT) / 1e6:.1f}MB -> {OUT} (commit {ref})')
for p in paths + [op_path]:
    try:
        os.remove(p)
    except OSError:
        pass
