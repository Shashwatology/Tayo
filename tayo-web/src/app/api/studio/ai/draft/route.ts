import { admit, streamReply } from "@/lib/ai/claude";
import { readDraftBrief } from "@/lib/ai/tasks";

export const maxDuration = 60;

export async function POST(request: Request) {
  const brief = await admit(request, readDraftBrief);
  if (brief instanceof Response) return brief;
  return streamReply(brief.kind, brief, request.signal);
}
