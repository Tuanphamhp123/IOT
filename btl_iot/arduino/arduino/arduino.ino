#include <DHT.h>
#include <ArduinoJson.h>
#include <SoftwareSerial.h>

#define DHTPIN A2           // Chân cảm biến DHT
#define DHTTYPE DHT11       // Loại cảm biến DHT11
#define SOIL_SENSOR_PIN A0  // Chân cảm biến độ ẩm đất
#define PUMP_ENA 5          // Chân điều khiển tốc độ máy bơm
#define PUMP_IN1 7          // Chân điều khiển bật/tắt máy bơm
#define PUMP_IN2 8          // Chân điều khiển bật/tắt máy bơm

SoftwareSerial espSerial(10, 11);  // RX = 10, TX = 11
DHT dht(DHTPIN, DHTTYPE);

unsigned long currentMillis;

unsigned long previousMillis_send_data = 0;
unsigned long start_water = 0;

const long interval_send_data = 5000;
const long time_water = 20000;

bool motorState = false;

int moi_config;
int temp_config;
const char* mode;
int speed;
const char* pumpState = "off";

void setup() {
  Serial.begin(9600);
  // Khởi tạo SoftwareSerial để giao tiếp với ESP
  espSerial.begin(9600);
  dht.begin();  // Khởi động cảm biến DHT

  pinMode(SOIL_SENSOR_PIN, INPUT);
  pinMode(PUMP_ENA, OUTPUT);
  pinMode(PUMP_IN1, OUTPUT);
  pinMode(PUMP_IN2, OUTPUT);

  digitalWrite(PUMP_IN1, LOW);  // Tắt máy bơm ban đầu
  digitalWrite(PUMP_IN2, LOW);
  analogWrite(PUMP_ENA, 0);
}

void loop() {
  currentMillis = millis();  // Lấy thời gian hiện tại

  // Điều khiển máy bơm từ server
  controlPump();

  // Tự động tưới
  if (mode == "a") {
    autoPumb();
  }

  // Nhận dữ liệu từ ESP
  if (espSerial.available() > 0) {
    // Nhận JSON từ ESP
    String jsonReceived = espSerial.readStringUntil('\n');  // Đọc JSON đến khi gặp '\n'

    // Phân tích JSON (parse)
    StaticJsonDocument<256> doc;
    DeserializationError error = deserializeJson(doc, jsonReceived);


    if (error) {
      return;
    }

    Serial.println(jsonReceived);

    // Truy cập dữ liệu từ JSON
    moi_config = doc["moi"];
    temp_config = doc["temp"];
    mode = doc["mode"];
    speed = doc["s"];
    pumpState = doc["status"];
  }

  if (currentMillis - previousMillis_send_data >= interval_send_data) {
    previousMillis_send_data = currentMillis;  // Cập nhật thời điểm thực hiện hành động
    sendData();
  }
}

// Hàm điều khiển máy bơm theo JSON từ NodeMCU
void controlPump() {
  if (pumpState == "on") {
    digitalWrite(PUMP_IN1, HIGH);  // Bật máy bơm
    digitalWrite(PUMP_IN2, LOW);
    analogWrite(PUMP_ENA, speed);  // Điều chỉnh tốc độ máy bơm
  } else {
    digitalWrite(PUMP_IN1, LOW);  // Tắt máy bơm
    digitalWrite(PUMP_IN2, LOW);
    analogWrite(PUMP_ENA, 0);
  }
}

void autoPumb() {
  // Kiểm tra nếu động cơ có bật không
  if (!motorState) {
    int soilMoisture = analogRead(SOIL_SENSOR_PIN);
    soilMoisture = map(soilMoisture, 1023, 0, 0, 100);  // Quy đổi độ ẩm đất về %

    // Đọc nhiệt độ từ cảm biến DHT
    float temperature = dht.readTemperature();

    if (soilMoisture > moi_config || temperature > temp_config) {
      start_water = currentMillis;
      motorState = true;
      pumpState = "on";

      digitalWrite(PUMP_IN1, HIGH);  // Bật máy bơm
      digitalWrite(PUMP_IN2, LOW);
      analogWrite(PUMP_ENA, speed);  // Điều chỉnh tốc độ máy bơm
    }
  }

  // Kiểm tra nếu động cơ đang bật và đã chạy quá 20 giây
  if (motorState && (currentMillis - start_water >= time_water)) {
    motorState = false;
    pumpState = "off";

    digitalWrite(PUMP_IN1, LOW);  // Tắt máy bơm
    digitalWrite(PUMP_IN2, LOW);
    analogWrite(PUMP_ENA, 0);
  }
}

// Hàm đọc dữ liệu cảm biến và gửi dưới dạng JSON
void sendData() {
  // Đọc độ ẩm đất
  int soilMoisture = analogRead(SOIL_SENSOR_PIN);
  soilMoisture = map(soilMoisture, 1023, 0, 0, 100);  // Quy đổi độ ẩm đất về %

  // Đọc nhiệt độ từ cảm biến DHT
  float temperature = dht.readTemperature();

  // Tạo đối tượng JSON để lưu thông tin độ ẩm và nhiệt độ
  StaticJsonDocument<200> responseDoc;
  responseDoc["moisture"] = soilMoisture;
  responseDoc["temperature"] = temperature;
  responseDoc["status"] = pumpState;

  // Chuyển đối tượng JSON thành chuỗi và gửi tới NodeMCU
  String response;
  serializeJson(responseDoc, response);
  espSerial.println(response);
}
