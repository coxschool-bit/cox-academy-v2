'use client';
import { useState, useEffect } from 'react';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../lib/firebase'; // Point to your firebase.js
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminDashboard() {
    const [profile, setProfile] = useState(null);
    const [householdsCount, setHouseholdsCount] = useState(0);
    const [usersCount, setUsersCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const uDoc = await getDoc(doc(db, 'users', user.uid));

                const uData = uDoc.data();
                const isAdmin = uData?.isAdmin ?? false;

                // 📍 Secure: Verify the logged-in user is an Admin via their boolean flag!
                if (uDoc.exists() && isAdmin === true) {
                    setProfile(uDoc.data());

                    // Global platform queries (Bypasses householdId to count global records)
                    const hSnap = await getDocs(collection(db, 'households'));
                    setHouseholdsCount(hSnap.size);

                    const uSnap = await getDocs(collection(db, 'users'));
                    setUsersCount(uSnap.size);
                } else {
                    router.push('/dashboard'); // Redirect non-admins out immediately
                }
            } else {
                router.push('/login');
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const handleLogout = async () => {
        await signOut(auth);
        sessionStorage.removeItem('parent_unlocked');
        router.push('/login');
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-ivory flex items-center justify-center">
                <p className="text-dusty-medium animate-pulse font-semibold">Loading Admin Console...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-ivory p-6 md:p-12 space-y-8 font-sans">
            {/* Header */}
            <div className="flex justify-between items-center border-b border-dusty-light/20 pb-6">
                <div>
                    <h1 className="text-3xl font-black text-dusty-dark font-serif">Platform Admin</h1>
                    <p className="text-dusty-medium mt-1">Ecosystem metrics for {profile?.name}</p>
                </div>
                <div className="flex space-x-3">
                    <button onClick={handleLogout} className="px-4 py-2 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-xl transition">
                        Log Out
                    </button>
                    <Link href="/dashboard" className="px-6 py-2 bg-ivory-pure border border-dusty-light/20 text-dusty-dark text-sm font-semibold rounded-xl hover:bg-ivory transition">
                        Dashboard
                    </Link>
                </div>
            </div>

            {/* Global Analytics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm text-center">
                    <span className="text-4xl">🏡</span>
                    <h3 className="text-xl font-bold text-dusty-dark font-serif mt-2">Total Registered Academies</h3>
                    <p className="text-3xl font-black text-peach-dark mt-2">{householdsCount}</p>
                </div>
                <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm text-center">
                    <span className="text-4xl">👥</span>
                    <h3 className="text-xl font-bold text-dusty-dark font-serif mt-2">Total Active Users</h3>
                    <p className="text-3xl font-black text-peach-dark mt-2">{usersCount}</p>
                </div>
            </div>
        </div>
    );
}
