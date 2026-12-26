import type { ChecklistItem, ChecklistStatus } from "@/types/xray";

const STATUS_STYLES: Record<Exclude<ChecklistStatus, "absent">, { label: string; className: string }> = {
  present: { label: "Có", className: "bg-destructive/10 text-destructive border-destructive/20" },
  uncertain: { label: "Nghi ngờ", className: "bg-warning/10 text-warning border-warning/20" },
  not_assessable: { label: "Không đánh giá được", className: "bg-muted text-muted-foreground border-muted" },
};

/** Lists the checklist items that need attention and names the ones ruled out. */
export const ChecklistSummary = ({ checklist }: { checklist: ChecklistItem[] }) => {
  // On a film of another body part nothing in the chest checklist applies.
  if (checklist.every((item) => item.status === "not_assessable")) return null;

  const absent = checklist.filter((item) => item.status === "absent");

  return (
    <div className="space-y-2">
      <h4 className="font-semibold">Checklist phim ngực</h4>
      <ul className="space-y-2">
        {checklist.map(({ key, label, status, evidence }) => {
          if (status === "absent") return null;
          const style = STATUS_STYLES[status];
          return (
            <li key={key} className="text-sm">
              <span className={`mr-2 inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${style.className}`}>
                {style.label}
              </span>
              <span className="font-medium">{label}</span>
              {evidence && <span className="text-muted-foreground">: {evidence}</span>}
            </li>
          );
        })}
      </ul>
      {absent.length > 0 && (
        <p className="text-xs text-muted-foreground">Không thấy: {absent.map((item) => item.label).join(", ")}</p>
      )}
    </div>
  );
};
