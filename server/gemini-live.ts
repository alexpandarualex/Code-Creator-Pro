import WebSocket from "ws";

const GEMINI_LIVE_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

interface GeminiLiveSession {
  ws: WebSocket;
  clientWs: WebSocket;
  isActive: boolean;
}

const sessions = new Map<string, GeminiLiveSession>();

export function createGeminiLiveProxy(clientWs: WebSocket, sessionId: string, systemPrompt: string): void {
  const apiKey = process.env.GOOGLE_API_KEY;
  
  if (!apiKey) {
    clientWs.send(JSON.stringify({ type: "error", message: "GOOGLE_API_KEY not configured" }));
    return;
  }

  const geminiUrl = `${GEMINI_LIVE_URL}?key=${apiKey}`;
  
  console.log("[GeminiLive] Creating session:", sessionId);
  
  const geminiWs = new WebSocket(geminiUrl);
  
  const session: GeminiLiveSession = {
    ws: geminiWs,
    clientWs,
    isActive: true,
  };
  
  sessions.set(sessionId, session);

  geminiWs.on("open", () => {
    console.log("[GeminiLive] Connected to Gemini");
    
    const setupMessage = {
      setup: {
        model: "models/gemini-2.0-flash-live-001",
        generation_config: {
          response_modalities: ["AUDIO"],
          speech_config: {
            voice_config: {
              prebuilt_voice_config: {
                voice_name: "Aoede"
              }
            }
          }
        },
        system_instruction: {
          parts: [{
            text: systemPrompt || "Ești un asistent CRM vocal. Ajuți utilizatorii să gestioneze contacte, programări și note. Răspunzi în română, clar și concis."
          }]
        }
      }
    };
    
    geminiWs.send(JSON.stringify(setupMessage));
    clientWs.send(JSON.stringify({ type: "connected" }));
  });

  geminiWs.on("message", (data: Buffer) => {
    try {
      const message = JSON.parse(data.toString());
      
      if (message.setupComplete) {
        console.log("[GeminiLive] Setup complete");
        clientWs.send(JSON.stringify({ type: "ready" }));
        return;
      }
      
      if (message.serverContent) {
        const content = message.serverContent;
        
        if (content.modelTurn?.parts) {
          for (const part of content.modelTurn.parts) {
            if (part.inlineData?.data) {
              clientWs.send(JSON.stringify({
                type: "audio",
                data: part.inlineData.data,
                mimeType: part.inlineData.mimeType || "audio/pcm"
              }));
            }
            if (part.text) {
              clientWs.send(JSON.stringify({
                type: "transcript",
                text: part.text,
                role: "assistant"
              }));
            }
          }
        }
        
        if (content.turnComplete) {
          clientWs.send(JSON.stringify({ type: "turnComplete" }));
        }
      }
      
      if (message.toolCall) {
        clientWs.send(JSON.stringify({ type: "toolCall", data: message.toolCall }));
      }
      
    } catch (error) {
      console.error("[GeminiLive] Error parsing message:", error);
    }
  });

  geminiWs.on("error", (error: Error) => {
    console.error("[GeminiLive] WebSocket error:", error.message);
    console.error("[GeminiLive] Full error:", JSON.stringify(error, Object.getOwnPropertyNames(error)));
    clientWs.send(JSON.stringify({ type: "error", message: `Connection error: ${error.message}` }));
    cleanupSession(sessionId);
  });

  geminiWs.on("close", (code, reason) => {
    console.log("[GeminiLive] Connection closed:", code, reason.toString());
    clientWs.send(JSON.stringify({ type: "closed" }));
    cleanupSession(sessionId);
  });

  clientWs.on("message", (data: Buffer) => {
    try {
      const message = JSON.parse(data.toString());
      
      if (message.type === "audio") {
        const audioMessage = {
          realtime_input: {
            media_chunks: [{
              mime_type: "audio/pcm;rate=16000",
              data: message.data
            }]
          }
        };
        geminiWs.send(JSON.stringify(audioMessage));
      }
      
      if (message.type === "text") {
        const textMessage = {
          client_content: {
            turns: [{
              role: "user",
              parts: [{ text: message.text }]
            }],
            turn_complete: true
          }
        };
        geminiWs.send(JSON.stringify(textMessage));
      }
      
      if (message.type === "end") {
        cleanupSession(sessionId);
      }
      
    } catch (error) {
      console.error("[GeminiLive] Error handling client message:", error);
    }
  });

  clientWs.on("close", () => {
    console.log("[GeminiLive] Client disconnected");
    cleanupSession(sessionId);
  });
}

function cleanupSession(sessionId: string): void {
  const session = sessions.get(sessionId);
  if (session) {
    session.isActive = false;
    if (session.ws.readyState === WebSocket.OPEN) {
      session.ws.close();
    }
    if (session.clientWs.readyState === WebSocket.OPEN) {
      session.clientWs.close();
    }
    sessions.delete(sessionId);
    console.log("[GeminiLive] Session cleaned up:", sessionId);
  }
}

export function getActiveSessionCount(): number {
  return sessions.size;
}
