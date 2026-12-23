import AccountsTable from "@/components/AccountsTable";
import PageHeader from "@/components/PageHeader";

export default function AccountsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Records"
        title="Accounts"
        description="Every billed job in one place — search, update, print and export."
      />
      <AccountsTable />
    </div>
  );
}
