import { Link2, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Entity, Relation } from "@/lib/radgraph";
import { attributeConfig, entityTypeConfig, relationConfig } from "./config";

export function EntityDetailPanel({
  entity,
  relations,
  entities,
  onSelect,
  onClose,
}: {
  entity: Entity;
  relations: Relation[];
  entities: Entity[];
  onSelect: (e: Entity) => void;
  onClose: () => void;
}) {
  const cfg = entityTypeConfig[entity.type];
  const attrCfg = attributeConfig[entity.attribute];
  const AttrIcon = attrCfg.icon;

  const relatedRelations = relations.filter(r => r.source === entity.id || r.target === entity.id);

  return (
    <div className="mt-4 p-4 rounded-lg border border-border bg-muted/30 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          {/* Entity info */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={cfg.bgClass}>{cfg.labelShort}</Badge>
            <h4 className="font-semibold text-lg">{entity.text}</h4>
          </div>

          {/* Attribute */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Attribute:</span>
              <div className={`flex items-center gap-1 text-sm font-medium ${attrCfg.className}`}>
                <AttrIcon className="w-4 h-4" />
                {attrCfg.label}
              </div>
            </div>
          </div>

          {/* Relations */}
          <div className="pt-2 border-t border-border/50">
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              Relationships ({relatedRelations.length}):
            </p>
            {relatedRelations.length === 0 ? (
              <span className="text-xs text-muted-foreground italic">Không có quan hệ</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {relatedRelations.map(rel => {
                  const otherId = rel.source === entity.id ? rel.target : rel.source;
                  const other = entities.find(e => e.id === otherId);
                  if (!other) return null;
                  const relCfg = relationConfig[rel.type];
                  const otherCfg = entityTypeConfig[other.type];
                  const isSource = rel.source === entity.id;
                  return (
                    <div
                      key={rel.id}
                      className="flex items-center gap-1 px-2 py-1 rounded-md border border-border/50 bg-background/50 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => onSelect(other)}
                    >
                      {isSource ? (
                        <>
                          <span className="text-[10px] font-mono" style={{ color: relCfg.color }}>—{relCfg.labelVi}→</span>
                          <Badge className={`text-xs ${otherCfg.bgClass}`}>{other.text}</Badge>
                        </>
                      ) : (
                        <>
                          <Badge className={`text-xs ${otherCfg.bgClass}`}>{other.text}</Badge>
                          <span className="text-[10px] font-mono" style={{ color: relCfg.color }}>—{relCfg.labelVi}→</span>
                          <span className="text-xs font-medium">{entity.text}</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>✕</Button>
      </div>
    </div>
  );
}
