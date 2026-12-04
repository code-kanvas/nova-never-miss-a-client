package com.nova.client;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvoiceResponse(
		Long id,
		String invoiceNumber,
		LocalDate invoiceDate,
		String clientName,
		String serviceName,
		BigDecimal amount,
		BigDecimal gstRate,
		BigDecimal gstAmount,
		BigDecimal total) {

	static InvoiceResponse from(Invoice invoice) {
		return new InvoiceResponse(
				invoice.getId(),
				invoice.getInvoiceNumber(),
				invoice.getInvoiceDate(),
				invoice.getClient().getName(),
				invoice.getServiceName(),
				invoice.getAmount(),
				invoice.getGstRate(),
				invoice.getGstAmount(),
				invoice.getTotal());
	}
}
