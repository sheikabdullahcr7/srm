import OrdersTable from "@/components/OrdersTable";

export default function OrdersPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Orders</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Track spare item orders and their delivery status</p>
      </div>
      <OrdersTable />
    </div>
  );
}