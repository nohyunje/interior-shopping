'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { offerView, timeLeft } from '@/lib/price';

export default function PriceTag({ value }: { value: string }) {
  const [now, setNow] = useState(() => Date.now());
  const { price, list, percent, msLeft, stock, shipping } = offerView(value, now);
  const running = msLeft !== null;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!price && !running && stock === null && !shipping) return null;
  return <span className="price-tag">
    {list && <s aria-label={`소비자가 ${list}`}>{list}</s>}
    {price && <span className="price-now">
      {percent > 0 && <em aria-label={`${percent}% 할인`}>{percent}%</em>}
      <strong>{price}</strong>
    </span>}
    {(running || stock !== null || shipping) && <span className="price-facts">
      {running && <span className="fact-time" role="timer"><Clock aria-hidden />{timeLeft(msLeft)} 남음</span>}
      {stock !== null && <span className="fact-stock">{stock > 0 ? `남은 수량 ${stock.toLocaleString('ko-KR')}개` : '품절'}</span>}
      {shipping && <span className="fact-ship">{shipping}</span>}
    </span>}
  </span>;
}
