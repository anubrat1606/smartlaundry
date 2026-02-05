import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

// Initialize Firebase Admin SDK
let firebaseInitialized = false;

function initializeFirebase() {
    if (firebaseInitialized) return;

    try {
        // First, try to use environment variable (for production)
        if (process.env.FIREBASE_SERVICE_ACCOUNT) {
            console.log('Firebase: Found FIREBASE_SERVICE_ACCOUNT env var, parsing...');
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

            // Always use explicit FIREBASE_DATABASE_URL from env
            const databaseURL = process.env.FIREBASE_DATABASE_URL;
            if (!databaseURL) {
                console.error('Firebase: FIREBASE_DATABASE_URL not set!');
                return;
            }

            console.log('Firebase: Initializing with databaseURL:', databaseURL);

            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount),
                databaseURL: databaseURL,
            });

            firebaseInitialized = true;
            console.log('Firebase Admin SDK initialized successfully from environment variable');
            return;
        }

        // Fallback to file (for local development)
        const serviceAccountPath = path.join(__dirname, '../../serviceAccountKey.json');

        if (!fs.existsSync(serviceAccountPath)) {
            console.warn('Firebase: No credentials found (neither env var nor file). Firebase sync disabled.');
            return;
        }

        const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
        const databaseURL = process.env.FIREBASE_DATABASE_URL || `https://${serviceAccount.project_id}-default-rtdb.asia-southeast1.firebasedatabase.app`;

        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            databaseURL: databaseURL,
        });

        firebaseInitialized = true;
        console.log('Firebase Admin SDK initialized from file');
    } catch (error) {
        console.error('Firebase initialization error:', error);
    }
}

// Get database reference (lazy initialization)
function getDatabase() {
    initializeFirebase();
    if (!firebaseInitialized) return null;
    return admin.database();
}

// Sync order to Firebase Realtime Database
export async function syncOrder(order: any): Promise<void> {
    const db = getDatabase();
    if (!db) return;

    try {
        // Clean order data for Firebase (remove circular refs, format dates)
        const orderData = {
            orderId: order.orderId,
            userId: order.userId,
            userName: order.user?.name || null,
            userPhone: order.user?.phone || null,
            userBedNumber: order.user?.bedNumber || null,
            isPriority: order.isPriority,
            status: order.status,
            paymentStatus: order.paymentStatus,
            paymentMethod: order.paymentMethod || null,
            totalCost: order.totalCost,
            estimatedCompletion: order.estimatedCompletion?.toISOString() || null,
            createdAt: order.createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: order.updatedAt?.toISOString() || new Date().toISOString(),
            items: order.items?.map((item: any) => ({
                serviceType: item.serviceType,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                subtotal: item.subtotal,
            })) || [],
        };

        await db.ref(`orders/${order.id}`).set(orderData);
        console.log(`Firebase: Synced order ${order.orderId}`);
    } catch (error) {
        console.error(`Firebase: Failed to sync order ${order.orderId}:`, error);
    }
}

// Sync user to Firebase Realtime Database
export async function syncUser(user: any): Promise<void> {
    const db = getDatabase();
    if (!db) return;

    try {
        const userData = {
            phone: user.phone,
            sapId: user.sapId || null,
            rollNo: user.rollNo || null,
            bedNumber: user.bedNumber || null,
            name: user.name || null,
            role: user.role,
            createdAt: user.createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: user.updatedAt?.toISOString() || new Date().toISOString(),
        };

        await db.ref(`users/${user.id}`).set(userData);
        console.log(`Firebase: Synced user ${user.phone}`);
    } catch (error) {
        console.error(`Firebase: Failed to sync user ${user.phone}:`, error);
    }
}

// Sync pricing to Firebase Realtime Database
export async function syncPricing(pricing: any): Promise<void> {
    const db = getDatabase();
    if (!db) return;

    try {
        const pricingData = {
            wash: pricing.wash,
            iron: pricing.iron,
            washIron: pricing.washIron,
            dryCleanSmall: pricing.dryCleanSmall,
            dryCleanLarge: pricing.dryCleanLarge,
            priorityExtra: pricing.priorityExtra,
            estimatedHours: pricing.estimatedHours,
            updatedAt: pricing.updatedAt?.toISOString() || new Date().toISOString(),
        };

        await db.ref('pricing').set(pricingData);
        console.log('Firebase: Synced pricing');
    } catch (error) {
        console.error('Firebase: Failed to sync pricing:', error);
    }
}

// Delete order from Firebase
export async function deleteOrderFromFirebase(orderId: string): Promise<void> {
    const db = getDatabase();
    if (!db) return;

    try {
        await db.ref(`orders/${orderId}`).remove();
        console.log(`Firebase: Deleted order ${orderId}`);
    } catch (error) {
        console.error(`Firebase: Failed to delete order ${orderId}:`, error);
    }
}
