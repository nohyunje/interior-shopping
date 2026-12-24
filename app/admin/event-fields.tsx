'use client';

import EventTag from '../event-tag';
import { activeEvent, EVENT_LABEL, joinEvent, splitEvent } from '@/lib/event';
import type { EventMark } from '@/lib/event';

// Edits the event mark of a whole space; "value" is the project's eyebrow text.
export default function EventFields({ value, change }: { value: string; change: (value: string) => void }) {
  const mark = splitEvent(value);
  const patch = (next: Partial<EventMark>) => change(joinEvent({ ...mark, ...next }));
  const ended = mark.on && !activeEvent(value, Date.now());

  return <div className="event-fields">
    <label className="event-check">
      <input type="checkbox" checked={mark.on} onChange={e => patch({ on: e.target.checked })} />
      메인 화면에 할인 표시
    </label>
    {mark.on && <div className="event-options">
      <label>표시 문구
        <input value={mark.label} maxLength={12} placeholder={EVENT_LABEL} onChange={e => patch({ label: e.target.value })} />
      </label>
      <label>표시 종료 시간 (선택, 한국 시간)
        <input type="datetime-local" value={mark.endsAt} onChange={e => patch({ endsAt: e.target.value })} />
      </label>
      <p role="status">{ended ? '종료 시간이 지나 손님 화면에는 표시되지 않습니다.'
        : <>손님 화면 <EventTag label={mark.label.trim() || EVENT_LABEL} /></>}</p>
    </div>}
  </div>;
}
