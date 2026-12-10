#include <DHT.h>

#define DHTPIN    4     // D4
#define DHTTYPE   DHT22
#define MQ4_PIN   34    // D34
#define MQ135_PIN 35    // D35

DHT dht(DHTPIN, DHTTYPE);

const float ADC_MAX = 4095.0;
const float VREF = 3.3;
const float DIVIDER_FACTOR = 25.0 / 15.0;  // (10k+15k)/15k, to recover the real AO voltage

int readAvg(int pin, int samples = 20) {
  long sum = 0;
  for (int i = 0; i < samples; i++) {
    sum += analogRead(pin);
    delay(5);
  }
  return sum / samples;
}

void setup() {
  Serial.begin(115200);
  dht.begin();

  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);   // 0 to ~3.3V range

  Serial.println("Warming up MQ sensors (60 s)...");
  delay(3000);  // MQ heaters need time; ideally burn in for 24h on first use
}

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();

  int mq4Raw   = readAvg(MQ4_PIN);
  int mq135Raw = readAvg(MQ135_PIN);

  float mq4V   = (mq4Raw   / ADC_MAX) * VREF * DIVIDER_FACTOR;
  float mq135V = (mq135Raw / ADC_MAX) * VREF * DIVIDER_FACTOR;

  if (isnan(temp) || isnan(hum)) {
    Serial.println("DHT22 read failed!");
  } else {
    Serial.printf("Temp: %.1f C | Hum: %.1f %%\n", temp, hum);
  }

  Serial.printf("MQ4   (methane/CH4)  raw: %d  voltage: %.2f V\n", mq4Raw, mq4V);
  Serial.printf("MQ135 (air quality)  raw: %d  voltage: %.2f V\n", mq135Raw, mq135V);
  Serial.println("-----------------------------");

  delay(2000);  // DHT22 needs at least 2 s between reads
}