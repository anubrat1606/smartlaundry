// Firebase Configuration for Realtime Database
import { initializeApp, getApps } from 'firebase/app';
import { getDatabase, ref, onValue, off, DataSnapshot } from 'firebase/database';

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

// Initialize Firebase only if not already initialized
let app;
if (!getApps().length) {
    app = initializeApp(firebaseConfig);
} else {
    app = getApps()[0];
}

// Get a reference to the database service
export const database = getDatabase(app);

// Helper to subscribe to order updates for a specific user
export function subscribeToUserOrders(
    userId: string,
    callback: (orders: any[]) => void
): () => void {
    const ordersRef = ref(database, 'orders');

    const handleValue = (snapshot: DataSnapshot) => {
        const data = snapshot.val();
        if (!data) {
            callback([]);
            return;
        }

        // Filter orders for this user and convert to array
        const orders = Object.entries(data)
            .filter(([_, order]: [string, any]) => order.userId === userId)
            .map(([id, order]: [string, any]) => ({
                ...order,
                id,
            }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        callback(orders);
    };

    onValue(ordersRef, handleValue);

    // Return unsubscribe function
    return () => off(ordersRef, 'value', handleValue);
}

// Helper to subscribe to all orders (for staff)
export function subscribeToAllOrders(
    callback: (orders: any[]) => void
): () => void {
    const ordersRef = ref(database, 'orders');

    const handleValue = (snapshot: DataSnapshot) => {
        const data = snapshot.val();
        if (!data) {
            callback([]);
            return;
        }

        const orders = Object.entries(data)
            .map(([id, order]: [string, any]) => ({
                ...order,
                id,
            }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        callback(orders);
    };

    onValue(ordersRef, handleValue);

    return () => off(ordersRef, 'value', handleValue);
}

// Helper to subscribe to pricing updates
export function subscribeToPricing(
    callback: (pricing: any) => void
): () => void {
    const pricingRef = ref(database, 'pricing');

    const handleValue = (snapshot: DataSnapshot) => {
        const data = snapshot.val();
        if (data) {
            callback(data);
        }
    };

    onValue(pricingRef, handleValue);

    return () => off(pricingRef, 'value', handleValue);
}

export default app;
