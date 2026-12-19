# -*- coding: utf-8 -*-
"""第 5 段「完整产品演示」：把 12月19日.mp4 实录画面裁掉浏览器外框，1:1 贴进 1440x900 画布，
顶部章节条 + 底部同步字幕。逐段抽帧 → frames_r/；段间插小步骤卡 steps/。"""
import os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw', 'src')          # 解析后的 30fps 帧（按需抽取到 frames_r）
FR = os.path.join(HERE, 'frames_r')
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

# 页面内容区（实测）：x 11..1262 → 1252 px；y 102..700 → 599 px
CX, CW = 11, 1252
CY, CH = 102, 599
PX = (W - CW) // 2     # 94
PY = 150               # 画布上的 y（上方 150px 给章节条，下方 151px 给字幕）

SEGS = [
    # (start, end, speed, 小标题, 字幕)
    (0.0, 7.0, 1.0, '首页 · 主题「江边散步」', '主题自定「江边散步」｜2026.12.27 周日 10:00–11:30｜限额 20 人｜江岸区老街片区'),
    (7.0, 13.0, 1.0, '出策划案 · 五项一次齐', '点「出策划案」：时间 / 地点 / 人员 / 物料 / 预算，一次生成，可改主题重出'),
    (13.0, 23.0, 1.3, '节目单与宣传文案', '流程节目单 + 宣传文案按主题生成；复制文案即可转发'),
    (23.0, 35.0, 1.2, '报名表 · 只收三项', '报名表只收 称呼 / 联系方式 / 场次；用途声明写在按钮上方；余位 15/20 实时更新'),
    (35.0, 57.0, 1.5, '名单 / 签到 / 提醒 / CSV', '名单脱敏显示；签到、发提醒、取消、ics 日历；导出名单 CSV（脱敏）'),
    (57.0, 67.5, 1.2, '活动海报 + 活动后小结', '活动海报 1080×1350 纯矢量 SVG（7 项自检通过）；活动后一键一页小结'),
    (67.5, 77.0, 1.1, '下载海报 SVG', '点「下载 SVG 1x」→ 浏览器下载条出现 saig24-poster-1x.svg → 手机扫码报名页'),
    (77.0, 78.32, 1.0, '回到报名与提醒', '回到名单与提醒记录（共 6 条）：报名成功自动生成确认提醒'),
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
    # 竖脊
    d.rectangle([64, 0, 72, H], fill=RED)
    d.text((110, 250), '第 5 段 · 完整产品演示 · %d/%d' % (no, total), font=font('body', 26), fill=(196, 184, 164))
    f, t = fit(d, title, 'title', 76, W - 200)
    d.text((110, 318), t, font=f, fill=(248, 242, 230))
    d.rectangle([112, 452, 232, 460], fill=RED)
    f2, t2 = fit(d, sub, 'body', 28, W - 200)
    d.text((112, 490), t2, font=f2, fill=(206, 196, 178))
    d.text((110, H - 96), '线上地址  culture-event.app.workbuddy.host/?sharecode=GY3HT4EB2S', font=font('body', 20), fill=(150, 140, 126))
    img.save(os.path.join(STEPS, name))
    print('step', name)

def overlay(page_img, idx, label, cap, k, n):
    """page_img: 1252x599 页面截图 → 1440x900 画布"""
    img = Image.new('RGB', (W, H), DARK)
    # 背景：模糊放大的页面填充边缘（保持暗色氛围）
    bg = page_img.resize((W, W * CH // CW), Image.LANCZOS).crop((0, 0, W, H)).filter(ImageFilter.GaussianBlur(26))
    bg = Image.eval(bg, lambda v: int(v * 0.30))
    img.paste(bg, (0, 0))
    d = ImageDraw.Draw(img, 'RGBA')
    # 页面卡片描边
    d.rectangle([PX - 3, PY - 3, PX + CW + 2, PY + CH + 2], outline=(120, 108, 92, 255), width=2)
    img.paste(page_img, (PX, PY))
    # 顶部章节条
    d.rectangle([0, 0, W, 116], fill=(24, 21, 18, 255))
    d.rectangle([0, 0, 12, 116], fill=RED + (255,))
    d.text((44, 22), 'SAIG 2026 · #24 文化活动策划和报名助手', font=font('title', 26), fill=(248, 242, 230, 255))
    d.text((44, 62), label, font=font('body', 21), fill=(196, 184, 164, 255))
    # 右上：8 个步骤点
    for i in range(n):
        cx = W - 60 - (n - 1 - i) * 26
        if i < idx:
            d.ellipse([cx - 7, 46 - 7, cx + 7, 46 + 7], fill=(178, 58, 47, 255))
        elif i == idx:
            d.ellipse([cx - 10, 46 - 10, cx + 10, 46 + 10], fill=(248, 242, 230, 255))
        else:
            d.ellipse([cx - 6, 46 - 6, cx + 6, 46 + 6], outline=(150, 140, 126, 255), width=2)
    d.text((W - 44 - text_w(d, '实录 %02d/08' % (idx + 1), font('body', 19)), 78), '实录 %02d/08' % (idx + 1), font=font('body', 19), fill=(150, 140, 126, 255))
    # 底部字幕条
    d.rectangle([0, 790, W, H], fill=(24, 21, 18, 255))
    d.rectangle([0, 790, 12, H], fill=RED + (255,))
    f, t = fit(d, cap, 'body', 31, W - 110)
    d.text((44, 790 + (110 - 42) // 2), t, font=f, fill=(251, 245, 232, 255))
    return img

def extract_seg(seg, k):
    """用 ffmpeg 在目标时段抽帧（fps 由调用方给），写入 raw/src/<seg>_%05d.jpg"""
    a, b, speed, *_ = seg
    out = os.path.join(RAW, 'seg%02d' % k)
    os.makedirs(out, exist_ok=True)
    fps = 25
    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error', '-ss', '%.3f' % a, '-to', '%.3f' % b,
           '-i', SRC, '-vf', 'fps=%d,setpts=%.6f*PTS' % (fps, 1.0 / speed), '-q:v', '2',
           os.path.join(out, 'f%05d.jpg')]
    subprocess.check_call(cmd)
    return out, fps, (b - a) / speed

def main():
    args = sys.argv[1:]
    n = len(SEGS)
    manifest = []
    total = 0.0
    for k, seg in enumerate(SEGS, 1):
        a, b, speed, title, cap = seg
        label = '第 5 段 · 完整产品演示 · %d/%d · %s' % (k, n, title)
        dur = (b - a) / speed
        if 'steps' in args or 'all' in args:
            step_card('r%02d.png' % k, k, n, '%02d  %s' % (k, title), '实录片段 %.1fs → %.1fs（%.2fx）' % (a, b, speed))
        if 'frames' in args or 'all' in args:
            out, fps, d = extract_seg(seg, k)
            files = sorted(os.listdir(out))
            for i, fn in enumerate(files):
                if i % 1 != 0:
                    continue
                im = Image.open(os.path.join(out, fn)).convert('RGB').crop((CX, CY, CX + CW, CY + CH))
                img = overlay(im, k - 1, label, cap, k, n)
                img.save(os.path.join(FR, 'r%02d_%05d.jpg' % (k, i)), quality=90)
            print('seg', k, len(files), 'frames', round(d, 2), 's')
        manifest.append((k, a, b, speed, dur))
        total += dur
    print('total demo seconds', round(total, 2))
    import json
    json.dump([{'k': k, 'a': a, 'b': b, 'speed': speed, 'dur': round(d, 2)} for k, a, b, speed, d in manifest],
              open(os.path.join(HERE, 'clip_manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()