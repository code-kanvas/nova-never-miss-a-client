package com.nova.client;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Locale;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "invoices")
@Getter
@Setter
@NoArgsConstructor
public class Invoice {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "client_id", nullable = false)
	private Client client;

	@Column(nullable = false)
	private LocalDate invoiceDate;

	@Column(nullable = false)
	private String serviceName;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal amount;

	@Column(nullable = false, precision = 5, scale = 2)
	private BigDecimal gstRate;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal gstAmount;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal total;

	public String getInvoiceNumber() {
		return id == null ? null : "NEX-" + String.format(Locale.ROOT, "%03d", id);
	}
}
