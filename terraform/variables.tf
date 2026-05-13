variable "tenancy_ocid" {}
variable "user_ocid" {}
variable "fingerprint" {}
variable "private_key_path" {
  default = "../oci_api_key.pem"
}
variable "region" {
  default = "us-ashburn-1"
}
variable "compartment_id" {}

variable "ssh_public_key_path" {
  description = "Path to the SSH public key to be added to the instances"
  default     = "~/.ssh/id_rsa.pub"
}

variable "instance_shape" {
  default = "VM.Standard.E2.1.Micro"
}

variable "image_id" {
  # Oracle Linux 9 image for us-ashburn-1
  # You may need to verify this OCID for your specific region
  default = "ocid1.image.oc1.iad.aaaaaaaand6h6q66z776s666z776s666z776s666z776s666z776s666z776"
}
