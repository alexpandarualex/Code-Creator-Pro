import { useState, useRef, useCallback, useEffect } from "react";

interface VoiceChatState {
  isConnected: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  transcript: string;
  assistantResponse: string;
  error: string | null;
}

interface VoiceChatMessage {
  type: string;
  data?: string;
  text?: string;
  role?: string;
  message?: string;
  mimeType?: string;
}

export function useVoiceChat(domainId: string) {
  const [state, setState] = useState<VoiceChatState>({
    isConnected: false,
    isRecording: false,
    isPlaying: false,
    transcript: "",
    assistantResponse: "",
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioQueueRef = useRef<Float32Array[]>([]);
  const isPlayingRef = useRef(false);

  const getWsUrl = useCallback(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const sessionId = crypto.randomUUID();
    return `${protocol}//${host}/ws/voice?domainId=${domainId}&sessionId=${sessionId}`;
  }, [domainId]);

  const playAudioChunk = useCallback(async (base64Data: string) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
    }

    const ctx = audioContextRef.current;
    
    const binaryString = atob(base64Data);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const pcm16 = new Int16Array(bytes.buffer);
    const floatData = new Float32Array(pcm16.length);
    for (let i = 0; i < pcm16.length; i++) {
      floatData[i] = pcm16[i] / 32768.0;
    }

    audioQueueRef.current.push(floatData);

    if (!isPlayingRef.current) {
      isPlayingRef.current = true;
      setState(s => ({ ...s, isPlaying: true }));
      playNextChunk(ctx);
    }
  }, []);

  const playNextChunk = useCallback((ctx: AudioContext) => {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      setState(s => ({ ...s, isPlaying: false }));
      return;
    }

    const chunk = audioQueueRef.current.shift()!;
    const buffer = ctx.createBuffer(1, chunk.length, 24000);
    buffer.getChannelData(0).set(chunk);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => playNextChunk(ctx);
    source.start();
  }, []);

  const connect = useCallback(async () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setState(s => ({ ...s, error: null }));

    const ws = new WebSocket(getWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("[VoiceChat] WebSocket connected");
    };

    ws.onmessage = (event) => {
      try {
        const message: VoiceChatMessage = JSON.parse(event.data);

        switch (message.type) {
          case "connected":
            console.log("[VoiceChat] Session connected");
            break;
          case "ready":
            console.log("[VoiceChat] Gemini ready");
            setState(s => ({ ...s, isConnected: true }));
            break;
          case "audio":
            if (message.data) {
              playAudioChunk(message.data);
            }
            break;
          case "transcript":
            if (message.role === "assistant") {
              setState(s => ({ ...s, assistantResponse: s.assistantResponse + (message.text || "") }));
            } else {
              setState(s => ({ ...s, transcript: s.transcript + (message.text || "") }));
            }
            break;
          case "turnComplete":
            setState(s => ({ ...s, assistantResponse: "" }));
            break;
          case "error":
            console.error("[VoiceChat] Error:", message.message);
            setState(s => ({ ...s, error: message.message || "Connection error" }));
            break;
          case "closed":
            setState(s => ({ ...s, isConnected: false, isRecording: false }));
            break;
        }
      } catch (error) {
        console.error("[VoiceChat] Parse error:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("[VoiceChat] WebSocket error:", error);
      setState(s => ({ ...s, error: "Connection failed", isConnected: false }));
    };

    ws.onclose = () => {
      console.log("[VoiceChat] WebSocket closed");
      setState(s => ({ ...s, isConnected: false, isRecording: false }));
    };
  }, [getWsUrl, playAudioChunk]);

  const startRecording = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      await connect();
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      mediaStreamRef.current = stream;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext({ sampleRate: 16000 });
      }

      const ctx = audioContextRef.current;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (e) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }

        const bytes = new Uint8Array(pcm16.buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        wsRef.current.send(JSON.stringify({
          type: "audio",
          data: base64,
        }));
      };

      source.connect(processor);
      processor.connect(ctx.destination);

      setState(s => ({ ...s, isRecording: true, transcript: "", assistantResponse: "" }));
    } catch (error) {
      console.error("[VoiceChat] Microphone error:", error);
      setState(s => ({ ...s, error: "Microphone access denied" }));
    }
  }, [connect]);

  const stopRecording = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    setState(s => ({ ...s, isRecording: false }));
  }, []);

  const disconnect = useCallback(() => {
    stopRecording();
    
    if (wsRef.current) {
      wsRef.current.send(JSON.stringify({ type: "end" }));
      wsRef.current.close();
      wsRef.current = null;
    }

    audioQueueRef.current = [];
    isPlayingRef.current = false;

    setState({
      isConnected: false,
      isRecording: false,
      isPlaying: false,
      transcript: "",
      assistantResponse: "",
      error: null,
    });
  }, [stopRecording]);

  const sendText = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "text", text }));
    }
  }, []);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    ...state,
    connect,
    startRecording,
    stopRecording,
    disconnect,
    sendText,
  };
}
