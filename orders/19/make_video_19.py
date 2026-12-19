# -*- coding: utf-8 -*-
# 订单#19 精装版视频：渐变背景 + 章节进度条 + 淡入转场 + 数据高亮 + 片头片尾
import cv2, numpy as np, os, math
from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\liush\Desktop'
OUT = os.path.join(ROOT, '订单19-完整演示.mp4')
OP_VIDEO = r'C:\Users\liush\Desktop\19.mp4'
W, H, FPS = 1280, 720, 15
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
if not os.path.exists(FONTB): FONTB = FONT
def font(sz, bold=False): return ImageFont.truetype(FONTB if bold else FONT, sz)

# 主题色（深墨绿招牌，呼应#19柜台工单风格）
C_BG1=(18,32,28); C_BG2=(28,48,42)
C_FG=(240,244,240); C_SUB=(168,184,176); C_ACC=(120,200,160)
C_GOLD=(212,175,110); C_RED=(224,120,108); C_CARD=(255,255,255,10)

def gradient_bg():
    """垂直渐变 + 细微噪点纹理"""
    top=np.array(C_BG1,dtype=np.float32); bot=np.array(C_BG2,dtype=np.float32)
    t=np.linspace(0,1,H)[:,None,None]
    grad=(top[None,None,:]*(1-t)+bot[None,None,:]*t).astype(np.uint8)
    img=np.repeat(grad,W,axis=1)
    return img

def draw_card(img, lines, title, chap_idx, chap_total, accent=C_ACC, subtitle=None):
    """lines: [(text,size,color,bold,gap)]  返回 PIL Image"""
    pil=Image.fromarray(cv2.cvtColor(img,cv2.COLOR_BGR2RGB)).convert('RGBA')
    overlay=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(overlay)
    # 顶部章节进度条
    bar_y=0; bar_h=6
    d.rectangle([0,bar_y,W,bar_h],fill=(255,255,255,30))
    seg_w=W/chap_total
    for i in range(chap_total):
        col=accent if i<chap_idx else (255,255,255,60)
        if i==chap_idx-1: col=C_GOLD
        d.rectangle([int(i*seg_w)+2,bar_y,int((i+1)*seg_w)-2,bar_h],fill=col+(255,) if len(col)==3 else col)
    # 章节标签
    d.text((60,28),f'{chap_idx:02d} / {chap_total:02d}',font=font(18,True),fill=C_SUB+(255,))
    # 标题
    y=78
    if title:
        d.text((60,y),title,font=font(38,True),fill=accent+(255,)); y+=64
        d.rectangle([60,y-8,60+120,y-4],fill=C_GOLD+(255,)); y+=14
    if subtitle:
        d.text((60,y),subtitle,font=font(20),fill=C_SUB+(255,)); y+=40
    # 内容卡片底
    card_top=y-6
    # 先算内容高度
    tmp=Image.new('RGBA',(W,H),(0,0,0,0)); td=ImageDraw.Draw(tmp); cy=y
    rendered=[]
    for text,sz,color,bold,gap in lines:
        f=font(sz,bold); maxw=W-140; cur=''
        for ch in text:
            if td.textlength(cur+ch,font=f)>maxw:
                rendered.append((cur,cy,sz,color,bold)); cy+=sz+8; cur=ch
            else: cur+=ch
        if cur: rendered.append((cur,cy,sz,color,bold)); cy+=sz+8
        cy+=gap
    card_bot=cy+10
    d.rounded_rectangle([48,card_top,W-48,card_bot],radius=14,fill=(255,255,255,12),outline=(255,255,255,30),width=1)
    for txt,ty,sz,color,bold in rendered:
        d.text((72,ty),txt,font=font(sz,bold),fill=color+(255,))
    # 页脚
    d.text((60,H-40),'SAIG 数命SPU 大赛 · 订单 #19 外卖评价回复助手',font=font(15),fill=C_SUB+(180,))
    out=Image.alpha_composite(pil,overlay).convert('RGB')
    return cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)

def fade(frames, n=6):
    """开头淡入"""
    if len(frames)==0: return frames
    base=frames[0]
    out=[]
    for i in range(min(n,len(frames))):
        a=(i+1)/n
        out.append((base.astype(np.float32)*a).astype(np.uint8))
    out.extend(frames[n:])
    return out

def card_seg(lines, dur, title, idx, total, accent=C_ACC, subtitle=None):
    bg=gradient_bg()
    frame=draw_card(bg, lines, title, idx, total, accent, subtitle)
    n=int(dur*FPS)
    return fade([frame]*n)

def write_seg(frames,path):
    w=cv2.VideoWriter(path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
    for f in frames: w.write(f)
    w.release()

TOTAL=8  # 片头+7段+片尾 实际章节按7算
segs=[]

# 片头 (3s)
def title_seg():
    bg=gradient_bg()
    pil=Image.fromarray(cv2.cvtColor(bg,cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.text((W//2-280,200),'外卖评价回复助手',font=font(56,True),fill=C_FG+(255,))
    d.text((W//2-180,290),'订单 #19 · T03 小店与本地生活',font=font(26),fill=C_ACC+(255,))
    d.rectangle([W//2-60,350,W//2+60,354],fill=C_GOLD+(255,))
    d.text((W//2-230,380),'读评价 · 分类 · 针对性回复 · 店主确认才发出',font=font(22),fill=C_SUB+(255,))
    d.text((W//2-120,560),'SAIG 数命SPU 大赛',font=font(20),fill=C_SUB+(200,))
    out=Image.alpha_composite(pil,ov).convert('RGB')
    fr=cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)
    return fade([fr]*int(3*FPS),8)
segs.append(title_seg())

# ① 产品介绍
segs.append(card_seg([
    ('每天几十条评价读不过来，差评没及时回会掉生意。',26,C_FG,False,12),
    ('读入评价自动分「好评 / 中评 / 差评 / 其他」四类；',26,C_FG,False,6),
    ('按这一条评价里具体说到的点生成回复草稿（不是空话模板）；',26,C_FG,False,6),
    ('店主点「确认发送」才发出，差评即时提醒。',26,C_FG,False,16),
    ('红线：不编造顾客评价、不做评价灌水；回复不泄露顾客信息。',24,C_GOLD,False,0),
],18,'① 产品介绍',1,7,subtitle='Product Introduction · 解决什么问题'))

# ② 项目结构
segs.append(card_seg([
    ('orders/19/code/',24,C_ACC,True,6),
    ('server.mjs        后端服务（HTTP API · PORT + 0.0.0.0）',22,C_FG,False,3),
    ('lib/data.mjs      50 条评价 + 四类分类 + 脱敏 + 草稿引擎',22,C_FG,False,3),
    ('public/index.html 前端「柜台工单」单页（页签工作台）',22,C_FG,False,3),
    ('test/             验收测试 22 条全过',22,C_FG,False,3),
    ('docs/分类与回复规则.md   分类与回复规则文档',22,C_FG,False,3),
    ('evidence/         7 张关键截图',22,C_FG,False,12),
    ('线上项目：已部署外网，无 Key 模板模式全流程可跑。',24,C_GOLD,False,0),
],18,'② 项目结构',2,7,subtitle='Project Structure · 线上部署'))

# ③ 前后端代码
segs.append(card_seg([
    ('前端 · public/index.html',26,C_ACC,True,6),
    ('选评价 → POST /api/draft 出针对性草稿 → 可「改一版」',23,C_FG,False,3),
    ('→ 点「确认发送」/api/send（confirm:true）才发出',23,C_FG,False,14),
    ('后端 · code/server.mjs + lib/data.mjs',26,C_ACC,True,6),
    ('classify()：先看星级再看文本，四类分类带判定依据',23,C_FG,False,3),
    ('draft()：引用原话 + 具体菜/问题 + 改法 + 处置分档',23,C_FG,False,3),
    ('send()：不点确认返回 400 不发出；脱敏四道擦除',23,C_FG,False,14),
    ('链路：浏览器 → fetch /api/* → server → data.mjs 纯函数',23,C_FG,False,3),
    ('前端不直连数据，一切经后端 API；Key 只存服务端。',24,C_GOLD,False,0),
],22,'③ 前后端代码',3,7,subtitle='Frontend & Backend · 请求链路'))

# ④ Git + 外网
segs.append(card_seg([
    ('GitHub 公开仓库（单项目定位）：',26,C_ACC,True,8),
    ('github.com/FadeA1/saig-2026-orders',26,C_FG,True,4),
    ('/tree/main/orders/19',26,C_FG,True,16),
    ('外网在线演示（已部署，可直接访问）：',26,C_ACC,True,8),
    ('review-reply-05944.app.workbuddy.host',25,C_FG,True,4),
    ('/?sharecode=KPM3DHH5H5',22,C_SUB,False,14),
    ('含完整代码 + 22 条测试 + 7 张截图 + 规则文档。',23,C_SUB,False,0),
],18,'④ Git 与 GitHub',4,7,subtitle='源码链接 · 外网演示'))

# ⑤ 完整演示（操作视频）—— 加章节标题卡过渡
segs.append(card_seg([
    ('接下来是完整产品演示：',28,C_FG,True,12),
    ('评价队列分类筛选 → 选差评看两行对照 + 判定依据',25,C_FG,False,6),
    ('→ 改一版 / 重新生成 → 确认发送（差评提醒减少）',25,C_FG,False,6),
    ('→ 台账导出 CSV → 分类小试验 → 模板·AI 设置',25,C_FG,False,14),
    ('（实际操作录像）',22,C_SUB,False,0),
],5,'⑤ 完整产品演示',5,7,subtitle='Complete Demo'))

# ⑥ 亮点
segs.append(card_seg([
    ('不是套话：草稿引用原话 + 具体菜/细节 + 针对问题的改法。',25,C_FG,False,8),
    ('好评里的小抱怨也接住（「面有点凉」认下并说怎么改）。',25,C_FG,False,8),
    ('差评处置分档：异物/不新鲜→全额退+留样；等餐久→补券。',25,C_FG,False,8),
    ('脱敏四道擦除 + 禁词兜底，草稿/手改/发送/CSV 全过一遍。',25,C_FG,False,8),
    ('内置 AI 可选：四道检查不过自动回本地模板，连续失败熔断。',25,C_FG,False,8),
    ('红线：评价只来自已完成订单，每单一次；回复不出现顾客隐私。',24,C_GOLD,False,0),
],18,'⑥ 突出亮点',6,7,accent=C_GOLD,subtitle='Highlight'))

# ⑦ AI声明
segs.append(card_seg([
    ('默认：本地纯函数规则（分类/草稿/脱敏/禁词/发送卡口）',24,C_FG,False,5),
    ('无 Key 全流程可跑，/api/health 报 mode: template',24,C_FG,False,12),
    ('可选在线增强：OpenAI 兼容网关（默认 qwen3.8-max，8s 超时）',24,C_FG,False,5),
    ('只用于「重新生成」草稿；输出过四道检查才采用，否则回模板',24,C_FG,False,12),
    ('Key 只存服务端内存（掩码回显、不落盘、不进 CSV）',24,C_FG,False,12),
    ('技术来源：自研分类/草稿规则引擎 + OpenAI 兼容接口规范',24,C_FG,False,5),
    ('AI 辅助开发声明：代码由 AI 辅助编写，人工审核与测试。',24,C_GOLD,True,0),
],20,'⑦ AI 使用与引用',7,7,accent=C_RED,subtitle='AI Usage & References'))

# 片尾 (3s)
def end_seg():
    bg=gradient_bg()
    pil=Image.fromarray(cv2.cvtColor(bg,cv2.COLOR_BGR2RGB)).convert('RGBA')
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.text((W//2-160,240),'谢谢观看',font=font(52,True),fill=C_FG+(255,))
    d.rectangle([W//2-50,320,W//2+50,324],fill=C_GOLD+(255,))
    d.text((W//2-260,360),'订单 #19 · 外卖评价回复助手 · 已外网部署',font=font(24),fill=C_ACC+(255,))
    d.text((W//2-230,410),'github.com/FadeA1/saig-2026-orders',font=font(20),fill=C_SUB+(255,))
    out=Image.alpha_composite(pil,ov).convert('RGB')
    fr=cv2.cvtColor(np.array(out),cv2.COLOR_RGB2BGR)
    frames=[fr]*int(3*FPS)
    # 淡出
    for i in range(8):
        a=1-(i+1)/8
        frames.append((fr.astype(np.float32)*a).astype(np.uint8))
    return frames
segs.append(end_seg())

paths=[]
for i,frames in enumerate(segs):
    p=os.path.join(ROOT,f'_seg{i}.mp4'); write_seg(frames,p); paths.append(p); print(f'seg{i}: {len(frames)} frames')

# 操作视频重采样 + 顶部章节条
op=cv2.VideoCapture(OP_VIDEO); op_fps=op.get(5); op_n=int(op.get(7))
op_path=os.path.join(ROOT,'_op.mp4'); ow=cv2.VideoWriter(op_path,cv2.VideoWriter_fourcc(*'mp4v'),FPS,(W,H))
duration=op_n/op_fps; tf=int(duration*FPS)
for i in range(tf):
    op.set(7,min(int(i/FPS*op_fps),op_n-1)); ok,fr=op.read()
    if not ok: break
    if fr.shape[:2]!=(H,W): fr=cv2.resize(fr,(W,H))
    # 顶部进度条（第5章）
    cv2.rectangle(fr,(0,0),(W,6),(40,40,40),-1)
    seg_w=W//7
    for k in range(7):
        col=(120,200,160) if k<4 else ((110,175,212) if k==4 else (90,90,90))
        cv2.rectangle(fr,(k*seg_w+2,0),((k+1)*seg_w-2,6),col,-1)
    ow.write(fr)
op.release(); ow.release(); print(f'op: {tf} frames ({duration:.1f}s)')

# 拼接：片头 ①②③④ ⑤标题卡 [操作] ⑥⑦ 片尾
order=[paths[0],paths[1],paths[2],paths[3],paths[4],paths[5],op_path,paths[6],paths[7],paths[8]]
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