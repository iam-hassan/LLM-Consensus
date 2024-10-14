import { WebSocket, WebSocketServer } from "ws";
import { IncomingMessage, Server } from "http";

// ============================================================
// WebSocket manager: broadcasts real-time events to clients
// ============================================================

export type WSEventType =
  | "session_started"
  | "model_response"
  | "model_revision"
  | "critique_result"
  | "pbft_phase_change"
  | "hallucination_detected"
  | "round_complete"
  | "consensus_reached"
  | "blockchain_submitted"
  | "error";

export interface WSEvent {
  type: WSEventType;
  sessionId: string;
  payload: Record<string, any>;
  timestamp: string;
}

// Map of sessionId -> Set of subscribed WebSocket clients
const sessionSubscribers = new Map<string, Set<WebSocket>>();
// All connected clients
const allClients = new Set<WebSocket>();

export function initializeWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    allClients.add(ws);
    console.log(`WebSocket client connected. Total: ${allClients.size}`);

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());

        // Handle subscription messages from client
        if (message.type === "subscribe" && message.sessionId) {
          subscribeToSession(ws, message.sessionId);
          ws.send(
            JSON.stringify({
              type: "subscribed",
              sessionId: message.sessionId,
              timestamp: new Date().toISOString(),
            })
          );
        }

        if (message.type === "unsubscribe" && message.sessionId) {
          unsubscribeFromSession(ws, message.sessionId);
        }
      } catch {
        // Ignore malformed messages
      }
    });

    ws.on("close", () => {
      allClients.delete(ws);
      // Remove from all session subscriptions
      for (const [, subs] of sessionSubscribers) {
        subs.delete(ws);
      }
      console.log(`WebSocket client disconnected. Total: ${allClients.size}`);
    });

    ws.on("error", (err) => {
      console.error("WebSocket error:", err.message);
    });

    // Send connection confirmation
    ws.send(
      JSON.stringify({
        type: "connected",
        timestamp: new Date().toISOString(),
      })
    );
  });

  return wss;
}

function subscribeToSession(ws: WebSocket, sessionId: string): void {
  if (!sessionSubscribers.has(sessionId)) {
    sessionSubscribers.set(sessionId, new Set());
  }
  sessionSubscribers.get(sessionId)!.add(ws);
}

function unsubscribeFromSession(ws: WebSocket, sessionId: string): void {
  sessionSubscribers.get(sessionId)?.delete(ws);
}

export function broadcastToSession(
  sessionId: string,
  event: Omit<WSEvent, "timestamp">
): void {
  const message = JSON.stringify({
    ...event,
    timestamp: new Date().toISOString(),
  });

  const subscribers = sessionSubscribers.get(sessionId);
  if (subscribers) {
    for (const ws of subscribers) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }
}

export function broadcastToAll(
  event: Omit<WSEvent, "sessionId" | "timestamp">
): void {
  const message = JSON.stringify({
    ...event,
    sessionId: "broadcast",
    timestamp: new Date().toISOString(),
  });

  for (const ws of allClients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

export function getConnectedClientCount(): number {
  return allClients.size;
}
