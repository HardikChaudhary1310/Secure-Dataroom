import Navbar from '../components/Navbar';
import UploadZone from '../components/UploadZone';
import { useState } from 'react';
import axios from 'axios';

const API = process.env.NEXT_PUBLIC_API_URL;

export default function UploadPage() {
    const [file, setFile] = useState(null);
    const [msg, setMsg] = useState('');

    const upload = async () => {
        const token = localStorage.getItem('token');
        if (!token || !file) return;

        const fd = new FormData();
        fd.append('file', file);
        try {
            await axios.post(`${API}/api/files/upload`, fd, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setMsg('Uploaded successfully');
            setFile(null);
        } catch (err) {
            setMsg(err.response?.data?.error || 'Failed');
        }
    };

    return (
        <>
            <Navbar />
            <div className="max-w-3xl mx-auto p-6">
                <h1 className="text-2xl font-bold mb-6">Upload Document</h1>
                <UploadZone onFileSelect={setFile} />
                {file && (
                    <button
                        onClick={upload}
                        className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                    >
                        Upload {file.name}
                    </button>
                )}
                <p className="mt-4">{msg}</p>
            </div>
        </>
    );
}