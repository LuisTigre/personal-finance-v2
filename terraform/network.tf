resource "oci_core_vcn" "pf_vcn" {
  cidr_block     = "10.0.0.0/16"
  compartment_id = var.compartment_id
  display_name   = "personal-finance-vcn"
  dns_label      = "pfvcn"
}

resource "oci_core_internet_gateway" "pf_igw" {
  compartment_id = var.compartment_id
  display_name   = "pf-internet-gateway"
  vcn_id         = oci_core_vcn.pf_vcn.id
}

resource "oci_core_default_route_table" "pf_rt" {
  manage_default_resource_id = oci_core_vcn.pf_vcn.default_route_table_id
  display_name               = "pf-route-table"

  route_rules {
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
    network_entity_id = oci_core_internet_gateway.pf_igw.id
  }
}

resource "oci_core_security_list" "pf_sl" {
  compartment_id = var.compartment_id
  vcn_id         = oci_core_vcn.pf_vcn.id
  display_name   = "pf-security-list"

  egress_security_rules {
    protocol    = "all"
    destination = "0.0.0.0/0"
  }

  # Inbound HTTP
  ingress_security_rules {
    protocol = "6" # TCP
    source   = "0.0.0.0/0"
    tcp_options {
      min = 80
      max = 80
    }
  }

  # Inbound HTTPS
  ingress_security_rules {
    protocol = "6"
    source   = "0.0.0.0/0"
    tcp_options {
      min = 443
      max = 443
    }
  }

  # Inbound SSH
  ingress_security_rules {
    protocol = "6"
    source   = "0.0.0.0/0"
    tcp_options {
      min = 22
      max = 22
    }
  }

  # External Communication (Backend API)
  ingress_security_rules {
    protocol = "6"
    source   = "0.0.0.0/0"
    tcp_options {
      min = 8081
      max = 8081
    }
  }

  # Inbound ICMP (Ping)
  ingress_security_rules {
    protocol = "1" # ICMP
    source   = "0.0.0.0/0"
    icmp_options {
      type = 8
      code = 0
    }
  }
}

resource "oci_core_subnet" "pf_subnet" {
  cidr_block        = "10.0.1.0/24"
  display_name      = "pf-public-subnet"
  compartment_id    = var.compartment_id
  vcn_id            = oci_core_vcn.pf_vcn.id
  route_table_id    = oci_core_vcn.pf_vcn.default_route_table_id
  security_list_ids = [oci_core_security_list.pf_sl.id]
  dns_label         = "pfsubnet"
}
