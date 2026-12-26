import type { Entity } from "@/lib/radgraph";
import { attributeConfig, entityTypeConfig } from "./config";

export function AnnotatedText({
  text,
  entities,
  onSelect,
}: {
  text: string;
  entities: Entity[];
  onSelect: (e: Entity) => void;
}) {
  if (entities.length === 0) return <span>{text}</span>;

  const parts: JSX.Element[] = [];
  let lastEnd = 0;
  const sorted = [...entities].sort((a, b) => a.start - b.start);

  sorted.forEach((entity, idx) => {
    if (entity.start > lastEnd) {
      parts.push(<span key={`t-${idx}`}>{text.slice(lastEnd, entity.start)}</span>);
    }
    if (entity.start < lastEnd) return; // skip overlapping

    const cfg = entityTypeConfig[entity.type];
    const attrCfg = attributeConfig[entity.attribute];
    parts.push(
      <span
        key={entity.id}
        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:opacity-80 ${cfg.bgClass}`}
        title={`${cfg.label} | ${attrCfg.label}`}
        onClick={() => onSelect(entity)}
      >
        {entity.text}
        <span className="text-[8px] opacity-60">[{entity.type}]</span>
      </span>
    );
    lastEnd = entity.end;
  });

  if (lastEnd < text.length) {
    parts.push(<span key="end">{text.slice(lastEnd)}</span>);
  }

  return <>{parts}</>;
}
