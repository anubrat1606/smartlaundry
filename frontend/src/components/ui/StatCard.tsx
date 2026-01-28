import React from 'react';

interface StatCardProps {
    title: string;
    value: string | number;
    icon: React.ReactNode;
    color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
    subtitle?: string;
}

export default function StatCard({
    title,
    value,
    icon,
    color = 'primary',
    subtitle
}: StatCardProps) {
    const colorClasses = {
        primary: 'bg-[#fbe9e9] text-[var(--primary)]',
        success: 'bg-green-100 text-green-600',
        warning: 'bg-yellow-100 text-yellow-600',
        danger: 'bg-red-100 text-red-600',
        info: 'bg-blue-100 text-blue-600',
    };

    return (
        <div className="bg-white rounded-lg border border-[var(--border)] p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <p className="text-sm text-[var(--text-secondary)] font-medium mb-1">{title}</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)] mb-1">{value}</p>
                    {subtitle && (
                        <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
                    )}
                </div>
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${colorClasses[color]}`}>
                    {icon}
                </div>
            </div>
        </div>
    );
}
