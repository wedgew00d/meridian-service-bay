"""Two synced cockpit renders. Isolate the pilot before the capture overlay."""
from pathlib import Path
import subprocess, sys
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
labels+=r"""Dialogue: 0,0:00:00.00,0:00:09.60,Old,,0,0,0,,{\pos(200,12)}従来の姿勢
Dialogue: 0,0:00:00.00,0:00:09.60,New,,0,0,0,,{\pos(600,12)}新しい姿勢
"""
for a,b,txt in [(0,1.25,'同一の操作を左右で再生'),(1.25,2.05,'横ステップで腰と肩を逆にひねる'),
 (2.05,3.20,'フワステで片膝を引き上げる'),(3.20,4.50,'空中の切り返しで脚が遅れて流れる'),
 (4.50,5.25,'接地から膝を沈め、姿勢を戻す'),(5.25,6.40,'再加速するときに足先が残る'),
 (6.40,7.02,'胸から先に上昇する'),(7.02,8.90,'空中で急加速し、逆側の腕を開く'),
 (8.90,9.60,'足を接地させたまま衝撃を吸収')]:
 labels+=f'Dialogue: 0,0:00:{a:05.2f},0:00:{b:05.2f},Caption,,0,0,0,,0.5×    /    {txt}\n'
captions.write_text(labels,encoding='utf-8')
crop='crop=350:308:90:42,scale=400:352:flags=lanczos:in_range=full:out_range=tv,format=yuv420p'
filters=(f'[0:v]{crop}[a];[1:v]{crop}[b];'
 '[a][b]hstack,pad=800:450:0:48:0x071322,drawbox=x=399:y=48:w=2:h=352:color=0x071322:t=fill,'
 f"ass=filename='{captions}'[v];"
 '[2:a]asetrate=22050,aresample=44100,volume=-3dB,afade=t=in:d=0.18,afade=t=out:st=9.1:d=0.5[aud]')
subprocess.run(['ffmpeg','-y','-loglevel','error','-filter_complex_threads','2','-framerate','15','-i',str(root/'base'/'%03d.jpg'),
 '-framerate','15','-i',str(root/'%03d.jpg'),'-i',str(root/'servo.wav'),'-filter_complex',filters,'-map','[v]','-map','[aud]',
 '-c:v','libx264','-crf','14','-threads','2','-preset','fast','-c:a','aac','-b:a','160k','-movflags','+faststart','media/Meridian-v1140-poses.mp4'],check=True)
