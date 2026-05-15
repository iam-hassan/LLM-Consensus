"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function DebateTimeline() {
  const { rounds } = useConsensusStore();

  if (rounds.length === 0) {
    return (
      <div className="glass-card p-6 flex items-center justify-center h-32">
        <p className="text-gray-500 text-sm">Debate rounds will appear here...</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-4">
      <h3 className="text-sm font-semibold text-gray-300 mb-4">
        Debate Timeline
      </h3>

      <div className="relative">
        {/* Connecting line */}
        <div
          className="absolute left-4 top-4 bottom-4 w-px"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,245,255,0.6), rgba(191,0,255,0.3))",
          }}
        />

        <div className="space-y-4">
          <AnimatePresence>
            {rounds.map((round, idx) => {
              const isComplete =
                round.thresholdMet ||
                round.phase === "commit" ||
                round.phase === "finalized";
              const scorePercent = round.consensusScore * 100;

              return (
                <motion.div
                  key={round.roundNumber}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="flex items-start gap-4 pl-0"
                >
                  {/* Round node */}
                  <div
                    className="relative z-10 flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono"
                    style={{
                      background: isComplete
                        ? "rgba(0, 245, 255, 0.2)"
                        : "rgba(191, 0, 255, 0.15)",
                      border: `1px solid ${
                        isComplete
                          ? "rgba(0, 245, 255, 0.5)"
                          : "rgba(191, 0, 255, 0.4)"
                      }`,
                      color: isComplete ? "#00f5ff" : "#bf00ff",
                      boxShadow: `0 0 8px ${
                        isComplete
                          ? "rgba(0,245,255,0.3)"
                          : "rgba(191,0,255,0.2)"
                      }`,
                    }}
                  >
                    {round.roundNumber}
                  </div>

                  {/* Round details */}
                  <div className="flex-1 glass-dark p-3 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-gray-300">
                        Round {round.roundNumber}
                      </span>
                      <span
                        className="text-xs font-mono px-2 py-0.5 rounded"
                        style={{
                          background: isComplete
                            ? "rgba(0,245,255,0.1)"
                            : "rgba(191,0,255,0.1)",
                          color: isComplete ? "#00f5ff" : "#bf00ff",
                        }}
                      >
                        {round.phase.replace("_", " ").toUpperCase()}
                      </span>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 mb-2 text-center">
                      <div>
                        <div
                          className="text-sm font-bold font-mono"
                          style={{
                            color:
                              scorePercent >= 66.67 ? "#00f5ff" : "#ff6b00",
                          }}
                        >
                          {scorePercent.toFixed(1)}%
                        </div>
                        <div className="text-xs text-gray-600">Score</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold font-mono text-green-400">
                          {round.validNodes.length}
                        </div>
                        <div className="text-xs text-gray-600">Valid</div>
                      </div>
                      <div>
                        <div className="text-sm font-bold font-mono text-red-400">
                          {round.faultyNodes.length}
                        </div>
                        <div className="text-xs text-gray-600">Faulty</div>
                      </div>
                    </div>

                    {/* Score bar */}
                    <div className="progress-bar">
                      <div
                        className="h-full rounded-full transition-all duration-1000"
                        style={{
                          width: `${Math.min(100, scorePercent)}%`,
                          background:
                            scorePercent >= 66.67
                              ? "linear-gradient(90deg, #00f5ff, #00f5ff66)"
                              : "linear-gradient(90deg, #ff6b00, #ff6b0066)",
                        }}
                      />
                    </div>

                    {/* Faulty models */}
                    {round.faultyNodes.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {round.faultyNodes.map((node) => (
                          <span
                            key={node}
                            className="text-xs px-1.5 py-0.5 rounded font-mono"
                            style={{
                              background: "rgba(255,0,128,0.1)",
                              color: "#ff0080",
                              border: "1px solid rgba(255,0,128,0.2)",
                            }}
                          >
                            ⚠ {node}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* PBFT validity */}
                    <div className="mt-1 text-xs font-mono text-gray-600">
                      PBFT:{" "}
                      <span
                        style={{ color: round.pbftValid ? "#00ff88" : "#ff0080" }}
                      >
                        {round.pbftValid ? "n≥3f+1 ✓" : "n<3f+1 ✗"}
                      </span>
                      {" "}| Threshold:{" "}
                      <span
                        style={{ color: round.thresholdMet ? "#00ff88" : "#ff6b00" }}
                      >
                        {round.thresholdMet ? "Met ✓" : "Not met"}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
