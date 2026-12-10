resource "aws_route53_record" "parkguard_a" {
  count   = var.route53_zone_id != "" ? 1 : 0
  zone_id = var.route53_zone_id
  name    = var.domain_name
  type    = "A"
  ttl     = 300
  records = [aws_eip.server_eip.public_ip]
}

resource "aws_ses_email_identity" "alert_sender" {
  email = var.alert_sender_email
}
