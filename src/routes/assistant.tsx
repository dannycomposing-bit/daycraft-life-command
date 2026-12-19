import { createFileRoute } from "@tanstack/react-router";
import { AiAssistant } from "@/components/lifeos/AiAssistant";
import { PageHeader } from "@/components/lifeos/Panel";

export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant — Life OS" },
      {
        name: "description",
        content: "Connect your API key and chat with an AI coach using your schedule, habits, and projects.",
      },
      { property: "og:title", content: "AI Assistant — Life OS" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssistantPage,
});

function AssistantPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Assistant"
        description="API خود را وصل کنید — دستیار با داده‌های واقعی Life OS شما کار می‌کند."
      />
      <AiAssistant />
    </div>
  );
}