variable "aws_region" {
  description = "AWS region for ParkGuard deployment"
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Resource prefix"
  type        = string
  default     = "parkguard"
}

variable "allowed_ssh_cidr" {
  description = "Your public IP/32 allowed for SSH port 22"
  type        = string
}

variable "ssh_public_key" {
  description = "SSH public key string for EC2 login"
  type        = string
}

variable "instance_type" {
  description = "Free-tier eligible EC2 instance type"
  type        = string
  default     = "t3.micro"
}

variable "s3_bucket_name" {
  description = "Globally unique S3 bucket name for ESP32-CAM bay snapshots"
  type        = string
  default     = "parkguard-bay-snapshots"
}

variable "route53_zone_id" {
  description = "Hosted Zone ID in Route53 (optional if managing DNS separately)"
  type        = string
  default     = ""
}

variable "domain_name" {
  description = "Custom domain for ParkGuard (e.g. parkguard.yourdomain.com)"
  type        = string
  default     = "parkguard.yourdomain.com"
}

variable "alert_sender_email" {
  description = "Verified SES email address for watchman/manager alerts"
  type        = string
}
