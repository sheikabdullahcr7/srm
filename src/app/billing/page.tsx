import BillingForm from "@/components/BillingForm";

export default function BillingPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Create New Bill</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Fill in the details to create a new billing record</p>
      </div>
      <BillingForm />
    </div>
  );
}
