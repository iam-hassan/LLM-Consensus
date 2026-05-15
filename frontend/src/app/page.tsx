"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useConsensusStore } from "@/store/consensusStore";
import { PromptInput } from "@/components/PromptInput";
import { PhaseIndicator } from "@/components/PhaseIndicator";
import { ModelResponseGrid } from "@/components/ModelResponseGrid";
import { ConsensusDashboard } from "@/components/ConsensusDashboard";
import { HallucinationPanel } from "@/components/HallucinationPanel";
import { BlockchainPanel } from "@/components/BlockchainPanel";
import { EventLog } from "@/components/EventLog";
import { DebateTimeline } from "@/components/DebateTimeline";
import { ValidatorNetworkGraph } from "@/components/ValidatorNetworkGraph";
import { ConsensusEvolutionChart, AgreementHeatmap } from "@/components/Charts";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<
    "responses" | "debate" | "network" | "analytics"
  >("responses");

  const { sessionId, status, userPrompt, wsConnected } = useConsensusStore();

  const { subscribeToSession } = useWebSocket(sessionId);

  const handleConsensusStart = useCallback(
    (newSessionId: string) => {
      subscribeToSession(newSessionId);
      setActiveTab("responses");
    },
    [subscribeToSession]
  );

  const tabs = [
    { id: "responses", label: "Validators", icon: "🤖" },
    { id: "debate", label: "Debate", icon: "⚙" },
    { id: "network", label: "Network", icon: "🕸" },
    { id: "analytics", label: "Analytics", icon: "📊" },
  ] as const;

  return (
    <main className="min-h-screen relative z-10">
      {/* ========================================
          HEADER
          ======================================== */}
      <header className="border-b border-gray-800/60 sticky top-0 z-50 backdrop-blur-xl bg-dark-950/80">
        <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between">
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3"
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-lg"
              style={{
                background:
                  "linear-gradient(135deg, rgba(0,245,255,0.2), rgba(191,0,255,0.2))",
                border: "1px solid rgba(0,245,255,0.3)",
              }}
            >
              ⛓
            </div>
            <div>
              <h1 className="text-base font-bold gradient-text-cyan-purple leading-none">
                LLM Consensus Chain
              </h1>
              <p className="text-xs text-gray-600 leading-none mt-0.5">
                Decentralized AI Validator Network
              </p>
            </div>
          </motion.div>

          {/* Status bar */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-4"
          >
            {/* WS Status */}
            <div className="flex items-center gap-1.5 text-xs">
              <div
                className={`status-dot ${wsConnected ? "active" : "error"}`}
              />
              <span className="text-gray-500 hidden sm:inline">
                {wsConnected ? "Live" : "Offline"}
              </span>
            </div>

            {/* Session ID */}
            {sessionId && (
              <div className="hidden md:flex items-center gap-2 glass-dark px-3 py-1.5 rounded-lg">
                <span className="text-xs text-gray-600">Session</span>
                <span className="text-xs font-mono text-cyan-400">
                  {sessionId.slice(0, 8)}...
                </span>
              </div>
            )}

            {/* Processing indicator */}
            <AnimatePresence>
              {status === "processing" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2 glass-dark px-3 py-1.5 rounded-lg"
                >
                  <div
                    className="w-3 h-3 border border-cyan-400 border-t-transparent rounded-full animate-spin"
                  />
                  <span className="text-xs neon-text-cyan font-mono">
                    Deliberating
                  </span>
                </motion.div>
              )}
              {status === "completed" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
                  style={{
                    background: "rgba(0,255,136,0.1)",
                    border: "1px solid rgba(0,255,136,0.3)",
                  }}
                >
                  <span className="text-xs neon-text-green font-mono">
                    ✓ Finalized
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Models count badge */}
            <div
              className="glass-dark px-3 py-1.5 rounded-lg text-xs font-mono"
              style={{ color: "rgba(0,245,255,0.7)" }}
            >
              7 LLMs
            </div>
          </motion.div>
        </div>
      </header>

      {/* ========================================
          MAIN CONTENT
          ======================================== */}
      <div className="max-w-screen-2xl mx-auto px-4 py-4 space-y-4">

        {/* Prompt + Phase row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <PromptInput onSubmit={handleConsensusStart} />
          </div>
          <div>
            <PhaseIndicator />
          </div>
        </div>

        {/* Active prompt display */}
        <AnimatePresence>
          {userPrompt && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="glass-dark px-4 py-2 rounded-lg text-sm"
            >
              <span className="text-gray-500 text-xs mr-2">Prompt:</span>
              <span className="text-gray-300">{userPrompt}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main 3-col layout */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">

          {/* Left column: Consensus + Hallucination */}
          <div className="xl:col-span-1 space-y-4">
            <ConsensusDashboard />
            <HallucinationPanel />
          </div>

          {/* Center column: tabs (Responses / Debate / Network / Analytics) */}
          <div className="xl:col-span-2 space-y-3">
            {/* Tab bar */}
            <div className="glass-dark rounded-lg p-1 flex gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all duration-200"
                  style={{
                    background:
                      activeTab === tab.id
                        ? "rgba(0,245,255,0.1)"
                        : "transparent",
                    color:
                      activeTab === tab.id ? "#00f5ff" : "rgb(107,114,128)",
                    border:
                      activeTab === tab.id
                        ? "1px solid rgba(0,245,255,0.3)"
                        : "1px solid transparent",
                  }}
                >
                  <span>{tab.icon}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Tab content */}
            <AnimatePresence mode="wait">
              {activeTab === "responses" && (
                <motion.div
                  key="responses"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  <ModelResponseGrid />
                </motion.div>
              )}
              {activeTab === "debate" && (
                <motion.div
                  key="debate"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  <DebateTimeline />
                </motion.div>
              )}
              {activeTab === "network" && (
                <motion.div
                  key="network"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  <ValidatorNetworkGraph />
                </motion.div>
              )}
              {activeTab === "analytics" && (
                <motion.div
                  key="analytics"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="space-y-4"
                >
                  <ConsensusEvolutionChart />
                  <AgreementHeatmap />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Right column: Blockchain + Event Log */}
          <div className="xl:col-span-1 space-y-4">
            <BlockchainPanel />
            <EventLog />
          </div>
        </div>

        {/* Footer */}
        <div className="text-center py-4 text-xs text-gray-700 font-mono">
          LLM Consensus Chain | PBFT Consensus | Ethereum Finalization | 7
          Validators | n≥3f+1
        </div>
      </div>
    </main>
  );
}
