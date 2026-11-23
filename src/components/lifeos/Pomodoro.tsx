import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import { toast } from "sonner";
import { useLife } from "@/lib/lifeos/store";
import { formatClock, POMODORO_SECONDS, pomodoroRemaining, toDateKey } from "@/lib/lifeos/logic";
import {
  completePomodoro,
  pausePomodoro,
  resetPomodoro,
  setPomodoroMode,
  startPomodoro,
} from "@/lib/lifeos/actions";
import { cn } from "@/lib/utils";

function chime() {
  try {
    const Ctx = window.AudioContext;
    const ctx = new Ctx();
    [0, 0.18, 0.36].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = [880, 1175, 1568][i] ?? 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.55);
    });
  } catch {
    // Audio unavailable — the toast still fires.
  }
}

export function Pomodoro() {
  const { pomodoro, pomodorosByDate } = useLife();
  const [now, setNow] = useState(() => Date.now());
  const running = pomodoro.endsAt !== null;
  const remaining = pomodoroRemaining(pomodoro, now);
  const total = POMODORO_SECONDS[pomodoro.mode];
  const today = toDateKey(new Date(now));
  const sessions = pomodorosByDate[today] ?? 0;
  const completing = useRef(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [running]);

  useEffect(() => {
    if (running && remaining === 0 && !completing.current) {
      completing.current = true;
      const wasFocus = pomodoro.mode === "focus";
      completePomodoro(today);
      chime();
      toast(wasFocus ? "Focus session complete" : "Break's over", {
        description: wasFocus ? "Take 5 minutes. Stand up, stretch, hydrate." : "Back to deep work — 25 minutes.",
      });
    }
    if (!running) completing.current = false;
  }, [running, remaining, pomodoro.mode, today]);

  useEffect(() => {
    if (!running) return;
    const prev = document.title;
    document.title = `${formatClock(remaining)} · ${pomodoro.mode === "focus" ? "Focus" : "Break"}`;
    return () => {
      document.title = prev;
    };
  }, [running, remaining, pomodoro.mode]);

  const R = 26;
  const C = 2 * Math.PI * R;
  const pct = 1 - remaining / total;
  const isFocus = pomodoro.mode === "focus";

  return (
    <div className="panel flex items-center gap-4 px-4 py-3">
      <div className="relative grid size-16 shrink-0 place-items-center">
        <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
          <circle cx="32" cy="32" r={R} fill="none" strokeWidth="4" className="stroke-muted" />
          <circle
            cx="32"
            cy="32"
            r={R}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            className={cn("transition-[stroke-dashoffset] duration-300", isFocus ? "stroke-signal" : "stroke-cat-health")}
          />
        </svg>
        <Timer className={cn("size-4", isFocus ? "text-signal" : "text-cat-health")} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1 rounded-md bg-muted p-0.5 text-[11px]">
          {(["focus", "break"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPomodoroMode(m)}
              className={cn(
                "flex-1 rounded px-2 py-0.5 font-medium transition-colors",
                pomodoro.mode === m ? "bg-surface-raised text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m === "focus" ? "Focus 25" : "Break 5"}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex items-baseline justify-between gap-2">
          <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {formatClock(remaining)}
          </span>
          <span className="text-[11px] text-muted-foreground" title="Focus sessions finished today">
            {sessions} 🍅 today
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={running ? pausePomodoro : startPomodoro}
          aria-label={running ? "Pause timer" : "Start timer"}
          className={cn(
            "grid size-8 place-items-center rounded-md transition-colors",
            running ? "bg-secondary text-foreground hover:bg-accent" : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={resetPomodoro}
            aria-label="Reset timer"
            className="grid size-[15px] place-items-center rounded text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => setPomodoroMode(isFocus ? "break" : "focus")}
            aria-label="Skip to next session"
            className="grid size-[15px] place-items-center rounded text-muted-foreground hover:text-foreground"
          >
            <SkipForward className="size-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
