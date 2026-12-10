// ParkGuard Sensor Node Firmware (ESP32 DevKit V1)
// Hardware:
//   - DHT22          -> GPIO 4
//   - Piezo Buzzer   -> GPIO 25
//   - 5-LED Bar      -> GPIO 13, 14, 26, 27, 33
//   - MQ-4 (Methane) -> GPIO 34 (ADC1 via 10k/15k voltage divider)
//   - MQ-135 (VOC)   -> GPIO 35 (ADC1 via 10k/15k voltage divider)
//   - CAM Trigger    -> GPIO 16 (pulses HIGH on Level 2+ alarm)
//
// Libraries required in Arduino IDE:
//   - DHT sensor library (Adafruit)
//   - ArduinoJson (v7 or v6)
//   - LittleFS (built-in to ESP32 core)

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <LittleFS.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include "secrets.h"

#define DHT_PIN 4
#define DHT_TYPE DHT22
#define BUZZER_PIN 25
#define CAM_TRIGGER_PIN 16
#define MQ4_PIN 34
#define MQ135_PIN 35

const float ADC_MAX = 4095.0f;
const float VREF = 3.3f;
const float DIVIDER_FACTOR = 25.0f / 15.0f; // (10k + 15k) / 15k

const int LED_PINS[5] = {13, 14, 26, 27, 33};
const unsigned long CALIBRATION_MS = 60000;
const unsigned long SAMPLE_INTERVAL_MS = 3000;
const char* QUEUE_FILE = "/telemetry_queue.jsonl";
const size_t MAX_QUEUE_BYTES = 65536; // Ring cap (~500 buffered readings)

DHT dht(DHT_PIN, DHT_TYPE);

float baselineMq135 = 120.0;
float baselineMq4 = 90.0;
float baselineTemp = 27.0;
unsigned long bootTimeMs = 0;
unsigned long lastSampleMs = 0;
unsigned long sampleCounter = 0;
int lastAlertLevel = 0;

int readAvgRaw(int pin, int samples = 20) {
  long sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(pin);
    delay(5);
  }
  return (int)(sum / samples);
}

float rawToVoltage(int raw) {
  return (raw / ADC_MAX) * VREF * DIVIDER_FACTOR;
}

int evaluateLocalAlertLevel(int mq135, int mq4, float tempC) {
  if (tempC >= 48.0f && mq135 >= 600) return 3;
  if (tempC >= 38.0f && mq135 >= 450 && mq4 >= 200) return 2;
  if (mq4 >= 700) return 2;
  if (mq135 >= (baselineMq135 + 160) || mq4 >= (baselineMq4 + 160)) return 1;
  return 0;
}

void updateOutputs(int level) {
  // 5-LED bar: 1 LED = Normal, 2-3 = Warning, 4 = Alarm, 5 = Emergency
  int litLeds = (level == 0) ? 1 : (level == 1) ? 3 : (level == 2) ? 4 : 5;
  for (int i = 0; i < 5; i++) {
    digitalWrite(LED_PINS[i], i < litLeds ? HIGH : LOW);
  }

  if (level >= 2) {
    tone(BUZZER_PIN, level >= 3 ? 2200 : 1400, 350);
  } else if (level == 1) {
    tone(BUZZER_PIN, 900, 100);
  } else {
    noTone(BUZZER_PIN);
  }

  // Pulse ESP32-CAM trigger only on upward transition into Level 2+
  if (level >= 2 && lastAlertLevel < 2) {
    digitalWrite(CAM_TRIGGER_PIN, HIGH);
    delay(150);
    digitalWrite(CAM_TRIGGER_PIN, LOW);

    if (strlen(CAM_TRIGGER_URL) > 0 && WiFi.status() == WL_CONNECTED) {
      HTTPClient camHttp;
      camHttp.begin(CAM_TRIGGER_URL);
      camHttp.GET();
      camHttp.end();
    }
  }
  lastAlertLevel = level;
}

void appendToOfflineQueue(const String& jsonLine) {
  File f = LittleFS.open(QUEUE_FILE, "a");
  if (!f) return;
  if (f.size() > MAX_QUEUE_BYTES) {
    f.close();
    LittleFS.remove(QUEUE_FILE); // Rotate ring buffer when full
    f = LittleFS.open(QUEUE_FILE, "w");
    if (!f) return;
  }
  f.println(jsonLine);
  f.close();
}

bool postTelemetryPacket(const String& jsonLine) {
  if (WiFi.status() != WL_CONNECTED) return false;
  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/telemetry";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-key", DEVICE_API_KEY);
  http.setTimeout(4000);

  int code = http.POST(jsonLine);
  http.end();
  return (code >= 200 && code < 300);
}

void flushOfflineQueue() {
  if (!LittleFS.exists(QUEUE_FILE) || WiFi.status() != WL_CONNECTED) return;
  File f = LittleFS.open(QUEUE_FILE, "r");
  if (!f) return;

  String remaining = "";
  bool failed = false;
  while (f.available()) {
    String line = f.readStringUntil('\n');
    line.trim();
    if (line.length() == 0) continue;
    if (!failed && postTelemetryPacket(line)) {
      delay(40);
    } else {
      failed = true;
      remaining += line + "\n";
    }
  }
  f.close();

  if (remaining.length() == 0) {
    LittleFS.remove(QUEUE_FILE);
  } else {
    File out = LittleFS.open(QUEUE_FILE, "w");
    if (out) {
      out.print(remaining);
      out.close();
    }
  }
}

void runCalibration() {
  Serial.println("{\"status\":\"calibrating\",\"duration_sec\":60}");
  unsigned long start = millis();
  long sum135 = 0, sum4 = 0;
  float sumTemp = 0;
  int count = 0;

  while (millis() - start < CALIBRATION_MS) {
    int r135 = readAvgRaw(MQ135_PIN);
    int r4 = readAvgRaw(MQ4_PIN);
    float t = dht.readTemperature();
    sum135 += r135;
    sum4 += r4;
    if (!isnan(t)) sumTemp += t;
    count++;

    // Sweep LEDs during 60s warm-up calibration
    int idx = (count % 5);
    for (int i = 0; i < 5; i++) digitalWrite(LED_PINS[i], i == idx ? HIGH : LOW);
    delay(500);
  }

  if (count > 0) {
    baselineMq135 = sum135 / (float)count;
    baselineMq4 = sum4 / (float)count;
    baselineTemp = sumTemp / (float)count;
  }
  Serial.printf("{\"status\":\"calibrated\",\"baseline_mq135\":%.1f,\"baseline_mq4\":%.1f,\"baseline_temp\":%.1f}\n",
                baselineMq135, baselineMq4, baselineTemp);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db); // 0 to ~3.3V range
  dht.begin();

  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(CAM_TRIGGER_PIN, OUTPUT);
  digitalWrite(CAM_TRIGGER_PIN, LOW);
  for (int i = 0; i < 5; i++) {
    pinMode(LED_PINS[i], OUTPUT);
    digitalWrite(LED_PINS[i], LOW);
  }

  LittleFS.begin(true);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long wifiStart = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - wifiStart < 10000) {
    delay(250);
  }

  runCalibration();
  bootTimeMs = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastSampleMs < SAMPLE_INTERVAL_MS) {
    delay(50);
    return;
  }
  lastSampleMs = now;
  sampleCounter++;

  int mq135 = readAvgRaw(MQ135_PIN);
  int mq4 = readAvgRaw(MQ4_PIN);
  float mq135V = rawToVoltage(mq135);
  float mq4V = rawToVoltage(mq4);
  float tempC = dht.readTemperature();
  float humidity = dht.readHumidity();
  if (isnan(tempC)) tempC = baselineTemp;
  if (isnan(humidity)) humidity = 50.0f;

  int localLevel = evaluateLocalAlertLevel(mq135, mq4, tempC);
  updateOutputs(localLevel);

  JsonDocument doc;
  doc["bay_code"] = BAY_CODE;
  doc["mq135_raw"] = mq135;
  doc["mq135_voltage"] = roundf(mq135V * 100.0f) / 100.0f;
  doc["mq4_raw"] = mq4;
  doc["mq4_voltage"] = roundf(mq4V * 100.0f) / 100.0f;
  doc["temp_c"] = roundf(tempC * 10.0f) / 10.0f;
  doc["humidity"] = roundf(humidity * 10.0f) / 10.0f;
  doc["local_level"] = localLevel;
  doc["event_hash"] = String(BAY_CODE) + "-" + String(now) + "-" + String(sampleCounter);

  String payload;
  serializeJson(doc, payload);
  Serial.println(payload);

  if (WiFi.status() == WL_CONNECTED) {
    flushOfflineQueue();
    if (!postTelemetryPacket(payload)) {
      appendToOfflineQueue(payload);
    }
  } else {
    WiFi.reconnect();
    appendToOfflineQueue(payload);
  }
}
