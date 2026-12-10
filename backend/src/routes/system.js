import { Router } from "express";
import { config } from "../config.js";

const router = Router();

router.get("/cloud", (_req, res) => {
  res.json({
    cloudLinks: config.cloudLinks,
    s3Iam: config.s3Iam,
    services: {
      s3Configured: Boolean(config.s3Bucket),
      sesConfigured: Boolean(config.sesFromEmail),
      publicS3Presign: Boolean(config.s3PublicEndpoint)
    },
    timestamp: new Date().toISOString()
  });
});

export default router;
