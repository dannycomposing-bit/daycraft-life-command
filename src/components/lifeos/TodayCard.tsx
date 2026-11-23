import { format } from "date-fns";
import { useNow } from "@/lib/lifeos/use-now";

export function TodayCard() {
  const now = useNow(60_000);
  const persian = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  return (
    <div className="panel flex shrink-0 flex-col justify-center px-5 py-3">
      <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
        {format(now, "EEEE")}
      </div>
      <div className="mt-0.5 text-lg font-semibold tracking-tight text-foreground">{format(now, "MMMM d, yyyy")}</div>
      <div dir="rtl" className="text-xs text-subtle">
        {persian}
      </div>
    </div>
  );
}
