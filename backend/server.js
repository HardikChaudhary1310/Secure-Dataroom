require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

const authRouter = require('./routes/auth');
const fileRouter = require('./routes/files');

app.use('/api/auth', authRouter);
app.use('/api/files', fileRouter);

console.log('Auth router mounted on /api/auth');
console.log('Files router mounted on /api/files');

mongoose
    .connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/securepdf')
    .then(() => console.log('MongoDB connected'))
    .catch(err => console.error(err));


const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`API running → http://localhost:${PORT}`);
});
