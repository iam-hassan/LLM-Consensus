"use client";

import { motion } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

const MODEL_COLORS: Record<string, string> = {
  nemotron: "#00f5ff",
  deepseek: "#bf00ff",
  gemma: "#00ff88",
  minimax: "#ff6b00",
  qwen: "#ff0080",
  llama: "#ffd700",
  "gpt-oss": "#7c3aed",
};

const MODEL_POSITIONS: Record<string, { x: number; y: number }> = {
  nemotron: { x: 50, y: 10 },
  deepseek: { x: 82, y: 28 },
  gemma: { x: 82, y: 65 },
  minimax: { x: 50, y: 83 },
  qwen: { x: 18, y: 65 },
  llama: { x: 18, y: 28 },
  "gpt-oss": { x: 50, y: 46 },
};

export function ValidatorNetworkGraph() {
  const { rounds, currentRound, faultyModels } = useConsensusStore();

  const currentRoundData = rounds.find((r) => r.roundNumber === currentRound);
  const models = currentRoundData?.responses || [];

  const svgWidth = 300;
  const svgHeight = 280;

  const getPos = (modelId: string) => {
    const rel = MODEL_POSITIONS[modelId] || { x: 50, y: 50 };
    return {
      x: (rel.x / 100) * svgWidth,
      y: (rel.y / 100) * svgHeight,
    };
  };

  // Build edges from critiques
  const edges: Array<{
    from: string;
    to: string;
    agreement: number;
  }> = [];

  if (currentRoundData?.critiques) {
    for (const c of currentRoundData.critiques) {
      const targetModel = models.find(
        (m) => m.displayName === c.targetModel || m.modelId === c.targetModel
      );
      if (targetModel) {
        edges.push({
          from: c.sourceModelId,
          to: targetModel.modelId,
          agreement: c.agreementScore,
        });
      }
    }
  } else if (models.length > 0) {
    // Show potential connections before critiques arrive
    const ids = models.map((m) => m.modelId);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        edges.push({ from: ids[i], to: ids[j], agreement: 0.5 });
      }
    }
  }

  return (
    <div className="glass-card p-4">
      <h3 className="text-sm font-semibold text-gray-300 mb-3">
        Validator Network Graph
      </h3>

      {models.length === 0 ? (
        <div className="flex items-center justify-center h-48">
          <p className="text-gray-500 text-sm">Network will appear after responses...</p>
        </div>
      ) : (
        <div className="flex justify-center">
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          >
            {/* Render edges */}
            {edges.map((edge, idx) => {
              const from = getPos(edge.from);
              const to = getPos(edge.to);
              const fromColor = MODEL_COLORS[edge.from] || "#00f5ff";
              const opacity = 0.15 + edge.agreement * 0.4;
              const strokeW = 0.5 + edge.agreement * 1.5;

              return (
                <motion.line
                  key={`${edge.from}-${edge.to}-${idx}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity }}
                  transition={{ duration: 0.5, delay: idx * 0.05 }}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={fromColor}
                  strokeWidth={strokeW}
                  strokeDasharray={edge.agreement > 0.5 ? "none" : "3 3"}
                />
              );
            })}

            {/* Render nodes */}
            {models.map((model) => {
              const pos = getPos(model.modelId);
              const color = MODEL_COLORS[model.modelId] || "#00f5ff";
              const isFaulty = faultyModels.includes(model.modelId);
              const nodeColor = isFaulty ? "#ff0080" : color;

              return (
                <g key={model.modelId}>
                  {/* Outer glow ring */}
                  <motion.circle
                    cx={pos.x}
                    cy={pos.y}
                    r={16}
                    fill="none"
                    stroke={nodeColor}
                    strokeWidth={1}
                    opacity={0.3}
                    animate={{
                      r: [14, 18, 14],
                      opacity: [0.2, 0.4, 0.2],
                    }}
                    transition={{
                      duration: 2.5,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />

                  {/* Main node circle */}
                  <motion.circle
                    cx={pos.x}
                    cy={pos.y}
                    r={12}
                    fill={`${nodeColor}22`}
                    stroke={nodeColor}
                    strokeWidth={1.5}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.4 }}
                    style={{
                      filter: `drop-shadow(0 0 6px ${nodeColor})`,
                    }}
                  />

                  {/* Confidence indicator arc */}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={8}
                    fill="none"
                    stroke={nodeColor}
                    strokeWidth={2}
                    strokeDasharray={`${2 * Math.PI * 8 * model.confidence} ${2 * Math.PI * 8}`}
                    strokeDashoffset={2 * Math.PI * 8 * 0.25}
                    opacity={0.7}
                  />

                  {/* Faulty indicator */}
                  {isFaulty && (
                    <text
                      x={pos.x}
                      y={pos.y - 16}
                      textAnchor="middle"
                      fontSize={9}
                      fill="#ff0080"
                    >
                      ⚠
                    </text>
                  )}

                  {/* Label */}
                  <text
                    x={pos.x}
                    y={pos.y + 24}
                    textAnchor="middle"
                    fontSize={8}
                    fill={nodeColor}
                    opacity={0.9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {model.modelId}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Legend */}
      <div className="flex justify-center gap-4 mt-2 text-xs text-gray-600">
        <div className="flex items-center gap-1">
          <div className="w-6 border-t border-cyan-400" />
          <span>High agreement</span>
        </div>
        <div className="flex items-center gap-1">
          <div
            className="w-6 border-t border-dashed"
            style={{ borderColor: "#666" }}
          />
          <span>Low agreement</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-pink-500" />
          <span>Faulty node</span>
        </div>
      </div>
    </div>
  );
}
