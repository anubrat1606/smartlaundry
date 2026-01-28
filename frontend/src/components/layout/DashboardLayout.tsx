'use client';

import { ReactNode, useState } from 'react';
import {
    LayoutDashboard,
    ShoppingBag,
    User,
    Settings,
    LogOut,
    Menu,
    X,
    Package,
    Users,
    BarChart3,
    CreditCard
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';

interface SidebarProps {
    role: 'student' | 'staff' | 'admin';
    children: ReactNode;
}

interface NavItem {
    icon: ReactNode;
    label: string;
    href: string;
}

export default function DashboardLayout({ role, children }: SidebarProps) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    // Define navigation items based on role
    const getNavItems = (): NavItem[] => {
        switch (role) {
            case 'student':
                return [
                    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', href: '/student/dashboard' },
                    { icon: <ShoppingBag size={20} />, label: 'My Orders', href: '/student/orders' },
                    { icon: <Package size={20} />, label: 'New Order', href: '/student/new-order' },
                    { icon: <User size={20} />, label: 'Profile', href: '/student/profile' },
                ];
            case 'staff':
                return [
                    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', href: '/staff/dashboard' },
                    { icon: <Package size={20} />, label: 'All Orders', href: '/staff/orders' },
                    { icon: <CreditCard size={20} />, label: 'Pending Payments', href: '/staff/payments' },
                    { icon: <Settings size={20} />, label: 'Settings', href: '/staff/settings' },
                ];
            case 'admin':
                return [
                    { icon: <LayoutDashboard size={20} />, label: 'Dashboard', href: '/admin/dashboard' },
                    { icon: <Users size={20} />, label: 'Staff Management', href: '/admin/staff' },
                    { icon: <BarChart3 size={20} />, label: 'Analytics', href: '/admin/analytics' },
                    { icon: <Settings size={20} />, label: 'Settings', href: '/admin/settings' },
                ];
            default:
                return [];
        }
    };

    const navItems = getNavItems();

    const handleLogout = () => {
        localStorage.removeItem('token');
        router.push(`/${role}/login`);
    };

    return (
        <div className="min-h-screen bg-[var(--background)]">
            {/* Sidebar */}
            <aside
                className={`fixed top-0 left-0 h-full bg-white border-r border-[var(--border)] transition-all duration-300 z-40 ${isSidebarOpen ? 'w-[var(--sidebar-width)]' : 'w-0'
                    } overflow-hidden`}
            >
                <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-[var(--primary)] rounded-lg flex items-center justify-center text-white font-bold text-xl">
                            S
                        </div>
                        {isSidebarOpen && (
                            <div>
                                <h1 className="text-xl font-bold text-[var(--text-primary)]">Smart Laundry</h1>
                                <p className="text-xs text-[var(--text-secondary)] capitalize">{role} Portal</p>
                            </div>
                        )}
                    </div>
                </div>

                <nav className="p-4 space-y-2">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <button
                                key={item.href}
                                onClick={() => router.push(item.href)}
                                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${isActive
                                        ? 'bg-[var(--primary)] text-white'
                                        : 'text-[var(--text-secondary)] hover:bg-gray-100'
                                    }`}
                            >
                                {item.icon}
                                {isSidebarOpen && <span className="font-medium">{item.label}</span>}
                            </button>
                        );
                    })}

                    <button
                        onClick={handleLogout}
                        className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-[var(--danger)] hover:bg-red-50 transition-colors mt-8"
                    >
                        <LogOut size={20} />
                        {isSidebarOpen && <span className="font-medium">Logout</span>}
                    </button>
                </nav>
            </aside>

            {/* Main Content */}
            <div
                className={`transition-all duration-300 ${isSidebarOpen ? 'ml-[var(--sidebar-width)]' : 'ml-0'
                    }`}
            >
                {/* Top Bar */}
                <header className="h-[var(--topbar-height)] bg-white border-b border-[var(--border)] px-6 flex items-center justify-between sticky top-0 z-30">
                    <button
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>

                    <div className="flex items-center space-x-4">
                        <div className="w-10 h-10 bg-[var(--primary)] rounded-full flex items-center justify-center text-white font-semibold">
                            {role[0].toUpperCase()}
                        </div>
                    </div>
                </header>

                {/* Page Content */}
                <main className="p-6">
                    {children}
                </main>
            </div>
        </div>
    );
}
