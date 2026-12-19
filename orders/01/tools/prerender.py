#!/usr/bin/env python
"""对 3 张样例图做本地推理，把结果固化为 reports/prerender.json。
供 build-standalone.mjs 生成单文件离线演示台；运行时不联网。
"""
import base64
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import detector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'reports' / 'prerender.json'
SAMPLES = [
    ('s1', '稀疏 · 步行街', '稀疏步行街.jpg'),
    ('s2', '中密度 · 步行街', '中等密度步行街.jpg'),
    ('s3', '高密度 · 活动日', '高密度步行街.jpg'),
]


def main():
    detector.load_model()
    out = {'config': {
        'thresholds': detector.DEFAULT_THRESHOLDS, 'defaultScore': detector.DEFAULT_SCORE,
        'model': 'YOLO11s · COCO', 'offline': True
    }, 'samples': []}
    for sid, name, file in SAMPLES:
        p = ROOT / 'samples' / file
        data = 'data:image/jpeg;base64,' + base64.b64encode(p.read_bytes()).decode('ascii')
        r = detector.analyze({'image': data, 'mode': 'fast', 'scoreThreshold': detector.DEFAULT_SCORE})
        out['samples'].append({'id': sid, 'name': name, 'image': data, 'result': r})
        print(name, '→', r['count'], '人 ·', r['level'], '·', r['elapsedMs'], 'ms · 峰值密度', r['peakDensity'])
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False), encoding='utf-8')
    print('已写出', OUT)


if __name__ == '__main__':
    main()
