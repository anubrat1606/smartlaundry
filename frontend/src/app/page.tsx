'use client';

import { useRouter } from 'next/navigation';
import { GraduationCap, UserCog, ShieldCheck, ArrowRight } from 'lucide-react';

export default function LandingPage() {
  const router = useRouter();

  const portals = [
    {
      id: 'student',
      title: 'Student Portal',
      description: 'Book laundry, track status, and view history',
      icon: <GraduationCap className="w-12 h-12 text-red-600" />,
      path: '/login',
      color: 'hover:border-red-200 hover:bg-red-50',
      buttonColor: 'bg-red-600 hover:bg-red-700',
    },
    {
      id: 'staff',
      title: 'Staff Portal',
      description: 'Manage orders, update status, and collect payments',
      icon: <UserCog className="w-12 h-12 text-blue-600" />,
      path: '/staff/login',
      color: 'hover:border-blue-200 hover:bg-blue-50',
      buttonColor: 'bg-blue-600 hover:bg-blue-700',
    },
    {
      id: 'admin',
      title: 'Admin Portal',
      description: 'System settings, user management, and analytics',
      icon: <ShieldCheck className="w-12 h-12 text-purple-600" />,
      path: '/admin/login',
      color: 'hover:border-purple-200 hover:bg-purple-50',
      buttonColor: 'bg-purple-600 hover:bg-purple-700',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Smart Laundry System</h1>
          <p className="text-xl text-gray-600">Select your portal to continue</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {portals.map((portal) => (
            <div
              key={portal.id}
              onClick={() => router.push(portal.path)}
              className={`bg-white rounded-2xl shadow-sm border border-gray-100 p-8 cursor-pointer transition-all duration-300 transform hover:-translate-y-1 hover:shadow-md ${portal.color} group`}
            >
              <div className="flex flex-col items-center text-center h-full">
                <div className="bg-gray-50 p-4 rounded-full mb-6 group-hover:bg-white transition-colors">
                  {portal.icon}
                </div>

                <h2 className="text-2xl font-bold text-gray-900 mb-3">{portal.title}</h2>
                <p className="text-gray-600 mb-8 flex-grow">{portal.description}</p>

                <button
                  className={`w-full py-3 px-6 rounded-lg text-white font-medium flex items-center justify-center space-x-2 transition-all ${portal.buttonColor}`}
                >
                  <span>Enter Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 text-center text-gray-500 text-sm">
          © 2024 Smart Laundry Management System
        </div>
      </div>
    </div>
  );
}
