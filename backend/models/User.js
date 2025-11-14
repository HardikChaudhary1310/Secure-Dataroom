const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    email: { type: String, unique: true },
    passwordHash: String,
    name: String
});

module.exports = mongoose.model('User', UserSchema);
