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
    label: "Baggage Rules",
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
    id: "initial-0",
    role: "assistant",
    content:
      "Hello! I am **ConnectSafe**, your calibrated flight connection assistant for separate tickets. I can predict safe layover buffers using machine learning, recommend onward flights with plain-language reasons, verify DOT passenger rights with verbatim citations, and remember your travel preferences. What trip are you planning?",
    timestamp: "12:00",
  },
];

export function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, number>>({});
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
        content: data.response,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        chatId: data.chat_id,
        toolCalls: data.tool_calls,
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

  const handleFeedback = async (chatId: string, thumb: number) => {
    try {
      await sendFeedback({ chat_id: chatId, thumb });
      setFeedbackSent((prev) => ({ ...prev, [chatId]: thumb }));
    } catch (err) {
      console.error("Failed to send feedback:", err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Travel Assistant Agent</h2>
            <p className="text-[11px] text-slate-400">Context Memory &bull; Zero Hallucinated Numbers</p>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          Mechanical Grounding ON
        </span>
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-4 py-2.5 bg-slate-950/40 border-b border-slate-800/80 flex gap-2 overflow-x-auto text-xs no-scrollbar">
        {QUICK_PROMPTS.map((item, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(item.prompt)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700/80 text-slate-300 hover:text-white border border-slate-700/60 transition-all text-xs font-medium shrink-0 disabled:opacity-50"
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
          >
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                msg.role === "user"
                  ? "bg-sky-600 text-white"
                  : "bg-slate-800 text-sky-400 border border-slate-700"
              }`}
            >
              {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            <div className={`max-w-[85%] space-y-1.5 ${msg.role === "user" ? "items-end" : "items-start"}`}>
              {/* Tool call indicator */}
              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-1">
                  {msg.toolCalls.map((tc, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950/60 text-sky-300 border border-sky-800/50"
                    >
                      <Wrench className="w-3 h-3 text-sky-400" />
                      <span>{tc.name}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-gradient-to-r from-sky-600 to-blue-600 text-white rounded-tr-none shadow-md"
                    : "bg-slate-800/90 text-slate-200 border border-slate-700/70 rounded-tl-none shadow-sm"
                }`}
              >
                {msg.content}
              </div>

              {/* Message Footer with timestamp & feedback */}
              <div className="flex items-center gap-2 px-1 text-[10px] text-slate-500">
                <span>{msg.timestamp}</span>

                {msg.role === "assistant" && msg.chatId && (
                  <div className="flex items-center gap-1.5 ml-2">
                    {feedbackSent[msg.chatId] ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        Feedback recorded
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => handleFeedback(msg.chatId!, 1)}
                          className="hover:text-emerald-400 transition-colors p-0.5"
                          title="Helpful"
                        >
                          <ThumbsUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg.chatId!, -1)}
                          className="hover:text-rose-400 transition-colors p-0.5"
                          title="Not helpful"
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
            <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-sky-400 border border-slate-700">
              <Bot className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              <span>Analyzing flight buffer &amp; running tools...</span>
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
        className="p-3.5 bg-slate-900 border-t border-slate-800 flex gap-2"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Ask about layover buffers, flight recommendations, DOT rights..."
          disabled={loading}
          className="flex-1 bg-slate-950/70 border border-slate-700/80 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition-all"
        />
        <button
          type="submit"
          disabled={loading || !inputValue.trim()}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-medium text-xs sm:text-sm flex items-center gap-1.5 transition-all shadow-md shadow-sky-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
