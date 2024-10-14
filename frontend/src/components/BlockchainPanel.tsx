"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function BlockchainPanel() {
  const { blockchain, finalConsensusScore } = useConsensusStore();

  const isVerified = blockchain?.success && !!blockchain.txHash;
  const statusTone = isVerified
    ? "badge-success"
    : blockchain
    ? "badge-warning"
    : "badge-neutral";
  const statusLabel = isVerified
    ? "Verified"
    : blockchain
    ? "Pending"
    : "Awaiting";

  return (
    <div className="surface-card p-5 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-accent/10 via-transparent to-transparent" />

      <div className="flex items-center justify-between mb-4 relative z-10">
        <div>
          <h3 className="text-sm font-semibold text-ink">Blockchain verification</h3>
          <p className="text-xs text-ink-mute">Ethereum finality and proof metadata</p>
        </div>
        <motion.span
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`badge ${statusTone}`}
        >
          {statusLabel}
        </motion.span>
      </div>

      {!blockchain ? (
        <div className="flex flex-col items-center py-8 text-center relative z-10">
          <div className="w-12 h-12 rounded-full border border-line bg-surface-2 animate-pulse-soft" />
          <p className="text-ink-soft text-sm mt-4">
            Awaiting consensus finalization...
          </p>
          <p className="text-ink-mute text-xs mt-1">
            Proof will be submitted to Ethereum after consensus
          </p>
        </div>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 relative z-10"
          >
            {/* Error state */}
            {!blockchain.success && (
              <div className="bg-[rgba(192,82,82,0.12)] border border-[rgba(192,82,82,0.25)] rounded-lg p-3 text-sm text-danger">
                <span className="font-semibold">Blockchain error:</span> {blockchain.error}
                <p className="text-xs text-ink-mute mt-1">
                  Consensus remains valid. On-chain submission requires an
                  Ethereum node.
                </p>
              </div>
            )}

            {/* Transaction Hash */}
            {blockchain.txHash && (
              <div className="surface-card-soft p-3">
                <p className="text-xs text-ink-mute mb-1">Transaction hash</p>
                <p className="font-mono text-xs text-ink break-all">
                  {blockchain.txHash}
                </p>
              </div>
            )}

            {/* Metadata grid */}
            <div className="grid grid-cols-2 gap-3">
              {blockchain.blockNumber && (
                <div className="surface-card-soft p-3">
                  <p className="text-xs text-ink-mute mb-1">Block number</p>
                  <p className="font-mono text-sm text-ink">
                    #{blockchain.blockNumber.toLocaleString()}
                  </p>
                </div>
              )}
              {blockchain.gasUsed && (
                <div className="surface-card-soft p-3">
                  <p className="text-xs text-ink-mute mb-1">Gas used</p>
                  <p className="font-mono text-sm text-ink">
                    {Number(blockchain.gasUsed).toLocaleString()}
                  </p>
                </div>
              )}
              {blockchain.consensusId && (
                <div className="surface-card-soft p-3">
                  <p className="text-xs text-ink-mute mb-1">Consensus ID</p>
                  <p className="font-mono text-sm text-ink">
                    #{blockchain.consensusId}
                  </p>
                </div>
              )}
              <div className="surface-card-soft p-3">
                <p className="text-xs text-ink-mute mb-1">Consensus score</p>
                <p className="font-mono text-sm text-ink">
                  {(finalConsensusScore * 100).toFixed(2)}%
                </p>
              </div>
            </div>

            {/* Hashes section */}
            {blockchain.promptHash && (
              <div className="space-y-2">
                <p className="text-xs text-ink-mute uppercase tracking-[0.2em]">
                  On-chain proofs
                </p>
                <div className="surface-card-soft p-3 space-y-2 font-mono text-xs">
                  <div>
                    <span className="text-ink-mute">prompt_hash: </span>
                    <span className="text-ink break-all">
                      {blockchain.promptHash.slice(0, 42)}...
                    </span>
                  </div>
                  {blockchain.answerHash && (
                    <div>
                      <span className="text-ink-mute">answer_hash: </span>
                      <span className="text-ink break-all">
                        {blockchain.answerHash.slice(0, 42)}...
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="text-xs text-ink-mute font-mono bg-surface-2 p-2 rounded">
              PBFT: n{">=3f+1"} | Threshold: 66.67% | Immutable proof stored
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
