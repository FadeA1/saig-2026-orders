#!/usr/bin/env python
"""准确率与速度自测。

真值来自 samples/ground_truth.json（人工逐张数出的人数），口径与写法见 MODEL_CARD.md。
输出 reports/selftest.json，不联网、不依赖第三方服务。
"""
import base64
import json
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import detector

ROOT = Path(__file__).resolve().parent.parent
GT = json.loads((ROOT / 'samples' / 'ground_truth.json').read_text(encoding='utf-8'))
OUT = ROOT / 'reports' / 'selftest.json'


def run(mode, score):
    rows = []
    for item in GT:
        p = ROOT / 'samples' / item['file']
        data = 'data:image/jpeg;base64,' + base64.b64encode(p.read_bytes()).decode('ascii')
        r = detector.analyze({'image': data, 'mode': mode, 'scoreThreshold': score})
        truth = item['people']
        err = abs(r['count'] - truth) / truth if truth else 0
        rows.append({
            'file': item['file'], 'truth': truth, 'count': r['count'], 'error': round(err, 4),
            'level': r['level'], 'peak': r['peakDensity'], 'elapsedMs': r['elapsedMs']
        })
    return {
        'mode': mode, 'scoreThreshold': score, 'rows': rows,
        'meanError': round(statistics.mean(x['error'] for x in rows), 4),
        'maxError': round(max(x['error'] for x in rows), 4),
        'maxElapsedMs': max(x['elapsedMs'] for x in rows),
        'meanElapsedMs': round(statistics.mean(x['elapsedMs'] for x in rows), 1)
    }


def main():
    detector.load_model()
    # 预热一次，避免首次推理把计时拉高
    detector.warmup()
    result = {
        'dataset': GT, 'modes': [run('fast', detector.DEFAULT_SCORE), run('fast', 0.25), run('fine', detector.DEFAULT_SCORE)],
        'note': '提示值 vs 人工数出的真值；导师现场换图测时以现场结果为准'
    }
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    for m in result['modes']:
        print(m['mode'], 'score=' + str(m['scoreThreshold']),
              '平均误差', f"{m['meanError']*100:.1f}%", '最大误差', f"{m['maxError']*100:.1f}%",
              '最慢', m['maxElapsedMs'], 'ms')
        for r in m['rows']:
            print('  ', r['file'], '真值', r['truth'], '提示', r['count'], '误差', f"{r['error']*100:.1f}%", r['elapsedMs'], 'ms')
    print('已写出', OUT)


if __name__ == '__main__':
    main()
