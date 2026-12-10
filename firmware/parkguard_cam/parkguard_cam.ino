// ParkGuard ESP32-CAM Snapshot Uploader
// Board: "AI Thinker ESP32-CAM", PSRAM: Enabled
// Triggered either by GPIO 13 rising edge from ESP32 #1 (GPIO 16)
// OR by HTTP GET /snap from the sensor node / control room.

#include "esp_camera.h"
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include "secrets.h"

#define TRIGGER_IN_PIN 13

// AI-Thinker camera pins (verified against cam_selftest.ino)
#define PWDN_GPIO_NUM 32
#define RESET_GPIO_NUM -1
#define XCLK_GPIO_NUM 0
#define SIOD_GPIO_NUM 26
#define SIOC_GPIO_NUM 27
#define Y9_GPIO_NUM 35
#define Y8_GPIO_NUM 34
#define Y7_GPIO_NUM 39
#define Y6_GPIO_NUM 36
#define Y5_GPIO_NUM 21
#define Y4_GPIO_NUM 19
#define Y3_GPIO_NUM 18
#define Y2_GPIO_NUM 5
#define VSYNC_GPIO_NUM 25
#define HREF_GPIO_NUM 23
#define PCLK_GPIO_NUM 22

WebServer server(80);
unsigned long lastCaptureMs = 0;

bool initCamera() {
  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0;
  c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = Y2_GPIO_NUM; c.pin_d1 = Y3_GPIO_NUM; c.pin_d2 = Y4_GPIO_NUM; c.pin_d3 = Y5_GPIO_NUM;
  c.pin_d4 = Y6_GPIO_NUM; c.pin_d5 = Y7_GPIO_NUM; c.pin_d6 = Y8_GPIO_NUM; c.pin_d7 = Y9_GPIO_NUM;
  c.pin_xclk = XCLK_GPIO_NUM; c.pin_pclk = PCLK_GPIO_NUM;
  c.pin_vsync = VSYNC_GPIO_NUM; c.pin_href = HREF_GPIO_NUM;
  c.pin_sccb_sda = SIOD_GPIO_NUM; c.pin_sccb_scl = SIOC_GPIO_NUM;
  c.pin_pwdn = PWDN_GPIO_NUM; c.pin_reset = RESET_GPIO_NUM;
  c.xclk_freq_hz = 20000000;
  c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = FRAMESIZE_SVGA;
  c.jpeg_quality = 12;
  c.fb_count = psramFound() ? 2 : 1;
  c.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;
  c.grab_mode = CAMERA_GRAB_LATEST;

  return esp_camera_init(&c) == ESP_OK;
}

bool captureAndUpload() {
  if (WiFi.status() != WL_CONNECTED) return false;
  camera_fb_t* fb = esp_camera_fb_get();
  if (!fb) {
    Serial.println("Camera capture failed");
    return false;
  }

  HTTPClient http;
  String url = String(API_BASE_URL) + "/api/snapshots";
  http.begin(url);
  http.addHeader("Content-Type", "image/jpeg");
  http.addHeader("x-device-key", DEVICE_API_KEY);
  http.setTimeout(8000);

  int code = http.POST(fb->buf, fb->len);
  Serial.printf("Snapshot upload HTTP %d (%u bytes)\n", code, fb->len);
  http.end();
  esp_camera_fb_return(fb);

  return (code >= 200 && code < 300);
}

void handleHttpTrigger() {
  bool ok = captureAndUpload();
  server.send(ok ? 200 : 500, "application/json", ok ? "{\"uploaded\":true}" : "{\"uploaded\":false}");
}

void setup() {
  Serial.begin(115200);
  pinMode(TRIGGER_IN_PIN, INPUT_PULLDOWN);

  if (!initCamera()) {
    Serial.println("Camera init FAILED");
    return;
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(400);
  }

  server.on("/snap", handleHttpTrigger);
  server.begin();
  Serial.print("ESP32-CAM ready at http://");
  Serial.println(WiFi.localIP());
}

void loop() {
  server.handleClient();

  if (digitalRead(TRIGGER_IN_PIN) == HIGH && millis() - lastCaptureMs > 10000) {
    lastCaptureMs = millis();
    captureAndUpload();
  }
}
