import StatusBoard from "@/components/StatusBoard";

export default function StatusPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Status</h1>
        <p className="text-gray-500 mt-1 text-sm sm:text-base">Track and update the status of all your bills</p>
      </div>
      <StatusBoard />
    </div>
  );
}
