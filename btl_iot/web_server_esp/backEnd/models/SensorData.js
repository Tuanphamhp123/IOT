const mongoose = require('mongoose');

// Định nghĩa schema cho dữ liệu cảm biến
const sensorDataSchema = new mongoose.Schema({
    moisture: { type: Number, required: true }, // Độ ẩm đất (%)
    temperature: { type: Number, required: true }, // Nhiệt độ (°C)
    timestamp: { type: Date, default: Date.now }, // Thời gian nhận dữ liệu
});

// Tạo model từ schema
const SensorData = mongoose.model('SensorData', sensorDataSchema);

module.exports = SensorData;
