// app/records/page.js
'use client';
import { useState } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import Link from 'next/link';

export default function RecordsPage() {
    const [selectedStudent, setSelectedStudent] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [notes, setNotes] = useState('');
    const [reportData, setReportData] = useState(null);
    const [isExporting, setIsExporting] = useState(false);

    const students = [
        { id: '1', firstName: 'Alice', lastName: 'Test' },
        { id: '2', firstName: 'Charlie', lastName: 'Test' }
    ];

    const handleGenerateReport = async () => {
        const student = students.find(s => s.id === selectedStudent);
        const fullName = student
            ? `${student.firstName} ${student.lastName}`.trim()
            : 'Student';

        setReportData({
            studentName: fullName,
            averageGrade: "92.4% (A)",
            attendance: {
                presents: 140,
                absences: 5,
                excused: 3
            }
        });
    };

    const handleExportPDF = async () => {
        setIsExporting(true);
        const element = document.getElementById('report-card-element');
        const canvas = await html2canvas(element, { scale: 2 });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        pdf.addImage(imgData, 'PNG', 0, 0, 210, (canvas.height * 210) / canvas.width);
        pdf.save(`${reportData.studentName}_Report_Card.pdf`);
        setIsExporting(false);
    };

    return (
        <div className="min-h-screen bg-ivory p-8">
            <div className="max-w-4xl mx-auto space-y-8">
                <h1 className="text-3xl font-bold text-dusty-dark">Export Student Records</h1>
                <Link href="/" className="text-sm font-semibold text-gray-600 hover:text-dusty-medium transition mb-4 inline-block">
                    ← Back to Home
                </Link>

                {/* 1. Inputs & Filters */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-dusty-light/20 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/*Student Dropdown */}
                        <select
                            value={selectedStudent}
                            onChange={(e) => setSelectedStudent(e.target.value)}
                            className="border p-3 rounded-xl bg-ivory"
                        >
                            <option value="">Select Student...</option>
                            {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border p-3 rounded-xl" />
                        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border p-3 rounded-xl" />
                    </div>
                    {/* Custom Notes Input */}
                    <textarea
                        placeholder="Add notes/comments..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full border p-3 rounded-xl h-20"
                    />
                    <button onClick={handleGenerateReport} className="bg-dusty-dark text-white rounded-xl py-2 px-6 transition">
                        Generate Preview
                    </button>
                </div>

                {/* 2. Visual HTML "Template" */}
                {reportData && (
                    <div className="bg-white p-8 rounded-2xl shadow-md border border-dusty-light/20 space-y-6">
                        {/* The printable PDF element */}
                        <div id="report-card-element" className="p-8 rounded-2xl bg-white text-gray-800 space-y-6">
                            <div className="border-b pb-4">
                                <h2 className="text-3xl font-black text-dusty-dark">{reportData.studentName}</h2>
                                <p className="text-sm text-gray-500">Report Card: {startDate || 'N/A'} to {endDate || 'N/A'}</p>
                            </div>

                            <p className="text-lg"><strong>GPA / Average Grade:</strong> {reportData.averageGrade}</p>

                            {/* Attendance Breakdown Grid */}
                            <div className="grid grid-cols-3 gap-4 text-center">
                                <div className="bg-green-50 p-3 rounded-xl border border-green-200">
                                    <span className="block text-xl font-bold text-green-700">{reportData.attendance.presents}</span>
                                    <span className="text-xs text-gray-500">Presents</span>
                                </div>
                                <div className="bg-red-50 p-3 rounded-xl border border-red-200">
                                    <span className="block text-xl font-bold text-red-700">{reportData.attendance.absences}</span>
                                    <span className="text-xs text-gray-500">Absences</span>
                                </div>
                                <div className="bg-blue-50 p-3 rounded-xl border border-blue-200">
                                    <span className="block text-xl font-bold text-blue-700">{reportData.attendance.excused}</span>
                                    <span className="text-xs text-gray-500">Excused</span>
                                </div>
                            </div>

                            {/* Dynamic Notes Section */}
                            {notes && (
                                <div className="bg-peach-light/20 p-4 rounded-xl border border-peach-light/50">
                                    <h4 className="font-bold text-peach-dark text-sm mb-1">Teacher Notes:</h4>
                                    <p className="text-gray-600 italic text-sm">"{notes}"</p>
                                </div>
                            )}
                        </div>

                        <button onClick={handleExportPDF} disabled={isExporting} className="bg-peach-dark hover:bg-peach-dark text-white px-6 py-3 rounded-xl transition">
                            {isExporting ? 'Generating PDF...' : 'Download Report Card (PDF)'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
