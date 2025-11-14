const mongoose = require('mongoose');

const replySchema = new mongoose.Schema({
    text: String,
    author: String,
    createdAt: Date
}, { _id: false });

const commentSchema = new mongoose.Schema({
    page: Number,
    line: Number,
    text: String,
    author: String,
    createdAt: Date,
    editedAt: Date,
    x: Number,
    y: Number,
    width: Number,
    height: Number,
    replies: [replySchema]
}, { _id: true });

const fileSchema = new mongoose.Schema({
    originalName: String,
    filename: String,
    path: String,
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    viewers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    permissions: {
        canDownload: { type: Boolean, default: false },
        canCopy: { type: Boolean, default: false }
    },
    comments: [commentSchema]
});

module.exports = mongoose.model('File', fileSchema);
