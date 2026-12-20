import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Globe,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { AGENT_UI_COPY } from '../../diagnosis/agentTranslations';
import { runFreeQuantumAgent, type AgentActionLink } from '../../diagnosis/aiAgent';
import { cn } from '../../lib/cn';
import { generateSecureId } from '../../lib/secureRandom';
import {
  AGENT_LANGUAGES,
  useVoiceAgent,
  type AgentLanguageCode,
} from '../../lib/voiceAgent';
import { Button, Card, Pill } from '../ui/Primitives';

interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  badge?: string;
  text: string;
  steps?: string[];
  followUp?: string;
  actions?: AgentActionLink[];
}

function makeWelcomeMessage(lang: AgentLanguageCode): AgentMessage {
  const copy = AGENT_UI_COPY[lang];
  return {
    id: `agent-welcome-${lang}`,
    role: 'agent',
    badge: copy.welcomeBadge,
    text: copy.welcomeText,
    steps: copy.welcomeSteps,
  };
}

function buildSpokenMessageText(msg: AgentMessage): string {
  const parts = [msg.text];
  if (msg.steps && msg.steps.length > 0) {
    parts.push(msg.steps.join('. '));
  }
  if (msg.followUp) {
    parts.push(msg.followUp);
  }
  return parts.join('. ');
}

function AgentConversation({ compact = false }: { compact?: boolean }) {
  const location = useLocation();
  const [language, setLanguage] = useState<AgentLanguageCode>('en');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AgentMessage[]>(() => [makeWelcomeMessage('en')]);

  const {
    ttsSupported,
    sttSupported,
    voices,
    activeVoice,
    selectedVoiceURI,
    setSelectedVoiceURI,
    isSpeaking,
    speakingMessageId,
    isListening,
    voiceError,
    clearVoiceError,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  } = useVoiceAgent(language);

  const ui = AGENT_UI_COPY[language];

  const handleLanguageChange = (nextLang: AgentLanguageCode) => {
    stopSpeaking();
    stopListening();
    clearVoiceError();
    setSelectedVoiceURI('');
    setLanguage(nextLang);
    setMessages([makeWelcomeMessage(nextLang)]);
  };

  const sendPrompt = (rawText: string, forceLang?: AgentLanguageCode) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const activeLang = forceLang ?? language;

    const reply = runFreeQuantumAgent(trimmed, {
      pathname: location.pathname,
      language: activeLang,
    });
    const userMsg: AgentMessage = {
      id: generateSecureId('u', 16),
      role: 'user',
      text: trimmed,
    };
    const agentMsgId = generateSecureId('a', 16);
    const agentMsg: AgentMessage = {
      id: agentMsgId,
      role: 'agent',
      badge: reply.badge,
      text: reply.answer,
      steps: reply.steps,
      followUp: reply.followUp,
      actions: reply.actions,
    };

    setMessages((prev) => [...prev, userMsg, agentMsg]);
    setInput('');

    if (autoSpeak && ttsSupported) {
      speak(buildSpokenMessageText(agentMsg), agentMsgId);
    }
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
      return;
    }
    startListening((transcript, isFinal) => {
      setInput(transcript);
      if (isFinal && transcript) {
        sendPrompt(transcript);
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Language & Voice Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#09090B] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#C6C5D5]">
            <Globe className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
            <span className="sr-only">Select language</span>
            <select
              aria-label="Agent language"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as AgentLanguageCode)}
              className="rounded-full border border-white/15 bg-[#18181B] px-2.5 py-1 text-xs text-white"
            >
              {AGENT_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </label>

          {ttsSupported && voices.length > 1 && (
            <label className="inline-flex items-center gap-1 text-xs text-[#A1A1AA]">
              <span className="sr-only">Select voice</span>
              <select
                aria-label="Select speaking voice"
                value={selectedVoiceURI || activeVoice?.voiceURI || ''}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="max-w-[175px] truncate rounded-full border border-white/10 bg-[#18181B] px-2.5 py-1 text-[11px] text-[#C6C5D5]"
              >
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {ttsSupported && (
            <button
              type="button"
              onClick={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((prev) => !prev);
              }}
              aria-pressed={autoSpeak}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                autoSpeak
                  ? 'border-[#00D2FF]/45 bg-[#00D2FF]/15 text-[#00D2FF]'
                  : 'border-white/10 bg-[#18181B] text-[#A1A1AA] hover:text-white',
              )}
            >
              {autoSpeak ? (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{ui.autoSpeakLabel}</span>
            </button>
          )}

          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              {ui.stopButton}
            </button>
          )}
        </div>
      </div>

      {/* Starter Chips + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {ui.starters.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => sendPrompt(item.prompt)}
              className="rounded-full border border-white/10 bg-[#09090B] px-3 py-1 text-xs text-[#C6C5D5] hover:border-[#00D2FF]/50 hover:text-white transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>

        {messages.length > 1 && (
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setMessages([makeWelcomeMessage(language)]);
            }}
            className="inline-flex items-center gap-1 text-xs text-[#A1A1AA] hover:text-white"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        )}
      </div>

      {voiceError && (
        <div
          role="status"
          className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2"
        >
          <span>{voiceError}</span>
          <button type="button" onClick={clearVoiceError} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Conversation Thread */}
      <div
        aria-label="AI Learning Agent conversation"
        className={cn(
          'space-y-3 overflow-y-auto pr-1 rounded-2xl border border-white/10 bg-[#09090B] p-4',
          compact ? 'h-64' : 'h-80',
        )}
      >
        {messages.map((msg) => {
          const isThisSpeaking = isSpeaking && speakingMessageId === msg.id;
          return (
            <div
              key={msg.id}
              className={
                msg.role === 'user'
                  ? 'ml-auto max-w-[85%] rounded-2xl border border-[#818CF8]/40 bg-[#818CF8]/15 px-4 py-2.5 text-xs text-white whitespace-pre-wrap font-sans'
                  : 'mr-auto max-w-[94%] rounded-2xl border border-white/10 bg-[#1A1B22] p-4 text-xs text-[#C6C5D5] space-y-2.5'
              }
            >
              <div className="flex items-center justify-between gap-2">
                {msg.badge ? (
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#00D2FF]">
                    <Terminal className="h-3 w-3" aria-hidden="true" />
                    <span>{msg.badge}</span>
                  </div>
                ) : (
                  <span />
                )}

                {msg.role === 'agent' && ttsSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      isThisSpeaking
                        ? stopSpeaking()
                        : speak(buildSpokenMessageText(msg), msg.id)
                    }
                    aria-label={isThisSpeaking ? ui.stopButton : ui.listenButton}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors',
                      isThisSpeaking
                        ? 'border-[#00D2FF] bg-[#00D2FF]/20 text-[#00D2FF] qb-live-glow'
                        : 'border-white/10 bg-[#09090B] text-[#C6C5D5] hover:text-white',
                    )}
                  >
                    {isThisSpeaking ? (
                      <>
                        <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                        {ui.stopButton}
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        {ui.listenButton}
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="text-sm text-white/95 leading-relaxed">{msg.text}</p>

              {msg.steps && msg.steps.length > 0 && (
                <ul className="space-y-1 text-xs text-[#A1A1AA] list-disc pl-4">
                  {msg.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              )}

              {msg.followUp && (
                <p className="text-xs text-[#00D2FF] leading-relaxed">{msg.followUp}</p>
              )}

              {msg.actions && msg.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {msg.actions.map((act) => (
                    <Link
                      key={`${msg.id}-${act.to}-${act.label}`}
                      to={act.to}
                      className="inline-flex items-center gap-1 rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/10 px-3 py-1 text-[11px] font-medium text-[#00D2FF] hover:bg-[#00D2FF]/20"
                    >
                      {act.label}
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Input Form with Voice Microphone */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendPrompt(input);
            }
          }}
          rows={2}
          placeholder={isListening ? ui.listeningLabel : ui.placeholder}
          aria-label="Ask the QBridge AI Learning Agent"
          className={cn(
            'flex-1 rounded-2xl border bg-[#09090B] px-4 py-2.5 text-xs text-white placeholder:text-[#A1A1AA] resize-none',
            isListening ? 'border-[#00D2FF] qb-live-glow' : 'border-white/10',
          )}
        />
        <div className="flex items-center gap-2 sm:self-end shrink-0">
          <Button
            type="button"
            variant={isListening ? 'cyan' : 'secondary'}
            size="md"
            onClick={handleMicToggle}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={isListening}
            title={
              sttSupported
                ? 'Speak your question'
                : 'Voice microphone input requires Chrome or Edge'
            }
          >
            {isListening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
            )}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={!input.trim()}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {ui.askButton}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function HomeAIAgentSection() {
  return (
    <section className="space-y-6" aria-label="QBridge AI Learning Agent">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Pill tone="cyan" live>
            Free Voice &amp; Multilingual AI Agent
          </Pill>
          <h2 className="text-3xl sm:text-4xl text-white">
            Talk or Type With the QBridge AI Agent
          </h2>
          <p className="text-sm text-[#A1A1AA] max-w-2xl">
            Speak in English, తెలుగు, हिन्दी, தமிழ், Español, or Français—or paste OpenQASM 3
            code for live statevector diagnostics and step-by-step guidance.
          </p>
        </div>
        <Link to="/lab">
          <Button variant="secondary" size="sm">
            Open Full Lab <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </Link>
      </div>

      <Card className="p-5 sm:p-6">
        <AgentConversation />
      </Card>
    </section>
  );
}

export function GlobalAIAgentDrawer() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open ? (
        <Card
          role="dialog"
          aria-label="QBridge AI Guide"
          className="w-[calc(100vw-2rem)] sm:w-[460px] p-4 space-y-3 border-[#00D2FF]/40 bg-[#18181B]"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[#00D2FF]/40 bg-[#00D2FF]/15 text-[#00D2FF]">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <div className="text-sm font-semibold text-white">QBridge AI Guide</div>
                <div className="text-[11px] text-[#A1A1AA]">
                  Voice-enabled · 6 languages
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close AI Guide"
              className="rounded-full p-1.5 text-[#A1A1AA] hover:text-white hover:bg-white/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <AgentConversation compact />
        </Card>
      ) : (
        <Button
          variant="cyan"
          size="md"
          onClick={() => setOpen(true)}
          title="Open QBridge AI Learning Agent"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          AI Guide · Voice
        </Button>
      )}
    </div>
  );
}
