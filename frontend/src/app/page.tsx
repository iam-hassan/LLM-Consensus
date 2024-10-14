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
    "responses" | "debate" | "network"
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
    { id: "responses", label: "Responses" },
    { id: "debate", label: "Deliberation" },
    { id: "network", label: "Network" },
  ] as const;

  const statusTone =
    status === "processing"
      ? "badge-warning"
      : status === "completed"
      ? "badge-success"
      : status === "failed"
      ? "badge-danger"
      : "badge-neutral";

  const statusLabel =
    status === "processing"
      ? "Deliberating"
      : status === "completed"
      ? "Finalized"
      : status === "failed"
      ? "Error"
      : "Idle";

  return (
    <main className="min-h-screen relative z-10">
      <header className="border-b border-line/70 sticky top-0 z-50 backdrop-blur-xl bg-canvas/80">
        <div className="max-w-screen-2xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-4">
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-accent/20 via-accent/10 to-transparent border border-accent/20 shadow-soft" />
            <div>
              <h1 className="text-sm font-semibold text-ink">Consensus Lab</h1>
              <p className="text-xs text-ink-mute">
                Multi-agent reasoning workspace
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-2 md:gap-3 flex-wrap justify-end"
          >
            <span className={`badge ${wsConnected ? "badge-success" : "badge-warning"}`}>
              {wsConnected ? "Live" : "Offline"}
            </span>
            {status !== "idle" && (
              <span className={`badge ${statusTone}`}>{statusLabel}</span>
            )}
            {sessionId && (
              <span className="chip font-mono">Session {sessionId.slice(0, 8)}...</span>
            )}
            <span className="chip">7 validators</span>
          </motion.div>
        </div>
      </header>

      <div className="max-w-screen-2xl mx-auto px-4 md:px-6 py-8 space-y-10">
        <section className="relative">
          <div className="surface-card-strong subtle-grid p-6 md:p-10 overflow-hidden">
            <div className="max-w-3xl mx-auto text-center space-y-4">
              <div className="badge badge-neutral">Consensus Lab</div>
              <h2 className="text-3xl md:text-4xl font-semibold text-ink">
                A premium AI consensus laboratory for rigorous reasoning.
              </h2>
              <p className="text-sm md:text-base text-ink-soft">
                Launch multi-agent deliberations, track consensus dynamics, and
                verify outcomes with on-chain proofs.
              </p>
            </div>
            <div className="max-w-3xl mx-auto mt-6">
              <PromptInput onSubmit={handleConsensusStart} />
            </div>
          </div>
        </section>

        <AnimatePresence>
          {userPrompt && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="surface-card-soft p-4 text-sm"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-ink-mute mb-2">
                Active prompt
              </p>
              <p className="text-ink-soft leading-relaxed">{userPrompt}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ConsensusDashboard />
          </div>
          <div className="lg:col-span-5">
            <PhaseIndicator />
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <HallucinationPanel />
          <BlockchainPanel />
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.6fr_0.9fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-ink">Reasoning Workspace</h3>
                <p className="text-xs text-ink-mute">
                  Validator responses, deliberation, and network consensus
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-full bg-surface-2 border border-line p-1">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 ${
                      activeTab === tab.id
                        ? "bg-surface text-ink shadow-soft"
                        : "text-ink-mute hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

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
            </AnimatePresence>
          </div>
          <EventLog />
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <ConsensusEvolutionChart />
          <AgreementHeatmap />
        </section>

        <footer className="text-center py-4 text-xs text-ink-mute">
          PBFT consensus with 7 validators. Threshold target: 66.67%.
        </footer>
      </div>
    </main>
  );
}
