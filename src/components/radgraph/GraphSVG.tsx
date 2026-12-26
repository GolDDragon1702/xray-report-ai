import type { Entity, EntityType, RadGraphData } from "@/lib/radgraph";
import { attributeConfig, ENTITY_TYPES, entityTypeConfig, relationConfig } from "./config";

export function GraphSVG({
  data,
  selectedEntity,
  onSelectEntity,
}: {
  data: RadGraphData;
  selectedEntity: Entity | null;
  onSelectEntity: (e: Entity | null) => void;
}) {
  const W = 900;
  // Grows with the longest column, so nodes are never drawn outside the view.
  const longestColumn = Math.max(...ENTITY_TYPES.map(type => data.entities.filter(e => e.type === type).length));
  const H = Math.max(480, 60 + longestColumn * 52);

  // Layout: group by type in ENTITY_TYPES
  const groups: Record<EntityType, Entity[]> = { 'ANAT-DP': [], 'OBS-DP': [], 'OBS-DA': [], 'OBS-U': [] };
  data.entities.forEach(e => groups[e.type].push(e));

  const colWidth = W / ENTITY_TYPES.length;

  // Calculate positions
  const positions = new Map<string, { x: number; y: number }>();
  ENTITY_TYPES.forEach((type, colIdx) => {
    const items = groups[type];
    const cx = colIdx * colWidth + colWidth / 2;
    items.forEach((entity, rowIdx) => {
      const totalH = items.length * 52;
      const startY = Math.max(60, (H - totalH) / 2);
      positions.set(entity.id, { x: cx, y: startY + rowIdx * 52 });
    });
  });

  // Highlight connected entities
  const connectedIds = new Set<string>();
  if (selectedEntity) {
    connectedIds.add(selectedEntity.id);
    data.relations.forEach(r => {
      if (r.source === selectedEntity.id) connectedIds.add(r.target);
      if (r.target === selectedEntity.id) connectedIds.add(r.source);
    });
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ minHeight: '350px' }}>
      {/* Column headers */}
      {ENTITY_TYPES.map((type, idx) => {
        const cfg = entityTypeConfig[type];
        return (
          <g key={type}>
            <rect
              x={idx * colWidth + 8}
              y={8}
              width={colWidth - 16}
              height={28}
              rx={6}
              fill={cfg.color}
              opacity={0.15}
            />
            <text
              x={idx * colWidth + colWidth / 2}
              y={26}
              textAnchor="middle"
              className="text-[10px] font-semibold"
              fill={cfg.color}
            >
              {cfg.labelShort}
            </text>
          </g>
        );
      })}

      {/* Relations */}
      {data.relations.map(rel => {
        const srcPos = positions.get(rel.source);
        const tgtPos = positions.get(rel.target);
        if (!srcPos || !tgtPos) return null;

        const cfg = relationConfig[rel.type];
        const isHighlighted = selectedEntity && (rel.source === selectedEntity.id || rel.target === selectedEntity.id);
        const midX = (srcPos.x + tgtPos.x) / 2;
        const midY = (srcPos.y + tgtPos.y) / 2;
        const cpOffset = Math.abs(srcPos.x - tgtPos.x) < 50 ? 40 : 0;

        return (
          <g key={rel.id} opacity={selectedEntity ? (isHighlighted ? 1 : 0.15) : 0.6}>
            <path
              d={`M ${srcPos.x} ${srcPos.y} Q ${midX} ${midY - cpOffset} ${tgtPos.x} ${tgtPos.y}`}
              fill="none"
              stroke={cfg.color}
              strokeWidth={isHighlighted ? 2.5 : 1.5}
              strokeDasharray={cfg.dash}
              markerEnd="url(#arrowhead)"
            />
            <rect
              x={midX - 24}
              y={midY - cpOffset / 2 - 8}
              width={48}
              height={14}
              rx={3}
              fill="hsl(var(--card))"
              stroke={cfg.color}
              strokeWidth={0.5}
              opacity={0.9}
            />
            <text
              x={midX}
              y={midY - cpOffset / 2 + 2}
              textAnchor="middle"
              className="text-[7px]"
              fill={cfg.color}
            >
              {cfg.labelVi}
            </text>
          </g>
        );
      })}

      {/* Arrow marker */}
      <defs>
        <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="hsl(var(--muted-foreground))" opacity={0.5} />
        </marker>
      </defs>

      {/* Entity nodes */}
      {data.entities.map(entity => {
        const pos = positions.get(entity.id);
        if (!pos) return null;
        const cfg = entityTypeConfig[entity.type];
        const attrCfg = attributeConfig[entity.attribute];
        const isSelected = selectedEntity?.id === entity.id;
        const isConnected = connectedIds.has(entity.id);
        const dimmed = selectedEntity && !isConnected;

        const nodeW = 110;
        const nodeH = 36;

        return (
          <g
            key={entity.id}
            className="cursor-pointer"
            onClick={() => onSelectEntity(isSelected ? null : entity)}
            opacity={dimmed ? 0.2 : 1}
          >
            {/* Node background */}
            <rect
              x={pos.x - nodeW / 2}
              y={pos.y - nodeH / 2}
              width={nodeW}
              height={nodeH}
              rx={8}
              fill={isSelected ? cfg.color : 'hsl(var(--card))'}
              stroke={cfg.color}
              strokeWidth={isSelected ? 2.5 : 1.5}
              opacity={isSelected ? 1 : 0.9}
            />

            {/* Entity text */}
            <text
              x={pos.x}
              y={pos.y - 3}
              textAnchor="middle"
              className="text-[10px] font-medium pointer-events-none"
              fill={isSelected ? 'white' : cfg.color}
            >
              {entity.text.length > 14 ? entity.text.slice(0, 12) + '…' : entity.text}
            </text>

            {/* Attribute badge */}
            <text
              x={pos.x}
              y={pos.y + 10}
              textAnchor="middle"
              className="text-[7px] pointer-events-none"
              fill={isSelected ? 'rgba(255,255,255,0.7)' : 'hsl(var(--muted-foreground))'}
            >
              [{attrCfg.label}]
            </text>

            {/* Attribute indicator dot */}
            <circle
              cx={pos.x + nodeW / 2 - 6}
              cy={pos.y - nodeH / 2 + 6}
              r={4}
              fill={entity.attribute === 'present' ? '#ef4444' : entity.attribute === 'absent' ? '#22c55e' : '#f59e0b'}
              stroke="hsl(var(--card))"
              strokeWidth={1.5}
            />
          </g>
        );
      })}
    </svg>
  );
}
