# -*- coding: utf-8 -*-
"""最终提交视频：7 段拼成 1440x900 mp4（无语音，画面字幕）。
第 5 段 = 线上实录剪辑（frames_r，含步骤卡 steps/）。"""
import os, subprocess, sys, glob

HERE = os.path.dirname(os.path.abspath(__file__))
FRAMES = os.path.join(HERE, 'frames')
FRAMES_J = os.path.join(HERE, 'frames_j')
FR = os.path.join(HERE, 'frames_r2')
STEPS = os.path.join(HERE, 'steps')
FF = r'C:/Users/liush/.cache/saig/ffmpeg/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
OUT = os.path.join(HERE, 'SAIG2026-24-文化活动策划和报名助手-演示.mp4')
LIST = os.path.join(HERE, '_concat_final.txt')

FPS = 25.0
STEP_TIME = 1.6          # 每段实录前的小标题卡秒数

def p(p): return os.path.abspath(p).replace('\\', '/')

def main():
    plan = []   # (path, duration, tag)
    plan += [(p(os.path.join(FRAMES_J, f.replace('.png','.jpg'))), 14.0, 's1') for f in ('s1_a.png', 's1_b.png')]
    plan += [(p(os.path.join(FRAMES_J, f.replace('.png','.jpg'))), 14.0, 's2') for f in ('s2_a.png', 's2_b.png')]
    plan += [(p(os.path.join(FRAMES_J, f.replace('.png','.jpg'))), 14.0, 's3') for f in ('s3_a.png', 's3_b.png')]
    plan += [(p(os.path.join(FRAMES_J, f.replace('.png','.jpg'))), 14.0, 's4') for f in ('s4_a.png', 's4_b.png')]
    plan += [(p(os.path.join(FRAMES_J, 's5_intro.jpg')), 6.0, 's5-intro')]
    for k in range(1, 9):
        plan.append((p(os.path.join(STEPS, 'r%02d.jpg' % k)), STEP_TIME, 'step%d' % k))
        for f in sorted(glob.glob(os.path.join(FR, 'r%02d_*.jpg' % k))):
            plan.append((p(f), 1.0 / FPS, 'rec%d' % k))
    plan += [(p(os.path.join(FRAMES_J, 's6_a.jpg')), 15.0, 's6')]
    plan += [(p(os.path.join(FRAMES_J, 's7_a.jpg')), 15.0, 's7')]

    lines = []
    t = 0.0
    marks = []
    for f, d, tag in plan:
        if not os.path.exists(f):
            print('missing', f); sys.exit(1)
        lines.append("file '%s'" % f)
        lines.append('duration %.4f' % d)
        t += d
        if tag in ('s1', 's2', 's3', 's4', 's5-intro', 's6', 's7'):
            marks.append((round(t, 2), tag))
    lines.append("file '%s'" % plan[-1][0])
    open(LIST, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
    print('entries', len(plan), 'total %.2f s' % t)
    print('marks', marks)

    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error',
           '-f', 'concat', '-safe', '0', '-i', LIST,
           '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
           '-vf', 'fps=25,format=yuv420p', '-r', '25',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-movflags', '+faststart',
           '-c:a', 'aac', '-b:a', '64k', '-shortest',
           '-t', '%.2f' % t, OUT]
    subprocess.check_call(cmd)
    print('out', OUT, round(os.path.getsize(OUT) / 1024 / 1024, 2), 'MB', 'dur', round(t, 1), 's')

if __name__ == '__main__':
    main()