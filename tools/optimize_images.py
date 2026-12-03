"""Compress uploaded images to WebP and file them in one folder per project.

Runs in GitHub Actions after an upload from Pages CMS:
- PNG/JPG/TIFF/BMP/HEIC-free formats are resized to at most 2560px on the long side and saved as WebP (quality 84).
- Each image a project uses is moved to projects/<project-slug>/ and content/projects.json is updated.
- A 720px thumbnail of each cover is saved as <cover>-thumb.webp for the home page gallery.
- The About portrait in content/site.json is compressed too.
Files nobody uses are left alone.
"""
import json, os, re, sys, unicodedata
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECTS = os.path.join(ROOT, 'content', 'projects.json')
SITE = os.path.join(ROOT, 'content', 'site.json')
MAX = 2560
CONVERT = {'.png', '.jpg', '.jpeg', '.tif', '.tiff', '.bmp'}


def slugify(s):
    s = unicodedata.normalize('NFD', str(s))
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower().replace("'", '')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-') or 'project'


def disk(p):
    return os.path.join(ROOT, p.lstrip('/'))


def to_webp(src, dst, size=MAX, quality=84):
    im = Image.open(disk(src))
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(disk(dst), 'WEBP', quality=quality, method=6)


def place(f, folder, refs):
    """Return the new path for image f inside folder (converting if needed), or None if unchanged."""
    if not f or not f.startswith('/projects/') or not os.path.exists(disk(f)):
        return None
    stem, ext = os.path.splitext(os.path.basename(f))
    ext = ext.lower()
    if ext not in CONVERT and os.path.dirname(f) == folder:
        return None
    os.makedirs(disk(folder), exist_ok=True)
    dst = f'{folder}/{stem}.webp' if ext in CONVERT else f'{folder}/{stem}{ext}'
    if ext in CONVERT:
        to_webp(f, dst)
    else:
        import shutil
        shutil.copy2(disk(f), disk(dst))
    refs[f] -= 1
    if refs[f] == 0 and disk(f) != disk(dst):
        os.remove(disk(f))
    print(f'{f} -> {dst}')
    return dst


def main():
    projects = json.load(open(PROJECTS, encoding='utf-8'))
    site = json.load(open(SITE, encoding='utf-8')) if os.path.exists(SITE) else {}
    refs = {}
    for p in projects:
        for x in p.get('images') or []:
            f = x.get('image') if isinstance(x, dict) else x
            if f:
                refs[f] = refs.get(f, 0) + 1
    if site.get('portrait'):
        refs[site['portrait']] = refs.get(site['portrait'], 0) + 1

    changed, seen = False, {}
    for p in projects:
        if not p.get('title'):
            continue
        slug = slugify(p['title'])
        seen[slug] = seen.get(slug, 0) + 1
        if seen[slug] > 1:
            slug = f'{slug}-{seen[slug]}'
        out = []
        for x in p.get('images') or []:
            f = x.get('image') if isinstance(x, dict) else x
            dst = place(f, f'/projects/{slug}', refs)
            if dst:
                changed = True
                x = {**x, 'image': dst} if isinstance(x, dict) else dst
            out.append(x)
        if 'images' in p:
            p['images'] = out

        # Thumbnail of the cover for the home page gallery
        first = next((x.get('image') if isinstance(x, dict) else x for x in p.get('images') or [] if x), None)
        if not first or not os.path.exists(disk(first)):
            if p.pop('thumb', None):
                changed = True
            continue
        thumb = f'{os.path.splitext(first)[0]}-thumb.webp'
        if p.get('thumb') != thumb or not os.path.exists(disk(thumb)):
            to_webp(first, thumb, 720, 78)
            p['thumb'] = thumb
            changed = True
            print(f'thumb {thumb}')

    site_changed = False
    if site.get('portrait'):
        dst = place(site['portrait'], '/projects/about', refs)
        if dst:
            site['portrait'] = dst
            site_changed = True

    for path, data, dirty in ((PROJECTS, projects, changed), (SITE, site, site_changed)):
        if dirty:
            with open(path, 'w', encoding='utf-8') as fh:
                json.dump(data, fh, ensure_ascii=False, indent=2)
                fh.write('\n')
    print('changed' if changed or site_changed else 'nothing to do')


if __name__ == '__main__':
    sys.exit(main())
