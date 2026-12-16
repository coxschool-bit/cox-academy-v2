'use client';
import { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, getDoc, updateDoc, query, where } from 'firebase/firestore';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../../../lib/firebase';
import AssignmentBuilder from '../../../components/parent/AssignmentBuilder';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AnnouncementBanner from '../../../components/AnnouncementBanner';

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
    const [selectedStudentForPin, setSelectedStudentForPin] = useState(null);
    const [tempStudentPin, setTempStudentPin] = useState('');
    const [viewingStudent, setViewingStudent] = useState(null);
    const [newNote, setNewNote] = useState('');
    const [studentEnrollments, setStudentEnrollments] = useState([]);
    const [studentSubmissions, setStudentSubmissions] = useState([]);
    const [attendanceRecords, setAttandanceRecords] = useState([]);
    const [enrollStudentId, setEnrollStudentId] = useState('');
    const [editingClass, setEditingClass] = useState(null);
    const [events, setEvents] = useState([]);
    const [submissions, setSubmissions] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [loading, setLoading] = useState(true);

    // Form States (Compressed to save space)
    const [studentFirstName, setStudentFirstName] = useState(''),
        [studentLastName, setStudentLastName] = useState(''),
        [gradeLevel, setGradeLevel] = useState('Kindergarten'),
        [className, setClassName] = useState(''),
        [subject, setSubject] = useState('Math'),
        [classColor, setClassColor] = useState('#6082b6'),
        [startTime, setStartTime] = useState(''),
        [endTime, setEndTime] = useState(''),
        [selectedDays, setSelectedDays] = useState([]),
        [householdName, setHouseholdName] = useState(''),
        [parentPin, setParentPin] = useState('');

    const router = useRouter();
    const menuItems = ['Home', 'Students', 'Classes', 'Assignments', 'Gradebook', 'Attendance', 'Scheduler', 'Settings'];
    const grades = ['Kindergarten', ...Array.from({ length: 12 }, (_, i) => `${i + 1}th Grade`)];
    const colors = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const pickerColors = ['#6082b6', '#f8a488', '#df8a69', '#10B981', '#EC4899', '#F59E0B'];

    useEffect(() => {
        setLoading(true);
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                const uDoc = await getDoc(doc(db, 'users', currentUser.uid));
                if (uDoc.exists()) {
                    const uData = uDoc.data();
                    setUser(uData);

                    const isSavedUnlocked = sessionStorage.getItem('parent_unlocked') === 'true';
                    setIsUnlocked(isSavedUnlocked);

                    if (uData.householdId) {
                        const hDoc = await getDoc(doc(db, 'households', uData.householdId));
                        if (hDoc.exists()) {
                            setHousehold({ id: hDoc.id, ...hDoc.data() });
                            setHouseholdName(hDoc.data().name);
                            const hasNoPin = !hDoc.data().parentPin;
                            const dismissedBefore = sessionStorage.getItem('dismissed_pin_prompt') === 'true';
                            if (hasNoPin && !dismissedBefore) setShowPinPrompt(true);
                        }
                        const sQ = query(collection(db, 'users'), where('householdId', '==', uData.householdId), where('role', '==', 'STUDENT'));
                        const sSnap = await getDocs(sQ);
                        setStudents(sSnap.docs.map(d => ({ id: d.id, ...d.data() })));

                        const cQ = query(collection(db, 'classes'), where('householdId', '==', uData.householdId));
                        const cSnap = await getDocs(cQ);
                        setClasses(cSnap.docs.map(d => ({ id: d.id, ...d.data() })));

                        const aQ = query(collection(db, 'assignments'), where('householdId', '==', uData.householdId));
                        const aSnap = await getDocs(aQ);
                        setAssignments(aSnap.docs.map(d => ({ id: d.id, ...d.data() })));
                        // Fetch submissions & events on mount
                        const subQuery = query(collection(db, 'submissions'), where('householdId', '==', uData.householdId));
                        const subSnap = await getDocs(subQuery);
                        setSubmissions(subSnap.docs.map(d => ({ id: d.id, ...d.data() })));

                        const evQuery = query(collection(db, 'events'), where('householdId', '==', uData.householdId));
                        const evSnap = await getDocs(evQuery);
                        setEvents(evSnap.docs.map(d => ({ id: d.id, ...d.data() })));
                    }
                    setLoading(false);
                } else {
                    router.push('/signup');
                    setLoading(false);
                }
            } else {
                router.push('/login');
                setLoading(false);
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

        if (!user) {
            alert("Your profile data is still loading. Please try again in a second!");
            return;
        }

        const data = {
            firstName: studentFirstName.trim(),
            lastName: studentLastName.trim(),
            role: 'STUDENT',
            gradeLevel,
            householdId: user?.householdId
        };

        try {
            const ref = await addDoc(collection(db, 'users'), data);
            setStudents([...students, { id: ref.id, ...data }]);
            setStudentFirstName('');
            setStudentLastName('');
        } catch (error) {
            console.error("Error adding student:", error);
            alert("Failed to add student. Please check your connection.");
        }
    };

    const handleDayToggle = (day) => selectedDays.includes(day) ? setSelectedDays(selectedDays.filter(d => d !== day)) : setSelectedDays([...selectedDays, day]);

    const handleCreateClass = async (e) => {
        e.preventDefault();
        if (!user) {
            alert("Your profile data is still loading. Please try again in a moment.");
            return;
        }

        const data = {
            name: className,
            subject,
            color: classColor,
            startTime: startTime || null,
            endTime: endTime || null,
            days: selectedDays.length > 0 ? selectedDays : null
        };

        try {
            if (editingClass) {
                // 📍 1. Edit path: Update the existing class document in Firestore
                await updateDoc(doc(db, 'classes', editingClass.id), data);
                setClasses(classes.map(c => c.id === editingClass.id ? { ...c, ...data } : c));
            } else {
                // 📍 2. Create path: Create a new class document in Firestore
                const classRef = await addDoc(collection(db, 'classes'), {
                    ...data,
                    householdId: user?.householdId
                });

                // If a student was selected, automatically enroll them!
                if (enrollStudentId) {
                    await addDoc(collection(db, 'enrollments'), {
                        studentId: enrollStudentId,
                        classId: classRef.id,
                        householdId: user?.householdId
                    });
                }
            }

            // 📍 3. Clear all form states and reset the edit state back to null
            setClassName('');
            setStartTime('');
            setEndTime('');
            setSelectedDays([]);
            setEnrollStudentId('');
            setShowCreateClass(false);
            setEditingClass(null);
        } catch (error) {
            console.error("Error saving class:", error);
            alert("Failed to save class. PLease try again.");
        }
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
        }
    };

    const handleUpdateStudentPin = async (e) => {
        e.preventDefault();
        const updatedPin = tempStudentPin.length === 4 ? tempStudentPin : null;
        await updateDoc(doc(db, 'users', selectedStudentForPin.id), { pin: updatedPin });
        setStudents(students.map(s => s.id === selectedStudentForPin.id ? { ...s, pin: updatedPin } : s));
        setSelectedStudentForPin(null);
        setTempStudentPin('');
        alert('Student PIN saved!');
    };
    const handleOpenStudentProfile = async (std) => {
        setViewingStudent(std);

        // 1. Fetch class enrollments
        const cQ = query(collection(db, 'enrollments'), where('studentId', '==', std.id));
        const cSnap = await getDocs(cQ);
        setStudentEnrollments(cSnap.docs.map(doc => doc.data()));

        // 2. Fetch homework submissions
        const sQ = query(collection(db, 'submissions'), where('studentId', '==', std.id));
        const sSnap = await getDocs(sQ);
        setStudentSubmissions(sSnap.docs.map(doc => doc.data()));

        // 3. Fetch daily attendance logs
        const aQ = query(collection(db, 'attendance'), where('studentId', '==', std.id));
        const aSnap = await getDocs(aQ);
        setAttendanceRecords(aSnap.docs.map(doc => doc.data()));
    };

    const handleAddNote = async (e) => {
        e.preventDefault();
        const updatedNotes = [...(viewingStudent.notes || []), newNote];
        await updateDoc(doc(db, 'users', viewingStudent.id), { notes: updatedNotes });
        setViewingStudent({ ...viewingStudent, notes: updatedNotes });
        setStudents(students.map(s => s.id === viewingStudent.id ? { ...s, notes: updatedNotes } : s));
        setNewNote('');
    };

    const handleSetAttendance = (studentId, status) => {
        setAttendance({ ...attendance, [studentId]: status });
    };

    const handleQuickAttendance = async (e) => {
        e.preventDefault();
        const date = new Date().toISOString().split('T')[0];
        // Write daily attendance logs for each student to Firestore!
        for (const [studentId, status] of Object.entries(attendance)) {
            await addDoc(collection(db, 'attendance'), { studentId, status, date, householdId: user.householdId });
        }
        alert("Today's attendance submitted!");
        setAttendance({});
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-ivory flex items-center justify-center font-sans">
                <p className="text-dusty-medium animate-pulse font-semibold">Loading Parent Portal...</p>
            </div>
        );
    }

    if (!isUnlocked) {
        return (
            <div className="min-h-screen bg-ivory flex flex-col items-center justify-center p-6 text-center">
                <form onSubmit={handleVerifyPin} className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/20 shadow-md max-w-sm w-full space-y-4">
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
                            <button key={item} onClick={() => setActiveMenu(item)} className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition flex items-center space-x-3 ${activeMenu === item ? 'bg-dusty-medium text-white shadow-sm' : 'text-dusty-medium hover:bg-ivory'}`}>
                                <span>{item === 'Home' ? '🏡' : item === 'Students' ? '👥' : item === 'Classes' ? '📚' : item === 'Assignments' ? '📝' : item === 'Gradebook' ? '📊' : item === 'Attendance' ? '📅' : item === 'Scheduler' ? '🗓️' : '⚙️'}</span>
                                <span>{item}</span>
                            </button>
                        ))}
                    </nav>
                </div>
                <div className="space-y-3 pt-6 border-t border-dusty-light/10">
                    <Link href="/dashboard" className="w-full py-2.5 bg-ivory border border-dusty-light/20 text-dusty-dark text-sm font-semibold rounded-xl hover:bg-ivory-pure transition flex items-center justify-center">Back to Dashboard</Link>
                    <button onClick={handleLogout} className="w-full py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-xl transition">Log Out</button>
                </div>
            </aside>

            <main className="flex-1 p-6 md:p-12 overflow-y-auto space-y-6">
                {user?.householdId && (
                    <AnnouncementBanner householdId={user?.householdId} userRole="PARENT" />
                )}
                <div className="border-b border-dusty-light/10 pb-4">
                    <h2 className="text-3xl font-bold text-dusty-dark font-serif">{activeMenu}</h2>
                </div>

                {activeMenu === 'Home' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left font-sans">

                        {/* Column 1: Daily Tasks & Grading */}
                        <div className="space-y-6">

                            {/* 1. Today's Assignments */}
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-3">
                                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-2">
                                    <h3 className="text-lg font-bold text-dusty-dark font-serif">Due Today</h3>
                                    <button onClick={() => setActiveMenu('Assignments')} className="text-xs font-semibold text-dusty-medium hover:text-dusty-dark">Manage Assignments ➔</button>
                                </div>
                                {assignments.filter(a => a.dueDate === new Date().toISOString().split('T')[0]).length === 0 ? (
                                    <p className="text-gray-400 text-xs italic">No assignments due today.</p>
                                ) : (
                                    assignments.filter(a => a.dueDate === new Date().toISOString().split('T')[0]).map(a => (
                                        <div key={a.id} className="p-3 bg-ivory rounded-xl border border-dusty-light/5 text-sm font-semibold text-gray-700">{a.title}</div>
                                    ))
                                )}
                            </div>

                            {/* 2. Submissions / Gradebook */}
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-3">
                                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-2">
                                    <h3 className="text-lg font-bold text-dusty-dark font-serif">Submitted (Pending Grade)</h3>
                                    <button onClick={() => setActiveMenu('Gradebook')} className="text-xs font-semibold text-dusty-medium hover:text-dusty-dark">Open Gradebook ➔</button>
                                </div>
                                {submissions.filter(s => s.status === 'SUBMITTED').length === 0 ? (
                                    <p className="text-gray-400 text-xs italic">No pending submissions.</p>
                                ) : (
                                    submissions.filter(s => s.status === 'SUBMITTED').map(s => (
                                        <div key={s.id} className="p-3 bg-ivory rounded-xl border border-dusty-light/5 text-sm flex justify-between">
                                            <span className="font-semibold text-gray-700">{s.studentFirstName} {s.studentLastName} - {s.assignmentTitle}</span>
                                            <span className="text-xs bg-peach-light text-peach-dark px-2.5 py-1 rounded-full font-bold">Needs Grade</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        {/* Column 2: Attendance & Scheduler */}
                        <div className="space-y-6">
                            {/* 3. Quick Attendance */}
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-3">
                                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-2">
                                    <h3 className="text-lg font-bold text-dusty-dark font-serif">Quick Attendance</h3>
                                    <button onClick={() => setActiveMenu('Attendance')} className="text-xs font-semibold text-dusty-medium hover:text-dusty-dark">Full Logs ➔</button>
                                </div>
                                <form onSubmit={handleQuickAttendance} className="space-y-3">
                                    {students.map(s => (
                                        <div key={s.id} className="flex justify-between items-center text-sm">
                                            <span className="font-semibold text-gray-700">{s.firstName} {s.lastName}</span>
                                            <div className="flex space-x-1">
                                                {['PRESENT', 'ABSENT', 'EXCUSED'].map(st => (
                                                    <button type="button" key={st} onClick={() => handleSetAttendance(s.id, st)} className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition ${attendance[s.id] === st ? 'bg-dusty-medium text-white border-dusty-dark shadow-sm' : 'bg-ivory border-dusty-light/30 text-dusty-medium hover:bg-ivory-pure'}`}>{st[0]}</button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                    <button type="submit" className="w-full py-2 bg-dusty-medium hover:bg-dusty-dark text-white text-xs font-semibold rounded-lg transition">Submit Today's Attendance</button>
                                </form>
                            </div>

                            {/* 4. Mini Scheduler */}
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-3">
                                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-2">
                                    <h3 className="text-lg font-bold text-dusty-dark font-serif">Upcoming Events</h3>
                                    <button onClick={() => setActiveMenu('Scheduler')} className="text-xs font-semibold text-dusty-medium hover:text-dusty-dark">Full Scheduler ➔</button>
                                </div>
                                {events.length === 0 ? <p className="text-gray-400 text-xs italic">No scheduled events.</p> : (
                                    <div className="space-y-2">
                                        {events.slice(0, 3).map(ev => (
                                            <div key={ev.id} className="p-3 bg-ivory rounded-xl border border-dusty-light/5 text-xs flex justify-between font-semibold">
                                                <span className="text-gray-700">{ev.title}</span>
                                                <span className="text-dusty-medium">{ev.date}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Section: Students */}
                {activeMenu === 'Students' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
                        {/* Column 1: Active Student Cards */}
                        <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-4">
                            <h3 className="text-xl font-bold text-dusty-dark font-serif">Active Students</h3>
                            {students.length === 0 ? <p className="text-gray-400 text-sm">No students registered.</p> : (
                                <div className="space-y-3">
                                    {students.map(std => {
                                        const enrollCount = classes.filter(c => c.householdId === std.householdId).length;
                                        return (
                                            <div key={std.id} className="p-4 bg-ivory rounded-xl flex justify-between items-center border border-dusty-light/10">
                                                <div className="space-y-1">

                                                    {/* Clickable Name to open detailed profile */}
                                                    <button
                                                        onClick={() => handleOpenStudentProfile(std)}
                                                        className="font-bold text-dusty-medium hover:text-dusty-dark hover:underline text-lg text-left"
                                                    >
                                                        {std.firstName} {std.lastName}
                                                    </button>
                                                    <div className="flex space-x-3 text-xs text-gray-400">
                                                        <span>Grade: {std.gradeLevel}</span>
                                                        <span>•</span>
                                                        <span>Classes Enrolled: {enrollCount}</span>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        setSelectedStudentForPin(std); setTempStudentPin(std.pin || '');
                                                    }}
                                                    className="text-xs px-3 py-1.5 border border-dusty-light/30 rounded-lg hover:bg-ivory-pure transition"
                                                >
                                                    🔑 PIN
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Column 2: Dynamic Student Profile Detail Sheet */}
                        {viewingStudent ? (
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-6">
                                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-3">
                                    <div>
                                        <h3 className="text-2xl font-bold text-dusty-dark font-serif">{viewingStudent.firstName} {viewingStudent.lastName}</h3>
                                        <span className="text-xs bg-peach-light text-peach-dark px-3 py-1 rounded-full font-bold">{viewingStudent.gradeLevel}</span>
                                    </div>
                                    <button onClick={() => setViewingStudent(null)} className="text-gray-400 hover:text-gray-600 text-2xl">&times;</button>
                                </div>

                                {/* Attendance Summary */}
                                <div className="grid grid-cols-3 gap-3 text-center">
                                    <div className="p-3 bg-ivory rounded-xl border border-dusty-light/10">
                                        <span className="text-xs text-dusty-medium font-bold uppercase block">Presents</span>
                                        <span className="text-xl font-black text-dusty-dark">{attendanceRecords.filter(r => r.status === 'PRESENT').length}</span>
                                    </div>
                                    <div className="p-3 bg-ivory rounded-xl border border-dusty-light/10">
                                        <span className="text-xs text-peach-dark font-bold uppercase block">Excused</span>
                                        <span className="text-xl font-black text-peach-dark">{attendanceRecords.filter(r => r.status === 'EXCUSED').length}</span>
                                    </div>
                                    <div className="p-3 bg-ivory rounded-xl border border-dusty-light/10">
                                        <span className="text-xs text-red-500 font-bold uppercase block">Absences</span>
                                        <span className="text-xl font-black text-red-500">{attendanceRecords.filter(r => r.status === 'ABSENT').length}</span>
                                    </div>
                                </div>

                                {/* Academic Overview */}
                                <div className="space-y-2 text-sm">
                                    <p className="text-dusty-dark font-semibold">Academic Overview:</p>
                                    <ul className="space-y-1.5 text-gray-600 pl-4 list-disc">
                                        <li>Classes Enrolled: {studentEnrollments.length}</li>
                                        <li>Completed Assignments: {studentSubmissions.filter(s => s.status === 'GRADED').length}</li>
                                    </ul>
                                </div>

                                {/* Custom Profile Notes */}
                                <div className="space-y-3 border-t border-dusty-light/10 pt-4">
                                    <h4 className="font-bold text-dusty-dark font-serif">Profile Notes</h4>
                                    {!(viewingStudent.notes) || viewingStudent.notes.length === 0 ? (
                                        <p className="text-gray-400 text-xs italic">No notes added yet.</p>
                                    ) : (
                                        <div className="space-y-2 max-h-32 overflow-y-auto">
                                            {viewingStudent.notes.map((note, idx) => (
                                                <div key={idx} className="p-2.5 bg-ivory rounded-lg text-xs text-gray-600 border border-dusty-light/5">
                                                    {note}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <form onSubmit={handleAddNote} className="flex space-x-2">
                                        <input
                                            type="text"
                                            required
                                            placeholder="Add a profile note..."
                                            value={newNote}
                                            onChange={(e) =>
                                                setNewNote(e.target.value)}
                                            className="flex-1 px-3 py-1.5 border border-dusty-light/30 bg-ivory rounded-lg text-xs" />
                                        <button
                                            type="submit"
                                            className="px-4 py-1.5 bg-dusty-medium hover:bg-dusty-dark text-white text-xs font-semibold rounded-lg transition"
                                        >
                                            Save
                                        </button>
                                    </form>
                                </div>
                            </div>
                        ) : (
                            // Default Add Student Form (If no profile is actively clicked)
                            <div className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif mb-4">Add Student</h3>
                                <form onSubmit={handleAddStudent} className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-dusty-dark">Student Name</label>
                                        <input
                                            type="text"
                                            required
                                            value={studentName}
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
                                        disabled={!user}
                                        className={`w-full py-2.5 text-white font-semibold rounded-lg shadow-md transition ${!user ? 'bg-gray-400 cursor-not-allowed' : 'bg-gradient-to-r from-dusty-medium to-peach-medium'
                                            }`}
                                    >
                                        {!user ? 'Loading Profile...' : 'Add Student'}
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                )}

                {
                    activeMenu === 'Classes' && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <h3 className="text-xl font-bold text-dusty-dark font-serif">Current Classes</h3>
                                <button onClick={() => setShowCreateClass(true)} className="px-5 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-xl shadow-sm transition">+ Create a Class</button>
                            </div>
                            {classes.length === 0 ? <p className="text-gray-400 text-sm">No classes created. Click the button above to add one!</p> : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {classes.map(cls => (
                                        <div key={cls.id} style={{ borderTopColor: cls.color }} className="border-t-4 bg-ivory-pure p-6 rounded-2xl border border-dusty-light/15 shadow-sm flex flex-col justify-between">
                                            <div>
                                                <div className="flex justify-between items-start">
                                                    <span className="font-bold text-gray-800 text-lg block">{cls.name}</span>

                                                    {/* 🚀 Edit button to open and pre-populate the modal */}
                                                    <button onClick={() => { setEditingClass(cls); setClassName(cls.name); setSubject(cls.subject); setClassColor(cls.color); setStartTime(cls.startTime || ''); setEndTime(cls.endTime || ''); setSelectedDays(cls.days || []); setShowCreateClass(true); }} className="text-xs text-dusty-medium hover:text-dusty-dark font-semibold">Edit</button>
                                                </div>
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
                                            <button onClick={() => setShowCreateClass(false)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
                                        </div>
                                        <form onSubmit={handleCreateClass} className="space-y-4 text-left">
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Class Name</label>
                                                <input type="text" required placeholder="e.g. Algebra 101" value={className} onChange={(e) => setClassName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Subject</label>
                                                <input type="text" required placeholder="e.g. Math" value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-semibold text-dusty-dark">Start Time</label>
                                                    <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm text-gray-600" />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-semibold text-dusty-dark">End Time</label>
                                                    <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm text-gray-600" />
                                                </div>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Class Days</label>
                                                <div className="flex space-x-2 mt-2">
                                                    {colors.map(d => (
                                                        <button type="button" key={d} onClick={() => handleDayToggle(d)} className={`flex-1 py-2 text-xs font-bold rounded-lg border transition ${selectedDays.includes(d) ? 'bg-dusty-medium text-white border-dusty-dark shadow-sm' : 'bg-ivory border-dusty-light/30 text-dusty-medium'}`}>{d}</button>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* 🚀 Enrollment Dropdown*/}
                                            {!editingClass && (
                                                <div>
                                                    <label className="block text-sm font-semibold text-dusty-dark">Enroll Student (Optional)</label>
                                                    <select
                                                        value={enrollStudentId}
                                                        onChange={(e) => setEnrollStudentId(e.target.value)}
                                                        className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm bg-white focus:ring-dusty-medium"
                                                    >
                                                        <option value="">-- No Enrollment --</option>
                                                        {students.map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                                                    </select>
                                                </div>
                                            )}
                                            <div>
                                                <label className="block text-sm font-semibold text-dusty-dark">Subject Color</label>
                                                <div className="flex items-center space-x-3 mt-2">

                                                    {/* 1. Quick-Select Preset Circles */}
                                                    {pickerColors.map(c => (
                                                        <button
                                                            type="button"
                                                            key={c}
                                                            onClick={() => setClassColor(c)}
                                                            style={{ backgroundColor: c }}
                                                            className={`w-8 h-8 rounded-full border-2 transition ${classColor === c ? 'border-dusty-dark scale-110' : 'border-transparent'}`}
                                                        />
                                                    ))}

                                                    {/* 2. Custom Color Picker (Separator line + Picker) */}
                                                    <div className="flex items-center space-x-2 pl-2 border-l border-dusty-light/20">
                                                        <input
                                                            type="color"
                                                            value={classColor}
                                                            onChange={(e) => setClassColor(e.target.value)}
                                                            className="w-10 h-8 border border-dusty-light/30 rounded-lg cursor-pointer bg-white"
                                                        />
                                                        <span className="text-xs font-mono text-gray-500 uppercase">{classColor}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex space-x-3 pt-2">
                                                <button type="button" onClick={() => setShowCreateClass(false)} className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition">Cancel</button>
                                                <button type="submit" className="w-1/2 py-2.5 bg-gradient-to-r from-dusty-medium to-peach-medium text-white font-semibold rounded-lg shadow-md transition">Create Class</button>
                                            </div>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>
                    )
                }

                {activeMenu === 'Assignments' && (
                    <div className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xl font-bold text-dusty-dark font-serif">Active Assignments</h3>
                            <button onClick={() => setShowAssignmentBuilder(true)} className="px-5 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-xl shadow-sm transition">+ Create Advanced Assignment / Test</button>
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
                )
                }

                {
                    ['Gradebook', 'Attendance', 'Scheduler'].includes(activeMenu) && (
                        <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/20 shadow-sm text-center py-16 space-y-3">
                            <span className="text-4xl">{activeMenu === 'Gradebook' ? '📊' : activeMenu === 'Attendance' ? '📅' : '🗓️'}</span>
                            <h3 className="text-xl font-bold text-dusty-dark font-serif">{activeMenu} Section</h3>
                            <p className="text-sm text-gray-500 max-w-sm mx-auto font-sans">Under construction [1, 2]!</p>
                        </div>
                    )
                }

                {
                    activeMenu === 'Settings' && (
                        <div className="max-w-md bg-ivory-pure p-6 rounded-2xl border border-dusty-light/20 shadow-sm space-y-6">
                            <div className="space-y-2">
                                <label className="block text-sm font-semibold text-dusty-dark">Household Code (For Joining Families)</label>
                                <div className="flex space-x-2">
                                    <input type="text" readOnly value={user?.householdId || ''} className="flex-1 px-3 py-2 bg-ivory border border-dusty-light/20 rounded-lg text-xs font-mono text-gray-500 focus:outline-none" />
                                    <button type="button" onClick={() => { if (user?.householdId) { navigator.clipboard.writeText(user.householdId); alert('Code copied!'); } }} className="px-3 py-2 bg-dusty-medium hover:bg-dusty-dark text-white text-xs font-semibold rounded-lg transition">Copy</button>
                                </div>
                            </div>
                            <form onSubmit={handleUpdateSettings} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Academy Name</label>
                                    <input type="text" required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Subscription Plan</label>
                                    <div className="flex justify-between items-center mt-1 p-2 bg-ivory border border-dusty-light/10 rounded-lg">
                                        <span className="text-sm font-semibold text-gray-500 uppercase">No-Cost Trial</span>
                                        <button type="button" onClick={() => alert('Stripe Billing Coming Soon!')} className="px-3 py-1 bg-peach-medium hover:bg-peach-dark text-white text-xs font-bold rounded-lg transition">Upgrade</button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-dusty-dark">Change Portal PIN (4 Digits)</label>
                                    <input type="password" maxLength={4} placeholder="e.g. 5678" value={parentPin} onChange={(e) => setParentPin(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm focus:ring-dusty-medium" />
                                </div>
                                <button type="submit" className="w-full py-2.5 bg-dusty-medium text-white font-semibold rounded-lg transition">Save Changes</button>
                            </form>
                        </div>
                    )
                }
            </main >

            {showPinPrompt && (
                <div className="fixed inset-0 bg-dusty-dark/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/30 shadow-xl max-w-sm w-full text-center space-y-4">
                        <span className="text-4xl">🛡️</span>
                        <h3 className="text-2xl font-bold text-dusty-dark font-serif">Secure Your Academy</h3>
                        <p className="text-sm text-gray-500">Set a 4-digit Parent PIN.</p>
                        <form onSubmit={handleSavePin} className="space-y-4">
                            <input type="password" maxLength={4} required placeholder="••••" value={newPin} onChange={(e) => setNewPin(e.target.value)} className="w-full text-center text-2xl tracking-widest px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg focus:ring-dusty-medium" />
                            <div className="flex space-x-3">
                                <button type="button" onClick={() => { sessionStorage.setItem('dismissed_pin_prompt', 'true'); setShowPinPrompt(false); }} className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition">Not Now</button>
                                <button type="submit" className="w-1/2 py-2.5 bg-dusty-medium text-white text-sm font-semibold rounded-lg transition">Save PIN</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {
                selectedStudentForPin && (
                    <div className="fixed inset-0 bg-dusty-dark/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                        <form onSubmit={handleUpdateStudentPin} className="bg-ivory-pure p-6 rounded-2xl border border-dusty-light/30 shadow-xl max-w-sm w-full text-center space-y-4">
                            <span className="text-4xl">🔐</span>
                            <h3 className="text-lg font-bold text-dusty-dark font-serif">Set PIN for {selectedStudentForPin.name}</h3>
                            <p className="text-sm text-gray-500">Configure a 4-digit Student PIN.</p>
                            <input type="password" maxLength={4} placeholder="••••" value={tempStudentPin} onChange={(e) => setTempStudentPin(e.target.value)} className="w-full text-center text-2xl tracking-widest px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg focus:ring-dusty-medium" />
                            <p className="text-xs text-peach-dark font-semibold">Leave blank to disable PIN.</p>
                            <div className="flex space-x-3">
                                <button type="button" onClick={() => setSelectedStudentForPin(null)} className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition">Cancel</button>
                                <button type="submit" className="w-1/2 py-2.5 bg-dusty-medium hover:bg-dusty-dark text-white text-sm font-semibold rounded-lg transition">Save PIN</button>
                            </div>
                        </form>
                    </div>
                )
            }
        </div >
    );
}
