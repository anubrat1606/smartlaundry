'use client';

// This page uses localStorage and must be client-side rendered
export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, LogOut, RefreshCw, User, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';
import { subscribeToUserOrders, subscribeToPricing } from '@/lib/firebase';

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
  createdAt: string;
  estimatedCompletion: string;
  items: OrderItem[];
};

type UserProfile = {
  id: string;
  phone: string;
  sapId?: string;
  rollNo?: string;
  bedNumber?: string;
  name?: string;
  upiId?: string;
};

export default function StudentDashboard() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Check authentication first
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    fetchProfile();
    fetchOrders(false); // Don't show toast on initial load
  }, []);

  // Subscribe to Firebase real-time updates
  useEffect(() => {
    if (!userId) return;

    let lastOrderCount = 0;
    let lastStatuses = '';
    let unsubscribe: (() => void) | null = null;
    let isSubscribed = true;

    const setupSubscription = () => {
      try {
        unsubscribe = subscribeToUserOrders(userId, (firebaseOrders) => {
          if (!isSubscribed) return; // Prevent updates after unmount

          console.log('Firebase update received:', firebaseOrders.length, 'orders');

          // Build a fingerprint of current Firebase state
          const currentStatuses = firebaseOrders
            .map(o => `${o.id}:${o.status}:${o.paymentStatus}`)
            .sort()
            .join(',');

          // Check if anything changed (new orders or status updates)
          if (firebaseOrders.length !== lastOrderCount || currentStatuses !== lastStatuses) {
            console.log('Firebase: Change detected, refreshing orders...');
            lastOrderCount = firebaseOrders.length;
            lastStatuses = currentStatuses;

            // Trigger a silent refresh from the API to get complete order data
            const token = localStorage.getItem('token');
            if (token && isSubscribed) {
              fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/my-orders`, {
                headers: { Authorization: `Bearer ${token}` },
              })
                .then(res => {
                  if (!res.ok) {
                    // Don't redirect on auth errors from Firebase updates
                    // Just log and continue - user can manually refresh
                    console.warn('API returned non-ok status:', res.status);
                    return null;
                  }
                  return res.json();
                })
                .then(data => {
                  if (data && isSubscribed) {
                    setOrders(data);
                    toast.success('Orders updated');
                  }
                })
                .catch(err => {
                  // Silently handle network errors from Firebase-triggered refreshes
                  console.error('Silent refresh failed:', err);
                });
            }
          }
        });
      } catch (error) {
        console.error('Firebase subscription error:', error);
        // Don't crash - Firebase is optional, API still works
      }
    };

    setupSubscription();

    return () => {
      isSubscribed = false;
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [userId]);

  const fetchProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setProfile(data);
        setUserId(data.id); // Set userId for Firebase subscription
        // Show profile setup if required fields are missing
        if (!data.sapId || !data.rollNo || !data.bedNumber) {
          setShowProfileSetup(true);
        }
      }
    } catch (error) {
      console.error('Failed to fetch profile');
    }
  };

  const fetchOrders = useCallback(async (showToast = false) => {
    try {
      setRefreshing(true);
      const token = localStorage.getItem('token');

      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/my-orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401 || response.status === 403) {
        // Token expired or invalid - redirect to login
        localStorage.clear();
        router.push('/login');
        return;
      }

      if (response.ok) {
        const data = await response.json();
        setOrders(data);
        if (showToast) {
          toast.success('Orders refreshed!');
        }
      } else {
        toast.error('Failed to fetch orders');
      }
    } catch (error) {
      console.error('Fetch orders error:', error);
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.clear();
    router.push('/login');
  };

  const handleInitiatePayment = async (order: Order) => {
    if (!profile?.upiId) {
      toast.error('Please set up your UPI ID in your profile first');
      setShowProfileSetup(true);
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${order.id}/initiate-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        toast.success('Payment initiated! Complete in your UPI app.');
        // Refresh orders to show updated status
        fetchOrders(false);
        // Open UPI payment link if on mobile
        const upiLink = `upi://pay?pa=${data.paymentDetails.merchantUpiId}&pn=${encodeURIComponent(data.paymentDetails.merchantName)}&am=${data.paymentDetails.amount}&cu=INR&tn=${encodeURIComponent(`Payment for Order ${order.orderId}`)}`;
        window.open(upiLink, '_blank');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to initiate payment');
      }
    } catch (error) {
      toast.error('Network error. Please try again.');
    }
  };

  const handleConfirmPayment = async (order: Order) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/${order.id}/confirm-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ transactionId: null }), // Can add transaction ID input later
      });

      if (response.ok) {
        toast.success('Payment confirmation received! Staff will verify shortly.');
        fetchOrders(false);
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to confirm payment');
      }
    } catch (error) {
      toast.error('Network error. Please try again.');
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

  const getPaymentStatusBadge = (paymentStatus: string, paymentMethod?: string) => {
    if (paymentMethod === 'CASH') {
      return <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">Cash Paid</span>;
    }
    if (paymentMethod === 'ONLINE' || paymentStatus === 'ONLINE_PAID') {
      return <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">Online Paid</span>;
    }
    if (paymentStatus === 'PAYMENT_CONFIRMED') {
      return <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">Awaiting Verification</span>;
    }
    if (paymentStatus === 'PAYMENT_INITIATED') {
      return <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs rounded-full">Payment In Progress</span>;
    }
    return <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs rounded-full">Pending</span>;
  };

  const filteredOrders = orders.filter(order =>
    order.orderId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-xl font-bold text-gray-900">Student Portal</h1>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setShowProfileSetup(true)}
                className="text-gray-700 hover:text-blue-600 flex items-center space-x-2"
              >
                <User className="h-5 w-5" />
                <span>Profile</span>
              </button>
              <button
                onClick={() => setShowNewOrder(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center space-x-2"
                disabled={!profile?.sapId || !profile?.rollNo || !profile?.bedNumber}
              >
                <Plus className="h-5 w-5" />
                <span>New Order</span>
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
        {profile && (
          <div className="bg-white rounded-xl shadow p-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="bg-blue-100 p-3 rounded-full">
                  <User className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="font-semibold">{profile.name || 'Student'}</p>
                  <p className="text-sm text-gray-600">
                    {profile.bedNumber ? `Room ${profile.bedNumber}` : 'Profile incomplete'}
                    {profile.sapId && ` • SAP: ${profile.sapId}`}
                  </p>
                </div>
              </div>
              {(!profile.sapId || !profile.rollNo || !profile.bedNumber) && (
                <button
                  onClick={() => setShowProfileSetup(true)}
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  Complete Profile
                </button>
              )}
            </div>
          </div>
        )}

        <div className="mb-6 flex justify-between items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by Order ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={() => fetchOrders(true)}
            disabled={refreshing}
            className="ml-4 text-blue-600 hover:text-blue-700 flex items-center space-x-2 disabled:opacity-50"
          >
            <RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl shadow">
            <p className="text-gray-600">No orders found. Create your first laundry order!</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredOrders.map((order) => (
              <div key={order.id} className="bg-white rounded-xl shadow p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      Order #{order.orderId}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
                      {order.status.charAt(0) + order.status.slice(1).toLowerCase()}
                    </span>
                    {getPaymentStatusBadge(order.paymentStatus, order.paymentMethod)}
                  </div>
                </div>

                {/* Order Items Breakdown */}
                <div className="mb-4">
                  <p className="text-sm font-medium text-gray-700 mb-2">Items:</p>
                  <div className="space-y-1">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex justify-between text-sm">
                        <span className="text-gray-600">
                          {item.quantity}× {item.serviceType.replace('_', ' ')}
                        </span>
                        <span className="font-medium">₹{item.subtotal}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm border-t pt-4">
                  <div>
                    <p className="text-gray-600">Total Cost</p>
                    <p className="font-bold text-lg">₹{order.totalCost}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Est. Completion</p>
                    <p className="font-medium">{new Date(order.estimatedCompletion).toLocaleString()}</p>
                  </div>
                </div>

                {/* Show Pay Now button if order is ready and payment pending */}
                {order.status === 'READY' && order.paymentStatus === 'PENDING' && (
                  <div className="mt-4 pt-4 border-t">
                    <button
                      onClick={() => handleInitiatePayment(order)}
                      className="w-full bg-green-600 text-white py-3 px-4 rounded-lg hover:bg-green-700 flex items-center justify-center space-x-2 font-medium"
                    >
                      <CreditCard className="h-5 w-5" />
                      <span>Pay ₹{order.totalCost} Now</span>
                    </button>
                    {!profile?.upiId && (
                      <p className="text-xs text-orange-600 text-center mt-2">
                        Please set up your UPI ID in your profile to enable payment
                      </p>
                    )}
                  </div>
                )}

                {/* Show payment in progress status */}
                {order.status === 'READY' && order.paymentStatus === 'PAYMENT_INITIATED' && (
                  <div className="mt-4 pt-4 border-t bg-orange-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-orange-800 text-center">Payment in progress...</p>
                    <p className="text-xs text-orange-600 text-center mt-1">Complete payment in your UPI app</p>
                    <button
                      onClick={() => handleConfirmPayment(order)}
                      className="w-full mt-3 bg-orange-600 text-white py-2 px-4 rounded-lg hover:bg-orange-700 font-medium"
                    >
                      I've Completed Payment
                    </button>
                  </div>
                )}

                {/* Show awaiting verification status */}
                {order.status === 'READY' && order.paymentStatus === 'PAYMENT_CONFIRMED' && (
                  <div className="mt-4 pt-4 border-t bg-yellow-50 p-4 rounded-lg">
                    <p className="text-sm font-medium text-yellow-800 text-center">Payment verification pending</p>
                    <p className="text-xs text-yellow-600 text-center mt-1">Staff will verify and complete your order shortly</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {showProfileSetup && (
        <ProfileSetupForm
          profile={profile}
          onClose={() => setShowProfileSetup(false)}
          onSuccess={(updated) => {
            setProfile(updated);
            setShowProfileSetup(false);
            toast.success('Profile updated successfully!');
          }}
        />
      )}

      {showNewOrder && (
        <NewOrderForm
          onClose={() => setShowNewOrder(false)}
          onSuccess={() => {
            fetchOrders(false);
            setShowNewOrder(false);
          }}
        />
      )}
    </div>
  );
}

function ProfileSetupForm({
  profile,
  onClose,
  onSuccess,
}: {
  profile: UserProfile | null;
  onClose: () => void;
  onSuccess: (profile: UserProfile) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    sapId: profile?.sapId || '',
    rollNo: profile?.rollNo || '',
    bedNumber: profile?.bedNumber || '',
    name: profile?.name || '',
    upiId: profile?.upiId || '',
  });
  const [upiValidation, setUpiValidation] = useState<{ isValid: boolean; message: string } | null>(null);
  const [validatingUpi, setValidatingUpi] = useState(false);

  // UPI format regex for client-side validation
  const UPI_REGEX = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;

  const validateUpiId = async (upiId: string) => {
    if (!upiId) {
      setUpiValidation(null);
      return;
    }

    // Quick client-side check first
    if (!UPI_REGEX.test(upiId)) {
      setUpiValidation({ isValid: false, message: 'Invalid format. Expected: name@provider' });
      return;
    }

    setValidatingUpi(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/settings/validate-upi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upiId }),
      });

      if (response.ok) {
        const result = await response.json();
        setUpiValidation({ isValid: result.isValid, message: result.message });
      }
    } catch {
      // If API fails, fall back to client validation
      setUpiValidation({ isValid: true, message: 'Format valid' });
    } finally {
      setValidatingUpi(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate UPI before submit if provided
    if (formData.upiId && !UPI_REGEX.test(formData.upiId)) {
      toast.error('Please enter a valid UPI ID');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        const updated = await response.json();
        onSuccess(updated);
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to update profile');
      }
    } catch (error) {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl p-8 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-6">Student Profile</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">SAP ID *</label>
            <input
              type="text"
              value={formData.sapId}
              onChange={(e) => setFormData({ ...formData, sapId: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              placeholder="e.g., SAP2024001"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Roll Number *</label>
            <input
              type="text"
              value={formData.rollNo}
              onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              placeholder="e.g., 2024CS001"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bed Number *</label>
            <input
              type="text"
              value={formData.bedNumber}
              onChange={(e) => setFormData({ ...formData, bedNumber: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              placeholder="e.g., 107D"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Enter your room and bed designation (e.g., 107D)</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">UPI ID (for payments)</label>
            <div className="relative">
              <input
                type="text"
                value={formData.upiId}
                onChange={(e) => {
                  setFormData({ ...formData, upiId: e.target.value });
                  setUpiValidation(null);
                }}
                onBlur={(e) => validateUpiId(e.target.value)}
                className={`w-full px-4 py-2 border rounded-lg pr-10 ${upiValidation
                  ? (upiValidation.isValid ? 'border-green-500' : 'border-red-500')
                  : 'border-gray-300'
                  }`}
                placeholder="e.g., yourname@upi"
              />
              {validatingUpi && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <div className="animate-spin h-4 w-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                </div>
              )}
              {!validatingUpi && upiValidation && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {upiValidation.isValid ? (
                    <span className="text-green-500 text-lg">✓</span>
                  ) : (
                    <span className="text-red-500 text-lg">✗</span>
                  )}
                </div>
              )}
            </div>
            {upiValidation && (
              <p className={`text-xs mt-1 ${upiValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                {upiValidation.message}
              </p>
            )}
            {!upiValidation && (
              <p className="text-xs text-gray-500 mt-1">Required for making payments. Enter your UPI ID.</p>
            )}
          </div>
          <div className="flex space-x-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-400"
            >
              {loading ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewOrderForm({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    washOnly: 0,
    ironOnly: 0,
    washIron: 0,
    dryClean: 0,
    isPriority: false,
  });

  // Default pricing, will be updated from API/Firebase
  const [pricing, setPricing] = useState({
    wash: 8,
    iron: 7,
    washIron: 15,
    dryClean: 50,
    priority: 20,
  });

  // Fetch pricing on mount and subscribe to updates
  useEffect(() => {
    // Fetch initial pricing from API
    const fetchPricing = async () => {
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/pricing`);
        if (response.ok) {
          const data = await response.json();
          setPricing({
            wash: data.wash || 8,
            iron: data.iron || 7,
            washIron: data.washIron || 15,
            dryClean: data.dryCleanSmall || 50,
            priority: data.priorityExtra || 20,
          });
        }
      } catch (error) {
        console.error('Failed to fetch pricing:', error);
      }
    };

    fetchPricing();

    // Subscribe to Firebase pricing updates
    const unsubscribe = subscribeToPricing((firebasePricing) => {
      if (firebasePricing) {
        setPricing({
          wash: firebasePricing.wash || 8,
          iron: firebasePricing.iron || 7,
          washIron: firebasePricing.washIron || 15,
          dryClean: firebasePricing.dryCleanSmall || 50,
          priority: firebasePricing.priorityExtra || 20,
        });
        console.log('Pricing updated from Firebase:', firebasePricing);
      }
    });

    return () => unsubscribe();
  }, []);

  const calculateTotal = () => {
    let total = 0;
    total += formData.washOnly * pricing.wash;
    total += formData.ironOnly * pricing.iron;
    total += formData.washIron * pricing.washIron;
    total += formData.dryClean * pricing.dryClean;
    if (formData.isPriority) total += pricing.priority;
    return total;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const items = [];
    if (formData.washOnly > 0) {
      items.push({ serviceType: 'WASH', quantity: formData.washOnly });
    }
    if (formData.ironOnly > 0) {
      items.push({ serviceType: 'IRON', quantity: formData.ironOnly });
    }
    if (formData.washIron > 0) {
      items.push({ serviceType: 'WASH_IRON', quantity: formData.washIron });
    }
    if (formData.dryClean > 0) {
      items.push({ serviceType: 'DRY_CLEAN_SMALL', quantity: formData.dryClean });
    }

    if (items.length === 0) {
      toast.error('Please add at least one service');
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items,
          isPriority: formData.isPriority,
        }),
      });

      if (response.ok) {
        toast.success('Order created successfully!');
        onSuccess();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to create order');
      }
    } catch (error) {
      toast.error('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const totalCost = calculateTotal();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl p-8 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-6">New Laundry Order</h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="border-b pb-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">Just Washing (₹{pricing.wash}/item)</label>
              <input
                type="number"
                min="0"
                value={formData.washOnly}
                onChange={(e) => setFormData({ ...formData, washOnly: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                placeholder="Number of items"
              />
              {formData.washOnly > 0 && (
                <p className="text-sm text-gray-600 mt-2">Subtotal: ₹{formData.washOnly * pricing.wash}</p>
              )}
            </div>

            <div className="border-b pb-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">Just Ironing (₹{pricing.iron}/item)</label>
              <input
                type="number"
                min="0"
                value={formData.ironOnly}
                onChange={(e) => setFormData({ ...formData, ironOnly: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                placeholder="Number of items"
              />
              {formData.ironOnly > 0 && (
                <p className="text-sm text-gray-600 mt-2">Subtotal: ₹{formData.ironOnly * pricing.iron}</p>
              )}
            </div>

            <div className="border-b pb-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">Washing + Ironing (₹{pricing.washIron}/item)</label>
              <input
                type="number"
                min="0"
                value={formData.washIron}
                onChange={(e) => setFormData({ ...formData, washIron: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                placeholder="Number of items"
              />
              {formData.washIron > 0 && (
                <p className="text-sm text-gray-600 mt-2">Subtotal: ₹{formData.washIron * pricing.washIron}</p>
              )}
            </div>

            <div className="border-b pb-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">Dry Cleaning (₹{pricing.dryClean}/item)</label>
              <input
                type="number"
                min="0"
                value={formData.dryClean}
                onChange={(e) => setFormData({ ...formData, dryClean: parseInt(e.target.value) || 0 })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                placeholder="Number of items"
              />
              {formData.dryClean > 0 && (
                <p className="text-sm text-gray-600 mt-2">Subtotal: ₹{formData.dryClean * pricing.dryClean}</p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 border-b pb-4">
            <input
              type="checkbox"
              id="priority"
              checked={formData.isPriority}
              onChange={(e) => setFormData({ ...formData, isPriority: e.target.checked })}
              className="rounded"
            />
            <label htmlFor="priority" className="text-sm text-gray-700">
              Priority Service (+₹{pricing.priority} extra, faster delivery)
            </label>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-lg">Total Cost:</span>
              <span className="font-bold text-2xl text-blue-600">₹{totalCost}</span>
            </div>
          </div>

          <div className="flex space-x-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || totalCost === 0}
              className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-400"
            >
              {loading ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
