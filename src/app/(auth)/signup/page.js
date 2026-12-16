'use client';
import { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, collection, addDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function SignupPage() {
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('PARENT'); // "PARENT" or "TEACHER"
    const [joinType, setJoinType] = useState('CREATE'); // 'CREATE' or 'JOIN'
    const [householdName, setHouseholdName] = useState('');
    const [householdCode, setHouseholdCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleSignup = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const timestamp = new Date().toISOString();
            // 📍 1. Register User in Auth FIRST (this instantly logs them in!)
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            let householdId = null;

            // 📍 2. Now authenticated, creating the Household will succeed!
            if (role === 'PARENT') {
                if (joinType === 'CREATE') {
                    const householdRef = await addDoc(collection(db, 'households'), {
                        name: householdName,
                        subscriptionTier: 'no_cost_trial',
                        createdAt: new Date().toISOString()
                    });
                    householdId = householdRef.id;
                } else {
                    const hDoc = await getDoc(doc(db, 'households', householdCode));
                    if (!hDoc.exists()) {
                        throw new Error('Invalid Household Code! Please check with your household manager.');
                    }
                    householdId = hDoc.id;
                }
            }

            // 3. Create profile document (saves custom Parent or Teacher role!)
            const userRef = doc(db, 'users', user.uid);

            await setDoc(userRef, {
                uid: user.uid,
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                email: email,
                role: role, // Dynamically saves "PARENT" or "TEACHER"!
                householdId: householdId, // Linked for parents, null for teachers
                createdAt: timestamp
            });

            router.push('/dashboard');
        } catch (err) {
            setError(err.message.replace('Firebase: ', ''));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6 font-sans">
            <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 font-serif">Create Account</h2>
                <p className="text-sm text-gray-500 mt-1">Register your Cox Academy account</p>
            </div>

            {error && <div className="p-3 bg-peach-light text-peach-dark rounded-lg text-sm text-center">{error}</div>}

            <form onSubmit={handleSignup} className="space-y-4">
                {/* Role Selector */}
                <div>
                    <label className="block text-sm font-semibold text-dusty-dark">I am registering as a...</label>
                    <select
                        value={role}
                        onChange={(e) => { setRole(e.target.value); setError(''); }}
                        className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm bg-white focus:ring-dusty-medium"
                    >
                        <option value="PARENT">Parent / Guardian</option>
                        <option value="TEACHER">Independent Teacher / Tutor</option>
                    </select>
                </div>

                {/* Dynamically show Household Options ONLY if they are a Parent! */}
                {role === 'PARENT' && (
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-semibold text-dusty-dark">Household Option</label>
                            <select
                                value={joinType}
                                onChange={(e) => { setJoinType(e.target.value); setError(''); }}
                                className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm bg-white focus:ring-dusty-medium"
                            >
                                <option value="CREATE">Create a New Household / Academy</option>
                                <option value="JOIN">Join an Existing Household / Academy</option>
                            </select>
                        </div>

                        {joinType === 'CREATE' ? (
                            <div>
                                <label className="block text-sm font-semibold text-dusty-dark">Household / School Name</label>
                                <input type="text" required placeholder="e.g. Cox Academy" value={householdName} onChange={(e) => setHouseholdName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                            </div>
                        ) : (
                            <div>
                                <label className="block text-sm font-semibold text-dusty-dark">Enter Household Code (ID)</label>
                                <input type="text" required placeholder="e.g. f81d4fae-7dec-11d0-..." value={householdCode} onChange={(e) => setHouseholdCode(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium font-mono" />
                            </div>
                        )}
                    </div>
                )}

                <div>
                    <label className="block text-sm font-semibold text-dusty-dark">First Name</label>
                    <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-dusty-dark">Last Name</label>
                    <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-dusty-dark">Email Address</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-dusty-dark">Password</label>
                    <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                </div>

                <button type="submit" disabled={loading} className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-dusty-medium to-peach-medium hover:from-dusty-dark hover:to-peach-dark rounded-lg shadow-md transition disabled:opacity-50">
                    {loading ? 'Registering...' : 'Sign Up'}
                </button>
            </form>

            <p className="text-center text-sm text-gray-500">Already registered? <Link href="/login" className="font-semibold text-dusty-medium hover:text-dusty-dark">Sign in</Link></p>
        </div>
    );
}
