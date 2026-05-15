"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

const SEVERITY_TONE = {
  info: "text-ink-mute bg-surface-2 border-line",
  warning: "text-warning bg-[rgba(192,138,42,0.12)] border-[rgba(192,138,42,0.25)]",
  error: "text-danger bg-[rgba(192,82,82,0.12)] border-[rgba(192,82,82,0.25)]",
  success: "text-success bg-[rgba(30,138,106,0.12)] border-[rgba(30,138,106,0.25)]",
};

export function EventLog() {
  const { eventLog } = useConsensusStore();

  return (
    <div className="surface-card p-5 flex flex-col h-80">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Event stream</h3>
          <p className="text-xs text-ink-mute">Realtime system telemetry</p>
        </div>
        <span className="chip font-mono">{eventLog.length} events</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {eventLog.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-ink-mute text-xs">Events will stream here...</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {[...eventLog].reverse().map((event) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex items-start gap-3 text-xs p-3 rounded-lg border ${
                  SEVERITY_TONE[event.severity || "info"]
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current mt-1" />
                <div className="flex-1 min-w-0">
                  <p className="text-ink leading-tight">{event.message}</p>
                  <p className="text-[11px] text-ink-mute mt-1">{event.type}</p>
                </div>
                <span className="text-[11px] text-ink-mute font-mono flex-shrink-0">
                  {new Date(event.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
