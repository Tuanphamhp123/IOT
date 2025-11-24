#include <ESP8266WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>

// Thông tin Wi-Fi
const char* ssid = "Mr Long";                  // Tên Wi-Fi
const char* password = "phamthanhlonghp1996";  // Mật khẩu Wi-Fi

// Thông tin server WebSocket
const char* websocket_host = "192.168.1.10";  // Địa chỉ server (vd: "192.168.1.100" hoặc tên miền)
const uint16_t websocket_port = 8080;         // Cổng WebSocket (vd: 8080)

// Khởi tạo WebSocket
WebSocketsClient webSocket;

void setup() {
  Serial.begin(9600);  // Giao tiếp với Arduino
  WiFi.begin(ssid, password);

  // Chờ kết nối Wi-Fi
  Serial.print("Connecting to Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected to Wi-Fi");

  // Kết nối WebSocket
  webSocket.begin(websocket_host, websocket_port, "/");  // Đường dẫn WebSocket server
  webSocket.onEvent(webSocketEvent);

  Serial.println("WebSocket initialized");
}

void loop() {
  webSocket.loop();  // Lắng nghe WebSocket

  // Kiểm tra nếu có dữ liệu từ Arduino
  if (Serial.available() > 0) {
    String data = Serial.readStringUntil('\n');  // Đọc dữ liệu từ Arduino
    data.trim();

    StaticJsonDocument<200> doc;
    DeserializationError error = deserializeJson(doc, data);

    if (!error) {
      // Chuyển JSON thành chuỗi để gửi
      String jsonData;
      serializeJson(doc, jsonData);

      // Gửi dữ liệu qua WebSocket
      webSocket.sendTXT(jsonData);

      Serial.println(jsonData);

    } else {
      Serial.println("Invalid JSON format from Arduino");
    }
  }
}

// Hàm xử lý JSON
String configJSON(String jsonString) {
  StaticJsonDocument<512> doc;
  DeserializationError error = deserializeJson(doc, jsonString);

  if (error) {
    Serial.println("JSON parse failed!");
    return "{}";  // Trả về chuỗi JSON rỗng nếu lỗi
  }

  // Xoá trường "_id" khỏi JSON
  doc.remove("_id");
  doc.remove("__v");
  doc.remove("lstUp");

  // Chuyển đổi JSON sang chuỗi để gửi
  String configJSON;
  serializeJson(doc, configJSON);
  return configJSON;
}

// Xử lý sự kiện WebSocket
void webSocketEvent(WStype_t type, uint8_t* payload, size_t length) {
  String jsonReceived;
  String newJSON;

  switch (type) {
    case WStype_DISCONNECTED:
      Serial.println("WebSocket Disconnected");
      break;
    case WStype_CONNECTED:
      Serial.println("WebSocket Connected");
      break;
    case WStype_TEXT:
      jsonReceived = String((char*)payload);

      newJSON = configJSON(jsonReceived);

      if (!newJSON.isEmpty()) {
        Serial.println(newJSON);
      }

      break;
    default:
      break;
  }
}
