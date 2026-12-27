"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Send,
  Bot,
  User,
  ThumbsUp,
  ThumbsDown,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Wrench,
} from "lucide-react";
import {
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui";
import { ChatMessage } from "@/types";
import { sendChatMessage, sendFeedback } from "@/lib/api";

const QUICK_QUESTIONS = [
  "What is the safe layover for ORD with checked bags?",
  "Recommend onward flights departing ORD after 16:00.",
  "What are my baggage rights on separate flight tickets?",
];

const messageSchema = z.object({
  message: z.string().min(1, "Please type a message"),
});

type MessageValues = z.infer<typeof messageSchema>;

let msgId = 0;
function nextId(): string {
  msgId += 1;
  return `msg-${msgId}`;
}

const INITIAL_CONVERSATION: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content:
      "Hello! I am your ConnectSafe travel assistant. You can ask me to calculate connection buffers, recommend onward flights with plain-language reasons, or look up official DOT passenger rights for separate tickets. How can I help you today?",
    timestamp: "Now",
  },
];

export function AssistantView() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CONVERSATION);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | undefined>(() => {
    if (typeof window === "undefined") return undefined;
    return window.sessionStorage.getItem("connectsafe_user_id") || undefined;
  });
  const [feedback, setFeedback] = useState<Record<string, number>>({});
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MessageValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(messageSchema) as any,
    defaultValues: { message: "" },
  });

  const handleSend = useCallback(
    async (values: MessageValues) => {
      const text = values.message.trim();
      if (!text || loading) return;

      const userMessage: ChatMessage = {
        id: nextId(),
        role: "user",
        content: text,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setMessages((prev) => [...prev, userMessage]);
      reset({ message: "" });
      setLoading(true);

      try {
        const res = await sendChatMessage(text, userId);
        if (res.user_id && res.user_id !== userId) {
          setUserId(res.user_id);
          if (typeof window !== "undefined") {
            window.sessionStorage.setItem("connectsafe_user_id", res.user_id);
          }
        }
        const assistantMessage: ChatMessage = {
          id: nextId(),
          role: "assistant",
          content: res.reply,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          chatId: res.chat_id,
          toolCalls: res.tool_calls,
          disclaimer: res.disclaimer,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch {
        const errMessage: ChatMessage = {
          id: nextId(),
          role: "assistant",
          content:
            "Sorry, I encountered an issue connecting to the engine. Please try again.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        setMessages((prev) => [...prev, errMessage]);
      } finally {
        setLoading(false);
      }
    },
    [loading, reset, userId]
  );

  const handleFeedback = async (chatId: string, thumbs: -1 | 1) => {
    try {
      await sendFeedback({ chat_id: chatId, thumbs });
      setFeedback((prev) => ({ ...prev, [chatId]: thumbs }));
    } catch {
      // ignore
    }
  };

  const toggleTool = (key: string) => {
    setExpandedTools((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 py-4">
      {/* Title */}
      <Card variant="compact" className="border-white/[0.12] animate-fade-in">
        <CardHeader>
          <CardTitle className="text-2xl sm:text-3xl">AI Flight Copilot</CardTitle>
          <CardDescription>
            Ask questions about layovers, onward flights, or airline policies
            with mechanically verified figures.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Suggested Quick Questions */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {QUICK_QUESTIONS.map((q, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleSend({ message: q } as MessageValues)}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs text-slate-300 transition-colors cursor-pointer border border-white/[0.06] disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread Container */}
      <Card variant="compact" className="border-white/[0.08] h-[560px] flex flex-col overflow-hidden shadow-xl">
        {/* Messages Scroll Area */}
        <div className="flex-1 p-6 space-y-5 overflow-y-auto">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 text-sm ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
            >
              {/* Avatar */}
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  msg.role === "user"
                    ? "bg-sky-500 text-slate-950"
                    : "bg-white/[0.06] text-sky-400 border border-white/[0.08]"
                }`}
              >
                {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className={`space-y-2 max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
                {/* Tool Drawer */}
                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="space-y-1">
                    {msg.toolCalls.map((tc, idx) => {
                      const key = `${msg.id}-${idx}`;
                      const isExpanded = !!expandedTools[key];
                      return (
                        <div
                          key={idx}
                          className="rounded-xl border border-sky-500/20 bg-sky-950/20 text-xs overflow-hidden"
                        >
                          <button
                            onClick={() => toggleTool(key)}
                            className="w-full px-3 py-1.5 flex items-center justify-between text-sky-300 font-mono text-[11px] hover:bg-sky-500/10 cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5">
                              <Wrench className="w-3 h-3" />
                              <span>Tool: {tc.name}()</span>
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="p-3 bg-slate-950/80 border-t border-sky-500/20 text-[11px] font-mono space-y-1 text-slate-300 overflow-x-auto">
                              <span className="text-slate-500 block">Arguments:</span>
                              <pre className="text-sky-300">{JSON.stringify(tc.args, null, 2)}</pre>
                              {tc.result && (
                                <>
                                  <span className="text-slate-500 block mt-2">Result:</span>
                                  <pre className="text-emerald-300">{JSON.stringify(tc.result, null, 2)}</pre>
                                </>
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
                  className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-sky-500 text-slate-950 rounded-tr-none font-medium"
                      : "bg-[#161d2d] text-slate-200 border border-white/[0.08] rounded-tl-none"
                  }`}
                >
                  {msg.content}
                </div>

                {/* Footer */}
                <div className="flex items-center gap-3 px-1 text-[11px] text-slate-500">
                  <span>{msg.timestamp}</span>

                  {msg.role === "assistant" && msg.chatId && (
                    <div className="flex items-center gap-2">
                      {feedback[msg.chatId] ? (
                        <span className="text-emerald-400 font-medium flex items-center gap-1 text-[10px]">
                          <CheckCircle2 className="w-3 h-3" /> Feedback saved
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={() => handleFeedback(msg.chatId!, 1)}
                            className="hover:text-emerald-400 p-1 rounded cursor-pointer"
                            title="Helpful"
                          >
                            <ThumbsUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.chatId!, -1)}
                            className="hover:text-rose-400 p-1 rounded cursor-pointer"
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
              <div className="w-8 h-8 rounded-xl bg-white/[0.06] flex items-center justify-center text-sky-400 border border-white/[0.08]">
                <Bot className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#161d2d] border border-white/[0.08]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                <span>Checking flight delay models...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          ref={formRef}
          onSubmit={handleSubmit(handleSend)}
          className="p-4 bg-[#0c1017] border-t border-white/[0.08] flex gap-2"
        >
          <Input
            {...register("message")}
            type="text"
            placeholder="Ask about layovers, connections, or passenger rights..."
            disabled={loading}
            className="flex-1 bg-[#161d2d] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
            aria-label="Message input"
          />
          {errors.message && (
            <span className="text-[10px] text-red-400 self-center">
              {errors.message.message}
            </span>
          )}
          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className="px-5 py-3"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <span>Send</span>
                <Send className="w-3.5 h-3.5" />
              </>
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}
