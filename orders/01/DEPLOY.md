# 部署说明 · 订单 #01

## 一、硬件要求（实测环境）

| 项 | 要求 | 本次实测 |
| --- | --- | --- |
| CPU | x86-64，≥2 核；建议 4 核 | 本机 Windows x86-64 |
| 内存 | ≥4 GB（模型加载约 300 MB，单图推理峰值 <1 GB） | 满足 |
| GPU | **不需要**，纯 CPU 推理 | 无 GPU |
| 磁盘 | ≥600 MB（含权重 18.4 MB、依赖、样例图、报告） | 满足 |
| 网络 | **运行期完全不需要**；仅首次建环境需联网下载依赖一次 | 运行期离线 |
| 操作系统 | Windows 10/11（提供 .bat）；Linux/macOS 可用同一 Python 命令 | Windows |
| 浏览器 | Chrome / Edge 等现代浏览器（Canvas + ES2020） | Edge |

## 二、软件依赖

- Python 3.13（3.10–3.13 均可）
- `torch` CPU 版、`torchvision`、`Pillow`（读图）、`ultralytics`（YOLO11s 推理，`YOLO_OFFLINE=1` 强制离线）
- 模型权重：`models/yolo11s.pt`（18.4 MB，**已随包提供**，运行时不下载）
- 无 Web 框架、无数据库、无消息队列、无云服务
- 生成演示台另需 Node.js 18+（仅构建时用，运行不需要）

## 三、安装（首次，需联网一次）

```bat
cd deliverables\order-01
create_venv.bat
```

等价于：

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -i https://mirrors.aliyun.com/pypi/simple/ torch torchvision
.venv\Scripts\python.exe -m pip install -i https://mirrors.aliyun.com/pypi/simple/ pillow ultralytics
```

> `start.bat` 已带自动检测：目录里没有 `.venv` 时会自动调用 `create_venv.bat` 建好环境再启动，无需手动先跑。

若 `download.pytorch.org` 不可达，可用 PyPI 的 torch wheel 替代（版本需与 torchvision 匹配）；模型权重不依赖网络，始终从本地 `models/` 读取。

## 四、启动与验证

```bat
start.bat
```

服务在 `127.0.0.1:8791` 启动，控制台打印：

```
订单 #01 大客流风险识别与预警 · 本地离线服务已启动
  打开 http://127.0.0.1:8791
  仅监听本机；图片不上传任何第三方接口
```

浏览器打开 `http://127.0.0.1:8791`；或双击 `standalone.html` 直接看离线演示台（不用起服务）。

自检：

```bash
.venv\Scripts\python.exe verify.py       # 文件/模型/服务/自测/截图/红线
.venv\Scripts\python.exe tools\selftest.py   # 准确率与速度
```

## 五、接口（供导师复现）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 服务状态 |
| GET | `/api/config` | 默认阈值、网格口径、模型与许可证信息 |
| GET | `/api/samples` | 3 张样例图（base64 dataURL） |
| POST | `/api/analyze` | `{image, roi, gate, prevBoxes, scoreThreshold, mode}` → 提示框、密度网格、峰值、等级、进出、耗时 |
| POST | `/api/brief` | `{result, thresholds, question?}` → 本地离线态势简报/追问文本（`brief.py` 确定性规则引擎，不接收图片、不联网） |

`roi` / `gate` / `boxes` 坐标一律为 0–1 归一化值，与图片像素尺寸无关。`mode=fast` 为默认（≤1 秒目标），`mode=fine` 为 1920 高分辨率复核用。

服务对 `GET/POST` 与 `OPTIONS` 预检统一返回 CORS 头，并显式放行 `Access-Control-Allow-Private-Network: true`，供线上展示页从 https 域名向本机服务发起实时检测；图片仍只发往本机/所选服务地址。

## 六、离线与合规保证

1. `app.py` 默认绑定 `127.0.0.1`，不监听外部网卡；仅在显式设置 `ORDER01_HOST` 时开放局域网监听（供手机同网段演示，图片仍不经过第三方云）。
2. 代码路径中不存在任何第三方云端上传、外部 API 调用或遥测；前端无 CDN、无外链字体、无外链脚本。线上展示页同样已移除云 SDK 与访问统计脚本，只请求本机服务。
3. `detector.load_model()` 只读本地 `models/` 文件；`weights=None` 显式关闭 torchvision 的自动下载。
4. 图片由浏览器以 dataURL 提交到本机端口，仅存在于内存，不落盘、不外发。
5. **AI 能力全部本地离线**：检测侧是本地 COCO 预训练 `YOLO11s`（Ultralytics，`YOLO_OFFLINE=1` 关闭联网检查与遥测）；简报/追问侧是 `brief.py` 纯标准库确定性规则引擎（不是大语言模型，结论可对照统计值复算），不加载任何云端模型、不调用外部 API。
6. 3 张样例图为 AI 生成，非真实人物、非真实监控画面；未使用任何真实监控图片。
7. 只输出 `person` 类检测提示框，没有人脸、身份、属性字段；所有结论标注「提示值 · 须人工复核」。

## 七、常见问题

| 现象 | 处理 |
| --- | --- |
| 启动时报「缺少本地模型权重」 | 确认 `models/yolo11s.pt` 存在（18.4 MB） |
| `start.bat` 双击后闪退 / 中文乱码 | 确认 bat 为 CRLF 换行（本包已是）；若提示无 .venv，`start.bat` 会自动建环境，也可手动先运行 `create_venv.bat` |
| 端口占用（Address already in use） | 先关掉已开的黑窗口；或 `set ORDER01_PORT=8792` 后再运行 `start.bat`（前端用相对路径，不写死端口） |
| 密集远景图漏检 | 切 `fine` 模式（1920 复核）或降低置信度；结果须人工复核，本系统不自动定性 |
| 处理超过 1 秒 | 默认 `fast` 模式（实测 0.3–0.6 秒）；`fine` 模式为 1920 复核，本就允许更久 |
| 导入图片无反应 | 检查是否为图片格式、大小 <40 MB；服务控制台看错误 |
| 线上展示页连不上本机服务 | 确认 `start.bat` 已启动、地址栏填的是 `http://127.0.0.1:8791`；桌面 Chrome 弹出「允许访问本地网络」时选允许；手机端改填电脑局域网 IP 并以 `ORDER01_HOST=0.0.0.0` 启动 |
| 手机与电脑不同网段 | 用交付包本地看板（`http://127.0.0.1:8791`）；线上展示页未连服务时只预览图片、不产生统计值，简报也会提示先启动本地服务 |
| 态势简报提示「未连接本地离线服务」 | 简报由本机 `/api/brief` 生成，不联网；按上一条连好服务即可 |

## 八、线上展示版：全本地离线的实时图片检测与简报

线上展示页（`https://crowd-risk-sentinel.app.workbuddy.host/?sharecode=E66VRNMFXK`）本身只是静态外壳，**检测与 AI 简报全部由本机服务完成**：页面无私钥、无云 SDK、无访问统计脚本、无任何外部请求。

1. **实时检测（唯一通道）**：「Live Input / 实时图片检测」区拖拽/选择/拍照导入图片 → 页面探测「本地服务地址」（默认 `http://127.0.0.1:8791`）的 `/api/health` → 连通则把图片 POST 到 `/api/analyze`，由 `detector.py` 的 COCO `person` 检测内核实际推理；返回的提示框、32×18 密度网格、峰值、等级、耗时直接渲染到看板。实测单张 378–493 ms。
   - 勾选「连续帧（统计进出）」后，上一张图的提示框作为 `prevBoxes`、出入口线作为 `gate` 一并提交，`detector.crossing()` 给出进/出提示数。
   - 桌面 Chrome 从公网 https 页面访问 `127.0.0.1` 属本地网络访问，首次会弹出权限询问，选择「允许」即可；也可用 `http://127.0.0.1:8899/order-01/index.html` 之类的本地 http 预览地址避开该限制。
   - 手机同网段演示：以 `set ORDER01_HOST=0.0.0.0` 再运行 `start.bat`，页面地址栏改填 `http://<电脑局域网IP>:8791`。图片只到这台电脑，不经第三方云。
2. **本地离线态势简报**：点「生成本地态势简报」或在下方追问，前端把当前统计值与阈值 POST 到本机 `/api/brief`，由 `brief.py` 的确定性规则引擎生成中文值班提示；结果是纯本地文本，前端打字机式逐段呈现（不产生网络请求）。简报内容随当前场景/导入图片/阈值实时变化，未连服务时明确提示「请先运行 start.bat」，不会退化到云端模型。
3. **未连接服务时**：导入图片只预览，**不产生任何统计值**（不伪造数据），并提示如何连接。

已移除此前的云端 AI 视觉估计兜底与云 SDK；CDP 实测全链路 `EXTERNAL=[]`（除本机 8791/8899 外零请求）、零失败请求、零 JS 异常。红线不变：无第三方云上传、不做人脸/身份、不自动定性处置，全部结论进入人工复核。

## 九、硬件与模型对照（答辩可用）

模型为 `YOLO11s`（Ultralytics，COCO 预训练），权重 18.4 MB，默认 `imgsz=1280` 单遍推理；相比 320px 输入的轻量检测器，中远景小目标召回明显提升，纯 CPU 单张约 0.3–0.6 秒；极远景与严重遮挡仍可能漏检，故用 `fine`（1920 复核）与人工复核补齐，并在说明书中如实写出误差口径。
