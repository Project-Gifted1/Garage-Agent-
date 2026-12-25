// Links opened from Instagram, Facebook or Snapchat use a small browser inside that app. On Android it can't speak.
export function browserKind(ua) {
  const android = /Android/i.test(ua), inApp = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|TikTok|musical_ly|; ?wv\)/i.test(ua);
  return { android, inApp };
}
// Asks Android to open this page in the phone's own browser
export const outsideLink = page => { const u = new URL(page); return `intent://${u.host}${u.pathname}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`; };
