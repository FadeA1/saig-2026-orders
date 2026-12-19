# -*- coding: utf-8 -*-
# 订单#02 视频合成：6 段文字卡 + 操作视频拼接（opencv + PIL）
import cv2, numpy as np, os
from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\liush\Desktop\02'
OUT = os.path.join(ROOT, '订单02-完整演示.mp4')
OP_VIDEO = r'C:\Users\liush\Desktop\02.mp4'
W, H, FPS = 1280, 720, 10
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
if not os.path.exists(FONTB): FONTB = FONT

def font(sz, bold=False): return ImageFont.truetype(FONTB if bold else FONT, sz)
BG=(24,28,38); FG=(235,238,245); SUB=(160,170,190); ACC=(90,160,250)
LV={'blue':(70,130,240),'yellow':(230,190,60),'orange':(240,140,50),'red':(230,70,60)}

def card(lines, dur, title=None, accent=ACC):
    n=int(dur*FPS); img=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(img)
    d.rectangle([0,0,W,8],fill=accent); y=70
    if title: d.text((60,y),title,font=font(40,True),fill=accent); y+=70
    for text,sz,color,bold,gap in lines:
        f=font(sz,bold); maxw=W-120; cur=''
        for ch in text:
            if d.textlength(cur+ch,font=f)>maxw:
                d.text((60,y),cur,font=f,fill=color); y+=sz+8; cur=ch
            else: cur+=ch
        if cur: d.text((60,y),cur,font=f,fill=color); y+=sz+8
        y+=gap
    base=cv2.cvtColor(np.array(img),cv2.COLOR_RGB2BGR)
    return [base]*n

def write_seg(frames,path):
    w=cv2.VideoWriter(path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
    for f in frames: w.write(f)
    w.release()

segs=[]
# ① 产品介绍
segs.append(card([
    ('赛题编号：订单 #02',30,SUB,False,10),
    ('车流统计与穿行识别',46,FG,True,16),
    ('发单方：江岸区公安分局 · 导师席 T01 公共安全视觉 AI',24,SUB,False,24),
    ('解决的问题：',28,ACC,True,8),
    ('对街景画面区分机动车 / 非机动车 / 行人并实时计数，',26,FG,False,4),
    ('划定步行区与禁行区，识别车辆驶入禁行区、非机动车高速穿行人群。',26,FG,False,16),
    ('一句话说清：让值班人员看清「路上有什么车、谁闯了禁行、谁在人群里快骑」。',25,ACC,False,0),
],20,title='① 产品介绍 Product Introduction'))
# ② 本地文件夹
segs.append(card([
    ('02/',26,ACC,True,4),
    ('├─ index.html        主页面（统计面板 + 画面 + 区域绘制）',22,FG,False,2),
    ('├─ detect-core.js    检测核心（类内NMS + 2x2重叠分块推理）',22,FG,False,2),
    ('├─ serve.js          零依赖 Node 静态服务（端口自适应）',22,FG,False,2),
    ('├─ env-check.js      硬件加速检测',22,FG,False,2),
    ('├─ tf.min.js         TensorFlow.js 运行时',22,FG,False,2),
    ('├─ coco-ssd.min.js   COCO-SSD 模型加载器',22,FG,False,2),
    ('├─ model/            Lite 版权重（18MB，秒级就绪）',22,FG,False,2),
    ('├─ model_full/       全量版权重（67MB，非机动车召回更高）',22,FG,False,2),
    ('├─ demo/             测试图：scene1-4 街景 + real1/2 真值图',22,FG,False,2),
    ('├─ start.bat         双击启动（自动换可用端口）',22,FG,False,2),
    ('└─ README.txt        运行 / 硬件加速 / 模型 / 红线说明',22,FG,False,12),
    ('纯前端浏览器推理 + Node 静态服务；图片不出浏览器，无数据库。',24,ACC,False,0),
],22,title='② 本地文件夹 Local Folder'))
# ③ 前后端代码
segs.append(card([
    ('前端关键函数 · detect-core.js',28,ACC,True,6),
    ('nmsPerClass()：在每个类别内部独立做 NMS',24,FG,False,2),
    ('→ 修复官方跨类NMS把 person 与 bicycle 互相压掉的漏检',24,FG,False,4),
    ('buildTiles()：整图1块 + 2x2重叠4块，远处小目标更高分辨率',24,FG,False,16),
    ('后端服务 · serve.js',28,ACC,True,6),
    ('http.createServer：静态托管 + 端口自适应（8080占用→8081…）',24,FG,False,2),
    ('exclusive 独占监听，避免旧实例指向别的目录',24,FG,False,16),
    ('请求链路：',28,ACC,True,6),
    ('浏览器加载本地模型 → TF.js 在浏览器内存推理 → 画框计数',24,FG,False,2),
    ('推理全在浏览器，不经后端、不上传云端；后端只发静态文件。',25,ACC,False,0),
],25,title='③ 前后端代码 Frontend & Backend'))
# ④ Git
segs.append(card([
    ('GitHub 公开仓库（单项目定位链接）：',28,ACC,True,8),
    ('github.com/FadeA1/saig-2026-orders',26,FG,True,4),
    ('/tree/main/orders/02',26,FG,True,16),
    ('打开即 #02 源码目录；含完整代码 + 测试图 + 双套模型权重。',24,SUB,False,8),
    ('最新 commit 与仓库 git log 一一对应。',24,SUB,False,8),
    ('测试图：demo/scene1-4.png 街景 + real1/2.jpg 真值图，',24,FG,False,2),
    ('已随源码一并上传，可直接用于复测。',24,FG,False,0),
],22,title='④ Git 与 GitHub'))
# ⑥ 亮点
segs.append(card([
    ('修复 COCO-SSD 官方两个致命缺陷：跨类NMS漏检非机动车、',26,FG,False,4),
    ('大图远处小目标漏检 → 类内NMS + 2x2重叠分块推理。',26,FG,False,10),
    ('双模型加载策略：Lite版秒级就绪，硬件加速可用时后台升级全量版。',26,FG,False,10),
    ('硬件加速检测：自动提示开启浏览器GPU加速（提速约100倍）。',26,FG,False,10),
    ('禁行区/步行区可视化绘制，车辆闯入即时告警（仅提示）。',26,FG,False,10),
    ('红线：不做人脸识别/身份比对，图片不出浏览器，完全离线。',26,ACC,False,0),
],18,title='⑥ 突出亮点 Highlight',accent=LV['orange']))
# ⑦ AI声明
segs.append(card([
    ('检测模型：COCO-SSD（MobileNetV2 backbone，Apache 2.0）',24,FG,False,4),
    ('推理框架：TensorFlow.js（纯浏览器，不联网）',24,FG,False,4),
    ('用途：机动车/非机动车/行人检测计数 + 禁行区穿行识别',24,FG,False,12),
    ('核心改进：类内NMS + 重叠分块（自研，修复官方漏检）',24,FG,False,12),
    ('技术来源：TensorFlow.js COCO-SSD 官方文档 + COCO 数据集',24,FG,False,4),
    ('参考：README.txt（模型 / 许可证 / 硬件加速 / 红线）',24,FG,False,12),
    ('AI 辅助开发声明：本项目代码由 AI 辅助编写，人工审核与测试。',25,ACC,True,0),
],22,title='⑦ AI 使用与引用 AI Usage & References',accent=LV['red']))

paths=[]
for i,frames in enumerate(segs):
    p=os.path.join(ROOT,f'_seg{i}.mp4'); write_seg(frames,p); paths.append(p); print(f'seg{i}: {len(frames)} frames')

# 操作视频重采样
op=cv2.VideoCapture(OP_VIDEO); op_fps=op.get(5); op_n=int(op.get(7))
op_path=os.path.join(ROOT,'_op.mp4'); ow=cv2.VideoWriter(op_path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
duration=op_n/op_fps; tf=int(duration*FPS)
for i in range(tf):
    op.set(7,min(int(i/FPS*op_fps),op_n-1)); ok,fr=op.read()
    if not ok: break
    if fr.shape[:2]!=(H,W): fr=cv2.resize(fr,(W,H))
    ow.write(fr)
op.release(); ow.release(); print(f'op: {tf} frames ({duration:.1f}s)')

order=[paths[0],paths[1],paths[2],paths[3],op_path,paths[4],paths[5]]
final=cv2.VideoWriter(OUT,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H)); total=0
for p in order:
    v=cv2.VideoCapture(p)
    while True:
        ok,fr=v.read()
        if not ok: break
        final.write(fr); total+=1
    v.release()
final.release()
print(f'FINAL: {total/FPS:.1f}s, {os.path.getsize(OUT)/1e6:.1f}MB -> {OUT}')
for p in paths+[op_path]: os.remove(p)