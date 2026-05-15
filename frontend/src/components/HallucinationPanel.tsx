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
    <div className="glass-card p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-300">
          Hallucination Detector
        </h3>
        {detectedHallucinations.length > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="bg-red-500/20 text-red-400 text-xs px-2 py-1 rounded-full border border-red-500/30 font-mono"
          >
            {detectedHallucinations.length} FAULTY
          </motion.span>
        )}
      </div>

      {detectedHallucinations.length === 0 ? (
        <div className="flex flex-col items-center py-6 text-center">
          <div className="text-3xl mb-2">🛡</div>
          <p className="text-neon-green text-sm font-semibold">All validators clean</p>
          <p className="text-gray-500 text-xs mt-1">No hallucinations detected</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {detectedHallucinations.map((h) => (
              <motion.div
                key={h.modelId}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="rounded-lg p-3 border"
                style={{
                  background:
                    h.severity === "severe"
                      ? "rgba(255, 0, 128, 0.1)"
                      : "rgba(255, 107, 0, 0.1)",
                  borderColor:
                    h.severity === "severe"
                      ? "rgba(255, 0, 128, 0.3)"
                      : "rgba(255, 107, 0, 0.3)",
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="text-xs font-bold font-mono"
                    style={{
                      color:
                        h.severity === "severe" ? "#ff0080" : "#ff6b00",
                    }}
                  >
                    {h.modelId}
                  </span>
                  <span
                    className="text-xs px-2 py-0.5 rounded font-mono uppercase"
                    style={{
                      background:
                        h.severity === "severe"
                          ? "rgba(255, 0, 128, 0.2)"
                          : "rgba(255, 107, 0, 0.2)",
                      color:
                        h.severity === "severe" ? "#ff0080" : "#ff6b00",
                    }}
                  >
                    {h.severity}
                  </span>
                </div>
                <p className="text-xs text-gray-400">{h.details}</p>

                {/* Hallucination score bar */}
                <div className="progress-bar mt-2">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${h.score * 100}%`,
                      background:
                        h.severity === "severe"
                          ? "linear-gradient(90deg, #ff0080, #ff008088)"
                          : "linear-gradient(90deg, #ff6b00, #ff6b0088)",
                    }}
                  />
                </div>
                <div className="text-right text-xs text-gray-600 mt-0.5 font-mono">
                  {(h.score * 100).toFixed(0)}% hallucination probability
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* PBFT node status */}
      <div className="mt-4 pt-3 border-t border-gray-800">
        <p className="text-xs text-gray-500 mb-2">
          PBFT Status: n=7, f_max=2
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {currentRoundData?.responses.map((resp) => {
            const isFaulty = faultyNodes.includes(resp.modelId);
            return (
              <div
                key={resp.modelId}
                className="text-xs px-2 py-1 rounded font-mono flex items-center gap-1"
                style={{
                  background: isFaulty
                    ? "rgba(255, 0, 128, 0.15)"
                    : "rgba(0, 255, 136, 0.1)",
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: isFaulty
                    ? "rgba(255, 0, 128, 0.3)"
                    : "rgba(0, 255, 136, 0.2)",
                  color: isFaulty ? "#ff0080" : "#00ff88",
                }}
              >
                <span>{isFaulty ? "⚠" : "✓"}</span>
                <span>{resp.modelId}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
