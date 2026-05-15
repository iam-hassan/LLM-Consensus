"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

const SEVERITY_COLORS = {
  info: "text-gray-400",
  warning: "text-yellow-400",
  error: "text-red-400",
  success: "text-green-400",
};

const SEVERITY_BG = {
  info: "bg-gray-900/50",
  warning: "bg-yellow-950/30",
  error: "bg-red-950/30",
  success: "bg-green-950/30",
};

const TYPE_ICONS: Record<string, string> = {
  connected: "🔗",
  subscribed: "📡",
  session_started: "🚀",
  model_response: "🤖",
  critique_result: "🔍",
  pbft_phase: "⚙",
  hallucination: "⚠",
  round_complete: "✓",
  consensus_reached: "🎯",
  blockchain: "⛓",
  error: "✕",
  default: "•",
};

export function EventLog() {
  const { eventLog } = useConsensusStore();

  return (
    <div className="glass-card p-4 flex flex-col h-80">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">Live Event Log</h3>
        <span className="text-xs text-gray-600 font-mono">
          {eventLog.length} events
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1 pr-1">
        {eventLog.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-gray-600 text-xs">Events will stream here...</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {[...eventLog].reverse().map((event) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex items-start gap-2 text-xs p-2 rounded ${
                  SEVERITY_BG[event.severity || "info"]
                }`}
              >
                <span className="flex-shrink-0 mt-0.5">
                  {TYPE_ICONS[event.type] || TYPE_ICONS.default}
                </span>
                <div className="flex-1 min-w-0">
                  <span
                    className={`${
                      SEVERITY_COLORS[event.severity || "info"]
                    } leading-tight`}
                  >
                    {event.message}
                  </span>
                </div>
                <span className="text-gray-700 font-mono flex-shrink-0 text-xs">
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
