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
      <div className="surface-card p-8 flex flex-col items-center justify-center text-center">
        <div className="relative mb-4 w-16 h-16 rounded-full border border-dashed border-line flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-accent/40" />
          {status === "processing" && (
            <div className="absolute inset-0 rounded-full border-2 border-accent/30 border-t-transparent animate-spin" />
          )}
        </div>
        <p className="text-ink-soft text-sm">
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

  const meetsThreshold = scorePercent >= 66.67;
  const scoreColor = meetsThreshold
    ? "rgb(var(--accent))"
    : "rgb(var(--warning))";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface-card p-6 md:p-7 relative overflow-hidden"
      >
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-accent/10 via-transparent to-transparent" />

        <div className="flex flex-wrap items-start justify-between gap-4 relative z-10 mb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-ink-mute">
              Consensus result
            </p>
            <h3 className="text-lg font-semibold text-ink">Final synthesis</h3>
            <p className="text-xs text-ink-mute mt-1">
              {roundsCompleted} round{roundsCompleted !== 1 ? "s" : ""} completed •{" "}
              {validModels.length}/{participatingModels.length} validators
            </p>
          </div>

          <div className="relative flex items-center justify-center">
            <svg width="76" height="76" className="-rotate-90">
              <circle
                cx="38"
                cy="38"
                r="32"
                fill="none"
                stroke="rgb(var(--line))"
                strokeWidth="6"
              />
              <motion.circle
                cx="38"
                cy="38"
                r="32"
                fill="none"
                stroke={scoreColor}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 32}`}
                initial={{ strokeDashoffset: 2 * Math.PI * 32 }}
                animate={{
                  strokeDashoffset:
                    2 * Math.PI * 32 * (1 - scorePercent / 100),
                }}
                transition={{ duration: 1.4, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute text-center">
              <div className="text-lg font-semibold text-ink">
                {scorePercent.toFixed(0)}%
              </div>
              <div className="text-[11px] text-ink-mute">score</div>
            </div>
          </div>
        </div>

        <div className="surface-card-soft p-4 mb-5 relative z-10">
          <p className="text-xs uppercase tracking-[0.2em] text-ink-mute mb-2">
            Consensus answer
          </p>
          <p className="text-sm text-ink-soft leading-relaxed">{finalAnswer}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 relative z-10">
          <div className="surface-card-soft p-3 text-center">
            <div className="text-lg font-semibold text-ink">{validModels.length}</div>
            <div className="text-xs text-ink-mute">Valid validators</div>
          </div>
          <div className="surface-card-soft p-3 text-center">
            <div className="text-lg font-semibold text-ink">
              {faultyModels.length}
            </div>
            <div className="text-xs text-ink-mute">Flagged nodes</div>
          </div>
          <div className="surface-card-soft p-3 text-center">
            <div className="text-lg font-semibold text-ink">{roundsCompleted}</div>
            <div className="text-xs text-ink-mute">Rounds</div>
          </div>
        </div>

        {Object.keys(weightedVotes).length > 0 && (
          <div className="relative z-10">
            <p className="text-xs uppercase tracking-[0.2em] text-ink-mute mb-3">
              Voting weights
            </p>
            <div className="space-y-2">
              {Object.entries(weightedVotes)
                .sort(([, a], [, b]) => b - a)
                .map(([modelId, weight]) => (
                  <div key={modelId} className="flex items-center gap-3">
                    <span className="text-xs text-ink-mute font-mono w-24 truncate">
                      {modelId}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-surface-3 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${weight * 100}%` }}
                        transition={{ duration: 0.8, delay: 0.1 }}
                        className="h-full rounded-full"
                        style={{
                          background: faultyModels.includes(modelId)
                            ? "linear-gradient(90deg, rgba(192,82,82,0.8), rgba(192,82,82,0.4))"
                            : "linear-gradient(90deg, rgba(75,102,255,0.9), rgba(75,102,255,0.4))",
                        }}
                      />
                    </div>
                    <span className="text-xs font-mono text-ink-mute w-10 text-right">
                      {(weight * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {blockchain?.success && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-5 flex items-center justify-between gap-3 p-3 rounded-lg border border-[rgba(30,138,106,0.2)] bg-[rgba(30,138,106,0.08)] relative z-10"
          >
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-success">
                Verified on-chain
              </p>
              <p className="text-xs text-ink-mute font-mono">
                {blockchain.txHash?.slice(0, 24)}...
              </p>
            </div>
            <span className="badge badge-success">Verified</span>
          </motion.div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
