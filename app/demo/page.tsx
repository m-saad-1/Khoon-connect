import { PageTitle } from "@/components/page-title";
import { DemoControls } from "@/components/demo-controls";

export default function DemoPage() {
  return (
    <>
      <PageTitle eyebrow="Judge controls" title="Demo settings" description="Control simulated donor responses, reduce wait times, and reset seeded data." />
      <DemoControls />
    </>
  );
}
