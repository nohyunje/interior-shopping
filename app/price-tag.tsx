'use client';

import { useEffect, useState } from 'react';
import { deadline, offerView } from '@/lib/price';

export default function PriceTag({ value }: { value: string }) {
  const [now, setNow] = useState(() => Date.now());
  const { price, list, percent, msLeft, stock, shipping } = offerView(value, now);
  const running = msLeft !== null;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const end = running ? deadline(msLeft, now) : null;
  const facts = [stock === null ? '' : stock > 0 ? `${stock.toLocaleString('ko-KR')}개 남음` : '품절', shipping].filter(Boolean);
  if (!price && !end && !facts.length) return null;
  return <span className="price-tag">
    {list && <s aria-label={`소비자가 ${list}`}>{list}</s>}
    {price && <span className="price-now">
      {percent > 0 && <em aria-label={`${percent}% 할인`}>{percent}%</em>}
      <strong>{price}</strong>
    </span>}
    {facts.length > 0 && <span className="price-facts">{facts.join(' · ')}</span>}
    {end && <span className={`price-end ${end.level}`} role="timer">
      <span>{end.text}</span>{end.clock && <b>{end.clock}</b>}
    </span>}
  </span>;
}
