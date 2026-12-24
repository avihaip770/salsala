-- משפחה: הקוד הוא הסוד שמשתפים בין בני המשפחה
CREATE TABLE IF NOT EXISTS fam (code TEXT PRIMARY KEY, created INTEGER NOT NULL, seq INTEGER NOT NULL DEFAULT 0, seen INTEGER);
-- רשומה אחת לכל פריט/מוצר קבוע/בן משפחה וכו'. v=NULL אומר שנמחק. seq עולה בכל שינוי.
CREATE TABLE IF NOT EXISTS rec (code TEXT NOT NULL, k TEXT NOT NULL, v TEXT, seq INTEGER NOT NULL, PRIMARY KEY (code, k));
CREATE INDEX IF NOT EXISTS rec_seq ON rec (code, seq);
-- דיווחים מהסניפים ("עומס", "אין חנייה"), לכל המשתמשים, נמחקים אחרי שעתיים
CREATE TABLE IF NOT EXISTS rep (id TEXT PRIMARY KEY, store TEXT NOT NULL, type TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS rep_at ON rep (at);
