"""本地离线态势简报引擎。

纯标准库、确定性规则，不联网、不加载任何云端模型、不调用外部 API。
输入只有统计数值（检测结果 + 阈值），输出中文值班提示。

设计口径（与 MODEL_CARD.md / 红线一致）：
- 本引擎是「本地离线智能简报」，不是大语言模型；结论由确定性规则从统计值推出，可复算。
- 检测侧的 AI 能力是本地 COCO 预训练 YOLO11s 模型。
- 所有结论只作提示，进入人工复核；不自动定性、不自动处置、不输出任何人的身份信息。
"""
import time

LEVEL_NAME = ['蓝', '黄', '橙', '红']
LEVEL_MEANING = [
    '通畅，维持常规巡视',
    '关注，建议增加一次现场复核',
    '较拥挤，建议重点复核密度较高区域',
    '接近饱和，建议优先复核并准备人工现场确认',
]
LEVEL_ACTION = [
    '按常规频次巡视，留意画面边缘新出现的提示框',
    '复核统计区域中部与出入口线附近的提示框，确认是否有遮挡造成的重复计数',
    '优先复核峰值网格所在区域，确认是否存在密集遮挡导致的漏检或重复框',
    '立即复核峰值网格区域与出入口线，并由人工确认现场人数后再决定后续动作',
]


def level_of(peak, t):
    if peak >= t['red']:
        return 3
    if peak >= t['orange']:
        return 2
    if peak >= t['yellow']:
        return 1
    return 0


def _gate(r):
    g = (r.get('gates') or [])
    if g:
        x = g[0]
        i, o = int(x.get('in', 0) or 0), int(x.get('out', 0) or 0)
        return {'in': i, 'out': o, 'candidates': x.get('candidates', i + o), 'singleFrame': False}
    near = sum(1 for b in (r.get('boxes') or []) if len(b) > 3 and b[3] >= 0.86)
    return {'in': near, 'out': 0, 'candidates': near, 'singleFrame': True}


def _peak_area(r):
    """从密度网格里找出峰值格所在方位，只描述区域，不涉及任何人。"""
    d = r.get('density') or {}
    grid, cols, rows = d.get('grid') or [], d.get('cols', 0), d.get('rows', 0)
    if not grid:
        return '统计区域内'
    bi, bj, bv = 0, 0, -1
    for j, row in enumerate(grid):
        for i, v in enumerate(row):
            if v > bv:
                bi, bj, bv = i, j, v
    h = '左' if bi < cols / 3 else ('右' if bi > cols * 2 / 3 else '中')
    v = '上部' if bj < rows / 3 else ('下部' if bj > rows * 2 / 3 else '中部')
    return v + h + '区域'


def brief_text(r, t):
    """生成态势简报正文（确定性，可直接对照统计值复算）。"""
    peak = float(r.get('peakDensity', 0) or 0)
    n = r.get('roiCount', r.get('count', 0))
    lv = level_of(peak, t)
    g = _gate(r)
    area = _peak_area(r)
    net = max(0, round(g['candidates'] / 3)) if g['singleFrame'] else (g['in'] - g['out'])
    forecast = max(0, round(n + net * 16))

    lines = []
    lines.append('当前峰值网格密度 ' + format(peak, '.3f') + '，落在' + LEVEL_NAME[lv]
                 + '级（黄≥' + str(t['yellow']) + '、橙≥' + str(t['orange'])
                 + '、红≥' + str(t['red']) + '），' + LEVEL_MEANING[lv] + '。')
    lines.append('统计区域提示 ' + str(n) + ' 人，最密处位于' + area
                 + '，该处需要人工核对检测提示框是否因遮挡出现漏检或重复框。')
    if g['singleFrame']:
        lines.append('出入口区域有 ' + str(g['candidates']) + ' 个候选提示框；单张图没有连续帧，'
                     '进出方向不可判定，不能据此判断净流入。')
    else:
        lines.append('相邻帧跨线提示：进入 ' + str(g['in']) + ' 人、离开 ' + str(g['out'])
                     + ' 人，仅为提示，须人工复核。')
    lines.append('未来 10 分钟曲线是按示意外推（约 ' + str(net) + ' 人/分钟，10 分钟约 '
                 + str(forecast) + ' 人）画出的，不是预测承诺；单张图无连续帧，可信边界仅限当前画面。')
    lines.append('仅作提示的复核动作：' + LEVEL_ACTION[lv]
                 + '；其次核对阈值是否现场调整过、' + str(r.get('elapsedMs', '—'))
                 + ' ms 的单张耗时是否稳定；最后由人工确认人数后再进入处置流程。')
    lines.append('以上均为提示值，须进入人工复核；系统不自动定性、不自动处置，不输出任何人的身份信息。')
    return '\n'.join(lines)


def answer_text(question, r, t):
    """本地关键词规则问答，只依据统计值作答。"""
    q = (question or '').strip()
    peak = float(r.get('peakDensity', 0) or 0)
    n = r.get('roiCount', r.get('count', 0))
    lv = level_of(peak, t)
    g = _gate(r)
    area = _peak_area(r)
    base = '依据当前统计值（' + str(n) + ' 人，峰值 ' + format(peak, '.3f') + '，' + LEVEL_NAME[lv] + '级）：'

    rules = [
        (('复核', '先看', '哪里', '重点', '优先', '区域', '方位'),
         base + '建议先复核' + area + '的提示框，确认遮挡与重复框；' + LEVEL_ACTION[lv] + '。'),
        (('等级', '阈值', '颜色', '蓝黄橙红', '红级', '预警'),
         base + '四级由峰值网格密度判定，当前阈值为 黄≥' + str(t['yellow']) + '、橙≥'
         + str(t['orange']) + '、红≥' + str(t['red']) + '；阈值可在界面现场调整，改动即时重算等级与色阶。'),
        (('趋势', '10 分钟', '十分钟', '预测', '外推', '未来'),
         base + '未来 10 分钟是按出入口候选提示作的示意外推，不是预测承诺；单张图无连续帧，不能当作真实变化，'
         '须人工复核后才能作为参考。'),
        (('进出', '出入口', '流入', '净流', '跨线'),
         base + ('单张图没有连续帧，进出方向不可判定；' if g['singleFrame']
                 else '相邻帧跨线提示进 ' + str(g['in']) + ' / 出 ' + str(g['out']) + '；')
         + '当前出入口区域候选提示 ' + str(g['candidates']) + ' 个，仅为提示，须人工复核。'),
        (('多少', '人数', '几人', '数量'),
         base + '系统提示区域人数 ' + str(n) + ' 人，全画面提示框 ' + str(r.get('count', n))
         + ' 个；这是检测模型的提示值，须由人工复核确认后才可作为依据。'),
        (('模型', '准确率', '耗时', '速度', '许可证', '权重'),
         base + '检测使用本地 COCO 预训练 YOLO11s（Ultralytics，AGPL-3.0），CPU 推理，'
         '单张 ' + str(r.get('elapsedMs', '—')) + ' ms；准确率自测口径见 MODEL_CARD.md，远景小目标存在漏检。'),
    ]
    for keys, text in rules:
        if any(k in q for k in keys):
            return text + ' 以上只作提示，进入人工复核；系统不自动定性、不自动处置。'
    return (base + '可以问「先复核哪一处」「阈值怎么定」「趋势可信吗」「进出怎么统计」「人数多少」「模型与耗时」。'
            + '当前' + LEVEL_NAME[lv] + '级，' + LEVEL_MEANING[lv] + '；所有结论只作提示，须人工复核。')


def generate(payload):
    t0 = time.perf_counter()
    r = payload.get('result') or {}
    t = payload.get('thresholds') or {'yellow': 0.30, 'orange': 0.55, 'red': 0.80}
    q = payload.get('question')
    text = answer_text(q, r, t) if q else brief_text(r, t)
    return {
        'ok': True,
        'offline': True,
        'engine': 'local-offline-rule-engine',
        'text': text,
        'elapsedMs': int(round((time.perf_counter() - t0) * 1000)),
        'note': '本地离线确定性简报引擎，不联网、不调用云端模型；结论只作提示，须人工复核',
    }
