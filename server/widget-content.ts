export const widgetScript = `(function() {
  'use strict';

  const config = window.VoiceCRMConfig || {};
  const domainId = config.domainId || '';
  const position = config.position || 'bottom-right';
  const primaryColor = config.primaryColor || '#6366f1';

  if (!domainId) {
    console.error('VoiceCRM: domainId is required');
    return;
  }

  const baseUrl = document.currentScript ? 
    document.currentScript.src.replace('/widget.js', '') : 
    'https://code-creator-pro.replit.app';

  const styles = \`
    .voicecrm-widget {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      position: fixed;
      z-index: 999999;
      \${position.includes('bottom') ? 'bottom: 20px;' : 'top: 20px;'}
      \${position.includes('right') ? 'right: 20px;' : 'left: 20px;'}
    }

    .voicecrm-button {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: \${primaryColor};
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
      transition: transform 0.2s, box-shadow 0.2s;
    }

    .voicecrm-button:hover {
      transform: scale(1.05);
      box-shadow: 0 6px 25px rgba(0, 0, 0, 0.3);
    }

    .voicecrm-button svg {
      width: 28px;
      height: 28px;
      fill: white;
    }

    .voicecrm-dialog {
      position: fixed;
      \${position.includes('bottom') ? 'bottom: 90px;' : 'top: 90px;'}
      \${position.includes('right') ? 'right: 20px;' : 'left: 20px;'}
      width: 380px;
      max-width: calc(100vw - 40px);
      height: 500px;
      max-height: calc(100vh - 120px);
      background: white;
      border-radius: 16px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
      display: none;
      flex-direction: column;
      overflow: hidden;
      z-index: 999998;
    }

    .voicecrm-dialog.open {
      display: flex;
      animation: voicecrm-slide-in 0.3s ease;
    }

    @keyframes voicecrm-slide-in {
      from {
        opacity: 0;
        transform: translateY(20px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .voicecrm-header {
      background: \${primaryColor};
      color: white;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .voicecrm-header-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0;
    }

    .voicecrm-close {
      background: none;
      border: none;
      color: white;
      cursor: pointer;
      padding: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .voicecrm-close:hover {
      opacity: 0.8;
    }

    .voicecrm-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .voicecrm-message {
      max-width: 85%;
      padding: 12px 16px;
      border-radius: 16px;
      font-size: 14px;
      line-height: 1.4;
    }

    .voicecrm-message.bot {
      background: #f3f4f6;
      color: #374151;
      align-self: flex-start;
      border-bottom-left-radius: 4px;
    }

    .voicecrm-message.user {
      background: \${primaryColor};
      color: white;
      align-self: flex-end;
      border-bottom-right-radius: 4px;
    }

    .voicecrm-input-area {
      padding: 16px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      gap: 8px;
      align-items: flex-end;
    }

    .voicecrm-input {
      flex: 1;
      border: 1px solid #d1d5db;
      border-radius: 20px;
      padding: 10px 16px;
      font-size: 14px;
      outline: none;
      resize: none;
      max-height: 100px;
      min-height: 40px;
    }

    .voicecrm-input:focus {
      border-color: \${primaryColor};
    }

    .voicecrm-send {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: \${primaryColor};
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .voicecrm-send:hover {
      opacity: 0.9;
    }

    .voicecrm-send:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .voicecrm-send svg {
      width: 18px;
      height: 18px;
      fill: white;
    }

    .voicecrm-voice-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #f3f4f6;
      border: 1px solid #d1d5db;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: background 0.2s;
    }

    .voicecrm-voice-btn:hover {
      background: #e5e7eb;
    }

    .voicecrm-voice-btn.recording {
      background: #fee2e2;
      border-color: #ef4444;
      animation: voicecrm-pulse 1.5s infinite;
    }

    .voicecrm-voice-btn.connected {
      background: #dcfce7;
      border-color: #22c55e;
    }

    .voicecrm-voice-btn.playing {
      background: #dbeafe;
      border-color: #3b82f6;
    }

    .voicecrm-voice-btn svg {
      width: 18px;
      height: 18px;
      fill: #6b7280;
    }

    .voicecrm-voice-btn.recording svg {
      fill: #ef4444;
    }

    .voicecrm-voice-btn.connected svg {
      fill: #22c55e;
    }

    .voicecrm-voice-btn.playing svg {
      fill: #3b82f6;
    }

    @keyframes voicecrm-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }

    .voicecrm-typing {
      display: flex;
      gap: 4px;
      padding: 12px 16px;
      background: #f3f4f6;
      border-radius: 16px;
      align-self: flex-start;
    }

    .voicecrm-typing-dot {
      width: 8px;
      height: 8px;
      background: #9ca3af;
      border-radius: 50%;
      animation: voicecrm-bounce 1.4s infinite ease-in-out;
    }

    .voicecrm-typing-dot:nth-child(1) { animation-delay: -0.32s; }
    .voicecrm-typing-dot:nth-child(2) { animation-delay: -0.16s; }

    @keyframes voicecrm-bounce {
      0%, 80%, 100% { transform: scale(0.8); }
      40% { transform: scale(1.2); }
    }

    .voicecrm-voice-status {
      font-size: 12px;
      color: #6b7280;
      text-align: center;
      padding: 4px;
      display: none;
    }

    .voicecrm-voice-status.visible {
      display: block;
    }
  \`;

  const styleEl = document.createElement('style');
  styleEl.textContent = styles;
  document.head.appendChild(styleEl);

  const widget = document.createElement('div');
  widget.className = 'voicecrm-widget';
  widget.innerHTML = \`
    <div class="voicecrm-dialog" id="voicecrm-dialog">
      <div class="voicecrm-header">
        <h3 class="voicecrm-header-title">Asistent Virtual</h3>
        <button class="voicecrm-close" id="voicecrm-close">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="voicecrm-messages" id="voicecrm-messages">
        <div class="voicecrm-message bot">
          Bună ziua! Sunt asistentul vocal. Apăsați butonul de microfon pentru a vorbi cu mine sau scrieți un mesaj.
        </div>
      </div>
      <div class="voicecrm-voice-status" id="voicecrm-voice-status"></div>
      <div class="voicecrm-input-area">
        <button class="voicecrm-voice-btn" id="voicecrm-voice" title="Apăsați pentru conversație vocală">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
          </svg>
        </button>
        <textarea class="voicecrm-input" id="voicecrm-input" placeholder="Scrieți un mesaj..." rows="1"></textarea>
        <button class="voicecrm-send" id="voicecrm-send" title="Trimiteți mesajul">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
          </svg>
        </button>
      </div>
    </div>
    <button class="voicecrm-button" id="voicecrm-trigger" title="Deschideți chat-ul">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
        <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/>
        <path d="M7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"/>
      </svg>
    </button>
  \`;

  document.body.appendChild(widget);

  const dialog = document.getElementById('voicecrm-dialog');
  const trigger = document.getElementById('voicecrm-trigger');
  const closeBtn = document.getElementById('voicecrm-close');
  const messagesContainer = document.getElementById('voicecrm-messages');
  const input = document.getElementById('voicecrm-input');
  const sendBtn = document.getElementById('voicecrm-send');
  const voiceBtn = document.getElementById('voicecrm-voice');
  const voiceStatus = document.getElementById('voicecrm-voice-status');

  let isOpen = false;
  let conversationHistory = [];
  
  // Voice chat state
  let voiceWs = null;
  let isVoiceConnected = false;
  let isRecording = false;
  let isPlaying = false;
  let audioContext = null;
  let mediaStream = null;
  let processor = null;
  let audioQueue = [];
  let isPlayingAudio = false;

  function toggleDialog() {
    isOpen = !isOpen;
    dialog.classList.toggle('open', isOpen);
    if (isOpen) {
      input.focus();
    } else {
      disconnectVoice();
    }
  }

  function addMessage(text, isUser) {
    const message = document.createElement('div');
    message.className = 'voicecrm-message ' + (isUser ? 'user' : 'bot');
    message.textContent = text;
    messagesContainer.appendChild(message);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    return message;
  }

  function showTyping() {
    const typing = document.createElement('div');
    typing.className = 'voicecrm-typing';
    typing.id = 'voicecrm-typing';
    typing.innerHTML = '<div class="voicecrm-typing-dot"></div><div class="voicecrm-typing-dot"></div><div class="voicecrm-typing-dot"></div>';
    messagesContainer.appendChild(typing);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function hideTyping() {
    const typing = document.getElementById('voicecrm-typing');
    if (typing) typing.remove();
  }

  function setVoiceStatus(text) {
    voiceStatus.textContent = text;
    voiceStatus.classList.toggle('visible', !!text);
  }

  function updateVoiceButton() {
    voiceBtn.classList.remove('recording', 'connected', 'playing');
    if (isRecording) {
      voiceBtn.classList.add('recording');
    } else if (isPlaying) {
      voiceBtn.classList.add('playing');
    } else if (isVoiceConnected) {
      voiceBtn.classList.add('connected');
    }
  }

  async function sendMessage(text) {
    if (!text.trim()) return;

    addMessage(text, true);
    input.value = '';
    input.style.height = 'auto';
    sendBtn.disabled = true;
    showTyping();

    conversationHistory.push({ role: 'user', content: text });

    try {
      const response = await fetch(baseUrl + '/api/widget/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          domainId: domainId,
          message: text,
          history: conversationHistory.slice(-10)
        }),
      });

      if (!response.ok) throw new Error('Failed to get response');

      const data = await response.json();
      hideTyping();
      addMessage(data.response, false);
      conversationHistory.push({ role: 'assistant', content: data.response });

    } catch (error) {
      hideTyping();
      addMessage('Ne pare rău, a apărut o eroare. Vă rugăm să încercați din nou.', false);
      console.error('VoiceCRM error:', error);
    }

    sendBtn.disabled = false;
  }

  let voiceConfig = null;
  
  async function getVoiceConfig() {
    if (voiceConfig) return voiceConfig;
    
    try {
      const response = await fetch(baseUrl + '/api/widget/voice-config?domainId=' + domainId);
      if (!response.ok) throw new Error('Failed to get voice config');
      voiceConfig = await response.json();
      return voiceConfig;
    } catch (err) {
      console.error('[VoiceCRM] Failed to get voice config:', err);
      return null;
    }
  }
  
  function getGeminiLiveUrl(apiKey) {
    return 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + apiKey;
  }

  function playAudioChunk(base64Data) {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    }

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

    audioQueue.push(floatData);

    if (!isPlayingAudio) {
      isPlayingAudio = true;
      isPlaying = true;
      updateVoiceButton();
      playNextChunk();
    }
  }

  function playNextChunk() {
    if (audioQueue.length === 0) {
      isPlayingAudio = false;
      isPlaying = false;
      updateVoiceButton();
      return;
    }

    const chunk = audioQueue.shift();
    const buffer = audioContext.createBuffer(1, chunk.length, 24000);
    buffer.getChannelData(0).set(chunk);

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    source.onended = playNextChunk;
    source.start();
  }

  async function connectVoice() {
    if (voiceWs && voiceWs.readyState === WebSocket.OPEN) {
      return;
    }

    setVoiceStatus('Se conectează...');

    // Get config from server (includes API key and system prompt)
    const config = await getVoiceConfig();
    if (!config || !config.apiKey) {
      console.error('[VoiceCRM] Failed to get voice config');
      setVoiceStatus('Eroare: configurare lipsă');
      return;
    }

    const wsUrl = getGeminiLiveUrl(config.apiKey);
    console.log('[VoiceCRM] Voice config received:', { model: config.model, voiceName: config.voiceName });
    console.log('[VoiceCRM] Connecting to:', wsUrl.substring(0, 80) + '...');
    
    try {
      voiceWs = new WebSocket(wsUrl);
    } catch (err) {
      console.error('[VoiceCRM] Failed to create WebSocket:', err);
      setVoiceStatus('Eroare conexiune');
      return;
    }

    voiceWs.onopen = function() {
      console.log('[VoiceCRM] WebSocket connected! Sending setup message...');
      
      // Send setup message to Gemini Live API (using snake_case as required by API)
      const setupMessage = {
        setup: {
          model: config.model,
          generation_config: {
            response_modalities: ['AUDIO', 'TEXT'],
            speech_config: {
              voice_config: {
                prebuilt_voice_config: {
                  voice_name: config.voiceName || 'Aoede'
                }
              }
            }
          },
          system_instruction: {
            parts: [{ text: config.systemPrompt }]
          }
        }
      };
      
      console.log('[VoiceCRM] Setup message:', JSON.stringify(setupMessage).substring(0, 200) + '...');
      voiceWs.send(JSON.stringify(setupMessage));
    };

    voiceWs.onmessage = function(event) {
      try {
        const message = JSON.parse(event.data);
        console.log('[VoiceCRM] Received:', Object.keys(message));

        // Handle setup complete (support both camelCase and snake_case)
        if (message.setupComplete || message.setup_complete) {
          console.log('[VoiceCRM] Gemini setup complete');
          isVoiceConnected = true;
          updateVoiceButton();
          setVoiceStatus('Conectat - Aștept răspuns...');
          
          // Request AI to start the conversation by greeting the user
          console.log('[VoiceCRM] Requesting AI to start conversation...');
          voiceWs.send(JSON.stringify({
            client_content: {
              turns: [{
                role: 'user',
                parts: [{ text: 'Bună! Cu ce mă poți ajuta?' }]
              }],
              turn_complete: true
            }
          }));
          
          // Start microphone capture after a delay to let AI speak first
          setTimeout(function() {
            startMicrophoneCapture();
          }, 1000);
          return;
        }

        // Handle server content (audio/text responses) - support both snake_case and camelCase
        const serverContent = message.serverContent || message.server_content;
        if (serverContent) {
          const modelTurn = serverContent.modelTurn || serverContent.model_turn;
          
          if (modelTurn && modelTurn.parts) {
            for (const part of modelTurn.parts) {
              // Handle audio response
              const inlineData = part.inlineData || part.inline_data;
              if (inlineData && inlineData.data) {
                playAudioChunk(inlineData.data);
              }
              // Handle text response
              if (part.text) {
                let lastBotMsg = messagesContainer.querySelector('.voicecrm-message.bot:last-child');
                if (lastBotMsg && lastBotMsg.dataset.streaming === 'true') {
                  lastBotMsg.textContent += part.text;
                } else {
                  const newMsg = addMessage(part.text, false);
                  newMsg.dataset.streaming = 'true';
                }
              }
            }
          }
          
          const turnComplete = serverContent.turnComplete || serverContent.turn_complete;
          if (turnComplete) {
            const streamingMsg = messagesContainer.querySelector('.voicecrm-message.bot[data-streaming="true"]');
            if (streamingMsg) {
              streamingMsg.dataset.streaming = 'false';
              conversationHistory.push({ role: 'assistant', content: streamingMsg.textContent });
            }
            setVoiceStatus('Conectat - Vorbiți acum');
          }
        }

        // Handle errors
        if (message.error) {
          console.error('[VoiceCRM] Gemini error:', message.error);
          setVoiceStatus('Eroare: ' + (message.error.message || 'Unknown error'));
          disconnectVoice();
        }

      } catch (error) {
        console.error('[VoiceCRM] Parse error:', error);
      }
    };

    voiceWs.onerror = function(error) {
      console.error('[VoiceCRM] WebSocket error:', error);
      setVoiceStatus('Eroare conexiune Gemini');
    };

    voiceWs.onclose = function(event) {
      console.log('[VoiceCRM] WebSocket closed, code:', event.code);
      isVoiceConnected = false;
      isRecording = false;
      updateVoiceButton();
      setVoiceStatus('');
    };
  }

  async function startMicrophoneCapture() {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      }

      const source = audioContext.createMediaStreamSource(mediaStream);
      processor = audioContext.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = function(e) {
        if (!voiceWs || voiceWs.readyState !== WebSocket.OPEN) return;

        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }

        const bytes = new Uint8Array(pcm16.buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        // Send audio in Gemini Live API format (snake_case)
        voiceWs.send(JSON.stringify({
          realtime_input: {
            media_chunks: [{
              mime_type: 'audio/pcm;rate=16000',
              data: base64
            }]
          }
        }));
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

      isRecording = true;
      updateVoiceButton();
      setVoiceStatus('Înregistrez... Vorbiți acum');

    } catch (error) {
      console.error('[VoiceCRM] Microphone error:', error);
      setVoiceStatus('Eroare microfon - verificați permisiunile');
      disconnectVoice();
    }
  }

  function stopMicrophoneCapture() {
    if (processor) {
      processor.disconnect();
      processor = null;
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach(function(track) { track.stop(); });
      mediaStream = null;
    }

    isRecording = false;
    updateVoiceButton();
  }

  function disconnectVoice() {
    stopMicrophoneCapture();

    if (voiceWs) {
      voiceWs.send(JSON.stringify({ type: 'end' }));
      voiceWs.close();
      voiceWs = null;
    }

    audioQueue = [];
    isPlayingAudio = false;
    isVoiceConnected = false;
    isPlaying = false;
    updateVoiceButton();
    setVoiceStatus('');
  }

  function toggleVoice() {
    if (isVoiceConnected) {
      disconnectVoice();
    } else {
      connectVoice();
    }
  }

  trigger.addEventListener('click', toggleDialog);
  closeBtn.addEventListener('click', toggleDialog);

  sendBtn.addEventListener('click', function() {
    sendMessage(input.value);
  });

  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input.value);
    }
  });

  input.addEventListener('input', function() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 100) + 'px';
  });

  voiceBtn.addEventListener('click', toggleVoice);

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && isOpen) {
      toggleDialog();
    }
  });

})();`;
