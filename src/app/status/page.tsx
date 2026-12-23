import StatusBoard from "@/components/StatusBoard";
import PageHeader from "@/components/PageHeader";

export default function StatusPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workflow"
        title="Status board"
        description="Move jobs through the workshop and keep payments in sync."
      />
      <StatusBoard />
    </div>
  );
}
