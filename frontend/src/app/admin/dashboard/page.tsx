'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Users, DollarSign, LogOut, Settings, Download, Plus, Trash2, CreditCard, Check } from 'lucide-react';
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
  dailyRevenue: { date: string; total: number; online: number; cash: number }[];
  totalRevenue: number;
  onlineRevenue: number;
  cashRevenue: number;
  serviceBreakdown: { name: string; value: number }[];
};

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'overview' | 'staff' | 'pricing' | 'payment'>('overview');
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [merchantSettings, setMerchantSettings] = useState({ upiId: '', name: '' });
  const [savingUpi, setSavingUpi] = useState(false);

  useEffect(() => {
    // Check authentication
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('Please login first');
      router.push('/admin/login');
      return;
    }
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');

      if (activeTab === 'overview') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/analytics`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
          toast.error('Session expired. Please login again.');
          localStorage.clear();
          router.push('/admin/login');
          return;
        }
        if (response.ok) setAnalytics(await response.json());
      } else if (activeTab === 'staff') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/staff`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
          toast.error('Session expired. Please login again.');
          localStorage.clear();
          router.push('/admin/login');
          return;
        }
        if (response.ok) setStaff(await response.json());
      } else if (activeTab === 'pricing') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/pricing`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.status === 401 || response.status === 403) {
          toast.error('Session expired. Please login again.');
          localStorage.clear();
          router.push('/admin/login');
          return;
        }
        if (response.ok) setPricing(await response.json());
      } else if (activeTab === 'payment') {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/settings/merchant-upi`);
        if (response.ok) {
          const data = await response.json();
          setMerchantSettings({ upiId: data.merchantUpiId, name: data.merchantName });
        }
      }
    } catch (error) {
      toast.error('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const saveMerchantUpi = async () => {
    const upiRegex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
    if (!upiRegex.test(merchantSettings.upiId)) {
      toast.error('Invalid UPI ID format. Expected: name@provider');
      return;
    }

    setSavingUpi(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Please login first');
        router.push('/admin/login');
        return;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/settings/merchant-upi`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          merchantUpiId: merchantSettings.upiId,
          merchantName: merchantSettings.name,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        toast.error('Session expired. Please login again.');
        localStorage.clear();
        router.push('/admin/login');
        return;
      }

      if (response.ok) {
        toast.success('Payment settings updated successfully!');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to update settings');
      }
    } catch (error) {
      toast.error('Network error. Please try again.');
    } finally {
      setSavingUpi(false);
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
          <button
            onClick={() => { setActiveTab('payment'); setLoading(true); }}
            className={`px-6 py-2 rounded-lg flex items-center space-x-2 ${activeTab === 'payment' ? 'bg-green-600 text-white' : 'bg-white text-gray-700'}`}
          >
            <CreditCard className="h-4 w-4" />
            <span>Payment Settings</span>
          </button>
        </div>

        {activeTab === 'overview' && analytics && (
          <div>
            {/* Revenue Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white p-6 rounded-xl shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Revenue</p>
                    <p className="text-2xl font-bold text-gray-900">₹{analytics.totalRevenue}</p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-full">
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow border-l-4 border-blue-500">
                <div>
                  <p className="text-sm text-gray-600">Online Payments</p>
                  <p className="text-2xl font-bold text-blue-600">₹{analytics.onlineRevenue || 0}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {analytics.totalRevenue > 0 ? Math.round((analytics.onlineRevenue / analytics.totalRevenue) * 100) : 0}% of total
                  </p>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow border-l-4 border-orange-500">
                <div>
                  <p className="text-sm text-gray-600">Cash Payments</p>
                  <p className="text-2xl font-bold text-orange-600">₹{analytics.cashRevenue || 0}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {analytics.totalRevenue > 0 ? Math.round((analytics.cashRevenue / analytics.totalRevenue) * 100) : 0}% of total
                  </p>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Orders</p>
                    <p className="text-2xl font-bold">{analytics.dailyOrders.reduce((sum, d) => sum + d.count, 0)}</p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-full">
                    <Users className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Daily Revenue Table */}
            <div className="bg-white p-6 rounded-xl shadow mb-8">
              <h3 className="text-lg font-semibold mb-4">📊 Daily Revenue Breakdown (Last 7 Days)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Date</th>
                      <th className="px-4 py-3 text-right font-semibold text-gray-700">Orders</th>
                      <th className="px-4 py-3 text-right font-semibold text-blue-600">Online (₹)</th>
                      <th className="px-4 py-3 text-right font-semibold text-orange-600">Cash (₹)</th>
                      <th className="px-4 py-3 text-right font-semibold text-green-600">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.dailyRevenue?.map((day, index) => {
                      const orderCount = analytics.dailyOrders.find(o => o.date === day.date)?.count || 0;
                      const isToday = day.date === new Date().toISOString().split('T')[0];
                      return (
                        <tr key={index} className={`border-b ${isToday ? 'bg-blue-50' : ''}`}>
                          <td className="px-4 py-3">
                            <span className="font-medium">{new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                            {isToday && <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">Today</span>}
                          </td>
                          <td className="px-4 py-3 text-right">{orderCount}</td>
                          <td className="px-4 py-3 text-right text-blue-600 font-medium">₹{day.online}</td>
                          <td className="px-4 py-3 text-right text-orange-600 font-medium">₹{day.cash}</td>
                          <td className="px-4 py-3 text-right text-green-600 font-bold">₹{day.total}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-100 font-bold">
                      <td className="px-4 py-3">Total</td>
                      <td className="px-4 py-3 text-right">{analytics.dailyOrders.reduce((sum, d) => sum + d.count, 0)}</td>
                      <td className="px-4 py-3 text-right text-blue-600">₹{analytics.onlineRevenue || 0}</td>
                      <td className="px-4 py-3 text-right text-orange-600">₹{analytics.cashRevenue || 0}</td>
                      <td className="px-4 py-3 text-right text-green-600">₹{analytics.totalRevenue}</td>
                    </tr>
                  </tfoot>
                </table>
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

        {activeTab === 'payment' && (
          <div className="bg-white rounded-xl shadow p-6">
            <div className="flex items-center space-x-3 mb-6">
              <CreditCard className="h-6 w-6 text-green-600" />
              <h2 className="text-xl font-semibold">Payment Settings</h2>
            </div>

            <div className="max-w-md space-y-6">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-sm text-green-800 font-medium">Merchant UPI Configuration</p>
                <p className="text-xs text-green-600 mt-1">This UPI ID will receive all student payments</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Merchant UPI ID *</label>
                <input
                  type="text"
                  value={merchantSettings.upiId}
                  onChange={(e) => setMerchantSettings({ ...merchantSettings, upiId: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-lg"
                  placeholder="e.g., yourname@upi"
                />
                <p className="text-xs text-gray-500 mt-1">Format: name@provider (e.g., smartlaundry@paytm)</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Merchant Name</label>
                <input
                  type="text"
                  value={merchantSettings.name}
                  onChange={(e) => setMerchantSettings({ ...merchantSettings, name: e.target.value })}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg"
                  placeholder="e.g., Smart Laundry"
                />
                <p className="text-xs text-gray-500 mt-1">Name displayed to students during payment</p>
              </div>

              <button
                onClick={saveMerchantUpi}
                disabled={savingUpi || !merchantSettings.upiId}
                className="w-full bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700 disabled:bg-gray-400 flex items-center justify-center space-x-2 font-medium"
              >
                {savingUpi ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Check className="h-5 w-5" />
                    <span>Save Payment Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
