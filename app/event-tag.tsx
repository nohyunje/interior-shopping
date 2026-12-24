'use client';

import { useEffect, useRef, useState } from 'react';

// Units are tenths of an em. One half of the loop runs behind the paper, the other through the eyelet in front of it.
function Twine({ d, knot = false }: { d: string; knot?: boolean }) {
  return <svg className="tag-twine" viewBox="0 -8 16 36" aria-hidden>
    <path d={d} stroke="#a67c45" strokeWidth="1.5" />
    <path d={d} stroke="#5f3f1c" strokeWidth="1.5" strokeDasharray=".7 1.5" opacity=".7" />
    {knot && <ellipse cx="8" cy="9.4" rx="1.7" ry="1.3" fill="#a87f49" stroke="#80592c" strokeWidth=".4" />}
  </svg>;
}

// A paper tag on a string. It drops in from the top edge of the photo and swings to rest, once, when it is first seen.
export default function EventTag({ label }: { label: string }) {
  const tag = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!tag.current) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      setSeen(true);
      observer.disconnect();
    }, { threshold: .6 });
    observer.observe(tag.current);
    return () => observer.disconnect();
  }, []);

  return <span ref={tag} className={'event-tag' + (seen ? ' seen' : '')}>
    <span className="tag-swing">
      <Twine d="M8 9.4C12.6 14 12 21 8.3 25.4" />
      <span className="tag-paper">{label}</span>
      <Twine d="M8 -8V9.4C3.4 14 4 21 7.7 25.4" knot />
    </span>
  </span>;
}
