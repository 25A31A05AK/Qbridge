import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Lightbulb,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router';
import { AGENT_UI_COPY } from '../../diagnosis/agentTranslations';
import { runFreeQuantumAgent } from '../../diagnosis/aiAgent';
import { askSocraticTutor, getHintUpToLevel } from '../../diagnosis/tutor';
import {
  type DiagnosisFinding,
  type HintLevel,
  type LabDiagnosisContext,
} from '../../diagnosis/types';
import { type SliceSnapshot } from '../../engine/types';
import { AGENT_LANGUAGES, useVoiceAgent, type AgentLanguageCode } from '../../lib/voiceAgent';
import { generateSecureId } from '../../lib/secureRandom';
import { Button, Pill } from '../ui/Primitives';

interface ChatMessage {
  id: string;
  role: 'user' | 'tutor';
  text: string;
  followUp?: string;
  reviewLink?: { label: string; to: string };
}

interface SocraticTutorPanelProps {
  labTitle?: string;
  labGoal?: string;
  finding: DiagnosisFinding | null;
  diagnosisContext?: LabDiagnosisContext;
  activeSlice: SliceSnapshot | null;
  slicesCount: number;
  numQubits: number;
  onSelectSlice: (index: number) => void;
}

const QUICK_PROMPTS = [
  'Why did my circuit fail?',
  "What's happening at this slice?",
  'Why is a Bloch sphere shrinking?',
  'Explain relative vs global phase',
];

export function SocraticTutorPanel({
  labTitle,
  labGoal,
  finding,
  diagnosisContext,
  activeSlice,
  slicesCount,
  numQubits,
  onSelectSlice,
}: SocraticTutorPanelProps) {
  const [hintLevel, setHintLevel] = useState<HintLevel | 0>(0);
  const [language, setLanguage] = useState<AgentLanguageCode>('en');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'tutor',
      text: 'I am your Socratic Quantum Tutor. Ask about the active slice, phase wheels, Bloch purity, or why the circuit diverged—I will guide your reasoning without spoiling the gate list.',
    },
  ]);

  const {
    ttsSupported,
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

  useEffect(() => {
    setHintLevel(0);
  }, [labTitle, finding?.bugClass]);

  const handleLanguageChange = (nextLang: AgentLanguageCode) => {
    stopSpeaking();
    stopListening();
    clearVoiceError();
    setLanguage(nextLang);
    if (nextLang === 'en') {
      setMessages([
        {
          id: 'welcome-en',
          role: 'tutor',
          text: 'I am your Socratic Quantum Tutor. Ask about the active slice, phase wheels, Bloch purity, or why the circuit diverged—I will guide your reasoning without spoiling the gate list.',
        },
      ]);
    } else {
      const nextCopy = AGENT_UI_COPY[nextLang];
      setMessages([
        {
          id: `welcome-${nextLang}`,
          role: 'tutor',
          text: nextCopy.welcomeText,
          followUp: nextCopy.welcomeSteps[0],
        },
      ]);
    }
  };

  const currentHintLevel: HintLevel | null = hintLevel === 0 ? null : hintLevel;
  const hints =
    finding && currentHintLevel !== null
      ? getHintUpToLevel(finding, currentHintLevel, diagnosisContext)
      : [];

  const submitQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: generateSecureId('u', 16),
      role: 'user',
      text: trimmed,
    };

    let tutorMsg: ChatMessage;
    if (language === 'en') {
      const reply = askSocraticTutor(trimmed, {
        labTitle,
        labGoal,
        finding,
        activeSlice,
        numQubits,
        diagnosisContext,
      });
      tutorMsg = {
        id: generateSecureId('t', 16),
        role: 'tutor',
        text: reply.answer,
        followUp: reply.followUpQuestion,
        reviewLink: reply.reviewLink,
      };
    } else {
      const agentReply = runFreeQuantumAgent(trimmed, {
        pathname: '/lab',
        language,
      });
      const diagNote =
        finding && finding.severity === 'error' && finding.firstDivergingSlice !== null
          ? ` (Slice ${finding.firstDivergingSlice}, ${finding.affectedQubits.map((q) => `q[${q}]`).join(', ') || 'state'})`
          : '';
      tutorMsg = {
        id: generateSecureId('t', 16),
        role: 'tutor',
        text: `${agentReply.answer}${diagNote}`,
        followUp: agentReply.followUp,
      };
    }

    setMessages((prev) => [...prev, userMsg, tutorMsg]);
    setQuestion('');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitQuestion(question);
  };

  return (
    <div className="space-y-4">
      {/* Deterministic Diagnosis Banner */}
      {!finding ? (
        <div className="rounded-xl border border-white/10 bg-[#09090B] p-4 text-xs text-[#C6C5D5]">
          You are in custom scratchpad mode. Load any lab from the Library for reference trajectory
          comparison, or ask the AI Tutor below about your current quantum state.
        </div>
      ) : (
        <div
          className={
            finding.severity === 'ok'
              ? 'rounded-2xl border border-emerald-400/35 bg-emerald-500/5 p-4 space-y-3'
              : 'rounded-2xl border border-amber-400/35 bg-amber-500/5 p-4 space-y-3'
          }
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {finding.severity === 'ok' ? (
                  <CheckCircle2
                    className="h-4 w-4 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-4 w-4 text-amber-300 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <h3 className="text-base font-sans font-semibold text-white">{finding.title}</h3>
              </div>
              <p className="text-xs text-[#C6C5D5] leading-relaxed">{finding.summary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Pill tone={finding.severity === 'ok' ? 'success' : 'warning'}>
                {finding.bugClass.replace(/_/g, ' ')}
              </Pill>
              <Pill tone="neutral">Fidelity {(finding.finalFidelity * 100).toFixed(1)}%</Pill>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {finding.firstDivergingSlice !== null && (
              <Button
                variant="cyan"
                size="sm"
                onClick={() =>
                  onSelectSlice(
                    Math.min(Math.max(0, slicesCount - 1), finding.firstDivergingSlice ?? 0),
                  )
                }
              >
                {finding.firstDivergingSlice >= slicesCount
                  ? `Jump to Final Slice (${Math.max(0, slicesCount - 1)})`
                  : `Jump to Slice ${finding.firstDivergingSlice}`}
              </Button>
            )}
            {finding.affectedQubits.length > 0 && (
              <span className="font-mono text-[#C6C5D5]">
                Affected: {finding.affectedQubits.map((q) => `q[${q}]`).join(', ')}
              </span>
            )}
          </div>

          <ul className="space-y-1 text-xs text-[#A1A1AA] list-disc pl-5">
            {finding.details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Two-Column Interactive AI Tutor + 3-Level Hint Ladder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Interactive Socratic AI Tutor Chat */}
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#09090B] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
              <span className="text-sm font-medium text-white">AI Quantum Tutor</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Tutor voice language"
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as AgentLanguageCode)}
                className="rounded-full border border-white/10 bg-[#18181B] px-2 py-0.5 text-[11px] text-[#C6C5D5]"
              >
                {AGENT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel}
                  </option>
                ))}
              </select>
              <Pill tone="cyan" className="text-[10px]">
                Hints Only
              </Pill>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(language === 'en' ? QUICK_PROMPTS : ui.starters.map((s) => s.prompt)).map(
              (prompt, idx) => (
                <button
                  key={`${language}-${idx}`}
                  type="button"
                  onClick={() => submitQuestion(prompt)}
                  className="rounded-full border border-white/10 bg-[#18181B] px-2.5 py-1 text-[11px] text-[#C6C5D5] hover:border-[#00D2FF]/45 hover:text-white transition-colors"
                >
                  {language === 'en' ? prompt : ui.starters[idx]?.label ?? prompt}
                </button>
              ),
            )}
          </div>

          {voiceError && (
            <div
              role="status"
              className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200 flex items-center justify-between gap-2"
            >
              <span>{voiceError}</span>
              <button type="button" onClick={clearVoiceError} className="underline">
                Dismiss
              </button>
            </div>
          )}

          <div
            className="space-y-2.5 max-h-56 overflow-y-auto pr-1"
            aria-label="AI Tutor conversation"
          >
            {messages.map((msg) => {
              const isThisSpeaking = isSpeaking && speakingMessageId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={
                    msg.role === 'user'
                      ? 'ml-auto max-w-[85%] rounded-2xl border border-[#818CF8]/40 bg-[#818CF8]/15 px-3.5 py-2 text-xs text-white'
                      : 'mr-auto max-w-[92%] rounded-2xl border border-white/10 bg-[#1A1B22] px-3.5 py-2.5 text-xs text-[#C6C5D5] space-y-1.5'
                  }
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="leading-relaxed">{msg.text}</p>
                    {msg.role === 'tutor' && ttsSupported && (
                      <button
                        type="button"
                        onClick={() =>
                          isThisSpeaking
                            ? stopSpeaking()
                            : speak(`${msg.text}. ${msg.followUp ?? ''}`, msg.id)
                        }
                        aria-label={isThisSpeaking ? 'Stop speaking' : 'Listen to tutor'}
                        className="shrink-0 rounded-full border border-white/10 bg-[#09090B] p-1 text-[#00D2FF] hover:border-[#00D2FF]/50"
                      >
                        {isThisSpeaking ? (
                          <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                  {msg.followUp && (
                    <p className="text-[#00D2FF] leading-relaxed">
                      <strong>Next question: </strong>
                      {msg.followUp}
                    </p>
                  )}
                  {msg.reviewLink && (
                    <Link
                      to={msg.reviewLink.to}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#818CF8] hover:underline"
                    >
                      {msg.reviewLink.label}
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          <form onSubmit={handleFormSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isListening
                  ? ui.listeningLabel
                  : language === 'en'
                    ? 'Ask why the state diverged, what a gate does, or about Bloch purity...'
                    : ui.placeholder
              }
              aria-label="Ask the AI Quantum Tutor"
              className="flex-1 rounded-full border border-white/10 bg-[#18181B] px-3.5 py-2 text-xs text-white placeholder:text-[#A1A1AA]"
            />
            <Button
              type="button"
              variant={isListening ? 'cyan' : 'secondary'}
              size="sm"
              aria-label={isListening ? 'Stop tutor microphone' : 'Speak to tutor'}
              onClick={() => {
                if (isListening) {
                  stopListening();
                } else {
                  startListening((t, final) => {
                    setQuestion(t);
                    if (final && t) submitQuestion(t);
                  });
                }
              }}
            >
              {isListening ? (
                <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Mic className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
              )}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={!question.trim()}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {language === 'en' ? 'Ask' : ui.askButton}
            </Button>
          </form>
        </div>

        {/* 3-Level Progressive Hint Ladder */}
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#09090B] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#00D2FF]" aria-hidden="true" />
              <span className="text-sm font-medium text-white">3-Level Hint Ladder</span>
            </div>
            {finding && (
              <div className="flex items-center gap-2">
                {hintLevel > 0 && (
                  <button
                    type="button"
                    onClick={() => setHintLevel(0)}
                    className="text-xs text-[#A1A1AA] hover:text-white underline"
                  >
                    Hide
                  </button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={hintLevel >= 3}
                  onClick={() =>
                    setHintLevel((prev) => Math.min(3, prev + 1) as HintLevel)
                  }
                >
                  <Lightbulb className="h-3.5 w-3.5 text-[#00D2FF]" aria-hidden="true" />
                  {hintLevel === 0
                    ? 'Ask for a hint'
                    : hintLevel < 3
                      ? `Hint ${hintLevel}/3`
                      : 'All 3 Shown'}
                </Button>
              </div>
            )}
          </div>

          {!finding ? (
            <p className="text-xs text-[#A1A1AA]">
              Progressive hint ladders unlock automatically when you select one of the authored labs
              in the Library.
            </p>
          ) : hints.length === 0 ? (
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Need structured clues? Click <strong>Ask for a hint</strong> to reveal Level 1
              (Guiding Question), Level 2 (Slice &amp; Qubit Pointer), and Level 3 (Concept
              Review).
            </p>
          ) : (
            <div className="space-y-2">
              {hints.map((hint) => (
                <div
                  key={hint.level}
                  className="rounded-xl border border-white/10 bg-[#1A1B22] p-3 space-y-1.5"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00D2FF]">
                    Level {hint.level}: {hint.label}
                  </div>
                  <p className="text-xs text-[#C6C5D5] leading-relaxed">{hint.content}</p>
                  {hint.reviewLink && (
                    <Link
                      to={hint.reviewLink.to}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#818CF8] hover:text-[#6366F1]"
                    >
                      {hint.reviewLink.label}
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
