"""Synthesize royalty-free music bed + SFX with ffmpeg (no downloads, no copyright issues).
Usage: python tools/sfx.py [music_seconds]"""
import subprocess, sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "sfx"
OUT.mkdir(parents=True, exist_ok=True)


def gen(name, expr, dur, af="anull"):
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-f", "lavfi",
                           "-i", f"aevalsrc='{expr}':s=48000:d={dur}", "-af", af, "-ac", "2", str(OUT / f"{name}.wav")])


def noise(name, dur, af):
    subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"anoisesrc=c=pink:d={dur}:a=0.6:r=48000",
                           "-af", af, "-ac", "2", str(OUT / f"{name}.wav")])


# --- music: Am - F - C - G pad + soft kick + hat, 110 bpm ---
secs = float(sys.argv[1]) if len(sys.argv) > 1 else 70
beat = 60 / 110
bar = beat * 4
c = f"mod(floor(t/{bar:.4f}),4)"
root = f"if(eq({c},0),220,if(eq({c},1),174.61,if(eq({c},2),261.63,196)))"
third = f"if(eq({c},0),1.1892,1.2599)"
pad = (f"0.11*(sin(2*PI*{root}*t)+0.8*sin(2*PI*{root}*{third}*t)+0.7*sin(2*PI*{root}*1.4983*t)"
       f"+0.5*sin(2*PI*{root}*0.5*t))*(0.75+0.25*sin(2*PI*t/{beat:.4f}))")
kick = f"0.55*sin(2*PI*(48+70*exp(-30*mod(t,{beat:.4f})))*mod(t,{beat:.4f}))*exp(-9*mod(t,{beat:.4f}))"
arp = f"0.05*sin(2*PI*{root}*2*if(lt(mod(t,{beat/2:.4f}),{beat/4:.4f}),1,1.4983)*t)*exp(-6*mod(t,{beat/2:.4f}))"
gen("music", f"{pad}+{kick}+{arp}", secs,
    "lowpass=f=5200,aecho=0.8:0.6:180|360:0.25|0.15,volume=0.9,afade=t=in:d=1.5")

gen("click", "0.9*sin(2*PI*2600*t)*exp(-90*t)+0.5*sin(2*PI*5200*t)*exp(-140*t)", 0.08)
gen("clunk", "0.9*sin(2*PI*85*t)*exp(-16*t)+0.5*sin(2*PI*170*t)*exp(-24*t)+0.25*sin(2*PI*640*t)*exp(-45*t)", 0.4)
gen("ding", "0.6*sin(2*PI*1318.5*t)*exp(-3.5*t)+0.35*sin(2*PI*1975.5*t)*exp(-4.5*t)+0.2*sin(2*PI*2637*t)*exp(-6*t)", 1.4,
    "aecho=0.8:0.5:90:0.3")
gen("pop", "0.8*sin(2*PI*(300+900*t*6)*t)*exp(-28*t)", 0.18)
noise("whoosh", 0.55, "bandpass=f=1400:w=1800,afade=t=in:d=0.3:curve=exp,afade=t=out:st=0.3:d=0.25,volume=1.6")
noise("slide", 0.6, "highpass=f=2500,lowpass=f=7000,tremolo=f=38:d=0.7,afade=t=in:d=0.08,afade=t=out:st=0.4:d=0.2,volume=0.9")
# pressure-cooker whistle: hissing steam + a pitched shriek with flutter, ~1.4 s
subprocess.check_call(["ffmpeg", "-y", "-v", "error",
    "-f", "lavfi", "-i", "anoisesrc=c=white:d=1.5:a=0.7:r=48000",
    "-f", "lavfi", "-i", "aevalsrc='0.22*sin(2*PI*(2350+60*sin(2*PI*23*t))*t)+0.1*sin(2*PI*4700*t)':s=48000:d=1.5",
    "-filter_complex", "[0]bandpass=f=3200:w=2600,volume=0.8[n];[n][1]amix=inputs=2:normalize=0,"
    "afade=t=in:d=0.12,afade=t=out:st=1.0:d=0.5,volume=1.4",
    "-ac", "2", str(OUT / "whistle.wav")])
# rolling boil: low bubbling noise with random-ish amplitude
noise("boil", 2.5, "lowpass=f=900,highpass=f=120,tremolo=f=9:d=0.8,afade=t=in:d=0.4,afade=t=out:st=1.8:d=0.7,volume=1.8")
# zipper: fast ratchety zip
noise("zip", 0.75, "highpass=f=1800,lowpass=f=9000,tremolo=f=55:d=0.9,afade=t=in:d=0.05,afade=t=out:st=0.5:d=0.25,volume=1.3")
# electric spark: short crackle
noise("zap", 0.35, "highpass=f=2500,tremolo=f=120:d=1,afade=t=out:st=0.08:d=0.27,volume=1.6")
print("sfx ->", OUT)
