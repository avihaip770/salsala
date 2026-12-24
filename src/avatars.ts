// אווטרים: אנשים (DiceBear) + חיות שציירנו בעצמנו, וכל אחד אפשר לצבוע כמו שרוצים
import { createAvatar } from '@dicebear/core';
import { adventurer, avataaars, bigEars, bigSmile, bottts, dylan, funEmoji, lorelei, micah, miniavs, notionists, openPeeps, personas, pixelArt, thumbs, toonHead } from '@dicebear/collection';

export type AvatarColors = { skin?: string; hair?: string; clothes?: string; bg?: string; fur?: string };
export type AvatarKind =
  | 'adventurer' | 'avataaars' | 'personas' | 'micah' | 'toonHead' | 'bigSmile' | 'lorelei' | 'notionists' | 'openPeeps'
  | 'miniavs' | 'bigEars' | 'dylan' | 'pixelArt' | 'bottts' | 'funEmoji' | 'thumbs' | 'animal' | 'char' | 'food';
export type AvatarGroup = 'people' | 'animals' | 'chars' | 'food';
export type AvatarDef = { id: string; style: AvatarKind; seed: string; bg: string; label?: string; group: AvatarGroup };

// ---- צבעים לבחירה ----
export const SKIN = ['ffdbb4', 'f5c9a0', 'edb98a', 'd8a070', 'c68642', 'a0642d', '8d5524', '6b3f1f', '4a2a14', '2f1b0f'];
export const HAIR = ['1b1b1b', '3b2416', '6b4226', 'a55728', 'd9772b', 'e8c15a', 'f3e5c0', 'b0b5bb', 'ec4899', '8b5cf6', '3b82f6', '14b8a6', 'ef4444'];
export const CLOTHES = ['0f766e', '3b82f6', '1e3a8a', '8b5cf6', 'ec4899', 'ef4444', 'f97316', 'facc15', '22c55e', '111827', '6b7280', 'f5f5f4'];
export const FUR = ['f97316', 'f59e0b', 'b45309', '78350f', '3f3f46', '9ca3af', 'e7e5e4', '22c55e', '0ea5e9', '6366f1', 'ec4899', 'ef4444', '14b8a6'];
export const BGS = ['ffd5dc', 'ffdfbf', 'fde68a', 'c1f4c5', 'a7f3d0', 'b6e3f4', 'd1d4f9', 'c0aede', 'f5f5f4', '0f766e', '1e3a8a', '111827', 'f97316', 'ec4899'];

// ---- חיות ----
// כל חיה מקבלת צבע פרווה (f), וממנו נגזרים גוון בהיר (l) וכהה (d)
const mix = (hex: string, to: number, amt: number) => {
  const n = parseInt(hex, 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) * (1 - amt) + to * amt);
  return [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
};
const eye = (x: number, y: number, r = 5.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1f2937"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.34}" fill="#fff"/>`;
const cheeks = `<circle cx="30" cy="68" r="5" fill="#fb7185" opacity=".35"/><circle cx="70" cy="68" r="5" fill="#fb7185" opacity=".35"/>`;
const smile = (d: string) => `<path d="M43 71 q7 6 14 0" stroke="#${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
const angry = (y: number) => `<path d="M30 ${y - 6} L45 ${y}" stroke="#111827" stroke-width="3.4" stroke-linecap="round"/><path d="M70 ${y - 6} L55 ${y}" stroke="#111827" stroke-width="3.4" stroke-linecap="round"/>`;

type Draw = (f: string, l: string, d: string) => string;
export const ANIMALS: { key: string; label: string; fur: string; bg: string; draw: Draw }[] = [
  { key: 'cat', label: 'חתול', fur: 'f59e0b', bg: 'fde68a', draw: (f, l, d) =>
    `<path d="M20 46 L26 12 L47 32Z" fill="#${f}"/><path d="M80 46 L74 12 L53 32Z" fill="#${f}"/><path d="M26 38 L29 20 L40 32Z" fill="#fda4af"/><path d="M74 38 L71 20 L60 32Z" fill="#fda4af"/>
     <ellipse cx="50" cy="60" rx="34" ry="30" fill="#${f}"/><path d="M42 34 q8 8 16 0" stroke="#${d}" stroke-width="3" fill="none"/><ellipse cx="50" cy="72" rx="15" ry="11" fill="#${l}"/>
     ${eye(37, 56)}${eye(63, 56)}<path d="M46 65 h8 l-4 4z" fill="#fb7185"/>${smile(d)}${cheeks}
     <path d="M16 66 h14 M17 72 l13 -3 M84 66 h-14 M83 72 l-13 -3" stroke="#${d}" stroke-width="1.6" stroke-linecap="round"/>` },
  { key: 'dog', label: 'כלב', fur: 'b45309', bg: 'ffdfbf', draw: (f, l, d) =>
    `<ellipse cx="22" cy="52" rx="11" ry="22" transform="rotate(18 22 52)" fill="#${d}"/><ellipse cx="78" cy="52" rx="11" ry="22" transform="rotate(-18 78 52)" fill="#${d}"/>
     <circle cx="50" cy="56" r="31" fill="#${f}"/><ellipse cx="62" cy="50" rx="10" ry="9" fill="#${l}" opacity=".7"/><ellipse cx="50" cy="71" rx="16" ry="12" fill="#${l}"/>
     ${eye(39, 53)}${eye(61, 53)}<ellipse cx="50" cy="64" rx="6.5" ry="4.5" fill="#1f2937"/><path d="M50 68 v4" stroke="#1f2937" stroke-width="2"/>
     <path d="M45 74 q5 5 10 0" stroke="#1f2937" stroke-width="2" fill="none"/><path d="M47 76 h6 v6 a3 3 0 0 1 -6 0z" fill="#fb7185"/>` },
  { key: 'fox', label: 'שועל', fur: 'f97316', bg: 'fef3c7', draw: (f, l, d) =>
    `<path d="M18 48 L22 10 L44 30Z" fill="#${f}"/><path d="M82 48 L78 10 L56 30Z" fill="#${f}"/><path d="M24 38 L25 20 L37 31Z" fill="#${d}"/><path d="M76 38 L75 20 L63 31Z" fill="#${d}"/>
     <path d="M14 46 Q50 18 86 46 Q80 80 50 90 Q20 80 14 46Z" fill="#${f}"/><path d="M14 46 Q30 62 50 66 Q70 62 86 46 Q80 80 50 90 Q20 80 14 46Z" fill="#fff7ed"/>
     ${eye(36, 52, 4.8)}${eye(64, 52, 4.8)}<ellipse cx="50" cy="74" rx="5" ry="3.6" fill="#1f2937"/>${cheeks}` },
  { key: 'bear', label: 'דוב', fur: '78350f', bg: 'fde68a', draw: (f, l) =>
    `<circle cx="24" cy="30" r="12" fill="#${f}"/><circle cx="76" cy="30" r="12" fill="#${f}"/><circle cx="24" cy="30" r="6" fill="#${l}"/><circle cx="76" cy="30" r="6" fill="#${l}"/>
     <circle cx="50" cy="56" r="32" fill="#${f}"/><ellipse cx="50" cy="69" rx="15" ry="12" fill="#${l}"/>
     ${eye(38, 52)}${eye(62, 52)}<ellipse cx="50" cy="64" rx="6" ry="4.2" fill="#1f2937"/>${smile('1f2937')}${cheeks}` },
  { key: 'panda', label: 'פנדה', fur: '1f2937', bg: 'c1f4c5', draw: (f) =>
    `<circle cx="24" cy="30" r="12" fill="#${f}"/><circle cx="76" cy="30" r="12" fill="#${f}"/><circle cx="50" cy="56" r="32" fill="#fafafa"/>
     <ellipse cx="37" cy="54" rx="8" ry="10" transform="rotate(25 37 54)" fill="#${f}"/><ellipse cx="63" cy="54" rx="8" ry="10" transform="rotate(-25 63 54)" fill="#${f}"/>
     <circle cx="38" cy="53" r="3.4" fill="#fff"/><circle cx="62" cy="53" r="3.4" fill="#fff"/><circle cx="38.6" cy="53" r="1.8" fill="#111"/><circle cx="61.4" cy="53" r="1.8" fill="#111"/>
     <ellipse cx="50" cy="66" rx="5.5" ry="3.8" fill="#${f}"/>${smile(f)}${cheeks}` },
  { key: 'bunny', label: 'ארנב', fur: 'e7e5e4', bg: 'ffd5dc', draw: (f, l, d) =>
    `<ellipse cx="36" cy="24" rx="9" ry="24" fill="#${f}"/><ellipse cx="64" cy="24" rx="9" ry="24" fill="#${f}"/><ellipse cx="36" cy="26" rx="4.5" ry="17" fill="#fda4af"/><ellipse cx="64" cy="26" rx="4.5" ry="17" fill="#fda4af"/>
     <circle cx="50" cy="60" r="30" fill="#${f}"/>${eye(39, 56)}${eye(61, 56)}<path d="M46 66 h8 l-4 4z" fill="#fb7185"/>
     <path d="M50 70 q-5 4 -8 1 M50 70 q5 4 8 1" stroke="#${d}" stroke-width="2" fill="none"/><rect x="46.5" y="72" width="7" height="7" rx="1.5" fill="#fff" stroke="#${d}" stroke-width="1"/>${cheeks}` },
  { key: 'lion', label: 'אריה', fur: 'f59e0b', bg: 'ffdfbf', draw: (f, l, d) =>
    `${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return `<circle cx="${50 + Math.cos(a) * 33}" cy="${54 + Math.sin(a) * 33}" r="13" fill="#${d}"/>`; }).join('')}
     <circle cx="50" cy="54" r="33" fill="#${d}"/><circle cx="50" cy="56" r="26" fill="#${f}"/><ellipse cx="50" cy="67" rx="12" ry="9" fill="#${l}"/>
     ${eye(41, 53, 4.4)}${eye(59, 53, 4.4)}<path d="M45 62 h10 l-5 5z" fill="#7c2d12"/>${smile('7c2d12')}` },
  { key: 'tiger', label: 'נמר', fur: 'f97316', bg: 'fef3c7', draw: (f, l) =>
    `<circle cx="24" cy="30" r="11" fill="#${f}"/><circle cx="76" cy="30" r="11" fill="#${f}"/><circle cx="24" cy="30" r="5" fill="#111827"/><circle cx="76" cy="30" r="5" fill="#111827"/>
     <circle cx="50" cy="56" r="32" fill="#${f}"/><path d="M50 25 v10 M42 27 l2 9 M58 27 l-2 9 M19 50 h10 M20 58 l9 -2 M81 50 h-10 M80 58 l-9 -2" stroke="#111827" stroke-width="3.4" stroke-linecap="round"/>
     <ellipse cx="50" cy="69" rx="16" ry="12" fill="#fff7ed"/>${angry(50)}<circle cx="38" cy="54" r="4.6" fill="#facc15"/><circle cx="62" cy="54" r="4.6" fill="#facc15"/><rect x="37" y="51" width="2" height="6" rx="1" fill="#111"/><rect x="61" y="51" width="2" height="6" rx="1" fill="#111"/>
     <path d="M45 64 h10 l-5 5z" fill="#111827"/><path d="M42 72 q8 5 16 0" stroke="#111827" stroke-width="2.4" fill="none"/>` },
  { key: 'wolf', label: 'זאב', fur: '6b7280', bg: 'd1d4f9', draw: (f, l, d) =>
    `<path d="M16 44 L22 6 L44 28Z" fill="#${d}"/><path d="M84 44 L78 6 L56 28Z" fill="#${d}"/>
     <path d="M14 42 Q50 16 86 42 L78 72 Q50 94 22 72Z" fill="#${f}"/><path d="M30 62 Q50 56 70 62 L64 80 Q50 90 36 80Z" fill="#${l}"/>
     ${angry(48)}<path d="M31 50 q6 -4 12 2 q-6 4 -12 -2z" fill="#facc15"/><path d="M69 50 q-6 -4 -12 2 q6 4 12 -2z" fill="#facc15"/><circle cx="37" cy="51" r="1.8" fill="#111"/><circle cx="63" cy="51" r="1.8" fill="#111"/>
     <ellipse cx="50" cy="66" rx="6" ry="4" fill="#111827"/><path d="M42 76 l3 -3 l3 3 l2 -3 l2 3 l3 -3 l3 3" stroke="#fff" stroke-width="1.6" fill="none"/>` },
  { key: 'shark', label: 'כריש', fur: '64748b', bg: 'b6e3f4', draw: (f, l, d) =>
    `<path d="M50 8 L62 34 L40 34Z" fill="#${d}"/><path d="M12 60 Q14 26 50 24 Q86 26 88 60 Q84 90 50 92 Q16 90 12 60Z" fill="#${f}"/>
     <path d="M16 66 Q50 54 84 66 Q80 90 50 92 Q20 90 16 66Z" fill="#f8fafc"/>${angry(48)}<circle cx="37" cy="50" r="4" fill="#111827"/><circle cx="63" cy="50" r="4" fill="#111827"/>
     <path d="M26 68 Q50 60 74 68 Q70 84 50 86 Q30 84 26 68Z" fill="#7f1d1d"/>
     <path d="M28 68 l4 6 l4 -7 l4 6 l4 -7 l4 6 l4 -7 l4 6 l4 -7 l4 6 l4 -7 l4 6" fill="#fff" stroke="#fff" stroke-width=".5"/><path d="M38 84 l3 -5 l3 5 l3 -5 l3 5 l3 -5 l3 5 l3 -5" fill="#fff"/>
     <path d="M18 48 l4 6 M14 54 l4 6 M82 48 l-4 6 M86 54 l-4 6" stroke="#${d}" stroke-width="2" stroke-linecap="round"/>` },
  { key: 'dino', label: 'דינוזאור', fur: '22c55e', bg: 'fef9c3', draw: (f, l, d) =>
    `${[22, 36, 50, 64, 78].map((x, i) => `<path d="M${x - 8} ${32 - (i === 2 ? 6 : 0) + Math.abs(2 - i) * 3} l8 -16 l8 16z" fill="#${d}"/>`).join('')}
     <path d="M12 58 Q12 28 50 28 Q88 28 88 58 Q88 90 50 90 Q12 90 12 58Z" fill="#${f}"/><circle cx="30" cy="46" r="3" fill="#${l}"/><circle cx="72" cy="40" r="4" fill="#${l}"/><circle cx="66" cy="78" r="3" fill="#${l}"/>
     ${angry(48)}${eye(38, 53, 5)}${eye(62, 53, 5)}<circle cx="44" cy="64" r="1.8" fill="#${d}"/><circle cx="56" cy="64" r="1.8" fill="#${d}"/>
     <path d="M28 72 Q50 84 72 72" stroke="#14532d" stroke-width="2.6" fill="none"/><path d="M34 74 l3 5 l3 -4 M60 77 l3 -4 l3 5" fill="#fff" stroke="#fff" stroke-width="1"/>` },
  { key: 'owl', label: 'ינשוף', fur: '8b5cf6', bg: 'ede9fe', draw: (f, l, d) =>
    `<path d="M20 34 L24 12 L38 28Z" fill="#${d}"/><path d="M80 34 L76 12 L62 28Z" fill="#${d}"/><ellipse cx="50" cy="58" rx="34" ry="32" fill="#${f}"/>
     <path d="M32 78 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0 q4 -4 8 0" stroke="#${l}" stroke-width="2" fill="none"/>
     <circle cx="36" cy="50" r="13" fill="#fff"/><circle cx="64" cy="50" r="13" fill="#fff"/><circle cx="36" cy="50" r="13" fill="none" stroke="#${d}" stroke-width="3"/><circle cx="64" cy="50" r="13" fill="none" stroke="#${d}" stroke-width="3"/>
     ${eye(36, 50, 6.5)}${eye(64, 50, 6.5)}<path d="M45 60 h10 l-5 9z" fill="#f59e0b"/>` },
  { key: 'frog', label: 'צפרדע', fur: '84cc16', bg: 'c1f4c5', draw: (f, l, d) =>
    `<circle cx="31" cy="38" r="14" fill="#${f}"/><circle cx="69" cy="38" r="14" fill="#${f}"/><circle cx="31" cy="38" r="9" fill="#fff"/><circle cx="69" cy="38" r="9" fill="#fff"/>${eye(31, 39, 5.5)}${eye(69, 39, 5.5)}
     <ellipse cx="50" cy="64" rx="38" ry="26" fill="#${f}"/><path d="M24 64 Q50 86 76 64" stroke="#${d}" stroke-width="3" fill="none" stroke-linecap="round"/>
     <circle cx="44" cy="54" r="1.6" fill="#${d}"/><circle cx="56" cy="54" r="1.6" fill="#${d}"/><circle cx="24" cy="70" r="5" fill="#fb7185" opacity=".35"/><circle cx="76" cy="70" r="5" fill="#fb7185" opacity=".35"/>` },
  { key: 'monkey', label: 'קוף', fur: '92400e', bg: 'fde68a', draw: (f, l) =>
    `<circle cx="18" cy="54" r="12" fill="#${f}"/><circle cx="82" cy="54" r="12" fill="#${f}"/><circle cx="18" cy="54" r="6" fill="#fcd9b6"/><circle cx="82" cy="54" r="6" fill="#fcd9b6"/>
     <circle cx="50" cy="54" r="33" fill="#${f}"/><path d="M50 40 Q62 26 70 42 Q80 58 72 72 Q62 88 50 86 Q38 88 28 72 Q20 58 30 42 Q38 26 50 40Z" fill="#fcd9b6"/>
     ${eye(40, 52, 4.6)}${eye(60, 52, 4.6)}<circle cx="47" cy="63" r="1.6" fill="#7c2d12"/><circle cx="53" cy="63" r="1.6" fill="#7c2d12"/><path d="M40 70 q10 9 20 0" stroke="#7c2d12" stroke-width="2.4" fill="none" stroke-linecap="round"/>` },

  { key: 'penguin', label: 'פינגווין', fur: '1f2937', bg: 'b6e3f4', draw: (f) =>
    `<ellipse cx="50" cy="56" rx="34" ry="34" fill="#${f}"/><path d="M50 34 Q66 30 70 48 Q76 70 50 86 Q24 70 30 48 Q34 30 50 34Z" fill="#fff"/>
     ${eye(41, 52, 4.6)}${eye(59, 52, 4.6)}<path d="M44 60 h12 l-6 7z" fill="#f59e0b"/>${cheeks}` },
  { key: 'koala', label: 'קואלה', fur: '9ca3af', bg: 'c1f4c5', draw: (f, l) =>
    `<circle cx="20" cy="38" r="16" fill="#${f}"/><circle cx="80" cy="38" r="16" fill="#${f}"/><circle cx="20" cy="38" r="9" fill="#${l}"/><circle cx="80" cy="38" r="9" fill="#${l}"/>
     <circle cx="50" cy="56" r="31" fill="#${f}"/>${eye(38, 52, 4.4)}${eye(62, 52, 4.4)}<ellipse cx="50" cy="64" rx="8" ry="10" fill="#1f2937"/>${cheeks}` },
  { key: 'mouse', label: 'עכבר', fur: 'a8a29e', bg: 'ffd5dc', draw: (f, l, d) =>
    `<circle cx="24" cy="32" r="17" fill="#${f}"/><circle cx="76" cy="32" r="17" fill="#${f}"/><circle cx="24" cy="32" r="10" fill="#fda4af"/><circle cx="76" cy="32" r="10" fill="#fda4af"/>
     <ellipse cx="50" cy="60" rx="28" ry="27" fill="#${f}"/>${eye(40, 56, 4.4)}${eye(60, 56, 4.4)}<circle cx="50" cy="68" r="4" fill="#fb7185"/>
     <path d="M20 66 h16 M22 73 l14 -3 M80 66 h-16 M78 73 l-14 -3" stroke="#${d}" stroke-width="1.4" stroke-linecap="round"/>` },
  { key: 'pig', label: 'חזיר', fur: 'f9a8d4', bg: 'fce7f3', draw: (f, l, d) =>
    `<path d="M22 40 L20 16 L40 30Z" fill="#${d}"/><path d="M78 40 L80 16 L60 30Z" fill="#${d}"/><circle cx="50" cy="56" r="32" fill="#${f}"/>
     ${eye(38, 50, 4.4)}${eye(62, 50, 4.4)}<ellipse cx="50" cy="66" rx="13" ry="9" fill="#${d}"/><ellipse cx="45" cy="66" rx="2.6" ry="3.6" fill="#9d174d"/><ellipse cx="55" cy="66" rx="2.6" ry="3.6" fill="#9d174d"/>` },
  { key: 'cow', label: 'פרה', fur: '1f2937', bg: 'c1f4c5', draw: (f) =>
    `<path d="M24 30 q-12 -6 -12 -18 q8 6 18 10z" fill="#e7e5e4"/><path d="M76 30 q12 -6 12 -18 q-8 6 -18 10z" fill="#e7e5e4"/>
     <ellipse cx="18" cy="44" rx="10" ry="6" fill="#${f}"/><ellipse cx="82" cy="44" rx="10" ry="6" fill="#${f}"/>
     <ellipse cx="50" cy="54" rx="30" ry="32" fill="#fafafa"/><path d="M28 32 q12 -4 16 8 q-6 12 -18 6z" fill="#${f}"/><path d="M66 46 q10 -6 14 4 q-4 10 -14 4z" fill="#${f}"/>
     ${eye(39, 50, 4.4)}${eye(61, 50, 4.4)}<ellipse cx="50" cy="72" rx="18" ry="12" fill="#fda4af"/><ellipse cx="43" cy="72" rx="2.6" ry="3.4" fill="#9d174d"/><ellipse cx="57" cy="72" rx="2.6" ry="3.4" fill="#9d174d"/>` },
  { key: 'elephant', label: 'פיל', fur: '94a3b8', bg: 'd1d4f9', draw: (f, l, d) =>
    `<ellipse cx="18" cy="52" rx="16" ry="22" fill="#${d}"/><ellipse cx="82" cy="52" rx="16" ry="22" fill="#${d}"/><ellipse cx="18" cy="52" rx="9" ry="14" fill="#fda4af" opacity=".55"/><ellipse cx="82" cy="52" rx="9" ry="14" fill="#fda4af" opacity=".55"/>
     <circle cx="50" cy="50" r="28" fill="#${f}"/><path d="M44 62 Q42 80 50 90 Q56 94 58 86 Q52 80 56 62Z" fill="#${f}"/>
     ${eye(40, 48, 4.4)}${eye(60, 48, 4.4)}${cheeks}` },
  { key: 'octopus', label: 'תמנון', fur: 'ec4899', bg: 'ede9fe', draw: (f, l, d) =>
    `${[18, 32, 46, 60, 74].map((x) => `<path d="M${x} 66 q-4 14 4 24 q6 -10 6 -24z" fill="#${d}"/>`).join('')}
     <ellipse cx="50" cy="46" rx="32" ry="30" fill="#${f}"/><circle cx="34" cy="30" r="4" fill="#${l}"/><circle cx="66" cy="26" r="3" fill="#${l}"/>
     ${eye(40, 48, 5.4)}${eye(60, 48, 5.4)}${smile(d)}<circle cx="30" cy="60" r="5" fill="#fb7185" opacity=".4"/><circle cx="70" cy="60" r="5" fill="#fb7185" opacity=".4"/>` },
  { key: 'croc', label: 'תנין', fur: '15803d', bg: 'fef9c3', draw: (f, l, d) =>
    `<circle cx="34" cy="30" r="11" fill="#${f}"/><circle cx="66" cy="30" r="11" fill="#${f}"/><circle cx="34" cy="30" r="6" fill="#facc15"/><circle cx="66" cy="30" r="6" fill="#facc15"/><rect x="33" y="26" width="2.4" height="8" rx="1.2" fill="#111"/><rect x="65" y="26" width="2.4" height="8" rx="1.2" fill="#111"/>
     <path d="M14 44 Q50 32 86 44 L88 76 Q50 92 12 76Z" fill="#${f}"/>${angry(30)}
     <path d="M14 62 Q50 72 86 62" stroke="#${d}" stroke-width="3" fill="none"/><path d="M20 63 l4 6 l4 -5 l4 6 l4 -5 l4 6 l4 -5 l4 6 l4 -5 l4 6 l4 -5 l4 6 l4 -5 l4 6 l4 -6" fill="#fff" stroke="#fff" stroke-width="1"/>
     <circle cx="44" cy="46" r="2" fill="#${d}"/><circle cx="56" cy="46" r="2" fill="#${d}"/>` },
  { key: 'unicorn', label: 'חד־קרן', fur: 'fafafa', bg: 'fce7f3', draw: (f) =>
    `<path d="M44 26 L50 0 L56 26Z" fill="#facc15"/><path d="M45 20 l10 -3 M46 13 l8 -2" stroke="#d97706" stroke-width="1.6"/>
     <path d="M24 34 L26 16 L40 30Z" fill="#${f}"/><path d="M76 34 L74 16 L60 30Z" fill="#${f}"/>
     <path d="M20 40 Q16 60 22 80 Q30 50 34 36Z" fill="#ec4899"/><path d="M26 34 Q24 56 30 74 Q36 46 40 32Z" fill="#8b5cf6"/>
     <ellipse cx="54" cy="58" rx="30" ry="31" fill="#${f}"/><ellipse cx="56" cy="76" rx="18" ry="12" fill="#fbcfe8"/>
     ${eye(44, 54)}${eye(66, 54)}<circle cx="50" cy="76" r="1.8" fill="#9d174d"/><circle cx="62" cy="76" r="1.8" fill="#9d174d"/><circle cx="36" cy="66" r="5" fill="#fb7185" opacity=".35"/>` },
  { key: 'hedgehog', label: 'קיפוד', fur: '78350f', bg: 'ffdfbf', draw: (f, l, d) =>
    `${Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; const x = 50 + Math.cos(a) * 36, y = 58 + Math.sin(a) * 36; return `<path d="M${50 + Math.cos(a - 0.2) * 26} ${58 + Math.sin(a - 0.2) * 26} L${x} ${y} L${50 + Math.cos(a + 0.2) * 26} ${58 + Math.sin(a + 0.2) * 26}Z" fill="#${d}"/>`; }).join('')}
     <ellipse cx="50" cy="58" rx="32" ry="30" fill="#${f}"/><ellipse cx="50" cy="66" rx="24" ry="22" fill="#fcd9b6"/>
     ${eye(41, 60, 4.2)}${eye(59, 60, 4.2)}<circle cx="50" cy="70" r="3.6" fill="#1f2937"/>${cheeks}` },
  { key: 'chick', label: 'אפרוח', fur: 'facc15', bg: 'b6e3f4', draw: (f, l, d) =>
    `<path d="M48 24 q-4 -12 2 -16 q2 8 6 6 q-2 6 -8 10z" fill="#${f}"/><circle cx="50" cy="58" r="32" fill="#${f}"/>
     ${eye(40, 54, 4.6)}${eye(60, 54, 4.6)}<path d="M44 62 h12 l-6 6z" fill="#f97316"/><path d="M44 68 h12 l-6 4z" fill="#ea580c"/>${cheeks}` },
  { key: 'raccoon', label: 'דביבון', fur: '6b7280', bg: 'e0e7ff', draw: (f, l, d) =>
    `<path d="M20 44 L22 14 L42 30Z" fill="#${f}"/><path d="M80 44 L78 14 L58 30Z" fill="#${f}"/><path d="M25 38 L26 22 L36 30Z" fill="#1f2937"/><path d="M75 38 L74 22 L64 30Z" fill="#1f2937"/>
     <ellipse cx="50" cy="58" rx="34" ry="30" fill="#${f}"/><path d="M14 54 Q30 40 50 54 Q70 40 86 54 Q70 66 50 58 Q30 66 14 54Z" fill="#1f2937"/>
     <circle cx="37" cy="53" r="4.6" fill="#fff"/><circle cx="63" cy="53" r="4.6" fill="#fff"/><circle cx="37.6" cy="53.4" r="2.6" fill="#111"/><circle cx="62.4" cy="53.4" r="2.6" fill="#111"/>
     <ellipse cx="50" cy="72" rx="13" ry="10" fill="#${l}"/><ellipse cx="50" cy="68" rx="4.6" ry="3.2" fill="#111827"/>${smile('1f2937')}` },
];


// ---- דמויות מקוריות (ציור שלנו). f = צבע התחפושת, k = צבע עור ----
const face = (k: string, y = 56, r = 25) => `<circle cx="50" cy="${y}" r="${r}" fill="#${k}"/>`;
const eyes2 = (y: number) => `${eye(41, y, 4)}${eye(59, y, 4)}`;
const grin = (y: number) => `<path d="M42 ${y} q8 7 16 0" stroke="#7c2d12" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
type CDraw = (f: string, k: string, l: string, d: string) => string;
export const CHARS: { key: string; label: string; fur: string; skin: string; bg: string; draw: CDraw }[] = [
  { key: 'astronaut', label: 'אסטרונאוט', fur: '3b82f6', skin: 'edb98a', bg: '1e3a8a', draw: (f, k) =>
    `<circle cx="20" cy="20" r="1.4" fill="#fff"/><circle cx="84" cy="14" r="1.2" fill="#fff"/><circle cx="88" cy="70" r="1.4" fill="#fff"/><circle cx="10" cy="62" r="1" fill="#fff"/>
     <path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#e5e7eb"/><rect x="40" y="86" width="20" height="8" rx="2" fill="#${f}"/>
     <circle cx="50" cy="50" r="34" fill="#f3f4f6"/><circle cx="50" cy="52" r="26" fill="#${f}"/><circle cx="50" cy="54" r="20" fill="#${k}"/>${eyes2(52)}${grin(60)}
     <path d="M32 38 q6 -8 16 -8" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/><rect x="47" y="10" width="6" height="8" rx="2" fill="#9ca3af"/><circle cx="50" cy="9" r="3.4" fill="#ef4444"/>` },
  { key: 'ninja', label: 'נינג׳ה', fur: '111827', skin: 'd8a070', bg: 'fecaca', draw: (f, k) =>
    `<path d="M70 40 q18 -4 24 8 q-14 -2 -20 2z" fill="#${f}"/><path d="M70 46 q16 6 18 20 q-10 -10 -20 -12z" fill="#${f}"/>
     <path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#${f}"/><circle cx="50" cy="52" r="30" fill="#${f}"/>
     <rect x="24" y="44" width="52" height="16" rx="8" fill="#${k}"/>${angry(50)}<circle cx="40" cy="53" r="3.6" fill="#111827"/><circle cx="60" cy="53" r="3.6" fill="#111827"/>
     <rect x="20" y="38" width="60" height="5" fill="#ef4444"/>` },
  { key: 'pirate', label: 'פיראט', fur: 'dc2626', skin: 'c68642', bg: 'b6e3f4', draw: (f, k) =>
    `<path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#1f2937"/><path d="M44 80 l6 10 l6 -10z" fill="#fff"/>${face(k, 56, 26)}
     <path d="M22 48 Q24 22 50 22 Q76 22 78 48 Z" fill="#${f}"/><circle cx="34" cy="34" r="2.4" fill="#fff"/><circle cx="50" cy="30" r="2.4" fill="#fff"/><circle cx="64" cy="36" r="2.4" fill="#fff"/>
     <path d="M76 44 q12 4 10 16 q-6 -8 -12 -8z" fill="#${f}"/><path d="M24 50 L76 40" stroke="#111" stroke-width="2"/><ellipse cx="60" cy="53" rx="7" ry="6" fill="#111"/>${eye(41, 54, 4)}
     <path d="M38 66 q12 9 24 0" fill="#7c2d12"/><rect x="52" y="66" width="4" height="4" fill="#facc15"/><path d="M30 64 q20 26 40 0 q-4 18 -20 18 q-16 0 -20 -18z" fill="#3b2416" opacity=".85"/>` },
  { key: 'wizard', label: 'קוסם', fur: '6d28d9', skin: 'f5c9a0', bg: 'ede9fe', draw: (f, k) =>
    `<path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#${f}"/>${face(k, 58, 22)}
     <path d="M28 78 Q50 108 72 78 Q66 66 50 70 Q34 66 28 78Z" fill="#f5f5f4"/><path d="M42 66 q8 4 16 0" stroke="#d6d3d1" stroke-width="5" stroke-linecap="round"/>
     ${eyes2(56)}<path d="M18 44 L50 2 L82 44 Q50 52 18 44Z" fill="#${f}"/><path d="M18 44 Q50 52 82 44 Q84 48 82 50 Q50 58 18 50 Q16 48 18 44Z" fill="#facc15"/>
     <path d="M48 22 l2 -5 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3z" fill="#facc15"/><circle cx="62" cy="34" r="2" fill="#fff"/><circle cx="38" cy="38" r="1.6" fill="#fff"/>` },
  { key: 'hero', label: 'גיבור־על', fur: 'ef4444', skin: '8d5524', bg: 'fde68a', draw: (f, k) =>
    `<path d="M14 100 Q18 74 50 76 Q82 74 86 100Z" fill="#${f}"/><path d="M30 100 Q34 82 50 82 Q66 82 70 100Z" fill="#1d4ed8"/>
     <path d="M44 88 l6 -6 l6 6 l-6 8z" fill="#facc15"/>${face(k, 52, 25)}<path d="M25 46 Q26 24 50 24 Q74 24 75 46 Q66 34 50 36 Q34 34 25 46Z" fill="#111827"/>
     <path d="M24 46 Q50 38 76 46 L74 56 Q50 50 26 56Z" fill="#${f}"/><ellipse cx="40" cy="50" rx="5" ry="3.4" fill="#fff"/><ellipse cx="60" cy="50" rx="5" ry="3.4" fill="#fff"/>
     <circle cx="40" cy="50" r="2" fill="#111"/><circle cx="60" cy="50" r="2" fill="#111"/>${grin(62)}` },
  { key: 'princess', label: 'נסיכה', fur: '7c3aed', skin: 'ffdbb4', bg: 'fce7f3', draw: (f, k) =>
    `<path d="M22 100 Q22 82 50 82 Q78 82 78 100Z" fill="#ec4899"/><path d="M18 56 Q16 90 30 96 L30 50Z" fill="#${f}"/><path d="M82 56 Q84 90 70 96 L70 50Z" fill="#${f}"/>
     ${face(k, 56, 24)}<path d="M26 52 Q26 28 50 28 Q74 28 74 52 Q66 38 50 38 Q34 38 26 52Z" fill="#${f}"/>
     <path d="M34 30 L36 14 L43 24 L50 10 L57 24 L64 14 L66 30Z" fill="#facc15"/><circle cx="50" cy="20" r="2.4" fill="#ec4899"/>
     ${eyes2(56)}<path d="M44 64 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="35" cy="63" r="4" fill="#fb7185" opacity=".4"/><circle cx="65" cy="63" r="4" fill="#fb7185" opacity=".4"/>` },
  { key: 'chef', label: 'שף', fur: 'ef4444', skin: 'edb98a', bg: 'fef3c7', draw: (f, k) =>
    `<path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#fafafa"/><path d="M38 80 L50 92 L62 80Z" fill="#${f}"/>${face(k, 58, 23)}
     <circle cx="34" cy="20" r="12" fill="#fff"/><circle cx="50" cy="14" r="14" fill="#fff"/><circle cx="66" cy="20" r="12" fill="#fff"/><rect x="30" y="22" width="40" height="18" fill="#fff"/><rect x="30" y="36" width="40" height="5" fill="#e5e7eb"/>
     ${eyes2(56)}<path d="M36 66 q7 -6 14 0 q7 -6 14 0 q-7 4 -14 0 q-7 4 -14 0z" fill="#3b2416"/>${grin(70)}` },
  { key: 'alien', label: 'חייזר', fur: '22c55e', skin: '22c55e', bg: '111827', draw: (f, k, l, d) =>
    `<circle cx="18" cy="24" r="1.4" fill="#fff"/><circle cx="82" cy="18" r="1.2" fill="#fff"/><circle cx="86" cy="80" r="1.4" fill="#fff"/>
     <path d="M36 22 L30 6" stroke="#${d}" stroke-width="2.4"/><circle cx="30" cy="6" r="3.6" fill="#facc15"/><path d="M64 22 L70 6" stroke="#${d}" stroke-width="2.4"/><circle cx="70" cy="6" r="3.6" fill="#facc15"/>
     <path d="M50 18 Q86 18 82 56 Q78 86 50 92 Q22 86 18 56 Q14 18 50 18Z" fill="#${f}"/>
     <ellipse cx="36" cy="52" rx="10" ry="14" transform="rotate(-20 36 52)" fill="#111827"/><ellipse cx="64" cy="52" rx="10" ry="14" transform="rotate(20 64 52)" fill="#111827"/>
     <circle cx="33" cy="46" r="3" fill="#fff"/><circle cx="61" cy="46" r="3" fill="#fff"/><path d="M44 76 q6 4 12 0" stroke="#${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` },
  { key: 'monster', label: 'מפלצת', fur: '8b5cf6', skin: '8b5cf6', bg: 'c1f4c5', draw: (f, k, l, d) =>
    `<path d="M26 30 L20 8 L38 24Z" fill="#fef3c7"/><path d="M74 30 L80 8 L62 24Z" fill="#fef3c7"/>
     <path d="M14 56 Q12 22 50 22 Q88 22 86 56 L90 90 L78 84 L70 92 L60 84 L50 92 L40 84 L30 92 L22 84 L10 90Z" fill="#${f}"/>
     <circle cx="50" cy="46" r="15" fill="#fff"/><circle cx="50" cy="48" r="8" fill="#16a34a"/><circle cx="50" cy="48" r="4" fill="#111"/><circle cx="53" cy="45" r="2" fill="#fff"/>
     <path d="M28 70 Q50 84 72 70 Q70 80 50 82 Q30 80 28 70Z" fill="#3b0764"/><path d="M32 71 l4 6 l4 -4 l4 6 l4 -4 l4 6 l4 -4 l4 6 l4 -6" fill="#fff"/>` },
  { key: 'ghost', label: 'רוח רפאים', fur: 'f8fafc', skin: 'f8fafc', bg: '312e81', draw: (f) =>
    `<path d="M20 90 L20 50 Q20 16 50 16 Q80 16 80 50 L80 90 L72 82 L64 90 L56 82 L50 90 L44 82 L36 90 L28 82Z" fill="#${f}"/>
     <ellipse cx="40" cy="48" rx="6" ry="8" fill="#111827"/><ellipse cx="60" cy="48" rx="6" ry="8" fill="#111827"/><circle cx="42" cy="45" r="2" fill="#fff"/><circle cx="62" cy="45" r="2" fill="#fff"/>
     <ellipse cx="50" cy="66" rx="6" ry="7" fill="#111827"/><circle cx="32" cy="60" r="5" fill="#fb7185" opacity=".45"/><circle cx="68" cy="60" r="5" fill="#fb7185" opacity=".45"/>` },
  { key: 'vampire', label: 'ערפד', fur: 'b91c1c', skin: 'e7e5e4', bg: '1f2937', draw: (f, k) =>
    `<path d="M8 100 L20 66 L50 82 L80 66 L92 100Z" fill="#${f}"/><path d="M20 66 L32 100 L50 82 L68 100 L80 66 L50 82Z" fill="#111827"/>${face(k, 52, 25)}
     <path d="M25 50 Q24 22 50 24 Q76 22 75 50 Q68 36 56 34 L50 44 L44 34 Q32 36 25 50Z" fill="#111827"/>
     ${angry(50)}<circle cx="41" cy="54" r="3.6" fill="#dc2626"/><circle cx="59" cy="54" r="3.6" fill="#dc2626"/>
     <path d="M40 64 q10 6 20 0" stroke="#7f1d1d" stroke-width="2.4" fill="none"/><path d="M43 65 l2 6 l2 -5 M53 66 l2 5 l2 -6" fill="#fff" stroke="#fff"/>` },
  { key: 'robot', label: 'רובוט', fur: '0ea5e9', skin: '0ea5e9', bg: 'fef3c7', draw: (f, k, l, d) =>
    `<rect x="47" y="8" width="6" height="12" fill="#${d}"/><circle cx="50" cy="8" r="5" fill="#ef4444"/><rect x="10" y="44" width="8" height="18" rx="3" fill="#${d}"/><rect x="82" y="44" width="8" height="18" rx="3" fill="#${d}"/>
     <rect x="18" y="20" width="64" height="62" rx="16" fill="#${f}"/><rect x="26" y="32" width="48" height="26" rx="10" fill="#0f172a"/>
     <circle cx="40" cy="45" r="6" fill="#22d3ee"/><circle cx="60" cy="45" r="6" fill="#22d3ee"/><circle cx="42" cy="43" r="2" fill="#fff"/><circle cx="62" cy="43" r="2" fill="#fff"/>
     <rect x="34" y="66" width="32" height="8" rx="4" fill="#${l}"/><path d="M42 66 v8 M50 66 v8 M58 66 v8" stroke="#${d}" stroke-width="1.6"/>` },

  // ---- טיפוסים מהחברה הישראלית ----
  { key: 'rabbi', label: 'רב', fur: 'd6d3d1', skin: 'f5c9a0', bg: 'fde68a', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#111827"/><path d="M42 78 L50 92 L58 78Z" fill="#fff"/>${face(k, 54, 23)}
     <path d="M27 50 q-7 8 0 14 q-7 6 0 13" stroke="#${f}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M73 50 q7 8 0 14 q7 6 0 13" stroke="#${f}" stroke-width="4" fill="none" stroke-linecap="round"/>
     <path d="M29 58 Q30 96 50 98 Q70 96 71 58 Q64 70 50 70 Q36 70 29 58Z" fill="#${f}"/><path d="M40 65 q10 -6 20 0 q-10 4 -20 0z" fill="#${f}"/>${eyes2(52)}
     <ellipse cx="50" cy="35" rx="35" ry="7" fill="#111827"/><path d="M30 35 Q30 10 50 10 Q70 10 70 35Z" fill="#111827"/><rect x="30" y="29" width="40" height="5" fill="#374151"/>` },
  { key: 'tichel', label: 'מטפחת', fur: 'db2777', skin: 'edb98a', bg: 'ede9fe', draw: (f, k, l, d) =>
    `<path d="M20 100 Q22 80 50 80 Q78 80 80 100Z" fill="#${d}"/><path d="M20 62 Q16 18 50 16 Q84 18 80 62 Q82 86 66 88 L34 88 Q18 86 20 62Z" fill="#${f}"/>
     ${face(k, 57, 21)}<path d="M27 52 Q28 28 50 28 Q72 28 73 52 Q66 40 50 39 Q34 40 27 52Z" fill="#${f}"/>
     <circle cx="38" cy="24" r="2.2" fill="#${l}"/><circle cx="50" cy="21" r="2.2" fill="#${l}"/><circle cx="62" cy="24" r="2.2" fill="#${l}"/><circle cx="78" cy="40" r="7" fill="#${d}"/>
     ${eyes2(56)}<path d="M44 64 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="36" cy="63" r="4" fill="#fb7185" opacity=".4"/><circle cx="64" cy="63" r="4" fill="#fb7185" opacity=".4"/>` },
  { key: 'snood', label: 'מטפחת קשורה', fur: '0d9488', skin: 'f5c9a0', bg: 'ccfbf1', draw: (f, k, l, d) =>
    `<path d="M18 100 Q22 80 50 80 Q78 80 82 100Z" fill="#${d}"/><path d="M29 54 Q26 74 32 87 Q39 90 44 85 L56 85 Q61 90 68 87 Q74 74 71 54Z" fill="#5b3a1e"/><rect x="44" y="72" width="12" height="11" fill="#${k}"/>
     <circle cx="28" cy="60" r="5" fill="#${k}"/><circle cx="72" cy="60" r="5" fill="#${k}"/><circle cx="28" cy="66" r="2" fill="#facc15"/><circle cx="72" cy="66" r="2" fill="#facc15"/>
     ${face(k, 58, 22)}
     <path d="M30 47 Q38 41 50 43 Q62 41 70 47 L70 52 Q60 45 50 48 Q40 45 30 52Z" fill="#5b3a1e"/>
     <path d="M32 48 Q29.5 56 31.5 63 Q33 68 30.5 73" stroke="#5b3a1e" stroke-width="2.4" fill="none" stroke-linecap="round"/>
     <path d="M68 48 Q70.5 56 68.5 63 Q67 68 69.5 73" stroke="#5b3a1e" stroke-width="2.4" fill="none" stroke-linecap="round"/>
     <path d="M27 49 Q25 20 50 19 Q75 20 73 49 Q63 39 50 40 Q37 39 27 49Z" fill="#${f}"/>
     <path d="M27 49 Q37 39 50 40 Q63 39 73 49" stroke="#${l}" stroke-width="3" fill="none"/>
     <circle cx="38" cy="30" r="2" fill="#${l}"/><circle cx="50" cy="26" r="2" fill="#${l}"/><circle cx="62" cy="30" r="2" fill="#${l}"/><circle cx="44" cy="35" r="1.6" fill="#${l}"/><circle cx="56" cy="35" r="1.6" fill="#${l}"/>
     <path d="M50 20 q-15 -13 -20 0 q11 3 20 0z M50 20 q15 -13 20 0 q-11 3 -20 0z" fill="#${f}"/><ellipse cx="50" cy="19" rx="6" ry="5" fill="#${d}"/>
     ${eyes2(57)}<path d="M44 66 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="36" cy="64" r="4" fill="#fb7185" opacity=".4"/><circle cx="64" cy="64" r="4" fill="#fb7185" opacity=".4"/>` },
  { key: 'hatwig', label: 'פאה וכובע', fur: '1e3a8a', skin: 'ffdbb4', bg: 'e0e7ff', draw: (f, k, l, d) =>
    `<path d="M24 50 Q18 80 24 92 L38 92 L38 60Z" fill="#7c4a1e"/><path d="M76 50 Q82 80 76 92 L62 92 L62 60Z" fill="#7c4a1e"/>
     <path d="M20 100 Q22 82 50 82 Q78 82 80 100Z" fill="#${f}"/><path d="M42 82 L50 90 L58 82Z" fill="#fff"/><rect x="44" y="72" width="12" height="11" fill="#${k}"/>
     ${face(k, 58, 22)}
     <path d="M27 56 Q26 36 50 36 Q74 36 73 56 Q68 44 56 44 Q46 50 36 46 Q30 50 27 56Z" fill="#7c4a1e"/>
     <ellipse cx="50" cy="38" rx="36" ry="7" fill="#${d}"/><path d="M28 38 Q28 14 50 14 Q72 14 72 38Z" fill="#${f}"/><rect x="28" y="31" width="44" height="5" fill="#${l}"/>
     ${eyes2(57)}<path d="M44 66 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="36" cy="64" r="4" fill="#fb7185" opacity=".4"/><circle cx="64" cy="64" r="4" fill="#fb7185" opacity=".4"/>` },
  { key: 'hijab', label: 'חיג׳אב', fur: '7c3aed', skin: 'd8a070', bg: 'fef3c7', draw: (f, k, l, d) =>
    `<path d="M14 100 Q16 72 50 72 Q84 72 86 100Z" fill="#${f}"/><path d="M18 62 Q12 16 50 14 Q88 16 82 62 Q80 84 50 88 Q20 84 18 62Z" fill="#${f}"/>
     <ellipse cx="50" cy="56" rx="20" ry="23" fill="#${k}"/><path d="M30 46 Q32 30 50 30 Q68 30 70 46" stroke="#${l}" stroke-width="3" fill="none"/>
     ${eyes2(54)}<path d="M33 49 q7 -4 13 0 M54 49 q7 -4 13 0" stroke="#3b2416" stroke-width="2" fill="none" stroke-linecap="round"/>
     <path d="M44 66 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="37" cy="63" r="4" fill="#fb7185" opacity=".35"/><circle cx="63" cy="63" r="4" fill="#fb7185" opacity=".35"/>
     <circle cx="70" cy="80" r="3" fill="#${l}"/>` },
  { key: 'professor', label: 'פרופסור', fur: 'dc2626', skin: 'ffdbb4', bg: 'b6e3f4', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#92400e"/><path d="M40 78 L50 94 L60 78Z" fill="#fff"/><path d="M40 84 l10 4 l10 -4 v8 l-10 -4 l-10 4z" fill="#${f}"/>
     ${face(k, 54, 24)}<circle cx="27" cy="44" r="9" fill="#e5e7eb"/><circle cx="23" cy="54" r="8" fill="#e5e7eb"/><circle cx="73" cy="44" r="9" fill="#e5e7eb"/><circle cx="77" cy="54" r="8" fill="#e5e7eb"/><circle cx="30" cy="36" r="6" fill="#e5e7eb"/><circle cx="70" cy="36" r="6" fill="#e5e7eb"/>
     <path d="M34 44 q7 -5 13 0 M53 44 q7 -5 13 0" stroke="#e5e7eb" stroke-width="3.4" fill="none" stroke-linecap="round"/>
     ${eyes2(52)}<circle cx="41" cy="52" r="7.5" fill="none" stroke="#111827" stroke-width="2"/><circle cx="59" cy="52" r="7.5" fill="none" stroke="#111827" stroke-width="2"/><path d="M48.5 52 h3" stroke="#111827" stroke-width="2"/>
     <path d="M38 64 q12 -6 24 0 q-12 5 -24 0z" fill="#e5e7eb"/>` },
  { key: 'doctor', label: 'רופאה', fur: '14b8a6', skin: 'a0642d', bg: 'c1f4c5', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#fafafa"/><path d="M40 78 L50 92 L60 78Z" fill="#${f}"/>
     <path d="M34 80 Q32 98 50 98 Q68 98 66 80" stroke="#374151" stroke-width="3" fill="none"/><circle cx="50" cy="97" r="3.6" fill="#9ca3af"/>
     <path d="M24 66 Q20 40 28 32 L30 70Z" fill="#3b2416"/><path d="M76 66 Q80 40 72 32 L70 70Z" fill="#3b2416"/>${face(k, 55, 23)}
     <path d="M25 50 Q25 22 50 22 Q75 22 75 50 Q75 42 50 40 Q25 42 25 50Z" fill="#${f}"/><circle cx="40" cy="30" r="1.6" fill="#fff"/><circle cx="56" cy="28" r="1.6" fill="#fff"/>
     ${eyes2(55)}${grin(64)}` },
  { key: 'soldier', label: 'חייל', fur: '7c2d12', skin: 'd8a070', bg: 'fef3c7', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#4d5d3a"/><path d="M38 78 L50 88 L62 78 L58 76 L50 82 L42 76Z" fill="#3f4c2f"/><rect x="62" y="86" width="12" height="7" rx="1" fill="#3f4c2f"/>
     ${face(k, 56, 23)}<path d="M28 50 Q28 34 50 34 Q72 34 72 50 Q66 42 50 42 Q34 42 28 50Z" fill="#1f2937"/>
     <path d="M22 44 Q24 22 54 24 Q82 26 78 40 Q60 46 22 44Z" fill="#${f}"/><circle cx="33" cy="38" r="3.6" fill="#facc15"/>${eyes2(56)}${grin(65)}` },
  { key: 'grandma', label: 'סבתא', fur: 'a855f7', skin: 'f5c9a0', bg: 'ffd5dc', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#${f}"/><path d="M40 78 L50 90 L60 78Z" fill="#fff"/><circle cx="44" cy="90" r="1.6" fill="#fde68a"/><circle cx="56" cy="90" r="1.6" fill="#fde68a"/>
     <circle cx="50" cy="22" r="11" fill="#d1d5db"/>${face(k, 56, 23)}<path d="M26 54 Q24 30 50 30 Q76 30 74 54 Q70 40 50 39 Q30 40 26 54Z" fill="#d1d5db"/>
     ${eyes2(55)}<path d="M32 50 q9 -6 17 2 M51 52 q8 -8 17 -2" stroke="#7c3aed" stroke-width="2.2" fill="none"/>
     <circle cx="27" cy="62" r="2.6" fill="#fff"/><circle cx="73" cy="62" r="2.6" fill="#fff"/><path d="M43 65 q7 6 14 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/>${cheeks}` },
  { key: 'saba', label: 'סבא בכובע טמבל', fur: '60a5fa', skin: 'edb98a', bg: 'fef3c7', draw: (f, k, l, d) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#e7e5e4"/><path d="M42 78 L50 88 L58 78Z" fill="#a8a29e"/>
     <circle cx="26" cy="58" r="5" fill="#${k}"/><circle cx="74" cy="58" r="5" fill="#${k}"/>${face(k, 57, 23)}
     <path d="M22 46 Q20 14 50 12 Q80 14 78 46 Q50 38 22 46Z" fill="#${f}"/><path d="M50 12 Q46 28 50 40 M36 16 Q38 30 36 42 M64 16 Q62 30 64 42" stroke="#${d}" stroke-width="1.4" fill="none"/>
     ${eyes2(56)}<path d="M38 66 q12 -7 24 0 q-12 5 -24 0z" fill="#f5f5f4"/><path d="M44 72 q6 3 12 0" stroke="#7c2d12" stroke-width="2" fill="none"/>` },
  { key: 'firefighter', label: 'כבאי', fur: 'dc2626', skin: '8d5524', bg: 'ffdfbf', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#111827"/><rect x="18" y="90" width="64" height="5" fill="#facc15"/>${face(k, 58, 22)}
     <ellipse cx="50" cy="44" rx="36" ry="8" fill="#${f}"/><path d="M28 44 Q28 16 50 16 Q72 16 72 44Z" fill="#${f}"/><path d="M50 16 v28" stroke="#7f1d1d" stroke-width="3"/>
     <path d="M42 26 h16 v12 l-8 5 l-8 -5z" fill="#facc15"/>${eyes2(57)}${grin(66)}` },
  { key: 'pilot', label: 'טייסת', fur: '78350f', skin: 'ffdbb4', bg: 'b6e3f4', draw: (f, k, l, d) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#${f}"/><path d="M26 82 Q36 76 50 80 Q64 76 74 82 Q64 90 50 86 Q36 90 26 82Z" fill="#f5f5f4"/>
     <path d="M30 70 Q28 88 40 92 L40 70Z" fill="#e8c15a"/><path d="M70 70 Q72 88 60 92 L60 70Z" fill="#e8c15a"/>${face(k, 57, 22)}
     <path d="M26 58 Q24 22 50 22 Q76 22 74 58 L68 58 Q68 40 50 40 Q32 40 32 58Z" fill="#${f}"/>
     <circle cx="40" cy="36" r="7" fill="#7dd3fc" stroke="#${d}" stroke-width="2.4"/><circle cx="60" cy="36" r="7" fill="#7dd3fc" stroke="#${d}" stroke-width="2.4"/><path d="M47 36 h6" stroke="#${d}" stroke-width="2.4"/>
     ${eyes2(57)}<path d="M44 65 q6 5 12 0" stroke="#be185d" stroke-width="2.4" fill="none" stroke-linecap="round"/>` },
  { key: 'dj', label: 'די־ג׳יי', fur: 'ec4899', skin: '6b3f1f', bg: '111827', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#312e81"/><path d="M40 80 Q50 90 60 80" stroke="#a5b4fc" stroke-width="3" fill="none"/>
     <path d="M26 50 Q24 18 50 18 Q76 18 74 50 Q70 30 50 30 Q30 30 26 50Z" fill="#a855f7"/>${face(k, 56, 23)}
     <path d="M22 54 Q22 12 50 12 Q78 12 78 54" stroke="#${f}" stroke-width="6" fill="none"/><rect x="16" y="46" width="12" height="20" rx="5" fill="#${f}"/><rect x="72" y="46" width="12" height="20" rx="5" fill="#${f}"/>
     <rect x="33" y="48" width="14" height="8" rx="3" fill="#111827"/><rect x="53" y="48" width="14" height="8" rx="3" fill="#111827"/><path d="M47 51 h6" stroke="#111827" stroke-width="2"/>${grin(66)}
     <path d="M84 20 q4 -6 8 0 M8 30 q4 -6 8 0" stroke="#22d3ee" stroke-width="2" fill="none"/>` },
  { key: 'footballer', label: 'כדורגלנית', fur: '16a34a', skin: 'c68642', bg: 'c1f4c5', draw: (f, k) =>
    `<path d="M16 100 Q20 78 50 78 Q80 78 84 100Z" fill="#${f}"/><text x="50" y="98" font-size="14" font-family="Arial" font-weight="bold" fill="#fff" text-anchor="middle">10</text>
     <path d="M70 40 Q86 46 82 70 Q76 56 68 52Z" fill="#3b2416"/>${face(k, 56, 23)}<path d="M26 50 Q24 26 50 26 Q76 26 74 50 Q66 36 50 36 Q34 36 26 50Z" fill="#3b2416"/>
     <rect x="26" y="40" width="48" height="6" rx="3" fill="#fff"/>${eyes2(55)}${grin(64)}<circle cx="86" cy="86" r="9" fill="#fff" stroke="#111" stroke-width="1.4"/><path d="M86 81 l4 3 l-1.6 4.6 h-4.8 l-1.6 -4.6z" fill="#111"/>` },
];


// ---- "מהסופר": אוכל חמוד, רק אצלנו ----
const happy = (y: number, x1 = 42, x2 = 58) => `${eye(x1, y, 4.2)}${eye(x2, y, 4.2)}<path d="M${x1 + 3} ${y + 8} q5 5 10 0" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="${x1 - 6}" cy="${y + 7}" r="3.6" fill="#fb7185" opacity=".45"/><circle cx="${x2 + 6}" cy="${y + 7}" r="3.6" fill="#fb7185" opacity=".45"/>`;
export const FOOD: { key: string; label: string; fur: string; bg: string; draw: Draw }[] = [
  { key: 'avocado', label: 'אבוקדו', fur: '4d7c0f', bg: 'fef9c3', draw: (f) =>
    `<path d="M50 8 Q76 10 82 52 Q88 94 50 94 Q12 94 18 52 Q24 10 50 8Z" fill="#${f}"/><path d="M50 16 Q70 20 74 54 Q78 86 50 86 Q22 86 26 54 Q30 20 50 16Z" fill="#d9f99d"/>
     <circle cx="50" cy="66" r="13" fill="#92400e"/><circle cx="45" cy="61" r="3.4" fill="#b45309"/>${happy(40)}` },
  { key: 'tomato', label: 'עגבנייה', fur: 'ef4444', bg: 'dcfce7', draw: (f, l) =>
    `<circle cx="50" cy="56" r="34" fill="#${f}"/><ellipse cx="36" cy="40" rx="8" ry="5" fill="#${l}" opacity=".6"/>
     <path d="M50 26 l-14 -6 l10 10 l-12 4 l14 2 l2 10 l2 -10 l14 -2 l-12 -4 l10 -10z" fill="#16a34a"/><rect x="48" y="12" width="4" height="12" rx="2" fill="#15803d"/>${happy(56)}` },
  { key: 'milk', label: 'קרטון חלב', fur: '3b82f6', bg: 'e0f2fe', draw: (f) =>
    `<path d="M28 30 L50 12 L72 30Z" fill="#e5e7eb"/><rect x="44" y="6" width="12" height="9" rx="2" fill="#${f}"/><rect x="28" y="30" width="44" height="62" rx="4" fill="#fafafa"/>
     <rect x="28" y="66" width="44" height="18" fill="#${f}"/><path d="M50 70 q-5 6 0 10 q5 -4 0 -10z" fill="#fff"/>${happy(46)}` },
  { key: 'banana', label: 'בננה', fur: 'facc15', bg: 'ede9fe', draw: (f, l, d) =>
    `<path d="M22 22 Q14 70 50 86 Q78 96 88 74 Q60 82 44 60 Q32 42 34 20Z" fill="#${f}"/><path d="M22 22 l2 -8 l10 2 l0 4z" fill="#78350f"/><circle cx="88" cy="74" r="3" fill="#78350f"/>
     <path d="M30 30 Q28 60 54 78" stroke="#${d}" stroke-width="1.6" fill="none" opacity=".6"/>${happy(58, 40, 54)}` },
  { key: 'falafel', label: 'פלאפל', fur: 'e8c15a', bg: 'ffdfbf', draw: (f, l, d) =>
    `<circle cx="34" cy="34" r="11" fill="#92400e"/><circle cx="54" cy="28" r="11" fill="#a16207"/><circle cx="70" cy="38" r="10" fill="#92400e"/><path d="M26 40 q8 -6 16 0 q8 -6 16 0 q8 -6 16 0" stroke="#16a34a" stroke-width="4" fill="none"/>
     <path d="M16 44 Q50 36 84 44 Q86 92 50 94 Q14 92 16 44Z" fill="#${f}"/><path d="M16 44 Q50 52 84 44" stroke="#${d}" stroke-width="2" fill="none"/>${happy(66)}` },
  { key: 'egg', label: 'ביצת עין', fur: 'f59e0b', bg: 'b6e3f4', draw: (f, l) =>
    `<path d="M50 12 Q76 10 84 34 Q96 58 78 78 Q62 96 38 88 Q10 80 12 52 Q14 22 50 12Z" fill="#fff"/><circle cx="50" cy="52" r="22" fill="#${f}"/><ellipse cx="42" cy="42" rx="6" ry="4" fill="#${l}"/>${happy(50)}` },
  { key: 'strawberry', label: 'תות', fur: 'e11d48', bg: 'fce7f3', draw: (f) =>
    `<path d="M50 92 Q16 70 18 44 Q22 24 50 28 Q78 24 82 44 Q84 70 50 92Z" fill="#${f}"/>
     ${[[30, 50], [68, 50], [36, 70], [64, 70], [50, 80], [28, 38], [72, 38]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.4" ry="2.2" fill="#fde68a"/>`).join('')}
     <path d="M50 30 l-16 -8 l10 12 l-14 2 l16 4 l4 6 l4 -6 l16 -4 l-14 -2 l10 -12z" fill="#16a34a"/>${happy(52)}` },
  { key: 'pineapple', label: 'אננס', fur: 'f59e0b', bg: 'dcfce7', draw: (f, l, d) =>
    `<path d="M50 30 L38 4 L48 20 L50 0 L52 20 L62 4Z" fill="#16a34a"/><path d="M50 32 L30 14 L44 30 M50 32 L70 14 L56 30" stroke="#15803d" stroke-width="5" fill="none"/>
     <ellipse cx="50" cy="62" rx="28" ry="32" fill="#${f}"/><path d="M28 46 L72 86 M24 64 L60 94 M36 34 L76 70 M72 46 L28 86 M76 64 L40 94 M64 34 L24 70" stroke="#${d}" stroke-width="1.4" opacity=".5"/>${happy(58)}` },
  { key: 'donut', label: 'דונאט', fur: 'f472b6', bg: 'e0f2fe', draw: (f) =>
    `<circle cx="50" cy="54" r="38" fill="#d97706"/><path d="M14 52 Q14 18 50 18 Q86 18 86 52 Q84 60 78 56 Q74 66 66 60 Q58 70 50 62 Q42 70 34 60 Q26 66 22 56 Q16 60 14 52Z" fill="#${f}"/>
     <circle cx="50" cy="56" r="10" fill="#e0f2fe"/>${[[28, 30, '22c55e'], [70, 32, 'facc15'], [40, 22, '3b82f6'], [62, 24, 'fff'], [80, 46, '3b82f6'], [20, 44, 'facc15']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="6" height="2.4" rx="1.2" fill="#${c}" transform="rotate(30 ${x} ${y})"/>`).join('')}
     ${eye(40, 38, 3.8)}${eye(60, 38, 3.8)}<path d="M44 76 q6 5 12 0" stroke="#7c2d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>` },
  { key: 'cheese', label: 'גבינה', fur: 'facc15', bg: 'd1d4f9', draw: (f, l, d) =>
    `<path d="M12 74 L84 26 L88 74Z" fill="#${f}"/><path d="M12 74 L88 74 L88 88 L12 88Z" fill="#${d}"/>
     <circle cx="70" cy="52" r="5" fill="#${d}"/><circle cx="78" cy="66" r="3" fill="#${d}"/><circle cx="28" cy="82" r="3" fill="#a16207"/>${happy(60, 46, 60)}` },
  { key: 'broccoli', label: 'ברוקולי', fur: '16a34a', bg: 'fef9c3', draw: (f, l, d) =>
    `<rect x="38" y="56" width="24" height="38" rx="8" fill="#a3e635"/><circle cx="30" cy="40" r="16" fill="#${f}"/><circle cx="50" cy="28" r="18" fill="#${f}"/><circle cx="70" cy="40" r="16" fill="#${f}"/><circle cx="50" cy="48" r="16" fill="#${f}"/>
     <circle cx="40" cy="24" r="3" fill="#${d}"/><circle cx="64" cy="34" r="3" fill="#${d}"/>${eye(44, 70, 3.6)}${eye(56, 70, 3.6)}<path d="M46 78 q4 4 8 0" stroke="#365314" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  { key: 'watermelon', label: 'אבטיח', fur: 'f43f5e', bg: 'dcfce7', draw: (f) =>
    `<path d="M8 36 Q50 120 92 36Z" fill="#16a34a"/><path d="M14 38 Q50 108 86 38Z" fill="#fef9c3"/><path d="M18 38 Q50 100 82 38Z" fill="#${f}"/>
     ${[[34, 50], [66, 50], [44, 64], [56, 64], [50, 76]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="2.6" fill="#111827"/>`).join('')}${happy(46, 40, 60)}` },
];

// ---- הרשימה שמוצגת לבחירה ----
const NAMES = ['Noa', 'Dan', 'Maya', 'Eli', 'Rina', 'Omer', 'Lia', 'Gil', 'Tamar', 'Avi', 'Shira', 'Ron'];
const PASTEL = ['b6e3f4', 'ffdfbf', 'ffd5dc', 'c1f4c5', 'd1d4f9', 'fde68a', 'c0aede', 'a7f3d0'];
// כמה מכל סגנון מוצגים: מעט מכל סגנון, כדי שכל אווטר יהיה שונה באמת
const PEOPLE: [AvatarKind, number][] = [
  ['avataaars', 5], ['adventurer', 5], ['lorelei', 4], ['personas', 4], ['micah', 4], ['notionists', 4],
  ['openPeeps', 4], ['bigEars', 3], ['miniavs', 3], ['dylan', 3], ['pixelArt', 3], ['toonHead', 3], ['bigSmile', 3],
  ['bottts', 3], ['funEmoji', 3], ['thumbs', 2],
];
const FUN: AvatarKind[] = ['bottts', 'funEmoji', 'thumbs']; // רובוטים, סמיילים ואגודלים: בלשונית "דמויות"
const defOf = (style: AvatarKind, seed: string, i: number): AvatarDef =>
  ({ id: style + ':' + seed, style, seed, bg: PASTEL[(i + style.length) % PASTEL.length], group: FUN.includes(style) ? 'chars' : 'people' });
// מערבבים בין הסגנונות (לא ארבעה מאותו סגנון ברצף), וכל סגנון מתחיל בשם אחר
const mixed: AvatarDef[] = [];
for (let round = 0; round < 5; round++)
  PEOPLE.forEach(([style, n], si) => { if (round < n) { const i = (si + round * 5) % NAMES.length; mixed.push(defOf(style, NAMES[i], i)); } });
// אווטר שנבחר בעבר ולא מוצג עכשיו ברשימה: עדיין מצויר כמו שהיה
export function defById(id?: string): AvatarDef | undefined {
  const shown = AVATARS.find((x) => x.id === id);
  if (shown || !id) return shown;
  const [style, seed] = id.split(':') as [AvatarKind, string];
  if (!(style in STYLES_KEYS) || !NAMES.includes(seed)) return undefined;
  return defOf(style, seed, NAMES.indexOf(seed));
}
const STYLES_KEYS: Record<string, 1> = { adventurer: 1, avataaars: 1, bigEars: 1, bigSmile: 1, bottts: 1, dylan: 1, funEmoji: 1, lorelei: 1, micah: 1, miniavs: 1, notionists: 1, openPeeps: 1, personas: 1, pixelArt: 1, thumbs: 1, toonHead: 1 };
export const AVATARS: AvatarDef[] = [
  ...mixed,
  ...ANIMALS.map((a) => ({ id: 'animal:' + a.key, style: 'animal' as const, seed: a.key, bg: a.bg, label: a.label, group: 'animals' as const })),
  ...CHARS.map((c) => ({ id: 'char:' + c.key, style: 'char' as const, seed: c.key, bg: c.bg, label: c.label, group: 'chars' as const })),
  ...FOOD.map((x) => ({ id: 'food:' + x.key, style: 'food' as const, seed: x.key, bg: x.bg, label: x.label, group: 'food' as const })),
];

// אילו צבעים אפשר לשנות בכל סגנון
export const CAN: Record<AvatarKind, (keyof AvatarColors)[]> = {
  avataaars: ['skin', 'hair', 'clothes', 'bg'], adventurer: ['skin', 'hair', 'bg'], lorelei: ['skin', 'hair', 'bg'],
  personas: ['skin', 'hair', 'clothes', 'bg'], micah: ['skin', 'hair', 'clothes', 'bg'], notionists: ['bg'],
  openPeeps: ['skin', 'clothes', 'bg'], bigEars: ['skin', 'hair', 'bg'], miniavs: ['skin', 'hair', 'clothes', 'bg'],
  dylan: ['skin', 'hair', 'bg'], pixelArt: ['skin', 'hair', 'clothes', 'bg'], toonHead: ['skin', 'hair', 'clothes', 'bg'],
  bigSmile: ['skin', 'hair', 'bg'], bottts: ['fur', 'bg'], funEmoji: ['bg'], thumbs: ['fur', 'bg'],
  animal: ['fur', 'bg'], char: ['fur', 'skin', 'bg'], food: ['fur', 'bg'],
};

const STYLES = { adventurer, avataaars, bigEars, bigSmile, bottts, dylan, funEmoji, lorelei, micah, miniavs, notionists, openPeeps, personas, pixelArt, thumbs, toonHead } as const;

export const AVATAR_CREDIT =
  'אווטרים דרך DiceBear. רישיון CC BY 4.0: Adventurer (Lisa Wischofsky), Personas (Draftbit), Micah (Micah Lanier), ToonHead (Johan Melin), Big Smile (Ashley Seo), Big Ears (The Visual Team), Miniavs (Webpixels), Dylan (Natalia Spivak), Fun Emoji (Davis Uche). חופשי לשימוש: Avataaars ו-Bottts (Pablo Stanley). CC0: Lorelei, Notionists, Open Peeps, Pixel Art, Thumbs. החיות, הדמויות והאוכל צוירו במיוחד לאפליקציה.';

const cache: Record<string, string> = {};
export function avatarSvg(id?: string, c: AvatarColors = {}) {
  const a = defById(id) ?? AVATARS[0];
  const key = a.id + JSON.stringify(c);
  if (cache[key]) return cache[key];
  const bg = c.bg ?? a.bg;
  let svg: string;
  if (a.style === 'animal') {
    const an = ANIMALS.find((x) => x.key === a.seed)!;
    const f = c.fur ?? an.fur;
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#${bg}"/>${an.draw(f, mix(f, 255, 0.55), mix(f, 0, 0.35))}</svg>`;
  } else if (a.style === 'food') {
    const fd = FOOD.find((x) => x.key === a.seed)!;
    const f = c.fur ?? fd.fur;
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#${bg}"/>${fd.draw(f, mix(f, 255, 0.55), mix(f, 0, 0.35))}</svg>`;
  } else if (a.style === 'char') {
    const ch = CHARS.find((x) => x.key === a.seed)!;
    const f = c.fur ?? ch.fur;
    const k = c.skin ?? ch.skin;
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#${bg}"/>${ch.draw(f, k, mix(f, 255, 0.55), mix(f, 0, 0.35))}</svg>`;
  } else {
    const o: Record<string, unknown> = { seed: a.seed, backgroundColor: [bg] };
    if (c.skin) o[a.style === 'micah' ? 'baseColor' : 'skinColor'] = [c.skin];
    if (c.hair) {
      o.hairColor = [c.hair];
      if (a.style === 'avataaars') o.facialHairColor = [c.hair];
    }
    const clothesKey: Partial<Record<AvatarKind, string>> = { avataaars: 'clothesColor', toonHead: 'clothesColor', personas: 'clothingColor', openPeeps: 'clothingColor', pixelArt: 'clothingColor', micah: 'shirtColor', miniavs: 'bodyColor' };
    if (c.clothes && clothesKey[a.style]) o[clothesKey[a.style]!] = [c.clothes];
    if (c.fur) o[a.style === 'thumbs' ? 'shapeColor' : 'baseColor'] = [c.fur];
    o.randomizeIds = true; // שמות פנימיים ייחודיים לכל ציור: בלי זה הדפדפן חותך את האווטרים
    // רק הבעות שמחות: בלי פרצופים עצובים, דואגים או כועסים
    const HAPPY: Partial<Record<AvatarKind, Record<string, string[]>>> = {
      avataaars: { eyebrows: ['default', 'defaultNatural', 'raisedExcited', 'raisedExcitedNatural'], eyes: ['default', 'happy', 'wink', 'squint'], mouth: ['smile', 'default', 'twinkle'] },
      micah: { mouth: ['laughing', 'smile', 'smirk'] },
      bigSmile: { mouth: ['openedSmile', 'gapSmile', 'teethSmile', 'kawaii', 'braces'] },
      lorelei: { mouth: Array.from({ length: 18 }, (_, i) => 'happy' + String(i + 1).padStart(2, '0')) },
      personas: { mouth: ['smile', 'bigSmile', 'smirk', 'lips'] },
      toonHead: { mouth: ['laugh', 'smile'] },
      openPeeps: { face: ['calm', 'cheeky', 'cute', 'eatingHappy', 'lovingGrin1', 'lovingGrin2', 'smile', 'smileBig', 'smileLOL', 'smileTeethGap'] },
    };
    Object.assign(o, HAPPY[a.style] ?? {});
    if (a.style === 'avataaars') o.accessoriesProbability = 0; // בלי משקפי שמש בכל פרצוף
    if (a.style === 'micah') o.glassesProbability = 10;
    svg = createAvatar(STYLES[a.style as keyof typeof STYLES] as any, o).toString();
  }
  cache[key] = svg;
  return svg;
}
