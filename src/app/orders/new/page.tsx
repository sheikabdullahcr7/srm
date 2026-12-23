import OrderForm from "@/components/OrderForm";
import PageHeader from "@/components/PageHeader";

export default function NewOrderPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Add new order"
        description="Create a new order for a spare item."
      />
      <OrderForm />
    </div>
  );
}
