import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import UploadZone from '../components/UploadZone';
import FileCard from '../components/FileCard';
import axios from 'axios';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL;

export default function Home() {
    const [files, setFiles] = useState([]);
    const [token, setToken] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [msg, setMsg] = useState('');

    useEffect(() => {
        const t = localStorage.getItem('token');
        setToken(t);
        if (t) fetchFiles(t);
    }, []);

    const fetchFiles = async (t) => {
        try {
            const r = await axios.get(`${API}/api/files`, {
                headers: { Authorization: `Bearer ${t}` },
            });
            setFiles(r.data.files);
        } catch (err) {
            console.error(err);
        }
    };

    const handleUpload = async () => {
        if (!selectedFile) return;
        setUploading(true);
        setMsg('');

        const fd = new FormData();
        fd.append('file', selectedFile);

        try {
            const r = await axios.post(`${API}/api/files/upload`, fd, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data',
                },
            });
            setMsg(`Uploaded: ${r.data.file.originalName}`);
            setSelectedFile(null);
            fetchFiles(token);
        } catch (err) {
            setMsg(err.response?.data?.error || 'Upload failed');
        } finally {
            setUploading(false);
        }
    };

    return (
        <>
            <Navbar />
            <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-gray-900">Secure Data Room</h1>
                    <p className="mt-1 text-sm text-gray-600">
                        Upload and share documents with complete control over access and security
                    </p>
                </div>

                {token ? (
                    <>
                        <div className="mb-10">
                            <UploadZone onFileSelect={setSelectedFile} />
                            {selectedFile && (
                                <div className="mt-4 flex items-center justify-between bg-gray-50 p-3 rounded-md">
                                    <span className="text-sm text-gray-700">
                                        {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                                    </span>
                                    <button
                                        onClick={handleUpload}
                                        disabled={uploading}
                                        className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                        {uploading ? 'Uploading...' : 'Upload'}
                                    </button>
                                </div>
                            )}
                            {msg && <p className={`mt-2 text-sm ${msg.includes('Uploaded') ? 'text-green-600' : 'text-red-600'}`}>{msg}</p>}
                        </div>

                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 mb-4">Your Documents</h2>
                            {files.length === 0 ? (
                                <p className="text-gray-500">No documents yet. Upload your first file!</p>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {files.map((file) => (
                                        <FileCard key={file._id} file={file} />
                                    ))}
                                </div>

                            )}
                        </div>
                    </>
                ) : (
                    <div className="text-center py-12">
                        <p className="text-lg text-gray-700">
                            Please{' '}
                            <Link href="/signup" className="text-indigo-600 font-medium hover:underline">
                                Sign up
                            </Link>{' '}
                            or{' '}
                            <Link href="/login" className="text-indigo-600 font-medium hover:underline">
                                Login
                            </Link>{' '}
                            to continue.
                        </p>
                    </div>
                )}
            </div>
        </>
    );
}