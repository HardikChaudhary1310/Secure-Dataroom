'use client';
import Link from 'next/link';
import { FileText, Eye, Share2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function FileCard({ file }) {
    const [isOwner, setIsOwner] = useState(false);

    useEffect(() => {
        try {
            const user = JSON.parse(localStorage.getItem('user') || '{}');
            if (user?._id && file?.owner?._id === user._id) {
                setIsOwner(true);
            }
        } catch (err) {
            console.error('Error reading user from localStorage:', err);
        }
    }, [file]);


    const formatSize = (bytes) => {
        if (!bytes || isNaN(bytes)) return '0 KB';
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
    };

    const formattedDate = (() => {
        if (!file?.createdAt) return 'Unknown Date';

        let dateValue = file.createdAt;

        if (typeof dateValue === 'string' || typeof dateValue === 'number') {
            dateValue = new Date(dateValue);
        }

        if (!(dateValue instanceof Date) || isNaN(dateValue)) return 'Unknown Date';

        const day = String(dateValue.getDate()).padStart(2, '0');
        const month = dateValue.toLocaleString('en-IN', { month: 'short' });
        const year = dateValue.getFullYear();

        let hours = dateValue.getHours();
        const minutes = String(dateValue.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12;
        hours = hours ? hours : 12;
        const formattedHours = String(hours).padStart(2, '0');

        return `${day} ${month} ${year}, ${formattedHours}:${minutes} ${ampm}`;
    })();

    return (
        <div className="bg-white rounded-xl border border-gray-200 p-4 hover:shadow-lg transition-shadow w-full max-w-sm">
            <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3 flex-1">
                    <FileText className="w-10 h-10 text-indigo-600" />
                    <div className="truncate">
                        <h3 className="font-semibold text-gray-900 truncate max-w-[180px]">
                            {file?.originalName || 'Untitled File'}
                        </h3>
                        <p className="text-sm text-gray-500">
                            {formattedDate} • {formatSize(file?.size)}
                        </p>
                    </div>
                </div>
                <div className="flex items-center space-x-1 text-sm text-gray-600">
                    <Users className="w-4 h-4" />
                    <span>{file?.viewers?.length || 0} shared</span>
                </div>
            </div>

            <div className="mt-4 flex items-center space-x-2">
                <Link
                    href={`/viewer/${file?._id}`}
                    className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-md hover:bg-indigo-100 transition"
                >
                    <Eye className="w-4 h-4" />
                    <span>View</span>
                </Link>

                {isOwner && (
                    <Link
                        href={`/share/${file?._id}`}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition"
                    >
                        <Share2 className="w-4 h-4" />
                        <span>Share</span>
                    </Link>
                )}
            </div>
        </div>
    );
}