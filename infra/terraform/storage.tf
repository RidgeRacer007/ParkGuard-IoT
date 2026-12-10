resource "aws_s3_bucket" "snapshots" {
  bucket = var.s3_bucket_name

  tags = {
    Name = "${var.project_name}-snapshots"
  }
}

resource "aws_s3_bucket_public_access_block" "snapshots_block" {
  bucket = aws_s3_bucket.snapshots.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "snapshots_sse" {
  bucket = aws_s3_bucket.snapshots.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}
