import {
  Package,
  KeyRound,
  CheckCircle,
  Clock,
  Plus,
  ArrowUpRight,
} from "lucide-react";

import Link from "next/link";

const stats = [
  {
    title: "Total Production",
    value: "0",
    description: "All production jobs",
    icon: Package,
  },
  {
    title: "Unused Codes",
    value: "0",
    description: "Awaiting activation",
    icon: KeyRound,
  },
  {
    title: "Activated",
    value: "0",
    description: "Customer accounts",
    icon: CheckCircle,
  },
  {
    title: "Processing",
    value: "0",
    description: "Jobs in progress",
    icon: Clock,
  },
];

export default function DashboardPage() {
  return (
    <div className="p-6 md:p-10">

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-gray-500">
            Workspace / Dashboard
          </p>

          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            Dashboard
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage your photo production operations.
          </p>
        </div>

        <Link
          href="/production/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-gray-700"
        >
          <Plus size={18} />
          New Production
        </Link>
      </div>

      {/* Statistics */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-gray-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">
                  {stat.title}
                </p>

                <div className="rounded-lg bg-gray-100 p-2">
                  <Icon size={19} className="text-gray-700" />
                </div>
              </div>

              <h2 className="mt-5 text-3xl font-bold text-gray-900">
                {stat.value}
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Production section */}
      <div className="mt-8 rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              Recent Production
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Your latest production jobs will appear here.
            </p>
          </div>

          <Link
            href="/jobs"
            className="flex items-center gap-1 text-sm font-medium text-gray-700 hover:text-black"
          >
            View all
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-gray-100 p-4">
            <Package size={28} className="text-gray-500" />
          </div>

          <h3 className="mt-4 font-medium text-gray-900">
            No production jobs yet
          </h3>

          <p className="mt-2 max-w-sm text-sm text-gray-500">
            Start by creating your first customer production job.
          </p>

          <Link
            href="/production/new"
            className="mt-5 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-700"
          >
            Create first job
          </Link>
        </div>
      </div>

    </div>
  );
}