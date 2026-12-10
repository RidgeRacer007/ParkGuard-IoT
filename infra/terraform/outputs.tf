output "ec2_public_ip" {
  description = "Elastic IP for ParkGuard EC2 server"
  value       = aws_eip.server_eip.public_ip
}

output "s3_snapshots_bucket" {
  description = "Private S3 bucket for ESP32-CAM bay snapshots"
  value       = aws_s3_bucket.snapshots.id
}

output "ses_identity_arn" {
  description = "SES email identity ARN (check inbox to verify)"
  value       = aws_ses_email_identity.alert_sender.arn
}
