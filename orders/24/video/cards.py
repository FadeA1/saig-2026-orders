# -*- coding: utf-8 -*-
"""#24 提交视频 · 章节卡 / 终端卡渲染（PIL），产物放在 frames/ 下，供 build_video.py 合成。"""
import os, json, io
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'frames')
SHOTS = os.path.join(HERE, 'shots')
LOGS = os.path.join(HERE, 'logs')
os.makedirs(OUT, exist_ok=True)

W, H = 1440, 900
PAPER = (251, 245, 232)
INK = (28, 25, 22)
RED = (178, 58, 47)
INK2 = (79, 71, 61)
LINE = (211, 197, 171)
DARK = (24, 21, 18)
DARK2 = (36, 32, 28)

F_TITLE = 'C:/Windows/Fonts/msyhbd.ttc'
F_BODY = 'C:/Windows/Fonts/msyh.ttc'
F_MONO = 'C:/Windows/Fonts/consola.ttf'
F_MONOB = 'C:/Windows/Fonts/consolab.ttf'

_fc = {}
def font(kind, size):
    path = {'title': F_TITLE, 'body': F_BODY, 'mono': F_MONO, 'monob': F_MONOB}[kind]
    k = (path, size)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(path, size)
    return _fc[k]


def has_cjk(s):
    return any('\u4e00' <= ch <= '\u9fff' or '\u3000' <= ch <= '\u303f' or '\uff00' <= ch <= '\uffef' for ch in s)


def text_w(draw, s, f):
    return draw.textbbox((0, 0), s, font=f)[2]


def fit(draw, s, kind, size, maxw):
    """缩小字号直到能放下，返回 (字体, 文本)。"""
    while size > 10:
        f = font(kind, size)
        if text_w(draw, s, f) <= maxw:
            return f, s
        size -= 1
    return font(kind, 10), s


def wrap(draw, s, f, maxw):
    """按宽度逐字换行（中英混排，简单可靠）。"""
    lines, cur = [], ''
    for ch in s:
        if ch == '\n':
            lines.append(cur); cur = ''; continue
        if text_w(draw, cur + ch, f) > maxw and cur:
            lines.append(cur); cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def header(d, chapter, dark=False):
    c1 = (231, 222, 205) if dark else INK
    c2 = (170, 158, 140) if dark else INK2
    d.rectangle([64, 52, 70, 96], fill=RED)
    d.text((88, 50), 'SAIG 2026  ·  #24 文化活动策划和报名助手', font=font('title', 24), fill=c1)
    d.text((88, 82), 'T04 文化创意与内容  ·  B · 60 分  ·  江岸区墨以文化', font=font('body', 17), fill=c2)
    f = font('body', 18)
    w = text_w(d, chapter, f)
    d.text((W - 64 - w, 62), chapter, font=f, fill=c2)


def footer(d, dark=False, text='orders/24/code  ·  node ≥ 18  ·  零依赖  ·  MIT'):
    c = (150, 140, 126) if dark else INK2
    d.line([64, H - 62, W - 64, H - 62], fill=(60, 54, 48) if dark else LINE, width=1)
    d.text((64, H - 50), text, font=font('body', 17), fill=c)


def chapter_card(name, no, kicker, title, sub, bullets=(), dark=False):
    img = Image.new('RGB', (W, H), DARK if dark else PAPER)
    d = ImageDraw.Draw(img)
    header(d, kicker, dark)
    # 巨型编号
    fno = font('title', 220)
    d.text((64, 150), no, font=fno, fill=(58, 52, 46) if dark else (232, 223, 205))
    d.rectangle([68, 300, 188, 308], fill=RED)
    f, t = fit(d, title, 'title', 78, W - 140)
    d.text((64, 330), t, font=f, fill=(248, 242, 230) if dark else INK)
    fb = font('body', 28)
    y = 436
    for ln in wrap(d, sub, fb, W - 140):
        d.text((66, y), ln, font=fb, fill=(213, 203, 186) if dark else INK2)
        y += 42
    y += 26
    for b in bullets:
        d.ellipse([70, y + 12, 82, y + 24], fill=RED)
        f, t = fit(d, b, 'body', 24, W - 180)
        d.text((100, y), t, font=f, fill=(228, 218, 200) if dark else INK)
        y += 44
    footer(d, dark)
    img.save(os.path.join(OUT, name))
    print('card', name)


def mono_lines_card(name, chapter, title, lines, note='', dark=True, size=21, lh=30):
    img = Image.new('RGB', (W, H), DARK if dark else PAPER)
    d = ImageDraw.Draw(img)
    header(d, chapter, dark)
    f, t = fit(d, title, 'title', 38, W - 140)
    d.text((64, 128), t, font=f, fill=(248, 242, 230) if dark else INK)
    # 终端面板
    x0, y0, x1, y1 = 64, 192, W - 64, H - 86
    d.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=(15, 13, 11) if dark else (243, 235, 219), outline=(60, 54, 48) if dark else LINE, width=1)
    d.rectangle([x0, y0, x1, y0 + 34], fill=(34, 30, 26) if dark else (232, 223, 205))
    for i, c in enumerate([(224, 86, 74), (226, 178, 74), (110, 176, 98)]):
        d.ellipse([x0 + 16 + i * 22, y0 + 12, x0 + 26 + i * 22, y0 + 22], fill=c)
    d.text((x0 + 92, y0 + 8), chapter, font=font('mono', 15), fill=(150, 140, 126))
    y = y0 + 48
    maxw = x1 - x0 - 32
    # 自动适配：按行数与可用高度折算行高，保证不截断
    n = max(1, sum(len(wrap(d, ln, font('mono', size), maxw)) for ln in lines))
    avail = y1 - y - (30 if note else 8)
    lh = min(lh, max(14, avail // n))
    size = min(size, max(12, lh - 5))
    for ln in lines:
        for part in wrap(d, ln, font('mono' if not has_cjk(ln) else 'body', size), maxw):
            kindf = 'body' if has_cjk(part) else 'mono'
            f, t = fit(d, part, kindf, size, maxw)
            col = (232, 224, 208) if not part.startswith('$') else (240, 196, 122)
            if part.startswith('#') or part.startswith('//'):
                col = (150, 170, 140)
            if y + lh > y1 - 4:
                print('  !! overflow', name, 'at', part[:30]); break
            d.text((x0 + 16, y), t, font=f, fill=col if dark else INK)
            y += lh
    print('  lines', name, n, 'lh', lh, 'size', size)
    if note:
        d.text((66, y1 - 34), note, font=font('body', 17), fill=(150, 140, 126) if dark else INK2)
    footer(d, dark)
    img.save(os.path.join(OUT, name))
    print('mono', name)


def shot_card(src, name, cap, label, dark=False):
    """1440x900 网页截图整幅铺满（1:1 不缩放，字看得清），底部半透明字幕条 + 顶部章节标签。"""
    im = Image.open(os.path.join(SHOTS, src)).convert('RGB')
    img = Image.new('RGB', (W, H), DARK)
    if im.size[1] > im.size[0]:  # 手机竖图 390x844
        d = ImageDraw.Draw(img)
        header(d, label, True)
        nw, nh = im.size
        x = 300
        y = 96
        d.rounded_rectangle([x - 14, y - 14, x + nw + 14, y + nh + 14], radius=30, fill=(10, 9, 8), outline=(96, 86, 74), width=2)
        img.paste(im, (x, y))
        tx = x + nw + 110
        d.rectangle([tx, 260, tx + 96, 268], fill=RED)
        fb = font('title', 44)
        yy = 300
        for ln in wrap(d, cap, fb, W - tx - 80):
            d.text((tx, yy), ln, font=fb, fill=(248, 242, 230))
            yy += 62
        d.text((tx, yy + 34), '手机端 390×844 · 竖脊平铺 · 巨型日期 · 无横向溢出', font=font('body', 21), fill=(190, 180, 162))
        footer(d, True, 'orders/24/code/frontend/index.html  ·  playbill 风格')
        img.save(os.path.join(OUT, name))
        print('shot', name)
        return
    # 桌面截图：原尺寸贴上（1440x900 正好铺满）
    img = im.copy()
    d = ImageDraw.Draw(img, 'RGBA')
    # 顶部标签（半透明墨色）
    d.rectangle([0, 0, W, 46], fill=(24, 21, 18, 214))
    d.rectangle([0, 0, 8, 46], fill=RED + (255,))
    f, t = fit(d, label, 'body', 20, W - 60)
    d.text((24, 11), t, font=f, fill=(240, 232, 216, 255))
    # 底部字幕条
    d.rectangle([0, H - 92, W, H], fill=(24, 21, 18, 228))
    d.rectangle([0, H - 92, 8, H], fill=RED + (255,))
    f, t = fit(d, cap, 'body', 32, W - 72)
    d.text((32, H - 92 + 28), t, font=f, fill=PAPER + (255,))
    img.save(os.path.join(OUT, name))
    print('shot', name)


def main():
    # ---- 第 1 段 产品介绍 0:30 ----
    chapter_card('s1_a.png', '01', '第 1 段 · 产品介绍 0:30', '输入一个主题，\n出一场能直接办的文化活动',
                 '文化活动策划和报名助手 · 江岸区墨以文化 · T04 文化创意与内容 · B · 60 分',
                 ['① 输入主题 → 策划案（时间 / 地点 / 人员 / 物料 / 预算）+ 宣传文案 + 海报', '② 生成报名表（只收 称呼 / 联系方式 / 场次）+ 站内提醒 + ics 日历', '③ 活动后一键出一页小结；红线：报名信息只用于本活动'])
    shot_card('01_cover.png', 's1_b.png', '首页封面：节目单风格，12.26 巨型日期 + 地点条 + 主题', '第 1 段 · 产品介绍 0:30')

    # ---- 第 2 段 本地文件夹 0:30 ----
    tree = open(os.path.join(LOGS, '06_tree_cn.txt'), encoding='utf-8').read().strip().split('\n')
    mono_lines_card('s2_a.png', '第 2 段 · 本地文件夹 0:30', '真实项目目录：frontend/ 前端 · backend/ 后端 · data/ 数据', tree[:23], note='前端只做界面，后端才碰数据库；data/db.json 是单文件数据库', size=21, lh=27)
    schema = [
        '$ head -c 620 data/db.json',
        '{',
        '  "v": 1, "seed": 20261224, "theme": "photowalk",',
        '  "seq": 4, "mseq": 5,',
        '  "signups": [',
        '    { "id": "r01", "name": "周阿姨", "contact": "13800000001",',
        '      "session": "s1", "status": "signed" },',
        '    { "id": "r02", "name": "小林", "contact": "lin@example.com",',
        '      "session": "s1", "status": "attended" } ...',
        '  ],',
        '  "reminders": [ { "id": "m001", "rid": "r01", "kind": "confirm" } ... ],',
        '  "summary": { ... }, "log": [ ... ]',
        '}',
        '',
        '$ cat package.json   # 根脚本',
        '"scripts": { "start": "node backend/server.mjs",',
        '             "test": "node --test backend/test/acceptance.test.mjs" }',
    ]
    mono_lines_card('s2_b.png', '第 2 段 · 本地文件夹 0:30', '数据库结构：data/db.json（signups / reminders / summary / log）', schema, note='单文件 JSON，首次启动由 seed 自动生成；POST /api/reset 可复位', size=21, lh=27)

    # ---- 第 3 段 前后端代码 ----
    code = open(os.path.join(LOGS, '07_code.txt'), encoding='utf-8').read().split('\n')
    mono_lines_card('s3_a.png', '第 3 段 · 前后端代码 0:30', '前端关键函数 doSignup()  →  fetch 调 /api/signup', code[:15], note="frontend/index.html：取表单 → api('/api/signup', {name, contact, session}) → 用返回的 state 整页重绘", size=20, lh=26)
    mono_lines_card('s3_b.png', '第 3 段 · 前后端代码 0:30', '后端路由 POST /api/signup  →  校验 → 写库 → 生成确认提醒', code[16:], note="server.mjs：checkSignup 拦格式 / 重复 / 满员 → 编号 r04 → db.signups.push → db.reminders.push → save(db) → 返回脱敏 row", size=19, lh=25)

    # ---- 第 4 段 Git 与 GitHub ----
    gl = open(os.path.join(LOGS, '04_gitlog.txt'), encoding='utf-8').read().strip().split('\n')
    mono_lines_card('s4_a.png', '第 4 段 · Git 与 GitHub 0:30', '本地 git log  ·  GitHub 公开仓库 FadeA1/saig-2026-orders（main）',
                    gl[:12] + ['', '$ git remote -v', 'origin  git@github.com:FadeA1/saig-2026-orders.git (fetch/push)'], note='公开仓库 Public：https://github.com/FadeA1/saig-2026-orders · 670 个文件（34 单拆包 + #11–#24 代码/文档/测试）', size=20, lh=28)
    dl = open(os.path.join(LOGS, '05_download.txt'), encoding='utf-8').read().strip().split('\n')
    mono_lines_card('s4_b.png', '第 4 段 · Git 与 GitHub 0:30', '公开可下载：GitHub 仓库 + 线上源码直链（curl 实测 200，application/zip）',
                    ['# GitHub 公开仓库（浏览器直接打开）', 'https://github.com/FadeA1/saig-2026-orders', ''] + dl[:9] + ['',
                     '$ curl -L -o src.zip "https://culture-event.app.workbuddy.host/api/source.zip?sharecode=..."',
                     '  21 files · 192.8 KB unpacked · zip 84 KB'], note='页面页脚同一入口「下载源码包 saig-24-culture-event-source.zip」；README 写明启动方式与关键代码位置', size=19, lh=25)

    # ---- 第 5 段 完整演示 2:30 ----
    caps = [
        ('01_cover.png', '首页封面：节目单风格，12.26 巨型日期 + 地点条 + 主题'),
        ('02_plan.png', '五项策划案：时间 / 地点 / 人员 / 物料 / 预算'),
        ('03_budget.png', '预算：物料 599 + 其他 660 = 1259，人均 63'),
        ('04_theme_sketch.png', '换主题：写生，日期 12.27、预算 1599'),
        ('05_theme_custom.png', '自定主题：老街灯谜会，通用模板五项齐全'),
        ('06_sign_form.png', '报名表：只收称呼 / 联系方式 / 场次，用途声明在按钮上方'),
        ('07_signup_done.png', '现场报名一人：名单立刻出现 r04（136****5678）+ 确认提醒'),
        ('08_roster.png', '名单与提醒记录：脱敏名单 + 自动确认提醒'),
        ('09_remind_ics.png', '发提醒：活动前提醒 + ics 日历，状态变已提醒；r02 已签到'),
        ('10_poster.png', '海报：1080×1350 纯矢量 SVG，右下 AI 生成标识'),
        ('11_summary.png', '活动后一页小结：到场 / 预算 / 做得好的 / 下次改进 / 下期沿用'),
        ('12_mobile.png', '手机端：竖脊平铺、巨型日期、地点与报名'),
    ]
    for i, (f, c) in enumerate(caps, 1):
        shot_card(f, 's5_%02d.png' % i, c, '第 5 段 · 完整产品演示 2:30 · %d/12' % i, dark=(f == '12_mobile.png') is False and False)

    # ---- 第 6 段 亮点 0:15 ----
    chapter_card('s6_a.png', '06', '第 6 段 · 突出亮点 0:15', '三个加分点',
                 '零依赖 · 离线可跑 · 红线用测试锁死',
                 ['零依赖 Node（≥18）+ 纯手写 SVG 海报（1080×1350，1x/2x/3x 矢量，自带 AI 生成角标与 7 项自检）',
                  '红线「只用于本活动」落进代码：只收三项、固定用途声明、全响应 + CSV 脱敏、无二次推送入口，B1 测试逐条断言',
                  '11 条 node --test 验收测试 + redcheck 0 命中 + 版式扫描 0 命中；npm test 一条命令复验'], dark=True)

    # ---- 第 7 段 AI 使用与引用 0:15 ----
    chapter_card('s7_a.png', '07', '第 7 段 · AI 使用与引用 0:15', '模型 · 用途 · 技术来源',
                 '本地模板兜底，网关可选（无 Key 自动降级，Key 只在服务端环境变量）',
                 ['模型：WorkBuddy 拆包与开发；负责口径 Qoder 国内版 · Kimi-K2.7-code；可选网关模型 qwen3.8-max（仅策划案草稿，人工核）',
                  'AI 位置：策划案 / 文案 / 预算 / 海报由本地模板按主题生成，模板模式不调在线模型；海报标注「AI 生成」',
                  '技术来源：Node.js 内置 http / fs 模块；无第三方库、无外链 CDN / 字体 / 图片；参考文献见 orders/24/API_PLAN.md'], dark=True)


if __name__ == '__main__':
    main()