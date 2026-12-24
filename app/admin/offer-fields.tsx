'use client';

import PriceTag from '../price-tag';
import { joinOffer, offerView, splitOffer } from '@/lib/price';
import type { Offer } from '@/lib/price';

const SHIPPING: [Offer['shipping'], string][] = [['', '표시 안 함'], ['free', '무료배송'], ['fee', '배송비 있음']];

export default function OfferFields({ value, change }: { value: string; change: (price: string) => void }) {
  const offer = splitOffer(value);
  const set = (next: Partial<Offer>) => change(joinOffer({ ...offer, ...next }));
  const ended = offerView(value, Date.now()).ended;
  return <>
    <div className="form-row">
      <label>소비자가 (할인 전)<input value={offer.list} placeholder="할인할 때만 입력" onChange={e => set({ list: e.target.value })} /></label>
      <label>판매가<input value={offer.sale} placeholder="194,000원" onChange={e => set({ sale: e.target.value })} /></label>
    </div>
    <label>할인 마감 시간 (한국 시간)<input type="datetime-local" value={offer.endsAt} max="2099-12-31T23:59" onChange={e => set({ endsAt: e.target.value })} /></label>
    {offer.endsAt && <button type="button" className="offer-clear" onClick={() => set({ endsAt: '' })}>마감 시간 지우기</button>}
    <label>남은 수량<input inputMode="numeric" value={offer.stock} placeholder="비워두면 표시 안 함" onChange={e => set({ stock: e.target.value })} /></label>
    <div className="form-row">
      <label>배송<select value={offer.shipping} onChange={e => set({ shipping: e.target.value as Offer['shipping'] })}>
        {SHIPPING.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </select></label>
      {offer.shipping === 'fee' && <label>배송비<input value={offer.fee} placeholder="3,000원" onChange={e => set({ fee: e.target.value })} /></label>}
    </div>
    <div className="price-preview">
      <small>손님 화면</small>
      <PriceTag value={value} variant="card" />
      {ended && <p>마감 시간이 지나 할인과 수량 표시를 내렸습니다.</p>}
    </div>
  </>;
}
