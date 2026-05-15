"use client";

import { motion } from "framer-motion";
import { useConsensusStore, ConsensusPhase } from "@/store/consensusStore";

const PHASE_LABELS: Record<ConsensusPhase, string> = {
  idle: "Awaiting Input",
  pre_prepare: "Pre-Prepare: Broadcasting to Validators",
  prepare: "Prepare: Critique Round",
  commit: "Commit: PBFT Validation",
  forced_consensus: "Forced Consensus Activation",
  blockchain: "Ethereum Finalization",
  finalized: "Consensus Finalized",
  error: "Error",
};

const PHASE_COLORS: Record<ConsensusPhase, string> = {
  idle: "text-gray-400",
  pre_prepare: "neon-text-cyan",
  prepare: "text-blue-400",
  commit: "text-purple-400",
  forced_consensus: "text-yellow-400",
  blockchain: "neon-text-green",
  finalized: "neon-text-green",
  error: "text-red-400",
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
    <div className="glass-card p-4 relative overflow-hidden">
      {/* Scanner line animation when active */}
      {currentPhase !== "idle" && currentPhase !== "finalized" && (
        <div className="scanner-line" />
      )}

      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
          PBFT Phase
        </h3>
        <div className="flex items-center gap-2">
          <div className={`status-dot ${wsConnected ? "active" : "error"}`} />
          <span className="text-xs text-gray-500">
            {wsConnected ? "Live" : "Disconnected"}
          </span>
        </div>
      </div>

      {/* Phase label */}
      <motion.p
        key={currentPhase}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className={`text-sm font-semibold mb-3 ${PHASE_COLORS[currentPhase]}`}
      >
        {PHASE_LABELS[currentPhase]}
      </motion.p>

      {/* Phase message */}
      {phaseMessage && (
        <motion.p
          key={phaseMessage}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-xs text-gray-400 mb-3 font-mono"
        >
          {phaseMessage}
        </motion.p>
      )}

      {/* Progress steps */}
      <div className="flex items-center gap-1">
        {PHASES.slice(0, -1).map((phase, idx) => (
          <div key={phase} className="flex items-center gap-1 flex-1">
            <div
              className={`h-1 flex-1 rounded-full transition-all duration-500 ${
                idx < currentIdx
                  ? "bg-neon-cyan"
                  : idx === currentIdx
                  ? "bg-neon-cyan opacity-60 animate-pulse-slow"
                  : "bg-gray-700"
              }`}
              style={
                idx < currentIdx
                  ? { boxShadow: "0 0 8px rgba(0, 245, 255, 0.6)" }
                  : undefined
              }
            />
          </div>
        ))}
      </div>

      <div className="flex justify-between mt-1">
        <span className="text-xs text-gray-600">Pre-Prepare</span>
        <span className="text-xs text-gray-600">Blockchain</span>
      </div>
    </div>
  );
}
