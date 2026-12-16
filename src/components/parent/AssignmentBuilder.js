'use client';
import { useState } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../lib/firebase';

export default function AssignmentBuilder({ classes, householdId, onSave, onClose }) {
    const [title, setTitle] = useState('');
    const [classId, setClassId] = useState('');
    const [dueDate, setDueDate] = useState('');
    const [type, setType] = useState('GENERAL'); // GENERAL, TEST, VIDEO, PDF
    const [questions, setQuestions] = useState([]);
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);

    const addQuestion = (qType) => {
        setQuestions([...questions, {
            id: Math.random().toString(36).substring(7),
            type: qType,
            text: '',
            options: qType === 'MULTIPLE_CHOICE' ? ['', '', '', ''] : qType === 'TRUE_FALSE' ? ['True', 'False'] : [],
            answer: ''
        }]);
    };

    const handleUpdateQuestion = (id, field, value) => {
        setQuestions(questions.map(q => q.id === id ? { ...q, [field]: value } : q));
    };

    const handleUpdateOption = (qId, optIdx, val) => {
        setQuestions(questions.map(q => {
            if (q.id === qId) {
                const newOpts = [...q.options];
                newOpts[optIdx] = val;
                return { ...q, options: newOpts };
            }
            return q;
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            let mediaUrl = null;
            if (file) {
                // Upload pdf or video directly to Cloud Storage!
                if (!householdId) {
                    throw new Error('Missing householdId for assignment upload.');
                }
                const storageRef = ref(storage, `assignments/${householdId}/${Date.now()}_${file.name}`);
                await uploadBytes(storageRef, file);
                mediaUrl = await getDownloadURL(storageRef);
            }
            const assignmentData = {
                title, classId: classId || classes[0]?.id, dueDate, type, questions, mediaUrl, householdId,
                createdAt: new Date().toISOString()
            };
            const docRef = await addDoc(collection(db, 'assignments'), assignmentData);
            onSave({ id: docRef.id, ...assignmentData });
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-dusty-dark/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
            <div className="bg-ivory-pure p-8 rounded-2xl border border-dusty-light/30 shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto text-left space-y-6">
                <div className="flex justify-between items-center border-b border-dusty-light/10 pb-3">
                    <h3 className="text-2xl font-bold text-dusty-dark font-serif">Create Advanced Assignment</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 font-sans">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-dusty-dark">Class</label>
                            <select required value={classId} onChange={(e) => setClassId(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm bg-white">
                                <option value="">-- Choose Class --</option>
                                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-dusty-dark">Due Date</label>
                            <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm" />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-dusty-dark">Assignment Title</label>
                            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm" />
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-dusty-dark">Assignment Type</label>
                            <select value={type} onChange={(e) => { setType(e.target.value); setQuestions([]); setFile(null); }} className="mt-1 block w-full px-3 py-2 border border-dusty-light/30 bg-ivory rounded-lg text-sm bg-white">
                                <option value="GENERAL">General/Reading (Text Only)</option>
                                <option value="VIDEO">Video Lessons (MP4 upload)</option>
                                <option value="PDF">PDF Reading (File upload)</option>
                                <option value="TEST">Interactive Test/Quiz</option>
                            </select>
                        </div>
                    </div>

                    {/* 📂 Upload PDF or Video Lesson */}
                    {(type === 'VIDEO' || type === 'PDF') && (
                        <div className="p-4 bg-ivory rounded-xl border border-dashed border-dusty-light/40">
                            <label className="block text-sm font-semibold text-dusty-dark mb-1">
                                Upload {type === 'VIDEO' ? 'Video Lesson (MP4)' : 'PDF Roster'}
                            </label>
                            <input type="file" required accept={type === 'VIDEO' ? 'video/mp4' : 'application/pdf'} onChange={(e) => setFile(e.target.files[0])} className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-dusty-light file:text-dusty-dark file:font-semibold cursor-pointer" />
                        </div>
                    )}

                    {/* 📝 Test/Quiz Builder */}
                    {type === 'TEST' && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center border-b border-dusty-light/10 pb-2">
                                <h4 className="font-bold text-dusty-dark font-serif">Quiz Questions ({questions.length})</h4>
                                <div className="space-x-2">
                                    <button type="button" onClick={() => addQuestion('MULTIPLE_CHOICE')} className="px-3 py-1.5 bg-dusty-light hover:bg-dusty-medium text-dusty-dark text-xs font-bold rounded-lg transition">+ Multiple Choice</button>
                                    <button type="button" onClick={() => addQuestion('TRUE_FALSE')} className="px-3 py-1.5 bg-dusty-light hover:bg-dusty-medium text-dusty-dark text-xs font-bold rounded-lg transition">+ True/False</button>
                                    <button type="button" onClick={() => addQuestion('SHORT_ANSWER')} className="px-3 py-1.5 bg-dusty-light hover:bg-dusty-medium text-dusty-dark text-xs font-bold rounded-lg transition">+ Short Answer</button>
                                </div>
                            </div>

                            {questions.map((q, idx) => (
                                <div key={q.id} className="p-4 bg-ivory rounded-xl border border-dusty-light/10 space-y-3">
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-peach-dark uppercase tracking-wider">Question {idx + 1}: {q.type.replace('_', ' ')}</span>
                                        <button type="button" onClick={() => setQuestions(questions.filter(item => item.id !== q.id))} className="text-red-500 text-xs font-bold">Remove</button>
                                    </div>
                                    <input type="text" required placeholder="Type question here..." value={q.text} onChange={(e) => handleUpdateQuestion(q.id, 'text', e.target.value)} className="w-full px-3 py-1.5 border border-dusty-light/30 rounded-lg text-sm bg-white" />

                                    {/* Multiple Choice Options */}
                                    {q.type === 'MULTIPLE_CHOICE' && (
                                        <div className="grid grid-cols-2 gap-3">
                                            {q.options.map((opt, optIdx) => (
                                                <input key={optIdx} type="text" required placeholder={`Choice ${optIdx + 1}`} value={opt} onChange={(e) => handleUpdateOption(q.id, optIdx, e.target.value)} className="px-3 py-1.5 border border-dusty-light/20 rounded-lg text-xs bg-white" />
                                            ))}
                                        </div>
                                    )}

                                    {/* Set Correct Answer (Hidden from Student) */}
                                    <div className="flex items-center space-x-3 pt-1">
                                        <label className="text-xs font-semibold text-dusty-dark">Correct Answer:</label>
                                        {q.type === 'TRUE_FALSE' ? (
                                            <select value={q.answer} onChange={(e) => handleUpdateQuestion(q.id, 'answer', e.target.value)} className="text-xs px-2 py-1 border border-dusty-light/20 bg-white rounded-lg">
                                                <option value="">-- Select --</option>
                                                <option value="True">True</option>
                                                <option value="False">False</option>
                                            </select>
                                        ) : (
                                            <input type="text" required placeholder="Type correct answer..." value={q.answer} onChange={(e) => handleUpdateQuestion(q.id, 'answer', e.target.value)} className="flex-1 px-3 py-1 border border-dusty-light/20 rounded-lg text-xs bg-white" />
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex space-x-3 pt-4 border-t border-dusty-light/10">
                        <button type="button" onClick={onClose} className="w-1/2 py-2.5 border border-peach-medium hover:bg-peach-light text-peach-dark text-sm font-semibold rounded-lg transition">Cancel</button>
                        <button type="submit" disabled={loading} className="w-1/2 py-2.5 bg-gradient-to-r from-dusty-medium to-peach-medium hover:from-dusty-dark hover:to-peach-dark text-white font-semibold rounded-lg shadow-md transition disabled:opacity-50">
                            {loading ? 'Uploading & Creating...' : 'Create Assignment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
