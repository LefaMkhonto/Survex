export default async function DashboardPage() {
  // Middleware ensures user is authenticated and has a business
  return (
    <>
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
      {/* Placeholder sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gray-50 border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Listings</h3>
          <p className="text-gray-600">
            View and manage your business listings here.
          </p>
        </div>

        <div className="bg-gray-50 border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Orders</h3>
          <p className="text-gray-600">View and manage your customer orders.</p>
        </div>

        <div className="bg-gray-50 border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Settings</h3>
          <p className="text-gray-600">
            Update your business information and settings.
          </p>
        </div>

        <div className="bg-gray-50 border rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Analytics</h3>
          <p className="text-gray-600">
            View your business analytics and performance.
          </p>
        </div>
      </div>
    </>
  );
}
