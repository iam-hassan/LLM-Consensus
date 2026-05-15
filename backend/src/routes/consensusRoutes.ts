import { Router, Request, Response } from "express";
import { z } from "zod";
import { orchestrateConsensus } from "../orchestrator/masterOrchestrator";
import * as db from "../services/databaseService";
import { verifyConsensusOnChain } from "../services/blockchainService";

const router = Router();

// ============================================================
// POST /api/consensus/start
// Submit a prompt and begin the consensus process
// ============================================================
const StartConsensusSchema = z.object({
  prompt: z.string().min(5, "Prompt must be at least 5 characters").max(2000),
});

router.post("/start", async (req: Request, res: Response) => {
  try {
    const { prompt } = StartConsensusSchema.parse(req.body);

    // Create session in database
    const session = await db.createSession(prompt);

    // Start orchestration in background (non-blocking)
    orchestrateConsensus(prompt, session.id).catch((err) => {
      console.error(`Orchestration failed for session ${session.id}:`, err);
      db.updateSessionStatus(session.id, "failed");
    });

    res.status(202).json({
      success: true,
      sessionId: session.id,
      message: "Consensus orchestration started. Subscribe to WebSocket for real-time updates.",
      wsInstructions: `Send: { "type": "subscribe", "sessionId": "${session.id}" }`,
    });
  } catch (err: any) {
    if (err.name === "ZodError") {
      return res.status(400).json({ success: false, error: err.errors });
    }
    console.error("Start consensus error:", err);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

// ============================================================
// GET /api/consensus/session/:sessionId
// Get full session data including all rounds, responses, consensus
// ============================================================
router.get("/session/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const detail = await db.getFullSessionDetail(sessionId);

    if (!detail) {
      return res.status(404).json({ success: false, error: "Session not found" });
    }

    res.json({ success: true, data: detail });
  } catch (err: any) {
    console.error("Get session error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// GET /api/consensus/sessions
// List recent sessions
// ============================================================
router.get("/sessions", async (req: Request, res: Response) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const sessions = await db.listSessions(limit);
    res.json({ success: true, data: sessions });
  } catch (err: any) {
    console.error("List sessions error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// POST /api/consensus/verify
// Verify a consensus record on blockchain
// ============================================================
router.post("/verify", async (req: Request, res: Response) => {
  try {
    const { consensusId, answerHash } = req.body;

    if (!consensusId || !answerHash) {
      return res.status(400).json({
        success: false,
        error: "consensusId and answerHash are required",
      });
    }

    const result = await verifyConsensusOnChain(
      Number(consensusId),
      answerHash
    );

    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error("Verify consensus error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================
// GET /api/consensus/status/:sessionId
// Quick status check for a session
// ============================================================
router.get("/status/:sessionId", async (req: Request, res: Response) => {
  try {
    const session = await db.getSession(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ success: false, error: "Session not found" });
    }

    const consensus = await db.getConsensusForSession(session.id);

    res.json({
      success: true,
      data: {
        sessionId: session.id,
        status: session.status,
        createdAt: session.created_at,
        hasConsensus: !!consensus,
        consensusScore: consensus?.consensus_score,
        blockchainVerified: !!consensus?.blockchain_tx_hash,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
