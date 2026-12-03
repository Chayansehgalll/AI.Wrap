import { usageCounterConfigured } from "../lib/usageCounter";

type Props = {
  count: number | null;
  error: boolean;
  compact?: boolean;
};

export default function UsageCounterBadge({ count, error, compact = false }: Props) {
  if (!usageCounterConfigured) return null;

  const label = error ? "Shared counter unavailable" : count === null ? "Loading Wrapped count" : `${count.toLocaleString()} ${count === 1 ? "story" : "stories"} made`;
  const compactLabel = error ? "—" : count === null ? "…" : count.toLocaleString();
  return <div className={`usage-counter${compact ? " is-compact" : ""}${error ? " is-unavailable" : ""}`} role="status" aria-live="polite" aria-label={label}>
    <span className="usage-counter-mark" aria-hidden="true" />
    <span className="usage-counter-copy">
      <strong>{compact ? compactLabel : label}</strong>
      <small>{compact ? "WRAPS MADE TILL NOW" : "COMPLETED WRAPS · NOT UNIQUE PEOPLE"}</small>
    </span>
  </div>;
}
