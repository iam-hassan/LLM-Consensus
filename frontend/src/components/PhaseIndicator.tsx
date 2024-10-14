"use client";

import { motion } from "framer-motion";
import { useConsensusStore, ConsensusPhase } from "@/store/consensusStore";

const PHASE_LABELS: Record<ConsensusPhase, string> = {
  idle: "Awaiting Input",
  pre_prepare: "Pre-Prepare: Broadcast",
  prepare: "Prepare: Critique Round",
  commit: "Commit: PBFT Validation",
  forced_consensus: "Forced Consensus",
  blockchain: "Blockchain Verification",
  finalized: "Consensus Finalized",
  error: "Consensus Error",
};

const PHASES: ConsensusPhase[] = [
  "pre_prepare",
  "prepare",
  "commit",
  "forced_consensus",
  "blockchain",
  "finalized",
];

export function PhaseIndicator() {
  const { currentPhase, phaseMessage, wsConnected } = useConsensusStore();

  const currentIdx = PHASES.indexOf(currentPhase);

  return (
    <div className="surface-card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-mute">
            PBFT phase
          </p>
          <motion.p
            key={currentPhase}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm font-semibold text-ink"
          >
            {PHASE_LABELS[currentPhase]}
          </motion.p>
        </div>
        <span className={`badge ${wsConnected ? "badge-success" : "badge-warning"}`}>
          {wsConnected ? "Live" : "Offline"}
        </span>
      </div>

      {phaseMessage && (
        <motion.p
          key={phaseMessage}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs text-ink-mute mb-4"
        >
          {phaseMessage}
        </motion.p>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {PHASES.map((phase, idx) => (
            <div key={phase} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  currentPhase === "idle"
                    ? "bg-line"
                    : idx < currentIdx
                    ? "bg-accent"
                    : idx === currentIdx
                    ? "bg-accent/50 animate-pulse-soft"
                    : "bg-line"
                }`}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-ink-mute">
          <span>Prepare</span>
          <span>Finalize</span>
        </div>
      </div>
    </div>
  );
}
