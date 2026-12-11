export const STUDY_BENCHMARKS = {
  mq135: {
    label: "Air / Smoke (MQ-135)",
    unit: "ppm",
    normalMax: 280,
    alarmMin: 450,
    criticalMin: 600,
    maxScale: 1000,
    basis: "ASHRAE 62.1 Garage Ventilation & Hanwei MQ-135 VOC Curve"
  },
  mq4: {
    label: "Methane / CNG (MQ-4)",
    unit: "ppm",
    normalMax: 250,
    alarmMin: 550,
    criticalMin: 700,
    maxScale: 1000,
    basis: "EN 50194 / NFPA 88A Lower Explosive Limit (LEL) Watch"
  },
  temp: {
    label: "Temperature (DHT22)",
    unit: "°C",
    normalMax: 37.0,
    alarmMin: 38.0,
    criticalMin: 48.0,
    maxScale: 80.0,
    basis: "UL 268 / SAE EV Thermal Runaway & Ambient Garage Limit"
  },
  humidity: {
    label: "Humidity (DHT22)",
    unit: "%",
    normalMin: 40,
    normalMax: 65,
    criticalDrop: 36,
    maxScale: 100,
    basis: "ASHRAE Comfort / Dry-Plume Thermal Gradient Indicator"
  }
};

export const SCENARIO_CARDS = [
  {
    id: "normal",
    num: "01",
    category: "BASELINE",
    title: "Normal baseline",
    description: "Routine air, gas, temperature and humidity readings.",
    tag: "Level 0",
    bayCode: "B2-04",
    reading: { mq135_raw: 112, mq4_raw: 84, temp_c: 27.3, humidity: 54 },
    classification: "normal",
    alert_level: 0,
    risk_score: 12,
    confidence: 97,
    benchmarkVerdict: "All 4 metrics stay well below ASHRAE/NFPA safe ceilings — no alert triggered."
  },
  {
    id: "exhaust",
    num: "02",
    category: "AIR QUALITY",
    title: "Vehicle exhaust",
    description: "Elevated gas reading without a fire signal.",
    tag: "Trend check",
    bayCode: "B2-04",
    reading: { mq135_raw: 385, mq4_raw: 140, temp_c: 31.4, humidity: 51 },
    classification: "exhaust",
    alert_level: 1,
    risk_score: 32,
    confidence: 85,
    benchmarkVerdict: "MQ-135 (385 ppm) exceeds 280 ppm air benchmark while Temp (31.4°C) stays safe — Level 1 Warning only."
  },
  {
    id: "firecracker_smoke",
    num: "03",
    category: "SEASONAL",
    title: "Festival smoke",
    description: "Short smoke event to review nuisance-alarm handling.",
    tag: "Smoke check",
    bayCode: "B2-04",
    reading: { mq135_raw: 410, mq4_raw: 115, temp_c: 29.1, humidity: 44 },
    classification: "firecracker_smoke",
    alert_level: 1,
    risk_score: 36,
    confidence: 82,
    benchmarkVerdict: "MQ-135 (410 ppm) exceeds 280 ppm with a transient humidity dip — filtered to Level 1 nuisance watch."
  },
  {
    id: "cng_leak",
    num: "04",
    category: "GAS HAZARD",
    title: "CNG / gas leak",
    description: "High gas reading with a modest temperature change.",
    tag: "Gas rise",
    bayCode: "B2-04",
    reading: { mq135_raw: 220, mq4_raw: 760, temp_c: 28.0, humidity: 53 },
    classification: "cng_leak",
    alert_level: 2,
    risk_score: 74,
    confidence: 90,
    benchmarkVerdict: "MQ-4 (760 ppm) exceeds 550 ppm CNG leak benchmark while Temp stays < 37°C — Level 2 Alarm + Camera!"
  },
  {
    id: "ev_fault",
    num: "05",
    category: "HEAT RISE",
    title: "EV battery heat",
    description: "Temperature climbs while air-quality readings change.",
    tag: "Heat trend",
    bayCode: "B2-04",
    reading: { mq135_raw: 610, mq4_raw: 280, temp_c: 41.5, humidity: 44 },
    classification: "ev_fault",
    alert_level: 2,
    risk_score: 78,
    confidence: 88,
    benchmarkVerdict: "Temp (41.5°C > 38°C) and MQ-135 (610 ppm > 450 ppm) exceed EV thermal off-gassing limits — Level 2 Alarm!"
  },
  {
    id: "vehicle_fire",
    num: "06",
    category: "FIRE",
    title: "Vehicle fire",
    description: "Combined heat, gas and smoke readings at one node.",
    tag: "High alert",
    bayCode: "B2-04",
    reading: { mq135_raw: 895, mq4_raw: 345, temp_c: 58.2, humidity: 33 },
    classification: "vehicle_fire",
    alert_level: 3,
    risk_score: 91,
    confidence: 94,
    benchmarkVerdict: "MQ-135 (895 ppm > 600), Temp (58.2°C > 48°C), and dry RH (33% < 36%) breach fire thresholds — Level 3 Emergency!"
  },
  {
    id: "explosion",
    num: "07",
    category: "COMBINED HAZARD",
    title: "Rapid fire / gas event",
    description: "Fast rise in heat and gas with a smoke signal; heuristic check.",
    tag: "Critical pattern",
    bayCode: "B2-04",
    reading: { mq135_raw: 950, mq4_raw: 640, temp_c: 64.0, humidity: 26 },
    classification: "explosion",
    alert_level: 3,
    risk_score: 96,
    confidence: 95,
    benchmarkVerdict: "All 4 sensors breach critical limits (950 ppm, 640 ppm, 64.0°C, 26% RH) — immediate Level 3 blast alert!"
  },
  {
    id: "unwarranted_fire",
    num: "08",
    category: "VERIFICATION",
    title: "Unexpected fire signal",
    description: "Fire signal appears outside a registered event window.",
    tag: "Verify event",
    bayCode: "B2-04",
    reading: { mq135_raw: 840, mq4_raw: 310, temp_c: 54.5, humidity: 35 },
    classification: "unwarranted_fire",
    alert_level: 3,
    risk_score: 89,
    confidence: 91,
    benchmarkVerdict: "MQ-135 (840 ppm) & Temp (54.5°C) exceed fire benchmarks outside scheduled window — Level 3 verification!"
  },
  {
    id: "spreading_fire",
    num: "09",
    category: "MULTI-NODE",
    title: "Fire spreading to neighbor",
    description: "Two adjacent bay nodes report a matching fire pattern within 5 min.",
    tag: "Escalation",
    bayCode: "B2-05",
    reading: { mq135_raw: 920, mq4_raw: 380, temp_c: 61.5, humidity: 30 },
    classification: "spreading_fire",
    alert_level: 3,
    risk_score: 98,
    confidence: 96,
    benchmarkVerdict: "Adjacent bays B2-04 & B2-05 both exceed 600 ppm / 48°C inside 5-min Redis window — Level 3 Spreading Fire!"
  },
  {
    id: "network_outage",
    num: "10",
    category: "CONNECTIVITY",
    title: "Network outage queue",
    description: "Simulates LittleFS offline ring-buffer replay with Redis deduplication.",
    tag: "Offline queue",
    bayCode: "B2-04",
    reading: { mq135_raw: 880, mq4_raw: 340, temp_c: 57.1, humidity: 33 },
    classification: "vehicle_fire",
    alert_level: 3,
    risk_score: 90,
    confidence: 93,
    benchmarkVerdict: "Buffered offline samples exceed fire benchmarks (880 ppm, 57.1°C) on reconnect — replayed as Level 3!"
  }
];

export const REPORTED_INCIDENTS = [
  {
    num: "01",
    type: "OPEN PARKING",
    date: "29 May 2024",
    title: "17 cars damaged at an open MCD parking lot",
    location: "Mandawali · East Delhi, India",
    source: "Hindustan Times",
    url: "https://www.hindustantimes.com/cities/delhi-news/17-cars-damaged-in-fire-at-east-delhi-parking-lot-101716964800000.html"
  },
  {
    num: "02",
    type: "OPEN GARAGE",
    date: "15 Mar 2024",
    title: "17 vehicles caught fire in an open garage space",
    location: "Bibwewadi · Pune, India",
    source: "The Indian Express",
    url: "https://indianexpress.com/article/cities/pune/17-vehicles-catch-fire-pune-9216000/"
  },
  {
    num: "03",
    type: "TRANSIT PARKING",
    date: "30 Nov 2024",
    title: "More than 200 two-wheelers charred in station parking",
    location: "Cantt station · Varanasi, India",
    source: "NDTV",
    url: "https://www.ndtv.com/india-news/over-200-two-wheelers-gutted-in-massive-fire-at-varanasi-railway-station-parking-lot-7140000"
  },
  {
    num: "04",
    type: "PARKING GARAGE",
    date: "22 Nov 2024",
    title: "EV-linked apartment parking-garage fire",
    location: "Frazier Avenue · Chattanooga, USA",
    source: "City of Chattanooga Fire Department",
    url: "https://chattanooga.gov/fire"
  },
  {
    num: "05",
    type: "MULTI-LEVEL GARAGE",
    date: "10 Jun 2025",
    title: "Garage fire damaged vehicles and a parking structure",
    location: "Downtown · Nashville, USA",
    source: "Associated Press",
    url: "https://apnews.com/"
  }
];

export const MUMBAI_HOTSPOTS = [
  {
    num: "01",
    type: "UNDERGROUND PARKING",
    severity: "alarm",
    levelLabel: "Level 2 · EV Thermal Alarm",
    date: "17 Oct 2025",
    title: "EV buggy fire in underground parking",
    place: "MMRDA parking, Free Press Journal Marg · Nariman Point",
    lat: 18.9258,
    lng: 72.8235,
    image: "/assets/incidents/ev-b1-02-thermal.jpg",
    source: "Free Press Journal",
    url: "https://www.freepressjournal.in/mumbai"
  },
  {
    num: "02",
    type: "STATION PARKING",
    severity: "emergency",
    levelLabel: "Level 3 · Emergency Fire",
    date: "3 Sep 2025",
    title: "More than 15 two-wheelers burned in station parking",
    place: "Dadar station · outside platform 14",
    lat: 19.0183,
    lng: 72.8432,
    image: "/assets/incidents/station-two-wheeler-fire.jpg",
    source: "TV9 Marathi",
    url: "https://www.tv9marathi.com/"
  },
  {
    num: "03",
    type: "FIRE / EXPLOSION",
    severity: "emergency",
    levelLabel: "Level 3 · Blast / LPG Fire",
    date: "25 Mar 2025",
    title: "LPG truck fire followed by cylinder explosions",
    place: "PNGP Colony · near Maharashtra Nature Park, Dharavi",
    lat: 19.0525,
    lng: 72.8615,
    image: "/assets/incidents/open-lot-lpg-fire.jpg",
    source: "The Indian Express",
    url: "https://indianexpress.com/section/cities/mumbai/"
  },
  {
    num: "04",
    type: "OPEN PARKING",
    severity: "alarm",
    levelLabel: "Level 2 · Spread Alarm",
    date: "16 Feb 2024",
    title: "Parking-area fire damaged dozens of vehicles",
    place: "Moksh Plaza area · S.V. Road, Borivali West",
    lat: 19.226,
    lng: 72.8547,
    image: "/assets/incidents/b2-04-vehicle-fire.png",
    source: "Free Press Journal",
    url: "https://www.freepressjournal.in/mumbai"
  },
  {
    num: "05",
    type: "OPEN PARKING",
    severity: "warning",
    levelLabel: "Level 1 · Smoke / Heat Watch",
    date: "25 Dec 2023",
    title: "Bike fire spread to 25–30 two-wheelers",
    place: "Phoenix Mall open parking · Lower Parel",
    lat: 18.9947,
    lng: 72.8234,
    image: "/assets/incidents/entry-01-exhaust.jpg",
    source: "Hindustan Times",
    url: "https://www.hindustantimes.com/cities/mumbai-news"
  }
];

export const SYSTEM_ARCHITECTURE = [
  {
    title: "Node.js + Express API",
    description: "REST API for telemetry ingestion, rule-based hazard classification, incident management, and snapshot routing."
  },
  {
    title: "PostgreSQL Database",
    description: "Relational schema storing users, registered bays, indexed time-series telemetry, and incident audit logs."
  },
  {
    title: "Redis Cache & Correlator",
    description: "30s live bay cache, 5-minute sorted-set spreading-fire detector, 60s alert cooldown, and replay deduplication."
  },
  {
    title: "JWT & Device-Key Auth",
    description: "bcrypt password hashing, Bearer JWT tokens for Watchman/Manager dashboards, and SHA-256 x-device-key for ESP32s."
  },
  {
    title: "React + Tailwind + Chart.js",
    description: "7-tab Control Room UI with live gas/heat trends, Leaflet incident maps, 10-scenario bench, and Phone GPS routing."
  },
  {
    title: "ESP32 + ESP32-CAM Nodes",
    description: "DHT22, MQ-135, MQ-4, 5-LED bar, buzzer, LittleFS offline ring buffer, and Level 2+ JPEG snapshot trigger."
  },
  {
    title: "AWS S3 Private Snapshots",
    description: "Stores ESP32-CAM JPEGs privately in S3 (or local /uploads in dev) and serves 5-minute pre-signed URLs."
  },
  {
    title: "AWS SES Escalation Alerts",
    description: "Emails Watchman immediately on Level 2/3 alarms and escalates to Manager after 60 seconds if unacknowledged."
  },
  {
    title: "GitHub Actions + Monit",
    description: "CI/CD pipeline running unit tests & Vite builds on push to main, paired with 30s Monit process auto-healing."
  },
  {
    title: "Ansible + Terraform IaC",
    description: "Reproducible AWS VPC, EC2, Security Groups, Route53, S3, SES, Nginx, and systemd provisioning."
  }
];

export const MOCK_CAMERAS = [
  {
    id: "CAM-B2-04",
    zone: "Basement B2 · East row",
    subtitle: "Vehicle fire scenario · illustrative still",
    overlayPill: "SIMULATED SCENE · B2-04 / EAST ROW",
    bayCode: "B2-04",
    defaultStatus: "ALERT",
    time: "02:14:08",
    image: "/assets/cctv-fire-mock.png",
    lead: true
  },
  {
    id: "CAM-ENTRY-01",
    zone: "Entry gate · North",
    subtitle: "Normal · mock status",
    centerTitle: "ENTRY GATE",
    bayCode: "ENTRY-01",
    defaultStatus: "NORMAL",
    time: "02:14:08",
    image: "/assets/cctv-fire-mock.png",
    cropClass: "object-left scale-110 opacity-45"
  },
  {
    id: "CAM-RAMP-B2",
    zone: "Level B2 · Neighbor Bay",
    subtitle: "Smoke watch · mock status",
    centerTitle: "LEVEL B2 RAMP",
    bayCode: "B2-05",
    defaultStatus: "WATCH",
    time: "02:14:08",
    image: "/assets/cctv-fire-mock.png",
    cropClass: "object-right scale-110 opacity-45"
  }
];
