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
      "Welcome to **ConnectSafe Studio**. I am your calibrated flight connection assistant. I can estimate safe layover buffers using machine learning, recommend onward flights with plain-language reasons, verify DOT passenger rights, and remember your travel preferences. What trip are you planning?",
    timestamp: "12:00",
  },
];

export function ChatPanel() {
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
      const data = await sendChatMessage(text);
      const assistantMsg: ChatMessage = {
        id: getNextId("asst"),
        role: "assistant",
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        chatId: data.chat_id,
        toolCalls: data.tool_calls,
        disclaimer: data.disclaimer,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      const errMsg: ChatMessage = {
        id: getNextId("err"),
        role: "assistant",
        content: `⚠️ Error contacting agent: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (chatId: string, thumbs: -1 | 1) => {
    try {
      await sendFeedback({ chat_id: chatId, thumbs });
      setFeedbackSent((prev) => ({ ...prev, [chatId]: thumbs }));
    } catch (err) {
      console.error("Failed to send feedback:", err);
    }
  };

  const toggleToolExpand = (id: string) => {
    setExpandedTools((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col h-full glass-panel rounded-3xl overflow-hidden shadow-2xl border border-white/[0.08]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/[0.08] bg-slate-950/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-tight">Travel Intelligence Agent</h2>
            <p className="text-[11px] text-slate-400">Context Memory &bull; Grounded Quantiles</p>
          </div>
        </div>

        <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold">
          Strict Number Grounding
        </span>
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-4 py-2.5 bg-slate-950/80 border-b border-white/[0.06] flex gap-2 overflow-x-auto no-scrollbar">
        {QUICK_PROMPTS.map((item, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(item.prompt)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/[0.08] transition-all text-xs font-medium shrink-0 disabled:opacity-50 cursor-pointer shadow-sm active:scale-[0.98]"
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                msg.role === "user"
                  ? "bg-gradient-to-tr from-sky-500 to-indigo-600 text-white"
                  : "bg-slate-900 text-sky-400 border border-white/[0.1]"
              }`}
            >
              {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div
              className={`max-w-[85%] space-y-2 ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              {/* Tool Execution Drawer */}
              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="space-y-1.5 mb-1.5">
                  {msg.toolCalls.map((tc, i) => {
                    const toolKey = `${msg.id}-tool-${i}`;
                    const isExpanded = Boolean(expandedTools[toolKey]);
                    return (
                      <div
                        key={i}
                        className="rounded-xl border border-sky-500/25 bg-slate-950/80 overflow-hidden text-xs"
                      >
                        <button
                          onClick={() => toggleToolExpand(toolKey)}
                          className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-mono text-sky-300 hover:bg-sky-500/10 transition-colors"
                        >
                          <span className="flex items-center gap-1.5">
                            <Wrench className="w-3 h-3 text-sky-400" />
                            <strong>Tool:</strong> {tc.name}
                          </span>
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
                                <span className="text-slate-500 block">Execution Result:</span>
                                <pre className="text-emerald-300">
                                  {JSON.stringify(tc.result, null, 2)}
                                </pre>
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
                className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap shadow-md ${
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

              {/* Footer row with timestamp and RLHF feedback buttons */}
              <div className="flex items-center gap-2 px-1 text-[10px] text-slate-500">
                <span>{msg.timestamp}</span>

                {msg.role === "assistant" && msg.chatId && (
                  <div className="flex items-center gap-2 ml-2">
                    {feedbackSent[msg.chatId] ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Feedback recorded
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
                          title="Inaccurate or weak reason"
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
            <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center text-sky-400 border border-white/[0.1]">
              <Bot className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/80 border border-white/[0.08] shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              <span>Analyzing flight connection &amp; checking preferences...</span>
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
        className="p-3.5 bg-slate-950/90 border-t border-white/[0.08] flex gap-2"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about connection buffers, onward flights, or DOT passenger rights..."
          disabled={loading}
          className="flex-1 bg-slate-900/90 border border-white/[0.1] rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-all"
        />

        <button
          type="submit"
          disabled={loading || !inputValue.trim()}
          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md shadow-sky-500/25 ring-1 ring-white/20 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
