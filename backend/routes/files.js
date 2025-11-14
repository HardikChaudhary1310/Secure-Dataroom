
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const File = require('../models/File');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'secret';
const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
        cb(null, unique + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'application/pdf') {
            return cb(new Error('Only PDFs allowed'));
        }
        cb(null, true);
    }
});


function auth(req, res, next) {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: 'No token provided' });

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;


        User.findById(decoded.id).then(user => {
            if (!user) return res.status(401).json({ error: 'User not found' });
            req.user.email = user.email;
            next();
        }).catch(() => res.status(401).json({ error: 'Invalid token' }));
    } catch (e) {
        res.status(401).json({ error: 'Invalid token' });
    }
}


router.post('/upload', auth, upload.single('file'), async (req, res) => {
    try {
        const f = new File({
            originalName: req.file.originalname,
            filename: req.file.filename,
            path: req.file.path,
            owner: req.user.id,
            viewers: [],
            permissions: { canDownload: false, canCopy: false }
        });
        await f.save();
        res.json({ file: f });
    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Upload failed' });
    }
});


router.post('/:id/add-viewer', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id);
        if (!file) return res.status(404).json({ error: 'File not found' });
        if (file.owner.toString() !== req.user.id) return res.status(403).json({ error: 'Only owner can add viewers' });

        const { viewerEmail } = req.body;
        const user = await User.findOne({ email: viewerEmail });
        if (!user) return res.status(404).json({ error: 'User not found' });

        if (!file.viewers.includes(user._id)) {
            file.viewers.push(user._id);
            await file.save();
        }

        res.json({ success: true });
    } catch (err) {
        console.error('Add viewer error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/:id/meta', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id).populate('owner viewers', 'email name');
        if (!file) return res.status(404).json({ error: 'File not found' });

        const uid = req.user.id;
        const isOwner = file.owner._id.toString() === uid;
        const isViewer = file.viewers.some(v => v._id.toString() === uid);
        if (!isOwner && !isViewer) return res.status(403).json({ error: 'No access' });

        res.json({ file });
    } catch (err) {
        console.error('Meta error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/:id/stream', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id);
        if (!file) return res.status(404).json({ error: 'File not found' });

        const uid = req.user.id;
        const isOwner = file.owner.toString() === uid;
        const isViewer = file.viewers.some(v => v.toString() === uid);
        if (!isOwner && !isViewer) return res.status(403).json({ error: 'No access' });

        const filePath = path.join(process.cwd(), file.path.replace(/\\/g, '/'));
        if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on server' });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(filePath).pipe(res);
    } catch (err) {
        console.error('Stream error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.post('/:id/permissions', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id);
        if (!file) return res.status(404).json({ error: 'File not found' });
        if (file.owner.toString() !== req.user.id) return res.status(403).json({ error: 'Only owner can update permissions' });

        const { canDownload, canCopy } = req.body;
        if (typeof canDownload === 'boolean') file.permissions.canDownload = canDownload;
        if (typeof canCopy === 'boolean') file.permissions.canCopy = canCopy;

        await file.save();
        res.json({ success: true, permissions: file.permissions });
    } catch (err) {
        console.error('Permissions error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/', auth, async (req, res) => {
    try {
        const uid = req.user.id;
        const files = await File.find({
            $or: [{ owner: uid }, { viewers: uid }]
        }).populate('owner', 'email name');
        res.json({ files });
    } catch (err) {
        console.error('List files error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/:id/comments', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id);
        if (!file) return res.status(404).json({ error: 'File not found' });

        const uid = req.user.id;
        const isOwner = file.owner.toString() === uid;
        const isViewer = file.viewers.some(v => v.toString() === uid);
        if (!isOwner && !isViewer) return res.status(403).json({ error: 'No access' });

        res.json({ comments: file.comments || [] });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.post('/:id/comments', auth, async (req, res) => {
    try {
        const file = await File.findById(req.params.id);
        if (!file) return res.status(404).json({ error: 'File not found' });

        const uid = req.user.id;
        const isOwner = file.owner.toString() === uid;
        const isViewer = file.viewers.some(v => v.toString() === uid);
        if (!isOwner && !isViewer) return res.status(403).json({ error: 'No access' });

        const { page, line, word, text, x, y, width, height } = req.body;

        if (page == null || !text) {
            return res.status(400).json({ error: 'Missing required fields (page, text)' });
        }

        const comment = {
            page: Number(page),
            line: line ? Number(line) : undefined,
            text: text.trim(),
            x: x != null ? Number(x) : undefined,
            y: y != null ? Number(y) : undefined,
            author: req.user.email,
            createdAt: new Date(),
            replies: []
        };

        Object.keys(comment).forEach(k => comment[k] === undefined && delete comment[k]);

        file.comments.push(comment);
        await file.save();

        const saved = file.comments[file.comments.length - 1];
        res.json({ comment: saved });
    } catch (err) {
        console.error('Comment post error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});
module.exports = router;