import OrdersTable from "@/components/OrdersTable";
import PageHeader from "@/components/PageHeader";

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Orders"
        description="Track spare item orders and their delivery status."
      />
      <OrdersTable />
    </div>
  );
}
