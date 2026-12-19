"""本地离线人群计数内核（YOLO11s · COCO person）。

只做 COCO "person" 类的目标检测提示，不做人脸识别、不做身份比对、不输出身份信息。
所有输出均为提示值，须进入人工复核；本模块不自动定性、不自动处置。
模型权重为 Ultralytics YOLO11s 的 COCO 预训练权重，随交付放在 models/，运行时不联网。
"""
import io
import math
import base64
import threading
import time
from pathlib import Path

# 强制离线：禁止 Ultralytics 联网检查更新/上报遥测，确保运行期零外联
import os
os.environ.setdefault('YOLO_OFFLINE', '1')
os.environ.setdefault('YOLO_VERBOSE', '0')
os.environ.setdefault('YOLO_AUTOINSTALL', 'false')

import torch
# 预导入 torchvision/nms 相关模块，避免「首张真实图」触发一次性的懒加载（实测可省 3–4 秒）
import torchvision  # noqa: F401
import torchvision.ops  # noqa: F401
from PIL import Image

ROOT = Path(__file__).resolve().parent
MODEL_FILE = ROOT / 'models' / 'yolo11s.pt'
PERSON_ID = 0          # COCO 类别索引 0 = person；只取这一类，不做人脸/身份相关计算

DENSITY_COLS, DENSITY_ROWS = 32, 18
CELL_CAPACITY = 6.0   # 单个网格内累计 6 个提示框视为饱和（密度 1.0），可在说明中查到口径
DEFAULT_THRESHOLDS = {'blue': 0.0, 'yellow': 0.30, 'orange': 0.55, 'red': 0.80}
DEFAULT_SCORE = 0.30  # 默认置信度：在 4 张人工真值图上标定（平均误差 3.5%，最大 9.1%）
IMG_SIZE_FAST = 1280  # 默认模式推理分辨率：相比 320px 大幅提升中远景小目标召回
IMG_SIZE_FINE = 1920  # 精细复核模式：更高分辨率，耗时略增
MAX_SIDE = 1600       # 输入图预处理上限，避免超大图解码耗时
# 人体提示框先验（归一化坐标）：去掉明显不合理的误检框；YOLO 已做自身 NMS，这里再做一次保险去重
BOX_MIN_AREA, BOX_MAX_AREA, BOX_MAX_ASPECT, NMS_IOU = 0.00004, 0.12, 2.2, 0.50

_lock = threading.Lock()
_model = None


def load_model():
    """加载本地 YOLO11s 权重（不联网、不下载）。"""
    global _model
    with _lock:
        if _model is not None:
            return _model
        if not MODEL_FILE.exists():
            raise RuntimeError('缺少本地模型权重：' + str(MODEL_FILE))
        torch.set_num_threads(max(1, min(4, os.cpu_count() or 2)))
        from ultralytics import YOLO
        _model = YOLO(str(MODEL_FILE), task='detect')
        return _model


def warmup():
    """预热一次推理，避免首次请求把冷启动耗时算进「单张 ≤1 秒」。"""
    m = load_model()
    with _lock:
        m.predict(Image.new('RGB', (640, 640)), imgsz=IMG_SIZE_FAST, conf=DEFAULT_SCORE,
                  iou=0.7, classes=[PERSON_ID], verbose=False, device='cpu')


def _iou(a, b):
    ix = max(0., min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0., min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / ua if ua > 0 else 0.


def _nms(boxes, thr=0.5):
    boxes = sorted(boxes, key=lambda x: -x[4])
    keep = []
    for b in boxes:
        if all(_iou(b, k) < thr for k in keep):
            keep.append(b)
    return keep


def _clean(boxes):
    """人体框先验过滤 + 类内 NMS 去重；确定性逻辑，不涉及身份信息。"""
    f = []
    for b in boxes:
        bw, bh = b[2] - b[0], b[3] - b[1]
        if bw <= 0 or bh <= 0:
            continue
        area = bw * bh
        if BOX_MIN_AREA <= area <= BOX_MAX_AREA and bw / bh <= BOX_MAX_ASPECT:
            f.append(b)
    return _nms(f, NMS_IOU)


def detect(img, score_threshold=DEFAULT_SCORE, mode='fast'):
    """对一张 PIL 图做人形提示框检测，返回归一化 [x1,y1,x2,y2,score]。

    仅取 COCO person 类；不返回身份、人脸、属性等信息。
    """
    m = load_model()
    imgsz = IMG_SIZE_FINE if mode == 'fine' else IMG_SIZE_FAST
    with _lock:
        out = m.predict(img, imgsz=imgsz, conf=float(score_threshold), iou=0.7,
                        classes=[PERSON_ID], verbose=False, device='cpu')[0]
    w, h = img.size
    res = []
    for b, s in zip(out.boxes.xyxy.tolist(), out.boxes.conf.tolist()):
        x1, y1, x2, y2 = b
        res.append([max(0., x1 / w), max(0., y1 / h), min(1., x2 / w), min(1., y2 / h), float(s)])
    return _clean(res)


def density_grid(boxes, cols=DENSITY_COLS, rows=DENSITY_ROWS):
    """高斯核把提示框中心铺到网格，按单格容量归一化为 0–1。"""
    grid = [[0.0] * cols for _ in range(rows)]
    for b in boxes:
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        gi, gj = int(cx * cols), int(cy * rows)
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                i, j = gi + di, gj + dj
                if 0 <= i < cols and 0 <= j < rows:
                    wt = 1.0 if (di == 0 and dj == 0) else (0.35 if di == 0 or dj == 0 else 0.12)
                    grid[j][i] += wt / CELL_CAPACITY
    # 只做逐格截断，不做整图归一化：否则任何图片峰值都会变成 1.0，四级阈值失去区分度
    grid = [[min(1.0, v) for v in r] for r in grid]
    peak = max(max(r) for r in grid)
    return {'cols': cols, 'rows': rows, 'grid': [[round(v, 3) for v in r] for r in grid]}, round(peak, 3)


def level_of(peak, t):
    if peak >= t['red']:
        return '红'
    if peak >= t['orange']:
        return '橙'
    if peak >= t['yellow']:
        return '黄'
    return '蓝'


def roi_count(boxes, roi):
    if not roi:
        return len(boxes)
    x, y, w, h = roi
    return sum(1 for b in boxes if x <= (b[0] + b[2]) / 2 <= x + w and y <= (b[1] + b[3]) / 2 <= y + h)


def crossing(prev, curr, gate):
    """相邻两帧提示框中心点最近邻匹配 + 跨线方向统计。仅作提示。
    gate = [x1,y1,x2,y2]；法向按 A→B 的左侧定义为「进入」。
    """
    if not gate or not prev:
        return []
    ax, ay, bx, by = gate
    dx, dy = bx - ax, by - ay
    norm = math.hypot(dx, dy) or 1e-6
    nx, ny = -dy / norm, dx / norm

    def side(p):
        return (p[0] - ax) * nx + (p[1] - ay) * ny

    centers = lambda bs: [[(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] for b in bs]
    pc, cc = centers(prev), centers(curr)
    used, pairs = set(), []
    for c in cc:
        best, bi = 0.06, -1
        for i, p in enumerate(pc):
            if i in used:
                continue
            d = math.hypot(c[0] - p[0], c[1] - p[1])
            if d < best:
                best, bi = d, i
        if bi >= 0:
            used.add(bi)
            pairs.append((pc[bi], c))
    inn = out = 0
    for p, c in pairs:
        s0, s1 = side(p), side(c)
        if s0 < 0 <= s1:
            inn += 1
        elif s0 > 0 >= s1:
            out += 1
    return [{'label': '出入口 1', 'in': inn, 'out': out}]


def decode_image(data_url):
    if ',' not in data_url:
        raise ValueError('图片数据格式不正确')
    raw = base64.b64decode(data_url.split(',', 1)[1])
    img = Image.open(io.BytesIO(raw)).convert('RGB')
    # 超大图先等比缩小；坐标一律归一化，缩小不影响结果口径
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE))
    return img


def analyze(payload):
    t0 = time.perf_counter()
    img = decode_image(payload['image'])
    thr = float(payload.get('scoreThreshold', DEFAULT_SCORE))
    mode = payload.get('mode', 'fast')
    if mode not in ('fast', 'fine'):
        mode = 'fast'
    boxes = detect(img, thr, mode)
    grid, peak = density_grid(boxes)
    roi = payload.get('roi') or None
    t = DEFAULT_THRESHOLDS
    result = {
        'ok': True,
        'image': {'w': img.size[0], 'h': img.size[1]},
        'elapsedMs': int(round((time.perf_counter() - t0) * 1000)),
        'mode': mode,
        'scoreThreshold': thr,
        'count': len(boxes),
        'roiCount': roi_count(boxes, roi),
        'roi': roi,
        'boxes': [[round(v, 4) if isinstance(v, float) else v for v in b[:4]] + [round(b[4], 3)] for b in boxes],
        'density': grid,
        'peakDensity': peak,
        'thresholds': t,
        'level': level_of(peak, t),
        'gates': crossing(payload.get('prevBoxes'), boxes, payload.get('gate')),
        'model': 'YOLO11s (Ultralytics, COCO 预训练)',
        'note': '提示值，须进入人工复核；系统不自动定性、不自动处置；不输出任何人的身份信息'
    }
    result['elapsedMs'] = int(round((time.perf_counter() - t0) * 1000))
    return result