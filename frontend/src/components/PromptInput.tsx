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
    <div className="surface-card p-6 md:p-7 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-mute">
            Research query
          </p>
          <h3 className="text-lg font-semibold text-ink">
            Ask the validator network
          </h3>
        </div>
        <span className="chip font-mono">{prompt.length}/2000</span>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2 focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/10 transition">
        <textarea
          id="consensus-prompt-input"
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Enter a complex research question for the validator network to deliberate on..."
          rows={4}
          disabled={isSubmitting}
          className="w-full bg-transparent resize-none px-4 py-4 text-sm md:text-base text-ink-soft placeholder:text-ink-mute outline-none"
        />
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 text-xs text-danger bg-[rgba(192,82,82,0.12)] border border-[rgba(192,82,82,0.25)] rounded-lg p-2"
        >
          {error}
        </motion.div>
      )}

      <div className="mt-5">
        <p className="text-xs text-ink-mute mb-2">Suggested prompts</p>
        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              id={`example-prompt-${ex.slice(0, 10).replace(/\s/g, "-").toLowerCase()}`}
              onClick={() => setPrompt(ex)}
              disabled={isSubmitting}
              className="chip hover:border-accent/40 hover:text-ink transition"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
        <p className="text-xs text-ink-mute">Ctrl+Enter to submit</p>
        <motion.button
          id="submit-consensus-btn"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleSubmit}
          disabled={isSubmitting || prompt.trim().length < 5}
          className="btn-primary"
        >
          {isSubmitting ? (
            <>
              <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
              <span>Launching consensus...</span>
            </>
          ) : (
            <>
              <span>Start consensus</span>
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}
