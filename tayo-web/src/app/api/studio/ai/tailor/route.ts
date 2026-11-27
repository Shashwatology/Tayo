import { admit, tailorReply } from "@/lib/ai/claude";
import { readBrief } from "@/lib/ai/tasks";

export const maxDuration = 60;

export async function POST(request: Request) {
  const brief = await admit(request, readBrief);
  if (brief instanceof Response) return brief;
  return tailorReply(brief, request.signal);
}
