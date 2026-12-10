import dotenv from "dotenv";

dotenv.config();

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
  sesFromEmail: process.env.SES_FROM_EMAIL || "",
  watchmanEmail: process.env.WATCHMAN_EMAIL || "",
  managerEmail: process.env.MANAGER_EMAIL || "",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "http://localhost:3000"
};
