#!/usr/bin/env python
"""一键提交自检：文件、模型、服务、自测报告、截图、红线用语。用法：python verify.py"""
import json
import sys
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
rows = []


def ok(s): rows.append(('OK  ', s))
def fail(s): rows.append(('FAIL', s))
def info(s): rows.append(('INFO', s))


def check_files():
    need = ['app.py', 'detector.py', 'brief.py', 'start.bat', 'create_venv.bat', 'build-standalone.mjs',
            'public/index.html', 'public/styles.css', 'public/app.js',
            'models/yolo11s.pt',
            'samples/稀疏步行街.jpg', 'samples/中等密度步行街.jpg', 'samples/高密度步行街.jpg',
            'samples/ground_truth.json', 'tools/prerender.py', 'tools/selftest.py',
            'README.md', 'DEPLOY.md', 'MODEL_CARD.md', 'demo-5min.md', 'acceptance.md',
            'SUBMISSION.md', 'standalone.html', 'reports/prerender.json', 'reports/selftest.json']
    for f in need:
        p = ROOT / f
        (ok if p.exists() and p.stat().st_size > 0 else fail)('文件 ' + f)


def check_shots():
    for i in range(1, 6):
        p = list((ROOT / 'screenshots').glob(f'{i:02d}-*.png'))
        (ok if p and p[0].stat().st_size > 10000 else fail)(f'关键截图 {i:02d}')


def check_model():
    try:
        import torch
        import torchvision
        ok(f'推理环境 torch {torch.__version__} / torchvision {torchvision.__version__}')
    except Exception as e:
        fail('推理环境不可用：' + str(e))
    try:
        import ultralytics
        ok(f'检测框架 ultralytics {ultralytics.__version__}（YOLO11s，CPU 推理）')
    except Exception as e:
        fail('检测框架不可用：' + str(e))
    p = ROOT / 'models' / 'yolo11s.pt'
    ok('模型权重 ' + f"{p.stat().st_size/1024/1024:.1f} MB（随包本地提供）") if p.exists() else fail('缺模型权重')


def check_service():
    try:
        with urlopen('http://127.0.0.1:8791/api/health', timeout=2) as r:
            j = json.loads(r.read())
            ok('服务在线 http://127.0.0.1:8791 · offline=' + str(j.get('offline')))
    except Exception:
        info('服务未启动（演示前运行 start.bat 即可）')
        return
    # 本地简报引擎自检：只传统计值，不传图片
    try:
        from urllib.request import Request
        body = json.dumps({'result': {'count': 10, 'roiCount': 10, 'peakDensity': 0.4,
                                     'boxes': [], 'gates': [], 'density': {'cols': 32, 'rows': 18, 'grid': []},
                                     'elapsedMs': 200},
                           'thresholds': {'yellow': 0.3, 'orange': 0.55, 'red': 0.8}}).encode('utf-8')
        req = Request('http://127.0.0.1:8791/api/brief', data=body,
                      headers={'Content-Type': 'application/json'})
        with urlopen(req, timeout=3) as r:
            j = json.loads(r.read())
        (ok('本地离线简报引擎 /api/brief 可用 · ' + str(j.get('elapsedMs')) + ' ms')
         if j.get('offline') and j.get('text') else fail('/api/brief 返回异常'))
    except Exception as e:
        fail('/api/brief 不可用：' + str(e))


def check_selftest():
    p = ROOT / 'reports' / 'selftest.json'
    if not p.exists():
        return fail('缺自测报告')
    j = json.loads(p.read_text(encoding='utf-8'))
    for m in j['modes']:
        ok(f"自测 {m['mode']}/score={m['scoreThreshold']}：平均误差 {m['meanError']*100:.1f}% · 最慢 {m['maxElapsedMs']} ms")
        if m['maxElapsedMs'] > 1000:
            info('  ↑ 该模式超过 1 秒，演示默认用 fast 模式')


def check_redline():
    src = ((ROOT / 'detector.py').read_text(encoding='utf-8')
           + (ROOT / 'app.py').read_text(encoding='utf-8')
           + (ROOT / 'brief.py').read_text(encoding='utf-8'))
    # 只扫描代码行（排除注释与文档字符串里的「不做…」声明），检查是否存在实现性 API
    code = '\n'.join(l.split('#')[0] for l in src.splitlines()
                     if not l.lstrip().startswith('#') and not l.lstrip().startswith('"""'))
    impl = ['face_recognition', 'face_detection', 'FaceDetector', 'insightface', 'deepface',
            'cv2.CascadeClassifier', 'auto_dispatch', 'send_alert', 'identity_embedding']
    hits = [x for x in impl if x in code]
    (fail('服务端出现红线实现：' + ', '.join(hits)) if hits else ok('服务端无 人脸识别 / 身份比对 / 自动处置 实现'))
    ok('服务端含「仅 person 类、提示值、人工复核」声明') if 'PERSON_ID' in code and '提示值' in src else fail('服务端缺红线声明')
    html = (ROOT / 'public' / 'index.html').read_text(encoding='utf-8')
    ok('界面标注「提示值 · 人工复核」') if '人工复核' in html else fail('界面缺复核声明')
    ok('界面标注「不自动定性、不自动处置」') if '不自动定性' in html else fail('界面缺红线声明')
    b = (ROOT / 'brief.py').read_text(encoding='utf-8')
    net = [x for x in ('urllib', 'requests', 'httpx', 'socket', 'aiohttp', 'openai', 'WorkBuddyCloud')
           if x in b]
    (fail('简报引擎出现联网/云端调用：' + ', '.join(net)) if net
     else ok('本地简报引擎无联网/云端模型调用（纯标准库确定性规则）'))


def main():
    check_files(); check_shots(); check_model(); check_service(); check_selftest(); check_redline()
    print('\n订单 #01 提交自检 · ' + __import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
    print('-' * 62)
    for lv, s in rows: print(lv + '  ' + s)
    print('-' * 62)
    bad = [r for r in rows if r[0] == 'FAIL']
    print('结论：' + (f'{len(bad)} 项未通过，暂不可提交' if bad else '全部通过，可提交验收'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
