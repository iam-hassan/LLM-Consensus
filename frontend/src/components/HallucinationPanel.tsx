"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function HallucinationPanel() {
  const { hallucinationDetails, rounds, currentRound } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);
  const faultyNodes = currentRoundData?.faultyNodes || [];
  const detectedHallucinations = hallucinationDetails.filter(
    (h) => h.isHallucinating
  );

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Hallucination monitoring</h3>
          <p className="text-xs text-ink-mute">Integrity and semantic stability</p>
        </div>
        <motion.span
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`badge ${detectedHallucinations.length > 0 ? "badge-warning" : "badge-success"}`}
        >
          {detectedHallucinations.length > 0
            ? `${detectedHallucinations.length} flagged`
            : "All clear"}
        </motion.span>
      </div>

      {detectedHallucinations.length === 0 ? (
        <div className="surface-card-soft p-5 text-center">
          <p className="text-sm font-semibold text-ink">Validators stable</p>
          <p className="text-xs text-ink-mute mt-1">
            No hallucination patterns detected in the current round
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {detectedHallucinations.map((h) => (
              <motion.div
                key={h.modelId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="surface-card-soft p-3"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-ink">{h.modelId}</span>
                  <span className="badge badge-warning">{h.severity}</span>
                </div>
                <p className="text-xs text-ink-soft">{h.details}</p>
                <div className="mt-2">
                  <div className="h-2 rounded-full bg-surface-3 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${h.score * 100}%`,
                        background:
                          "linear-gradient(90deg, rgba(192,138,42,0.85), rgba(192,138,42,0.4))",
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-ink-mute mt-1 font-mono">
                    {Math.round(h.score * 100)}% risk
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <div className="mt-4 pt-3 border-t border-line">
        <p className="text-xs text-ink-mute mb-2">Validator trust map</p>
        <div className="flex items-center gap-2 flex-wrap">
          {currentRoundData?.responses.map((resp) => {
            const isFaulty = faultyNodes.includes(resp.modelId);
            return (
              <span
                key={resp.modelId}
                className="text-xs px-2 py-1 rounded-full font-mono border"
                style={{
                  background: isFaulty ? "rgba(192,82,82,0.12)" : "rgba(30,138,106,0.12)",
                  borderColor: isFaulty ? "rgba(192,82,82,0.3)" : "rgba(30,138,106,0.3)",
                  color: isFaulty ? "#c05252" : "#1e8a6a",
                }}
              >
                {resp.modelId}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
