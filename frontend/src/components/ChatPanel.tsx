"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Send,
  Bot,
  User,
  ThumbsUp,
  ThumbsDown,
  Wrench,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  X,
  Sparkles,
} from "lucide-react";
import { ChatMessage } from "@/types";
import { sendChatMessage, sendFeedback } from "@/lib/api";

const QUICK_PROMPTS = [
  {
    icon: "🕒",
    label: "ORD 14:00 Buffer",
    prompt: "I land at ORD at 14:00 on Wednesday, how much layover do I need with checked bags?",
  },
  {
    icon: "🛫",
    label: "Recommend Flights",
    prompt: "Recommend onward flights from ORD departing after 16:30 on Wednesday with high reliability.",
  },
  {
    icon: "🧳",
    label: "Baggage Rights",
    prompt: "What happens to my checked baggage on separate ticket flights if the first flight is late?",
  },
  {
    icon: "⭐",
    label: "Save Preference",
    prompt: "I never fly Spirit Airlines. Remember my preference.",
  },
];

let messageCounter = 0;
function getNextId(prefix: string): string {
  messageCounter += 1;
  return `${prefix}-${messageCounter}`;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "init-0",
    role: "assistant",
    content:
      "Welcome to **ConnectSafe Copilot**. I am your calibrated flight transfer assistant. I estimate safe layover buffers using conformal machine learning, recommend onward flights with plain-language reasons, verify DOT passenger rights, and remember your travel preferences. How can I assist your trip?",
    timestamp: "Now",
  },
];

interface ChatPanelProps {
  isOpen?: boolean;
  onClose?: () => void;
  mode?: "embedded" | "drawer";
}

export function ChatPanel({
  isOpen = true,
  onClose,
  mode = "embedded",
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, number>>({});
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: getNextId("user"),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setLoading(true);

    try {
      const response = await sendChatMessage(text);
      const assistantMsg: ChatMessage = {
        id: getNextId("assistant"),
        role: "assistant",
        content: response.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        chatId: response.chat_id,
        toolCalls: response.tool_calls,
        disclaimer: response.disclaimer,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const errorMsg: ChatMessage = {
        id: getNextId("error"),
        role: "assistant",
        content:
          "I encountered an error connecting to the agent engine. Please ensure the backend is running.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (chatId: string, thumbs: -1 | 1) => {
    try {
      await sendFeedback({ chat_id: chatId, thumbs });
      setFeedbackSent((prev) => ({ ...prev, [chatId]: thumbs }));
    } catch {
      // feedback error fallback
    }
  };

  const toggleTool = (key: string) => {
    setExpandedTools((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (mode === "drawer" && !isOpen) return null;

  const panelContent = (
    <div className="flex flex-col h-full bg-slate-950/95 border border-white/[0.1] rounded-3xl overflow-hidden shadow-2xl backdrop-blur-xl">
      {/* Header */}
      <div className="p-4 bg-slate-900/90 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-sky-500/25 ring-1 ring-white/20">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-tight">AI Flight Copilot</h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Grounded
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Strict mechanical number verification</p>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition-all cursor-pointer"
            title="Close Copilot"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Quick Prompts Chips */}
      <div className="p-3 bg-slate-950/60 border-b border-white/[0.06] overflow-x-auto no-scrollbar flex items-center gap-2">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-sky-400" />
          Prompts:
        </span>
        {QUICK_PROMPTS.map((qp, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(qp.prompt)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-900/80 hover:bg-sky-500/15 hover:border-sky-500/35 border border-white/[0.08] text-slate-300 hover:text-sky-300 transition-all shrink-0 cursor-pointer disabled:opacity-50"
          >
            <span>{qp.icon}</span>
            <span>{qp.label}</span>
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 p-4 space-y-4 overflow-y-auto custom-scrollbar">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 text-sm ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
          >
            {/* Avatar */}
            <div
              className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                msg.role === "user"
                  ? "bg-sky-500 text-slate-950"
                  : "bg-slate-900 text-sky-400 border border-white/[0.1]"
              }`}
            >
              {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div className={`space-y-2 max-w-[85%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
              {/* Tool Execution Drawer */}
              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="space-y-1.5">
                  {msg.toolCalls.map((tc, idx) => {
                    const toolKey = `${msg.id}-tc-${idx}`;
                    const isExpanded = !!expandedTools[toolKey];
                    return (
                      <div
                        key={idx}
                        className="rounded-xl border border-sky-500/30 bg-sky-950/20 overflow-hidden text-xs"
                      >
                        <button
                          onClick={() => toggleTool(toolKey)}
                          className="w-full px-3 py-2 flex items-center justify-between text-sky-300 font-mono font-medium hover:bg-sky-500/10 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <Wrench className="w-3.5 h-3.5 text-sky-400" />
                            <span>Executed Tool: <strong>{tc.name}()</strong></span>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>

                        {isExpanded && (
                          <div className="p-2.5 border-t border-sky-500/20 bg-slate-900/90 text-[11px] font-mono space-y-1.5 overflow-x-auto text-slate-300">
                            <div>
                              <span className="text-slate-500 block">Arguments:</span>
                              <pre className="text-sky-200">{JSON.stringify(tc.args, null, 2)}</pre>
                            </div>
                            {tc.result && (
                              <div>
                                <span className="text-slate-500 block">Result:</span>
                                <pre className="text-emerald-300">{JSON.stringify(tc.result, null, 2)}</pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap shadow-md ${
                  msg.role === "user"
                    ? "bg-gradient-to-r from-sky-600 to-indigo-600 text-white rounded-tr-none"
                    : "bg-slate-900/90 text-slate-200 border border-white/[0.08] rounded-tl-none"
                }`}
              >
                {msg.content}
              </div>

              {/* Disclaimer */}
              {msg.disclaimer && (
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 px-1 italic">
                  <Info className="w-3 h-3 text-slate-500 shrink-0" />
                  <span>{msg.disclaimer}</span>
                </div>
              )}

              {/* Timestamp and feedback */}
              <div className="flex items-center gap-2 px-1 text-[10px] text-slate-500">
                <span>{msg.timestamp}</span>
                {msg.role === "assistant" && msg.chatId && (
                  <div className="flex items-center gap-2 ml-2">
                    {feedbackSent[msg.chatId] ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3 h-3" /> Feedback recorded
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => handleFeedback(msg.chatId!, 1)}
                          className="hover:text-emerald-400 transition-colors p-1 rounded-md hover:bg-slate-800"
                          title="Accurate and helpful"
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg.chatId!, -1)}
                          className="hover:text-rose-400 transition-colors p-1 rounded-md hover:bg-slate-800"
                          title="Inaccurate"
                        >
                          <ThumbsDown className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3 items-center text-slate-400 text-xs py-2">
            <div className="w-7 h-7 rounded-xl bg-slate-900 flex items-center justify-center text-sky-400 border border-white/[0.1]">
              <Bot className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/80 border border-white/[0.08] shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              <span>Analyzing flight data &amp; grounding numbers...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="p-3 bg-slate-950/90 border-t border-white/[0.08] flex gap-2"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about layovers, onward flights, or DOT passenger rights..."
          disabled={loading}
          className="flex-1 bg-slate-900/90 border border-white/[0.1] rounded-2xl px-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-all"
        />

        <button
          type="submit"
          disabled={loading || !inputValue.trim()}
          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-sky-500/25 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );

  if (mode === "drawer") {
    return (
      <div className="fixed inset-0 z-50 flex justify-end">
        {/* Backdrop overlay */}
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        />
        {/* Slide-over panel */}
        <div className="relative w-full max-w-lg h-full p-3 sm:p-5 z-10 animate-in slide-in-from-right duration-200">
          {panelContent}
        </div>
      </div>
    );
  }

  return panelContent;
}
