"""Pratinjau cepat karakter SVG: render beberapa ekspresi jadi satu lembar PNG (untuk iterasi desain).
Pakai:  python tools/preview_char.py <id> <folder-keluaran>  -> <folder>/<id>_preview.png"""
import importlib, os, subprocess, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ID, OUTD = sys.argv[1], sys.argv[2]
ds = importlib.import_module(f'{ID}_svg')
ROOT = os.path.join(HERE, '..')
svg_dir, png_dir = os.path.join(OUTD, ID, 'svg'), os.path.join(OUTD, ID, 'png')
os.makedirs(svg_dir, exist_ok=True)
names = ['open', 'happy', 'angry', 'sad', 'laugh', 'bleh', 'heart', 'kiss']
for k in names: open(os.path.join(svg_dir, f'{k}.svg'), 'w', encoding='utf-8').write(ds.build(k))
electron = os.path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')
env = {k: v for k, v in os.environ.items() if k != 'ELECTRON_RUN_AS_NODE'}
subprocess.run([electron, os.path.join(HERE, 'svg_render.js'), '--', svg_dir, png_dir, '2'], check=True, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)
big = Image.open(os.path.join(png_dir, 'open.png')).convert('RGBA')
bg = Image.new('RGBA', big.size, (236, 240, 246, 255)); bg.alpha_composite(big); bg.convert('RGB').resize((720, 613), Image.LANCZOS).save(os.path.join(OUTD, f'{ID}_big.png'))
cells = [Image.open(os.path.join(png_dir, f'{k}.png')).convert('RGBA').resize((270, 230), Image.LANCZOS) for k in names]
sh = Image.new('RGBA', (270 * 4, 230 * 2), (222, 234, 248, 255))
for i, c in enumerate(cells): sh.alpha_composite(c, ((i % 4) * 270, (i // 4) * 230))
sh.convert('RGB').save(os.path.join(OUTD, f'{ID}_preview.png'))
print('ok')
