#!/bin/zsh
# עדכון מחירים ומבצעים מקבצי השקיפות של הרשתות. רץ כל שעה (בדקה 05).
# 1. build_stores.py: מוריד מה שחדש בכל הסניפים של כל הרשתות (בדרך כלל דקות; פעם ביום, אחרי הקבצים המלאים של הלילה, יותר)
# 2. build_prices.py: בונה את הקטלוג, סל הבסיס וירידות המחיר מהמחיר הנפוץ בכל רשת
cd "/Users/avihaiperez/Claude Code/salsala" || exit 1
mkdir -p tools/logs
# לא שתי הרצות במקביל (גם לא בזמן הורדה ראשונה שהופעלה ידנית)
[ -f tools/.prices.lock ] && kill -0 "$(cat tools/.prices.lock)" 2>/dev/null && exit 0
pgrep -f "tools/build_stores.py" >/dev/null && exit 0
echo $$ > tools/.prices.lock
LOG="tools/logs/prices-$(date +%Y-%m-%d-%H).log"
BUDGET_MIN=40 /usr/bin/nice -n 10 /usr/bin/python3 -u tools/build_stores.py > "$LOG" 2>&1
FROM_STORES=1 /usr/bin/nice -n 10 /usr/bin/python3 -u tools/build_prices.py >> "$LOG" 2>&1
# העלאה לשרת (אם הוגדר): tools/publish.sh
[ -x tools/publish.sh ] && tools/publish.sh >> "$LOG" 2>&1
rm -f tools/.prices.lock
# יומנים ישנים משבוע שעבר נמחקים
find tools/logs -name 'prices-*.log' -mtime +7 -delete
