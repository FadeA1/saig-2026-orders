# -*- coding: utf-8 -*-
"""#24 提交视频合成：把 frames/*.png 按 7 段流程拼成 5:00 的 1440x900 mp4（无语音，画面内字幕）。"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = os.path.join(HERE, 'frames')
FF = r'C:/Users/liush/.cache/saig/ffmpeg/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
OUT = os.path.join(HERE, 'saig-24-culture-event-demo.mp4')
LIST = os.path.join(HERE, '_concat.txt')

# 7 段：产品介绍 / 本地文件夹 / 前后端代码 / Git 与 GitHub / 完整演示 / 亮点 / AI 使用与引用
PLAN = [
    ('s1_a.png', 15.0), ('s1_b.png', 15.0),          # 0:30 产品介绍
    ('s2_a.png', 15.0), ('s2_b.png', 15.0),          # 0:30 本地文件夹
    ('s3_a.png', 15.0), ('s3_b.png', 15.0),          # 0:30 前后端代码
    ('s4_a.png', 15.0), ('s4_b.png', 15.0),          # 0:30 Git 与 GitHub
    ('s5_01.png', 12.5), ('s5_02.png', 12.5), ('s5_03.png', 12.5), ('s5_04.png', 12.5),
    ('s5_05.png', 12.5), ('s5_06.png', 12.5), ('s5_07.png', 12.5), ('s5_08.png', 12.5),
    ('s5_09.png', 12.5), ('s5_10.png', 12.5), ('s5_11.png', 12.5), ('s5_12.png', 12.5),  # 2:30 完整演示
    ('s6_a.png', 15.0),                              # 0:15 亮点
    ('s7_a.png', 15.0),                              # 0:15 AI 使用与引用
]

def main():
    lines = []
    t = 0.0
    for f, d in PLAN:
        p = os.path.join(FRAMES, f)
        if not os.path.exists(p):
            print('missing frame', p); sys.exit(1)
        lines.append("file '%s'" % p.replace('\\', '/'))
        lines.append('duration %.2f' % d)
        t += d
    # concat demuxer 需要最后一张重复一次
    lines.append("file '%s'" % os.path.join(FRAMES, PLAN[-1][0]).replace('\\', '/'))
    open(LIST, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
    print('total seconds', t)

    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error',
           '-f', 'concat', '-safe', '0', '-i', LIST,
           '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
           '-vf', 'fps=25,format=yuv420p',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-movflags', '+faststart',
           '-c:a', 'aac', '-b:a', '64k', '-shortest',
           '-t', str(int(t)), OUT]
    subprocess.check_call(cmd)
    print('out', OUT, round(os.path.getsize(OUT) / 1024 / 1024, 2), 'MB')

if __name__ == '__main__':
    main()