package com.nova.client;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ClientRequest(
		@NotBlank(message = "Client name is required") String name,
		@NotBlank(message = "Phone number is required") String phone,
		String company,
		String requirement,
		String budget,
		@DecimalMin(value = "0.00", message = "Total amount cannot be negative")
		@Digits(integer = 10, fraction = 2, message = "Total amount must have at most 10 digits and 2 decimals")
		BigDecimal totalAmount,
		@DecimalMin(value = "0.00", message = "Paid amount cannot be negative")
		@Digits(integer = 10, fraction = 2, message = "Paid amount must have at most 10 digits and 2 decimals")
		BigDecimal paidAmount,
		String source,
		@NotNull(message = "Please choose a client status") ClientStatus status,
		LocalDateTime followUp,
		String notes) {

	@AssertTrue(message = "Paid amount cannot exceed the total amount")
	public boolean isPaidAmountWithinTotal() {
		return paidAmount == null || (totalAmount != null && paidAmount.compareTo(totalAmount) <= 0);
	}
}
