# -*- coding: utf-8 -*-
# 订单#11 视频合成：6 段文字卡 + 操作视频拼接（opencv + PIL）
import cv2, numpy as np, os
from PIL import Image, ImageDraw, ImageFont

ROOT = r'C:\Users\liush\Desktop'
OUT = os.path.join(ROOT, '订单11-完整演示.mp4')
OP_VIDEO = r'C:\Users\liush\Desktop\11.mp4'
W, H, FPS = 1280, 720, 10
FONT = r'C:\Windows\Fonts\msyh.ttc'
FONTB = r'C:\Windows\Fonts\msyhbd.ttc'
if not os.path.exists(FONTB): FONTB = FONT

def font(sz, bold=False): return ImageFont.truetype(FONTB if bold else FONT, sz)
BG=(24,28,38); FG=(235,238,245); SUB=(160,170,190); ACC=(90,160,250)
LV={'orange':(240,140,50),'red':(230,70,60)}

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
    ('赛题编号：订单 #11',30,SUB,False,10),
    ('豚豚帮我找人带饭 · A2A 互助单全流程',42,FG,True,16),
    ('导师席 T02 智能体 A2A 协同 · S 级 100 分',24,SUB,False,24),
    ('解决的问题：',28,ACC,True,8),
    ('同学说一句「谁能帮我带份饭」，自己的豚豚拆成任务卡，',26,FG,False,4),
    ('发给附近同学的豚豚，对方按主人规则先筛再问主人，',26,FG,False,4),
    ('双方确认价格/时间/地点 → 送达 → 互评，全程留痕。',26,FG,False,16),
    ('一句话说清：让两个 AI 智能体替主人协商成一单互助，主人只做关键确认。',25,ACC,False,0),
],20,title='① 产品介绍 Product Introduction'))
# ② 目录（线上项目，强调外网）
segs.append(card([
    ('orders/11/',26,ACC,True,4),
    ('├─ code/server.mjs       后端服务（HTTP API，PORT + 0.0.0.0）',22,FG,False,2),
    ('├─ code/lib/agent.mjs    A2A 协商核心（拆卡/筛选/确认/信用）',22,FG,False,2),
    ('├─ code/lib/seed.mjs     22 位虚构同学 + 规则数据',22,FG,False,2),
    ('├─ code/public/index.html 前端单页（三端联动看板）',22,FG,False,2),
    ('├─ code/PROTOCOL.md      A2A JSON 消息协议文档',22,FG,False,2),
    ('├─ code/test/            验收测试 26 条全过',22,FG,False,2),
    ('├─ evidence/             5 张关键截图',22,FG,False,2),
    ('├─ selftest/run.log      自测输出存档',22,FG,False,2),
    ('└─ README.md             模型/许可证/自测/硬件 一页说明',22,FG,False,12),
    ('线上项目：已部署外网可访问，监听 PORT + 0.0.0.0，无 Key 全流程可跑。',24,ACC,False,0),
],22,title='② 项目结构 Project Structure（线上）'))
# ③ 前后端代码
segs.append(card([
    ('前端关键函数 · public/index.html',28,ACC,True,6),
    ('提交一句话 → POST /api/order → 渲染 ≥3 个豚豚回复',24,FG,False,2),
    ('点「选它」→ /api/order/choose → 逐条确认 /api/confirm',24,FG,False,2),
    ('→ 模拟送达 /api/deliver → 互评 /api/rate → 进度条到「已互评」',24,FG,False,16),
    ('后端路由 · code/server.mjs',28,ACC,True,6),
    ('/api/order：agent 拆任务卡 + 广播 + 规则筛选 + 征询主人',24,FG,False,2),
    ('/api/confirm：花钱/见面必经主人确认，不点完不扣币不推进',24,FG,False,16),
    ('请求链路：',28,ACC,True,6),
    ('浏览器 → fetch /api/* → server.mjs → agent.mjs（纯函数规则）',24,FG,False,2),
    ('前端不直连数据，一切经后端 API；状态存服务端 db.json。',25,ACC,False,0),
],25,title='③ 前后端代码 Frontend & Backend'))
# ④ Git + 外网链接
segs.append(card([
    ('GitHub 公开仓库（单项目定位链接）：',28,ACC,True,8),
    ('github.com/FadeA1/saig-2026-orders',26,FG,True,4),
    ('/tree/main/orders/11',26,FG,True,16),
    ('外网在线演示（已部署，可直接访问）：',28,ACC,True,8),
    ('tuntu-errand.app.workbuddy.host',26,FG,True,4),
    ('/?sharecode=5AJ7ENLJ3Y',24,SUB,False,12),
    ('打开即 #11 源码；最新 commit 与 git log 对应；含协议文档+26条测试。',24,SUB,False,0),
],22,title='④ Git 与 GitHub · 外网链接'))
# ⑥ 亮点
segs.append(card([
    ('完整 A2A 协商：≥3 个豚豚同时在线，按各自主人预设规则逐条筛选。',26,FG,False,8),
    ('主人确认闸门：花钱/见面/透露位置必须先问主人，不点完不推进。',26,FG,False,8),
    ('可照着接的 JSON 消息协议（PROTOCOL.md，参考开放 A2A 思想）。',26,FG,False,8),
    ('拒绝路径完整：改价/换人/终止/超时重试，账目流水可对账。',26,FG,False,8),
    ('无 Key 默认模板全流程可跑；在线模型仅润色，判定永远本地。',26,ACC,False,0),
],18,title='⑥ 突出亮点 Highlight',accent=LV['orange']))
# ⑦ AI声明
segs.append(card([
    ('对话模型（可选）：网关 qwen3.8-max，OpenAI 兼容接口',24,FG,False,4),
    ('默认：本地规则模板（无 Key 全流程可跑、不联网）',24,FG,False,4),
    ('用途：豚豚对话润色；拆卡/筛选/信用为纯函数规则（非模型）',24,FG,False,12),
    ('协议设计：参考开放 A2A 协议思想（agent card / envelope / task）',24,FG,False,12),
    ('技术来源：A2A 协议公开资料 + 自研协商状态机',24,FG,False,4),
    ('参考：README.md / PROTOCOL.md（模型/许可证/自测/协议）',24,FG,False,12),
    ('AI 辅助开发声明：本项目代码由 AI 辅助编写，人工审核与测试。',25,ACC,True,0),
],22,title='⑦ AI 使用与引用 AI Usage & References',accent=LV['red']))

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