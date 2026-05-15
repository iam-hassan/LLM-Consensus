"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore, ModelResponseData } from "@/store/consensusStore";

const MODEL_COLORS: Record<string, string> = {
  nemotron: "#00f5ff",
  deepseek: "#bf00ff",
  gemma: "#00ff88",
  minimax: "#ff6b00",
  qwen: "#ff0080",
  llama: "#ffd700",
  "gpt-oss": "#7c3aed",
};

const MODEL_ICONS: Record<string, string> = {
  nemotron: "⚡",
  deepseek: "🔍",
  gemma: "🌐",
  minimax: "🎯",
  qwen: "⚙",
  llama: "🦙",
  "gpt-oss": "🤖",
};

function ModelCard({ response, round }: { response: ModelResponseData; round: number }) {
  const color = MODEL_COLORS[response.modelId] || "#00f5ff";
  const icon = MODEL_ICONS[response.modelId] || "🤖";
  const isHallucinating = response.isHallucinating;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="glass-card p-4 relative overflow-hidden"
      style={{
        borderColor: isHallucinating
          ? "rgba(255, 0, 128, 0.4)"
          : `${color}22`,
        boxShadow: isHallucinating
          ? "0 0 20px rgba(255, 0, 128, 0.2)"
          : `0 0 20px ${color}11`,
      }}
    >
      {/* Hallucination warning overlay */}
      {isHallucinating && (
        <div className="absolute top-0 right-0 bg-red-500/20 text-red-400 text-xs px-2 py-1 rounded-bl-lg font-mono flex items-center gap-1">
          <span>⚠</span>
          <span>
            {response.hallucinationSeverity?.toUpperCase() || "FLAGGED"}
          </span>
        </div>
      )}

      {/* Model header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">{icon}</span>
          <div>
            <p
              className="text-sm font-bold"
              style={{ color }}
            >
              {response.displayName}
            </p>
            <p className="text-xs text-gray-500 font-mono">{response.modelId}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold" style={{ color }}>
            {(response.confidence * 100).toFixed(0)}%
          </div>
          <div className="text-xs text-gray-500">confidence</div>
        </div>
      </div>

      {/* Confidence bar */}
      <div className="progress-bar mb-3">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${response.confidence * 100}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="h-full rounded-full"
          style={{
            background: isHallucinating
              ? "linear-gradient(90deg, #ff0080, #ff006688)"
              : `linear-gradient(90deg, ${color}, ${color}88)`,
            boxShadow: `0 0 8px ${isHallucinating ? "#ff0080" : color}44`,
          }}
        />
      </div>

      {/* Error state */}
      {response.error ? (
        <div className="text-red-400 text-xs font-mono bg-red-950/30 p-2 rounded">
          Error: {response.error}
        </div>
      ) : (
        <>
          {/* Answer */}
          <div className="mb-3">
            <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Answer</p>
            <p className="text-sm text-gray-300 leading-relaxed line-clamp-4">
              {response.answer}
            </p>
          </div>

          {/* Reasoning (collapsed) */}
          <details className="group">
            <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-300 transition-colors list-none flex items-center gap-1">
              <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
              View Reasoning
            </summary>
            <div className="mt-2 text-xs text-gray-400 leading-relaxed font-mono bg-black/30 p-2 rounded max-h-40 overflow-y-auto">
              {response.reasoning}
            </div>
          </details>

          {/* Hallucination details */}
          {isHallucinating && response.hallucinationDetails && (
            <div className="mt-2 text-xs text-red-400 bg-red-950/20 p-2 rounded border border-red-500/20">
              <span className="font-semibold">Detection:</span>{" "}
              {response.hallucinationDetails}
            </div>
          )}
        </>
      )}

      {/* Processing time */}
      <div className="mt-2 text-xs text-gray-600 font-mono text-right">
        {response.processingTimeMs}ms
      </div>
    </motion.div>
  );
}

export function ModelResponseGrid() {
  const { rounds, currentRound } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);
  const responses = currentRoundData?.responses || [];

  if (responses.length === 0) {
    return (
      <div className="glass-card p-8 flex flex-col items-center justify-center text-center">
        <div className="text-4xl mb-3 animate-pulse-slow">🤖</div>
        <p className="text-gray-400">Waiting for LLM validators to respond...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">
          Validator Responses
          <span className="ml-2 text-xs text-gray-500">Round {currentRound}</span>
        </h3>
        <span className="text-xs text-gray-500">
          {responses.length}/7 validators
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
        <AnimatePresence>
          {responses.map((resp) => (
            <ModelCard key={resp.modelId} response={resp} round={currentRound} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
