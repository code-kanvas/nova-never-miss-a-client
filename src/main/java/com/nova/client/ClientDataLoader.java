package com.nova.client;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class ClientDataLoader implements CommandLineRunner {

	private final ClientRepository clients;

	public ClientDataLoader(ClientRepository clients) {
		this.clients = clients;
	}

	@Override
	public void run(String... args) {
		if (clients.count() > 0) {
			return;
		}

		LocalDate today = LocalDate.now();
		clients.saveAll(List.of(
				client("Aarav Mehta", "+91 98765 43210", "Bloom Studio", "Brand identity & social kit",
						"₹45,000", 45000, 12000, "Instagram", ClientStatus.FOLLOW_UP, today, 11, "Loved the first moodboard."),
				client("Zara Kapoor", "+91 98765 43211", "Sunday Soul", "E-commerce website",
						"₹1,20,000", 120000, 0, "Referral", ClientStatus.INTERESTED, today.plusDays(1), 14, "Send the proposal."),
				client("Kabir Shah", "+91 98765 43212", "Good Ground Cafe", "Menu & packaging design",
						"₹32,000", 32000, 10000, "Walk-in", ClientStatus.NEW, today.plusDays(2), 10, "New cafe opening soon."),
				client("Mira Iyer", "+91 98765 43213", "Mira Wellness", "Monthly content package",
						"₹28,000", 28000, 28000, "Instagram", ClientStatus.DEAL_DONE, today.minusDays(1), 16, "Kick-off call booked!")));
	}

	private Client client(String name, String phone, String company, String requirement,
			String budget, long totalAmount, long paidAmount, String source, ClientStatus status,
			LocalDate date, int hour, String notes) {
		Client client = new Client();
		client.setName(name);
		client.setPhone(phone);
		client.setCompany(company);
		client.setRequirement(requirement);
		client.setBudget(budget);
		client.setTotalAmount(BigDecimal.valueOf(totalAmount));
		client.setPaidAmount(BigDecimal.valueOf(paidAmount));
		client.setSource(source);
		client.setStatus(status);
		client.setFollowUp(date.atTime(hour, 0));
		client.setNotes(notes);
		return client;
	}
}
