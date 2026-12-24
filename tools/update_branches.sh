#!/bin/zsh
# עדכון יומי של מפת הסניפים: סניף שנפתח נכנס, סניף שנסגר יוצא. רץ כל בוקר.
cd "/Users/avihaiperez/Claude Code/salsala" || exit 1
mkdir -p tools/logs
/usr/bin/nice -n 10 /usr/bin/python3 -u tools/build_branches.py > "tools/logs/branches-$(date +%Y-%m-%d).log" 2>&1
