// מאיפה האפליקציה מורידה את המחירים (catalog.json, stores.json, drops.json, s/...).
// בדפדפן: מאותו אתר. בטלפון: מהשרת שמפרסם את הקבצים (נקבע ב-EXPO_PUBLIC_DATA_URL בזמן הבנייה, למשל https://data.salsala.app).
import { Platform } from 'react-native';

// השרת החי ב-Cloudflare: מחירים מתעדכנים כל שעה + סנכרון המשפחה
const LIVE = 'https://salsala.salsala.workers.dev';
const BASE = (process.env.EXPO_PUBLIC_DATA_URL || LIVE).replace(/\/$/, '');
// בדפדפן במחשב (פיתוח) קבצי המחירים מגיעים מאותו אתר; הסנכרון (/api) תמיד מהשרת החי
export const dataUrl = (path: string) => (Platform.OS === 'web' && !process.env.EXPO_PUBLIC_DATA_URL && !path.startsWith('/api') ? '' : BASE) + path;
