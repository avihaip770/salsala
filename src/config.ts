// מאיפה האפליקציה מורידה את המחירים (catalog.json, stores.json, drops.json, s/...).
// בדפדפן: מאותו אתר. בטלפון: מהשרת שמפרסם את הקבצים (נקבע ב-EXPO_PUBLIC_DATA_URL בזמן הבנייה, למשל https://data.salsala.app).
import { Platform } from 'react-native';

const BASE = (process.env.EXPO_PUBLIC_DATA_URL ?? '').replace(/\/$/, '');
export const dataUrl = (path: string) => (Platform.OS === 'web' && !BASE ? '' : BASE) + path;
