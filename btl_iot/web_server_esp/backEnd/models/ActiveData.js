const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const activeSchema = new Schema({
    status: { type: String, enum: ['on', 'off'], default: 'off' }, // Bật hoặc tắt
    lstUp: { type: Date, default: Date.now }, // Thời gian cập nhật cấu hình
});

const ActiveData = mongoose.model('ActiveData', activeSchema);

module.exports = ActiveData;
