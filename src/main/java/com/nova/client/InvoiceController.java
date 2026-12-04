package com.nova.client;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/clients/{clientId}/invoices")
public class InvoiceController {

	private final ClientRepository clients;
	private final InvoiceRepository invoices;

	public InvoiceController(ClientRepository clients, InvoiceRepository invoices) {
		this.clients = clients;
		this.invoices = invoices;
	}

	@GetMapping
	@Transactional(readOnly = true)
	public List<InvoiceResponse> getInvoices(@PathVariable Long clientId) {
		if (!clients.existsById(clientId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found");
		}
		return invoices.findAllByClientIdOrderByInvoiceDateDescIdDesc(clientId)
				.stream()
				.map(InvoiceResponse::from)
				.toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	public InvoiceResponse createInvoice(
			@PathVariable Long clientId,
			@Valid @RequestBody InvoiceRequest request) {
		Client client = clients.findById(clientId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Client not found"));

		Invoice invoice = new Invoice();
		invoice.setClient(client);
		invoice.setInvoiceDate(LocalDate.now());
		invoice.setServiceName(request.serviceName().trim());
		invoice.setAmount(request.amount());
		invoice.setGstRate(request.gstRate());
		var gstAmount = request.amount()
				.multiply(request.gstRate())
				.divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
		invoice.setGstAmount(gstAmount);
		invoice.setTotal(request.amount().add(gstAmount));

		invoices.saveAndFlush(invoice);
		return InvoiceResponse.from(invoice);
	}
}
