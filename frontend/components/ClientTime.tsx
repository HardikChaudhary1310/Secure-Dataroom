// components/ClientTime.jsx
'use client';
import { useEffect, useState } from 'react';

export default function ClientTime() {
    const [time, setTime] = useState('');

    useEffect(() => {
        const update = () => setTime(
            new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
        );
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, []);

    return <>{time}</>;
}