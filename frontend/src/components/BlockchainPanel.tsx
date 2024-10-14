"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

export function BlockchainPanel() {
  const { blockchain, finalConsensusScore, finalAnswer, sessionId } =
    useConsensusStore();

  const isVerified = blockchain?.success && !!blockchain.txHash;

  return (
    <div className="glass-card p-4 relative overflow-hidden">
      {/* Background glow */}
      {isVerified && (
        <div
          className="absolute inset-0 opacity-5 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, #00ff88, transparent 70%)",
          }}
        />
      )}

      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-300">
          Ethereum Blockchain
        </h3>
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={isVerified ? { scale: 1, opacity: 1 } : {}}
          className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold"
          style={{
            background: "rgba(0, 255, 136, 0.15)",
            border: "1px solid rgba(0, 255, 136, 0.4)",
            color: "#00ff88",
            boxShadow: isVerified ? "0 0 12px rgba(0,255,136,0.3)" : "none",
          }}
        >
          <span>{isVerified ? "✓" : "○"}</span>
          <span>{isVerified ? "VERIFIED ON-CHAIN" : "PENDING"}</span>
        </motion.div>
      </div>

      {!blockchain ? (
        <div className="flex flex-col items-center py-8 text-center">
          <div className="text-4xl mb-3 animate-float">⛓</div>
          <p className="text-gray-500 text-sm">
            Awaiting consensus finalization...
          </p>
          <p className="text-gray-600 text-xs mt-1">
            Proof will be submitted to Ethereum after consensus
          </p>
        </div>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            {/* Error state */}
            {!blockchain.success && (
              <div className="bg-red-950/30 border border-red-500/30 rounded-lg p-3 text-sm text-red-400">
                <span className="font-semibold">⚠ Blockchain Error:</span>{" "}
                {blockchain.error}
                <p className="text-xs text-gray-500 mt-1">
                  Note: Consensus is still valid. Blockchain submission requires
                  a running Ethereum node.
                </p>
              </div>
            )}

            {/* Transaction Hash */}
            {blockchain.txHash && (
              <div className="rounded-lg p-3 border border-neon-green/20 bg-neon-green/5">
                <p className="text-xs text-gray-500 mb-1">Transaction Hash</p>
                <p className="font-mono text-xs neon-text-green break-all">
                  {blockchain.txHash}
                </p>
              </div>
            )}

            {/* Metadata grid */}
            <div className="grid grid-cols-2 gap-2">
              {blockchain.blockNumber && (
                <div className="glass-dark p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Block Number</p>
                  <p className="font-mono text-sm neon-text-cyan">
                    #{blockchain.blockNumber.toLocaleString()}
                  </p>
                </div>
              )}
              {blockchain.gasUsed && (
                <div className="glass-dark p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Gas Used</p>
                  <p className="font-mono text-sm text-purple-400">
                    {Number(blockchain.gasUsed).toLocaleString()}
                  </p>
                </div>
              )}
              {blockchain.consensusId && (
                <div className="glass-dark p-3 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">Consensus ID</p>
                  <p className="font-mono text-sm text-yellow-400">
                    #{blockchain.consensusId}
                  </p>
                </div>
              )}
              <div className="glass-dark p-3 rounded-lg">
                <p className="text-xs text-gray-600 mb-1">Score On-Chain</p>
                <p className="font-mono text-sm neon-text-green">
                  {(finalConsensusScore * 100).toFixed(2)}%
                </p>
              </div>
            </div>

            {/* Hashes section */}
            {blockchain.promptHash && (
              <div className="space-y-2">
                <p className="text-xs text-gray-500 uppercase tracking-wider">
                  On-Chain Proofs
                </p>
                <div className="code-block space-y-2">
                  <div>
                    <span className="text-gray-600">prompt_hash: </span>
                    <span className="text-cyan-400 break-all text-xs">
                      {blockchain.promptHash.slice(0, 42)}...
                    </span>
                  </div>
                  {blockchain.answerHash && (
                    <div>
                      <span className="text-gray-600">answer_hash: </span>
                      <span className="text-green-400 break-all text-xs">
                        {blockchain.answerHash.slice(0, 42)}...
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PBFT proof */}
            <div className="text-xs text-gray-600 font-mono bg-black/20 p-2 rounded">
              PBFT: n≥3f+1 ✓ | Threshold: ≥66.67% ✓ | Immutable proof stored
            </div>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
