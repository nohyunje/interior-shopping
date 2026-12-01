import { analyticsAcquisition, maxSessionEvents, parseAnalyticsEvent } from './analytics';
import type { AnalyticsActionData, AnalyticsEvent } from './analytics';

const sessionKey = 'roomview_analytics_session';
const sessionInactivity = 30 * 60 * 1000;
type Session = Pick<AnalyticsEvent, 'sessionId' | 'eventNumber' | 'source' | 'campaign'> & {
  activeAt: number;
};
let memorySession: Session | null = null;

function sessionFor(now: number): Session | null {
  let session = memorySession;
  if (!session) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null');
      if (
        stored && typeof stored.activeAt === 'number' &&
        parseAnalyticsEvent({ ...stored, action: 'visit' })
      ) session = stored;
    } catch {
      // Storage can be disabled. Use a session for this page in memory.
    }
  }
  if (session && session.activeAt <= now && now - session.activeAt < sessionInactivity) return session;
  if (!window.crypto?.randomUUID) return null;
  return {
    sessionId: window.crypto.randomUUID(),
    eventNumber: 0,
    activeAt: now,
    ...analyticsAcquisition(window.location.href, document.referrer),
  };
}

function sendEvent(event: AnalyticsEvent) {
  void fetch('/api/analytics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    body: JSON.stringify(event),
    keepalive: true,
  }).catch(() => undefined);
}

export function trackRoomview(actionData: AnalyticsActionData) {
  if (typeof window === 'undefined' || navigator.doNotTrack === '1' ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  const now = Date.now();
  const session = sessionFor(now);
  if (!session) return;
  if (session.eventNumber === 0 && actionData.action !== 'visit') {
    sendEvent({
      action: 'visit',
      sessionId: session.sessionId,
      eventNumber: ++session.eventNumber,
      source: session.source,
      campaign: session.campaign,
    });
  }
  if (actionData.action === 'visit' && session.eventNumber > 0) return;
  if (session.eventNumber >= maxSessionEvents) return;
  const { sessionId, source, campaign } = session;
  const event = parseAnalyticsEvent({
    ...actionData,
    sessionId,
    eventNumber: session.eventNumber + 1,
    source,
    campaign,
  });
  if (!event) return;
  memorySession = { sessionId, source, campaign, eventNumber: event.eventNumber, activeAt: now };
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(memorySession));
  } catch {
    // The in-memory session still works until navigation.
  }
  sendEvent(event);
}

export function trackPurchaseClick(
  projectId: string,
  product: { id: string; url: string },
  placement: 'popup' | 'list',
) {
  try {
    const url = new URL(product.url);
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.origin === window.location.origin) return;
  } catch {
    return;
  }
  trackRoomview({ action: 'purchase_click', projectId, productId: product.id, placement });
}
