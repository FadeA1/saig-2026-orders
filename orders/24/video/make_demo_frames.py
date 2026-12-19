# -*- coding: utf-8 -*-
"""第 5 段「完整产品演示」逐帧合成（优化版）：
- 每段先做一张「底图」（深色 + 顶部章节条 + 底部字幕 + 步骤点），
- 逐帧只把实录页面（裁掉浏览器框，1252x599）贴到 (94,150) 再存 jpg。
实录不加速（1.0x）保持真实操作节奏。"""
import os, subprocess, sys, glob, shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw', 'src2')
FR = os.path.join(HERE, 'frames_r2')
STEPS = os.path.join(HERE, 'steps')
os.makedirs(FR, exist_ok=True)
os.makedirs(STEPS, exist_ok=True)
FF = r'C:/Users/liush/.cache/saig/ffmpeg/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
SRC = r'C:/Users/liush/Desktop/12月19日.mp4'

W, H = 1440, 900
PAPER = (251, 245, 232)
INK = (28, 25, 22)
RED = (178, 58, 47)
DARK = (24, 21, 18)

F_TITLE = 'C:/Windows/Fonts/msyhbd.ttc'
F_BODY = 'C:/Windows/Fonts/msyh.ttc'

CX, CW = 11, 1252
CY, CH = 102, 599
PX = (W - CW) // 2     # 94
PY = 150

SEGS = [
    (0.0, 7.0, '首页 · 主题「江边散步」', '主题自定「江边散步」｜2026.12.27 周日 10:00–11:30｜限额 20 人｜江岸区老街片区'),
    (7.0, 13.0, '出策划案 · 五项一次齐', '点「出策划案」：时间 / 地点 / 人员 / 物料 / 预算，一次生成，可改主题重出'),
    (13.0, 23.0, '节目单与宣传文案', '流程节目单 + 宣传文案按主题生成；复制文案即可转发'),
    (23.0, 35.0, '报名表 · 只收三项', '报名表只收 称呼 / 联系方式 / 场次；用途声明写在按钮上方；余位实时更新'),
    (35.0, 57.0, '名单 / 签到 / 提醒 / CSV', '名单脱敏显示；签到、发提醒、取消、ics 日历；导出名单 CSV（脱敏）'),
    (57.0, 67.5, '活动海报 + 活动后小结', '活动海报 1080×1350 纯矢量 SVG（7 项自检通过）；活动后一键一页小结'),
    (67.5, 77.0, '下载海报 SVG', '点「下载 SVG 1x」→ 浏览器下载条出现 saig24-poster-1x.svg → 手机扫码报名页'),
    (77.0, 78.32, '回到报名与提醒', '回到名单与提醒记录（共 6 条）：报名成功自动生成确认提醒'),
]

_fc = {}
def font(kind, size):
    k = (kind, size)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(F_TITLE if kind == 'title' else F_BODY, size)
    return _fc[k]

def text_w(d, s, f):
    return d.textbbox((0, 0), s, font=f)[2]

def fit(d, s, kind, size, maxw):
    while size > 12:
        f = font(kind, size)
        if text_w(d, s, f) <= maxw:
            return f, s
        size -= 1
    return font(kind, 12), s

def step_card(name, no, total, title, sub):
    img = Image.new('RGB', (W, H), DARK)
    d = ImageDraw.Draw(img)
    d.rectangle([64, 0, 72, H], fill=RED)
    d.text((110, 250), '第 5 段 · 完整产品演示 · %d/%d' % (no, total), font=font('body', 26), fill=(196, 184, 164))
    f, t = fit(d, title, 'title', 76, W - 200)
    d.text((110, 318), t, font=f, fill=(248, 242, 230))
    d.rectangle([112, 452, 232, 460], fill=RED)
    f2, t2 = fit(d, sub, 'body', 28, W - 200)
    d.text((112, 490), t2, font=f2, fill=(206, 196, 178))
    d.text((110, H - 96), '线上地址  culture-event.app.workbuddy.host/?sharecode=GY3HT4EB2S', font=font('body', 20), fill=(150, 140, 126))
    img.save(os.path.join(STEPS, name))

def make_base(page_img, idx, label, cap, n):
    """底图：暗背景（页面模糊铺底）+ 顶栏 + 步骤点 + 字幕条。返回 RGB 图（页面区待贴）。"""
    img = Image.new('RGB', (W, H), DARK)
    bg = page_img.resize((W, W * CH // CW), Image.LANCZOS).crop((0, 0, W, H)).filter(ImageFilter.GaussianBlur(26))
    bg = Image.eval(bg, lambda v: int(v * 0.30))
    img.paste(bg, (0, 0))
    d = ImageDraw.Draw(img, 'RGBA')
    d.rectangle([PX - 3, PY - 3, PX + CW + 2, PY + CH + 2], outline=(120, 108, 92, 255), width=2)
    d.rectangle([0, 0, W, 116], fill=(24, 21, 18, 255))
    d.rectangle([0, 0, 12, 116], fill=RED + (255,))
    d.text((44, 22), 'SAIG 2026 · #24 文化活动策划和报名助手', font=font('title', 26), fill=(248, 242, 230, 255))
    d.text((44, 62), label, font=font('body', 21), fill=(196, 184, 164, 255))
    for i in range(n):
        cx = W - 60 - (n - 1 - i) * 26
        if i < idx:
            d.ellipse([cx - 7, 46 - 7, cx + 7, 46 + 7], fill=(178, 58, 47, 255))
        elif i == idx:
            d.ellipse([cx - 10, 46 - 10, cx + 10, 46 + 10], fill=(248, 242, 230, 255))
        else:
            d.ellipse([cx - 6, 46 - 6, cx + 6, 46 + 6], outline=(150, 140, 126, 255), width=2)
    d.text((W - 44 - text_w(d, '实录 %02d/08' % (idx + 1), font('body', 19)), 78), '实录 %02d/08' % (idx + 1), font=font('body', 19), fill=(150, 140, 126, 255))
    d.rectangle([0, 790, W, H], fill=(24, 21, 18, 255))
    d.rectangle([0, 790, 12, H], fill=RED + (255,))
    f, t = fit(d, cap, 'body', 31, W - 110)
    d.text((44, 790 + (110 - 42) // 2), t, font=f, fill=(251, 245, 232, 255))
    return img

def extract(seg, k, fps=25):
    a, b = seg[0], seg[1]
    out = os.path.join(RAW, 'seg%02d' % k)
    os.makedirs(out, exist_ok=True)
    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error', '-ss', '%.3f' % a, '-to', '%.3f' % b,
           '-i', SRC, '-vf', 'fps=%d' % fps, '-q:v', '2', os.path.join(out, 'f%05d.jpg')]
    subprocess.check_call(cmd)
    return sorted(os.listdir(out))

def main():
    n = len(SEGS)
    for k, seg in enumerate(SEGS, 1):
        a, b, title, cap = seg
        label = '第 5 段 · 完整产品演示 · %d/%d · %s' % (k, n, title)
        if 'all' in sys.argv or 'steps' in sys.argv:
            step_card('r%02d.png' % k, k, n, '%02d  %s' % (k, title), '实录片段 %.1fs → %.1fs（1.0x 原速）' % (a, b))
        if 'all' in sys.argv or 'frames' in sys.argv:
            files = extract(seg, k)
            base = None
            for i, fn in enumerate(files):
                page = Image.open(os.path.join(RAW, 'seg%02d' % k, fn)).convert('RGB').crop((CX, CY, CX + CW, CY + CH))
                if base is None:
                    base = make_base(page, k - 1, label, cap, n)
                img = base.copy()
                img.paste(page, (PX, PY))
                img.save(os.path.join(FR, 'r%02d_%05d.jpg' % (k, i)), quality=88)
            print('seg', k, len(files), 'frames', round(len(files) / 25.0, 2), 's')
    print('done')

if __name__ == '__main__':
    main()