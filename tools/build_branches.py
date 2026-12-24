"""בונה את מפת הסניפים של האפליקציה מכל המקורות החוקיים והחינמיים:
1. קובצי הסניפים הרשמיים שכל רשת חייבת לפרסם (חוק שקיפות המחירים): הרשימה המלאה, עם יישוב וכתובת.
2. OpenStreetMap: המיקום המדויק של סופרמרקטים (© OpenStreetMap contributors, ODbL).
סניף רשמי מקבל את המיקום המדויק מהמפה אם נמצא שם סניף של אותה רשת באותו יישוב; אחרת את מרכז היישוב.
רשת שאין לה קובץ סניפים רשמי (למשל רמי לוי כרגע) נלקחת מהמפה בלבד.
הרצה: python3 tools/build_branches.py   ← כותב את src/branches.ts ומדפיס דוח כיסוי."""
import gzip, io, json, math, re, http.cookiejar, urllib.request, urllib.parse, xml.etree.ElementTree as ET
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / 'tools/cache'; CACHE.mkdir(exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0'}
CBS = {int(k): v for k, v in json.load(open(ROOT / 'tools/cbs_localities.json')).items()}
PLACES = json.loads(re.search(r'= (\[.*\]);', (ROOT / 'src/places.ts').read_text()).group(1))
log = lambda *a: print(*a, flush=True)

# ---------- יישובים ----------
def norm(s):
    s = re.sub(r'["\'״׳\-–(),.]', ' ', str(s)).replace('יי', 'י').replace('וו', 'ו')
    s = re.sub(r'^(קרית|קריית)', 'קרית', s.strip())
    return re.sub(r'\s+', ' ', s).strip()

COORD = {}
for n, la, ln in PLACES: COORD.setdefault(norm(n), (n, la, ln))
ALIAS = {norm(k): norm(v) for k, v in {
    'יקנעם': 'יוקנעם עילית', 'יקנעם עילית': 'יוקנעם עילית', 'יוקנעם': 'יוקנעם עילית', 'חצור': 'חצור הגלילית', 'מעלות': 'מעלות-תרשיחא', 'אגמים': 'נתניה', 'לטרון': 'נוה שלום', 'צמח': 'מעגן', 'עמק חפר': 'כפר ויתקין', 'שוקן': 'תל אביב-יפו',
    'אשדות יעקב': 'אשדות יעקב (מאוחד)', 'ציפורית': 'ציפורי', 'גוש עציון': 'אלון שבות',
    'קרית ספר': 'מודיעין עילית', 'ק.ספר': 'מודיעין עילית', 'ברכפלד': 'מודיעין עילית', 'עימנואל': 'עמנואל', 'הר יונה': 'נוף הגליל',
    'רשל"צ': 'ראשון לציון', 'ראשלצ': 'ראשון לציון', 'פרדס חנה': 'פרדס חנה-כרכור', 'מודעין': 'מודיעין-מכבים-רעות', 'מבשרת': 'מבשרת ציון',
    'כ"ס': 'כפר סבא', 'מוצקין': 'קריית מוצקין', 'עקרון': 'קריית עקרון', 'בילו': 'קריית עקרון', 'חוצות המפרץ': 'חיפה', 'קריון': 'קריית ביאליק',
    'תל אביב': 'תל אביב-יפו', 'תל אביב יפו': 'תל אביב-יפו', 'ת"א': 'תל אביב-יפו', 'פ"ת': 'פתח תקווה', 'פתח תקוה': 'פתח תקווה',
    'ראשל"צ': 'ראשון לציון', 'ב"ב': 'בני ברק', 'י-ם': 'ירושלים', 'ב"ש': 'באר שבע', 'נצרת עילית': 'נוף הגליל', 'נצרת עלית': 'נוף הגליל',
    'מודיעין': 'מודיעין-מכבים-רעות', 'מודיעין מכבים רעות': 'מודיעין-מכבים-רעות', 'קרית אונו': 'קריית אונו', 'יהוד': 'יהוד-מונוסון',
    'הוד השרון': 'הוד השרון', 'כפר סבא': 'כפר סבא', 'רעננה': 'רעננה', 'נהריה': 'נהריה', 'תל-אביב': 'תל אביב-יפו'}.items()}

def locate(city):
    if city is None: return None
    c = str(city).strip()
    if c.isdigit(): c = CBS.get(int(c), '')
    k = norm(c); k = ALIAS.get(k, k)
    if not k: return None
    if k in COORD: return COORD[k]
    for pk, v in COORD.items():
        if (pk.startswith(k + ' ') or k.startswith(pk + ' ')) and min(len(k), len(pk)) >= 3: return v
    return None

# כשהרשת רושמת 0 במקום יישוב: מחפשים שם יישוב בתוך שם הסניף, ואם אין שם, בכתובת. השם הארוך ביותר מנצח.
NAMES = sorted([(k, v) for k, v in COORD.items() if len(k) >= 3] + [(a, COORD[b]) for a, b in ALIAS.items() if b in COORD], key=lambda kv: -len(kv[0]))
# שכונות (פסגת זאב, בית הכרם...): המיקום של השכונה, ושם היישוב הקרוב
def _hoods():
    f = CACHE / 'osm_hoods.json'
    if not f.exists(): return []
    out = []
    for x in json.loads(f.read_text())['elements']:
        t = x.get('tags', {}); n = norm(t.get('name:he') or t.get('name') or '')
        la = x.get('lat') or x.get('center', {}).get('lat'); ln = x.get('lon') or x.get('center', {}).get('lon')
        if len(n) >= 4 and la and n not in COORD:
            city = min(PLACES, key=lambda p: (p[1] - la) ** 2 + (p[2] - ln) ** 2)[0]
            out.append((n, (city, la, ln)))
    return sorted(out, key=lambda kv: -len(kv[0]))
HOODS = _hoods()
def locate_text(*texts):
    for table in (NAMES, HOODS):
        for t in texts:
            t = ' ' + norm(re.sub(r'[/*#]', ' ', t or '')) + ' '
            if len(t) < 5 or 'unknown' in t: continue
            for k, v in table:
                if ' ' + k + ' ' in t: return v
    return None

def km(a, b, c, d):
    r = math.pi / 180; x = math.sin((c - a) * r / 2) ** 2 + math.cos(a * r) * math.cos(c * r) * math.sin((d - b) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))

# ---------- שמות הרשתות ----------
# כל רשת באפליקציה ← תבנית שמזהה אותה בשם הרשת/תת-הרשת/הסניף (בקבצים) או במותג/שם (במפה)
CHAINS = [
    ('נטו חיסכון', r'נטו'), ('המכולת שלנו', r'המכולת'),
    ('יש חסד', r'יש חסד|yesh hesed'), ('יש', r'^יש$|^yesh$|^יש '), ('שופרסל אקספרס', r'שופרסל אקספרס|shufersal express|^אקספרס'),
    ('שופרסל שלי', r'שופרסל שלי|shufersal sheli|^שלי '), ('שופרסל דיל', r'שופרסל דיל|shufersal deal|^דיל|^שופרסל$|^shufersal$|שופרסל (אונליין|online)'),
    ('סופר קופיקס', r'קופיקס|cofix'), ('רמי לוי', r'רמי לוי|rami lev'), ('אושר עד', r'אושר עד|osher ad'), ('יוחננוף', r'יוחננוף|yohananof|yochananof'),
    ('ויקטורי', r'ויקטורי|victory'), ('קרפור', r'קרפור|carrefour|מגה|mega|יינות ביתן|yeinot bitan|yaynot bitan'), ('חצי חינם', r'חצי חינם|hazi hinam|chatzi chinam'),
    ('מחסני השוק', r'מחסני השוק|mahsanei'), ('זול ובגדול', r'זול ובגדול'), ('שוק העיר', r'שוק העיר'), ('סופר ספיר', r'סופר ספיר|super sapir'),
    ('נטו חיסכון', r'נטו'), ('טיב טעם', r'טיב טעם|tiv ta'), ('פרשמרקט', r'פרשמרקט|fresh ?market'), ('סטופ מרקט', r'סטופ מרקט|stop market'),
    ('קשת טעמים', r'קשת טעמים|keshet'), ('סיטי מרקט', r'סיטי מרקט|city market'), ('ח. כהן', r'ח\.? ?כהן'), ('AM:PM', r'am:?pm|איי אם פי אם'),
    ('יילו', r'^יילו|^yellow'), ('סופר יודה', r'סופר יודה|super yuda'), ('וולט מרקט', r'וולט|wolt'), ('נתיב החסד', r'נתיב החסד|ברכל'),
    ('שפע ברכת השם', r'שפע ברכת'), ('משנת יוסף', r'משנת יוסף'), ('מעיין 2000', r'מעיין 2000|מעיין אלפיים'), ('קינג סטור', r'קינג סטור|king store'),
    ('סאלח דבאח', r'סאלח דבאח|salah dabah'), ('פוליצר', r'פוליצר|politzer'),
    # רשתות שאינן מפרסמות שקיפות (נמצאות רק במפה הפתוחה)
    ('שוק מהדרין', r'שוק מהדרין'), ('סופר דוש', r'סופר דוש'), ('מחסני מזון', r'מחסני מזון'), ('היפר דודו', r'היפר דודו|hyper dudu'),
    ('טיפ טופ', r'טיפ טופ|tip top'), ('המכולת שלנו', r'המכולת'), ('אלונית', r'אלונית|alonit'), ('בר כל', r'^בר ?כל'),
    ('שערי רווחה', r'שערי רווחה'), ('שירה מרקט', r'שירה מרקט'), ('סופר ברקת', r'ברקת'), ('מחסני להב', r'מחסני להב|סופר להב'),
    ('סופר חביב', r'סופר חביב'), ('היפר כהן', r'היפר כהן'), ('שוק הכפר', r'שוק הכפר'), ('מרכז המזון', r'מרכז המזון|מרכזה|merkaza'),
    ('מעדני מניה', r'מניה'), ('גוד מרקט', r'גוד מרקט|good market'), ('סבן אקספרס', r'7 ?express|סבן אקספרס|seven express'),
    ('נון סטופ', r'נון סטופ|non stop'), ('מנטה', r'^מנטה|^menta'), ('סו גוד', r'so ?good|סו ?גוד'), ('טן', r'^ten$|^טן '),
    ('ניצת הדובדבן', r'ניצת הדובדבן|nizat'), ('טבע קסטל', r'טבע קסטל|teva castel'), ('קו-אופ', r'קואופ|co-?op'),
    ('סופר סופר', r'^סופר סופר'), ('שפע אסרף', r'שפע אסרף'), ('כל בו זול', r'כל בו זול'), ('דיל בשפע', r'דיל בשפע'),
]
# האפליקציה בנויה על שקיפות מחירים: רשת שלא מפרסמת מחירים לא נכנסת (וגם לא חנויות נוחות בתחנות דלק)
EXCLUDE = {'יילו', 'אלונית', 'מנטה', 'סו גוד', 'טן', 'סבן אקספרס', 'נון סטופ', 'גוד מרקט',
           'ניצת הדובדבן', 'מחסני להב', 'שערי רווחה', 'היפר כהן', 'בר כל', 'קו-אופ', 'מעדני מניה', 'טבע קסטל', 'סופר סופר',
           'מחסני מזון', 'היפר דודו', 'שירה מרקט', 'שוק מהדרין', 'טיפ טופ', 'סופר חביב', 'שוק הכפר', 'מרכז המזון',
           'שפע אסרף', 'כל בו זול', 'דיל בשפע', 'משנת יוסף'}
def chain_of(*names):
    for n in names:
        t = (n or '').strip().lower()
        if not t: continue
        for app, pat in CHAINS:
            if re.search(pat, t): return app
    return None

# ---------- הורדות ----------
def get(url, opener=None, data=None, timeout=45):
    req = urllib.request.Request(url, data=data, headers=UA)
    return (opener.open if opener else urllib.request.urlopen)(req, timeout=timeout).read()

def decode(b):
    if b[:2] == b'\x1f\x8b': b = gzip.decompress(b)
    elif b[:2] == b'PK':
        import zipfile; z = zipfile.ZipFile(io.BytesIO(b)); b = z.read(z.namelist()[0])
    if b[:2] in (b'\xff\xfe', b'\xfe\xff'): return b.decode('utf-16')
    try: return b.decode('utf-8-sig')
    except UnicodeDecodeError: return b.decode('cp1255', 'replace')

def parse_stores(raw, fallback_chain):
    """(רשת באפליקציה, שם סניף, עיר, כתובת) מכל פורמט; תת-הרשת נלקחת מהאב הקרוב"""
    text = re.sub(r'<\?xml[^>]*\?>', '', decode(raw)).strip()
    root = ET.fromstring(text)
    out = []
    def walk(el, sub):
        kids = {c.tag.lower(): (c.text or '').strip() for c in el}
        if 'subchainname' in kids: sub = kids['subchainname']
        if el.tag.lower() in ('store', 'branch') and 'city' in kids:
            name = kids.get('storename', '')
            # לא חנות שאפשר להיכנס אליה: מחסני משלוחים, אונליין, משרדים
            if fallback_chain != 'וולט מרקט' and re.search(r'וולט|מחסן (אונליין|וולט|עתלית)|און ?-? ?ליין|אונליין|דיור מוגן|חברה ראשית|משרד|מרלו"ג|ספירות מלאי|פיקאפ|^\d*\s*אינטרנט$|קליק וסע|משלוחים|^יוחננוף ישן$|פארם', name):
                for c in el: walk(c, sub)
                return
            ch = chain_of(sub, name) if fallback_chain.startswith('שופרסל') else (chain_of(name, sub) or fallback_chain)
            sid = kids.get('storeid', '')
            out.append((ch or fallback_chain, name, kids['city'], kids.get('address', ''), str(int(sid)) if sid.isdigit() else ''))
        for c in el: walk(c, sub)
    walk(root, '')
    return out

def src_shufersal():
    html = get('https://prices.shufersal.co.il/FileObject/UpdateCategory?catID=5&storeId=0').decode()
    url = re.search(r'https://pricesprodpublic[^"]+', html).group(0).replace('&amp;', '&')
    return parse_stores(get(url), 'שופרסל דיל')

def src_cerberus(user, chain):
    def run():
        cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
        B = 'https://url.publishedprices.co.il'
        tok = lambda h: re.search(r'name="csrftoken" content="([^"]+)"', h).group(1)
        t = tok(get(B + '/login', op).decode())
        get(B + '/login/user', op, urllib.parse.urlencode({'username': user, 'password': '', 'csrftoken': t, 'r': ''}).encode())
        t = tok(get(B + '/file', op).decode())
        d = json.loads(get(B + '/file/json/dir', op, urllib.parse.urlencode({'csrftoken': t, 'cd': '/', 'iDisplayLength': 50, 'sSearch': 'Stores'}).encode()))
        names = sorted(x['name'] for x in d.get('aaData', []) if x['name'].startswith('Stores'))
        if not names: raise RuntimeError('הרשת לא מפרסמת כרגע קובץ סניפים')
        return parse_stores(get(B + '/file/d/' + names[-1], op), chain)
    return run

def src_carrefour():
    html = get('https://prices.carrefour.co.il/').decode('utf-8', 'ignore')
    path = re.search(r"const path = '(\d+)'", html).group(1)
    name = re.search(r'"(Stores7290055700007[^"]+)"', html).group(1)
    return parse_stores(get(f'https://prices.carrefour.co.il/{path}/{name}'), 'קרפור')

def src_hazi():
    html = get('https://shop.hazi-hinam.co.il/Prices?p=1&s=&f=&t=3&d=').decode('utf-8', 'ignore')
    url = re.search(r'https://hazihinamprod01[^"]+StoresFull[^"]+', html).group(0)
    return parse_stores(get(url), 'חצי חינם')

def src_bina(sub, chain):
    def run():
        B = f'https://{sub}.binaprojects.com'
        lst = json.loads(get(B + '/MainIO_Hok.aspx', data=b'WStore=&WDate=&WFileType=1'))
        name = sorted(x['FileNm'] for x in lst if x['FileNm'].lower().startswith('stores'))[-1]
        path = json.loads(get(B + '/Download.aspx?FileNm=' + name))[0]['SPath']
        return parse_stores(get(path), chain)
    return run

def src_wolt():
    for k in range(4):
        d = (date.today() - timedelta(days=k)).isoformat()
        try: html = get(f'https://wm-gateway.wolt.com/isr-prices/public/v1/{d}.html').decode()
        except Exception: continue
        m = re.search(r'href="(download/[^"]*Stores[^"]*)"', html)
        if m: return parse_stores(get('https://wm-gateway.wolt.com/isr-prices/public/v1/' + m.group(1)), 'וולט מרקט')
    raise RuntimeError('לא נמצא קובץ סניפים')

def src_laib(chain_id, chain):
    """ויקטורי / מחסני השוק / ח. כהן: קובץ הסניפים הרשמי מממשק הנתונים של laibcatalog"""
    def run():
        files = json.loads(get(f'https://laibcatalog.co.il/webapi/api/getfiles?edi={chain_id}', timeout=90))
        st = sorted((f for f in files if f.get('fileType') == 'stores'), key=lambda f: f['fileDate'])
        if not st: raise RuntimeError('אין קובץ סניפים כרגע')
        return parse_stores(get(f"https://laibcatalog.co.il/webapi/{chain_id}/{st[-1]['fileName']}", timeout=90), chain)
    return run

def src_osherad_site():
    """אושר עד לא מפרסמת קובץ סניפים, אבל באתר שלה יש את כל הסניפים: כל סניף הוא כותרת ושורת כתובת, ואחריהם קישור Waze"""
    import html as H
    s = get('https://osherad.co.il/stores/').decode('utf-8', 'ignore')
    t = H.unescape(re.sub(r'<[^>]+>', '\n', re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)))
    L = [l.strip() for l in t.split('\n') if l.strip()]
    out, prev = [], 0
    for k, l in enumerate(L):
        if l != 'Waze': continue
        blk, prev = L[prev:k], k + 1
        title = next((x for x in blk if 'שעות' not in x and len(x) < 30), '')
        line = next((x for x in blk if ',' in x and not x.startswith(('ימים', 'יום'))), '')
        if not line or 'יפתח' in line: continue
        parts = [x.strip() for x in line.split(',', 1)]
        # "עיר - שכונה, רחוב" או "רחוב, עיר"
        city, addr = (parts[0], parts[1]) if not re.search(r'\d', parts[0]) else (parts[1], parts[0])
        city = city.split(' - ')[0].strip()
        out.append(('אושר עד', 'אושר עד ' + title, city, addr))
    return out

def src_ramilevi_site():
    """רמי לוי לא מפרסמת קובץ סניפים, אבל האתר שלה מפרסם את כל הסניפים עם עיר, רחוב ומספר"""
    d = json.loads(get('https://www.rami-levy.co.il/api/stores'))['stores']['data']
    return [('רמי לוי', 'רמי לוי ' + (x.get('name') or ''), x.get('city') or '0',
             ' '.join(str(v) for v in [x.get('street'), x.get('home_number')] if v)) for x in d if not x.get('deleted_at') and x.get('show_site', 1) and not x.get('__soft_deleted')]

def src_neto_site():
    """נטו חיסכון: דף הסניפים באתר הרשמי. כל סניף הוא כותרת ושורת כתובת "רחוב, עיר"; "בקרוב" לא נכנס עד שייפתח"""
    import html as H
    s = get('https://nettochisachon.com/%D7%A1%D7%A0%D7%99%D7%A4%D7%99%D7%9D/').decode('utf-8', 'ignore')
    t = H.unescape(re.sub(r'<[^>]+>', '\n', re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)))
    L = [l.strip() for l in t.split('\n') if l.strip()]
    a = L.index('הסניפים שלנו'); b = L.index('ראשי', a)
    out = []
    for k in range(a, b):
        l = L[k]
        if ',' in l and not l.startswith(('ימים', 'יום', 'טלפון')) and k > 0:
            street, city = [x.strip(' .') for x in l.rsplit(',', 1)]
            out.append(('נטו חיסכון', 'נטו חיסכון ' + L[k - 1], city, street))
    return out

def src_netiv():
    """נתיב החסד (כולל ברכל): אתר השקיפות של הרשת, קובץ הסניפים העדכני"""
    import datetime
    for d in range(4):
        day = (datetime.date.today() - datetime.timedelta(days=d)).isoformat()
        h = get(f'https://app.netiv-hesed.com/?Date={day}').decode('utf-8', 'ignore')
        f = re.findall(r'href="(/Prices/Download\?fileName=Stores[^"]+)"', h)
        if f: return parse_stores(get('https://app.netiv-hesed.com' + f[0]), 'נתיב החסד')
    return []

SOURCES = [
    ('נתיב החסד', src_netiv), ('סופר ברקת', src_bina('superbareket', 'סופר ברקת')), ('קיטי מרקט (משנת יוסף)', src_bina('ktshivuk', 'קיטי מרקט')),
    ('סיטי מרקט קריית גת', src_bina('citymarketkiryatgat', 'סיטי מרקט')), ('סיטי מרקט קריית אונו', src_bina('citymarketkiryatono', 'סיטי מרקט')), ('סיטי מרקט גבעתיים', src_bina('citymarketgivatayim', 'סיטי מרקט')),
    ('רמי לוי (מהאתר שלה)', src_ramilevi_site),
    ('אושר עד (מהאתר שלה)', src_osherad_site),
    ('ויקטורי', src_laib('7290696200003', 'ויקטורי')), ('מחסני השוק', src_laib('7290661400001', 'מחסני השוק')), ('ח. כהן', src_laib('7290455000004', 'ח. כהן')),
    ('שופרסל (כל תתי-הרשתות)', src_shufersal), ('קרפור', src_carrefour), ('חצי חינם', src_hazi), ('וולט מרקט', src_wolt),
    ('יוחננוף', src_cerberus('yohananof', 'יוחננוף')), ('טיב טעם', src_cerberus('TivTaam', 'טיב טעם')),
    ('AM:PM', src_cerberus('doralon', 'AM:PM')), ('קשת טעמים', src_cerberus('Keshet', 'קשת טעמים')),
    ('סאלח דבאח', src_cerberus('SalachD', 'סאלח דבאח')), ('פוליצר', src_cerberus('politzer', 'פוליצר')),
    ('פרשמרקט', src_cerberus('freshmarket', 'פרשמרקט')), ('סופר קופיקס', src_cerberus('SuperCofixApp', 'סופר קופיקס')),
    ('סטופ מרקט', src_cerberus('Stop_Market', 'סטופ מרקט')),
    ('קינג סטור', src_bina('kingstore', 'קינג סטור')), ('מעיין 2000', src_bina('maayan2000', 'מעיין 2000')),
    ('זול ובגדול', src_bina('zolvebegadol', 'זול ובגדול')), ('שוק העיר', src_bina('shuk-hayir', 'שוק העיר')),
    ('סופר ספיר', src_bina('supersapir', 'סופר ספיר')), ('שפע ברכת השם', src_bina('shefabirkathashem', 'שפע ברכת השם')),
]

# ---------- המפה הפתוחה ----------
def osm_shops():
    f = CACHE / 'osm_shops.json'
    if not f.exists():
        q = '[out:json][timeout:180];(nwr["shop"~"^(supermarket|convenience|wholesale)$"](29.4,34.2,33.4,35.95););out center tags;'
        f.write_bytes(get('https://overpass-api.de/api/interpreter', data=urllib.parse.urlencode({'data': q}).encode(), timeout=200))
    out = []
    for x in json.loads(f.read_text())['elements']:
        t = x.get('tags', {}); la = x.get('lat') or x.get('center', {}).get('lat'); ln = x.get('lon') or x.get('center', {}).get('lon')
        ch = chain_of(t.get('brand:he'), t.get('brand'), t.get('name:he'), t.get('name'), t.get('name:en'))
        if ch and la: out.append((ch, t.get('name:he') or t.get('name') or ch, la, ln, ' '.join(filter(None, [t.get('addr:street'), t.get('addr:housenumber')])), t.get('addr:city')))
    return out

# כתובת ← נקודה מדויקת, דרך חיפוש הכתובות החינמי של OpenStreetMap (עד בקשה אחת בשנייה, לפי כללי השימוש שלהם).
# התוצאות נשמרות, כך שכל כתובת נבדקת פעם אחת בלבד. מקבלים תוצאה רק אם היא עד 8 ק"מ מהיישוב, כדי לא לטעות ביישוב אחר.
GEO_F = CACHE / 'geocode.json'
GEO = json.loads(GEO_F.read_text()) if GEO_F.exists() else {}
def geocode(addr, city, la0, ln0):
    import time
    a = re.sub(r'\b(unknown|0)\b', '', addr or '').strip(' ,')
    if len(a) < 3 or not re.search(r'[א-ת]{2}', a): return None
    key = f'{a} | {city}'
    if key not in GEO:
        q = urllib.parse.urlencode({'q': f'{a}, {city}, ישראל', 'format': 'json', 'limit': 1, 'countrycodes': 'il', 'accept-language': 'he'})
        try:
            time.sleep(1.1)
            r = json.loads(urllib.request.urlopen(urllib.request.Request('https://nominatim.openstreetmap.org/search?' + q, headers={'User-Agent': 'salsala-dev/0.1 (branch map build)'}), timeout=30).read())
            GEO[key] = [float(r[0]['lat']), float(r[0]['lon'])] if r else None
        except Exception:
            return None
        if len(GEO) % 25 == 0: GEO_F.write_text(json.dumps(GEO, ensure_ascii=False))
    hit = GEO.get(key)
    if hit and km(la0, ln0, hit[0], hit[1]) < 8: return hit[0], hit[1]
    return None

MISSED = []
def find_shop(chain, name, addr):
    import time
    q = re.sub(r'[*#()]|\bת\.$|\bבשכונה\b|unknown|\d{2,3}(?=\s|$)', ' ', f'{name} {addr}').replace(chain, ' ')
    q = re.sub(r'\s+', ' ', q).strip()
    key = f'SHOP | {chain} | {q}'
    if key not in GEO:
        try:
            time.sleep(1.1)
            r = json.loads(urllib.request.urlopen(urllib.request.Request('https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(
                {'q': f'{chain} {q}', 'format': 'json', 'limit': 3, 'countrycodes': 'il', 'accept-language': 'he'}),
                headers={'User-Agent': 'salsala-dev/0.1 (branch map build)'}), timeout=30).read())
            hit = next((x for x in r if x.get('class') == 'shop'), None)
            GEO[key] = [float(hit['lat']), float(hit['lon'])] if hit else None
        except Exception: return None
    h = GEO.get(key)
    if not h: return None
    return (min(PLACES, key=lambda p: km(h[0], h[1], p[1], p[2]))[0], h[0], h[1])

def main():
    osm = osm_shops(); log(f'מפה פתוחה: {len(osm)} סניפים של רשתות מוכרות')
    rows, report, official_chains = [], [], set()
    for label, fn in SOURCES:
        try: stores = fn()
        except Exception as e:
            report.append(f'✗ {label}: {str(e)[:70]}'); log(report[-1]); continue
        ok = miss = exact = 0
        for ch, name, city, addr, *more in stores:
            sid = more[0] if more else ''
            p = locate(city) or locate_text(name, addr) or find_shop(ch, name, addr)
            if not p: miss += 1; MISSED.append(f'{label} | {name} | {city} | {addr}'); continue
            pname, la, ln = p
            # מיקום מדויק מהמפה: סניף של אותה רשת, עד 6 ק"מ ממרכז היישוב, הקרוב ביותר שעוד לא נלקח
            cands = [o for o in osm if o[0] == ch and km(la, ln, o[2], o[3]) < 6]
            if cands:
                o = min(cands, key=lambda o: km(la, ln, o[2], o[3])); osm.remove(o); la, ln = o[2], o[3]; exact += 1
            if not cands: la, ln = geocode(addr, pname, la, ln) or (la, ln)
            rows.append([ch, name, pname, round(la, 5), round(ln, 5), addr, sid]); official_chains.add(ch); ok += 1
        report.append(f'✓ {label}: {ok} סניפים ({exact} במיקום מדויק מהמפה)' + (f', {miss} בלי יישוב מזוהה' if miss else '')); log(report[-1])
    # רשתות שאין להן קובץ רשמי: מהמפה בלבד (סניפים אמיתיים, מיקום מדויק)
    extra = {}
    for ch, name, la, ln, addr, city in osm:
        # רשת עם קובץ רשמי: מוסיפים רק סניף מהמפה שאין לידו (עד 1.5 ק"מ) סניף רשמי של אותה רשת, כלומר סניף שהקובץ לא הצליח למקם
        if ch in official_chains and any(r[0] == ch and km(la, ln, r[3], r[4]) < 1.5 for r in rows): continue
        rows.append([ch, name, city or '', round(la, 5), round(ln, 5), addr, '']); extra[ch] = extra.get(ch, 0) + 1
    for ch, n in sorted(extra.items(), key=lambda x: -x[1]): report.append(f'＋ {ch}: {n} סניפים מהמפה הפתוחה'); log(report[-1])
    # שם יישוב חסר בסניפי המפה: היישוב הקרוב
    for r in rows:
        if not r[2]: r[2] = min(PLACES, key=lambda p: km(r[3], r[4], p[1], p[2]))[0]
    GEO_F.write_text(json.dumps(GEO, ensure_ascii=False))
    (ROOT / 'tools/missed.txt').write_text('\n'.join(MISSED))
    rows = [r for r in rows if r[0] not in EXCLUDE]   # בלי חנויות נוחות בתחנות דלק
    # שם היישוב שמוצג: היישוב הקרוב בפועל לנקודה (למשל "יש חסד" שרשום תחת מועצה אזורית)
    for r in rows: r[2] = min(PLACES, key=lambda p: km(r[3], r[4], p[1], p[2]))[0]
    (ROOT / 'src/branches.ts').write_text(
        '// סניפים אמיתיים: קובצי הסניפים הרשמיים של הרשתות + מיקומים מדויקים מ-OpenStreetMap (© OpenStreetMap contributors, ODbL).\n'
        '// נוצר ע"י tools/build_branches.py, לא לערוך ידנית. [רשת, שם הסניף, יישוב, קו רוחב, קו אורך, כתובת, מספר הסניף בקובצי המחירים]\n'
        'export const REAL_BRANCHES: [string, string, string, number, number, string, string][] = '
        + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n')
    log(f'\nסה"כ {len(rows)} סניפים של {len({r[0] for r in rows})} רשתות')
    (ROOT / 'tools/branches_report.txt').write_text('\n'.join(report) + f'\nסה"כ {len(rows)}\n')

if __name__ == '__main__':
    main()
