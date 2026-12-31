# Miniaturas da aba Vídeos (31/12): anim/mini/<nome>.jpg (boneco) e anim/mini/v-<nome>.jpg (vídeo do Igor). Rodar de novo quando entrar vídeo novo.
import glob, os, subprocess, io, sys
from PIL import Image
os.makedirs('anim/mini', exist_ok=True)
def quadro(f, frac):
    d = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
    return Image.open(io.BytesIO(subprocess.check_output(['ffmpeg','-loglevel','error','-ss',f'{d*frac:.2f}','-i',f,'-frames:v','1','-f','image2pipe','-c:v','png','-']))).convert('RGB')
for f in sorted(glob.glob('anim/*.mp4')):
    im = quadro(f, .4); w, h = im.size
    branco = lambda cx: sum(1 for p in im.crop(cx).getdata() if min(p) > 200)
    p = im.crop((0,0,w,h//2-2)) if branco((12,h//2+10,48,h//2+34)) > branco((w//2+10,10,w//2+48,34)) else im.crop((0,0,w//2-2,h)) # onde está a etiqueta "3/4"
    pw, ph = p.size; m = p.resize((pw//4, ph//4)); xs, ys = [], []
    for i, (r, g, bb) in enumerate(m.getdata()):
        if r > 150 and r > g*1.5 and bb < 110: xs.append(i % m.width * 4); ys.append(i // m.width * 4)
    if not xs: print('sem boneco', f); continue
    s = int(max(max(xs)-min(xs), max(ys)-min(ys), 150)*1.22); cx, cy = (max(xs)+min(xs))//2, (max(ys)+min(ys))//2 # fecha no boneco
    q = Image.new('RGB', (s, s), (22, 22, 24)); q.paste(p, (s//2-cx, s//2-cy))
    q.resize((144,144), Image.LANCZOS).save('anim/mini/'+os.path.basename(f)[:-4]+'.jpg', quality=72)
for f in sorted(glob.glob('videos/*.mp4')):
    if 'recado' in f: continue
    im = quadro(f, .35); w, h = im.size; s = min(w, h); t = max(0, int((h-s)*.4)); l = (w-s)//2
    im.crop((l,t,l+s,t+s)).resize((144,144), Image.LANCZOS).save('anim/mini/v-'+os.path.basename(f)[:-4]+'.jpg', quality=72)
