import { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export default function AnnouncementBanner({ householdId, userRole }) {
    const [announcement, setAnnouncement] = useState('');
    const [newText, setNewText] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [isDismissed, setIsDismissed] = useState(false);

    useEffect(() => {
        const fetchHousehold = async () => {
            const docRef = doc(db, 'households', householdId);
            const docSnap = await getDoc(docRef);
            if (docSnap.exists()) {
                const text = docSnap.data().announcement || '';
                setAnnouncement(text);

                // Check if the user has already dismissed THIS specific announcement
                const dismissedText = localStorage.getItem(`dismissed_announcement_${householdId}`);
                if (dismissedText === text) {
                    setIsDismissed(true);
                } else {
                    setIsDismissed(false); // New announcement posted, show it again!
                }
            }
        };
        fetchHousehold();
    }, [householdId]);

    const handleSave = async () => {
        const docRef = doc(db, 'households', householdId);
        await updateDoc(docRef, { announcement: newText });
        setAnnouncement(newText);
        setIsDismissed(false); // Reset dismissal for everyone when updated!
        setIsEditing(false);
    };

    const handleDismiss = () => {
        setIsDismissed(true);
        // Persist dismissal locally so it stays hidden on refresh
        localStorage.setItem(`dismissed_announcement_${householdId}`, announcement);
    };

    return (
        <div className="w-full space-y-4">
            {/* 1. Announcement Banner */}
            {announcement && !isDismissed && (
                <div className="bg-peach-light text-peach-dark p-4 rounded-xl border border-peach-medium/30 flex items-center justify-between shadow-sm">
                    <div className="flex items-center space-x-3">
                        <span className="text-xl">📢</span>
                        <div>
                            <span className="font-bold text-xs uppercase block tracking-wider">Announcement</span>
                            <p className="text-sm font-semibold">{announcement}</p>
                        </div>
                    </div>
                    {/* Dismiss Button */}
                    <button
                        onClick={handleDismiss}
                        className="text-xs bg-peach-medium hover:bg-peach-dark text-white font-bold py-1.5 px-3 rounded-lg transition"
                    >
                        Okay
                    </button>
                </div>
            )}

            {/* 2. Parent-Only Editing Panel */}
            {userRole === 'PARENT' && (
                <div className="bg-white p-4 rounded-xl border border-dusty-light/20">
                    {isEditing ? (
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={newText}
                                onChange={(e) => setNewText(e.target.value)}
                                className="border p-2 rounded-lg flex-grow text-sm"
                            />
                            <button onClick={handleSave} className="bg-dusty-medium text-white px-4 py-2 rounded-lg text-sm">Save</button>
                            <button onClick={() => setIsEditing(false)} className="bg-gray-100 text-gray-600 px-4 py-2 rounded-lg text-sm">Cancel</button>
                        </div>
                    ) : (
                        <button
                            onClick={() => { setNewText(announcement); setIsEditing(true); }}
                            className="text-xs font-bold text-dusty-medium hover:text-dusty-dark transition"
                        >
                            ⚙️ Update Announcement Banner
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
