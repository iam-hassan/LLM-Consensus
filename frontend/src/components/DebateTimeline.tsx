"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function DebateTimeline() {
  const { rounds } = useConsensusStore();

  if (rounds.length === 0) {
    return (
      <div className="surface-card p-6 flex items-center justify-center h-32">
        <p className="text-ink-mute text-sm">Debate rounds will appear here...</p>
      </div>
    );
  }

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Debate timeline</h3>
          <p className="text-xs text-ink-mute">Reasoning evolution across rounds</p>
        </div>
        <span className="chip">{rounds.length} rounds</span>
      </div>

      <div className="relative pl-6">
        <div className="absolute left-2 top-2 bottom-2 w-px bg-line" />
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
                  transition={{ delay: idx * 0.08 }}
                  className="relative"
                >
                  <div
                    className="absolute left-0 top-5 w-3 h-3 rounded-full border"
                    style={{
                      background: isComplete
                        ? "rgb(var(--accent))"
                        : "rgb(var(--surface))",
                      borderColor: isComplete
                        ? "rgb(var(--accent))"
                        : "rgb(var(--line-strong))",
                      boxShadow: isComplete
                        ? "0 0 0 4px rgba(75, 102, 255, 0.12)"
                        : "none",
                    }}
                  />

                  <div className="surface-card-soft p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div>
                        <p className="text-xs text-ink-mute uppercase tracking-[0.2em]">
                          Round {round.roundNumber}
                        </p>
                        <p className="text-sm font-semibold text-ink">
                          {round.phase.replace("_", " ")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge ${round.pbftValid ? "badge-success" : "badge-danger"}`}>
                          PBFT {round.pbftValid ? "valid" : "invalid"}
                        </span>
                        <span className={`badge ${round.thresholdMet ? "badge-success" : "badge-warning"}`}>
                          Threshold {round.thresholdMet ? "met" : "pending"}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center mb-3">
                      <div className="surface-card-soft p-2">
                        <p className="text-sm font-semibold text-ink">
                          {scorePercent.toFixed(1)}%
                        </p>
                        <p className="text-[11px] text-ink-mute">Score</p>
                      </div>
                      <div className="surface-card-soft p-2">
                        <p className="text-sm font-semibold text-ink">
                          {round.validNodes.length}
                        </p>
                        <p className="text-[11px] text-ink-mute">Valid</p>
                      </div>
                      <div className="surface-card-soft p-2">
                        <p className="text-sm font-semibold text-ink">
                          {round.faultyNodes.length}
                        </p>
                        <p className="text-[11px] text-ink-mute">Flagged</p>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-surface-3 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-1000"
                        style={{
                          width: `${Math.min(100, scorePercent)}%`,
                          background: isComplete
                            ? "linear-gradient(90deg, rgba(75,102,255,0.9), rgba(75,102,255,0.4))"
                            : "linear-gradient(90deg, rgba(192,138,42,0.9), rgba(192,138,42,0.35))",
                        }}
                      />
                    </div>

                    {round.critiques?.length > 0 && (
                      <details className="mt-3">
                        <summary className="text-xs text-ink-mute cursor-pointer hover:text-ink transition-colors">
                          View critique exchanges ({round.critiques.length})
                        </summary>
                        <div className="mt-2 space-y-2">
                          {round.critiques.map((critique, index) => (
                            <div key={`${critique.sourceModelId}-${index}`} className="surface-card-soft p-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-mute">
                                <span className="font-mono">
                                  {critique.sourceModelId} {"->"} {critique.targetModel}
                                </span>
                                <span>{Math.round(critique.agreementScore * 100)}% agreement</span>
                              </div>
                               <p className="text-xs text-ink-soft mt-1">{critique.critique}</p>
                              {critique.suggestedMiddleGround && (
                                <p className="text-[11px] text-accent mt-1">
                                  Middle ground: {critique.suggestedMiddleGround}
                                </p>
                              )}
                              {critique.contradictions?.length > 0 && (
                                <p className="text-[11px] text-danger mt-1">
                                  Contradictions: {critique.contradictions.join("; ")}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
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
