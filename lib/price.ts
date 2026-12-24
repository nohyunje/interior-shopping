// Everything about the offer lives in the existing price text, so no database change is needed:
// "소비자가 → 판매가 | 마감 2026-12-31T23:59 | 수량 5 | 무료배송" (or "배송비 3,000원"). Every part but the price is optional.
const ARROW = /\s*(?:→|➔|➜|->|=>)\s*/;
const PART = ' | ';
const END = '마감 ', STOCK = '수량 ', FREE = '무료배송', FEE = '배송비';

export type Offer = {
  list: string; sale: string;
  endsAt: string; // Korean time, as in <input type="datetime-local">
  stock: string;
  shipping: '' | 'free' | 'fee';
  fee: string;
};

export function splitOffer(raw: string): Offer {
  const [price, ...parts] = raw.split(PART);
  const match = ARROW.exec(price);
  const offer: Offer = {
    list: match ? price.slice(0, match.index) : '',
    sale: match ? price.slice(match.index + match[0].length) : price,
    endsAt: '', stock: '', shipping: '', fee: '',
  };
  for (const part of parts) {
    if (part.startsWith(END)) offer.endsAt = part.slice(END.length).trim().replace(' ', 'T');
    else if (part.startsWith(STOCK)) offer.stock = part.slice(STOCK.length).replace(/\D/g, '');
    else if (part.trim() === FREE) offer.shipping = 'free';
    else if (part.startsWith(FEE)) { offer.shipping = 'fee'; offer.fee = part.slice(FEE.length).trimStart(); }
  }
  return offer;
}

export function joinOffer(offer: Offer): string {
  const clean = (value: string) => value.replace(/\|/g, '');
  const list = clean(offer.list), sale = clean(offer.sale), stock = offer.stock.replace(/\D/g, '').slice(0, 6);
  return [
    list.trim() ? `${list} → ${sale}` : sale,
    offer.endsAt && END + offer.endsAt,
    stock && STOCK + stock,
    offer.shipping === 'free' && FREE,
    offer.shipping === 'fee' && `${FEE} ${clean(offer.fee)}`,
  ].filter((part, index) => index === 0 || part).join(PART);
}

// "146,000원", "146.000원" and "146000" are amounts; ranges such as "3,000원~" are not.
function amount(value: string) {
  const digits = value.trim().replace(/\s*원$/, '');
  return /^(\d+|\d{1,3}([,.]\d{3})+)$/.test(digits) ? Number(digits.replace(/[,.]/g, '')) : null;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export type OfferView = {
  price: string; list: string; saved: string; percent: number;
  msLeft: number | null; // null without a running deadline
  ended: boolean;
  stock: number | null;
  shipping: string;
};

export function offerView(raw: string, now: number): OfferView {
  const offer = splitOffer(raw);
  const end = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(offer.endsAt) ? Date.parse(`${offer.endsAt}:00+09:00`) : NaN;
  const ended = end <= now;
  const fee = amount(offer.fee);
  const view: OfferView = {
    price: offer.sale.trim() || offer.list.trim(), list: '', saved: '', percent: 0,
    msLeft: end > now ? end - now : null, ended,
    stock: offer.stock && !ended ? Number(offer.stock) : null,
    shipping: offer.shipping === 'free' || (offer.shipping === 'fee' && fee === 0) ? '무료배송'
      : offer.shipping === 'fee' ? (offer.fee.trim() ? `배송비 ${fee === null ? offer.fee.trim() : won(fee)}` : '배송비 별도') : '',
  };
  const before = amount(offer.list), after = amount(offer.sale);
  if (before === null || after === null || after <= 0 || before <= after) return view;
  // Once the deadline passes the discount is over, so only the regular price is shown.
  if (ended) return { ...view, price: won(before) };
  // Rounded down so the page never claims a bigger discount than the real one.
  return { ...view, price: won(after), list: won(before), saved: won(before - after), percent: Math.floor((before - after) * 100 / before) };
}

export type TimePart = { value: string; unit: string };

// Days are left out on the last day, so the hours become the first thing to read.
export function timeParts(ms: number): TimePart[] {
  const total = Math.ceil(ms / 1000), two = (value: number) => String(value).padStart(2, '0');
  const days = Math.floor(total / 86400);
  return [
    ...(days ? [{ value: two(days), unit: '일' }] : []),
    { value: two(Math.floor(total / 3600) % 24), unit: '시간' },
    { value: two(Math.floor(total / 60) % 60), unit: '분' },
    { value: two(total % 60), unit: '초' },
  ];
}
