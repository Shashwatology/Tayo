import PlansView from "@/components/account/PlansView";
import { claudeConfigured } from "@/lib/ai/claude";
import { dailyLimit } from "@/lib/ai/quota";
export const metadata = { title: "Plans | Tayo" };
export default async function PlansPage({searchParams}: {searchParams: Promise<{checkout?:string | string[]}>}) {
  const {checkout} = await searchParams;
  return <PlansView checkoutResult={typeof checkout === "string" ? checkout : undefined}
    claudeOn={claudeConfigured() && dailyLimit(process.env) > 0}/>;
}
