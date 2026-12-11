'use client';
import { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, getDoc, updateDoc, query, where } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../../../lib/firebase';
import AssignmentBuilder from '../../../components/parent/AssignmentBuilder';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ParentPortal() {
    const [activeMenu, setActiveMenu] = useState('Home');
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [pin, setPin] = useState('');
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [household, setHousehold] = useState(null);
    const [user, setUser] = useState(null);
    const [showPinPrompt, setShowPinPrompt] = useState(false);
    const [newPin, setNewPin] = useState('');
    const [showCreateClass, setShowCreateClass] = useState(false);
    const [showAssignmentBuilder, setShowAssignmentBuilder] = useState(false);

    // Form States
    const [studentName, setStudentName] = useState('');
    const [gradeLevel, setGradeLevel] = useState('Kindergarten');
    const [className, setClassName] = useState('');
    const [subject, setSubject] = useState('Math');
    const [classColor, setClassColor] = useState('#6082b6');
    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [selectedDays, setSelectedDays] = useState([]);
    const [householdName, setHouseholdName] = useState('');
    const [parentPin, setParentPin] = useState('');
    const [selectedStudentForPin, setSelectedStudentForPin] = useState(null);
    const [tempStudentPin, setTempStudentPin] = useState('');

    const router = useRouter();
    const menuItems = ['Home', 'Students', 'Classes', 'Assignments', 'Gradebook', 'Attendance', 'Scheduler', 'Settings'];
    const grades = ['Kindergarten', ...Array.from({ length: 12 }, (_, i) => `${i + 1}th Grade`)];
    const colors = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const pickerColors = ['#6082b6', '#f8a488', '#df8a69', '#10B981', '#EC4899', '#F59E0B'];

    useEffect(() => {
        setIsUnlocked(sessionStorage.getItem('parent_unlocked') === 'true');
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                const uDoc = await getDoc(doc(db, 'users', currentUser.uid));
                if (uDoc.exists()) {
                    const uData = uDoc.data();
                    setUser(uData);

                    if (uData.householdId) {
                        const hDoc = await getDoc(doc(db, 'households', uData.householdId));
                        if (hDoc.exists()) {
                            setHousehold({ id: hDoc.id, ...hDoc.data() });
                            setHouseholdName(hDoc.data().name);
                            const hasNoPin = !hDoc.data().parentPin;
                            const dismissedBefore = sessionStorage.getItem('dismissed_pin_prompt') === 'true';
                            if (hasNoPin && !dismissedBefore) {
                                setShowPinPrompt(true);
                            }
                        }

                        const sQ = query(
                            collection(db, 'users'),
                            where('householdId', '==', uData.householdId),
                            where('role', '==', 'STUDENT')
                        );
                        const sSnap = await getDocs(sQ);
                        setStudents(sSnap.docs.map(d => ({ id: d.id, ...d.data() }))
                        );

                        const cQ = query(
                            collection(db, 'classes'),
                            where('householdId', '==', uData.householdId));
                        const cSnap = await getDocs(cQ);
                        setClasses(cSnap.docs.map(d => ({ id: d.id, ...d.data() })));

                        const aQ = query(
                            collection(db, 'assignments'),
                            where('householdId', '==', uData.householdId)
                        );
                        const aSnap = await getDocs(aQ);
                        setAssignments(aSnap.docs.map(d => ({ id: d.id, ...d.data() })));
                    }
                }
            }
        });
        return () => unsubscribe();
    }, []);

    const handleVerifyPin = (e) => {
        e.preventDefault();
        if (pin === (household?.parentPin || '1234')) {
            sessionStorage.setItem('parent_unlocked', 'true');
            setIsUnlocked(true);
        } else alert('Incorrect PIN!');
    };

    const handleLogout = async () => {
        await signOut(auth);
        sessionStorage.removeItem('parent_unlocked');
        router.push('/login');
    };

    const handleAddStudent = async (e) => {
        e.preventDefault();
        const data = { name: studentName, role: 'STUDENT', gradeLevel, isAdmin: false, householdId: user.householdId };
        const ref = await addDoc(collection(db, 'users'), data);
        setStudents([...students, { id: ref.id, ...data }]);
        setStudentName('');
    };

    const handleDayToggle = (day) => selectedDays.includes(day) ? setSelectedDays(selectedDays.filter(d => d !== day)) : setSelectedDays([...selectedDays, day]);

    const handleCreateClass = async (e) => {
        e.preventDefault();
        const data = { name: className, subject, color: classColor, householdId: user.householdId, startTime: startTime || null, endTime: endTime || null, days: selectedDays.length > 0 ? selectedDays : null };
        const ref = await addDoc(collection(db, 'classes'), data);
        setClasses([...classes, { id: ref.id, ...data }]);
        setClassName('');
        setStartTime('');
        setEndTime('');
        setSelectedDays([]);
        setShowCreateClass(false);
    };

    const handleUpdateSettings = async (e) => {
        e.preventDefault();
        const data = { name: householdName };
        if (parentPin.length === 4) data.parentPin = parentPin;
        await updateDoc(doc(db, 'households', user.householdId), data);
        setHousehold({ ...household, ...data });
        setParentPin('');
        alert('Saved!');
    };

    const handleSavePin = async (e) => {
        e.preventDefault();
        if (newPin.length === 4) {
            await updateDoc(doc(db, 'households', user.householdId), { parentPin: newPin });
            setHousehold({ ...household, parentPin: newPin });
            setShowPinPrompt(false);
            alert('PIN saved!');
        };

        const handleUpdateStudentPin = async (e) => {
            e.preventDefault();
            const studentRef = doc(db, 'users', selectedStudentForPin.id);

            const updatedPin = tempStudentPin.length === 4 ? tempStudentPin : null;

            await updateDoc(studentRef, { pin: updatedPin });
            setStudents(students.map(s => s.id === selectedStudentForPin.id ? { ...s, pin: updatedPin } : s));
            setSelectedStudentForPin(null);
            alert('Student PIN updated!');
        };

        if (!isUnlocked) {
            return (
                <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-6 text-center">
                    <form
                        onSubmit={handleVerifyPin}
                        className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/20 shadow-md max-w-sm w-full space-y-4">

                        <span className="text-4xl">🔐</span>
                        <h2 className="text-2xl font-bold text-dusty-dark font-serif">Parent Verification</h2>
                        <p className="text-sm text-gray-500">Enter your 4-digit PIN to access Parent Portal.</p>
                        <input type="password" maxLength={4} required placeholder="••••" value={pin} onChange={(e) => setPin(e.target.value)} className="w-full text-center text-2xl tracking-widest px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg focus:ring-dusty-medium" />
                        <button type="submit" className="w-full py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white font-semibold rounded-lg">Verify PIN</button>
                    </form>
                </div>
            );
        }

        return (
            <div className="flex min-h-screen bg-ivory font-sans">
                <aside className="hidden md:flex flex-col justify-between w-64 bg-ivory-pure border-r border-dusty-light/20 p-6">
                    <div className="space-y-8">
                        <div>
                            <h1 className="text-2xl font-black text-dusty-dark font-serif">{household?.name || 'Cox Academy'}</h1>
                            <p className="text-xs text-dusty-medium mt-1 uppercase tracking-wider font-semibold">Parent Portal</p>
                        </div>
                        <nav className="space-y-1">
                            {menuItems.map(item => (
                                <button
                                    key={item}
                                    onClick={() =>
                                        setActiveMenu(item)}
                                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center space-x-3 ${activeMenu === item ? 'bg-dusty-medium text-white shadow-sm' : 'text-dusty-medium hover:bg-ivory'}`}
                                >
                                    <span>{item === 'Home' ? '🏡' : item === 'Students' ? '👥' : item === 'Classes' ? '📚' : item === 'Assignments' ? '📝' : item === 'Gradebook' ? '📊' : item === 'Attendance' ? '📅' : item === 'Scheduler' ? '🗓️' : '⚙️'}</span>
                                    <span>{item}</span>
                                </button>
                            ))}
                        </nav>
                    </div>

                    {/* Sidebar Footer Controls */}
                    <div className="space-y-3 pt-6 border-t border-dusty-light/10">
                        <Link
                            href="/dashboard"
                            className="w-full py-2.5 bg-ivory border border-dusty-light/20 text-dusty-dark text-sm font-semibold rounded-xl hover:bg-ivory-pure transition flex items-center justify-center"
                        >
                            Back to Dashboard
                        </Link>
                        <button onClick={handleLogout} className="w-full py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-xl transition">
                            Log Out
                        </button>
                    </div>
                </aside>

                <main className="flex-1 p-6 md:p-12 overflow-y-auto space-y-6">
                    <div className="border-b border-dusty-light/10 pb-4">
                        <h2 className="text-3xl font-bold text-dusty-dark font-serif">{activeMenu}</h2>
                    </div>

                    {activeMenu === 'Home' && (
                        <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/20 shadow-sm space-y-4">
                            <h3 className="text-xl font-bold text-dusty-dark font-serif">Parent Command Center</h3>
                            <p className="text-gray-600 text-sm leading-relaxed font-sans">Use the sidebar to configure your homeschool [1].</p>
                        </div>
                    )}

                    {activeMenu === 'Students' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif mb-4">Active Students</h3>
                                {students.length === 0 ? <p className="text-gray-400 text-sm">No students registered.</p> : (
                                    <div className="space-y-3">
                                        {students.map(std => (
                                            <div key={std.id} className="p-4 bg-ivory rounded-xl flex justify-between items-center border border-dusty-light/10">
                                                <span className="font-semibold text-gray-700">{std.name}</span>
                                                <span className="text-xs bg-peach-light text-peach-dark px-3 py-1 rounded-full font-bold">{std.gradeLevel}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif mb-4">Add Student</h3>
                                <form
                                    onSubmit={handleAddStudent}
                                    className="space-y-4"
                                >
                                    <div>
                                        <label className="block text-sm font-semibold text-dusty-dark">Student Name</label>
                                        <input
                                            type="text"
                                            required value={studentName}
                                            onChange={(e) =>
                                                setStudentName(e.target.value)}
                                            className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-dusty-dark">Grade Level</label>
                                        <select
                                            value={gradeLevel}
                                            onChange={(e) =>
                                                setGradeLevel(e.target.value)}
                                            className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium bg-white">
                                            {grades.map(g => (<option key={g}>{g}</option>))}
                                        </select>
                                    </div>
                                    <button
                                        type="submit"
                                        className="w-full py-2.5 bg-gradient-to-r from-dusty-medium to-peach-medium text-white font-semibold rounded-lg shadow-md transition"
                                    >
                                        Add Student
                                    </button>
                                    <button
                                        onClick={() => {
                                            setSelectedStudentForPin(std); setTempStudentPin(std.pin || '');
                                        }}
                                        className="text-xs text-dusty-medium hover:text-dusty-dark">
                                        🔑 {std.pin ? 'Edit PIN' : 'Set PIN'}
                                    </button>
                                </form>
                            </div>
                        </div>
                    )}

                    {activeMenu === 'Classes' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif">Current Classes</h3>
                                <button
                                    onClick={() =>
                                        setShowCreateClass(true)}
                                    className="px-5 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-xl shadow-sm transition"
                                >
                                    + Create a Class
                                </button>
                            </div>
                            {classes.length === 0 ? <p className="text-gray-400 text-sm">No classes created. Click the button above to add one!</p> : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {classes.map(cls => (
                                        <div
                                            key={cls.id}
                                            style={{ borderTopColor: cls.color }}
                                            className="border-t-4 bg-ivory-pure p-6 rounded-2xl border border-dusty-light/15 shadow-sm flex flex-col justify-between">
                                            <div>
                                                <span className="font-bold text-gray-800 text-lg block">{cls.name}</span>
                                                <span className="text-xs text-dusty-medium font-bold uppercase tracking-wider">{cls.subject}</span>
                                            </div>
                                            {cls.startTime && <p className="text-xs text-gray-400 mt-2">🕒 {cls.startTime} - {cls.endTime} {cls.days ? `(${cls.days.join(', ')})` : ''}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {showCreateClass && (
                                <div className="fixed inset-0 bg-dusty-dark/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                                    <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/30 shadow-xl max-w-md w-full space-y-4 max-h-[90vh] overflow-y-auto">
                                        <div className="flex justify-between items-center border-b border-dusty-light/10 pb-3">
                                            <h3 className="text-xl font-bold text-dusty-dark font-serif">Create Class</h3>
                                            <button
                                                onClick={() =>
                                                    setShowCreateClass(false)}
                                                className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;
                                            </button>
                                        </div>
                                        <form
                                            onSubmit={handleCreateClass}
                                            className="space-y-4 text-left"
                                        >
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Class Name</label>
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="e.g. Algebra 101"
                                                    value={className}
                                                    onChange={(e) => setClassName(e.target.value)}
                                                    className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Subject</label>
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="e.g. Math"
                                                    value={subject}
                                                    onChange={(e) =>
                                                        setSubject(e.target.value)}
                                                    className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-semibold text-dusty-dark">Start Time</label>
                                                    <input
                                                        type="time"
                                                        value={startTime}
                                                        onChange={(e) =>
                                                            setStartTime(e.target.value)}
                                                        className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm text-gray-600" />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-semibold text-dusty-dark">End Time</label>
                                                    <input
                                                        type="time"
                                                        value={endTime}
                                                        onChange={(e) =>
                                                            setEndTime(e.target.value)}
                                                        className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm text-gray-600" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Class Days</label>
                                                <div className="flex space-x-2 mt-2">
                                                    {colors.map(d => (
                                                        <button
                                                            type="button"
                                                            key={d} onClick={() =>
                                                                handleDayToggle(d)}
                                                            className={`flex-1 py-2 text-xs font-bold rounded-lg border transition ${selectedDays.includes(d) ? 'bg-dusty-medium text-white border-dusty-dark shadow-sm' : 'bg-ivory border-dusty-light/30 text-dusty-medium'}`}>{d}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Color</label>
                                                <div className="flex items-center space-x-3 mt-1.5">
                                                    <input
                                                        type="color"
                                                        value={classColor}
                                                        onChange={(e) =>
                                                            setClassColor(e.target.value)}
                                                        className="w-12 h-10 border border-dusty-light/30 rounded-lg cursor-pointer bg-white" />
                                                    <span className="text-xs font-mono text-gray-500 uppercase">{classColor}</span>
                                                </div>
                                            </div>
                                            <div className="flex space-x-3 pt-2">
                                                <button type="button"
                                                    onClick={() =>
                                                        setShowCreateClass(false)}
                                                    className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition"
                                                >
                                                    Cancel
                                                </button>
                                                <button type="submit" className="w-1/2 py-2.5 bg-gradient-to-r from-dusty-medium to-peach-medium text-white font-semibold rounded-lg shadow-md transition">Create Class</button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeMenu === 'Assignments' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif">Active Assignments</h3>
                                <button
                                    onClick={() =>
                                        setShowAssignmentBuilder(true)}
                                    className="px-5 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-xl shadow-sm transition">+ Create Advanced Assignment / Test</button>
                            </div>
                            {assignments.length === 0 ? <p className="text-gray-400 text-sm">No assignments created yet.</p> : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {assignments.map(asm => {
                                        const cls = classes.find(c => c.id === asm.classId);
                                        return (
                                            <div key={asm.id} style={{ borderTopColor: cls?.color || '#6082b6' }} className="border-t-4 bg-ivory-pure p-6 rounded-2xl border border-dusty-light/15 shadow-sm space-y-2 flex flex-col justify-between">
                                                <div>
                                                    <span className="font-bold text-gray-800 text-lg block">{asm.title}</span>
                                                    <span className="text-xs text-dusty-medium font-bold uppercase tracking-wider">{cls?.name || 'Class'}</span>
                                                </div>
                                                <p className="text-xs text-gray-400 mt-2">📅 Due: {asm.dueDate} | Type: {asm.type}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            {showAssignmentBuilder && (
                                <AssignmentBuilder classes={classes} householdId={user?.householdId} onClose={() => setShowAssignmentBuilder(false)} onSave={(newAsm) => { setAssignments([...assignments, newAsm]); setShowAssignmentBuilder(false); alert('Assignment created!'); }} />
                            )}
                        </div>
                    )}

                    {['Gradebook', 'Attendance', 'Scheduler'].includes(activeMenu) && (
                        <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/20 shadow-sm text-center py-16 space-y-3">
                            <span className="text-4xl">{activeMenu === 'Gradebook' ? '📊' : activeMenu === 'Attendance' ? '📅' : '🗓️'}</span>
                            <h3 className="text-xl font-bold text-dusty-dark font-serif">{activeMenu} Section</h3>
                            <p className="text-sm text-gray-500 max-w-sm mx-auto font-sans">Under construction [1, 2]!</p>
                        </div>
                    )}

                    {activeMenu === 'Settings' && (
                        <div className="max-w-md mx-auto bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-6 text-left">
                            <h2 className="text-xl font-bold text-dusty-dark font-serif">Academy Settings</h2>
                            {/* 1. Copy Household Code (ID) */}
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-dusty-dark">Household Code (For Joining Members)</label>
                                <div className="flex space-x-2">
                                    <input type="text" readOnly value={user?.householdId || ''} className="flex-1 px-3 py-2 bg-ivory border border-dusty-light/20 rounded-lg text-sm font-mono text-gray-500 focus: outline-none" />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (user?.householdId) {
                                                navigator.clipboard.writeText(user.householdId);
                                                alert('Code copied to clipboard!');
                                            } else {
                                                alert('Please wait, your household code is still loading!');
                                            }
                                        }}
                                        className="px-3 py-2 bg-dusty-medium hover:bg-dusty-dark text-white text-xs font-semibold rounded-lg transition">
                                        Copy
                                    </button>
                                </div>
                            </div>

                            <form
                                onSubmit={handleUpdateSettings}
                                className="space-y-4">

                                {/* 2. Edit Household Name */}
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Household Name</label>
                                    <input
                                        type="text"
                                        required value={householdName}
                                        onChange={(e) => setHouseholdName(e.target.value)}
                                        className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                </div>

                                {/* 3. Subscription Tier Placeholder */}
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Subscription Plan</label>
                                    <div className="flex justify-between items-center mt-1 p-2.5 bg-ivory border border-dusty-light/10 rounded-lg">
                                        <span className="text-sm font-semibold text-gray-500 uppercase">No-Cost Trial</span>
                                        <button type="button" onClick={() => alert('Stripe Billing Coming Soon!')} className="px-3 py-1 bg-peach-medium hover:bg-peach-dark text-white text-xs font-bold rounded-lg transition">Upgrade</button>
                                    </div>
                                </div>

                                {/* 4. Change Portal PIN */}
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Change Portal PIN (4 Digits)</label>
                                    <input type="password" maxLength={4} placeholder="e.g. 5678" value={parentPin} onChange={(e) => setParentPin(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                </div>

                                <button
                                    type="submit"
                                    className="w-full py-2.5 bg-dusty-medium text-white font-semibold rounded-lg transition">Save Changes</button>
                            </form>
                        </div>
                    )}
                </main>

                {showPinPrompt && (
                    <div className="fixed inset-0 bg-dusty-dark/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                        <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/30 shadow-xl max-w-sm w-full text-center space-y-4">
                            <span className="text-4xl">🛡️</span>
                            <h3 className="text-2xl font-bold text-dusty-dark font-serif">Secure Your Academy</h3>
                            <p className="text-sm text-gray-500">Set a 4-digit Parent PIN.</p>
                            <form onSubmit={handleSavePin} className="space-y-4">
                                <input type="password" maxLength={4} required placeholder="••••" value={newPin} onChange={(e) => setNewPin(e.target.value)} className="w-full text-center text-2xl tracking-widest px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg focus:ring-dusty-medium" />
                                <div className="flex space-x-3">
                                    <button type="button"
                                        onClick={() => {
                                            sessionStorage.setItem('dismissed_pin_prompt', 'true');
                                            setShowPinPrompt(false);
                                        }}
                                        className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition"
                                    >
                                        Not Now
                                    </button>
                                    <button
                                        type="submit"
                                        className="w-1/2 py-2.5 bg-dusty-medium text-white text-sm font-semibold rounded-lg transition"
                                    >
                                        Save PIN
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        );
    }
