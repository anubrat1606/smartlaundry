'use client';

import { useState, useEffect } from 'react';
import { Package, DollarSign, Clock, ShoppingBag } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';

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
};

export default function StudentDashboard() {
    const [orders, setOrders] = useState<Order[]>([]);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchProfile();
        fetchOrders();
    }, []);

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/profile`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.ok) {
                setProfile(await response.json());
            }
        } catch (error) {
            console.error('Failed to fetch profile');
        }
    };

    const fetchOrders = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/orders/my-orders`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.ok) {
                setOrders(await response.json());
            }
        } catch (error) {
            toast.error('Failed to fetch orders');
        } finally {
            setLoading(false);
        }
    };

    const stats = {
        total: orders.length,
        pending: orders.filter(o => o.status !== 'COLLECTED').length,
        ready: orders.filter(o => o.status === 'READY').length,
        spent: orders.reduce((sum, o) => sum + o.totalCost, 0),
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

    return (
        <DashboardLayout role="student">
            <div>
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">Dashboard</h1>
                    <p className="text-[var(--text-secondary)]">Welcome back, {profile?.name || 'Student'}!</p>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <StatCard
                        title="Total Orders"
                        value={stats.total}
                        icon={<Package size={28} />}
                        color="primary"
                    />
                    <StatCard
                        title="In Progress"
                        value={stats.pending}
                        icon={<Clock size={28} />}
                        color="warning"
                    />
                    <StatCard
                        title="Ready for Pickup"
                        value={stats.ready}
                        icon={<ShoppingBag size={28} />}
                        color="success"
                    />
                    <StatCard
                        title="Total Spent"
                        value={`₹${stats.spent}`}
                        icon={<DollarSign size={28} />}
                        color="info"
                    />
                </div>

                {/* Orders List */}
                <div className="bg-white rounded-xl border border-[var(--border)] overflow-hidden">
                    <div className="bg-[var(--primary)] text-white px-6 py-4">
                        <h2 className="text-xl font-semibold">My Orders</h2>
                    </div>

                    <div className="p-6">
                        {loading ? (
                            <div className="text-center py-12">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)] mx-auto"></div>
                            </div>
                        ) : orders.length === 0 ? (
                            <div className="text-center py-12">
                                <Package className="h-16 w-16 mx-auto text-gray-300 mb-4" />
                                <p className="text-[var(--text-secondary)]">No orders yet. Create your first laundry order!</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {orders.map((order) => (
                                    <div key={order.id} className="border border-[var(--border)] rounded-lg p-5 hover:shadow-md transition-shadow">
                                        <div className="flex justify-between items-start mb-4">
                                            <div>
                                                <h3 className="text-lg font-semibold text-[var(--text-primary)]">Order #{order.orderId}</h3>
                                                <p className="text-sm text-[var(--text-secondary)]">
                                                    {new Date(order.createdAt).toLocaleDateString()} at {new Date(order.createdAt).toLocaleTimeString()}
                                                </p>
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(order.status)}`}>
                                                {order.status}
                                            </span>
                                        </div>

                                        {/* Order Items */}
                                        {order.items && order.items.length > 0 && (
                                            <div className="mb-4 bg-gray-50 p-3 rounded">
                                                <p className="text-sm font-medium text-gray-700 mb-2">Items:</p>
                                                {order.items.map((item) => (
                                                    <div key={item.id} className="flex justify-between text-sm">
                                                        <span className="text-gray-600">
                                                            {item.quantity}× {item.serviceType.replace('_', ' ')}
                                                        </span>
                                                        <span className="font-medium">₹{item.subtotal}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="flex justify-between items-center pt-3 border-t">
                                            <span className="text-[var(--text-secondary)]">Total</span>
                                            <span className="text-2xl font-bold text-[var(--primary)]">₹{order.totalCost}</span>
                                        </div>

                                        {/* QR Code */}
                                        {order.status === 'READY' && order.qrCodeData && order.paymentStatus === 'QR_GENERATED' && (
                                            <div className="mt-4 pt-4 border-t bg-yellow-50 p-4 rounded-lg">
                                                <p className="text-sm font-medium text-center mb-3">Scan to Pay</p>
                                                <div className="flex justify-center">
                                                    <QRCodeSVG value={order.qrCodeData} size={150} />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
