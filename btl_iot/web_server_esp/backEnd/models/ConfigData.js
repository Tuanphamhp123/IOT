const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const configSchema = new Schema({
    moi: { type: Number, required: true, default: 40 }, // Ngưỡng độ ẩm
    temp: { type: Number, required: true, default: 30 }, // Ngưỡng nhiệt độ
    mode: { type: String, enum: ['a', 'm'], default: 'a' }, // Chế độ tự động hoặc thủ công
    s: { type: Number, required: true, default: 100 }, // Tốc độ máy bơm
    lstUp: { type: Date, default: Date.now }, // Thời gian cập nhật cấu hình
});

const ConfigData = mongoose.model('ConfigData', configSchema);

module.exports = ConfigData;
