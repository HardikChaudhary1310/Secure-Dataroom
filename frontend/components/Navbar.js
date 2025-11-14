import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';

export default function Navbar() {
    const [user, setUser] = useState(null);

    useEffect(() => {
        const u = localStorage.getItem('user');
        setUser(u ? JSON.parse(u) : null);
    }, []);

    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
    };

    return (
        <nav className="border-b border-gray-200 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between h-16 items-center">
                    <Link href="/" className="flex items-center space-x-2">
                        <Lock className="w-6 h-6 text-indigo-600" />
                        <span className="font-bold text-xl text-gray-900">Secure Data Room</span>
                    </Link>

                    <div className="flex items-center space-x-4">
                        {user ? (
                            <>
                                <span className="text-sm text-gray-700">{user.email}</span>
                                <button
                                    onClick={logout}
                                    className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link href="/signup" className="text-sm font-medium text-gray-700 hover:text-indigo-600">
                                    Sign up
                                </Link>
                                <Link href="/login" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
                                    Login
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </nav>
    );
}
