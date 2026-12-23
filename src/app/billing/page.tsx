import BillingForm from "@/components/BillingForm";
import PageHeader from "@/components/PageHeader";

export default function BillingPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Billing"
        title="Create new bill"
        description="Enter the service details, then save and print. Numbering is automatic unless you type your own bill number."
      />
      <BillingForm />
    </div>
  );
}
