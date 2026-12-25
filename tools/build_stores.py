"""מחירים ומבצעים של כל סניף, מכל הרשתות שבאפליקציה (קבצי שקיפות המחירים, חוק המזון).

לכל סניף נשמר מצב בדיסק (tools/cache/stores/<רשת>.pkl):
  הקובץ המלא האחרון (PriceFull) + עדכוני המחיר שאחריו (Price) + קובץ המבצעים המלא האחרון (PromoFull).
בכל הרצה מורידים רק מה שחדש: קובץ מלא חדש (בדרך כלל פעם ביום, בלילה) או עדכוני מחיר מהשעה האחרונה.
ההרצה הראשונה מורידה את כל הסניפים, ולכן היא ארוכה (שעה עד שלוש).

מה יוצא:
  tools/cache/modes.pkl   ← המחיר הנפוץ בכל רשת לכל מוצר (בסיס הקטלוג, build_prices.py קורא אותו)
  public/s/<רשת>/<סניף>.json  ← רק מה ששונה בסניף הזה מהמחיר הנפוץ ברשת (מחיר או מבצע)
  public/stores.json      ← רשימת הסניפים שיש להם קובץ, לפי רשת

הרצה: python3 tools/build_stores.py   (רץ אוטומטית כל שעה מתוך tools/update_prices.sh)"""
import json, os, pickle, re, statistics, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_prices as bp  # noqa: E402
from build_branches import ROOT, log  # noqa: E402

bp.PER_CHAIN = 10 ** 6          # שופרסל: לרשום את כל הסניפים, לא רק סניפים לדוגמה
CACHE = ROOT / 'tools/cache/stores'
CACHE.mkdir(parents=True, exist_ok=True)
PUB = ROOT / 'public'
BUDGET = float(os.environ.get('BUDGET_MIN', '50')) * 60   # זמן מקסימלי לכל מערכת בהרצה רגילה

# שם קצר וקבוע לכל רשת, לכתובת הקבצים (public/s/<slug>/...)
SLUG = {
    'שופרסל דיל': 'shufersal-deal', 'שופרסל שלי': 'shufersal-sheli', 'שופרסל אקספרס': 'shufersal-express', 'יש': 'yesh',
    'יש חסד': 'yesh-hesed', 'שערי רווחה': 'shaarei-revaha', 'שופרסל': 'shufersal', 'רמי לוי': 'rami-levy', 'אושר עד': 'osher-ad',
    'יוחננוף': 'yohananof', 'טיב טעם': 'tiv-taam', 'AM:PM': 'ampm', 'קשת טעמים': 'keshet', 'סאלח דבאח': 'salach', 'פוליצר': 'politzer',
    'פרשמרקט': 'freshmarket', 'ויקטורי': 'victory', 'מחסני השוק': 'mahsanei-hashuk', 'ח. כהן': 'h-cohen', 'קרפור': 'carrefour',
    'חצי חינם': 'hazi-hinam', 'נתיב החסד': 'netiv-hahesed', 'וולט מרקט': 'wolt-market', 'סופר ברקת': 'super-bareket',
    'קיטי מרקט': 'kiti-market', 'סיטי מרקט': 'city-market', 'קינג סטור': 'king-store', 'מעיין 2000': 'maayan-2000',
    'זול ובגדול': 'zol-vebegadol', 'שוק העיר': 'shuk-hair', 'סופר ספיר': 'super-sapir', 'נטו חיסכון': 'neto', 'שפע ברכת השם': 'shefa',
}
def slug(ch): return SLUG.get(ch) or re.sub(r'[^a-z0-9]+', '-', ch.encode('punycode').decode().lower()).strip('-')

linkable = lambda c: len(c) == 13 and c.isdigit() and not c.startswith(('7290000000', '2'))
def key_of(c, nm, w):
    """אותו מפתח כמו בקטלוג (build_prices.export_catalog): ברקוד יצרן, או שם אחיד למוצר במשקל / בקוד פנימי"""
    return c if (linkable(c) and not w) else ('N:' + bp.norm_name(nm))

# ---------- מצב הסניפים בדיסק ----------
def load_chain(ch):
    f = CACHE / (slug(ch) + '.pkl')
    if f.exists():
        try: return pickle.loads(f.read_bytes())
        except Exception: pass
    return {}   # סניף → {'pf': חותמת הקובץ המלא, 'pts': חותמת העדכון האחרון, 'prts': חותמת המבצעים, 'p': {קוד: (שם, מחיר, במשקל)}, 'promo': {...}}

def save_chain(ch, S):
    f = CACHE / (slug(ch) + '.pkl')
    tmp = f.with_suffix('.tmp'); tmp.write_bytes(pickle.dumps(S, protocol=pickle.HIGHEST_PROTOCOL)); tmp.replace(f)

def parse_p(raw):
    # parse_prices מחזיר גם "פריט בסל" (רביעי); כאן לא צריך אותו
    return {c: (nm, p, w) for c, (nm, p, w, _) in bp.parse_prices(raw).items()}

def update_source(label, lister):
    """מערכת שקיפות אחת: כל הסניפים של כל הרשתות בה. מחזיר {רשת: מספר סניפים שעודכנו}"""
    t_end = time.time() + BUDGET
    def listing():
        groups = {}
        for ch, sid, name, fetch in lister():
            m = bp.FN.search(name or '')
            if sid and m is None: kind, ts, store = name, '', sid          # שופרסל: קישור ישיר בלי חותמת בשם
            elif m: kind, store, ts = m.group(1).lower(), str(int(m.group(4))), m.group(5) + (m.group(6) or '').ljust(6, '0')
            else: continue
            groups.setdefault(ch, {}).setdefault(store, []).append((kind, ts or _ts_from_url(fetch), fetch))
        return groups
    try: groups = listing()
    except Exception as e:
        log(f'  ✗ {label}: {e}'); return {}
    # קישורים חתומים (שופרסל) פגים אחרי זמן קצר: כשמקבלים 403, מבקשים קישורים חדשים לאותו סניף
    def refresh(store):
        if label != 'שופרסל': return None
        try: return [(k, _ts_from_url(u), u) for k, u in bp.shufersal_links(int(store))]
        except Exception: return None
    done = {}
    for ch, stores in groups.items():
        S = load_chain(ch)
        n_full = n_upd = n_promo = 0
        # הסניפים שהכי מזמן לא עודכנו קודם, כדי שגם הרצה שנעצרת באמצע תתקדם בכל פעם
        order = sorted(stores.items(), key=lambda kv: S.get(kv[0], {}).get('pts', ''))
        for store, L in order:
            if time.time() > t_end: log(f'    {ch}: נגמר הזמן, ממשיכים בהרצה הבאה'); break
            r = _one_store(ch, store, L, S)
            if r == 'expired':
                L2 = refresh(store)
                r = _one_store(ch, store, L2, S) if L2 else None
                if r == 'expired' or r is None: log(f'    {ch} {store}: הקישור פג גם אחרי חידוש')
            if isinstance(r, tuple): n_full += r[0]; n_upd += r[1]; n_promo += r[2]
        save_chain(ch, S)
        done[ch] = len(S)
        log(f'  ✓ {ch}: {len(S)} סניפים בזיכרון · {n_full} קבצים מלאים חדשים, {n_upd} עדכוני מחיר, {n_promo} קובצי מבצעים')
    return done

def _one_store(ch, store, L, S):
    """מעדכן סניף אחד. מחזיר (מלאים, עדכונים, מבצעים), או 'expired' אם הקישור פג"""
    n_full = n_upd = n_promo = 0
    if True:
        if True:
            pfs = [x for x in L if x[0] == 'pricefull']
            if not pfs: return None
            cur = S.get(store)
            try:
                pf = max(pfs, key=lambda x: x[1])
                if not cur or pf[1] > cur['pf'] or not pf[1]:
                    if cur and not pf[1] and cur.get('pf_url') == _url(pf[2]): pass   # שופרסל: אותו קובץ כמו בפעם הקודמת
                    else:
                        p = parse_p(bp.call(pf[2]))
                        if len(p) < 200: return None
                        cur = {'pf': pf[1], 'pf_url': _url(pf[2]), 'pts': pf[1], 'prts': '', 'p': p, 'promo': {}}
                        S[store] = cur; n_full += 1
                for kind, ts, f in sorted((x for x in L if x[0] == 'price' and x[1] > cur['pts']), key=lambda x: x[1]):
                    try:
                        cur['p'].update(parse_p(bp.call(f))); cur['pts'] = ts; n_upd += 1
                    except Exception: pass
                prs = [x for x in L if x[0] == 'promofull']
                if prs:
                    pr = max(prs, key=lambda x: x[1])
                    if pr[1] > cur['prts'] or (not pr[1] and cur.get('pr_url') != _url(pr[2])) or not cur['promo']:
                        cur['promo'] = bp.parse_promos(bp.call(pr[2]), {c: v[1] for c, v in cur['p'].items()})
                        cur['prts'] = pr[1]; cur['pr_url'] = _url(pr[2]); n_promo += 1
            except Exception as e:
                if '403' in str(e): return 'expired'
                log(f'    {ch} {store}: {str(e)[:80]}')
            return (n_full, n_upd, n_promo)

def _url(f):
    return f if isinstance(f, str) else ''

def _ts_from_url(f):
    """שופרסל: חותמת הזמן מתוך שם הקובץ שבקישור (…-202612240300.gz)"""
    m = re.search(r'-(\d{8})-?(\d{4,6})', f) if isinstance(f, str) else None
    return (m.group(1) + m.group(2).ljust(6, '0')) if m else ''

# ---------- מחיר נפוץ לכל רשת + מה ששונה בכל סניף ----------
def mode_price(ps):
    c = Counter(round(p, 2) for p in ps)
    top = max(c.values())
    best = [p for p, n in c.items() if n == top]
    return statistics.median_low(sorted(best)) if len(best) > 1 else best[0]

def best_deal(ds, price):
    ds = [d for d in ds if d[1] < price * 0.99]
    return min(ds, key=lambda d: (d[3], d[1])) if ds else None

def build_outputs():
    modes, index = {}, {}
    out_root = PUB / 's'
    for f in sorted(x for x in CACHE.glob('*.pkl') if not x.name.startswith('._')):
        S = pickle.loads(f.read_bytes())
        # סניף שלא פרסם קובץ כבר 4 ימים (נסגר / הפסיק לפרסם) לא נכנס לחישוב
        cutoff = (datetime.now() - timedelta(days=4)).strftime('%Y%m%d')
        S = {k: v for k, v in S.items() if (v.get('pts') or '')[:8] >= cutoff}
        if not S: continue
        ch = next((c for c, s in SLUG.items() if s == f.stem), None)
        if not ch: continue
        # מחיר נפוץ: בכל קוד, המחיר שהכי הרבה סניפים גובים
        allp, names, wt, promos = {}, {}, {}, {}
        for st in S.values():
            for c, (nm, p, w) in st['p'].items():
                allp.setdefault(c, []).append(p); names[c] = nm or names.get(c, ''); wt[c] = w
            for c, ds in st['promo'].items():
                for d in ds: promos.setdefault(c, Counter())[d[:4]] += 1
        base = {c: mode_price(ps) for c, ps in allp.items()}
        # מבצע "של הרשת": מבצע שרוב הסניפים שמוכרים את המוצר מציעים
        base_promo = {}
        for c, cnt in promos.items():
            d, n = cnt.most_common(1)[0]
            if n >= 0.5 * len(allp.get(c, ())) and c in base and d[1] < base[c] * 0.99: base_promo[c] = [d + ('',)]
        newest = max((st['pts'] for st in S.values()), default='')
        modes[ch] = {'mode': {'p': {c: (names[c], base[c], wt[c], None) for c in base}, 'promo': base_promo, 'ts': newest}}
        # קובץ לכל סניף: רק ההבדלים מהבסיס, לפי מפתח הקטלוג
        d_dir = out_root / slug(ch); d_dir.mkdir(parents=True, exist_ok=True)
        stores = []
        for sid, st in S.items():
            dp, dd = {}, {}
            for c, (nm, p, w) in st['p'].items():
                k = key_of(c, nm, w)
                if k == 'N:': continue
                if abs(p - base.get(c, p)) > 0.005: dp[k] = round(p, 2)
                mine = best_deal(st['promo'].get(c, []), p)
                theirs = best_deal(base_promo.get(c, []), base.get(c, p))
                if (mine and list(mine[:4])) != (theirs and list(theirs[:4])):
                    dd[k] = [mine[0], mine[1], mine[2], bool(mine[3])] if mine else 0
            # מוצר שהרשת מוכרת אבל הסניף לא: לא מסמנים (ייתכן שפשוט לא נכלל בקובץ)
            tmp = d_dir / f'{sid}.json.tmp'
            tmp.write_text(json.dumps({'ts': st['pts'], 'p': dp, 'd': dd}, ensure_ascii=False, separators=(',', ':')))
            tmp.replace(d_dir / f'{sid}.json')
            stores.append([sid, len(dp), len(dd)])
        index[ch] = {'slug': slug(ch), 'stores': sorted(s[0] for s in stores)}
        avg = statistics.mean(s[1] for s in stores) if stores else 0
        log(f'  {ch}: {len(stores)} סניפים, {len(base)} מוצרים, בממוצע {avg:.0f} מחירים שונים מהנפוץ בכל סניף')
    (ROOT / 'tools/cache/modes.pkl').write_bytes(pickle.dumps(modes))
    tmp = PUB / 'stores.json.tmp'
    tmp.write_text(json.dumps({'updated': datetime.now().strftime('%Y-%m-%dT%H:%M'), 'chains': index}, ensure_ascii=False, separators=(',', ':')))
    tmp.replace(PUB / 'stores.json')

def main():
    t0 = time.time()
    # ONLY_SOURCES / SKIP_SOURCES: רשימת מערכות מופרדת בפסיקים (השמות ב-bp.SOURCES).
    # רשתות שחוסמות שרתים מחו"ל מורדות במק (ONLY_SOURCES), ו-GitHub מדלג עליהן (SKIP_SOURCES)
    only = [x for x in os.environ.get('ONLY_SOURCES', '').split(',') if x]
    skip = [x for x in os.environ.get('SKIP_SOURCES', '').split(',') if x]
    src = [x for x in bp.SOURCES if (not only or x[0] in only) and x[0] not in skip]
    if not os.environ.get('ONLY_OUTPUT'):
        with ThreadPoolExecutor(6) as ex:
            list(ex.map(lambda x: update_source(*x), src))
        log(f'הורדה: {time.time() - t0:.0f} שניות')
        # שמות החברות שנאספו (במק: makers-mac.mk, שעולה ל-GitHub יחד עם הרשתות)
        log(f'יצרנים בזיכרון: {bp.save_makers("mac" if only else "gh")} ברקודים')
    if os.environ.get('NO_OUTPUT'): return
    build_outputs()
    log(f'סה"כ {time.time() - t0:.0f} שניות')

if __name__ == '__main__':
    main()
