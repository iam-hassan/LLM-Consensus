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
      <div className="glass-dark p-3 rounded-lg text-xs">
        <p className="text-gray-400 mb-1">Round {label}</p>
        <p className="neon-text-cyan font-bold">
          Score: {(payload[0].value * 100).toFixed(1)}%
        </p>
        {payload[1] && (
          <p className="text-red-400">
            Faulty: {payload[1].value}
          </p>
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
      <div className="glass-card p-6 flex items-center justify-center h-48">
        <p className="text-gray-500 text-sm">Consensus evolution will appear here...</p>
      </div>
    );
  }

  return (
    <div className="glass-card p-4">
      <h3 className="text-sm font-semibold text-gray-300 mb-4">
        Consensus Evolution
        <span className="ml-2 text-xs text-gray-500">Score across rounds</span>
      </h3>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="round"
            tick={{ fill: "#6b7280", fontSize: 11 }}
            label={{ value: "Round", position: "insideBottomRight", offset: -5, fill: "#6b7280", fontSize: 11 }}
          />
          <YAxis
            domain={[0, 1]}
            tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
            tick={{ fill: "#6b7280", fontSize: 11 }}
          />
          <Tooltip content={<CustomTooltip />} />
          {/* Threshold reference line */}
          <ReferenceLine
            y={0.6667}
            stroke="rgba(0, 245, 255, 0.4)"
            strokeDasharray="4 4"
            label={{ value: "Threshold 66.67%", fill: "rgba(0,245,255,0.6)", fontSize: 10 }}
          />
          <Line
            type="monotone"
            dataKey="consensusScore"
            stroke="#00f5ff"
            strokeWidth={2}
            dot={{ fill: "#00f5ff", r: 4 }}
            activeDot={{ r: 6, fill: "#00f5ff", boxShadow: "0 0 8px #00f5ff" }}
            name="Consensus Score"
          />
          <Line
            type="monotone"
            dataKey="faultyCount"
            stroke="#ff0080"
            strokeWidth={1.5}
            strokeDasharray="4 2"
            dot={{ fill: "#ff0080", r: 3 }}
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
  // 0 = deep red, 0.5 = yellow, 1 = neon cyan
  if (value >= 0.7) {
    const t = (value - 0.7) / 0.3;
    return `rgba(0, ${Math.round(175 + t * 80)}, ${Math.round(200 + t * 55)}, 0.8)`;
  } else if (value >= 0.4) {
    const t = (value - 0.4) / 0.3;
    return `rgba(${Math.round(255 - t * 100)}, ${Math.round(150 + t * 100)}, ${Math.round(t * 100)}, 0.8)`;
  } else {
    return `rgba(200, ${Math.round(value / 0.4 * 80)}, 60, 0.8)`;
  }
}

export function AgreementHeatmap() {
  const { similarityMatrix, rounds, currentRound } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);

  // Build model list from current round responses
  const models = currentRoundData?.responses.map((r) => r.modelId) || Object.keys(similarityMatrix);

  if (models.length === 0) {
    return (
      <div className="glass-card p-6 flex items-center justify-center h-48">
        <p className="text-gray-500 text-sm">Agreement heatmap will appear after responses...</p>
      </div>
    );
  }

  // Build matrix from critiques if similarityMatrix empty
  const matrix: Record<string, Record<string, number>> = { ...similarityMatrix };

  if (Object.keys(matrix).length === 0 && currentRoundData?.critiques) {
    for (const m of models) {
      matrix[m] = {};
      for (const m2 of models) {
        if (m === m2) {
          matrix[m][m2] = 1.0;
        } else {
          const critique = currentRoundData.critiques.find(
            (c) => c.sourceModelId === m && c.targetModel === MODEL_LABELS[m2]
          );
          matrix[m][m2] = critique?.agreementScore ?? 0.5;
        }
      }
    }
  }

  return (
    <div className="glass-card p-4">
      <h3 className="text-sm font-semibold text-gray-300 mb-4">
        Agreement Heatmap
        <span className="ml-2 text-xs text-gray-500">Model similarity matrix</span>
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr>
              <th className="text-gray-600 font-normal p-1 text-left w-16"></th>
              {models.map((m) => (
                <th key={m} className="text-gray-500 font-normal p-1 text-center whitespace-nowrap">
                  {MODEL_LABELS[m] || m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {models.map((rowModel) => (
              <tr key={rowModel}>
                <td className="text-gray-500 font-mono p-1 whitespace-nowrap pr-2">
                  {MODEL_LABELS[rowModel] || rowModel}
                </td>
                {models.map((colModel) => {
                  const value = matrix[rowModel]?.[colModel] ?? 0;
                  return (
                    <td key={colModel} className="p-1">
                      <div
                        className="w-full h-7 rounded flex items-center justify-center font-mono text-xs font-bold transition-all duration-300"
                        style={{
                          backgroundColor: getHeatmapColor(value),
                          color: value > 0.6 ? "#001a1a" : "#ffffff",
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
      <div className="mt-3 flex items-center gap-2">
        <div
          className="h-3 flex-1 rounded"
          style={{
            background: "linear-gradient(90deg, rgba(200,40,60,0.8), rgba(255,200,0,0.8), rgba(0,245,255,0.8))",
          }}
        />
        <div className="flex justify-between w-full text-xs text-gray-600 -mt-3">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}
