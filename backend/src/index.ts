import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { createServer } from "http";
import dotenv from "dotenv";

dotenv.config();

import rateLimit from "express-rate-limit";
import consensusRoutes from "./routes/consensusRoutes";
import { initializeWebSocketServer, getConnectedClientCount } from "./services/wsService";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// ============================================================
// Middleware
// ============================================================
app.use(helmet({
  crossOriginEmbedderPolicy: false,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
}));

app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));

// Rate limiting: 60 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, error: "Too many requests, please slow down." },
});
app.use("/api/", limiter);

// ============================================================
// Routes
// ============================================================
app.use("/api/consensus", consensusRoutes);

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    wsClients: getConnectedClientCount(),
    version: "1.0.0",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Route not found" });
});

// Global error handler
app.use((err: any, req: any, res: any, next: any) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, error: "Internal server error" });
});

// ============================================================
// Start HTTP server + WebSocket server
// ============================================================
const server = createServer(app);
initializeWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║     LLM Consensus Chain Backend          ║
║     http://localhost:${PORT}                 ║
║     WS: ws://localhost:${PORT}/ws            ║
╚══════════════════════════════════════════╝
  `);
});

export default app;
