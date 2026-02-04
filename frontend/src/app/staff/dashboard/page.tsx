'use client';

// This page uses localStorage and must be client-side rendered
export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, RefreshCw, Receipt, Search, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { subscribeToAllOrders } from '@/lib/firebase';

type OrderItem = {
  id: string;
  serviceType: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

type Order = {
  id: string;
  orderId: string;
  status: 'PENDING_ACCEPTANCE' | 'RECEIVED' | 'WASHING' | 'IRONING' | 'READY' | 'COLLECTED';
  paymentStatus: 'PENDING' | 'PAYMENT_INITIATED' | 'PAYMENT_CONFIRMED' | 'CASH_PAID' | 'ONLINE_PAID' | 'COMPLETED';
  paymentMethod?: 'CASH' | 'ONLINE';
  totalCost: number;
  qrCodeData?: string;
  isPriority: boolean;
  createdAt: string;
  items: OrderItem[];
  user: {
    phone: string;
    name?: string;
    sapId?: string;
    rollNo?: string;
    bedNumber?: string;
  };
};

export default function StaffDashboard() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<'all' | 'priority' | 'pending_payment' | 'pending'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [merchantUpi, setMerchantUpi] = useState<{ upiId: string; name: string } | null>(null);

  useEffect(() => {
    // Check authentication first
    const token = localStorage.getItem('staffToken');
    if (!token) {
      router.push('/staff/login');
      return;
    }

    fetchOrders(false);
    fetchMerchantUpi();
  }, []);

  const fetchMerchantUpi = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/settings/merchant-upi`);
      if (response.ok) {
        const data = await response.json();
        setMerchantUpi({ upiId: data.merchantUpiId, name: data.merchantName });
      }
    } catch (error) {
      console.error('Failed to fetch merchant UPI:', error);
    }
  };

  // Helper to determine if order needs ironing based on service types
  const orderNeedsIroning = (order: Order) => {
    return order.items.some(item =>
      item.serviceType === 'IRON' || item.serviceType === 'WASH_IRON'
    );
  };

  // Helper to determine if order needs washing based on service types
  const orderNeedsWashing = (order: Order) => {
    return order.items.some(item =>
      item.serviceType === 'WASH' || item.serviceType === 'WASH_IRON'
    );
  };

  // Date helper functions
  const getTodayString = () => new Date().toISOString().split('T')[0];

  const formatDateDisplay = (dateString: string) => {
    const date = new Date(dateString);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return {
      dayName: days[date.getDay()],
      date: date.getDate(),
      month: months[date.getMonth()],
      year: date.getFullYear(),
      isToday: dateString === getTodayString(),
    };
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    const currentDate = selectedDate || getTodayString();
    const date = new Date(currentDate);
    date.setDate(date.getDate() + (direction === 'next' ? 1 : -1));
    setSelectedDate(date.toISOString().split('T')[0]);
  };

  const goToToday = () => {
    setSelectedDate(getTodayString());
  };

  // Get today's orders count for the badge
  const todaysOrders = orders.filter(order => {
    const orderDate = new Date(order.createdAt).toISOString().split('T')[0];
    return orderDate === getTodayString();
  });

  // Subscribe to Firebase real-time updates
  useEffect(() => {
    let lastOrderCount = 0;
    let lastFingerprint = '';

    try {
      const unsubscribe = subscribeToAllOrders((firebaseOrders) => {
        console.log('Staff: Firebase update received with', firebaseOrders.length, 'orders');

        // Build fingerprint of current state
        const currentFingerprint = firebaseOrders
          .map(o => `${o.id}:${o.status}:${o.paymentStatus}`)
          .sort()
          .join(',');

        // Check if anything changed (new orders or status updates)
        if (firebaseOrders.length !== lastOrderCount || currentFingerprint !== lastFingerprint) {
          console.log('Staff: Firebase change detected, refreshing orders...');
          lastOrderCount = firebaseOrders.length;
          lastFingerprint = currentFingerprint;

          // Trigger a silent refresh from the API to get complete order data
          const token = localStorage.getItem('staffToken');
          if (token) {
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/staff`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then(res => res.ok ? res.json() : null)
              .then(data => {
                if (data) {
                  setOrders(data);
                  toast.success('Orders updated');
                }
              })
              .catch(err => console.error('Staff refresh failed:', err));
          }
        }
      });

      return () => unsubscribe();
    } catch (error) {
      console.error('Firebase subscription error:', error);
    }
  }, []);

  const fetchOrders = useCallback(async (showToast = false) => {
    try {
      setRefreshing(true);
      const token = localStorage.getItem('staffToken');

      if (!token) {
        router.push('/staff/login');
        return;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/staff`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401 || response.status === 403) {
        localStorage.clear();
        router.push('/staff/login');
        return;
      }

      if (response.ok) {
        setOrders(await response.json());
        if (showToast) {
          toast.success('Orders refreshed!');
        }
      } else {
        toast.error('Failed to fetch orders');
      }
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      toast.error('Network error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('staffToken');
    localStorage.removeItem('staffUser');
    router.push('/staff/login');
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const token = localStorage.getItem('staffToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        toast.success('Order status updated');
        fetchOrders();
      } else {
        toast.error('Failed to update status');
      }
    } catch (error) {
      toast.error('Network error');
    }
  };

  const acceptOrder = async (orderId: string) => {
    try {
      const token = localStorage.getItem('staffToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${orderId}/accept`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        toast.success('Order accepted');
        fetchOrders();
      } else {
        toast.error('Failed to accept order');
      }
    } catch (error) {
      toast.error('Network error');
    }
  };

  const updatePaymentStatus = async (orderId: string, paymentMethod: 'CASH' | 'ONLINE') => {
    try {
      const token = localStorage.getItem('staffToken');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${orderId}/payment`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentMethod }),
      });

      if (response.ok) {
        toast.success('Payment status updated');
        fetchOrders();
      } else {
        toast.error('Failed to update payment');
      }
    } catch (error) {
      toast.error('Network error');
    }
  };

  const getStatusColor = (status: string) => {
    const colors = {
      PENDING_ACCEPTANCE: 'bg-orange-100 text-orange-800',
      RECEIVED: 'bg-yellow-100 text-yellow-800',
      WASHING: 'bg-blue-100 text-blue-800',
      IRONING: 'bg-purple-100 text-purple-800',
      READY: 'bg-green-100 text-green-800',
      COLLECTED: 'bg-gray-100 text-gray-800',
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  // Filter orders by search query, date, and status filter
  const filteredOrders = orders.filter((order) => {
    // Status filter
    if (filter === 'priority' && !order.isPriority) return false;
    if (filter === 'pending_payment' && !(order.status === 'READY' && order.paymentStatus !== 'CASH_PAID' && order.paymentStatus !== 'ONLINE_PAID')) return false;
    if (filter === 'pending' && order.status !== 'PENDING_ACCEPTANCE') return false;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesOrderId = order.orderId.toLowerCase().includes(query);
      const matchesName = order.user.name?.toLowerCase().includes(query) || false;
      const matchesPhone = order.user.phone.toLowerCase().includes(query);
      const matchesRoom = order.user.bedNumber?.toLowerCase().includes(query) || false;
      const matchesSapId = order.user.sapId?.toLowerCase().includes(query) || false;
      if (!matchesOrderId && !matchesName && !matchesPhone && !matchesRoom && !matchesSapId) return false;
    }

    // Date filter
    if (selectedDate) {
      const orderDate = new Date(order.createdAt).toISOString().split('T')[0];
      if (orderDate !== selectedDate) return false;
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900">Staff Portal</h1>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => fetchOrders(true)}
                disabled={refreshing}
                className="text-blue-600 hover:text-blue-700 flex items-center space-x-2 disabled:opacity-50"
              >
                <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
              </button>
              <button onClick={handleLogout} className="text-gray-700 hover:text-red-600 flex items-center space-x-2">
                <LogOut className="h-5 w-5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Merchant UPI Info Card */}
        {merchantUpi && (
          <div className="mb-6 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Payment receiving UPI</p>
                <p className="text-lg font-bold text-green-700">{merchantUpi.upiId}</p>
                <p className="text-xs text-gray-500">{merchantUpi.name}</p>
              </div>
              <div className="text-3xl">💳</div>
            </div>
          </div>
        )}

        <div className="mb-6 flex space-x-4">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 border hover:bg-gray-50'
              }`}
          >
            All Orders
          </button>
          <button
            onClick={() => setFilter('priority')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'priority' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 border hover:bg-gray-50'
              }`}
          >
            Priority
          </button>
          <button
            onClick={() => setFilter('pending_payment')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'pending_payment' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 border hover:bg-gray-50'
              }`}
          >
            Pending Payment
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${filter === 'pending' ? 'bg-orange-600 text-white' : 'bg-white text-gray-700 border hover:bg-gray-50'
              }`}
          >
            Pending Acceptance
          </button>
        </div>

        {/* Today's Orders Summary */}
        <div className="mb-6 bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="bg-blue-100 p-3 rounded-full">
                <Receipt className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Today&apos;s Orders</p>
                <p className="text-2xl font-bold text-blue-700">{todaysOrders.length}</p>
              </div>
            </div>
            <button
              onClick={goToToday}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${selectedDate === getTodayString() || !selectedDate
                ? 'bg-blue-600 text-white'
                : 'bg-white text-blue-600 border border-blue-300 hover:bg-blue-50'
                }`}
            >
              View Today
            </button>
          </div>
        </div>

        {/* Date Navigation */}
        <div className="mb-6 bg-white rounded-xl shadow-sm border p-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Date Navigator */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => navigateDate('prev')}
                className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <ChevronLeft className="h-5 w-5 text-gray-600" />
              </button>

              <div className="flex items-center space-x-3 px-4 py-2 bg-gray-50 rounded-lg min-w-[200px] justify-center">
                {selectedDate ? (
                  <>
                    <div className="text-center">
                      <p className="text-lg font-bold text-gray-800">
                        {formatDateDisplay(selectedDate).dayName}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatDateDisplay(selectedDate).date} {formatDateDisplay(selectedDate).month} {formatDateDisplay(selectedDate).year}
                      </p>
                    </div>
                    {formatDateDisplay(selectedDate).isToday && (
                      <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full font-medium">
                        Today
                      </span>
                    )}
                  </>
                ) : (
                  <p className="text-gray-500">All Dates</p>
                )}
              </div>

              <button
                onClick={() => navigateDate('next')}
                className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                <ChevronRight className="h-5 w-5 text-gray-600" />
              </button>

              <div className="flex items-center space-x-2 ml-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                />
                {selectedDate && (
                  <button
                    onClick={() => setSelectedDate('')}
                    className="text-sm text-gray-500 hover:text-gray-700 underline"
                  >
                    Show All
                  </button>
                )}
              </div>
            </div>

            {/* Quick Day Buttons */}
            <div className="flex items-center space-x-2 overflow-x-auto pb-2 lg:pb-0">
              {[-3, -2, -1, 0, 1, 2, 3].map(offset => {
                const date = new Date();
                date.setDate(date.getDate() + offset);
                const dateStr = date.toISOString().split('T')[0];
                const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const isSelected = selectedDate === dateStr;
                const isToday = offset === 0;

                return (
                  <button
                    key={offset}
                    onClick={() => setSelectedDate(dateStr)}
                    className={`flex flex-col items-center px-3 py-2 rounded-lg text-xs font-medium transition-all min-w-[50px] ${isSelected
                      ? 'bg-blue-600 text-white shadow-md'
                      : isToday
                        ? 'bg-blue-100 text-blue-700 border-2 border-blue-300'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                  >
                    <span className="font-semibold">{dayNames[date.getDay()]}</span>
                    <span className={`text-lg ${isSelected ? 'text-white' : 'text-gray-800'}`}>
                      {date.getDate()}
                    </span>
                    {isToday && !isSelected && (
                      <span className="text-[10px] text-blue-600">Today</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Order ID, Name, Phone, Room, SAP ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow">
            <p className="text-gray-600">No orders found.</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-xl shadow p-6 border border-gray-100">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="text-lg font-semibold text-gray-900">Order #{order.orderId}</h3>
                      {order.isPriority && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-800 text-xs font-medium rounded-full">
                          PRIORITY
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      {order.user.bedNumber ? `Room ${order.user.bedNumber}` : 'No room info'} • {order.user.name || 'Student'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {order.user.sapId && `SAP: ${order.user.sapId}`}
                      {order.user.phone && ` • Phone: ${order.user.phone}`}
                    </div>
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
                      {order.status.charAt(0) + order.status.slice(1).toLowerCase()}
                    </span>
                    {order.paymentMethod === 'CASH' && (
                      <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full flex items-center space-x-1">
                        <Receipt className="h-3 w-3" />
                        <span>Cash Paid</span>
                      </span>
                    )}
                    {order.paymentMethod === 'ONLINE' && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full flex items-center space-x-1">
                        <Receipt className="h-3 w-3" />
                        <span>Online Paid</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mb-4 bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 mb-2">Items:</p>
                  <div className="space-y-1">
                    {order.items && order.items.length > 0 ? (
                      order.items.map((item) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-gray-600">
                            {item.quantity}× {item.serviceType.replace('_', ' ')} @ ₹{item.unitPrice}
                          </span>
                          <span className="font-medium">₹{item.subtotal}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500 italic">Legacy order - item details not available</p>
                    )}
                    <div className="border-t pt-2 mt-2 flex justify-between font-bold">
                      <span>Total</span>
                      <span>₹{order.totalCost}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                  <div>
                    <p className="text-gray-600">Created</p>
                    <p className="font-medium">{new Date(order.createdAt).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Payment Status</p>
                    <p className="font-medium">
                      {order.paymentStatus === 'CASH_PAID' && '✓ Cash Received'}
                      {order.paymentStatus === 'ONLINE_PAID' && '✓ Online Payment'}
                      {order.paymentStatus === 'PAYMENT_CONFIRMED' && '⏳ Awaiting Verification'}
                      {order.paymentStatus === 'PAYMENT_INITIATED' && '💳 Payment In Progress'}
                      {order.paymentStatus === 'PENDING' && 'Not Started'}
                    </p>
                  </div>
                </div>

                {order.status === 'READY' && order.paymentStatus === 'PAYMENT_CONFIRMED' && (
                  <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm font-medium text-center mb-2">⏳ Payment Verification Pending</p>
                    <p className="text-xs text-gray-600 text-center">Student has confirmed payment. Please verify and mark as paid.</p>
                  </div>
                )}

                {order.status === 'READY' && order.paymentStatus === 'PAYMENT_INITIATED' && (
                  <div className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                    <p className="text-sm font-medium text-center mb-2">💳 Payment In Progress</p>
                    <p className="text-xs text-gray-600 text-center">Student is completing payment via UPI.</p>
                  </div>
                )}

                <div className="flex space-x-2">
                  {order.status === 'PENDING_ACCEPTANCE' && (
                    <button
                      onClick={() => acceptOrder(order.id)}
                      className="flex-1 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700"
                    >
                      Accept Order
                    </button>
                  )}
                  {order.status === 'RECEIVED' && orderNeedsWashing(order) && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'WASHING')}
                      className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                    >
                      Start Washing
                    </button>
                  )}
                  {order.status === 'RECEIVED' && !orderNeedsWashing(order) && orderNeedsIroning(order) && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'IRONING')}
                      className="flex-1 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                    >
                      Start Ironing
                    </button>
                  )}
                  {order.status === 'WASHING' && orderNeedsIroning(order) && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'IRONING')}
                      className="flex-1 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                    >
                      Start Ironing
                    </button>
                  )}
                  {order.status === 'WASHING' && !orderNeedsIroning(order) && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'READY')}
                      className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                    >
                      Mark Ready (Generate QR)
                    </button>
                  )}
                  {order.status === 'IRONING' && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'READY')}
                      className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                    >
                      Mark Ready
                    </button>
                  )}

                  {order.status === 'READY' && (order.paymentStatus === 'PAYMENT_CONFIRMED' || order.paymentStatus === 'PAYMENT_INITIATED' || order.paymentStatus === 'PENDING') && (
                    <>
                      <button
                        onClick={() => updatePaymentStatus(order.id, 'CASH')}
                        className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                      >
                        Mark Cash Paid
                      </button>
                      <button
                        onClick={() => updatePaymentStatus(order.id, 'ONLINE')}
                        className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                      >
                        Verify Online Payment
                      </button>
                    </>
                  )}

                  {order.status === 'READY' && (order.paymentStatus === 'CASH_PAID' || order.paymentStatus === 'ONLINE_PAID') && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'COLLECTED')}
                      className="flex-1 bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
                    >
                      Mark Collected
                    </button>
                  )}

                  {order.status === 'COLLECTED' && (
                    <div className="flex-1 text-center py-2 text-gray-600 font-medium">
                      Order Completed ✓
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
        }
      </main >
    </div >
  );
}
