"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { useConsensusStore } from "@/store/consensusStore";

const EXAMPLE_PROMPTS = [
  "Is nuclear energy safe for widespread adoption?",
  "Will artificial general intelligence be beneficial or harmful to humanity?",
  "Is cryptocurrency a viable replacement for fiat currency?",
  "Does social media have a net positive or negative effect on society?",
  "Should genetic engineering of human embryos be permitted?",
];

interface PromptInputProps {
  onSubmit: (sessionId: string) => void;
}

export function PromptInput({ onSubmit }: PromptInputProps) {
  const [prompt, setPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { resetState, setUserPrompt, setSessionId, setStatus } =
    useConsensusStore();

  const handleSubmit = useCallback(async () => {
    if (!prompt.trim() || prompt.trim().length < 5) {
      setError("Please enter a prompt with at least 5 characters.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    resetState();
    setUserPrompt(prompt.trim());
    setStatus("processing");

    try {
      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000";

      const res = await fetch(`${backendUrl}/api/consensus/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to start consensus");
      }

      const data = await res.json();
      setSessionId(data.sessionId);
      onSubmit(data.sessionId);
    } catch (err: any) {
      setError(err.message || "Failed to connect to backend");
      setStatus("failed");
    } finally {
      setIsSubmitting(false);
    }
  }, [prompt, resetState, setUserPrompt, setSessionId, setStatus, onSubmit]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      handleSubmit();
    }
  };

  return (
    <div className="glass-card p-6 relative overflow-hidden">
      {/* Animated top border */}
      <div
        className="absolute top-0 left-0 right-0 h-px animated-border"
        style={{
          background: "linear-gradient(90deg, transparent, #00f5ff, transparent)",
        }}
      />

      <div className="mb-4">
        <h2 className="text-base font-semibold gradient-text-cyan-purple mb-1">
          Submit Prompt to Validator Network
        </h2>
        <p className="text-xs text-gray-500">
          All 7 LLM validators will independently analyze and deliberate via
          PBFT consensus
        </p>
      </div>

      {/* Textarea */}
      <div className="relative mb-3">
        <textarea
          id="consensus-prompt-input"
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Enter a complex question for the AI validator network to debate..."
          rows={3}
          disabled={isSubmitting}
          className="w-full bg-black/30 border border-gray-700 focus:border-neon-cyan/50 rounded-lg p-3 text-sm text-gray-200 placeholder-gray-600 resize-none outline-none transition-all duration-200 font-sans"
          style={{
            caretColor: "#00f5ff",
          }}
        />
        <div className="absolute bottom-2 right-3 text-xs text-gray-700 font-mono">
          {prompt.length}/2000
        </div>
      </div>

      {/* Error */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3 text-xs text-red-400 bg-red-950/30 border border-red-500/20 rounded-lg p-2"
        >
          {error}
        </motion.div>
      )}

      {/* Example prompts */}
      <div className="mb-4">
        <p className="text-xs text-gray-600 mb-2">Example prompts:</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              id={`example-prompt-${ex.slice(0, 10).replace(/\s/g, "-").toLowerCase()}`}
              onClick={() => setPrompt(ex)}
              disabled={isSubmitting}
              className="text-xs px-2 py-1 rounded border border-gray-700 text-gray-500 hover:border-neon-cyan/30 hover:text-gray-300 transition-all duration-150"
            >
              {ex.slice(0, 40)}...
            </button>
          ))}
        </div>
      </div>

      {/* Submit */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-600 font-mono">Ctrl+Enter to submit</p>
        <motion.button
          id="submit-consensus-btn"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleSubmit}
          disabled={isSubmitting || prompt.trim().length < 5}
          className="btn-primary flex items-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div
                className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin"
              />
              <span>Initiating Consensus...</span>
            </>
          ) : (
            <>
              <span>⚡</span>
              <span>Start Consensus</span>
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}
