# -*- coding: utf-8 -*-
# 生成 6 段文字卡 + 拼接操作视频 → 完整成片（opencv + PIL，零额外依赖）
import cv2, numpy as np, os, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'final.mp4')
OP_VIDEO = r'C:\Users\liush\Desktop\01.mp4'
W, H, FPS = 1280, 720, 10
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
if not os.path.exists(FONTB): FONTB = FONT

def font(sz, bold=False):
    return ImageFont.truetype(FONTB if bold else FONT, sz)

# 配色（与项目看板一致：深底 + 蓝/黄/橙/红四级）
BG = (24, 28, 38)
FG = (235, 238, 245)
SUB = (160, 170, 190)
ACC = (90, 160, 250)
LV = {'blue':(70,130,240),'yellow':(230,190,60),'orange':(240,140,50),'red':(230,70,60)}

def card(lines, dur, title=None, accent=ACC):
    """lines: [(text, size, color, bold, gap_after)]"""
    n = int(dur * FPS)
    frames = []
    img = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(img)
    # 顶部色条
    d.rectangle([0, 0, W, 8], fill=accent)
    y = 70
    if title:
        d.text((60, y), title, font=font(40, True), fill=accent)
        y += 70
    for text, sz, color, bold, gap in lines:
        # 自动换行
        f = font(sz, bold)
        maxw = W - 120
        cur = ''
        for ch in text:
            if d.textlength(cur + ch, font=f) > maxw:
                d.text((60, y), cur, font=f, fill=color); y += sz + 8; cur = ch
            else:
                cur += ch
        if cur:
            d.text((60, y), cur, font=f, fill=color); y += sz + 8
        y += gap
    base = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
    for _ in range(n):
        frames.append(base)
    return frames

def write_seg(frames, path):
    w = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
    for f in frames: w.write(f)
    w.release()

segs = []

# 段1 产品介绍 (20s)
segs.append(card([
    ('赛题编号：订单 #01', 30, SUB, False, 10),
    ('大客流风险识别与预警', 46, FG, True, 16),
    ('发单方：江岸区公安分局 · 导师席 T01 公共安全视觉 AI', 24, SUB, False, 24),
    ('解决的问题：', 28, ACC, True, 8),
    ('对步行街 / 活动日人群画面，本地离线统计人数与密度，', 26, FG, False, 4),
    ('按蓝 / 黄 / 橙 / 红四级预警，给出未来 10 分钟人数趋势推演。', 26, FG, False, 16),
    ('一句话说清：让值班人员一眼看清「哪里挤、挤到什么程度、接下来会怎样」。', 25, ACC, False, 0),
], 20, title='① 产品介绍 Product Introduction'))

# 段2 本地文件夹 (20s)
tree = [
    ('order-01/', 26, ACC, True, 4),
    ('├─ app.py            后端服务（HTTP，只监听 127.0.0.1:8791）', 22, FG, False, 2),
    ('├─ detector.py       检测与统计（YOLO11s + ROI + 热力图 + 跨线）', 22, FG, False, 2),
    ('├─ brief.py          本地离线态势简报（确定性规则引擎）', 22, FG, False, 2),
    ('├─ public/           前端（index.html + app.js + styles.css）', 22, FG, False, 2),
    ('├─ models/yolo11s.pt 模型权重（随包本地，18.4MB）', 22, FG, False, 2),
    ('├─ samples/          3 张样例图 + ground_truth.json 人工真值', 22, FG, False, 2),
    ('├─ reports/          selftest.json 准确率自测 + prerender.json', 22, FG, False, 2),
    ('├─ screenshots/      6 张关键截图', 22, FG, False, 2),
    ('├─ tools/            selftest.py / prerender.py / record.mjs', 22, FG, False, 2),
    ('├─ standalone.html   单文件离线演示台（双击即看）', 22, FG, False, 2),
    ('└─ start.bat         一键启动（自动建 venv）', 22, FG, False, 12),
    ('前端 public/ 与后端 app.py 分离；数据存本地，无外部数据库。', 24, ACC, False, 0),
]
segs.append(card(tree, 22, title='② 本地文件夹 Local Folder'))

# 段3 前后端代码 (25s)
segs.append(card([
    ('前端关键函数 · public/app.js', 28, ACC, True, 6),
    ('analyze()：收集图片 + 阈值 + 模式 → POST /api/analyze', 24, FG, False, 2),
    ('→ 拿回提示框 / 密度网格 / 等级 → Canvas 画框 + 热力图 + 趋势', 24, FG, False, 16),
    ('后端路由 · app.py', 28, ACC, True, 6),
    ('POST /api/analyze：读本机图片 → detector.detect() 推理', 24, FG, False, 2),
    ('→ roi_count() 区域计数 + density_grid() 热力图 → JSON 返回', 24, FG, False, 16),
    ('请求链路：', 28, ACC, True, 6),
    ('浏览器 → fetch /api/analyze → app.py → detector.py（YOLO11s）', 24, FG, False, 2),
    ('前端不直连模型 / 数据库，一切经后端 API；图片只发往本机。', 25, ACC, False, 0),
], 25, title='③ 前后端代码 Frontend & Backend'))

# 段4 Git 与 GitHub (20s)
segs.append(card([
    ('本地 git log（最新提交）：', 28, ACC, True, 8),
    ('b2288d9  新增录制驱动：CDP 操作浏览器 + 抓帧 + opencv 合成', 22, FG, False, 4),
    ('b81a353  订单#01 大客流风险识别与预警：本地离线人群检测看板', 22, FG, False, 20),
    ('GitHub 公开仓库（单项目定位链接）：', 28, ACC, True, 8),
    ('github.com/FadeA1/saig-2026-orders', 26, FG, True, 4),
    ('/tree/main/orders/01', 26, FG, True, 16),
    ('打开即 #01 源码目录；最新 commit 与本地 git log 一一对应。', 24, SUB, False, 4),
    ('含完整代码 + 测试文件（自测报告 / 样例真值 / 截图 / 模型权重）。', 24, SUB, False, 0),
], 22, title='④ Git 与 GitHub'))

# 段6 突出亮点 (15s) —— 放在演示后
segs.append(card([
    ('完全本地离线：模型随包，运行期不联网，图片不出本机。', 26, FG, False, 8),
    ('四级预警阈值界面可改，改动即时重算等级与趋势，不重新推理。', 26, FG, False, 8),
    ('32×18 高斯核密度热力图，色阶与四级预警一致。', 26, FG, False, 8),
    ('相邻两帧中心点最近邻匹配，统计出入口进出（仅提示）。', 26, FG, False, 8),
    ('红线落实：不做人脸识别 / 身份比对，全部数值须人工复核。', 26, ACC, False, 0),
], 18, title='⑥ 突出亮点 Highlight', accent=LV['orange']))

# 段7 AI 使用与引用 (20s)
segs.append(card([
    ('检测模型：YOLO11s（Ultralytics，COCO 预训练，仅 person 类）', 24, FG, False, 4),
    ('推理框架：PyTorch CPU（BSD-3）+ ultralytics（AGPL-3.0）', 24, FG, False, 4),
    ('用途：人群目标检测 → 人数 / 密度 / 四级预警 / 趋势推演', 24, FG, False, 12),
    ('态势简报：brief.py 自研确定性规则引擎（非大语言模型，可复算）', 24, FG, False, 12),
    ('技术来源：Ultralytics YOLO 文档 + COCO 数据集公开说明', 24, FG, False, 4),
    ('参考：MODEL_CARD.md（模型 / 许可证 / 准确率自测）', 24, FG, False, 12),
    ('AI 辅助开发声明：本项目代码由 AI 辅助编写，人工审核与测试。', 25, ACC, True, 0),
], 22, title='⑦ AI 使用与引用 AI Usage & References', accent=LV['red']))

# 写各段
paths = []
for i, frames in enumerate(segs):
    p = os.path.join(ROOT, f'_seg{i}.mp4')
    write_seg(frames, p)
    paths.append(p)
    print(f'seg{i}: {len(frames)} frames -> {p}')

# 操作视频重采样到 1280x720@10fps（统一规格）
op = cv2.VideoCapture(OP_VIDEO)
op_fps = op.get(cv2.CAP_PROP_FPS)
op_n = int(op.get(cv2.CAP_PROP_FRAME_COUNT))
op_path = os.path.join(ROOT, '_op.mp4')
ow = cv2.VideoWriter(op_path, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
# 按时间轴重采样
duration = op_n / op_fps
target_frames = int(duration * FPS)
for i in range(target_frames):
    t = i / FPS
    op.set(cv2.CAP_PROP_POS_FRAMES, min(int(t * op_fps), op_n - 1))
    ok, fr = op.read()
    if not ok: break
    if fr.shape[:2] != (H, W): fr = cv2.resize(fr, (W, H))
    ow.write(fr)
op.release(); ow.release()
print(f'op: {target_frames} frames ({duration:.1f}s)')

# 拼接顺序：介绍→目录→代码→Git→[操作演示]→亮点→AI声明
order = [paths[0], paths[1], paths[2], paths[3], op_path, paths[4], paths[5]]
# 用 opencv 逐帧拼接
final = cv2.VideoWriter(OUT, cv2.VideoWriter_fourcc(*'mp4v'), FPS, (W, H))
total = 0
for p in order:
    v = cv2.VideoCapture(p)
    while True:
        ok, fr = v.read()
        if not ok: break
        final.write(fr); total += 1
    v.release()
final.release()
print(f'FINAL: {total} frames = {total/FPS:.1f}s, {os.path.getsize(OUT)/1e6:.1f}MB -> {OUT}')
# 清理临时段
for p in paths + [op_path]:
    os.remove(p)