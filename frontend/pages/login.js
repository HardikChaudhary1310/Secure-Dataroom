import { useState } from 'react';
import axios from 'axios';
import Router from 'next/router';
const API = process.env.NEXT_PUBLIC_API_URL;

export default function Login() {
    const [email, setEmail] = useState(''); const [pass, setPass] = useState('');
    async function submit(e) {
        e.preventDefault();
        try {
            const res = await axios.post(`${API}/api/auth/login`, { email, password: pass });
            localStorage.setItem('token', res.data.token);
            localStorage.setItem('user', JSON.stringify(res.data.user));
            Router.push('/');
        } catch (err) { alert(err.response?.data?.error || 'error'); }
    }

    return (
        <div className="container">
            <h2>Login</h2>
            <form onSubmit={submit}>
                <input className="input" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
                <input className="input" placeholder="Password" value={pass} onChange={e => setPass(e.target.value)} type="password" />
                <button className="btn" type="submit">Login</button>
            </form>
        </div>
    );
}
