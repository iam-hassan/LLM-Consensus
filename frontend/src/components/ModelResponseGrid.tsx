"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useConsensusStore, ModelResponseData } from "@/store/consensusStore";

const MODEL_COLORS: Record<string, string> = {
  nemotron: "#4b66ff",
  deepseek: "#8a6cff",
  gemma: "#3cb08c",
  minimax: "#f0a34b",
  qwen: "#e07ba6",
  llama: "#9b8afb",
  "gpt-oss": "#4b91c7",
};

function getAgreementLabel(score: number | null) {
  if (score === null) return "Awaiting";
  if (score >= 0.7) return "Aligned";
  if (score >= 0.5) return "Mixed";
  return "Divergent";
}

function ModelCard({
  response,
  agreementScore,
}: {
  response: ModelResponseData;
  agreementScore: number | null;
}) {
  const color = MODEL_COLORS[response.modelId] || "#00f5ff";
  const isHallucinating = response.isHallucinating;
  const agreementLabel = getAgreementLabel(agreementScore);
  const agreementPercent =
    agreementScore === null ? "--" : `${Math.round(agreementScore * 100)}%`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="surface-card p-4 relative overflow-hidden"
      style={{
        borderColor: isHallucinating
          ? "rgba(192, 82, 82, 0.35)"
          : `${color}33`,
      }}
    >
      <div className="absolute inset-x-0 top-0 h-0.5" style={{ background: color }} />

      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-sm font-semibold text-ink">{response.displayName}</p>
          <p className="text-xs text-ink-mute font-mono">{response.modelId}</p>
        </div>
        <div className="flex items-center gap-2">
          {isHallucinating ? (
            <span className="badge badge-danger">Flagged</span>
          ) : (
            <span className="badge badge-success">Stable</span>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs text-ink-mute mb-1">
            <span>Confidence</span>
            <span>{Math.round(response.confidence * 100)}%</span>
          </div>
          <div className="h-2 rounded-full bg-surface-3 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${response.confidence * 100}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full rounded-full"
              style={{
                background: `linear-gradient(90deg, ${color}, ${color}55)`,
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="surface-card-soft p-2">
            <p className="text-ink-mute uppercase tracking-[0.18em]">Alignment</p>
            <p className="text-sm font-semibold text-ink mt-1">
              {agreementLabel}
            </p>
            <p className="text-ink-mute font-mono">{agreementPercent}</p>
          </div>
          <div className="surface-card-soft p-2">
            <p className="text-ink-mute uppercase tracking-[0.18em]">Latency</p>
            <p className="text-sm font-semibold text-ink mt-1">
              {response.processingTimeMs}ms
            </p>
            <p className="text-ink-mute font-mono">response time</p>
          </div>
        </div>
      </div>

      {response.error ? (
        <div className="mt-3 text-xs text-danger bg-[rgba(192,82,82,0.12)] border border-[rgba(192,82,82,0.2)] p-2 rounded">
          {response.error}
        </div>
      ) : (
        <>
          <div className="mt-4">
            <p className="text-xs uppercase tracking-[0.18em] text-ink-mute mb-2">
              Answer
            </p>
            <p className="text-sm text-ink-soft leading-relaxed line-clamp-4">
              {response.answer}
            </p>
          </div>

          <details className="group mt-3">
            <summary className="text-xs text-ink-mute cursor-pointer hover:text-ink transition-colors flex items-center justify-between">
              <span>Reasoning details</span>
              <span className="text-[11px]">Expand</span>
            </summary>
            <div className="mt-2 text-xs text-ink-soft leading-relaxed bg-surface-2 p-3 rounded-lg max-h-44 overflow-y-auto">
              {response.reasoning}
            </div>
          </details>

          {isHallucinating && response.hallucinationDetails && (
            <div className="mt-3 text-xs text-danger bg-[rgba(192,82,82,0.1)] p-2 rounded border border-[rgba(192,82,82,0.2)]">
              <span className="font-semibold">Detection:</span> {response.hallucinationDetails}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

export function ModelResponseGrid() {
  const { rounds, currentRound, similarityMatrix } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);
  const responses = currentRoundData?.responses || [];

  if (responses.length === 0) {
    return (
      <div className="surface-card p-8 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-full border border-line bg-surface-2 animate-pulse-soft" />
        <p className="text-ink-soft mt-4 text-sm">
          Waiting for validators to respond...
        </p>
      </div>
    );
  }

  const getAgreementScore = (modelId: string) => {
    const row = similarityMatrix[modelId];
    if (!row) return null;
    const values = Object.entries(row)
      .filter(([key]) => key !== modelId)
      .map(([, value]) => value);
    if (values.length === 0) return null;
    const sum = values.reduce((acc, val) => acc + val, 0);
    return sum / values.length;
  };

  return (
    <div className="surface-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Validator responses</h3>
          <p className="text-xs text-ink-mute">Round {currentRound}</p>
        </div>
        <span className="chip">{responses.length}/7 validators</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <AnimatePresence>
          {responses.map((resp) => (
            <ModelCard
              key={resp.modelId}
              response={resp}
              agreementScore={getAgreementScore(resp.modelId)}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
