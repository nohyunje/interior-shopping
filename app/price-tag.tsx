import { priceView } from '@/lib/price';

export default function PriceTag({ value }: { value: string }) {
  const { price, list, percent } = priceView(value);
  if (!price) return null;
  return <span className="price-tag">
    {list && <s aria-label={`소비자가 ${list}`}>{list}</s>}
    <span className="price-now">
      {percent > 0 && <em aria-label={`${percent}% 할인`}>{percent}%</em>}
      <strong>{price}</strong>
    </span>
  </span>;
}
