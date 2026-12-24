// A small paper tag on a string, hanging from the top edge of a photo.
export default function EventTag({ label, className = '' }: { label: string; className?: string }) {
  return <span className={`event-tag ${className}`}><span>{label}</span></span>;
}
