#!/usr/bin/env python
"""订单 #01 本地离线服务。

只监听 127.0.0.1:8791；图片通过本机 HTTP 传入，不请求任何外部接口。
用法： python app.py  →  http://127.0.0.1:8791
"""
import json
import mimetypes
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

import brief
import detector

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / 'public'
HOST, PORT = os.environ.get('ORDER01_HOST', '127.0.0.1'), int(os.environ.get('ORDER01_PORT', '8791'))
MAX_BODY = 40 * 1024 * 1024
# 允许线上展示页（https 域名）向本机服务发起跨域实时检测；
# Private Network Access 预检要求显式放行，图片仍然只发往本机/所选局域网服务，不经第三方云。
CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Access-Control-Request-Private-Network',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '600',
}

SAMPLES = [
    {'id': 's1', 'name': '稀疏 · 步行街', 'file': '稀疏步行街.jpg'},
    {'id': 's2', 'name': '中密度 · 步行街', 'file': '中等密度步行街.jpg'},
    {'id': 's3', 'name': '高密度 · 活动日', 'file': '高密度步行街.jpg'},
]
_cache = {}


def sample_list():
    if 'samples' in _cache:
        return _cache['samples']
    import base64
    out = []
    for s in SAMPLES:
        p = ROOT / 'samples' / s['file']
        if not p.exists():
            continue
        b64 = base64.b64encode(p.read_bytes()).decode('ascii')
        out.append({'id': s['id'], 'name': s['name'], 'image': 'data:image/jpeg;base64,' + b64})
    _cache['samples'] = out
    return out


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        if '--verbose' in sys.argv:
            super().log_message(fmt, *args)

    def _send(self, code, body, ctype='application/json; charset=utf-8', extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode('utf-8')
        elif isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        heads = dict(CORS)
        heads.update(extra or {})
        for k, v in heads.items():
            self.send_header(k, v)
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json(self, obj, code=200):
        self._send(code, obj)

    def do_OPTIONS(self):
        n = int(self.headers.get('Content-Length', 0))
        if n:
            self.rfile.read(n)
        return self._send(204, b'')

    def do_GET(self):
        p = unquote(self.path.split('?')[0])
        try:
            if p == '/api/health':
                return self._json({'ok': True, 'service': 'order-01', 'offline': True,
                                   'model': detector.MODEL_FILE.name, 'brief': 'local-offline-rule-engine'})
            if p == '/api/config':
                return self._json({
                    'ok': True, 'thresholds': detector.DEFAULT_THRESHOLDS,
                    'defaultScore': detector.DEFAULT_SCORE, 'densityGrid': [detector.DENSITY_COLS, detector.DENSITY_ROWS],
                    'cellCapacity': detector.CELL_CAPACITY, 'model': 'YOLO11s · COCO',
                    'classes': ['person'], 'license': 'AGPL-3.0 (Ultralytics) / COCO annotations CC BY 4.0'
                })
            if p == '/api/samples':
                return self._json({'samples': sample_list()})
            if p == '/' or p == '/index.html':
                return self._send(200, (PUBLIC / 'index.html').read_bytes(), 'text/html; charset=utf-8')
            if p in ('/styles.css', '/app.js'):
                ct = 'text/css; charset=utf-8' if p.endswith('.css') else 'application/javascript; charset=utf-8'
                return self._send(200, (PUBLIC / p.lstrip('/')).read_bytes(), ct)
            return self._send(404, {'error': 'not found'})
        except Exception as e:
            return self._send(500, {'error': str(e)})

    def do_POST(self):
        p = unquote(self.path.split('?')[0])
        try:
            n = int(self.headers.get('Content-Length', 0))
            if n > MAX_BODY:
                return self._send(413, {'error': '图片过大（上限 40MB）'})
            raw = self.rfile.read(n)
            payload = json.loads(raw.decode('utf-8'))
            if p == '/api/analyze':
                if not isinstance(payload.get('image'), str):
                    return self._send(400, {'error': '缺少 image 字段'})
                return self._json(detector.analyze(payload))
            if p == '/api/brief':
                # 本地离线简报：只接收统计值，不接收图片，不联网、不调用云端模型
                return self._json(brief.generate(payload))
            return self._send(404, {'error': 'not found'})
        except Exception as e:
            return self._send(500, {'error': '分析失败：' + str(e)})


def _already_running():
    """若本服务已在当前端口运行，返回访问地址；否则返回 None。"""
    import urllib.request
    base = 'http://' + ('127.0.0.1' if HOST in ('0.0.0.0', '') else HOST) + ':' + str(PORT)
    try:
        with urllib.request.urlopen(base + '/api/health', timeout=1.5) as r:
            if json.loads(r.read().decode('utf-8')).get('service') == 'order-01':
                return base
    except Exception:
        return None
    return None


def main():
    # 先探测端口：本服务已在运行时不要重复加载模型、重复监听，直接打开浏览器即可
    running = _already_running()
    if running:
        print('本地离线服务已在运行：' + running, flush=True)
        if os.environ.get('ORDER01_OPEN') == '1':
            try:
                import webbrowser
                webbrowser.open(running)
            except Exception:
                pass
        print('  浏览器已打开该地址（若未自动打开，请手动输入）。无需重复启动。', flush=True)
        return
    print('加载本地模型…', flush=True)
    detector.load_model()
    # 预热一次推理，避免首次请求把冷启动耗时算进「单张 ≤1 秒」
    detector.warmup()
    print('模型预热完成', flush=True)
    try:
        srv = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as e:
        print('[错误] 端口 ' + str(PORT) + ' 被其他程序占用：' + str(e), flush=True)
        print('        可换端口启动：在命令行执行  set ORDER01_PORT=8792  后再运行 start.bat', flush=True)
        return
    srv.daemon_threads = True
    print('订单 #01 大客流风险识别与预警 · 本地离线服务已启动', flush=True)
    print('  打开 http://' + HOST + ':' + str(PORT), flush=True)
    if os.environ.get('ORDER01_OPEN') == '1':
        try:
            import webbrowser
            url = 'http://' + ('127.0.0.1' if HOST in ('0.0.0.0', '') else HOST) + ':' + str(PORT)
            threading.Timer(1.0, lambda: webbrowser.open(url)).start()
        except Exception:
            pass
    print('  已放行线上展示页的跨域实时检测（Private Network Access）', flush=True)
    if HOST == '127.0.0.1':
        print('  仅监听本机；图片不上传任何第三方接口', flush=True)
    else:
        print('  当前为局域网监听模式（ORDER01_HOST）；图片只发往本机服务，不经第三方云', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()


if __name__ == '__main__':
    main()
