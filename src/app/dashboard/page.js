'use client';
import { useState, useEffect } from 'react';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../../lib/firebase'; // Point to your firebase.js
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function DashboardPage() {
    const [profile, setProfile] = useState(null);
    const [household, setHousehold] = useState(null);
    const [students, setStudents] = useState([]);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const uDoc = await getDoc(doc(db, 'users', user.uid));
                if (uDoc.exists()) {
                    const uData = uDoc.data();
                    const userRole = uData?.role ?? 'PARENT';
                    const householdId = uData?.householdId ?? null;

                    // 📍 1. Smart Redirect: If user is a student, route them to their dashboard!
                    if (userRole === 'STUDENT') {
                        router.push('/dashboard/student');
                        return;
                    }

                    // 📍 2. Smart Redirect: If user is an ADMIN, route them straight to /admin!
                    if (uData?.role === 'ADMIN') {
                        router.push('/admin');
                        return;
                    }

                    setProfile(uData);

                    // 📍 3. Only query household data if a valid ID exists (Defensive Check!)
                    if (householdId) {
                        const hDoc = await getDoc(doc(db, 'households', householdId));
                        if (hDoc.exists()) setHousehold(hDoc.data());

                        const sQ = query(collection(db, 'users'), where('householdId', '==', householdId), where('role', '==', 'STUDENT'));
                        const sSnap = await getDocs(sQ);
                        setStudents(sSnap.docs.map(d => ({ id: d.id, ...d.data() })));
                    }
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
                <p className="text-dusty-medium animate-pulse font-semibold">Loading Cox Academy...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-ivory p-6 md:p-12 space-y-8 font-sans">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center border-b border-dusty-light/20 pb-6">
                <div>
                    <h1 className="text-3xl font-black text-dusty-dark font-serif">{household?.name || 'Cox Academy'}</h1>
                    <p className="text-dusty-medium mt-1">Welcome back, {profile?.name}!</p>
                </div>
                <div className="flex space-x-3 mt-4 sm:mt-0 items-center">
                    {profile?.isAdmin && (
                        <Link href="/admin" className="px-4 py-2 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-xl transition">⚙️ Admin Console</Link>
                    )}
                    <button onClick={handleLogout} className="px-4 py-2 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-xl transition">Log Out</button>
                    <Link href="/dashboard/parent?tab=settings" className="px-3.5 py-2 bg-ivory-pure border border-dusty-light/20 text-xl rounded-xl hover:bg-ivory transition shadow-sm">⚙️</Link>
                    <Link href="/dashboard/parent" className="px-6 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-xl shadow-sm transition">Open Parent Portal</Link>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Clickable Student Portals */}
                <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-4">
                    <h2 className="text-xl font-bold text-dusty-dark font-serif">Student Portals</h2>
                    {students.length === 0 ? (
                        <p className="text-gray-400 text-sm">No students registered yet. Go to your Parent Portal to add one!</p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {students.map(std => (
                                <Link
                                    href={`/student/${std.id}`}
                                    key={std.id}
                                    className="p-5 bg-ivory hover:bg-peach-light/30 border border-dusty-light/10 hover:border-peach-medium rounded-xl flex flex-col justify-between transition group transform hover:-translate-y-0.5"
                                >
                                    <div className="space-y-1">
                                        <span className="font-bold text-gray-800 group-hover:text-peach-dark block">{std.name}</span>
                                        <span className="text-xs text-gray-400 block">{std.gradeLevel}</span>
                                    </div>
                                    <span className="text-xs text-dusty-medium font-bold mt-4 block">Open Student Portal ➔</span>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* Tasks Widget */}
                <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm">
                    <h2 className="text-xl font-bold text-dusty-dark font-serif mb-4">Today's Tasks</h2>
                    <div className="flex flex-col items-center justify-center p-8 bg-ivory rounded-xl border border-dusty-light/10 text-center">
                        <span className="text-2xl mb-2">🎉</span>
                        <p className="text-sm font-semibold text-dusty-medium font-sans">All caught up!</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
