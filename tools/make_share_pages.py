# 장소별 공유 미리보기 페이지(s/spot-*.html, s/star-*.html)를 본체에서 다시 만든다.
# 카톡·문자 미리보기 프로그램은 자바스크립트를 실행하지 않아서, 장소 이름이 들어간 제목을
# 보여 주려면 장소마다 제목이 적힌 작은 페이지가 따로 있어야 한다.
# Vercel에서는 vercel.json이 https://coolspot-begins.vercel.app/?spot=yongyeon 같은 주소를
# 이 페이지로 연결하고, 사람이 열면 페이지가 바로 본체의 그 장소 카드로 넘겨 준다.
# '카드 열기' 글자는 넘어가는 동안 보이지 않게 숨기고, 4초가 지나도 못 넘어갔을 때만 나타난다.
# 장소 이름·한 줄 글귀·별사탕 가게 정보를 고친 뒤에는 이 파일을 다시 실행한다:
#   python -X utf8 tools/make_share_pages.py
import html, json, re, pathlib, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = '쿨스팟비긴즈.html'
SITE = 'https://coolspot-begins.vercel.app/'
OG_IMG = SITE + 'img/og.png?v=4'

src = (ROOT / MAIN).read_text(encoding='utf-8')

spots = re.findall(r"\{name:'([^']+)', credit:'[^']*', img:'img/([a-z]+)\.\w+'.*?phrase:'([^']*)'", src)
nd = json.loads(re.search(r'<script id="notesData" type="application/json">(.*?)</script>', src, re.S).group(1))
star_slug = dict(re.findall(r"'([^']+)': '([a-z]+)'", re.search(r'const STAR_SLUG = \{(.*?)\};', src).group(1)))
stars = [(p['name'], star_slug[p['name']], p['type'] + ' · ' + p['area']) for p in nd['places'] if p['name'] in star_slug]
assert len(spots) == 5 and len(stars) == 5, (spots, stars)

PAGE = '''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>{title}</title>
<link rel="icon" href="../favicon.ico" sizes="any">
<meta property="og:type" content="website">
<meta property="og:site_name" content="쿨스팟 비긴즈">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="픽셀 밤하늘에 노란 테두리 글씨로 쓴 쿨스팟 비긴즈">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{img}">
<style>body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#050506;color:#f2ede3;font:16px sans-serif}}a{{color:#ffd23f}}p{{opacity:0;animation:late 0s 4s forwards}}@keyframes late{{to{{opacity:1}}}}</style>
</head>
<body>
<p><a id="go" href="{go}">{name} 카드 열기</a></p>
<script>location.replace(document.getElementById('go').href);</script>
</body>
</html>
'''

out = ROOT / 's'
out.mkdir(exist_ok=True)
main_enc = urllib.parse.quote(MAIN)
made = []
for kind, items in (('spot', [(n, slug, ph.rstrip(' ,')) for n, slug, ph in spots]), ('star', stars)):
    for name, slug, desc in items:
        e = lambda t: html.escape(t, quote=True)
        page = PAGE.format(title=e('쿨스팟 비긴즈 : ' + name), desc=e(desc), name=e(name),
                           url=e(f'{SITE}?{kind}={slug}'), img=e(OG_IMG), go=e(f'../{main_enc}?{kind}={slug}'))
        (out / f'{kind}-{slug}.html').write_text(page, encoding='utf-8', newline='\n')
        made.append(f'{kind}-{slug}.html  {name}  |  {desc}')
print('\n'.join(made))
