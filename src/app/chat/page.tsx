import type { Metadata } from "next";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { requirePageSession } from "@/core/http/pageAuth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Chat AI — EngPath" };

export default async function ChatPage() {
  await requirePageSession("/chat");
  return <ChatRoom />;
}
