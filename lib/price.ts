// A discounted price is stored in the existing price text as "소비자가 → 판매가", so no database change is needed.
const ARROW = /\s*(?:→|➔|➜|->|=>)\s*/;

export function splitPrice(raw: string): { list: string; sale: string } {
  const match = ARROW.exec(raw);
  if (!match) return { list: '', sale: raw };
  return { list: raw.slice(0, match.index), sale: raw.slice(match.index + match[0].length) };
}

export const joinPrice = (list: string, sale: string) => list.trim() ? `${list} → ${sale}` : sale;

// "146,000원", "146.000원" and "146000" are amounts; ranges such as "3,000원~" are not.
function amount(value: string) {
  const digits = value.trim().replace(/\s*원$/, '');
  return /^(\d+|\d{1,3}([,.]\d{3})+)$/.test(digits) ? Number(digits.replace(/[,.]/g, '')) : null;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export type PriceView = { price: string; list: string; percent: number };

export function priceView(raw: string): PriceView {
  const { list, sale } = splitPrice(raw);
  const price = sale.trim() || list.trim();
  const before = amount(list), after = amount(sale);
  if (before === null || after === null || after <= 0 || before <= after) return { price, list: '', percent: 0 };
  // Rounded down so the page never claims a bigger discount than the real one.
  return { price: won(after), list: won(before), percent: Math.floor((before - after) * 100 / before) };
}
