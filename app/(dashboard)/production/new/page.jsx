import PhotoUploader from "@/components/production/PhotoUploader";

export default function NewProductionPage() {
  return (
    <div className="p-6 md:p-10">

      {/* Header */}
      <div>
        <p className="text-sm text-gray-500">
          Workspace / Production / New
        </p>

        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          New Production Job
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Prepare customer photos for keychain production.
        </p>
      </div>

      {/* Customer information */}
      <div className="mt-8 rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="font-semibold text-gray-900">
          Customer Information
        </h2>

        <div className="mt-5 grid gap-5 md:grid-cols-2 text-black">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Customer Name
            </label>

            <input
              type="text"
              placeholder="Enter customer name"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Phone Number (Optional)
            </label>

            <input
              type="tel"
              placeholder="Enter phone number"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900 focus:ring-1 focus:ring-gray-900"
            />
          </div>
        </div>
      </div>

      {/* Photo uploader */}
      <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6">
        <PhotoUploader />
      </div>

    </div>
  );
}