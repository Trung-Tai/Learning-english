import { after, type NextRequest } from "next/server";
import { chatService } from "@/core/container";
import { handleApiError, ok } from "@/core/http/apiResponse";
import { requireAuth } from "@/core/http/authGuard";
import { chatMessageSchema } from "@/core/validators/schemas";

export async function POST(req: NextRequest) {
  try {
    const claims = await requireAuth(req);
    const input = chatMessageSchema.parse(await req.json());
    const result = await chatService.sendMessage(claims.sub, input);

    // Tóm tắt sau khi đã trả lời để người học không phải chờ; nếu lỗi thì lần gửi sau sẽ thử lại.
    after(() =>
      chatService
        .compactIfNeeded(claims.sub, result.conversation.id)
        .catch((error) => console.error("[Chat AI] Chưa tóm tắt được đoạn chat:", error))
    );
    return ok(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
