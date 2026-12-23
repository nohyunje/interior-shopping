export const analyticsSources = {
  direct: '직접 방문',
  youtube: '유튜브',
  instagram: '인스타그램',
  naver: '네이버',
  google: '구글',
  facebook: '페이스북',
  tiktok: '틱톡',
  daangn: '당근',
  campaign: '기타 캠페인',
  referral: '기타 사이트',
} as const;

export type AnalyticsSource = keyof typeof analyticsSources;
export const analyticsActions = {
  visit: '사이트 방문',
  room_open: '공간 열기',
  product_open: '상품 정보 열기',
  purchase_click: '구매 링크 클릭',
} as const;

export type AnalyticsAction = keyof typeof analyticsActions;
type ProductTarget = { projectId: string; productId: string };
export type AnalyticsActionData =
  | { action: 'visit' }
  | { action: 'room_open'; projectId: string }
  | ({ action: 'product_open' } & ProductTarget)
  | ({ action: 'purchase_click'; placement: 'popup' | 'list' } & ProductTarget);

export type AnalyticsEvent = AnalyticsActionData & {
  sessionId: string;
  eventNumber: number;
  source: AnalyticsSource;
  campaign: string;
};

type Totals = {
  visits: number;
  rooms: number;
  products: number;
  purchaseSessions: number;
  purchaseClicks: number;
};

export type AnalyticsReport = {
  days: number;
  totals: Totals;
  daily: (Totals & { day: string })[];
  channels: (Totals & { source: AnalyticsSource; campaign: string })[];
  products: {
    projectId: string;
    productId: string;
    views: number;
    popupClicks: number;
    listClicks: number;
  }[];
  recent: {
    sessionId: string;
    lastAt: string;
    source: AnalyticsSource;
    campaign: string;
    actions: {
      action: AnalyticsAction;
      number: number;
      projectId: string | null;
      productId: string | null;
    }[];
  }[];
  limitReachedDays: number;
};

const cmsId = /^[a-zA-Z0-9_.-]{1,96}$/;
const uuid = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
const campaignCode = /^[a-zA-Z0-9_.-]{0,48}$/;
export const maxSessionEvents = 120;

export function parseAnalyticsEvent(input: unknown): AnalyticsEvent | null {
  if (!input || typeof input !== 'object') return null;
  const { sessionId, eventNumber, source, campaign, action, projectId, productId, placement } =
    input as Record<string, unknown>;
  if (
    typeof sessionId !== 'string' || !uuid.test(sessionId) ||
    typeof eventNumber !== 'number' || !Number.isInteger(eventNumber) ||
    eventNumber < 1 || eventNumber > maxSessionEvents ||
    typeof source !== 'string' || !Object.hasOwn(analyticsSources, source) ||
    typeof campaign !== 'string' || !campaignCode.test(campaign)
  ) return null;

  const session = { sessionId, eventNumber, source: source as AnalyticsSource, campaign };
  if (action === 'visit') return { ...session, action };
  if (typeof projectId !== 'string' || !cmsId.test(projectId)) return null;
  if (action === 'room_open') return { ...session, action, projectId };
  if (typeof productId !== 'string' || !cmsId.test(productId)) return null;
  if (action === 'product_open') return { ...session, action, projectId, productId };
  if (action === 'purchase_click' && (placement === 'popup' || placement === 'list')) {
    return { ...session, action, projectId, productId, placement };
  }
  return null;
}

function hostSource(host: string): AnalyticsSource {
  const matches = (domain: string) => host === domain || host.endsWith('.' + domain);
  if (matches('youtube.com') || matches('youtu.be')) return 'youtube';
  if (matches('instagram.com')) return 'instagram';
  if (matches('naver.com')) return 'naver';
  if (matches('google.com') || matches('google.co.kr')) return 'google';
  if (matches('facebook.com') || matches('fb.com')) return 'facebook';
  if (matches('tiktok.com')) return 'tiktok';
  if (matches('daangn.com') || matches('karrotmarket.com')) return 'daangn';
  return 'referral';
}

export function analyticsAcquisition(href: string, referrer: string) {
  const url = new URL(href);
  const requestedSource = url.searchParams.get('utm_source')?.trim().toLowerCase();
  const rawCampaign = url.searchParams.get('utm_campaign')?.trim() || '';
  const campaign = /^[a-zA-Z][a-zA-Z0-9_.-]{0,47}$/.test(rawCampaign) ? rawCampaign : '';
  if (requestedSource && Object.hasOwn(analyticsSources, requestedSource)) {
    return { source: requestedSource as AnalyticsSource, campaign };
  }
  const taggedSource = requestedSource ? hostSource(requestedSource) : 'referral';
  if (taggedSource !== 'referral') return { source: taggedSource, campaign };
  if (/^[a-z][a-z0-9_.-]{0,47}$/.test(requestedSource || '')) {
    return { source: 'campaign' as const, campaign };
  }
  try {
    const from = new URL(referrer);
    if (from.origin !== url.origin) return { source: hostSource(from.hostname), campaign };
  } catch {
    // Direct navigation has no referrer.
  }
  return { source: 'direct' as const, campaign };
}

export function smartStorePurchaseLink(href: string, productId: string) {
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' || url.hostname !== 'smartstore.naver.com') return href;
    if (url.searchParams.has('nt_source') || url.searchParams.has('nt_medium')) return href;
    url.searchParams.set('nt_source', 'roomview');
    url.searchParams.set('nt_medium', 'website');
    if (!url.searchParams.has('nt_detail') && cmsId.test(productId)) {
      url.searchParams.set('nt_detail', productId);
    }
    return url.toString();
  } catch {
    return href;
  }
}
