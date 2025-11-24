const mongoose = require('mongoose');
const SensorData = require('./models/SensorData');
const ConfigData = require('./models/ConfigData');
const ActiveData = require('./models/ActiveData');
const WebSocket = require('ws');
const express = require('express');
const cors = require('cors');

const app = express();

const pass =
    'mongodb+srv://toanpham12102003:ll5cCje6f7P0kKzi@data.xpxj7.mongodb.net/?retryWrites=true&w=majority&appName=data';

// Lưu kết nối đến websocket
const clients = new Set();

// Kết nối tới MongoDB Atlas
mongoose
    .connect(pass, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    })
    .then(() => console.log('Connected to MongoDB Atlas successfully!'))
    .catch((err) => console.error('Failed to connect to MongoDB Atlas:', err));

// Websocket
// Tạo WebSocket server
const wss = new WebSocket.Server({ port: 8080 });

console.log('WebSocket server is running on ws://localhost:8080');

// Hàm kiểm tra chênh lệch dữ liệu
function isSignificantlyDifferent(newData, oldData, threshold = 0.5) {
    if (!oldData) return true; // Nếu không có dữ liệu cũ, luôn lưu mới

    const moistureDiff = Math.abs(newData.moisture - oldData.moisture);
    const temperatureDiff = Math.abs(newData.temperature - oldData.temperature);

    return moistureDiff > threshold || temperatureDiff > threshold;
}

// Hàm kiểm tra cấu hình có thay đổi không
function isConfigDataChange(newData, oldData) {
    if (!oldData) return true; // Nếu không có dữ liệu cũ, luôn lưu mới

    return (
        newData.moi !== oldData.moi ||
        newData.temp !== oldData.temp ||
        newData.mode !== oldData.mode ||
        newData.s !== oldData.s
    );
}

// Websocket nhận dữ liệu từ ESP
wss.on('connection', (ws) => {
    console.log('esp connected');

    // Lưu client vào danh sách
    clients.add(ws);

    // Nhận dữ liệu từ ESP
    ws.on('message', async (message) => {
        try {
            const newData = JSON.parse(message); // Parse dữ liệu JSON từ ESP
            const sensorData = {
                moisture: newData.moisture,
                temperature: newData.temperature,
            };
            const activeData = {
                status: newData.status,
            };

            console.log('Received data:', newData);

            // Lấy dữ liệu cảm biến gần nhất từ MongoDB
            const lastSensorData = await SensorData.findOne()
                .sort({ timestamp: -1 })
                .limit(1);

            // Kiểm tra chênh lệch dữ liệu cảm biến
            if (isSignificantlyDifferent(sensorData, lastSensorData)) {
                // Lưu dữ liệu vào MongoDB
                espData = new SensorData(sensorData);
                const savedData = await espData.save();

                console.log(
                    'Significant change detected. Data saved:',
                    savedData,
                );
            } else {
                console.log('No significant change. Data not saved.');
            }

            // Lấy dữ liệu hoạt động gần nhất từ MongoDB
            const lastActiveData = await ActiveData.findOne()
                .sort({ lstUp: -1 })
                .limit(1);

            // Kiểm tra khác biệt hoạt động
            if (
                lastActiveData == null ||
                activeData.status !== lastActiveData.status
            ) {
                // Lưu dữ liệu vào MongoDB
                espData = new ActiveData(activeData);
                const savedData = await espData.save();

                console.log(
                    'Significant change detected. Data saved:',
                    savedData,
                );
            } else {
                console.log('No significant change. Data not saved.');
            }
        } catch (error) {
            console.error('Error processing data:', error);

            // Gửi phản hồi lại ESP
            ws.send(
                JSON.stringify({
                    message: 'Error processing data',
                    error: error.message,
                }),
            );
        }
    });

    // Xử lý khi ESP ngắt kết nối
    ws.on('close', () => {
        console.log('esp disconnected');

        // Xóa kết nối
        clients.delete(ws);
    });
});

// API
// Sử dụng cors để cho phép yêu cầu từ frontend
app.use(cors());

// Cấu hình API để frontend có thể yêu cầu dữ liệu cảm biến
app.use(express.json());

// API gửi dữ liệu hoạt động máy bơm từ MongoDB
app.get('/api/active-data', async (req, res) => {
    try {
        const data = await ActiveData.find().sort({ lstUp: -1 }).limit(1); // Lấy dữ liệu cảm biến gần nhất
        res.json(data[0] || {});
    } catch (err) {
        console.error('Error fetching active data:', err);
        res.status(500).json({ message: 'Error fetching data' });
    }
});

// API gửi dữ liệu cảm biến từ MongoDB
app.get('/api/sensor-data', async (req, res) => {
    try {
        const data = await SensorData.find().sort({ timestamp: -1 }).limit(1); // Lấy dữ liệu cảm biến gần nhất
        res.json(data[0] || {});
    } catch (err) {
        console.error('Error fetching sensor data:', err);
        res.status(500).json({ message: 'Error fetching data' });
    }
});

// API gửi dữ liệu cấu hình từ MongoDB
app.get('/api/config-data', async (req, res) => {
    try {
        const data = await ConfigData.find().sort({ lstUp: -1 }).limit(1); // Lấy dữ liệu cấu hình gần nhất
        res.json(data[0] || {});
    } catch (err) {
        console.error('Error fetching config data:', err);
        res.status(500).json({ message: 'Error fetching data' });
    }
});

// API nhận hoạt động từ frontend
app.post('/api/active', async (req, res) => {
    const { status } = req.body;

    console.log(status);

    try {
        const newActive = await ActiveData({ status: status });
        await newActive.save();

        console.log(status);

        // Gửi cấu hình mới tới tất cả ESP qua WebSocket
        const activeToSend = JSON.stringify(newActive);
        clients.forEach((client) => {
            if (client.readyState === WebSocket.OPEN) {
                client.send(activeToSend);
            }
        });

        console.log('Config saved:', newActive);

        res.json({ message: 'Config updated successfully' });
    } catch (err) {
        console.error('Error saving config:', err);
        res.status(500).json({ message: 'Error saving config' });
    }
});

// API nhận cấu hình ngưỡng từ frontend
app.post('/api/config', async (req, res) => {
    const { moi, temp, mode, s } = req.body;
    try {
        const existingConfig = await ConfigData.findOne()
            .sort({ lstUp: -1 })
            .limit(1);

        const newConfig = new ConfigData({
            moi: moi,
            temp: temp,
            mode: mode,
            s: s,
        });

        // Kiểm tra nếu cấu hình đã có và cấu hình mới khác cũ, cập nhật cấu hình
        if (isConfigDataChange(newConfig, existingConfig)) {
            // Nếu cấu hình mới khác cấu hình cũ cập nhật cấu hình mới
            await newConfig.save();

            // Gửi cấu hình mới tới tất cả ESP qua WebSocket
            const configToSend = JSON.stringify(newConfig);
            clients.forEach((client) => {
                if (client.readyState === WebSocket.OPEN) {
                    client.send(configToSend);
                }
            });

            console.log('Config saved:', newConfig);
        } else {
            console.log('Config has no change');
            return;
        }

        res.json({ message: 'Config updated successfully' });
    } catch (err) {
        console.error('Error saving config:', err);
        res.status(500).json({ message: 'Error saving config' });
    }
});

// Cấu hình cổng 8081 cho API
app.listen(8081, () => {
    console.log('Server running on port 8081');
});
