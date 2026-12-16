package com.tigtech.persfinance.catalog.api;

import lombok.Data;

/** Marks a bank or store as checked by an admin (true) or opens it again for user edits (false). */
@Data
public class VerificationRequest {
    private boolean verified;
}
