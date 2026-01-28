'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Users, DollarSign, LogOut, Settings, Download, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

type Staff = {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
};

type Pricing = {
  id: string;
  wash: number;
  iron: number;
  washIron: number;
  dryCleanSmall: number;
  dryCleanLarge: number;
  priorityExtra: number;
};

type Analytics = {
  dailyOrders: { date: string; count: number }[];
  totalRevenue: number;
  serviceBreakdown: { name: string; value: number }[];
};

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'overview' | 'staff' | 'pricing'>('overview');
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      
      if (activeTab === 'overview') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/analytics`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) setAnalytics(await response.json());
      } else if (activeTab === 'staff') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/staff`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) setStaff(await response.json());
      } else if (activeTab === 'pricing') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/pricing`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) setPricing(await response.json());
      }
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    router.push('/admin/login');
  };

  const exportReport = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `laundry-report-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        toast.success('Report exported successfully');
      }
    } catch (error) {
      toast.error('Failed to export report');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900">Admin Dashboard</h1>
            <div className="flex items-center space-x-4">
              <button
                onClick={exportReport}
                className="text-gray-700 hover:text-blue-600 flex items-center space-x-2"
              >
                <Download className="h-5 w-5" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={handleLogout}
                className="text-gray-700 hover:text-red-600 flex items-center space-x-2"
              >
                <LogOut className="h-5 w-5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex space-x-4 mb-8">
          <button
            onClick={() => { setActiveTab('overview'); setLoading(true); }}
            className={`px-6 py-2 rounded-lg ${activeTab === 'overview' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            Overview
          </button>
          <button
            onClick={() => { setActiveTab('staff'); setLoading(true); }}
            className={`px-6 py-2 rounded-lg ${activeTab === 'staff' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            Staff Management
          </button>
          <button
            onClick={() => { setActiveTab('pricing'); setLoading(true); }}
            className={`px-6 py-2 rounded-lg ${activeTab === 'pricing' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            Pricing Settings
          </button>
        </div>

        {activeTab === 'overview' && analytics && (
          <div>
            <div className="grid grid-cols-3 gap-6 mb-8">
              <div className="bg-white p-6 rounded-xl shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Revenue</p>
                    <p className="text-2xl font-bold">₹{analytics.totalRevenue}</p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-full">
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Orders</p>
                    <p className="text-2xl font-bold">{analytics.dailyOrders.reduce((sum, d) => sum + d.count, 0)}</p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-full">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Today's Orders</p>
                    <p className="text-2xl font-bold">{analytics.dailyOrders[analytics.dailyOrders.length - 1]?.count || 0}</p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-full">
                    <Settings className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow">
                <h3 className="text-lg font-semibold mb-4">Daily Orders (Last 7 Days)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.dailyOrders}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white p-6 rounded-xl shadow">
                <h3 className="text-lg font-semibold mb-4">Service Breakdown</h3>
                <div className="space-y-3">
                  {analytics.serviceBreakdown.map((service, index) => (
                    <div key={index} className="flex justify-between items-center">
                      <span className="text-gray-700">{service.name}</span>
                      <span className="font-semibold">{service.value} orders</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'staff' && (
          <div className="bg-white rounded-xl shadow p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold">Staff Members</h2>
              <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2">
                <Plus className="h-5 w-5" />
                <span>Add Staff</span>
              </button>
            </div>
            {staff.length === 0 ? (
              <p className="text-gray-600 text-center py-8">No staff members found</p>
            ) : (
              <div className="space-y-4">
                {staff.map((member) => (
                  <div key={member.id} className="border border-gray-200 rounded-lg p-4 flex justify-between items-center">
                    <div>
                      <h3 className="font-semibold">{member.name}</h3>
                      <p className="text-sm text-gray-600">{member.email}</p>
                      <p className="text-sm text-gray-600">{member.phone}</p>
                    </div>
                    <button className="text-red-600 hover:text-red-700">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'pricing' && pricing && (
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold mb-6">Pricing Configuration</h2>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Wash Only (₹/item)</label>
                <input
                  type="number"
                  value={pricing.wash}
                  onChange={(e) => setPricing({ ...pricing, wash: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Iron Only (₹/item)</label>
                <input
                  type="number"
                  value={pricing.iron}
                  onChange={(e) => setPricing({ ...pricing, iron: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Wash + Iron (₹/item)</label>
                <input
                  type="number"
                  value={pricing.washIron}
                  onChange={(e) => setPricing({ ...pricing, washIron: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Dry Clean Small (₹/item)</label>
                <input
                  type="number"
                  value={pricing.dryCleanSmall}
                  onChange={(e) => setPricing({ ...pricing, dryCleanSmall: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Dry Clean Large (₹/item)</label>
                <input
                  type="number"
                  value={pricing.dryCleanLarge}
                  onChange={(e) => setPricing({ ...pricing, dryCleanLarge: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Priority Extra (₹)</label>
                <input
                  type="number"
                  value={pricing.priorityExtra}
                  onChange={(e) => setPricing({ ...pricing, priorityExtra: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
            <button className="mt-6 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
              Save Pricing
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
