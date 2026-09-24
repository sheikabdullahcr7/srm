import AccountsTable from "@/components/AccountsTable";

export default function AccountsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Accounts</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">All your billed details in one place</p>
      </div>
      <AccountsTable />
    </div>
  );
}
