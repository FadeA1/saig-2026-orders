# -*- coding: utf-8 -*-
# 订单#33 精装版视频：渐变背景+章节进度条+淡入+代码/数据库重点展示+片头片尾
import cv2, numpy as np, os
from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\liush\Desktop'
OUT = os.path.join(ROOT, '订单33-完整演示.mp4')
OP_VIDEO = r'C:\Users\liush\Desktop\33改.mp4'
W, H, FPS = 1280, 720, 15
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
MONO = r'C:\Windows\Fonts\consola.ttf'
if not os.path.exists(FONTB): FONTB = FONT
def font(sz, bold=False): return ImageFont.truetype(FONTB if bold else FONT, sz)
def mono(sz): return ImageFont.truetype(MONO, sz)
def has_cjk(s): return any('一' <= ch <= '鿿' or ch in '（）：，、·→' for ch in s)
def codefont(sz, text):
    # 含中文的代码行用雅黑（Consolas 无中文字形会乱码），纯英文代码用 Consolas
    return font(sz, False) if has_cjk(text) else mono(sz)

# 暖纸主题（呼应时间胶囊怀旧感）
C_BG1=(38,32,26); C_BG2=(54,44,34)
C_FG=(244,238,228); C_SUB=(184,170,150); C_ACC=(212,165,110)
C_GOLD=(224,190,120); C_GREEN=(150,200,150); C_CODE=(180,220,200)

def gradient_bg():
    top=np.array(C_BG1,dtype=np.float32); bot=np.array(C_BG2,dtype=np.float32)
    t=np.linspace(0,1,H)[:,None,None]
    grad=(top[None,None,:]*(1-t)+bot[None,None,:]*t).astype(np.uint8)
    return np.repeat(grad,W,axis=1)

def draw_card(lines, title, idx, total, accent=C_ACC, subtitle=None, code_mode=False):
    bg=gradient_bg()
    pil=Image.fromarray(cv2.cvtColor(bg,cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    seg_w=W/total
    for i in range(total):
        col=accent if i<idx-1 else (C_GOLD if i==idx-1 else (255,255,255,60))
        d.rectangle([int(i*seg_w)+2,0,int((i+1)*seg_w)-2,6],fill=col+(255,) if len(col)==3 else col)
    d.text((60,24),f'{idx:02d} / {total:02d}',font=font(18,True),fill=C_SUB+(255,))
    y=72
    if title:
        d.text((60,y),title,font=font(36,True),fill=accent+(255,)); y+=58
        d.rectangle([60,y-6,180,y-2],fill=C_GOLD+(255,)); y+=12
    if subtitle:
        d.text((60,y),subtitle,font=font(19),fill=C_SUB+(255,)); y+=36
    tmp=Image.new('RGBA',(W,H),(0,0,0,0)); td=ImageDraw.Draw(tmp); cy=y; rendered=[]
    for text,sz,color,bold,gap,iscode in lines:
        f=codefont(sz,text) if iscode else font(sz,bold); maxw=W-150; cur=''
        for ch in text:
            if td.textlength(cur+ch,font=f)>maxw:
                rendered.append((cur,cy,sz,color,bold,iscode)); cy+=sz+7; cur=ch
            else: cur+=ch
        if cur: rendered.append((cur,cy,sz,color,bold,iscode)); cy+=sz+7
        cy+=gap
    d.rounded_rectangle([48,y-8,W-48,cy+8],radius=14,fill=(255,255,255,12),outline=(255,255,255,30),width=1)
    for txt,ty,sz,color,bold,iscode in rendered:
        f=codefont(sz,txt) if iscode else font(sz,bold)
        d.text((72,ty),txt,font=f,fill=color+(255,))
    d.text((60,H-38),'SAIG 数命SPU 大赛 · 订单 #33 Mark印时间胶囊',font=font(15),fill=C_SUB+(180,))
    out=Image.alpha_composite(pil,ov).convert('RGB')
    return cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)

def fade(frames,n=6):
    if not frames: return frames
    base=frames[0]; out=[]
    for i in range(min(n,len(frames))):
        out.append((base.astype(np.float32)*((i+1)/n)).astype(np.uint8))
    out.extend(frames[n:]); return out

def card_seg(lines,dur,title,idx,total,accent=C_ACC,subtitle=None):
    fr=draw_card(lines,title,idx,total,accent,subtitle)
    return fade([fr]*int(dur*FPS))

def write_seg(frames,path):
    w=cv2.VideoWriter(path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
    for f in frames: w.write(f)
    w.release()

# 行格式: (text,size,color,bold,gap,iscode)
def L(t,sz=24,c=C_FG,b=False,g=6,code=False): return (t,sz,c,b,g,code)
segs=[]

# 片头
def title_seg():
    bg=gradient_bg(); pil=Image.fromarray(cv2.cvtColor(bg,cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.text((W//2-250,190),'Mark印 · 时间胶囊',font=font(54,True),fill=C_FG+(255,))
    d.text((W//2-180,280),'写给十年后的自己 · 订单 #33',font=font(26),fill=C_ACC+(255,))
    d.rectangle([W//2-60,340,W//2+60,344],fill=C_GOLD+(255,))
    d.text((W//2-250,372),'5 轮对话 · AI 整理成信 · 3D NFC 卡 · 填写计数后台',font=font(22),fill=C_SUB+(255,))
    d.text((W//2-130,560),'SAIG 数命SPU 大赛 · T06',font=font(20),fill=C_SUB+(200,))
    out=Image.alpha_composite(pil,ov).convert('RGB'); fr=cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)
    return fade([fr]*int(3*FPS),8)
segs.append(title_seg())

# ① 产品介绍
segs.append(card_seg([
    L('时间胶囊吉尼斯挑战里，很多人不知道写什么。',26,C_FG,False,12),
    L('用 3 分钟问 5 个小问题——关于一个人、一件事、一句想说的话。',25,C_FG,False,6),
    L('AI 整理成一段写给十年后自己的信，可修改、可 AI 配图，',25,C_FG,False,6),
    L('预览 3D 实体 NFC 卡（可拖拽旋转、双击翻面），确认存入。',25,C_FG,False,14),
    L('内容只留在用户手机；服务端只记编号用于计数，不存信件内容。',24,C_GOLD,False,0),
],18,'① 产品介绍',1,8,subtitle='Product Introduction'))

# ② 项目结构 + 数据库（重点）
segs.append(card_seg([
    L('33-mark-capsule/',23,C_ACC,True,5,True),
    L('index.html      主页面（5轮对话+整理+配图+3D卡）',21,C_FG,False,3,True),
    L('admin.html      后台（填写统计 + 设置）',21,C_FG,False,3,True),
    L('serve.js        零依赖 Node 服务 + AI 代理',21,C_FG,False,3,True),
    L('start.bat       双击启动',21,C_FG,False,10,True),
    L('数据存储（服务端 data/，JSON 落盘，重启不丢）：',23,C_ACC,True,5),
    L('data/seals.json   [{ sealNo, at }]  只存编号+时间',21,C_CODE,False,3,True),
    L('data/config.json  { llmKey, adminPass }  Key与口令',21,C_CODE,False,10,True),
    L('用户信件内容存浏览器 localStorage，服务端不碰内容。',23,C_GOLD,False,0),
],22,'② 项目结构与数据库',2,8,subtitle='Structure & Data · 服务端只存编号'))

# ③ 后端代码 + API 路由（重点）
segs.append(card_seg([
    L('serve.js 路由表（零依赖 Node http）：',23,C_ACC,True,6),
    L('POST /api/llm/*        AI 对话/生图代理（Key服务端）',20,C_CODE,False,3,True),
    L('POST /api/seal         封存计数：只收 sealNo',20,C_CODE,False,3,True),
    L('GET  /api/admin/seals  后台统计（需口令）',20,C_CODE,False,3,True),
    L('GET  /api/config       读设置（Key掩码回显）',20,C_CODE,False,3,True),
    L('POST /api/config       写设置（需口令）',20,C_CODE,False,3,True),
    L('GET  /api/health       健康检查 + 计数',20,C_CODE,False,10,True),
    L('安全：data/ 禁止静态直读；Key 不进源码/前端；',23,C_FG,False,4),
    L('后台只看编号+人数，口令保护，不返回信件内容。',23,C_GOLD,False,0),
],24,'③ 后端代码与接口',3,8,subtitle='Backend & API Routes'))

# ④ 前端关键逻辑 + 计数链路（重点）
segs.append(card_seg([
    L('前端 index.html 关键函数：',23,C_ACC,True,6),
    L('startChat() → 5 轮引导对话（人/事/话/取舍/画面）',21,C_FG,False,4),
    L('compile()   → AI 整理成 120-160 字的信',21,C_FG,False,4),
    L('genImage()  → AI 按信的意象生成水彩配图',21,C_FG,False,4),
    L('sealCapsule() → 存 localStorage + 上报编号',21,C_FG,False,12),
    L('计数链路（只传编号，不传内容）：',23,C_ACC,True,6),
    L('sealCapsule → fetch POST /api/seal {sealNo}',20,C_CODE,False,4,True),
    L('→ 服务端 seals.json 追加 {sealNo, at}',20,C_CODE,False,4,True),
    L('→ 后台 /admin.html 读 /api/admin/seals 看人数',20,C_CODE,False,10,True),
    L('前端不直连存储，一切经后端 API。',23,C_GOLD,False,0),
],24,'④ 前端逻辑与计数链路',4,8,subtitle='Frontend & Counting Flow'))

# ⑤ Git + 外网链接（前端+后台）
segs.append(card_seg([
    L('GitHub 公开仓库（单项目定位）：',25,C_ACC,True,6),
    L('github.com/FadeA1/saig-2026-orders',24,C_FG,True,3),
    L('/tree/main/orders/33',24,C_FG,True,14),
    L('外网前端（已部署，可直接访问）：',25,C_ACC,True,6),
    L('mark-time-capsule.app.workbuddy.host',22,C_FG,True,3),
    L('/?sharecode=7YKCTM25UN',20,C_SUB,False,12),
    L('外网后台（看填写人数，口令 mark2026）：',25,C_ACC,True,6),
    L('mark-time-capsule.app.workbuddy.host',22,C_FG,True,3),
    L('/admin.html?sharecode=7YKCTM25UN',20,C_SUB,False,0),
],22,'⑤ Git 与外网链接',5,8,subtitle='前端链接 · 后台链接'))

# ⑥ 演示标题卡
segs.append(card_seg([
    L('接下来是完整产品演示：',27,C_FG,True,12),
    L('开始 3 分钟对话 → 回答 5 个问题 → AI 整理成信',24,C_FG,False,6),
    L('→ 修改文字 → AI 生成配图 → 预览 3D NFC 卡',24,C_FG,False,6),
    L('→ 确认存入 → 后台填写人数 +1',24,C_FG,False,12),
    L('（实际操作录像）',21,C_SUB,False,0),
],5,'⑥ 完整产品演示',6,8,subtitle='Complete Demo'))

# ⑦ 亮点
segs.append(card_seg([
    L('5 轮引导式对话，AI 像老朋友聊天，不煽情不催促。',24,C_FG,False,8),
    L('整理成信引用用户原话，AI 配图按信的意象生成。',24,C_FG,False,8),
    L('3D 实体 NFC 卡可拖拽旋转、双击翻面、可打印。',24,C_FG,False,8),
    L('隐私分层：内容存用户手机，服务端只记编号计数。',24,C_FG,False,8),
    L('后台口令保护，只看人数；Key 存设置页不进源码。',24,C_FG,False,8),
    L('无 Key 时 AI 降级，但填写与计数照常可用。',24,C_GOLD,False,0),
],18,'⑦ 突出亮点',7,8,accent=C_GOLD,subtitle='Highlight'))

# ⑧ AI声明
segs.append(card_seg([
    L('对话/整理：DeepSeek V4.1 Flash（OpenAI 兼容网关）',23,C_FG,False,5),
    L('配图：qwen-image-2.0-pro（按信的意象生成水彩插画）',23,C_FG,False,12),
    L('Key 只存服务端（设置页/环境变量），不进源码与前端',23,C_FG,False,5),
    L('无 Key 自动降级，填写计数与后台不受影响',23,C_FG,False,12),
    L('技术来源：自研引导对话状态机 + 3D 卡渲染',23,C_FG,False,5),
    L('参考：README.txt（运行/模型/隐私口径）',23,C_FG,False,12),
    L('AI 辅助开发声明：代码由 AI 辅助编写，人工审核与测试。',23,C_GOLD,True,0),
],20,'⑧ AI 使用与引用',8,8,accent=C_GREEN,subtitle='AI Usage & References'))

# 片尾
def end_seg():
    bg=gradient_bg(); pil=Image.fromarray(cv2.cvtColor(bg,cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.text((W//2-160,220),'谢谢观看',font=font(52,True),fill=C_FG+(255,))
    d.rectangle([W//2-50,300,W//2+50,304],fill=C_GOLD+(255,))
    d.text((W//2-250,340),'订单 #33 · Mark印时间胶囊 · 已外网部署',font=font(24),fill=C_ACC+(255,))
    d.text((W//2-260,390),'前端 + 后台计数 · github.com/FadeA1/saig-2026-orders',font=font(19),fill=C_SUB+(255,))
    out=Image.alpha_composite(pil,ov).convert('RGB'); fr=cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)
    frames=[fr]*int(3*FPS)
    for i in range(8): frames.append((fr.astype(np.float32)*(1-(i+1)/8)).astype(np.uint8))
    return frames
segs.append(end_seg())

paths=[]
for i,frames in enumerate(segs):
    p=os.path.join(ROOT,f'_seg{i}.mp4'); write_seg(frames,p); paths.append(p); print(f'seg{i}: {len(frames)} frames')

op=cv2.VideoCapture(OP_VIDEO); op_fps=op.get(5); op_n=int(op.get(7))
op_path=os.path.join(ROOT,'_op.mp4'); ow=cv2.VideoWriter(op_path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
duration=op_n/op_fps; tf=int(duration*FPS)
for i in range(tf):
    op.set(7,min(int(i/FPS*op_fps),op_n-1)); ok,fr=op.read()
    if not ok: break
    if fr.shape[:2]!=(H,W): fr=cv2.resize(fr,(W,H))
    cv2.rectangle(fr,(0,0),(W,6),(40,40,40),-1)
    seg_w=W//8
    for k in range(8):
        col=(110,165,212) if k<5 else ((120,190,224) if k==5 else (90,90,90))
        cv2.rectangle(fr,(k*seg_w+2,0),((k+1)*seg_w-2,6),col,-1)
    ow.write(fr)
op.release(); ow.release(); print(f'op: {tf} frames ({duration:.1f}s)')

# 片头 ①②③④⑤ ⑥标题 [操作] ⑦⑧ 片尾
order=[paths[0],paths[1],paths[2],paths[3],paths[4],paths[5],paths[6],op_path,paths[7],paths[8],paths[9]]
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