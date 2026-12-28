"""Puts pictures side by side: contact_sheet.py sheet.jpg columns width picture..."""
import sys
from PIL import Image, ImageDraw
out, cols, wide, *files = sys.argv[1:]
cols, wide = int(cols), int(wide)
high = wide * 9 // 16
sheet = Image.new("RGB", (cols * wide, -(-len(files) // cols) * high))
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((wide, high), Image.LANCZOS)
    ImageDraw.Draw(im).text((6, 4), f.split("/")[-1].rsplit(".")[0], fill=(255, 255, 0))
    sheet.paste(im, (i % cols * wide, i // cols * high))
sheet.save(out, quality=88)
