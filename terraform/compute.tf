data "oci_core_images" "oracle_linux_9" {
  compartment_id           = var.compartment_id
  operating_system         = "Oracle Linux"
  operating_system_version = "9"
  shape                    = var.instance_shape
  sort_by                  = "TIMECREATED"
  sort_order               = "DESC"
}

resource "oci_core_instance" "node_01" {
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[2].name # AD-3
  compartment_id      = var.compartment_id
  display_name        = "pf-node-01-gateway"
  shape               = var.instance_shape

  create_vnic_details {
    subnet_id        = oci_core_subnet.pf_subnet.id
    display_name     = "primaryvnic"
    assign_public_ip = true
    hostname_label   = "node01"
  }

  source_details {
    source_type = "image"
    source_id   = data.oci_core_images.oracle_linux_9.images[0].id
  }

  metadata = {
    ssh_authorized_keys = file(var.ssh_public_key_path)
    user_data           = base64encode(file("cloud-init.yaml"))
  }
}

resource "oci_core_instance" "node_02" {
  availability_domain = data.oci_identity_availability_domains.ads.availability_domains[2].name # AD-3
  compartment_id      = var.compartment_id
  display_name        = "pf-node-02-backend"
  shape               = var.instance_shape

  create_vnic_details {
    subnet_id        = oci_core_subnet.pf_subnet.id
    display_name     = "primaryvnic"
    assign_public_ip = true
    hostname_label   = "node02"
  }

  source_details {
    source_type = "image"
    source_id   = data.oci_core_images.oracle_linux_9.images[0].id
  }

  metadata = {
    ssh_authorized_keys = file(var.ssh_public_key_path)
    user_data           = base64encode(file("cloud-init.yaml"))
  }
}

data "oci_identity_availability_domains" "ads" {
  compartment_id = var.tenancy_ocid
}

output "node_01_public_ip" {
  value = oci_core_instance.node_01.public_ip
}

output "node_02_public_ip" {
  value = oci_core_instance.node_02.public_ip
}
