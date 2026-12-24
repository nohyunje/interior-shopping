'use client';

import { Fragment, useEffect, useState } from 'react';
import { CircleCheck, Clock, Truck } from 'lucide-react';
import { offerView, timeParts } from '@/lib/price';

const FEW = 10; // From here down the remaining stock is emphasised.
const DAY = 86400e3;

// "card" is the dark product popup; "row" is the quieter version for the product list.
export default function PriceTag({ value, variant = 'row' }: { value: string; variant?: 'card' | 'row' }) {
  const [now, setNow] = useState(() => Date.now());
  const { price, list, saved, percent, msLeft, stock, shipping } = offerView(value, now);
  const running = msLeft !== null;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const parts = running ? timeParts(msLeft) : [];
  const days = parts.length === 4 ? `${Number(parts[0].value)}일 ` : '';
  const rowTime = days + parts.slice(-3).map(part => part.value).join(':');
  const stockText = stock === null ? '' : stock > 0 ? `${stock.toLocaleString('ko-KR')}개` : '품절';
  const stockLevel = stock === 0 ? 'sold-out' : stock !== null && stock <= FEW ? 'few' : '';
  if (!price && !running && !stockText && !shipping) return null;

  return <span className={`price-tag offer-${variant}`}>
    {price && <span className="price-now">
      {list && <span className="price-list">정가 <s>{list}</s></span>}
      {percent > 0 && <em aria-label={`${percent}% 할인`}>{percent}%</em>}
      <strong>{price}</strong>
    </span>}
    {saved && <span className="price-saved"><CircleCheck aria-hidden />{saved} 절약</span>}
    {variant === 'card' && (running || stockText) && <span className="price-panel">
      {running && <>
        <span className="panel-label"><Clock aria-hidden />할인 종료까지</span>
        <span className={'panel-clock' + (msLeft < DAY ? ' last-day' : '')} role="timer">
          {parts.map(({ value: number, unit }, index) => <Fragment key={unit}>
            {index > 0 && <i aria-hidden>:</i>}
            <span><span className="clock-number">{number}</span>{unit}</span>
          </Fragment>)}
        </span>
      </>}
      {stockText && <span className={`panel-stock ${stockLevel}`}><span>남은 수량</span><strong>{stockText}</strong></span>}
    </span>}
    {variant === 'row' && running && <span className="price-row-time" role="timer"><Clock aria-hidden />{rowTime} 남음</span>}
    {variant === 'row' && (stockText || shipping) && <span className="price-row-facts">
      {stockText && <span className={stockLevel}>{stock ? `남은 수량 ${stockText}` : stockText}</span>}
      {shipping && <span>{shipping}</span>}
    </span>}
    {variant === 'card' && shipping && <span className="price-shipping"><Truck aria-hidden />{shipping}</span>}
  </span>;
}
