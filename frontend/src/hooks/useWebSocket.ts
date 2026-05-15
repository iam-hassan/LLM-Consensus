import { useEffect, useRef, useCallback } from "react";
import { useConsensusStore } from "@/store/consensusStore";

// ============================================================
// WebSocket hook: connects to backend and routes events to store
// ============================================================

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:4000";

export function useWebSocket(sessionId: string | null) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef(sessionId);
  const store = useConsensusStore();

  // Keep sessionIdRef in sync so onopen/close handlers always see current value
  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      try {
        const msg = JSON.parse(event.data);
        const { type, payload, timestamp } = msg;

        switch (type) {
          case "connected":
            store.setWsConnected(true);
            store.addEventLog("connected", "WebSocket connected to backend", "success");
            break;

          case "subscribed":
            store.addEventLog("subscribed", `Subscribed to session ${payload?.sessionId}`, "info");
            break;

          case "session_started":
            store.addEventLog("session_started", "Consensus session started", "info");
            break;

          case "model_response":
            store.addModelResponse(payload.roundNumber, {
              modelId: payload.modelId,
              displayName: payload.displayName,
              answer: payload.answer,
              reasoning: payload.reasoning,
              confidence: payload.confidence,
              processingTimeMs: payload.processingTimeMs,
              isHallucinating: false,
              error: payload.error,
            });
            store.addEventLog(
              "model_response",
              `${payload.displayName} responded (${(payload.confidence * 100).toFixed(0)}% confidence)`,
              "info"
            );
            break;

          case "critique_result":
            if (payload.critiques) {
              for (const c of payload.critiques) {
                store.addCritique(payload.roundNumber, {
                  sourceModelId: payload.sourceModelId,
                  targetModel: c.targetModel,
                  critique: c.critique,
                  agreementScore: c.agreementScore,
                  contradictions: c.contradictions || [],
                  keyDisagreement: c.keyDisagreement || "",
                  suggestedMiddleGround: c.suggestedMiddleGround || "",
                });
              }
            }
            store.addEventLog(
              "critique_result",
              `Model ${payload.sourceModelId} submitted critiques for Round ${payload.roundNumber}`,
              "info"
            );
            break;

          case "model_revision":
            store.addEventLog(
              "model_revision",
              `Model ${payload.modelId} revised its answer (Round ${payload.roundNumber}, ${(payload.revisedConfidence * 100).toFixed(0)}% confidence)`,
              "info"
            );
            break;

          case "pbft_phase_change":
            store.setCurrentPhase(payload.phase, payload.message);
            store.addEventLog(
              "pbft_phase",
              payload.message || `PBFT phase: ${payload.phase}`,
              "info"
            );
            break;

          case "hallucination_detected":
            store.markHallucination(
              payload.modelId,
              payload.severity,
              payload.details,
              payload.score,
              payload.round
            );
            store.addEventLog(
              "hallucination",
              `Hallucination detected in ${payload.modelId} (${payload.severity})`,
              "warning"
            );
            break;

          case "round_complete":
            store.updateRoundPBFT(payload.round, {
              consensusScore: payload.consensusScore,
              phase: payload.phase,
              validNodes: payload.validNodes || [],
              faultyNodes: payload.faultyNodes || [],
              pbftValid: payload.pbftValid,
              thresholdMet: payload.thresholdMet,
            });
            if (payload.similarityMatrix) {
              store.setSimilarityMatrix(payload.similarityMatrix);
            }
            if (payload.agreementMatrix) {
              store.setAgreementMatrix(payload.agreementMatrix);
            }
            store.addEventLog(
              "round_complete",
              `Round ${payload.round} complete. Score: ${(payload.consensusScore * 100).toFixed(1)}%`,
              payload.thresholdMet ? "success" : "warning"
            );
            break;

          case "consensus_reached":
            store.setFinalResult({
              finalAnswer: payload.finalAnswer,
              consensusScore: payload.consensusScore,
              faultyModels: payload.faultyModels,
              participatingModels: payload.participatingModels || [],
            });
            store.addEventLog(
              "consensus_reached",
              `Consensus reached! Score: ${(payload.consensusScore * 100).toFixed(1)}%`,
              "success"
            );
            break;

          case "blockchain_submitted":
            store.setBlockchain({
              txHash: payload.txHash,
              blockNumber: payload.blockNumber,
              gasUsed: payload.gasUsed,
              consensusId: payload.consensusId,
              success: payload.success,
              error: payload.error,
            });
            store.addEventLog(
              "blockchain",
              payload.success
                ? `Blockchain finalized! TX: ${payload.txHash?.slice(0, 16)}...`
                : `Blockchain error: ${payload.error}`,
              payload.success ? "success" : "error"
            );
            break;

          case "error":
            store.addEventLog("error", payload.message || "Unknown error", "error");
            break;
        }
      } catch (err) {
        console.error("WS message parse error:", err);
      }
    },
    [store]
  );

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(`${WS_URL}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      store.setWsConnected(true);
      const sid = sessionIdRef.current;
      if (sid && sid !== "undefined") {
        ws.send(JSON.stringify({ type: "subscribe", sessionId: sid }));
      }
    };

    ws.onmessage = handleMessage;

    ws.onclose = () => {
      store.setWsConnected(false);
      // Reconnect after 3 seconds
      reconnectTimerRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      store.setWsConnected(false);
    };
  }, [handleMessage, store]);

  // Subscribe to a new session after WS is already open
  const subscribeToSession = useCallback((newSessionId: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "subscribe", sessionId: newSessionId }));
    }
  }, []);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, []);

  // Re-subscribe when sessionId changes
  useEffect(() => {
    if (!sessionId || sessionId === "undefined") return;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "subscribe", sessionId }));
    }
  }, [sessionId]);

  return { subscribeToSession };
}
