"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function ConsensusDashboard() {
  const {
    finalAnswer,
    finalConsensusScore,
    faultyModels,
    participatingModels,
    weightedVotes,
    rounds,
    blockchain,
    status,
  } = useConsensusStore();

  const isComplete = status === "completed";
  const roundsCompleted = rounds.length;

  if (!isComplete && !finalAnswer) {
    return (
      <div className="glass-card p-8 flex flex-col items-center justify-center text-center">
        <div className="relative mb-4">
          <div
            className="w-20 h-20 rounded-full border-2 border-dashed flex items-center justify-center text-3xl"
            style={{ borderColor: "rgba(0, 245, 255, 0.2)" }}
          >
            🎯
          </div>
          {status === "processing" && (
            <div
              className="absolute inset-0 rounded-full border-2 animate-spin"
              style={{
                borderColor: "rgba(0, 245, 255, 0.4) transparent transparent transparent",
              }}
            />
          )}
        </div>
        <p className="text-gray-400 text-sm">
          {status === "processing"
            ? "Consensus deliberation in progress..."
            : "Submit a prompt to begin consensus"}
        </p>
      </div>
    );
  }

  const scorePercent = finalConsensusScore * 100;
  const validModels = participatingModels.filter(
    (m) => !faultyModels.includes(m)
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 relative overflow-hidden"
      >
        {/* Animated background glow */}
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            background:
              scorePercent >= 66.67
                ? "radial-gradient(ellipse at 50% 0%, #00f5ff, transparent 70%)"
                : "radial-gradient(ellipse at 50% 0%, #ff6b00, transparent 70%)",
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between mb-6 relative z-10">
          <div>
            <h2 className="text-lg font-bold gradient-text-cyan-purple">
              Consensus Result
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {roundsCompleted} deliberation round{roundsCompleted !== 1 ? "s" : ""} •{" "}
              {validModels.length}/{participatingModels.length} validators
            </p>
          </div>

          {/* Consensus score ring */}
          <div className="relative flex items-center justify-center">
            <svg width="80" height="80" className="-rotate-90">
              <circle
                cx="40" cy="40" r="34"
                fill="none"
                stroke="rgba(255,255,255,0.05)"
                strokeWidth="6"
              />
              <motion.circle
                cx="40" cy="40" r="34"
                fill="none"
                stroke={scorePercent >= 66.67 ? "#00f5ff" : "#ff6b00"}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 34}`}
                initial={{ strokeDashoffset: 2 * Math.PI * 34 }}
                animate={{
                  strokeDashoffset:
                    2 * Math.PI * 34 * (1 - scorePercent / 100),
                }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                style={{
                  filter: `drop-shadow(0 0 6px ${
                    scorePercent >= 66.67 ? "#00f5ff" : "#ff6b00"
                  })`,
                }}
              />
            </svg>
            <div className="absolute text-center">
              <div
                className="text-lg font-bold font-mono"
                style={{ color: scorePercent >= 66.67 ? "#00f5ff" : "#ff6b00" }}
              >
                {scorePercent.toFixed(0)}%
              </div>
            </div>
          </div>
        </div>

        {/* Final Answer */}
        <div
          className="rounded-xl p-4 mb-4 relative z-10"
          style={{
            background: "rgba(0, 0, 0, 0.3)",
            border: "1px solid rgba(0, 245, 255, 0.1)",
          }}
        >
          <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">
            ✓ Consensus Answer
          </p>
          <p className="text-sm text-gray-200 leading-relaxed">{finalAnswer}</p>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mb-4 relative z-10">
          <div className="glass-dark p-3 rounded-lg text-center">
            <div className="text-xl font-bold neon-text-cyan font-mono">
              {validModels.length}
            </div>
            <div className="text-xs text-gray-600">Valid Validators</div>
          </div>
          <div className="glass-dark p-3 rounded-lg text-center">
            <div
              className="text-xl font-bold font-mono"
              style={{ color: faultyModels.length > 0 ? "#ff0080" : "#00ff88" }}
            >
              {faultyModels.length}
            </div>
            <div className="text-xs text-gray-600">Faulty Nodes</div>
          </div>
          <div className="glass-dark p-3 rounded-lg text-center">
            <div className="text-xl font-bold text-purple-400 font-mono">
              {roundsCompleted}
            </div>
            <div className="text-xs text-gray-600">Rounds</div>
          </div>
        </div>

        {/* Weighted votes */}
        {Object.keys(weightedVotes).length > 0 && (
          <div className="relative z-10">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-2">
              Voting Weights
            </p>
            <div className="space-y-1.5">
              {Object.entries(weightedVotes)
                .sort(([, a], [, b]) => b - a)
                .map(([modelId, weight]) => (
                  <div key={modelId} className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 font-mono w-24 flex-shrink-0 truncate">
                      {modelId}
                    </span>
                    <div className="flex-1 progress-bar">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${weight * 100}%` }}
                        transition={{ duration: 0.8, delay: 0.1 }}
                        className="h-full rounded-full"
                        style={{
                          background: faultyModels.includes(modelId)
                            ? "linear-gradient(90deg, #ff0080, #ff008055)"
                            : "linear-gradient(90deg, #00f5ff, #00f5ff55)",
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono text-gray-400 w-10 text-right">
                      {(weight * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Blockchain verification badge */}
        {blockchain?.success && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-4 flex items-center gap-2 p-3 rounded-lg relative z-10"
            style={{
              background: "rgba(0, 255, 136, 0.08)",
              border: "1px solid rgba(0, 255, 136, 0.3)",
            }}
          >
            <span className="text-lg">⛓</span>
            <div>
              <p className="text-xs neon-text-green font-semibold">
                Ethereum Verified
              </p>
              <p className="text-xs text-gray-600 font-mono">
                {blockchain.txHash?.slice(0, 24)}...
              </p>
            </div>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
