import PlansView from "@/components/account/PlansView";
export const metadata = { title: "Plans | Tayo" };
export default async function PlansPage({searchParams}: {searchParams: Promise<{checkout?:string | string[]}>}) {
  const {checkout} = await searchParams;
  return <PlansView checkoutResult={typeof checkout === "string" ? checkout : undefined}/>;
}
