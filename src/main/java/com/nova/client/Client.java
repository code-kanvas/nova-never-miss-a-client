package com.nova.client;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "clients")
@Getter
@Setter
@NoArgsConstructor
public class Client {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	private String name;
	private String phone;
	private String company;
	private String requirement;
	private String budget;
	@Column(precision = 12, scale = 2)
	private BigDecimal totalAmount;
	@Column(precision = 12, scale = 2)
	private BigDecimal paidAmount;
	private String source;

	@Enumerated(EnumType.STRING)
	private ClientStatus status;

	private LocalDateTime followUp;
	private String notes;

	public BigDecimal getPendingAmount() {
		BigDecimal total = totalAmount == null ? BigDecimal.ZERO : totalAmount;
		BigDecimal paid = paidAmount == null ? BigDecimal.ZERO : paidAmount;
		return total.subtract(paid).max(BigDecimal.ZERO);
	}
}
