"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { useConsensusStore } from "@/store/consensusStore";

// ============================================================
// Consensus Evolution Chart
// Shows consensus score across rounds
// ============================================================

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="surface-card-soft p-3 rounded-lg text-xs">
        <p className="text-ink-mute mb-1">Round {label}</p>
        <p className="text-ink font-semibold">
          Score: {(payload[0].value * 100).toFixed(1)}%
        </p>
        {payload[1] && (
          <p className="text-danger">Flagged: {payload[1].value}</p>
        )}
      </div>
    );
  }
  return null;
};

export function ConsensusEvolutionChart() {
  const { rounds } = useConsensusStore();

  const chartData = rounds.map((r) => ({
    round: r.roundNumber,
    consensusScore: r.consensusScore,
    faultyCount: r.faultyNodes.length,
    threshold: 0.6667,
  }));

  if (chartData.length === 0) {
    return (
      <div className="surface-card p-6 flex items-center justify-center h-48">
        <p className="text-ink-mute text-sm">Consensus evolution will appear here...</p>
      </div>
    );
  }

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Consensus evolution</h3>
          <p className="text-xs text-ink-mute">Score across rounds</p>
        </div>
        <span className="chip">PBFT threshold</span>
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" />
          <XAxis
            dataKey="round"
            tick={{ fill: "rgb(var(--ink-mute))", fontSize: 11 }}
            label={{ value: "Round", position: "insideBottomRight", offset: -5, fill: "rgb(var(--ink-mute))", fontSize: 11 }}
          />
          <YAxis
            domain={[0, 1]}
            tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
            tick={{ fill: "rgb(var(--ink-mute))", fontSize: 11 }}
          />
          <Tooltip content={<CustomTooltip />} />
          {/* Threshold reference line */}
          <ReferenceLine
            y={0.6667}
            stroke="rgba(75, 102, 255, 0.45)"
            strokeDasharray="4 4"
            label={{ value: "Threshold 66.67%", fill: "rgba(75, 102, 255, 0.7)", fontSize: 10 }}
          />
          <Line
            type="monotone"
            dataKey="consensusScore"
            stroke="rgba(75, 102, 255, 0.95)"
            strokeWidth={2.2}
            dot={{ fill: "rgba(75, 102, 255, 0.95)", r: 3 }}
            activeDot={{ r: 5, fill: "rgba(75, 102, 255, 0.95)" }}
            name="Consensus Score"
          />
          <Line
            type="monotone"
            dataKey="faultyCount"
            stroke="rgba(192, 82, 82, 0.7)"
            strokeWidth={1.5}
            strokeDasharray="4 2"
            dot={{ fill: "rgba(192, 82, 82, 0.7)", r: 3 }}
            name="Faulty Validators"
            yAxisId={0}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================================================
// Agreement Heatmap
// Matrix showing pairwise model similarity
// ============================================================

const MODEL_LABELS: Record<string, string> = {
  nemotron: "Nemotron",
  deepseek: "DeepSeek",
  gemma: "Gemma",
  minimax: "MiniMax",
  qwen: "Qwen",
  llama: "Llama",
  "gpt-oss": "GPT-OSS",
};

function getHeatmapColor(value: number): string {
  const hue = 225;
  const saturation = 20 + value * 50;
  const lightness = 92 - value * 30;
  return `hsla(${hue}, ${saturation}%, ${lightness}%, 0.9)`;
}

export function AgreementHeatmap() {
  const { similarityMatrix, agreementMatrix, rounds, currentRound } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);

  // Build model list from agreementMatrix keys, then similarityMatrix, then round responses
  const modelIds = Object.keys(agreementMatrix).length > 0
    ? Object.keys(agreementMatrix)
    : Object.keys(similarityMatrix).length > 0
      ? Object.keys(similarityMatrix)
      : currentRoundData?.responses.map((r) => r.modelId) || [];

  // Deduplicate while preserving order
  const models = [...new Set(modelIds)];

  if (models.length === 0) {
    return (
      <div className="surface-card p-6 flex items-center justify-center h-48">
        <p className="text-ink-mute text-sm">Agreement heatmap will appear after responses...</p>
      </div>
    );
  }

  // Build matrix: prefer agreementMatrix (from critiques), fall back to similarityMatrix
  const matrix: Record<string, Record<string, number>> = {};
  for (const m of models) {
    matrix[m] = {};
    for (const m2 of models) {
      if (m === m2) {
        matrix[m][m2] = 1.0;
      } else if (agreementMatrix[m]?.[m2] !== undefined) {
        matrix[m][m2] = agreementMatrix[m][m2];
      } else if (similarityMatrix[m]?.[m2] !== undefined) {
        matrix[m][m2] = similarityMatrix[m][m2];
      } else {
        // Fallback: try to find from critiques using flexible matching
        const critique = currentRoundData?.critiques.find(
          (c) => {
            const sourceMatch = c.sourceModelId.includes(m) || m.includes(c.sourceModelId.split("/").pop() || "");
            const targetMatch = c.targetModel.toLowerCase().includes(m2.toLowerCase().split("-").pop() || "") ||
              m2.toLowerCase().includes(c.targetModel.toLowerCase().split(" ")[0] || "");
            return sourceMatch && targetMatch;
          }
        );
        matrix[m][m2] = critique?.agreementScore ?? 0;
      }
    }
  }

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Agreement heatmap</h3>
          <p className="text-xs text-ink-mute">Model similarity matrix</p>
        </div>
        <span className="chip">Pairwise alignment</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className="text-ink-mute font-normal p-1 text-left w-16"></th>
              {models.map((m) => (
                <th key={m} className="text-ink-mute font-normal p-1 text-center whitespace-nowrap">
                  {MODEL_LABELS[m] || m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((rowModel) => (
              <tr key={rowModel}>
                <td className="text-ink-mute font-mono p-1 whitespace-nowrap pr-2">
                  {MODEL_LABELS[rowModel] || rowModel}
                </td>
                {models.map((colModel) => {
                  const value = matrix[rowModel]?.[colModel] ?? 0;
                  return (
                    <td key={colModel} className="p-1">
                      <div
                        className="w-full h-7 rounded flex items-center justify-center font-mono text-xs font-semibold transition-all duration-300"
                        style={{
                          backgroundColor: getHeatmapColor(value),
                          color: value > 0.6 ? "#1a1f2b" : "#384252",
                        }}
                        title={`${rowModel} vs ${colModel}: ${(value * 100).toFixed(0)}%`}
                      >
                        {(value * 100).toFixed(0)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Legend */}
      <div className="mt-3">
        <div
          className="h-2 rounded"
          style={{
            background: "linear-gradient(90deg, rgba(203,213,225,0.9), rgba(148,163,184,0.9), rgba(75,102,255,0.85))",
          }}
        />
        <div className="flex justify-between w-full text-xs text-ink-mute mt-1">
          <span>Low</span>
          <span>Mid</span>
          <span>High</span>
        </div>
      </div>
    </div>
  );
}
