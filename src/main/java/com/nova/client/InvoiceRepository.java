package com.nova.client;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

	List<Invoice> findAllByClientIdOrderByInvoiceDateDescIdDesc(Long clientId);

	void deleteAllByClientId(Long clientId);
}
