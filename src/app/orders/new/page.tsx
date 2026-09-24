import OrderForm from "@/components/OrderForm";

export default function NewOrderPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Add New Order</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Create a new order for a spare item</p>
      </div>
      <OrderForm />
    </div>
  );
}