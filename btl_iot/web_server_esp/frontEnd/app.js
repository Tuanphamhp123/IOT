const speed = document.getElementById('speed');
const moistureThresholdInput = document.getElementById('moistureThreshold');
const temperatureThresholdInput = document.getElementById(
    'temperatureThreshold',
);
const autoControlBtn = document.getElementById('modeButton');

let autoControlEnabled = true; // Biến lưu trạng thái tự động
let pumpState = 'off'; // Biến lưu trạng thái máy bơm

// Lấy dữ liệu hoạt động qua API
function getActiveDataFromAPI() {
    fetch('http://localhost:8081/api/active-data')
        .then((response) => response.json())
        .then((data) => {
            updateActiveData(data);
        })
        .catch((error) => {
            console.error('Error fetching sensor data:', error);
        });
}

// Lấy dữ liệu cảm biến qua API
function getSensorDataFromAPI() {
    fetch('http://localhost:8081/api/sensor-data')
        .then((response) => response.json())
        .then((data) => {
            updateSensorData(data);
        })
        .catch((error) => {
            console.error('Error fetching sensor data:', error);
        });
}

// Lấy dữ liệu cấu hình qua API
function getConfigDataFromAPI() {
    fetch('http://localhost:8081/api/config-data')
        .then((response) => response.json())
        .then((data) => {
            updateConfigData(data);
        })
        .catch((error) => {
            console.error('Error fetching config data:', error);
        });
}

// Cập nhật giá trị tốc độ ở giao diện
function updateSpeed() {
    const speedValue = document.getElementById('speed').value;
    document.getElementById(
        'speedValue',
    ).textContent = `Tốc độ: ${speedValue}%`;
}

// Cập nhật dữ liệu cảm biến lên giao diện
function updateSensorData(data) {
    document.getElementById(
        'moisture',
    ).innerText = `Moisture: ${data.moisture}%`;

    document.getElementById(
        'temperature',
    ).innerText = `Temperature: ${data.temperature}°C`;
}

// Cập nhật dữ liệu hoạt động máy bơm lên giao diện
function updateActiveData(data) {
    pumpState = data.status;

    if (pumpState == 'on') {
        pumpButton.textContent = 'Tắt máy bơm'; // Thay đổi văn bản của nút
        pumpButton.style.backgroundColor = '#dc3545'; // Màu đỏ khi bật máy bơm
    } else {
        pumpButton.textContent = 'Bật máy bơm'; // Thay đổi văn bản của nút
        pumpButton.style.backgroundColor = '#28a745'; // Màu xanh khi tắt máy bơm
    }
}

// Cập nhật dữ liệu cấu hình lên giao diện
function updateConfigData(data) {
    document.getElementById('moistureThreshold').value = data.moi;
    document.getElementById('temperatureThreshold').value = data.temp;
    document.getElementById('speed').value = data.s;

    const statusText = data.mode === 'a' ? 'Tự động' : 'Thủ công';

    autoControlEnabled = data.mode === 'a' ? true : false;

    document.getElementById('speedValue').textContent = `Tốc độ: ${data.s}%`;
    document.getElementById(
        'modeButton',
    ).innerText = `Chế độ hiện tại: ${statusText}`;
}

// Bật tắt máy bơm
function togglePump() {
    pumpState = pumpState == 'on' ? 'off' : 'on'; // Đảo trạng thái máy bơm
    const pumpButton = document.getElementById('pumpButton');

    if (pumpState == 'on') {
        pumpButton.textContent = 'Tắt máy bơm'; // Thay đổi văn bản của nút
        pumpButton.style.backgroundColor = '#dc3545'; // Màu đỏ khi bật máy bơm
        // Gửi tín hiệu tới ESP hoặc Arduino để bật máy bơm
        sendPumpControl('on');
    } else {
        pumpButton.textContent = 'Bật máy bơm'; // Thay đổi văn bản của nút
        pumpButton.style.backgroundColor = '#28a745'; // Màu xanh khi tắt máy bơm
        // Gửi tín hiệu tới ESP hoặc Arduino để tắt máy bơm
        sendPumpControl('off');
    }
}

// Chuyển trạng thái tự động/ thủ công
function toggleAutoControl() {
    autoControlEnabled = !autoControlEnabled;

    const statusText = autoControlEnabled === true ? 'Tự động' : 'Thủ công';
    document.getElementById(
        'modeButton',
    ).innerText = `Chế độ hiện tại: ${statusText}`;
}

// Gửi trạng thái mới đến server
function sendPumpControl(status) {
    console.log(status);

    fetch('http://localhost:8081/api/active', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
    })
        .then((response) => response.json())
        .then((data) => {
            console.log('Pump control updated:', data);
        })
        .catch((error) => {
            console.error('Error updating pump control:', error);
        });
}

// Gửi cấu hình đến server (ngưỡng cảm biến)
function sendConfig() {
    const moi = moistureThresholdInput.value;
    const temp = temperatureThresholdInput.value;
    const mode = autoControlEnabled === true ? 'a' : 'm';
    const s = speed.value;

    console.log(mode);

    const config = { moi, temp, mode, s };

    fetch('http://localhost:8081/api/config', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(config),
    })
        .then((response) => response.json())
        .then((data) => {
            console.log('Config updated:', data);
        })
        .catch((error) => {
            console.error('Error updating config:', error);
        });
}

// Xử lý sự kiện nút chuyển chế độ
autoControlBtn.addEventListener('click', () => {
    toggleAutoControl();
    sendConfig(); // Gửi ngưỡng cấu hình mới
});

// Khi trang web được tải, kết nối WebSocket
window.onload = () => {
    // Gọi API đến database nhận dữ liệu
    getActiveDataFromAPI();
    getSensorDataFromAPI();
    getConfigDataFromAPI();
};
