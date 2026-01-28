'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, RefreshCw, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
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
  status: 'RECEIVED' | 'WASHING' | 'IRONING' | 'READY' | 'COLLECTED';
  paymentStatus: 'PENDING' | 'QR_GENERATED' | 'CASH_PAID' | 'ONLINE_PAID' | 'COMPLETED';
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
  const [filter, setFilter] = useState<'all' | 'priority' | 'pending_payment'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchOrders(false);
  }, []);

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
      RECEIVED: 'bg-yellow-100 text-yellow-800',
      WASHING: 'bg-blue-100 text-blue-800',
      IRONING: 'bg-purple-100 text-purple-800',
      READY: 'bg-green-100 text-green-800',
      COLLECTED: 'bg-gray-100 text-gray-800',
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const filteredOrders = orders.filter((order) => {
    if (filter === 'priority') return order.isPriority;
    if (filter === 'pending_payment') return order.status === 'READY' && order.paymentStatus !== 'CASH_PAID' && order.paymentStatus !== 'ONLINE_PAID';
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
                      {order.paymentStatus === 'QR_GENERATED' && 'Awaiting Payment'}
                      {order.paymentStatus === 'PENDING' && 'Not Generated'}
                    </p>
                  </div>
                </div>

                {order.status === 'READY' && order.qrCodeData && order.paymentStatus === 'QR_GENERATED' && (
                  <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm font-medium text-center mb-3">Payment QR Code (₹{order.totalCost})</p>
                    <div className="flex justify-center">
                      <QRCodeSVG value={order.qrCodeData} size={150} />
                    </div>
                    <p className="text-xs text-gray-600 text-center mt-2">Show to student for scanning</p>
                  </div>
                )}

                <div className="flex space-x-2">
                  {order.status === 'RECEIVED' && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'WASHING')}
                      className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                    >
                      Start Washing
                    </button>
                  )}
                  {order.status === 'WASHING' && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'IRONING')}
                      className="flex-1 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700"
                    >
                      Start Ironing
                    </button>
                  )}
                  {order.status === 'IRONING' && (
                    <button
                      onClick={() => updateOrderStatus(order.id, 'READY')}
                      className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                    >
                      Mark Ready (Generate QR)
                    </button>
                  )}

                  {order.status === 'READY' && (order.paymentStatus === 'QR_GENERATED' || order.paymentStatus === 'PENDING') && (
                    <>
                      {order.paymentStatus === 'PENDING' && (
                        <button
                          onClick={() => updateOrderStatus(order.id, 'READY')}
                          className="flex-1 bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700"
                        >
                          Generate Payment QR
                        </button>
                      )}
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
        )}
      </main>
    </div>
  );
}
