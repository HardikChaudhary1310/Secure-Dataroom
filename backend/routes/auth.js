const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'secret';

router.post('/signup', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'email/password required' });
        const existing = await User.findOne({ email });
        if (existing) return res.status(400).json({ error: 'user exists' });
        const hash = await bcrypt.hash(password, 10);
        const user = new User({ email, passwordHash: hash, name });
        await user.save();
        const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user: { id: user._id, email: user.email, name: user.name } });
    } catch (err) {
        console.error(err); res.status(500).json({ error: 'server error' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const u = await User.findOne({ email });
        if (!u) return res.status(400).json({ error: 'invalid credentials' });
        const ok = await bcrypt.compare(password, u.passwordHash);
        if (!ok) return res.status(400).json({ error: 'invalid credentials' });
        const token = jwt.sign({ id: u._id, email: u.email }, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user: { id: u._id, email: u.email, name: u.name } });
    } catch (err) {
        console.error(err); res.status(500).json({ error: 'server error' });
    }
});

module.exports = router;
