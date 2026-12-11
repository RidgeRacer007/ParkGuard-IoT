import dotenv from "dotenv";

dotenv.config();

const publicBaseUrl =
  process.env.PUBLIC_BASE_URL || "https://parkguard-iot.netlify.app";
const s3Endpoint = process.env.S3_ENDPOINT || "";
const s3PublicEndpoint = process.env.S3_PUBLIC_ENDPOINT || s3Endpoint;

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgres://parkguard:parkguard_dev_password@localhost:5432/parkguard",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  jwtSecret: process.env.JWT_SECRET || "parkguard-dev-jwt-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "12h",
  escalationSeconds: Number(process.env.ESCALATION_SECONDS || 60),
  awsRegion: process.env.AWS_REGION || "ap-south-1",
  s3Bucket: process.env.S3_BUCKET || "",
  s3Endpoint,
  s3PublicEndpoint,
  sesFromEmail: process.env.SES_FROM_EMAIL || "",
  sesEndpoint: process.env.SES_ENDPOINT || "",
  watchmanEmail: process.env.WATCHMAN_EMAIL || "",
  managerEmail: process.env.MANAGER_EMAIL || "",
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || "",
  telegramChatId: process.env.TELEGRAM_CHAT_ID || "",
  publicBaseUrl,
  cloudLinks: {
    dashboardUrl: process.env.CLOUD_FRONTEND_URL || "https://parkguard-iot.netlify.app",
    apiUrl: publicBaseUrl,
    s3ApiUrl: s3PublicEndpoint || "",
    rustfsUserGroupsUrl: process.env.CLOUD_RUSTFS_CONSOLE_URL || "",
    rustfsUsersUrl: process.env.CLOUD_RUSTFS_USERS_URL || "",
    rustfsBucketsUrl: process.env.CLOUD_RUSTFS_BUCKETS_URL || "",
    mailpitUrl: process.env.CLOUD_MAILPIT_URL || "",
    monitUrl: process.env.CLOUD_MONIT_URL || "",
    githubActionsUrl: "https://github.com/RidgeRacer007/ParkGuard-IoT/actions"
  },
  s3Iam: {
    bucket: process.env.S3_BUCKET || "parkguard-bay-snapshots",
    presignTtlSeconds: 300,
    activeServiceAccount: process.env.AWS_ACCESS_KEY_ID || "parkguard-api",
    users: [
      {
        username: "parkguard-api",
        policy: "readwrite",
        groups: ["parkguard-services", "parkguard-operators"],
        purpose: "Backend Express API snapshot uploads & 5-min pre-signed URLs"
      },
      {
        username: "watchman-viewer",
        policy: "readonly",
        groups: ["parkguard-viewers", "parkguard-operators"],
        purpose: "Read-only Watchman snapshot audit access"
      },
      {
        username: "manager-admin",
        policy: "consoleAdmin",
        groups: ["parkguard-operators"],
        purpose: "Manager bucket governance & RustFS console administration"
      }
    ],
    groups: [
      {
        name: "parkguard-services",
        policy: "readwrite",
        members: ["parkguard-api"]
      },
      {
        name: "parkguard-viewers",
        policy: "readonly",
        members: ["watchman-viewer"]
      },
      {
        name: "parkguard-operators",
        policy: "readwrite",
        members: ["parkguard-api", "watchman-viewer", "manager-admin"]
      }
    ]
  }
};
