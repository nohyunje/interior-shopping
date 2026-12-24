// The event mark lives in the existing eyebrow (큐레이션 태그) text, so no database change is needed:
// "CURATED SPACE | 이벤트 연말 이벤트 | 종료 2026-12-31T23:59". The end time is optional.
const PART = ' | ';
const EVENT = '이벤트', END = '종료 ';

export const EVENT_LABEL = '이벤트'; // Shown when the label is left empty.

export type EventMark = {
  tag: string;
  on: boolean;
  label: string;
  endsAt: string; // Korean time, as in <input type="datetime-local">
};

export function splitEvent(raw: string): EventMark {
  const parts = raw.split(PART);
  const at = parts.findIndex((part, index) => index > 0 && (part === EVENT || part.startsWith(`${EVENT} `)));
  if (at < 0) return { tag: raw, on: false, label: '', endsAt: '' };
  const end = parts.slice(at + 1).find(part => part.startsWith(END));
  return {
    tag: parts.slice(0, at).join(PART), on: true,
    label: parts[at].slice(EVENT.length + 1), endsAt: end ? end.slice(END.length).trim() : '',
  };
}

export function joinEvent({ tag, on, label, endsAt }: EventMark): string {
  if (!on) return tag;
  return [tag, `${EVENT} ${label.replace(/\|/g, '')}`, endsAt && END + endsAt].filter((part, index) => index === 0 || part).join(PART);
}

// The label to show right now, or '' when there is no event or it has ended.
export function activeEvent(raw: string, now: number): string {
  const { on, label, endsAt } = splitEvent(raw);
  if (!on || (endsAt && Date.parse(`${endsAt}:00+09:00`) <= now)) return '';
  return label.trim() || EVENT_LABEL;
}
