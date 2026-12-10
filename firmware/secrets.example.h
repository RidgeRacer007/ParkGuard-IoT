#pragma once

// Copy this file to secrets.h (which is gitignored) and fill in your values.
#define WIFI_SSID "YOUR_2_4GHZ_WIFI_SSID"
#define WIFI_PASS "YOUR_WIFI_PASSWORD"

// Phase 2 (local): "http://192.168.1.50:3000"
// Phase 3 (cloud): "https://parkguard.yourdomain.com"
#define API_BASE_URL "http://192.168.1.50:3000"

// Node identity (change per ESP32: "B2-04" on Node 1, "B2-05" on Node 2)
#define BAY_CODE "B2-04"
#define DEVICE_API_KEY "pg-dev-b2-04-key"

// Optional: set ESP32-CAM local IP if triggering snapshot over Wi-Fi,
// or wire CAM_TRIGGER_PIN (GPIO 16) directly to ESP32-CAM GPIO 13.
#define CAM_TRIGGER_URL ""
