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
    'https://voicecrm-voice-driven-crm-ionut.replit.app';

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

    .voicecrm-voice-btn svg {
      width: 18px;
      height: 18px;
      fill: #6b7280;
    }

    .voicecrm-voice-btn.recording svg {
      fill: #ef4444;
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
          Bună ziua! Sunt asistentul virtual. Cu ce vă pot ajuta astăzi?
        </div>
      </div>
      <div class="voicecrm-input-area">
        <button class="voicecrm-voice-btn" id="voicecrm-voice" title="Apăsați pentru a vorbi">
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

  let isOpen = false;
  let isRecording = false;
  let mediaRecorder = null;
  let audioChunks = [];
  let conversationHistory = [];

  function toggleDialog() {
    isOpen = !isOpen;
    dialog.classList.toggle('open', isOpen);
    if (isOpen) {
      input.focus();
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

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      audioChunks = [];

      mediaRecorder.ondataavailable = function(event) {
        audioChunks.push(event.data);
      };

      mediaRecorder.onstop = async function() {
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        stream.getTracks().forEach(function(track) { track.stop(); });
        await processAudio(audioBlob);
      };

      mediaRecorder.start();
      isRecording = true;
      voiceBtn.classList.add('recording');
    } catch (error) {
      console.error('Microphone access denied:', error);
      alert('Vă rugăm să permiteți accesul la microfon pentru a utiliza funcția vocală.');
    }
  }

  function stopRecording() {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      isRecording = false;
      voiceBtn.classList.remove('recording');
    }
  }

  async function processAudio(audioBlob) {
    showTyping();

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      formData.append('domainId', domainId);

      const response = await fetch(baseUrl + '/api/widget/voice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('Failed to process voice');

      const data = await response.json();
      hideTyping();

      if (data.transcript) {
        addMessage(data.transcript, true);
        conversationHistory.push({ role: 'user', content: data.transcript });
      }

      if (data.response) {
        addMessage(data.response, false);
        conversationHistory.push({ role: 'assistant', content: data.response });
      }

    } catch (error) {
      hideTyping();
      addMessage('Ne pare rău, nu am putut procesa mesajul vocal. Vă rugăm să încercați din nou.', false);
      console.error('VoiceCRM voice error:', error);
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

  voiceBtn.addEventListener('click', function() {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && isOpen) {
      toggleDialog();
    }
  });

})();`;
