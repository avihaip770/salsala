#!/bin/zsh
# המק משלים את הרשתות שחוסמות את השרתים של GitHub (בחו"ל). רץ כל שעה בדקה 05 כשהמק דלוק,
# ואם המק ישן או היה כבוי, ההרצה שפוספסה רצה כשהוא מתעורר.
# כל שאר הרשתות, בניית הקטלוג וההעלאה לשרת נעשים ב-GitHub (.github/workflows/prices.yml).
# מה שהמק מוריד עולה ל-GitHub כקובץ (release "mac-stores"), וההרצה הבאה שם משתמשת בו.
cd "/Users/avihaiperez/Claude Code/salsala" || exit 1
mkdir -p tools/logs
[ -f tools/.prices.lock ] && kill -0 "$(cat tools/.prices.lock)" 2>/dev/null && exit 0
pgrep -f "tools/build_stores.py" >/dev/null && exit 0
echo $$ > tools/.prices.lock
LOG="tools/logs/prices-$(date +%Y-%m-%d-%H).log"
SRC=$(cat tools/mac_sources.txt | tr -d '\n')
ONLY_SOURCES="$SRC" NO_OUTPUT=1 BUDGET_MIN=40 /usr/bin/nice -n 10 /usr/bin/python3 -u tools/build_stores.py > "$LOG" 2>&1
# אורזים רק את הרשתות האלה ומעלים ל-GitHub
cd tools/cache/stores
FILES=(victory.pkl(N) mahsanei-hashuk.pkl(N) h-cohen.pkl(N) carrefour.pkl(N) hazi-hinam.pkl(N) netiv-hahesed.pkl(N) makers-mac.mk(N))
COPYFILE_DISABLE=1 tar -czf ../mac-stores.tar.gz $FILES
cd ../../..
for i in 1 2 3 4; do
  if /opt/homebrew/bin/gh release upload mac-stores tools/cache/mac-stores.tar.gz --clobber >> "$LOG" 2>&1; then
    echo "הועלה ל-GitHub" >> "$LOG"; break
  fi
  echo "ההעלאה נכשלה (ניסיון $i), מנסים שוב בעוד דקה" >> "$LOG"; sleep 60
done
rm -f tools/.prices.lock
find tools/logs -name 'prices-*.log' -mtime +7 -delete
