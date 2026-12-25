"""מחירים ומבצעים אמיתיים מקבצי שקיפות המחירים (חוק המזון), לכל רשת שבאפליקציה.
לכל רשת לוקחים כמה סניפים לדוגמה: קובץ המחירים המלא (PriceFull) + עדכוני המחירים שאחריו (Price),
וקובץ המבצעים המלא (PromoFull). מכל זה נשמרים רק המוצרים של "סל הבסיס" שלמטה.
הרצה: python3 tools/build_prices.py   ← כותב את src/prices.ts. רץ אוטומטית כל שעה (tools/update_prices.sh)."""
import json, re, statistics, sys, time, urllib.parse, http.cookiejar, urllib.request, xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_branches import get, decode, chain_of, ROOT, log  # noqa: E402

PER_CHAIN = 3  # כמה סניפים לדוגמה מכל רשת
FN = re.compile(r'(PriceFull|PromoFull|Price|Promo)(\d{13})-(\d+)-(\d+)-(\d{8})-?(\d{4,6})?', re.I)

# ---------- סל הבסיס: שם באפליקציה, מילים שמזהות אותו ברשימה של המשתמש, ומילים בשם המוצר בקובץ ----------
# (שם, התאמה לשם שהמשתמש כתב, חייב להופיע בשם המוצר, אסור שיופיע)
BASKET = [
    ('חלב 3%', r'^חלב', r'^חלב.*3%.*(1 ?ל|ליטר)|חלב טרי.*3%', r'שוקו|סויה|שקד|שיבולת|מרוכז|אבקה|עיזים|לקטוז|1\.5|2 ליטר|עמיד|UHT|ניטל|שקית'),
    ('קוטג׳', r'קוטג', r'קוטג.*5%.*250|קוטג.*250.*5%', r'עדין|דל|מעדן|זיתים|שמנת'),
    ('גבינה לבנה', r'גבינה לבנה', r'גבינה לבנה.*5%.*(250|500)|לבנה 5%', r'עיזים|כבשים|זיתים|שמנת'),
    ('גבינה צהובה', r'גבינה צהובה|צהובה', r'גבינה צהובה|עמק.*פרוס|גלבוע', r'מגורדת|טבעונ|צמחי'),
    ('שמנת מתוקה', r'שמנת מתוקה', r'שמנת מתוקה.*(250|32%)', r'צמחי|ריץ'),
    ('שמנת חמוצה', r'שמנת(?! מתוקה)', r'שמנת.*15%.*200|שמנת חמוצה', r'מתוקה|בצל'),
    ('חמאה', r'חמאה', r'^חמאה.*(100|200)|חמאה תנובה', r'בוטנים|שוקולד|מרגרינה|ממרח|קקאו'),
    ('יוגורט', r'יוגורט', r'יוגורט.*(3%|ביו|טבעי)', r'שתיה|פירות|תות|מיקס|דנונה פרי'),
    ('לבנה', r'^לבנה|^לאבנה', r'^(לבנה|לאבנה)( \d+%| תנובה| גד| טרה)?( \d+ ?(גר|גרם|ג))?$|^(לבנה|לאבנה) \d+%', r'זעתר|כדורי|שמן|סחוג|לימון|עיזים|כבשים|שום|חריף|פלפל|ז.ע'),
    ('ביצים', r'ביצ', r'ביצים.*(12|L)', r'אטריות|חופש|אורגני|אומגה|פסטה|18|30|XL|ענק|בינוני|קטן|\bM\b|\bS\b|שוקולד|הפתעה'),
    ('שוקו', r'שוקו(?!לד)', r'^שוקו(?!לד)', r'עוגה|ממרח|חטיף|כדור'),
    ('לחם', r'^לחם(?! מחיטה)', r'לחם אחיד|לחם פרוס אחיד', r'חצי|מלא|קל'),
    ('לחם מחיטה מלאה', r'לחם מחיטה|לחם מלא|חיטה מלאה', r'לחם.*(חיטה מלאה|מלא)', r'חצי|קל|פירורי'),
    ('פיתות', r'פית', r'^פיתות|^פיתה', r'צ.פס|חטיף|לחם|כוסמין|חלבון|מלאה|מיני|קמח מלא|ללא גלוטן|פרו'),
    ('חלה', r'^חלה|^חלות', r'(^|\s)חלה(\s|$)|^חלות', r'אחלה|שטוחלה|מיני|קמח|חומוס|מטבוחה|סלט'),
    ('אורז', r'אורז', r'^אורז.*(1 ?ק|1000)', r'פריכ|עוגיות|מלא|פרסי מבושל|קמח|מוכן'),
    ('פסטה', r'פסטה|ספגטי|פנה', r'(ספגטי|פסטה|פנה).*500', r'רוטב|מנה|מוכנה|ללא גלוטן'),
    ('פתיתים', r'פתיתים', r'^פתיתים.*500', r'מנה|אורז'),
    ('קמח', r'קמח', r'^קמח (לבן|חיטה|תופח).*1', r'כוסמין|מלא|תירס|אורז|מצה'),
    ('סוכר', r'סוכר', r'^סוכר (לבן|.*1 ?ק)', r'חום|דמררה|סוכריות|ללא|קנים|ענבים'),
    ('מלח', r'^מלח', r'^מלח (שולחן|דק|לבן|מעודן|יוד)|^מלח \d|^מלח$', r'ים|ורוד|אבן|גס|מדיח|כביסה|לימון|אמבט'),
    ('שמן', r'^שמן(?! זית)', r'^שמן (קנולה|חמניות|סויה).*1', r'תרסיס'),
    ('שמן זית', r'שמן זית', r'שמן זית.*כתית.*750|שמן זית.*750.*כתית|שמן זית.*קלאסי.*750', r'תרסיס|כוסיות|מזוכך|למאור|ממרח'),
    ('רסק עגבניות', r'רסק', r'רסק עגבניות', r''),
    ('טונה', r'טונה', r'טונה.*(בשמן|במים).*(160|4)', r'סלט|ממרח'),
    ('תירס', r'^תירס', r'תירס.*(שימור|גמדי|גרעיני)|^תירס ', r'פופקורן|קמח|שטוח|קורנפלקס|חטיף'),
    ('טחינה', r'טחינה', r'^טחינה (גולמית|מלאה|100)|^טחינה.*500', r'מוכנה|חלבה|סלט|חומוס|ממרח'),
    ('קטשופ', r'קטשופ', r'קטשופ', r''),
    ('מיונז', r'מיונז', r'מיונז', r'לייט|ללא ביצים|טבעוני'),
    ('דבש', r'דבש', r'^דבש', r'עוגה|קופון|סוכריות|דבש תמרים'),
    ('קפה', r'קפה', r'קפה.*(נמס|עלית|טורקי|נס)', r'קפסולות|קרם|מכונה|כוס|חטיף|ממתק'),
    ('תה', r'^תה', r'^תה (ויסוצקי|ירוק|שחור|קלאסי|ארל|ליפטון|צמחים)|^תה .*(שקיקים|\d+ ?שק)', r'קר|אייס|פיוז|ממתק|בקבוק|ליטר|מ"ל'),
    ('קורנפלקס', r'קורנפלקס', r'קורנפלקס', r'חטיף|עוגיות'),
    ('במבה', r'במבה', r'^(חטיף )?במבה.*80 ?(ג|גר|גרם)|^במבה 80', r'נוגט|מתוקה|יום הולדת|מארז|במילוי|\*|פרו|PRO|חלבון|תינוק|ענק'),
    ('ביסלי', r'ביסלי', r'^ביסלי', r''),
    ('שוקולד', r'שוקולד', r'^שוקולד (פרה )?חלב( 100| פרה|$)|^שוקולד פרה חלב$|^שוקולד חלב.*100 ?ג', r'ממרח|עוגה|חטיף|שתי|משקה|ציפוי|פקאן|קרם|מילוי|מארז|\*|עם|פצפוצ|קורנפלקס|ביסקוו|אוראו|\+'),
    ('עוגיות', r'עוגיות', r'^עוגיות', r'ממרח|קמח|תבנית'),
    ('שקדי מרק', r'שקדי מרק', r'שקדי מרק', r''),
    ('קוקה קולה', r'קולה', r'קוקה.?קולה.*(1\.5|1,5)', r'זירו|דיאט|6\*|\*6|שישי'),
    ('מים מינרלים', r'^מים', r'מים מינרל.*(1\.5|6)', r'מוגז|טעם|סודה'),
    ('סודה', r'סודה', r'סודה.*1\.5', r'לשתייה|אפייה|לשתיה'),
    ('מיץ תפוזים', r'מיץ תפוזים|מיץ', r'מיץ תפוזים|תפוזים.*(1 ל|1\.5|2 ל)', r'אבקה|רכז|ממתק'),
    ('בירה', r'בירה', r'בירה.*(330|500)', r'שורש|ללא אלכוהול|מארז'),
    ('יין', r'^יין', r'^יין (אדום|לבן)', r'בישול|תירוש|מיץ'),
    ('חזה עוף', r'חזה עוף|חזה', r'חזה עוף', r'קפוא|פסטרמה|נקניק|מעושן|מוכן|שניצל|טחון|חצוי|פרוס|נתחי|קוביות|מתובל'),
    ('שניצל', r'שניצל', r'^שניצל (עוף|טרי|מוכן לטיגון|הודו)|^שניצל$|שניצל עוף', r'צמחוני|צמחי|מן הצומח|טבעול|תירס|אצבעות|קפוא|תבלין|פירורי'),
    ('עוף שלם', r'עוף שלם|^עוף$', r'עוף שלם', r'צלוי|מעושן|קפוא|ממולא'),
    ('כרעיים', r'כרעיים|שוקיים', r'כרעיים|שוקיים', r'מוכן|צלוי'),
    ('בשר טחון', r'טחון', r'בשר.*טחון|טחון.*בקר', r'צמחי|קפוא|עוף'),
    ('נקניקיות', r'נקניקי', r'נקניקיות (עוף|הודו|בקר|וינר)', r'צמחוני|צמחי|טבעול|מן הצומח|קוקטייל'),
    ('סלמון', r'סלמון', r'סלמון', r'מעושן|ממרח|קפוא|שימור'),
    ('עגבניות', r'עגבני', r'^עגבני(ה|ות)$|^עגבני(ה|ות) (במשקל|ארוז|תמר)?$|^עגבניה(?!.*שרי)', r'שרי|רוטב|רסק|מיובשות|קוקטייל|ממרח|מרוסקות|קלופות|סלט|מנה|שימור|פסטה'),
    ('מלפפונים', r'מלפפ', r'^מלפפון', r'חמוצים|כבוש|במלח|בחומץ|סלט|בייבי'),
    ('בצל', r'^בצל', r'^בצל (יבש|לבן|במשקל)?$|^בצל$', r'ירוק|סגול|מטוגן|אבקה|קרם|מרק'),
    ('תפוחי אדמה', r'תפו"א|תפוחי אדמה|תפוח אדמה', r'^תפוח(י)? אדמה|^תפו"א', r'צ.פס|מחית|פירה|קפוא|בטטה|מרק|חטיף'),
    ('גזר', r'^גזר', r'^גזר', r'מיץ|גמדי|מגורד|מרק|סלט'),
    ('פלפל', r'^פלפל', r'^פלפל (אדום|ירוק|צהוב)', r'חריף|גרוס|שחור|ממולא|קלוי|שימור|אבקה|מתוק'),
    ('חסה', r'חסה', r'^חסה', r'סלט|מוכן'),
    ('לימון', r'לימון', r'^לימון', r'מיץ|לימונדה|תבלין|טעם|וופל'),
    ('בננות', r'בננ', r'^בננה|^בננות', r'צ.פס|מיובשת|חטיף|טעם|יוגורט'),
    ('תפוחים', r'תפוח(?! אדמה)|תפוחים', r'^תפוח(ים)? (עץ|גרנד|פינק|גאלה|סמית|זהוב|חרמון|יונתן)', r'מיץ|מיובש|רסק|חטיף|טעם'),
    ('תפוזים', r'^תפוז', r'^תפוז', r'מיץ|טעם|סיני'),
    ('אבוקדו', r'אבוקדו', r'^אבוקדו', r'ממרח|סלט|שמן'),
    ('נייר טואלט', r'נייר טואלט|טואלט', r'נייר טואלט.*32|32.*נייר טואלט', r'לח|מגבונ'),
    ('מגבות נייר', r'מגבות נייר|נייר מגבת', r'מגבות נייר|מגבת נייר', r''),
    ('אבקת כביסה', r'כביסה', r'(אבקת|ג.ל) כביסה|אבקה לכביסה', r'מרכך|מסיר|צבע|וניש|כתמים|שטיחים|לבן מבריק|ידנית'),
    ('מרכך כביסה', r'מרכך', r'מרכך כביסה', r''),
    ('נוזל כלים', r'כלים', r'(נוזל|סבון).*כלים', r'מדיח|טבליות'),
    ('אקונומיקה', r'אקונומיקה', r'^אקונומיקה', r'קצף|ג.ל|ספריי|תרסיס|מגבונ'),
    ('שקיות אשפה', r'שקיות|אשפה', r'שקיות אשפה|שקית אשפה', r''),
    ('משחת שיניים', r'משחת שיניים', r'משחת שיניים', r'ילדים'),
    ('שמפו', r'שמפו', r'^שמפו', r'ילדים|כלבים'),
    ('סבון', r'^סבון', r'סבון (נוזלי|ידיים|רחצה)', r'כלים|כביסה'),
    ('חיתולים', r'חיתול', r'חיתולי', r'מגבונ|בד'),
    ('מגבונים', r'מגבונ', r'מגבונים', r'ניקוי|רצפה|אסלה|איפור|פנים|חיטוי|טואלט'),
]
BASKET_RX = [(n, re.compile(a), re.compile(i), re.compile(x) if x else None) for n, a, i, x in BASKET]

def basket_of(item_name):
    t = (item_name or '').replace('\u05f3', "'").strip()
    for n, _, inc, exc in BASKET_RX:
        if inc.search(t) and not (exc and exc.search(t)): return n
    return None

# ---------- רשימות הקבצים של כל מערכת ----------
def files_shufersal():
    out = []
    raw = get(re.search(r'https://pricesprodpublic[^"]+', get('https://prices.shufersal.co.il/FileObject/UpdateCategory?catID=5&storeId=0').decode()).group(0).replace('&amp;', '&'))
    root = ET.fromstring(re.sub(r'<\?xml[^>]*\?>', '', decode(raw)).strip())
    sub = {}
    def walk(el, sc):
        k = {c.tag.lower(): (c.text or '').strip() for c in el}
        if 'subchainname' in k: sc = k['subchainname']
        if 'storeid' in k and k['storeid'].isdigit() and not re.search(r'אונליין|online|משרד|מחסן', k.get('storename', '')):
            sub[int(k['storeid'])] = chain_of(sc, k.get('storename', '')) or 'שופרסל דיל'
        for c in el: walk(c, sc)
    walk(root, '')
    by = {}
    for sid, ch in sub.items(): by.setdefault(ch, []).append(sid)
    for ch, ids in by.items():
        for sid in ids[:PER_CHAIN + 2]:
            for kind, url in shufersal_links(sid):
                out.append((ch, str(sid), kind, url))
    return out

def shufersal_links(sid):
    """קישורים חתומים (תקפים לזמן קצר) לקובץ המחירים והמבצעים המלא של סניף שופרסל אחד"""
    out = []
    for cat, kind in ((2, 'pricefull'), (4, 'promofull')):
        h = get(f'https://prices.shufersal.co.il/FileObject/UpdateCategory?catID={cat}&storeId={sid}').decode('utf-8', 'ignore')
        u = re.findall(r'https://pricesprodpublic[^"]+', h)
        if u: out.append((kind, u[0].replace('&amp;', '&')))
    return out

def _cerberus(user):
    cj = http.cookiejar.CookieJar(); op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    B = 'https://url.publishedprices.co.il'
    tok = lambda h: re.search(r'name="csrftoken" content="([^"]+)"', h).group(1)
    t = tok(get(B + '/login', op).decode())
    get(B + '/login/user', op, urllib.parse.urlencode({'username': user, 'password': '', 'csrftoken': t, 'r': ''}).encode())
    t = tok(get(B + '/file', op).decode())
    names = []
    for q in ('PriceFull', 'PromoFull', 'Price'):
        d = json.loads(get(B + '/file/json/dir', op, urllib.parse.urlencode({'csrftoken': t, 'cd': '/', 'iDisplayLength': 100000, 'sSearch': q}).encode(), timeout=90))
        names += [x['name'] for x in d.get('aaData', [])]
    return [(n, (lambda n=n: get(B + '/file/d/' + n, op, timeout=120))) for n in set(names)]

def files_cerberus(user, chain):
    return lambda: [(chain, None, n, f) for n, f in _cerberus(user)]

def files_bina(sub, chain):
    def run():
        B = f'https://{sub}.binaprojects.com'
        out = []
        for t in (4, 5, 2):
            for x in json.loads(get(B + '/MainIO_Hok.aspx', data=f'WStore=&WDate=&WFileType={t}'.encode())):
                nm, store = x['FileNm'], (x.get('Store') or '').strip()
                ch = 'נטו חיסכון' if re.search(r'נטו', store) else chain
                out.append((ch, None, nm, (lambda nm=nm: get(json.loads(get(B + '/Download.aspx?FileNm=' + nm))[0]['SPath'], timeout=120))))
        return out
    return run

def _retry(fn, tries=4, wait=20):
    """אתרים איטיים לפעמים (laibcatalog): מנסים שוב כמה פעמים לפני שמוותרים"""
    for i in range(tries):
        try: return fn()
        except Exception:
            if i == tries - 1: raise
            time.sleep(wait * (i + 1))

def files_laib(cid, chain):
    def run():
        fl = json.loads(_retry(lambda: get(f'https://laibcatalog.co.il/webapi/api/getfiles?edi={cid}', timeout=240)))
        return [(chain, None, f['fileName'], (lambda f=f: _retry(lambda: get(f"https://laibcatalog.co.il/webapi/{cid}/{f['fileName']}", timeout=180), tries=3, wait=10))) for f in fl if f.get('fileType') in ('pricefull', 'promofull', 'price')]
    return run

def files_carrefour():
    h = get('https://prices.carrefour.co.il/').decode('utf-8', 'ignore')
    path = re.search(r"const path = '(\d+)'", h).group(1)
    ns = set(re.findall(r'"((?:PriceFull|PromoFull|Price)7290055700007[^"]+\.gz)"', h))
    return [('קרפור', None, n, (lambda n=n: get(f'https://prices.carrefour.co.il/{path}/{n}', timeout=120))) for n in ns]

def files_hazi():
    us = set()
    for t in (1, 2, 3, 4, 5):
        for p in range(1, 40):  # כל העמודים, עד שעמוד לא מביא קבצים חדשים
            try: h = get(f'https://shop.hazi-hinam.co.il/Prices?p={p}&s=&f=&t={t}&d=').decode('utf-8', 'ignore')
            except Exception: break
            new = set(re.findall(r'https://hazihinamprod01[^"]+', h)) - us
            if not new: break
            us |= new
    return [('חצי חינם', None, u.rsplit('/', 1)[-1].split('?')[0], (lambda u=u: get(u.replace('&amp;', '&'), timeout=120))) for u in us]

def files_netiv():
    out = []
    for k in range(2):
        day = (date.today() - timedelta(days=k)).isoformat()
        h = get(f'https://app.netiv-hesed.com/?Date={day}').decode('utf-8', 'ignore')
        out += [('נתיב החסד', None, n, (lambda n=n: get('https://app.netiv-hesed.com/Prices/Download?fileName=' + n, timeout=120))) for n in re.findall(r'fileName=((?:PriceFull|PromoFull|Price)[^"&]+)', h)]
    return out

def files_wolt():
    out = []
    for k in range(2):
        d = (date.today() - timedelta(days=k)).isoformat()
        try: h = get(f'https://wm-gateway.wolt.com/isr-prices/public/v1/{d}.html').decode()
        except Exception: continue
        out += [('וולט מרקט', None, p.rsplit('/', 1)[-1], (lambda p=p: get('https://wm-gateway.wolt.com/isr-prices/public/v1/' + p, timeout=120))) for p in re.findall(r'href="(download/[^"]*(?:PriceFull|PromoFull|Price)[^"]*)"', h)]
    return out

SOURCES = [
    ('שופרסל', files_shufersal), ('רמי לוי', files_cerberus('RamiLevi', 'רמי לוי')), ('אושר עד', files_cerberus('osherad', 'אושר עד')),
    ('יוחננוף', files_cerberus('yohananof', 'יוחננוף')), ('טיב טעם', files_cerberus('TivTaam', 'טיב טעם')), ('AM:PM', files_cerberus('doralon', 'AM:PM')),
    ('קשת טעמים', files_cerberus('Keshet', 'קשת טעמים')), ('סאלח דבאח', files_cerberus('SalachD', 'סאלח דבאח')), ('פוליצר', files_cerberus('politzer', 'פוליצר')),
    ('פרשמרקט', files_cerberus('freshmarket', 'פרשמרקט')),
    ('ויקטורי', files_laib('7290696200003', 'ויקטורי')), ('מחסני השוק', files_laib('7290661400001', 'מחסני השוק')), ('ח. כהן', files_laib('7290455000004', 'ח. כהן')),
    ('קרפור', files_carrefour), ('חצי חינם', files_hazi), ('נתיב החסד', files_netiv), ('וולט מרקט', files_wolt),
    ('סופר ברקת', files_bina('superbareket', 'סופר ברקת')), ('קיטי מרקט', files_bina('ktshivuk', 'קיטי מרקט')),
    ('סיטי מרקט', files_bina('citymarketkiryatgat', 'סיטי מרקט')), ('סיטי מרקט 2', files_bina('citymarketkiryatono', 'סיטי מרקט')), ('סיטי מרקט 3', files_bina('citymarketgivatayim', 'סיטי מרקט')),
    ('קינג סטור', files_bina('kingstore', 'קינג סטור')), ('מעיין 2000', files_bina('maayan2000', 'מעיין 2000')), ('זול ובגדול', files_bina('zolvebegadol', 'זול ובגדול')),
    ('שוק העיר', files_bina('shuk-hayir', 'שוק העיר')), ('סופר ספיר + נטו חיסכון', files_bina('supersapir', 'סופר ספיר')), ('שפע ברכת השם', files_bina('shefabirkathashem', 'שפע ברכת השם')),
]

# ---------- קריאת הקבצים ----------
def xml_root(raw):
    t = re.sub(r'<\?xml[^>]*\?>', '', decode(raw)).strip()
    return ET.fromstring(t)

def kids(el): return {c.tag.lower(): (c.text or '').strip() for c in el}

def num(s):
    try: return float((s or '').replace(',', ''))
    except ValueError: return None

# ---------- יצרן (חברה) לכל ברקוד ----------
# הקבצים של הרשתות כוללים ManufacturerName. אוספים אותו מכל קובץ שמפוענח: {ברקוד: {שם יצרן: כמה פעמים}}
import threading
MAKERS, _mk_lock = {}, threading.Lock()
_MK_JUNK = re.compile(r'^(לא ידוע|לא ידועה|כללי|כללית|ללא|אין|unknown|none|null|n/?a|general|-+|\.+|0+|\d+|יצרן|ספק|שונות|שונים|כל היצרנים|יבוא|יבואן|מקומי)$', re.I)

ALIASES = [(r'היינץ|heinz', 'היינץ'), (r'coca|קוקה', 'קוקה קולה'), (r'nestl|נסטלה', 'נסטלה'), (r'unilever|יוניליוור|יונילבר', 'יוניליוור'),
           (r'procter|פרוקטר|p ?& ?g', 'פרוקטר אנד גמבל'), (r'colgate|קולגייט', 'קולגייט'), (r'danone|דנונה', 'דנונה'), (r'pepsi|פפסי', 'פפסיקו'),
           (r'^ferrero|^פררו', 'פררו'), (r'^mondelez|^מונדלז', 'מונדלז'), (r'^kellogg|^קלוגס', 'קלוגס'), (r'^barilla|^ברילה', 'ברילה')]

def clean_maker(m):
    m = re.sub(r'[\u200e\u200f\u202a-\u202e]', '', m or '').replace('\n', ' ')
    m = re.sub(r'\s+', ' ', m).strip(' "\'.,-*')
    m = re.sub(r'\s*(בע"?מ|בע״מ|בעמ|ltd\.?|limited|inc\.?|ש\.?ת\.?פ|\(\d+\)|שותפות מוגבלת|אגש"ח)\s*$', '', m, flags=re.I).strip(' "\'.,-')
    m = m.replace('&', ' אנד ').replace('  ', ' ')
    # "אסם תעשיות מזון", "שטראוס גרופ", "יפאורה תבורי": אותה חברה. מורידים סיומות כלליות
    for _ in range(3):
        m2 = re.sub(r'\s+(אגש"ח|תעשיות מזון|תעשיות|תעשייה|גרופ|group|ישראל|israel|שיווק|ושיווק|והפצה|הפצה|יבוא|מזון|בריאות|תוצרת חקלאית|בע)$', '', m.strip(), flags=re.I).strip(' "\'.,-')
        if m2 == m or len(m2) < 2: break
        m = m2
    m = re.sub(r'\s+', ' ', m).strip()
    if m.startswith('יפאורה'): m = 'יפאורה תבורי'
    # אותה חברה בעברית ובאנגלית
    for pat, canon in ALIASES:
        if re.search(pat, m, re.I): m = canon; break
    if len(m) < 2 or len(m) > 40 or _MK_JUNK.match(m) or m in ('משתנה', 'שונה', 'כל', 'פירות וירקות', 'ירקות', 'פירות'): return ''
    return m

def maker_files():
    return list((ROOT / 'tools/cache/stores').glob('makers-*.mk'))

def save_makers(name):
    """שומר את היצרנים שנאספו בהרצה הזאת (ממזג עם מה שנשמר קודם) ל-tools/cache/stores/makers-<name>.mk"""
    import pickle
    f = ROOT / 'tools/cache/stores' / f'makers-{name}.mk'
    old = {}
    if f.exists():
        try: old = pickle.loads(f.read_bytes())
        except Exception: old = {}
    with _mk_lock:
        for c, cnt in MAKERS.items():
            o = old.setdefault(c, {})
            for m, n in cnt.items(): o[m] = min(o.get(m, 0) + n, 50)
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix('.tmp'); tmp.write_bytes(pickle.dumps(old, protocol=pickle.HIGHEST_PROTOCOL)); tmp.replace(f)
    return len(old)

def load_makers():
    """{ברקוד: שם החברה הנפוץ ביותר} מכל הקבצים (GitHub + המק)"""
    import pickle
    allm = {}
    for f in maker_files():
        try: d = pickle.loads(f.read_bytes())
        except Exception: continue
        for c, cnt in d.items():
            a = allm.setdefault(c, {})
            for m, n in cnt.items(): a[m] = a.get(m, 0) + n
    return {c: max(cnt, key=lambda m: (cnt[m], -len(m))) for c, cnt in allm.items() if cnt}

def parse_prices(raw):
    """{ברקוד: (שם, מחיר, במשקל, פריט בסל לפי השם או None)} של כל המוצרים בסניף.
    שומרים הכול, כי רשת אחת כותבת "קוקה-קולה" ורשת אחרת "קוקה קולה 1.5 ליטר": את המוצר מזהים לפי הברקוד."""
    out = {}
    for el in xml_root(raw).iter():
        k = kids(el)
        if 'itemcode' not in k or 'itemprice' not in k: continue
        nm = (k.get('itemname') or k.get('itemnm') or k.get('manufactureritemdescription') or '').replace('\n', ' ').strip()
        p = num(k['itemprice'])
        if p and 0.3 < p < 1000: out[k['itemcode']] = (nm, p, k.get('bisweighted') in ('1', 'true'), basket_of(nm))
        mk = clean_maker(k.get('manufacturername') or k.get('manufacturename') or k.get('manufacturer') or '')
        if mk and len(k['itemcode']) >= 8:
            with _mk_lock:
                d = MAKERS.setdefault(k['itemcode'], {}); d[mk] = d.get(mk, 0) + 1
    return out

def parse_promos(raw, codes):
    """מבצעים פעילים על מוצרי הסל: {ברקוד: [(תיאור, מחיר ליחידה במבצע, כמות מינימלית, רק למועדון, עד מתי)]}"""
    now = datetime.now().isoformat()
    out = {}
    for el in xml_root(raw).iter():
        if el.tag.lower() not in ('promotion', 'sale'): continue
        k = kids(el)
        end = (k.get('promotionenddate', '') + 'T' + k.get('promotionendhour', '23:59')) if k.get('promotionenddate') else k.get('promotionenddatetime', '')
        start = k.get('promotionstartdate') or k.get('promotionstartdatetime', '')
        if end and end.replace(' ', 'T')[:16] < now[:16]: continue
        if start and start.replace(' ', 'T')[:10] > now[:10]: continue
        club = k.get('clubid', '0').strip()
        desc = k.get('promotiondescription', '')
        mpa = max([num(g.findtext('MinPurchaseAmount') or g.findtext('minpurchaseamount')) or 0 for g in el.iter() if g.tag.lower() == 'group'] + [num(k.get('minpurchaseamount')) or 0])
        # מבצע בתנאי: רק לחברי מועדון, בקנייה מעל סכום, בקופון או בכרטיס אשראי. מוצג, אבל לא נכנס לחישוב הסל
        club = (club not in ('', '0') and not club.startswith('0')) or mpa > 0 or bool(re.search(r'מעל|בקני|קניה של|קופון|אשראי|מועדון|חבר|כרטיס|ללקוחות|אפליקצי|אונליין|משלוח', desc)) or k.get('additionaliscoupon') == '1'
        items = [kids(i) for i in el.iter() if i is not el and 'itemcode' in kids(i)] or ([k] if 'itemcode' in k else [])
        for it in items:
            c = it.get('itemcode')
            if c not in codes: continue
            price = num(it.get('discountedprice') or k.get('discountedprice'))
            mq = max(1, num(it.get('minqty') or k.get('minqty')) or 1)
            if not price or price <= 0: continue
            # מחיר המבצע בקבצים הוא לרוב לכל הכמות ("2 ב-10"); אם הוא נמוך מאוד ביחס למחיר, הוא כבר ליחידה
            unit = price / mq if mq > 1 and price > codes[c] * 1.05 else price
            if unit >= codes[c] or unit < codes[c] * 0.2: continue
            out.setdefault(c, []).append((k.get('promotiondescription', '').strip()[:60], round(unit, 2), int(mq), club, end[:10]))
    return out

def call(f): return f() if callable(f) else get(f, timeout=120)

def one_source(label, lister):
    """מוריד מקור אחד (מערכת שקיפות אחת) ומחזיר {רשת: {סניף: נתונים}}"""
    chains = {}
    t_end = time.time() + 25 * 60  # רשת איטית מקבלת זמן; רק אחרי 25 דקות עוצרים, והמחירים הקודמים שלה נשמרים
    try:
        fl = lister()
    except Exception as e:
        log(f'  ✗ {label}: {e}'); return chains
    # קיבוץ לפי (רשת, סניף): הקובץ המלא האחרון + עדכוני מחיר שאחריו + מבצעים מלאים אחרונים
    st = {}
    for ch, sid, name, fetch in fl:
        m = FN.search(name or '')
        if sid and m is None:  # שופרסל: קישור ישיר
            kind = name; ts = ''; store = sid
        elif m:
            kind = m.group(1).lower(); store = str(int(m.group(4))); ts = m.group(5) + (m.group(6) or '').ljust(6, '0')
        else: continue
        st.setdefault((ch, store), []).append((kind, ts, fetch))
    by_chain = {}
    for (ch, store), L in st.items():
        if any(k == 'pricefull' for k, _, _ in L): by_chain.setdefault(ch, []).append((store, L))
    for ch, stores in by_chain.items():
        got = chains.setdefault(ch, {})
        for store, L in sorted(stores, key=lambda s: max(t for _, t, _ in s[1]), reverse=True)[:PER_CHAIN * 2]:
            if len(got) >= PER_CHAIN or time.time() > t_end: break
            try:
                pf = max((x for x in L if x[0] == 'pricefull'), key=lambda x: x[1])
                prices = parse_prices(call(pf[2]))
                if len(prices) < 200: continue  # קובץ חלקי או ריק
                newest = pf[1]
                for k, ts, f in sorted((x for x in L if x[0] == 'price' and x[1] > pf[1]), key=lambda x: x[1])[-6:]:
                    try:
                        prices.update(parse_prices(call(f))); newest = max(newest, ts)
                    except Exception: pass
                promos = {}
                pr = [x for x in L if x[0] == 'promofull']
                if pr:
                    try: promos = parse_promos(call(max(pr, key=lambda x: x[1])[2]), {c: v[1] for c, v in prices.items()})
                    except Exception as e: log(f'    מבצעים {ch} {store}: {e}')
                got[store] = {'p': prices, 'promo': promos, 'ts': newest}
            except Exception as e:
                log(f'    {ch} {store}: {e}')
        log(f'  ✓ {ch}: {len(got)} סניפים, {sum(len(v["p"]) for v in got.values())} מחירים, {sum(len(v["promo"]) for v in got.values())} מבצעים')
    return chains

def norm_name(nm):
    """שם אחיד למוצר במשקל: בלי "במשקל", "ארוז", "לק"ג" וכו', כדי ש"עגבניה" ו"עגבניה במשקל" יהיו אותו מוצר"""
    t = re.sub(r'[\u200e\u200f\u202a-\u202e]', '', nm or '')
    t = re.sub(r'\b(במשקל|ארוז|ארוזה|ארוזים|בתפזורת|לק"ג|ק"ג|לפי משקל|מחיר לפי ק"ג|ישראל|ישראלי)\b', ' ', t)
    t = re.sub(r'[*#\-–,.()]+', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()

def history_and_drops(cat):
    """ירידות מחיר אמיתיות: פעם ביום שומרים צילום של הקטלוג (tools/cache/hist), ומשווים למחירים לפני שבוע.
    מוצר שהמחיר הרגיל שלו ברשת ירד ב-8% ומעלה נכנס ל-public/drops.json: {מפתח: [רשת, היה, עכשיו]}"""
    import gzip
    H = ROOT / 'tools/cache/hist'; H.mkdir(parents=True, exist_ok=True)
    today = date.today()
    snap = H / f'{today.isoformat()}.json.gz'
    def table(c):
        t = {}
        for it in c['items']:
            key = it[3] if len(it) > 3 else 'N:' + it[0]
            t[key] = {c['chains'][int(x.split(':')[0])]: float(x.split(':')[1]) for x in it[1].split('|')}
        return t
    if not snap.exists():
        snap.write_bytes(gzip.compress(json.dumps({'chains': cat['chains'], 'items': [[i[0], i[1], i[2]] + i[3:] for i in cat['items']]}, ensure_ascii=False, separators=(',', ':')).encode()))
    for f in H.glob('*.json.gz'):  # שומרים חודש אחורה
        if f.name < (today - timedelta(days=35)).isoformat(): f.unlink()
    old = None
    for k in (7, 8, 9, 10, 6, 5, 4, 3, 2, 1):
        f = H / f'{(today - timedelta(days=k)).isoformat()}.json.gz'
        if f.exists(): old = (k, f); break
    drops = {}
    if old:
        was_t, now_t = table(json.loads(gzip.decompress(old[1].read_bytes()))), table(cat)
        for key, now in now_t.items():
            was = was_t.get(key)
            if not was: continue
            best = None
            for ch, p in now.items():
                w = was.get(ch)
                if w and p <= w * 0.92 and (not best or p / w < best[2] / best[1]): best = [ch, w, p]
            if best: drops[key] = best
    tmp = ROOT / 'public/drops.json.tmp'
    tmp.write_text(json.dumps({'days': old[0] if old else 0, 'drops': drops}, ensure_ascii=False, separators=(',', ':')))
    tmp.replace(ROOT / 'public/drops.json')
    log(f'ירידות מחיר (לעומת לפני {old[0] if old else 0} ימים): {len(drops)}')

def export_catalog(chains):
    """כל המוצרים מכל הרשתות לקובץ אחד שהאפליקציה טוענת: public/catalog.json (מתעדכן כל שעה)"""
    linkable = lambda c: len(c) == 13 and c.isdigit() and not c.startswith(('7290000000', '2'))
    CH = sorted(chains)
    ci = {c: i for i, c in enumerate(CH)}
    deals, deal_i = [], {}
    def deal_idx(d):
        key = (d[0], d[1], d[2], d[3])
        if key not in deal_i: deal_i[key] = len(deals); deals.append([d[0], d[1], d[2], bool(d[3])])
        return deal_i[key]
    prod = {}  # מפתח → {'n': Counter שמות, 'w': במשקל, 'p': {רשת: [מחירים]}, 'd': {רשת: [מבצעים]}}
    for ch, S in chains.items():
        for s_ in S.values():
            for c, (nm, pr, w, _) in s_['p'].items():
                if not nm: continue
                key = c if (linkable(c) and not w) else 'N:' + norm_name(nm)
                if key == 'N:': continue
                e = prod.setdefault(key, {'n': {}, 'w': w, 'p': {}, 'd': {}})
                nn = nm if key == c else key[2:]
                e['n'][nn] = e['n'].get(nn, 0) + 1
                e['p'].setdefault(ch, []).append(pr)
                for d in s_['promo'].get(c, []): e['d'].setdefault(ch, []).append(d)
    MK = load_makers()
    makers, mk_i = [], {}
    items = []
    for key, e in prod.items():
        name = max(e['n'], key=lambda n: (e['n'][n], -len(n)))
        parts = []
        for ch, ps in e['p'].items():
            price = round(statistics.median(ps), 2)
            ds = [d for d in e['d'].get(ch, []) if d[1] < price * 0.99]
            if ds: parts.append(f"{ci[ch]}:{price:g}:{deal_idx(min(ds, key=lambda d: (d[3], d[1])))}")
            else: parts.append(f"{ci[ch]}:{price:g}")
        # [שם, מחירים, במשקל, ברקוד]: הברקוד (או "N:" + השם) מחבר את המוצר לקובצי ההבדלים של כל סניף (public/s/...)
        # [שם, מחירים, במשקל, ברקוד, מספר החברה ברשימת makers]
        row = [name, '|'.join(parts), 1 if e['w'] else 0] + ([key] if not key.startswith('N:') else [])
        m = MK.get(key) if len(row) > 3 else None
        if m:
            if m not in mk_i: mk_i[m] = len(makers); makers.append(m)
            row.append(mk_i[m])
        items.append(row)
    items.sort(key=lambda x: -x[1].count('|'))  # הנפוצים קודם
    out = {'updated': datetime.now().strftime('%Y-%m-%dT%H:%M'), 'chains': CH, 'deals': deals, 'makers': makers, 'items': items}
    pub = ROOT / 'public'; pub.mkdir(exist_ok=True)
    tmp = pub / 'catalog.json.tmp'
    tmp.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    tmp.replace(pub / 'catalog.json')  # החלפה בבת אחת: האפליקציה אף פעם לא קוראת קובץ חצי כתוב
    # קובץ זעיר עם זמן העדכון: האפליקציה בודקת אותו, ומורידה את הקטלוג המלא רק כשיש חדש
    (pub / 'catalog-version.json').write_text(json.dumps({'updated': out['updated']}))
    history_and_drops(out)
    log(f'יצרנים: {len(makers)} חברות, {sum(1 for x in items if len(x) > 4)} מוצרים עם שם חברה')
    log(f'קטלוג: {len(items)} מוצרים, {sum(x[1].count("|") + 1 for x in items)} מחירים, {len(deals)} מבצעים, {(pub / "catalog.json").stat().st_size // 1024} KB')

def main():
    from concurrent.futures import ThreadPoolExecutor
    t0 = time.time()
    chains = {}  # רשת → {סניף: {'p': {...}, 'promo': {...}, 'ts': str}}
    # כמה מערכות במקביל (כל אחת באתר אחר), כדי שהעדכון יסתיים מהר
    import os, pickle
    raw_f = ROOT / 'tools/cache/prices_raw.pkl'
    modes_f = ROOT / 'tools/cache/modes.pkl'
    if os.environ.get('REUSE') and raw_f.exists():  # לבדיקות: התאמה מחדש בלי להוריד שוב
        chains = pickle.loads(raw_f.read_bytes())
    elif os.environ.get('FROM_STORES') and modes_f.exists():
        # המחיר הנפוץ בכל רשת, מכל הסניפים (tools/build_stores.py כבר הוריד הכול)
        chains = pickle.loads(modes_f.read_bytes())
    else:
        with ThreadPoolExecutor(6) as ex:
            for res in ex.map(lambda x: one_source(*x), SOURCES):
                for ch, S in res.items():
                    if S: chains.setdefault(ch, {}).update(S)
        raw_f.write_bytes(pickle.dumps(chains))
    # זיהוי הפריט בסל מחדש לפי הכללים העדכניים (שם → פריט), עם זיכרון כי אותו שם חוזר בהרבה סניפים
    memo = {}
    for S in chains.values():
        for s_ in S.values():
            s_['p'] = {c: (nm, p, w, memo.setdefault(nm, basket_of(nm))) for c, (nm, p, w, _) in s_['p'].items()}

    # ---- התאמת מוצרים בין הרשתות ----
    # ברקוד יצרן (13 ספרות) זהה בכל הרשתות, ולכן הוא הדרך המדויקת להשוות את אותו מוצר בדיוק.
    # ירקות, פירות ומוצרים במשקל מקבלים קוד פנימי שונה בכל רשת, ולכן אותם מזהים לפי השם בתוך כל רשת.
    linkable = lambda c: len(c) == 13 and c.isdigit() and not c.startswith(('7290000000', '2'))
    # פירות, ירקות, בשר ועוף: נמכרים במשקל ובקודים פנימיים, ולכן תמיד לפי השם בתוך הרשת
    LOCAL = {'עגבניות', 'מלפפונים', 'בצל', 'תפוחי אדמה', 'גזר', 'פלפל', 'חסה', 'לימון', 'בננות', 'תפוחים', 'תפוזים', 'אבוקדו',
             'חזה עוף', 'עוף שלם', 'כרעיים', 'בשר טחון', 'סלמון'}
    votes, names, carry = {}, {}, {}
    for ch, S in chains.items():
        for s_ in S.values():
            for c, (nm, p, w, b) in s_['p'].items():
                if not linkable(c) or w: continue
                carry.setdefault(c, set()).add(ch)
                names.setdefault(c, set()).add(nm)
                if b: votes.setdefault(c, {}).setdefault(b, set()).add(ch)
    code_b = {}
    for c, v in votes.items():
        b, who = max(v.items(), key=lambda kv: len(kv[1]))
        named = sum(len(x) for x in v.values())
        # רוב הרשתות שהשם שלהן מזהה את המוצר מסכימות על הפריט, ואין רשת שמזהה אותו כפריט אחר בשיעור דומה
        exc = next((x for n_, _, _, x in BASKET_RX if n_ == b), None)
        # אם רשת כלשהי קוראת למוצר הזה בשם שסותר את הפריט (למשל "במילוי"), זה לא אותו מוצר
        nms = names.get(c, ())
        if exc and nms and sum(bool(exc.search(nm)) for nm in nms) >= max(1, 0.25 * len(nms)): continue
        if len(who) >= max(1, 0.7 * named): code_b[c] = b
    by_b = {}
    for c, b in code_b.items(): by_b.setdefault(b, []).append(c)
    def nice(c, b):
        # שם תצוגה: השם הנפוץ ביותר שמזוהה כאותו פריט, כדי שלא יופיע שם משונה של רשת אחת
        cnt = {}
        for S in chains.values():
            for s_ in S.values():
                v = s_['p'].get(c)
                if v and v[3] == b: cnt[v[0]] = cnt.get(v[0], 0) + 1
        return (max(cnt, key=lambda n: (cnt[n], -len(n))) if cnt else min(names[c], key=len))[:45]
    out, codes, weighted = {}, {}, {}
    for b in [n for n, *_ in BASKET]:
        cand = [] if b in LOCAL else sorted(by_b.get(b, []), key=lambda c: -len(carry[c]))
        row = {}
        for ch, S in chains.items():
            pick = None
            exc = next((x for n_, _, _, x in BASKET_RX if n_ == b), None)
            for c in cand[:60]:
                # השם של הרשת עצמה לא סותר (למשל XL כשמשווים ביצים L)
                ps = [s_['p'][c][1] for s_ in S.values() if c in s_['p'] and not (exc and exc.search(s_['p'][c][0])) and s_['p'][c][3] in (None, b)]
                if ps: pick = (c, ps, nice(c, b)); break
            if not pick:
                # קוד פנימי של הרשת (ירקות, מוצרים במשקל): לפי השם, בתוך הרשת בלבד
                loc = {}
                for s_ in S.values():
                    for c, (nm, p, w, bb) in s_['p'].items():
                        if bb == b and (b in LOCAL or not linkable(c)): loc.setdefault(c, [nm, []])[1].append(p)
                if loc:
                    # במשקל (לק"ג) קודם, כדי שכל הרשתות יושוו באותה יחידה
                    wt = {c for s_ in S.values() for c, v in s_['p'].items() if c in loc and v[2]}
                    if wt and b in LOCAL: loc = {c: v for c, v in loc.items() if c in wt}
                    c, (nm, ps) = min(loc.items(), key=lambda kv: (-len(kv[1][1]), len(kv[1][0])))
                    pick = (c, ps, nm)
            if not pick: continue
            c, ps, nm = pick
            deals = [d for s_ in S.values() for d in s_['promo'].get(c, [])]
            deal = min(deals, key=lambda d: d[1]) if deals else None
            price = round(statistics.median(ps), 2)
            if deal and deal[1] >= price * 0.99: deal = None  # "מבצע" שלא זול מהמחיר הרגיל לא מוצג
            row[ch] = [price, nm] + ([list(deal)] if deal else [])
            wtd = any(c in s_['p'] and s_['p'][c][2] for s_ in S.values())
            codes.setdefault(b, {})[ch] = c if (linkable(c) and not wtd) else 'N:' + norm_name(nm)
            if wtd: weighted.setdefault(b, []).append(ch)
        # מחיר חריג מאוד לעומת שאר הרשתות הוא כנראה מוצר אחר (גודל אחר, אריזה אחרת): לא מציגים אותו
        if len(row) >= 4:
            med = statistics.median(v[0] for v in row.values())
            row = {ch: v for ch, v in row.items() if 0.55 * med <= v[0] <= 1.8 * med}
        if row: out[b] = row
    last_f = ROOT / 'tools/cache/prices_last.json'
    last = json.loads(last_f.read_text()) if last_f.exists() else {'out': {}, 'files': {}}
    kept = sorted({ch for r in last['out'].values() for ch in r} - set(chains))
    for b, r in last['out'].items():
        for ch in kept:
            if ch in r: out.setdefault(b, {})[ch] = r[ch]
    if kept: log('רשתות שלא ענו הפעם ונשארו עם המחירים הקודמים: ' + ', '.join(kept))
    export_catalog(chains)
    stamp = datetime.now().strftime('%Y-%m-%dT%H:%M')
    newest = {ch: max((s['ts'] for s in S.values()), default='') for ch, S in chains.items() if S}
    for ch in kept: newest[ch] = last['files'].get(ch, '')
    last_f.write_text(json.dumps({'out': out, 'files': newest}, ensure_ascii=False))
    (ROOT / 'src/basket.ts').write_text('// איך מזהים פריט מ"סל הבסיס" בשם שהמשתמש כתב, ומה פוסל אותו (למשל "זירו" בקוקה קולה). נוצר ע"י tools/build_prices.py\n'
                                      'export const BASKET_WORDS: Record<string, string> = ' + json.dumps({n: a for n, a, *_ in BASKET}, ensure_ascii=False, indent=1) + ';\n'
                                      'export const BASKET_NOT: Record<string, string> = ' + json.dumps({n: x for n, a, i, x in BASKET if x}, ensure_ascii=False, indent=1) + ';\n')
    ts = (ROOT / 'src/prices.ts')
    ts.write_text(
        '// מחירים ומבצעים אמיתיים מקבצי שקיפות המחירים של הרשתות (חוק המזון). נוצר ע"י tools/build_prices.py, לא לערוך ידנית.\n'
        '// [מחיר רגיל (חציון בסניפים לדוגמה), שם המוצר בקובץ, מבצע?: [תיאור, מחיר ליחידה, כמות מינימלית, רק למועדון, עד תאריך]]\n'
        f'export const PRICES_UPDATED = {json.dumps(stamp)};\n'
        f'export const PRICE_FILES: Record<string, string> = {json.dumps(newest, ensure_ascii=False)};\n'
        'export type Deal = [string, number, number, boolean, string];\n'
        'export type ChainPrice = [number, string, Deal?];\n'
        f'export const REAL_PRICES: Record<string, Record<string, ChainPrice>> = {json.dumps(out, ensure_ascii=False)};\n'
        '// המפתח של המוצר בקטלוג ובקובצי הסניפים (ברקוד, או "N:" + שם במוצר במשקל)\n'
        '// ברשתות האלה המחיר של הפריט הוא לק"ג (פירות, ירקות, בשר במשקל)\n'
        f'export const REAL_WEIGHTED: Record<string, string[]> = {json.dumps(weighted, ensure_ascii=False)};\n'
        f'export const REAL_KEYS: Record<string, Record<string, string>> = {json.dumps({b: {ch: k for ch, k in r.items() if ch in out.get(b, {})} for b, r in codes.items()}, ensure_ascii=False)};\n')
    log(f'\n{len(out)} מוצרים בסל, {len(chains)} רשתות, {sum(len(r) for r in out.values())} מחירים, {sum(1 for r in out.values() for v in r.values() if len(v) > 2)} מבצעים · {time.time() - t0:.0f} שניות')

if __name__ == '__main__':
    main()
