"""Two synced cockpit renders. Isolate the pilot before the capture overlay."""
from pathlib import Path
import subprocess, sys, os
root=Path(sys.argv[1])
captions=root/'pose.ass'
labels="""[Script Info]
ScriptType: v4.00+
PlayResX: 800
PlayResY: 450
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Old,Noto Sans CJK JP,19,&H00DAE0E9,&H00FFFFFF,&H000C0806,&H90000000,-1,0,0,0,100,100,1,0,1,0,0,8,10,10,10,1
Style: New,Noto Sans CJK JP,19,&H00F7ECC0,&H00FFFFFF,&H000C0806,&H90000000,-1,0,0,0,100,100,1,0,1,0,0,8,10,10,10,1
Style: Caption,Noto Sans CJK JP,18,&H00FFFFFF,&H00FFFFFF,&H000C0806,&H90000000,0,0,0,0,100,100,1,0,1,0,0,2,10,10,16,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
"""
labels+=r"""Dialogue: 0,0:00:00.00,0:00:09.60,Old,,0,0,0,,{\pos(200,12)}v1.15    /    前回
Dialogue: 0,0:00:00.00,0:00:09.60,New,,0,0,0,,{\pos(600,12)}v1.16    /    今回
"""
travel=os.getenv('TAPE')=='inertia'
output='media/Meridian-v1160-'+('inertia' if travel else 'poses')+'.mp4'
braking=[(0,.55,'正面へ急加速'),(.55,1.7,'足を前に出し、足首の噴射で制動'),
 (1.7,3.1,'重心を支持脚に戻す'),(3.1,4.04,'横ステップとフワステ'),
 (4.04,4.82,'空中で反転　腰が先に回り、肩が続く'),
 (4.82,5.76,'着地の沈み込みから制動へ'),(5.76,7.66,'慣性ジャンプ'),
 (7.66,8.65,'落下速度に合わせて接地に備える'),(8.65,9.60,'膝を沈めて衝撃を吸収')]
for a,b,txt in braking if travel else [(0,1.20,'背面のシルエットと重心'),
 (1.20,1.90,'ステップから離陸'),(1.90,3.00,'前の膝を上げ、後ろの脚を伸ばす'),
 (3.00,3.73,'急加速で深く前傾'),(3.73,4.4,'一段目　腰を落として踏み込む'),
 (4.4,5.05,'二段目　片膝を引き上げて斬り上げる'),(5.05,6.26,'三段目　逆脚に着地して叩き下ろす'),
 (6.26,8.20,'三段目の長押しから溜め姿勢へ'),(8.20,9.60,'踏み込んで溜め斬り')]:
 labels+=f'Dialogue: 0,0:00:{a:05.2f},0:00:{b:05.2f},Caption,,0,0,0,,0.5×    /    {txt}\n'
captions.write_text(labels,encoding='utf-8')
crop="crop=400:352:'130+30*max(0,1-max(0,n-18)/10)':20,scale=in_range=full:out_range=tv,format=yuv420p"
filters=(f'[0:v]{crop}[a];[1:v]{crop}[b];'
 '[a][b]hstack,pad=800:450:0:48:0x071322,drawbox=x=399:y=48:w=2:h=352:color=0x071322:t=fill,'
 f"ass=filename='{captions}'[v];"
 '[2:a]asetrate=22050,aresample=44100,volume=-3dB,afade=t=in:d=0.18,afade=t=out:st=9.1:d=0.5[aud]')
# Begin the melee comparison just before the first attack input.
trim=[] if travel else ['-ss','3.0']
subprocess.run(['ffmpeg','-y','-loglevel','error','-filter_complex_threads','2','-framerate','15','-i',str(root/'base'/'%03d.jpg'),
 '-framerate','15','-i',str(root/'%03d.jpg'),'-i',str(root/'servo.wav'),'-filter_complex',filters,'-map','[v]','-map','[aud]',*trim,
 '-c:v','libx264','-crf','14','-threads','2','-preset','fast','-c:a','aac','-b:a','160k','-movflags','+faststart',output],check=True)
