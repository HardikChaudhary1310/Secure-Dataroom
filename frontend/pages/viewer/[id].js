'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Navbar from '../../components/Navbar';
import axios from 'axios';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.entry';
import ClientTime from '../../components/ClientTime';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
const API = process.env.NEXT_PUBLIC_API_URL || '';

export default function Viewer() {
    const router = useRouter();
    const { id } = router.query;

    const containerRef = useRef(null);
    const blackoutRef = useRef(null);
    const gdmOrigRef = useRef(null);

    const [meta, setMeta] = useState(null);
    const [user, setUser] = useState(null);
    const [comments, setComments] = useState([]);
    const [showCommentBox, setShowCommentBox] = useState(false);
    const [commentInput, setCommentInput] = useState('');
    const [selectedLine, setSelectedLine] = useState(null);
    const [pdfLoaded, setPdfLoaded] = useState(false);
    const [lineTexts, setLineTexts] = useState({});
    const [editingComment, setEditingComment] = useState(null);
    const [replyingTo, setReplyingTo] = useState(null);
    const [editInput, setEditInput] = useState('');
    const [replyInput, setReplyInput] = useState('');


    useEffect(() => {
        const u = localStorage.getItem('user');
        setUser(u ? JSON.parse(u) : null);
    }, []);


    useEffect(() => {
        if (!id) return;
        const token = localStorage.getItem('token');
        if (!token) { router.push('/login'); return; }

        const blackout = document.createElement('div');
        blackout.id = '__sec_blackout';
        blackout.style.cssText = `
      position:fixed;top:0;left:0;width:100vw;height:100vh;
      background:#000;z-index:9999999999;pointer-events:none;
      opacity:0;transition:opacity .06s ease;
    `;
        document.body.appendChild(blackout);
        blackoutRef.current = blackout;


        const trigger = (meta = 'unknown') => {
            const b = blackoutRef.current;
            const c = containerRef.current;
            if (!b || !c) return;

            b.style.opacity = '1';
            c.style.filter = 'brightness(0)';
            c.style.pointerEvents = 'none';


            try {
                const token = localStorage.getItem('token');
                if (API) {
                    fetch(`${API}/api/audit/screenshot-detected`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: token ? `Bearer ${token}` : ''
                        },
                        body: JSON.stringify({ fileId: id, reason: meta, time: new Date().toISOString() })
                    }).catch(() => { });
                }
            } catch (e) {

            }

            setTimeout(() => {
                b.style.opacity = '0';
                c.style.filter = 'none';
                c.style.pointerEvents = 'auto';
            }, 1600);
        };

        const keyDown = (e) => {
            try {
                const key = (e.key || '').toLowerCase();
                if (key.includes('print')) { e.preventDefault(); trigger('print-key'); return; }

                if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'p')) { e.preventDefault(); trigger('ctrl-save-print'); return; }

                if ((e.metaKey && e.shiftKey) && (key === '4' || key === '5')) { trigger('mac-capture'); }

            } catch (err) { }
        };
        const keyUp = (e) => {
            try {
                const key = (e.key || '').toLowerCase();
                if (key.includes('print')) { trigger('print-key-up'); }
            } catch (err) { }
        };


        let last = Date.now();
        const onBlur = () => { if (Date.now() - last < 1000) trigger('quick-blur'); last = Date.now(); };
        const onVis = () => { if (document.hidden) trigger('visibility-hidden'); };


        try {
            if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
                gdmOrigRef.current = navigator.mediaDevices.getDisplayMedia;
                navigator.mediaDevices.getDisplayMedia = async (...args) => { trigger('displaymedia'); return gdmOrigRef.current.apply(navigator.mediaDevices, args); };
            }
        } catch (e) { }


        const beforePrint = (e) => { try { e.preventDefault && e.preventDefault(); trigger('beforeprint'); } catch (e) { } };


        const onPaste = (ev) => {
            try {
                const items = ev.clipboardData?.items || [];
                for (let i = 0; i < items.length; i++) {
                    if (items[i].type.indexOf('image') !== -1) {
                        trigger('clipboard-image-paste');
                        break;
                    }
                }
            } catch (e) { }
        };

        window.addEventListener('keydown', keyDown);
        window.addEventListener('keyup', keyUp);
        window.addEventListener('blur', onBlur);
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('beforeprint', beforePrint);
        window.addEventListener('paste', onPaste);
        window.addEventListener('contextmenu', e => e.preventDefault());

        return () => {
            window.removeEventListener('keydown', keyDown);
            window.removeEventListener('keyup', keyUp);
            window.removeEventListener('blur', onBlur);
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('beforeprint', beforePrint);
            window.removeEventListener('paste', onPaste);
            window.removeEventListener('contextmenu', () => { });
            blackoutRef.current?.remove();
            if (gdmOrigRef.current) {
                try { navigator.mediaDevices.getDisplayMedia = gdmOrigRef.current; } catch (e) { }
            }
        };
    }, [id, router]);


    useEffect(() => {
        if (!id) return;
        const token = localStorage.getItem('token');

        const load = async () => {
            try {
                const [metaRes, commentsRes] = await Promise.all([
                    axios.get(`${API}/api/files/${id}/meta`, { headers: { Authorization: `Bearer ${token}` } }),
                    axios.get(`${API}/api/files/${id}/comments`, { headers: { Authorization: `Bearer ${token}` } })
                ]);
                setMeta(metaRes.data.file);
                setComments(commentsRes.data.comments || []);
            } catch {
                router.push('/');
            }
        };
        load();
    }, [id, router]);


    useEffect(() => {
        if (!id || pdfLoaded || user === null) return;
        const token = localStorage.getItem('token');
        if (!token) { router.push('/login'); return; }

        let cancelled = false;

        axios.get(`${API}/api/files/${id}/stream`, {
            responseType: 'arraybuffer',
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(async res => {
                if (cancelled) return;
                const pdf = await pdfjsLib.getDocument({ data: res.data }).promise;
                const container = containerRef.current;
                if (!container) return;
                container.innerHTML = '';

                const newLineTexts = {};


                function drawWatermarkOnCanvas(ctx, canvas, email, nowStr) {
                    try {
                        const text = `CONFIDENTIAL • ${email} • ${nowStr}`;
                        ctx.save();
                        ctx.globalAlpha = 0.12;
                        ctx.fillStyle = '#dc2626';
                        const fontSize = Math.max(14, Math.floor(canvas.width / 60));
                        ctx.font = `${fontSize}px Arial`;
                        const stepY = fontSize * 8;

                        ctx.translate(canvas.width / 2, canvas.height / 2);
                        ctx.rotate((-20 * Math.PI) / 180);
                        ctx.translate(-canvas.width / 2, -canvas.height / 2);
                        for (let y = -canvas.height; y < canvas.height * 2; y += stepY) {
                            for (let x = -canvas.width; x < canvas.width * 2; x += stepY * 2) {
                                ctx.fillText(text, x, y);
                            }
                        }
                        ctx.restore();
                    } catch (e) {
                        console.error('watermark draw error', e);
                    }
                }

                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const vp = page.getViewport({ scale: 1.35 });
                    const canvas = document.createElement('canvas');
                    canvas.width = vp.width;
                    canvas.height = vp.height;
                    const ctx = canvas.getContext('2d');
                    await page.render({ canvasContext: ctx, viewport: vp }).promise;


                    const email = user?.email || 'protected';
                    const nowStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
                    drawWatermarkOnCanvas(ctx, canvas, email, nowStr);

                    const textContent = await page.getTextContent();
                    const lines = [];
                    let cur = { y: null, text: '' };
                    textContent.items.forEach(item => {
                        if (item.str !== undefined && item.transform) {
                            const y = item.transform[5];
                            if (cur.y === null || Math.abs(y - cur.y) > 5) {
                                if (cur.text) lines.push(cur);
                                cur = { y, text: item.str };
                            } else {
                                cur.text += ' ' + item.str;
                            }
                        }
                    });
                    if (cur.text) lines.push(cur);

                    newLineTexts[i] = lines.map((l, idx) => ({
                        line: idx + 1,
                        text: l.text.trim(),
                        y: l.y
                    }));

                    const wrapper = document.createElement('div');
                    wrapper.className = 'page-wrapper relative';
                    wrapper.style.cssText = `
            margin-bottom:32px;
            border:1px solid #ddd;border-radius:12px;overflow:visible;
            box-shadow:0 4px 12px rgba(0,0,0,.08);
            display:flex;
          `;

                    const left = document.createElement('div');
                    left.style.flex = '1';
                    left.appendChild(canvas);

                    const right = document.createElement('div');
                    right.className = 'comment-track';
                    right.style.cssText = `
            width:300px;
            border-left:1px dashed #e5e7eb;
            position:relative;
            min-height:${vp.height}px
          `;

                    wrapper.appendChild(left);
                    wrapper.appendChild(right);
                    container.appendChild(wrapper);


                    canvas.style.cursor = 'crosshair';
                    canvas.onclick = e => {
                        const rect = canvas.getBoundingClientRect();
                        const clickX = e.clientX - rect.left;
                        const clickY = e.clientY - rect.top;

                        const pageLines = newLineTexts[i] || [];
                        if (pageLines.length === 0) return;

                        let closest = null;
                        let minDist = Infinity;

                        pageLines.forEach(l => {
                            const dist = Math.abs(clickY - l.y);
                            if (dist < minDist) {
                                minDist = dist;
                                closest = l;
                            }
                        });

                        if (!closest) return;

                        setSelectedLine({
                            page: i,
                            line: closest.line,
                            x: clickX,
                            y: clickY,
                            canvasTop: rect.top,
                            lineHeight: 24,
                            lineText: closest.text || 'No text detected'
                        });
                        setShowCommentBox(true);
                    };
                }

                if (!cancelled) {
                    setLineTexts(newLineTexts);
                    addWatermarks();
                    setPdfLoaded(true);
                    setTimeout(() => renderInlineComments(), 120);
                }
            })
            .catch(err => {
                console.error('PDF load error:', err);
                alert('Failed to load document');
                router.push('/');
            });

        return () => { cancelled = true; };
    }, [id, pdfLoaded, router, user]);

    const addWatermarks = () => {
        const container = containerRef.current;
        if (!container) return;

        const prev = container.querySelector('#__overlay_wm');
        if (prev) prev.remove();

        const wm = document.createElement('div');
        wm.id = '__overlay_wm';
        wm.style.cssText = `position:absolute;inset:0;pointer-events:none;z-index:10;opacity:.16;`;
        const email = user?.email || 'protected';
        const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
        let html = '';
        for (let i = 0; i < 60; i++) {
            const a = Math.random() * 50 - 25;
            const x = Math.random() * 100;
            const y = Math.random() * 100;
            html += `<span style="
        position:absolute;left:${x}%;top:${y}%;transform:rotate(${a}deg);
        font-size:${16 + Math.random() * 6}px;color:#dc2626;
        font-weight:bold;user-select:none;white-space:nowrap;
      ">CONFIDENTIAL • ${email} • ${now}</span>`;
        }
        wm.innerHTML = html;
        container.style.position = 'relative';
        container.appendChild(wm);
    };

    useEffect(() => {
        addWatermarks();
        const iv = setInterval(() => addWatermarks(), 60 * 1000);
        return () => clearInterval(iv);
    }, [user, meta]);


    const renderInlineComments = () => {
        document.querySelectorAll('.inline-comment,.line-hl').forEach(el => el.remove());

        comments.forEach(c => {
            const pageWrapper = containerRef.current?.querySelectorAll('.page-wrapper')[c.page - 1];
            if (!pageWrapper) return;

            const lineData = lineTexts[c.page]?.find(l => l.line === c.line);
            if (!lineData) return;

            const y = lineData.y;
            const lineHeight = 24;

            const hl = document.createElement('div');
            hl.className = 'line-hl';
            hl.style.cssText = `
        position:absolute;left:0;top:${y - 12}px;
        width:100%;height:${lineHeight}px;
        background:rgba(255,255,0,0.2);z-index:2;pointer-events:none;
      `;
            pageWrapper.querySelector('div')?.appendChild(hl);

            const bubble = document.createElement('div');
            bubble.className = 'inline-comment';
            bubble.style.cssText = `
        position:absolute;left:10px;top:${y}px;
        transform:translateY(-50%);
        width:calc(100% - 20px);
        padding:10px 12px;
        background:#fffbeb;
        border-left:4px solid #f59e0b;
        border-radius:8px;
        font-size:13px;
        z-index:10;
        box-shadow:0 3px 10px rgba(0,0,0,0.12);
      `;

            const isOwner = user?.email === c.author;
            const replies = c.replies || [];

            bubble.innerHTML = `
        <div style="font-weight:600;color:#d97706;margin-bottom:4px;">
          ${c.author || 'User'} • Page ${c.page} • Line ${c.line}
          ${isOwner ? `<span style="float:right;font-size:11px;">
            <button class="edit-btn" data-id="${c._id}" style="margin-right:8px;color:#2563eb;">Edit</button>
            <button class="delete-btn" data-id="${c._id}" style="color:#dc2626;">Delete</button>
          </span>` : ''}
        </div>
        <div style="font-size:11px;color:#666;margin-bottom:6px;">
          ${new Date(c.createdAt).toLocaleString('en-IN')}
        </div>
        <div style="font-weight:500;color:#92400e;margin-bottom:4px;">
          "${lineData.text}"
        </div>
        <div style="white-space:pre-wrap;color:#1f2937;margin-bottom:8px;">
          ${c.text}
        </div>
        <div class="replies-container" data-parent="${c._id}"></div>
        <button class="reply-btn text-xs text-blue-600 hover:underline" data-id="${c._id}">Reply</button>
      `;
            pageWrapper.querySelector('.comment-track').appendChild(bubble);


            const repliesContainer = bubble.querySelector('.replies-container');
            replies.forEach(r => {
                const replyDiv = document.createElement('div');
                replyDiv.style.cssText = 'margin-left:16px;margin-top:8px;padding:6px 8px;background:#f3f4f6;border-radius:6px;font-size:12px;';
                replyDiv.innerHTML = `
          <div style="font-weight:600;color:#1e40af;">${r.author || 'User'}</div>
          <div style="color:#374151;">${r.text}</div>
          <div style="font-size:10px;color:#6b7280;margin-top:2px;">
            ${new Date(r.createdAt).toLocaleString('en-IN')}
          </div>
        `;
                repliesContainer.appendChild(replyDiv);
            });


            bubble.querySelectorAll('.edit-btn').forEach(btn => {
                btn.onclick = () => {
                    setEditingComment(c._id);
                    setEditInput(c.text);
                };
            });
            bubble.querySelectorAll('.delete-btn').forEach(btn => {
                btn.onclick = () => deleteComment(c._id);
            });
            bubble.querySelectorAll('.reply-btn').forEach(btn => {
                btn.onclick = () => {
                    setReplyingTo(c._id);
                    setReplyInput('');
                };
            });
        });

        if (selectedLine) {
            const pageWrapper = containerRef.current?.querySelectorAll('.page-wrapper')[selectedLine.page - 1];
            if (pageWrapper) {
                const lineData = lineTexts[selectedLine.page]?.find(l => l.line === selectedLine.line);
                if (lineData) {
                    const y = lineData.y;
                    const sel = document.createElement('div');
                    sel.className = 'line-hl';
                    sel.style.cssText = `
            position:absolute;left:0;top:${y - 12}px;width:100%;height:24px;
            background:rgba(251,191,36,0.3);z-index:6;pointer-events:none;
          `;
                    pageWrapper.querySelector('div')?.appendChild(sel);
                }
            }
        }
    };

    const saveComment = async () => {
        if (!selectedLine || !commentInput.trim()) return;
        const token = localStorage.getItem('token');

        try {
            const payload = {
                page: selectedLine.page,
                line: selectedLine.line,
                text: commentInput,
                x: selectedLine.x,
                y: selectedLine.y
            };

            console.log('Sending:', payload);

            const res = await axios.post(`${API}/api/files/${id}/comments`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setComments(prev => [...prev, res.data.comment]);
            setCommentInput('');
            setShowCommentBox(false);
            setSelectedLine(null);
            setTimeout(() => renderInlineComments(), 100);
        } catch (err) {
            console.error('SAVE ERROR:', err.response?.data);
            alert('Error: ' + (err.response?.data?.error || 'Server error'));
        }
    };

    const saveEdit = async (commentId) => {
        const token = localStorage.getItem('token');
        try {
            const res = await axios.put(
                `${API}/api/files/${id}/comments/${commentId}`,
                { text: editInput },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setComments(prev => prev.map(c => c._id === commentId ? res.data.comment : c));
            setEditingComment(null);
            setEditInput('');
            setTimeout(() => renderInlineComments(), 50);
        } catch {
            alert('Failed to edit');
        }
    };

    const deleteComment = async (commentId) => {
        if (!confirm('Delete this comment?')) return;
        const token = localStorage.getItem('token');
        try {
            await axios.delete(`${API}/api/files/${id}/comments/${commentId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setComments(prev => prev.filter(c => c._id !== commentId));
            setTimeout(() => renderInlineComments(), 50);
        } catch {
            alert('Failed to delete');
        }
    };


    const saveReply = async (parentId) => {
        if (!replyInput.trim()) return;
        const token = localStorage.getItem('token');
        try {
            const res = await axios.post(
                `${API}/api/files/${id}/comments/${parentId}/reply`,
                { text: replyInput },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setComments(prev => prev.map(c => c._id === parentId ? res.data.comment : c));
            setReplyingTo(null);
            setReplyInput('');
            setTimeout(() => renderInlineComments(), 50);
        } catch {
            alert('Failed to reply');
        }
    };

    return (
        <>
            <style jsx global>{`
        /* disable text selection & image dragging to raise friction */
        body { -webkit-user-select: none; -ms-user-select: none; user-select: none; }
        img, canvas { -webkit-user-drag: none; user-drag: none; }
      `}</style>

            <div className="flex min-h-screen bg-gray-50">
                <div className="flex-1 p-6 overflow-auto">
                    <Navbar />
                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">Secure Document Viewer</h1>
                        {meta && (
                            <div className="text-sm text-gray-600">
                                <p><strong>{meta.originalName}</strong></p>
                                <p>Owner: {meta.owner.email}</p>
                            </div>
                        )}
                        <p className="mt-3 text-red-600 font-semibold">
                            Screenshots are BLOCKED (deterrent). Any capture will show watermarks / flash.
                        </p>
                    </div>

                    <div ref={containerRef} className="space-y-8" />
                </div>
                {showCommentBox && selectedLine && (
                    <div style={{
                        position: 'fixed',
                        left: Math.min(selectedLine.x + 20, window.innerWidth - 340),
                        top: selectedLine.canvasTop + selectedLine.y - 50,
                        zIndex: 9999,
                        background: 'white',
                        border: '2px solid #3b82f6',
                        borderRadius: '12px',
                        padding: '14px',
                        width: '320px',
                        boxShadow: '0 12px 30px rgba(0,0,0,0.15)',
                    }}>
                        <div className="flex justify-between items-center mb-3">
                            <h4 className="font-semibold text-blue-700">
                                Add Comment (Page {selectedLine.page} • Line {selectedLine.line})
                            </h4>
                            <button onClick={() => { setShowCommentBox(false); setSelectedLine(null); }} className="text-gray-500 hover:text-red-600">X</button>
                        </div>
                        <div className="text-xs text-gray-600 mb-2 p-2 bg-gray-50 rounded">
                            <strong>Line Text:</strong> {selectedLine.lineText}
                        </div>
                        <textarea value={commentInput} onChange={e => setCommentInput(e.target.value)} placeholder="Your comment..." className="w-full p-3 border border-gray-300 rounded-md text-sm resize-none focus:ring-2 focus:ring-blue-500" rows={4} />
                        <button onClick={saveComment} className="mt-3 w-full bg-blue-600 text-white py-2.5 rounded-md hover:bg-blue-700 font-medium">Save</button>
                    </div>
                )}

                {editingComment && (
                    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ background: 'white', padding: '20px', borderRadius: '12px', width: '400px' }}>
                            <h3 className="font-bold mb-3">Edit Comment</h3>
                            <textarea value={editInput} onChange={e => setEditInput(e.target.value)} className="w-full p-2 border rounded" rows={3} />
                            <div className="flex gap-2 mt-3">
                                <button onClick={() => saveEdit(editingComment)} className="bg-green-600 text-white px-4 py-2 rounded">Save</button>
                                <button onClick={() => { setEditingComment(null); setEditInput(''); }} className="bg-gray-500 text-white px-4 py-2 rounded">Cancel</button>
                            </div>
                        </div>
                    </div>
                )}

                {replyingTo && (
                    <div style={{ position: 'fixed', bottom: 20, right: 20, background: 'white', padding: '16px', borderRadius: '12px', boxShadow: '0 10px 30px rgba(0,0,0,0.2)', width: '300px', zIndex: 10000 }}>
                        <textarea value={replyInput} onChange={e => setReplyInput(e.target.value)} placeholder="Reply..." className="w-full p-2 border rounded" rows={2} />
                        <div className="flex gap-2 mt-2">
                            <button onClick={() => saveReply(replyingTo)} className="bg-blue-600 text-white px-3 py-1 rounded text-sm">Send</button>
                            <button onClick={() => { setReplyingTo(null); setReplyInput(''); }} className="bg-gray-500 text-white px-3 py-1 rounded text-sm">Cancel</button>
                        </div>
                    </div>
                )}

                <p className="fixed bottom-0 left-0 right-0 text-center text-xs text-gray-500 py-1 bg-white border-t">
                    Protected • <ClientTime />
                </p>
            </div>
        </>
    );
}