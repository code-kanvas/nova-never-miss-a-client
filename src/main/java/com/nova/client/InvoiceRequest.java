package com.nova.client;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record InvoiceRequest(
		@NotBlank(message = "Service name is required") String serviceName,
		@NotNull(message = "Invoice amount is required")
		@DecimalMin(value = "0.01", message = "Invoice amount must be greater than zero")
		@Digits(integer = 10, fraction = 2, message = "Invoice amount must have at most 10 digits and 2 decimals")
		BigDecimal amount,
		@NotNull(message = "GST rate is required")
		@DecimalMin(value = "0.00", message = "GST rate cannot be negative")
		@DecimalMax(value = "100.00", message = "GST rate cannot exceed 100%")
		@Digits(integer = 3, fraction = 2, message = "GST rate must have at most 3 digits and 2 decimals")
		BigDecimal gstRate) {
}
